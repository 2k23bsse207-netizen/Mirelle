import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import {
  assessLightingFromImage,
  assessPose,
  calculateFacialMeasurements,
  classifyFaceShape,
  computeFaceBoundingBox,
  CONFIDENCE_SCORE_BANDS,
  medianFacialMeasurements,
} from '@/lib/faceGeometry';
import {
  assessSharpnessFromImage,
  checkCropVisibility,
  checkLandmarkCompleteness,
  estimateYawAngleDeg,
  evaluatePortraitQuality,
  type QualityGateOutcome,
} from '@/lib/faceQuality';
import { drawFrameToCanvas } from '@/lib/imagePreprocessing';
import {
  areCaptureFramesCompatible,
  type CaptureFrameMetrics,
} from '@/lib/liveGuidance';
import type {
  AnalysisErrorCode,
  FaceAnalysisResult,
  FaceBoundingBox,
  FaceResolutionMetrics,
  FacialMeasurements,
  LightingAssessment,
  NormalizedLandmarkPoint,
  PoseAssessment,
  SharpnessAssessment,
} from '@/types/styling';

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
export const MAX_INFERENCE_DIMENSION = 1024;

export function calculateInferenceDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxDim: number = MAX_INFERENCE_DIMENSION
): { width: number; height: number; downscaled: boolean } {
  const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));
  return {
    width,
    height,
    downscaled: width < naturalWidth || height < naturalHeight,
  };
}

function prepareInferenceCanvas(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
} {
  const { width: w, height: h } = calculateInferenceDimensions(
    img.naturalWidth,
    img.naturalHeight
  );

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawFrameToCanvas(ctx, img, w, h);
  }
  return { canvas, width: w, height: h };
}

/** Everything the existing quality pipeline produces for one analyzed frame. */
interface EvaluatedFrame {
  imageWidth: number;
  imageHeight: number;
  landmarks: NormalizedLandmarkPoint[];
  faceBox: FaceBoundingBox;
  pose: PoseAssessment;
  lighting: LightingAssessment;
  sharpness: SharpnessAssessment;
  qualityGate: QualityGateOutcome;
  measurements: FacialMeasurements;
  faceResolution: FaceResolutionMetrics;
}

/**
 * Detection half of the per-frame pipeline: MediaPipe detect with the
 * GPU→CPU fallback, cancellation check, and the single-face rules.
 * Returns raw landmarks; measurement/quality work happens separately so the
 * analysis-stage callbacks fire in their original order.
 */
interface DetectedFrame {
  landmarks: NormalizedLandmarkPoint[];
  inferenceWidth: number;
  inferenceHeight: number;
}

async function detectFrameLandmarks(
  instance: FaceLandmarker,
  delegate: 'GPU' | 'CPU',
  img: HTMLImageElement,
  cancelled: () => boolean
): Promise<DetectedFrame> {
  const inference = prepareInferenceCanvas(img);
  const inferenceCanvas = inference.canvas;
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

  return {
    landmarks: faces[0].map((lm) => ({
      x: lm.x,
      y: lm.y,
      z: lm.z ?? 0,
    })),
    inferenceWidth: inference.width,
    inferenceHeight: inference.height,
  };
}

/**
 * Measurement half of the per-frame pipeline: landmark-completeness rules,
 * every existing lighting / blur / pose / crop quality gate, then raw
 * measurements. All validation and error behaviour is identical to the
 * original single-frame path.
 */
function evaluateDetectedFrame(
  img: HTMLImageElement,
  detected: DetectedFrame
): EvaluatedFrame {
  const { landmarks, inferenceWidth, inferenceHeight } = detected;
  const imageWidth = img.naturalWidth;
  const imageHeight = img.naturalHeight;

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
  const effectiveFaceBox = computeFaceBoundingBox(landmarks, inferenceWidth, inferenceHeight);
  const faceResolution: FaceResolutionMetrics = {
    originalImageWidth: imageWidth,
    originalImageHeight: imageHeight,
    inferenceWidth,
    inferenceHeight,
    originalFaceBox: faceBox,
    effectiveFaceBox,
  };
  const pose = assessPose(landmarks, imageWidth, imageHeight);
  const lighting = assessLightingFromImage(img, faceBox);
  const sharpness = assessSharpnessFromImage(img, faceBox);

  const qualityGate = evaluatePortraitQuality({
    completeness,
    crop,
    faceBox,
    faceResolution,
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

  return {
    imageWidth,
    imageHeight,
    landmarks,
    faceBox,
    faceResolution,
    pose,
    lighting,
    sharpness,
    qualityGate,
    measurements,
  };
}

/** Frame-relative geometry used for cross-frame stability checks. */
function captureFrameMetrics(frame: EvaluatedFrame): CaptureFrameMetrics {
  return {
    centerXRatio: (frame.faceBox.minX + frame.faceBox.width / 2) / frame.imageWidth,
    centerYRatio: (frame.faceBox.minY + frame.faceBox.height / 2) / frame.imageHeight,
    widthRatio: frame.faceBox.width / frame.imageWidth,
    heightRatio: frame.faceBox.height / frame.imageHeight,
    rollDeg: frame.pose.rollDeg,
    yawAngleDeg: estimateYawAngleDeg(frame.landmarks),
  };
}

function buildAnalysisResult(
  frame: EvaluatedFrame,
  classification: ReturnType<typeof classifyFaceShape>
): FaceAnalysisResult {
  return {
    analyzedAt: Date.now(),
    engine: 'MediaPipe Face Landmarker (on-device)',
    delegate: cachedDelegate,
    imageWidth: frame.imageWidth,
    imageHeight: frame.imageHeight,
    faceBox: frame.faceBox,
    faceResolution: frame.faceResolution,
    landmarks: frame.landmarks,
    measurements: frame.measurements,
    primaryShape: classification.primaryShape,
    secondaryShape: classification.secondaryShape,
    confidenceLevel: classification.confidenceLevel,
    confidenceScore: classification.confidenceScore,
    summary: classification.summary,
    classificationReasons: classification.classificationReasons,
    limitations: classification.limitations,
    shapeScores: classification.shapeScores,
    lighting: frame.lighting,
    pose: frame.pose,
    sharpness: frame.sharpness,
    reliability: frame.qualityGate.reliability,
    warnings: frame.qualityGate.warnings,
  };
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

  const detected = await detectFrameLandmarks(instance, delegate, img, cancelled);

  emit('calculating_proportions');
  await yieldFrame();

  const frame = evaluateDetectedFrame(img, detected);
  const classification = classifyFaceShape(frame.measurements, frame.pose, frame.lighting, {
    extraPenalty: frame.qualityGate.extraPenalty,
    confidenceCap: frame.qualityGate.confidenceCap,
    unreliableMeasurements: frame.qualityGate.reliability.unreliableMeasurements,
  });

  return buildAnalysisResult(frame, classification);
}

/**
 * Multi-frame camera analysis: runs the exact same per-frame pipeline on each
 * captured frame, keeps only frames geometrically compatible with the primary
 * frame (same pose/position within the proven live-motion tolerances), then
 * classifies from the element-wise median of their measurements so random
 * landmark jitter cancels out. Lighting, blur, pose and image-quality checks
 * all still come from the primary frame — nothing is relaxed.
 *
 * If fewer than two frames are compatible the capture is rejected with
 * `unstable_capture` (requesting another capture) instead of being averaged.
 * If individually-ranked frames disagree with the median winner, confidence is
 * honestly capped at `borderline`.
 */
export async function analyzePortraitFromFrames(
  frameUrls: string[],
  options?: {
    onStage?: (stage: AnalysisStage) => void;
    isCancelled?: () => boolean;
  }
): Promise<FaceAnalysisResult> {
  if (frameUrls.length === 0) {
    throw new FacialAnalysisError(
      'model_error',
      'No captured frames were provided for analysis.'
    );
  }

  const emit = (stage: AnalysisStage) => options?.onStage?.(stage);
  const cancelled = () => Boolean(options?.isCancelled?.());

  emit('loading_model');
  await yieldFrame();

  const imgs = await Promise.all(frameUrls.map(loadBitmapImage));
  if (cancelled()) {
    throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
  }

  const primaryImg = imgs[0];
  if (!primaryImg.naturalWidth || !primaryImg.naturalHeight) {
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

  const primaryDetected = await detectFrameLandmarks(
    instance,
    delegate,
    primaryImg,
    cancelled
  );

  emit('calculating_proportions');
  await yieldFrame();

  const primary = evaluateDetectedFrame(primaryImg, primaryDetected);

  // Secondary frames are accepted only when they pass the same detection and
  // quality rules AND stay compatible with the primary frame's pose/position.
  const primaryMetrics = captureFrameMetrics(primary);
  const compatible: EvaluatedFrame[] = [primary];

  for (let i = 1; i < imgs.length; i += 1) {
    if (cancelled()) {
      throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
    }
    let secondary: EvaluatedFrame;
    try {
      const secondaryDetected = await detectFrameLandmarks(
        instance,
        delegate,
        imgs[i],
        cancelled
      );
      secondary = evaluateDetectedFrame(imgs[i], secondaryDetected);
    } catch (err) {
      // A frame that fails detection or a quality gate is incompatible with
      // the primary frame — skip it. Cancellation and unexpected errors
      // still propagate.
      if (err instanceof FacialAnalysisError && err.code !== 'model_error') {
        continue;
      }
      throw err;
    }
    if (secondary.pose.status === 'strong_turn') {
      continue;
    }
    if (!areCaptureFramesCompatible(primaryMetrics, captureFrameMetrics(secondary))) {
      continue;
    }
    compatible.push(secondary);
  }

  if (cancelled()) {
    throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
  }

  if (compatible.length < 2) {
    throw new FacialAnalysisError(
      'unstable_capture',
      'Your face moved between the captured frames, so a steady measurement could not be formed. Please hold still and capture again.'
    );
  }

  const measurements = medianFacialMeasurements(
    compatible.map((f) => f.measurements)
  );
  const qualityAdjustment = {
    extraPenalty: primary.qualityGate.extraPenalty,
    confidenceCap: primary.qualityGate.confidenceCap,
    unreliableMeasurements: primary.qualityGate.reliability.unreliableMeasurements,
  };

  let classification = classifyFaceShape(
    measurements,
    primary.pose,
    primary.lighting,
    qualityAdjustment
  );

  // Honest downgrade: if ranking the frames individually disagrees with the
  // median winner, never imply more certainty than the frames support.
  const frameShapes = new Set(
    compatible.map(
      (f) =>
        classifyFaceShape(f.measurements, primary.pose, primary.lighting, qualityAdjustment)
          .primaryShape
    )
  );
  if (frameShapes.size > 1) {
    classification = {
      ...classification,
      confidenceLevel: 'borderline',
      confidenceScore: Math.min(
        CONFIDENCE_SCORE_BANDS.borderline.max,
        classification.confidenceScore
      ),
      limitations: [
        ...classification.limitations,
        'Frame agreement: the captured frames did not all rank the same leading shape, so confidence is reported as borderline. Capturing again at the guided distance may give a steadier reading.',
      ],
    };
  }

  return buildAnalysisResult({ ...primary, measurements }, classification);
}
