import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import {
  assessLightingFromImage,
  assessPose,
  calculateFacialMeasurements,
  classifyFaceShape,
  computeFaceBoundingBox,
} from '@/lib/faceGeometry';
import {
  assessSharpnessFromImage,
  checkCropVisibility,
  checkLandmarkCompleteness,
  evaluatePortraitQuality,
} from '@/lib/faceQuality';
import type { AnalysisErrorCode, FaceAnalysisResult } from '@/types/styling';

const LOCAL_WASM_PATH = '/mediapipe/wasm';
const LOCAL_MODEL_PATH = '/mediapipe/face_landmarker.task';
const CDN_MODEL_FALLBACK =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export class FacialAnalysisError extends Error {
  readonly code: AnalysisErrorCode;

  constructor(code: AnalysisErrorCode, message: string) {
    super(message);
    this.name = 'FacialAnalysisError';
    this.code = code;
  }
}

export type AnalysisStage =
  | 'loading_model'
  | 'detecting_landmarks'
  | 'calculating_proportions';

let cachedLandmarker: FaceLandmarker | null = null;
let cachedDelegate: 'GPU' | 'CPU' = 'CPU';
let loadingPromise: Promise<{ instance: FaceLandmarker; delegate: 'GPU' | 'CPU' }> | null = null;

const TFLITE_INFO_PATTERN = /^(?:INFO:\s*)?Created TensorFlow Lite XNNPACK delegate/i;
let consoleFilterDepth = 0;
let originalConsoleError: typeof console.error | null = null;

/**
 * MediaPipe's Emscripten WASM runtime writes C++ INFO logs (such as TFLite's
 * XNNPACK CPU delegate initialization line) to stderr, which browsers surface
 * as `console.error`. Scope this filter tightly to init/detect calls and pass
 * every real error straight through untouched.
 */
function withTfliteInfoDemoted<T>(fn: () => T): T {
  if (typeof console === 'undefined' || typeof console.error !== 'function') {
    return fn();
  }

  if (consoleFilterDepth === 0) {
    originalConsoleError = console.error;
    const baseError = originalConsoleError;
    console.error = (...args: unknown[]) => {
      const first = args[0];
      if (typeof first === 'string' && TFLITE_INFO_PATTERN.test(first.trim())) {
        console.info(...args);
        return;
      }
      baseError.apply(console, args);
    };
  }
  consoleFilterDepth += 1;

  const restore = () => {
    consoleFilterDepth = Math.max(0, consoleFilterDepth - 1);
    if (consoleFilterDepth === 0 && originalConsoleError) {
      console.error = originalConsoleError;
      originalConsoleError = null;
    }
  };

  try {
    const result = fn();
    if (result instanceof Promise) {
      return result.finally(restore) as T;
    }
    restore();
    return result;
  } catch (err) {
    restore();
    throw err;
  }
}

async function createLandmarkerWithDelegate(
  modelAssetPath: string,
  delegate: 'GPU' | 'CPU'
): Promise<FaceLandmarker> {
  const { FilesetResolver, FaceLandmarker: MpFaceLandmarker } = await import(
    '@mediapipe/tasks-vision'
  );
  const vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH);

  return withTfliteInfoDemoted(() =>
    MpFaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath,
        delegate,
      },
      runningMode: 'IMAGE',
      // Detect up to 3 faces so multi-person photos are flagged transparently
      numFaces: 3,
      minFaceDetectionConfidence: 0.45,
      minFacePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    })
  );
}

async function getFaceLandmarker(): Promise<{
  instance: FaceLandmarker;
  delegate: 'GPU' | 'CPU';
}> {
  if (cachedLandmarker) {
    return { instance: cachedLandmarker, delegate: cachedDelegate };
  }

  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    const modelPaths = [LOCAL_MODEL_PATH, CDN_MODEL_FALLBACK];
    const delegates: Array<'GPU' | 'CPU'> = ['GPU', 'CPU'];
    let lastError: unknown;

    for (const modelPath of modelPaths) {
      for (const delegate of delegates) {
        try {
          const instance = await createLandmarkerWithDelegate(modelPath, delegate);
          cachedLandmarker = instance;
          cachedDelegate = delegate;
          return { instance, delegate };
        } catch (err) {
          lastError = err;
        }
      }
    }

    throw new FacialAnalysisError(
      'model_error',
      lastError instanceof Error
        ? `Unable to initialize the on-device facial analysis model: ${lastError.message}`
        : 'Unable to initialize the on-device facial analysis model right now.'
    );
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}

export interface LiveFrameDetection {
  facesCount: number;
  landmarks: Array<{ x: number; y: number; z: number }> | null;
  delegate: 'GPU' | 'CPU';
  frameWidth: number;
  frameHeight: number;
}

/**
 * Lightweight live-camera frame check that strictly reuses the cached
 * MediaPipe FaceLandmarker singleton. Designed to be called at a throttled
 * cadence (~4–5 fps) on a small reusable canvas (e.g. max 360px) so integrated
 * GPUs stay smooth and zero extra models are loaded.
 */
export async function detectLiveFrame(
  sourceCanvas: HTMLCanvasElement
): Promise<LiveFrameDetection> {
  const { instance, delegate } = await getFaceLandmarker();
  const frameWidth = sourceCanvas.width;
  const frameHeight = sourceCanvas.height;

  if (!frameWidth || !frameHeight) {
    return {
      facesCount: 0,
      landmarks: null,
      delegate,
      frameWidth: 0,
      frameHeight: 0,
    };
  }

  let detectionResult;
  try {
    detectionResult = withTfliteInfoDemoted(() => instance.detect(sourceCanvas));
  } catch (err) {
    if (delegate === 'GPU') {
      disposeFaceLandmarker();
      const cpuInstance = await createLandmarkerWithDelegate(LOCAL_MODEL_PATH, 'CPU');
      cachedLandmarker = cpuInstance;
      cachedDelegate = 'CPU';
      detectionResult = withTfliteInfoDemoted(() => cpuInstance.detect(sourceCanvas));
    } else {
      throw err;
    }
  }

  const faces = detectionResult.faceLandmarks ?? [];
  if (faces.length !== 1) {
    return {
      facesCount: faces.length,
      landmarks: null,
      delegate: cachedDelegate,
      frameWidth,
      frameHeight,
    };
  }

  return {
    facesCount: 1,
    landmarks: faces[0].map((lm) => ({
      x: lm.x,
      y: lm.y,
      z: lm.z ?? 0,
    })),
    delegate: cachedDelegate,
    frameWidth,
    frameHeight,
  };
}

export function disposeFaceLandmarker(): void {
  if (cachedLandmarker) {
    try {
      cachedLandmarker.close();
    } catch {
      // Ignore double-close errors during teardown
    }
    cachedLandmarker = null;
  }
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function loadBitmapImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new FacialAnalysisError(
          'unsupported_image',
          'Could not decode this image for facial landmark detection.'
        )
      );
    img.src = src;
  });
}

/**
 * Downscales very large photographs strictly for inference input so WASM/GPU
 * stays responsive on desktop and mobile while keeping normalized [0..1]
 * landmark coordinates accurately mapped to the full-resolution image.
 */
function prepareInferenceCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0, w, h);
  }
  return canvas;
}

export async function analyzePortraitFromUrl(
  imageUrl: string,
  options?: {
    onStage?: (stage: AnalysisStage) => void;
    isCancelled?: () => boolean;
  }
): Promise<FaceAnalysisResult> {
  const emit = (stage: AnalysisStage) => options?.onStage?.(stage);
  const cancelled = () => Boolean(options?.isCancelled?.());

  emit('loading_model');
  await yieldFrame();

  const img = await loadBitmapImage(imageUrl);
  if (cancelled()) {
    throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
  }

  const imageWidth = img.naturalWidth;
  const imageHeight = img.naturalHeight;

  if (!imageWidth || !imageHeight) {
    throw new FacialAnalysisError(
      'unsupported_image',
      'Image dimensions could not be verified.'
    );
  }

  const { instance, delegate } = await getFaceLandmarker();
  if (cancelled()) {
    throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
  }

  emit('detecting_landmarks');
  await yieldFrame();

  const inferenceCanvas = prepareInferenceCanvas(img);
  let detectionResult;
  try {
    detectionResult = withTfliteInfoDemoted(() => instance.detect(inferenceCanvas));
  } catch (err) {
    // If GPU delegate fails at runtime (e.g. context lost), retry once on CPU
    if (delegate === 'GPU') {
      disposeFaceLandmarker();
      const cpuInstance = await createLandmarkerWithDelegate(LOCAL_MODEL_PATH, 'CPU');
      cachedLandmarker = cpuInstance;
      cachedDelegate = 'CPU';
      detectionResult = withTfliteInfoDemoted(() => cpuInstance.detect(inferenceCanvas));
    } else {
      throw new FacialAnalysisError(
        'model_error',
        err instanceof Error
          ? `Facial detection failed: ${err.message}`
          : 'Facial detection failed on this image.'
      );
    }
  }

  if (cancelled()) {
    throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
  }

  const faces = detectionResult.faceLandmarks ?? [];

  if (faces.length === 0) {
    throw new FacialAnalysisError(
      'no_face',
      'No clear face was detected. Try a brighter front-facing photograph with your full forehead, eyes, and jawline visible.'
    );
  }

  if (faces.length > 1) {
    throw new FacialAnalysisError(
      'multiple_faces',
      `${faces.length} faces were detected in this image. Please upload or capture a photograph with only one person centered in the frame.`
    );
  }

  const landmarks = faces[0].map((lm) => ({
    x: lm.x,
    y: lm.y,
    z: lm.z ?? 0,
  }));

  emit('calculating_proportions');
  await yieldFrame();

  const completeness = checkLandmarkCompleteness(landmarks);
  if (!completeness.requiredAnchorsPresent) {
    throw new FacialAnalysisError(
      'incomplete_landmarks',
      completeness.presentCount < 468
        ? `Only ${completeness.presentCount} of 468+ required facial landmarks were detected, which is insufficient for dependable proportion measurements. Please try a clearer, unobstructed front-facing portrait.`
        : 'Key anatomical landmarks (forehead, cheekbones, jawline, or chin) could not be detected reliably. Please try another photograph.'
    );
  }

  const crop = checkCropVisibility(landmarks);
  const faceBox = computeFaceBoundingBox(landmarks, imageWidth, imageHeight);
  const pose = assessPose(landmarks, imageWidth, imageHeight);
  const lighting = assessLightingFromImage(img, faceBox);
  const sharpness = assessSharpnessFromImage(img, faceBox);

  const qualityGate = evaluatePortraitQuality({
    completeness,
    crop,
    faceBox,
    pose,
    lighting,
    sharpness,
    landmarks,
  });

  if (qualityGate.fatalError) {
    throw new FacialAnalysisError(
      qualityGate.fatalError.code,
      qualityGate.fatalError.message
    );
  }

  const measurements = calculateFacialMeasurements(landmarks, imageWidth, imageHeight);
  const classification = classifyFaceShape(measurements, pose, lighting, {
    extraPenalty: qualityGate.extraPenalty,
    confidenceCap: qualityGate.confidenceCap,
  });

  return {
    analyzedAt: Date.now(),
    engine: 'MediaPipe Face Landmarker (on-device)',
    delegate: cachedDelegate,
    imageWidth,
    imageHeight,
    faceBox,
    landmarks,
    measurements,
    primaryShape: classification.primaryShape,
    secondaryShape: classification.secondaryShape,
    confidenceLevel: classification.confidenceLevel,
    confidenceScore: classification.confidenceScore,
    summary: classification.summary,
    classificationReasons: classification.classificationReasons,
    limitations: classification.limitations,
    shapeScores: classification.shapeScores,
    lighting,
    pose,
    sharpness,
    reliability: qualityGate.reliability,
    warnings: qualityGate.warnings,
  };
}
