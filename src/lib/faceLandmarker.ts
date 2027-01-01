import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import {
  assessLightingFromImage,
  assessPose,
  calculateFacialMeasurements,
  classifyFaceShape,
  computeFaceBoundingBox,
  computeMeasurementSpread,
  CONFIDENCE_SCORE_BANDS,
  medianFacialMeasurements,
} from '@/lib/faceGeometry';
import {
  assessSharpnessFromImage,
  checkCropVisibility,
  checkLandmarkCompleteness,
  estimateYawAngleDeg,
  evaluatePortraitQuality,
  PERSPECTIVE_CLOSE_UP_HEIGHT_RATIO,
  PERSPECTIVE_CLOSE_UP_WIDTH_RATIO,
  type QualityGateOutcome,
} from '@/lib/faceQuality';
import { drawFrameToCanvas } from '@/lib/imagePreprocessing';
import {
  evaluateCaptureFrameCompatibility,
  MAX_METRIC_SPREAD_THRESHOLDS,
  type CaptureFrameMetrics,
} from '@/lib/liveGuidance';
import type {
  AnalysisErrorCode,
  CaptureStabilitySummary,
  FaceAnalysisResult,
  FaceBoundingBox,
  FaceResolutionMetrics,
  FaceShapeId,
  FacialMeasurements,
  LightingAssessment,
  NormalizedLandmarkPoint,
  PoseAssessment,
  SharpnessAssessment,
} from '@/types/styling';

const LOCAL_WASM_PATH = '/mediapipe/wasm';
const CDN_WASM_FALLBACK =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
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
let cachedWasmPath: string = LOCAL_WASM_PATH;
let cachedModelPath: string = LOCAL_MODEL_PATH;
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
  wasmPath: string,
  modelAssetPath: string,
  delegate: 'GPU' | 'CPU'
): Promise<FaceLandmarker> {
  const { FilesetResolver, FaceLandmarker: MpFaceLandmarker } = await import(
    '@mediapipe/tasks-vision'
  );
  const vision = await FilesetResolver.forVisionTasks(wasmPath);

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
    const wasmPaths = [LOCAL_WASM_PATH, CDN_WASM_FALLBACK];
    const modelPaths = [LOCAL_MODEL_PATH, CDN_MODEL_FALLBACK];
    const delegates: Array<'GPU' | 'CPU'> = ['GPU', 'CPU'];
    let lastError: unknown;

    for (const wasmPath of wasmPaths) {
      for (const modelPath of modelPaths) {
        for (const delegate of delegates) {
          try {
            const instance = await createLandmarkerWithDelegate(wasmPath, modelPath, delegate);
            cachedLandmarker = instance;
            cachedDelegate = delegate;
            cachedWasmPath = wasmPath;
            cachedModelPath = modelPath;
            return { instance, delegate };
          } catch (err) {
            lastError = err;
          }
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
      const cpuInstance = await createLandmarkerWithDelegate(
        cachedWasmPath,
        cachedModelPath,
        'CPU'
      );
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

/* -------------------------------------------------------------------------- */
/*  Lazy VIDEO-mode FaceLandmarker for Public Live 3D Eyewear Try-On          */
/*  Strictly reuses the exact same WASM fileset & model asset as analysis,    */
/*  without modifying the IMAGE-mode analysis singleton or any thresholds.    */
/* -------------------------------------------------------------------------- */

let cachedLiveLandmarker: FaceLandmarker | null = null;
let cachedLiveDelegate: 'GPU' | 'CPU' = 'CPU';
let cachedLiveWasmPath: string = LOCAL_WASM_PATH;
let cachedLiveModelPath: string = LOCAL_MODEL_PATH;
let liveLoadingPromise: Promise<{ instance: FaceLandmarker; delegate: 'GPU' | 'CPU' }> | null = null;
let liveGeneration = 0;

async function createVideoLandmarkerWithDelegate(
  wasmPath: string,
  modelAssetPath: string,
  delegate: 'GPU' | 'CPU'
): Promise<FaceLandmarker> {
  const { FilesetResolver, FaceLandmarker: MpFaceLandmarker } = await import(
    '@mediapipe/tasks-vision'
  );
  const vision = await FilesetResolver.forVisionTasks(wasmPath);

  return withTfliteInfoDemoted(() =>
    MpFaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath,
        delegate,
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.45,
      minFacePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: true,
    })
  );
}

export async function warmupLiveTryOnLandmarker(): Promise<{
  instance: FaceLandmarker;
  delegate: 'GPU' | 'CPU';
}> {
  if (cachedLiveLandmarker) {
    return { instance: cachedLiveLandmarker, delegate: cachedLiveDelegate };
  }
  if (liveLoadingPromise) {
    return liveLoadingPromise;
  }

  const gen = liveGeneration;
  const promise = (async () => {
    const wasmPaths = [LOCAL_WASM_PATH, CDN_WASM_FALLBACK];
    const modelPaths = [LOCAL_MODEL_PATH, CDN_MODEL_FALLBACK];
    const delegates: Array<'GPU' | 'CPU'> = ['GPU', 'CPU'];
    let lastError: unknown;

    for (const wasmPath of wasmPaths) {
      for (const modelPath of modelPaths) {
        for (const delegate of delegates) {
          if (gen !== liveGeneration) {
            throw new FacialAnalysisError('model_error', 'Live face tracking was cancelled.');
          }
          try {
            const instance = await createVideoLandmarkerWithDelegate(wasmPath, modelPath, delegate);
            if (gen !== liveGeneration) {
              try {
                instance.close();
              } catch {
                // Ignore double-close on cancelled warmup
              }
              throw new FacialAnalysisError('model_error', 'Live face tracking was cancelled.');
            }
            cachedLiveLandmarker = instance;
            cachedLiveDelegate = delegate;
            cachedLiveWasmPath = wasmPath;
            cachedLiveModelPath = modelPath;
            return { instance, delegate };
          } catch (err) {
            if (gen !== liveGeneration) throw err;
            lastError = err;
          }
        }
      }
    }

    throw new FacialAnalysisError(
      'model_error',
      lastError instanceof Error
        ? `Unable to start live face tracking: ${lastError.message}`
        : 'Unable to start live face tracking right now.'
    );
  })();

  liveLoadingPromise = promise;

  try {
    return await promise;
  } finally {
    if (liveLoadingPromise === promise) {
      liveLoadingPromise = null;
    }
  }
}

export interface LiveTryOnDetection {
  landmarks: NormalizedLandmarkPoint[] | null;
  transformationMatrix: Float32Array | number[] | null;
  delegate: 'GPU' | 'CPU';
}

export async function detectLiveTryOnFrame(
  video: HTMLVideoElement,
  timestampMs: number
): Promise<LiveTryOnDetection> {
  const startGen = liveGeneration;
  const { instance, delegate } = await warmupLiveTryOnLandmarker();
  if (startGen !== liveGeneration) {
    return {
      landmarks: null,
      transformationMatrix: null,
      delegate: cachedLiveDelegate,
    };
  }

  let result;
  try {
    result = withTfliteInfoDemoted(() => instance.detectForVideo(video, timestampMs));
  } catch (err) {
    if (delegate === 'GPU') {
      disposeLiveTryOnLandmarker();
      const fallbackGen = liveGeneration;
      const cpuInstance = await createVideoLandmarkerWithDelegate(
        cachedLiveWasmPath,
        cachedLiveModelPath,
        'CPU'
      );
      if (fallbackGen !== liveGeneration) {
        try {
          cpuInstance.close();
        } catch {
          // Ignore double-close on cancelled fallback
        }
        return {
          landmarks: null,
          transformationMatrix: null,
          delegate: 'CPU',
        };
      }
      cachedLiveLandmarker = cpuInstance;
      cachedLiveDelegate = 'CPU';
      result = withTfliteInfoDemoted(() => cpuInstance.detectForVideo(video, timestampMs));
    } else {
      throw err;
    }
  }

  const face = result.faceLandmarks?.[0];
  if (!face || face.length < 468) {
    return {
      landmarks: null,
      transformationMatrix: null,
      delegate: cachedLiveDelegate,
    };
  }

  const matrix = result.facialTransformationMatrixes?.[0]?.data ?? null;
  return {
    landmarks: face.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z ?? 0 })),
    transformationMatrix: matrix,
    delegate: cachedLiveDelegate,
  };
}

export function disposeLiveTryOnLandmarker(): void {
  liveGeneration += 1;
  liveLoadingPromise = null;
  if (cachedLiveLandmarker) {
    try {
      cachedLiveLandmarker.close();
    } catch {
      // Ignore double-close errors during teardown
    }
    cachedLiveLandmarker = null;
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
      const cpuInstance = await createLandmarkerWithDelegate(
        cachedWasmPath,
        cachedModelPath,
        'CPU'
      );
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
    pitchRatio: frame.pose.pitchRatio,
  };
}

/**
 * Ranks valid frames in a camera burst so the cleanest frame — rather than
 * blindly frame 0 — anchors pose/lighting/sharpness checks and overlays.
 */
function scoreAnchorFrame(frame: EvaluatedFrame): number {
  const lightingBonus =
    frame.lighting.status === 'optimal'
      ? 35
      : frame.lighting.status === 'unavailable'
        ? 0
        : 12;
  const cropBonus = frame.qualityGate.reliability.cropStatus === 'clear' ? 20 : 0;
  const sharpBonus =
    frame.sharpness.status === 'sharp'
      ? 25 + Math.min(15, Math.max(0, (frame.sharpness.score - 85) / 16))
      : frame.sharpness.status === 'soft'
        ? 12
        : 0;
  const rollPenalty = Math.min(20, Math.abs(frame.pose.rollDeg) * 1.6);
  const yawPenalty = Math.min(20, estimateYawAngleDeg(frame.landmarks) * 1.2);
  const pitchPenalty =
    typeof frame.pose.pitchRatio === 'number'
      ? Math.min(18, Math.abs(frame.pose.pitchRatio - 0.36) * 90)
      : 0;
  return lightingBonus + cropBonus + sharpBonus - rollPenalty - yawPenalty - pitchPenalty;
}

function resolveLightingWeightScale(lighting: LightingAssessment): number {
  if (lighting.status === 'optimal') return 1;
  if (lighting.status === 'unavailable') return 0.85;
  if (
    (lighting.status === 'dim' && lighting.meanLuma < 42) ||
    (lighting.status === 'bright' && lighting.meanLuma > 232) ||
    (lighting.status === 'uneven' && lighting.leftRightDiff > 80)
  ) {
    return 0.55;
  }
  return 0.78;
}

function resolvePerspectiveRisk(frame: EvaluatedFrame): 'normal' | 'close_up' {
  const hRatio = frame.imageHeight > 0 ? frame.faceBox.height / frame.imageHeight : 0;
  const wRatio = frame.imageWidth > 0 ? frame.faceBox.width / frame.imageWidth : 0;
  return hRatio > PERSPECTIVE_CLOSE_UP_HEIGHT_RATIO || wRatio > PERSPECTIVE_CLOSE_UP_WIDTH_RATIO
    ? 'close_up'
    : 'normal';
}

function formatSpreadRejection(
  spread: ReturnType<typeof computeMeasurementSpread>
): string | null {
  if (spread.heightToWidth > MAX_METRIC_SPREAD_THRESHOLDS.heightToWidth) {
    return `height-to-width fluctuated by ${spread.heightToWidth.toFixed(2)}`;
  }
  if (spread.foreheadToCheek > MAX_METRIC_SPREAD_THRESHOLDS.foreheadToCheek) {
    return `forehead-to-cheek ratio fluctuated by ${spread.foreheadToCheek.toFixed(2)}`;
  }
  if (spread.jawToCheek > MAX_METRIC_SPREAD_THRESHOLDS.jawToCheek) {
    return `jaw-to-cheek ratio fluctuated by ${spread.jawToCheek.toFixed(2)}`;
  }
  if (spread.chinTaper > MAX_METRIC_SPREAD_THRESHOLDS.chinTaper) {
    return `chin taper fluctuated by ${spread.chinTaper.toFixed(2)}`;
  }
  if (
    spread.contourAngleDeg !== null &&
    spread.contourAngleDeg > MAX_METRIC_SPREAD_THRESHOLDS.contourAngleDeg
  ) {
    return `contour angle fluctuated by ${spread.contourAngleDeg.toFixed(1)}°`;
  }
  return null;
}

function buildAnalysisResult(
  frame: EvaluatedFrame,
  classification: ReturnType<typeof classifyFaceShape>,
  captureStability: CaptureStabilitySummary
): FaceAnalysisResult {
  const warnings =
    captureStability.manualOverrideWarning &&
    !frame.qualityGate.warnings.includes(captureStability.manualOverrideWarning)
      ? [captureStability.manualOverrideWarning, ...frame.qualityGate.warnings]
      : frame.qualityGate.warnings;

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
    captureStability,
    warnings,
  };
}

export async function analyzePortraitFromUrl(
  imageUrl: string,
  options?: {
    onStage?: (stage: AnalysisStage) => void;
    isCancelled?: () => boolean;
    source?: 'camera' | 'upload';
    manualOverrideWarning?: string | null;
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
    lightingWeightScale: resolveLightingWeightScale(frame.lighting),
  });

  const perspectiveRisk = resolvePerspectiveRisk(frame);
  const frameFaceHeightRatio =
    frame.imageHeight > 0 ? Math.round((frame.faceBox.height / frame.imageHeight) * 1000) / 1000 : 0;

  const captureStability: CaptureStabilitySummary = {
    source: options?.source ?? 'upload',
    framesCaptured: 1,
    framesAccepted: 1,
    framesRejected: 0,
    rejectionReasons: [],
    frameAgreementRatio: 1,
    distinctShapes: classification.primaryShape ? [classification.primaryShape] : [],
    metricSpread: computeMeasurementSpread([frame.measurements]),
    status: 'single_frame',
    anchorFrameIndex: 0,
    perspectiveRisk,
    frameFaceHeightRatio,
    manualOverrideWarning: options?.manualOverrideWarning ?? undefined,
    note:
      perspectiveRisk === 'close_up'
        ? 'Single photo analyzed with close-up framing. Stepping back slightly or using multi-frame live camera capture can improve consistency.'
        : 'Single uploaded photograph analyzed. Multi-frame live camera capture adds frame-to-frame stability verification.',
  };

  return buildAnalysisResult(frame, classification, captureStability);
}

/**
 * Multi-frame camera analysis: runs the exact same per-frame pipeline on each
 * captured frame, chooses the highest-quality valid frame as the anchor (not
 * blindly frame 0), keeps only frames compatible in position, size, roll, yaw,
 * and pitch, checks measurement dispersion across frames, and classifies from
 * the element-wise median of their measurements.
 *
 * If fewer than two frames are compatible or ratios fluctuate beyond reasonable
 * limits, the capture is rejected with `unstable_capture` and an actionable
 * reason instead of reporting misleading measurements.
 */
export async function analyzePortraitFromFrames(
  frameUrls: string[],
  options?: {
    onStage?: (stage: AnalysisStage) => void;
    isCancelled?: () => boolean;
    manualOverrideWarning?: string | null;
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

  if (!imgs[0].naturalWidth || !imgs[0].naturalHeight) {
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

  const validFrames: Array<{ index: number; frame: EvaluatedFrame }> = [];
  const rejectionReasons = new Set<string>();
  let lastFatalError: FacialAnalysisError | null = null;

  for (let i = 0; i < imgs.length; i += 1) {
    if (cancelled()) {
      throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
    }
    try {
      const detected = await detectFrameLandmarks(instance, delegate, imgs[i], cancelled);
      const evaluated = evaluateDetectedFrame(imgs[i], detected);
      if (evaluated.pose.status === 'strong_turn') {
        rejectionReasons.add('head turned too far');
        continue;
      }
      validFrames.push({ index: i, frame: evaluated });
    } catch (err) {
      if (err instanceof FacialAnalysisError && err.code !== 'model_error') {
        lastFatalError = err;
        rejectionReasons.add(
          err.code === 'partial_crop'
            ? 'face moved near frame edge'
            : err.code === 'extreme_pose'
              ? 'head angle too turned or tilted'
              : err.code === 'unstable_capture'
                ? 'frame too blurry'
                : err.code === 'no_face'
                  ? 'face left the frame'
                  : err.code === 'multiple_faces'
                    ? 'multiple faces entered frame'
                    : 'landmarks briefly lost'
        );
        continue;
      }
      throw err;
    }
  }

  emit('calculating_proportions');
  await yieldFrame();

  if (cancelled()) {
    throw new FacialAnalysisError('model_error', 'Analysis cancelled.');
  }

  if (validFrames.length === 0) {
    throw (
      lastFatalError ??
      new FacialAnalysisError(
        'unstable_capture',
        'No clear frontal frame was captured. Please hold still facing the camera and try again.'
      )
    );
  }

  // Pick the highest-quality valid frame as the anchor instead of blindly frame 0.
  const rankedFrames = [...validFrames].sort(
    (a, b) => scoreAnchorFrame(b.frame) - scoreAnchorFrame(a.frame)
  );
  const primaryEntry = rankedFrames[0];
  const primary = primaryEntry.frame;
  const primaryMetrics = captureFrameMetrics(primary);
  const compatible: EvaluatedFrame[] = [primary];

  for (let i = 1; i < rankedFrames.length; i += 1) {
    const candidate = rankedFrames[i].frame;
    const check = evaluateCaptureFrameCompatibility(primaryMetrics, captureFrameMetrics(candidate));
    if (!check.compatible) {
      if (check.reason) rejectionReasons.add(check.reason);
      continue;
    }
    compatible.push(candidate);
  }

  if (compatible.length < 2) {
    const reasonText =
      rejectionReasons.size > 0
        ? ` (${Array.from(rejectionReasons).slice(0, 2).join('; ')})`
        : '';
    throw new FacialAnalysisError(
      'unstable_capture',
      `Frames were not steady enough to produce a reliable measurement${reasonText}. Keep your head centered, chin level, and hold still while capturing again.`
    );
  }

  const metricSpread = computeMeasurementSpread(compatible.map((f) => f.measurements));
  const spreadIssue = formatSpreadRejection(metricSpread);
  if (spreadIssue) {
    throw new FacialAnalysisError(
      'unstable_capture',
      `Measurements varied too widely across frames (${spreadIssue}). Hold still in even lighting and capture again for a dependable result.`
    );
  }

  const measurements = medianFacialMeasurements(compatible.map((f) => f.measurements));
  const qualityAdjustment = {
    extraPenalty: primary.qualityGate.extraPenalty,
    confidenceCap: primary.qualityGate.confidenceCap,
    unreliableMeasurements: primary.qualityGate.reliability.unreliableMeasurements,
    lightingWeightScale: resolveLightingWeightScale(primary.lighting),
  };

  let classification = classifyFaceShape(
    measurements,
    primary.pose,
    primary.lighting,
    qualityAdjustment
  );

  // Rank each accepted frame individually to measure real shape agreement.
  const frameShapeList: FaceShapeId[] = compatible
    .map(
      (f) =>
        classifyFaceShape(f.measurements, f.pose, f.lighting, {
          ...qualityAdjustment,
          lightingWeightScale: resolveLightingWeightScale(f.lighting),
        }).primaryShape
    )
    .filter((s): s is FaceShapeId => s !== null);

  const distinctShapes = Array.from(new Set(frameShapeList));
  const shapeCounts = new Map<FaceShapeId, number>();
  for (const s of frameShapeList) {
    shapeCounts.set(s, (shapeCounts.get(s) ?? 0) + 1);
  }
  const winningCount = classification.primaryShape
    ? shapeCounts.get(classification.primaryShape) ?? 0
    : 0;
  const frameAgreementRatio =
    frameShapeList.length > 0
      ? Math.round((winningCount / frameShapeList.length) * 100) / 100
      : 0;

  const hasShapeDisagreement = distinctShapes.length > 1;
  const perspectiveRisk = resolvePerspectiveRisk(primary);
  const frameFaceHeightRatio =
    primary.imageHeight > 0
      ? Math.round((primary.faceBox.height / primary.imageHeight) * 1000) / 1000
      : 0;
  const hasManualOverride = Boolean(options?.manualOverrideWarning);
  const isBorderlineStability =
    hasShapeDisagreement ||
    compatible.length < Math.min(3, imgs.length) ||
    hasManualOverride ||
    perspectiveRisk === 'close_up' ||
    primary.qualityGate.reliability.overall === 'low';

  if (hasShapeDisagreement) {
    classification = {
      ...classification,
      confidenceLevel: 'borderline',
      confidenceScore: Math.min(
        CONFIDENCE_SCORE_BANDS.borderline.max,
        classification.confidenceScore
      ),
      limitations: [
        ...classification.limitations,
        `Frame agreement: ${winningCount} of ${compatible.length} steady frames agreed on the leading shape (readings split between ${distinctShapes.join(' and ')}), so confidence is reported as borderline.`,
      ],
    };
  }

  const rejectionList = Array.from(rejectionReasons);
  const stabilityNote = hasShapeDisagreement
    ? `Frames were split between ${distinctShapes.join(' and ')} (${winningCount}/${compatible.length} aligned). Your proportions sit near a boundary — retrying at arm’s length in even light can help confirm.`
    : perspectiveRisk === 'close_up'
      ? `${compatible.length} of ${imgs.length} frames aligned steadily, but close-up distance can subtly skew facial ratios. Step back slightly if comparing across captures.`
      : compatible.length < Math.min(3, imgs.length)
        ? `Only ${compatible.length} of ${imgs.length} captured frames stayed steady${rejectionList.length > 0 ? ` (${rejectionList[0]})` : ''}. Retake while holding still for stronger verification.`
        : `All ${compatible.length} accepted frames aligned consistently (${Math.round(frameAgreementRatio * 100)}% shape agreement).`;

  const captureStability: CaptureStabilitySummary = {
    source: 'camera',
    framesCaptured: imgs.length,
    framesAccepted: compatible.length,
    framesRejected: Math.max(0, imgs.length - compatible.length),
    rejectionReasons: rejectionList,
    frameAgreementRatio,
    distinctShapes,
    metricSpread,
    status: isBorderlineStability ? 'borderline' : 'reliable',
    anchorFrameIndex: primaryEntry.index,
    perspectiveRisk,
    frameFaceHeightRatio,
    manualOverrideWarning: options?.manualOverrideWarning ?? undefined,
    note: stabilityNote,
  };

  return buildAnalysisResult({ ...primary, measurements }, classification, captureStability);
}
