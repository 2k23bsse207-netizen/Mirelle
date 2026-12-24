import {
  assessLightingFromImage,
  assessPose,
  computeFaceBoundingBox,
  LANDMARK_INDICES,
} from '@/lib/faceGeometry';
import {
  assessSharpnessFromImage,
  checkCropVisibility,
  checkLandmarkCompleteness,
  estimateYawAngleDeg,
} from '@/lib/faceQuality';
import type {
  FaceBoundingBox,
  LightingAssessment,
  NormalizedLandmarkPoint,
  PoseAssessment,
  SharpnessAssessment,
} from '@/types/styling';

export type GuidanceStatus = 'ready' | 'adjusting' | 'no_face';

export type GuidanceCode =
  | 'no_face'
  | 'multiple_faces'
  | 'incomplete_landmarks'
  | 'partial_crop'
  | 'too_far'
  | 'too_close'
  | 'shift_left'
  | 'shift_right'
  | 'too_high'
  | 'too_low'
  | 'turn_left'
  | 'turn_right'
  | 'tilt_head'
  | 'pitch_up'
  | 'pitch_down'
  | 'poor_lighting'
  | 'overexposed'
  | 'uneven_lighting'
  | 'blurry'
  | 'moving'
  | 'ready';

export interface GuidanceCheckItem {
  id: 'face' | 'framing' | 'distance' | 'pose' | 'visible' | 'lighting' | 'sharpness';
  label: string;
  ok: boolean;
}

export interface FacePoseSnapshot {
  centerX: number;
  centerY: number;
  widthRatio: number;
  heightRatio: number;
  rollDeg: number;
  noseX: number;
  noseY: number;
}

export interface LiveGuidanceMetrics {
  heightRatio: number;
  widthRatio: number;
  centerXRatio: number;
  centerYRatio: number;
  yawAngleDeg: number;
  signedYawOffset: number;
  pitchRatio: number;
  motionDelta: number;
  sharpnessScore: number | null;
}

export interface LiveGuidanceResult {
  status: GuidanceStatus;
  code: GuidanceCode;
  statusLabel: string;
  primaryMessage: string;
  checks: GuidanceCheckItem[];
  faceBox: FaceBoundingBox | null;
  pose: PoseAssessment | null;
  lighting: LightingAssessment | null;
  sharpness: SharpnessAssessment | null;
  poseSnapshot: FacePoseSnapshot | null;
  metrics: LiveGuidanceMetrics | null;
  canAutoCapture: boolean;
  /** True when capture is allowed only with a gentle advisory warning. */
  isSuboptimal: boolean;
}

/** Normalized frame-relative thresholds (resolution-independent). */
export const LIVE_GUIDANCE_THRESHOLDS = {
  minHeightRatio: 0.27,
  maxHeightRatio: 0.80,
  minWidthRatio: 0.16,
  maxWidthRatio: 0.72,
  centerXTolerance: 0.15,
  centerYTolerance: 0.17,
  targetCenterY: 0.48,
  edgeMarginRatio: 0.025,
  maxYawAsymmetry: 0.16,
  maxYawAngleDeg: 21,
  maxRollDeg: 10.5,
  /** Neutral MediaPipe nose-tip vertical ratio between eye midpoint and chin. */
  minPitchRatio: 0.23,
  maxPitchRatio: 0.54,
  /** Minimum central-ellipse Laplacian variance on a ~360 px live frame. */
  minLiveSharpnessScore: 16,
  /** Max normalized frame-to-frame shift allowed before flagging motion. */
  maxCenterMotionDelta: 0.038,
  maxSizeMotionDelta: 0.044,
  maxRollMotionDeltaDeg: 5.5,
} as const;

export function createInitialGuidance(): LiveGuidanceResult {
  return {
    status: 'no_face',
    code: 'no_face',
    statusLabel: 'No face detected',
    primaryMessage: 'Position your face inside the oval guide.',
    checks: [
      { id: 'face', label: 'One face', ok: false },
      { id: 'framing', label: 'Centered', ok: false },
      { id: 'distance', label: 'Distance', ok: false },
      { id: 'pose', label: 'Head angle', ok: false },
      { id: 'visible', label: 'Unobstructed', ok: false },
      { id: 'lighting', label: 'Lighting', ok: true },
      { id: 'sharpness', label: 'Sharp & steady', ok: true },
    ],
    faceBox: null,
    pose: null,
    lighting: null,
    sharpness: null,
    poseSnapshot: null,
    metrics: null,
    canAutoCapture: false,
    isSuboptimal: true,
  };
}

/**
 * Estimates normalized vertical head pitch from eye midpoint, nose tip, and chin.
 * Lower values mean chin is lifted (looking up); higher values mean chin is tucked (looking down).
 */
export function estimatePitchRatio(landmarks: NormalizedLandmarkPoint[]): number {
  const eyeL = landmarks[LANDMARK_INDICES.eyeLeftOuter];
  const eyeR = landmarks[LANDMARK_INDICES.eyeRightOuter];
  const noseTip = landmarks[LANDMARK_INDICES.noseTip];
  const chin = landmarks[LANDMARK_INDICES.chin];
  if (!eyeL || !eyeR || !noseTip || !chin) return 0.38;

  const eyeMidY = (eyeL.y + eyeR.y) / 2;
  const upper = noseTip.y - eyeMidY;
  const lower = chin.y - noseTip.y;
  const total = upper + lower;
  if (total < 1e-5) return 0.38;

  return Math.round((upper / total) * 1000) / 1000;
}

/**
 * Computes signed horizontal nose asymmetry in screen coordinates.
 * Positive values mean the nose sits closer to the screen-left cheek (user turned toward screen-left).
 * Negative values mean the nose sits closer to the screen-right cheek (user turned toward screen-right).
 */
export function computeSignedYawOffset(landmarks: NormalizedLandmarkPoint[]): number {
  const noseTip = landmarks[LANDMARK_INDICES.noseTip];
  const cheek1 = landmarks[LANDMARK_INDICES.cheekLeft];
  const cheek2 = landmarks[LANDMARK_INDICES.cheekRight];
  if (!noseTip || !cheek1 || !cheek2) return 0;

  const screenLeftCheek = cheek1.x <= cheek2.x ? cheek1 : cheek2;
  const screenRightCheek = cheek1.x <= cheek2.x ? cheek2 : cheek1;

  const dLeft = Math.hypot(noseTip.x - screenLeftCheek.x, noseTip.y - screenLeftCheek.y);
  const dRight = Math.hypot(noseTip.x - screenRightCheek.x, noseTip.y - screenRightCheek.y);
  const sum = dLeft + dRight;
  if (sum < 1e-6) return 0;

  return Math.round(((dRight - dLeft) / sum) * 1000) / 1000;
}

/**
 * Evaluates frame-to-frame motion using purely normalized coordinates and roll angle.
 * Scales tolerance gently when frame intervals run slower than 260 ms (e.g. Intel Mac CPU fallback)
 * so ordinary micro-sway does not endlessly reset countdown stability.
 */
export function measureFrameMotion(
  previous: FacePoseSnapshot | null,
  current: FacePoseSnapshot,
  elapsedMs?: number
): { delta: number; isMoving: boolean } {
  if (!previous) {
    return { delta: 0, isMoving: false };
  }

  const intervalScale =
    typeof elapsedMs === 'number' && elapsedMs > 0
      ? Math.max(1, Math.min(2.4, elapsedMs / 260))
      : 1;

  const centerDelta = Math.hypot(
    current.centerX - previous.centerX,
    current.centerY - previous.centerY
  );
  const sizeDelta = Math.max(
    Math.abs(current.widthRatio - previous.widthRatio),
    Math.abs(current.heightRatio - previous.heightRatio)
  );
  const rollDelta = Math.abs(current.rollDeg - previous.rollDeg);

  const isMoving =
    centerDelta > LIVE_GUIDANCE_THRESHOLDS.maxCenterMotionDelta * intervalScale ||
    sizeDelta > LIVE_GUIDANCE_THRESHOLDS.maxSizeMotionDelta * intervalScale ||
    rollDelta > LIVE_GUIDANCE_THRESHOLDS.maxRollMotionDeltaDeg * intervalScale;

  return {
    delta: Math.round(Math.max(centerDelta, sizeDelta) * 1000) / 1000,
    isMoving,
  };
}

/**
 * Pure, deterministic positioning guidance computed strictly from real
 * MediaPipe 478-landmark coordinates and frame-normalized geometry.
 *
 * `isMirrored`: pass `true` when the analyzed frame matches a mirrored
 * front-camera preview (facingMode === 'user'), so left/right guidance
 * always aligns with the user's natural mirror movement.
 */
export function evaluateLiveGuidance(params: {
  facesCount: number;
  landmarks: NormalizedLandmarkPoint[] | null;
  frameWidth: number;
  frameHeight: number;
  lighting?: LightingAssessment | null;
  sharpness?: SharpnessAssessment | null;
  previousPose?: FacePoseSnapshot | null;
  elapsedMs?: number;
  isMirrored?: boolean;
}): LiveGuidanceResult {
  const {
    facesCount,
    landmarks,
    frameWidth,
    frameHeight,
    lighting = null,
    sharpness = null,
    previousPose = null,
    elapsedMs,
    isMirrored = true,
  } = params;

  if (facesCount > 1) {
    return {
      status: 'adjusting',
      code: 'multiple_faces',
      statusLabel: 'Multiple faces',
      primaryMessage: 'Only one face should be in frame. Ask others to step aside.',
      checks: [
        { id: 'face', label: 'One face', ok: false },
        { id: 'framing', label: 'Centered', ok: false },
        { id: 'distance', label: 'Distance', ok: false },
        { id: 'pose', label: 'Head angle', ok: false },
        { id: 'visible', label: 'Unobstructed', ok: false },
        { id: 'lighting', label: 'Lighting', ok: true },
        { id: 'sharpness', label: 'Sharp & steady', ok: true },
      ],
      faceBox: null,
      pose: null,
      lighting: null,
      sharpness: null,
      poseSnapshot: null,
      metrics: null,
      canAutoCapture: false,
      isSuboptimal: true,
    };
  }

  if (facesCount === 0 || !landmarks || !frameWidth || !frameHeight) {
    return createInitialGuidance();
  }

  const completeness = checkLandmarkCompleteness(landmarks);
  if (!completeness.requiredAnchorsPresent) {
    return {
      status: 'adjusting',
      code: 'incomplete_landmarks',
      statusLabel: 'Adjust position',
      primaryMessage: 'Keep your full face unobstructed and visible in the frame.',
      checks: [
        { id: 'face', label: 'One face', ok: true },
        { id: 'framing', label: 'Centered', ok: false },
        { id: 'distance', label: 'Distance', ok: false },
        { id: 'pose', label: 'Head angle', ok: false },
        { id: 'visible', label: 'Unobstructed', ok: false },
        { id: 'lighting', label: 'Lighting', ok: !lighting || lighting.status === 'optimal' },
        { id: 'sharpness', label: 'Sharp & steady', ok: true },
      ],
      faceBox: null,
      pose: null,
      lighting,
      sharpness,
      poseSnapshot: null,
      metrics: null,
      canAutoCapture: false,
      isSuboptimal: true,
    };
  }

  const crop = checkCropVisibility(landmarks);
  const faceBox = computeFaceBoundingBox(landmarks, frameWidth, frameHeight);
  const pose = assessPose(landmarks, frameWidth, frameHeight);
  const yawAngleDeg = estimateYawAngleDeg(landmarks);
  const signedYawOffset = computeSignedYawOffset(landmarks);
  const pitchRatio = estimatePitchRatio(landmarks);

  const heightRatio = faceBox.height / frameHeight;
  const widthRatio = faceBox.width / frameWidth;
  const centerXRatio = (faceBox.minX + faceBox.width / 2) / frameWidth;
  const centerYRatio = (faceBox.minY + faceBox.height / 2) / frameHeight;
  const noseTip = landmarks[LANDMARK_INDICES.noseTip];

  const poseSnapshot: FacePoseSnapshot = {
    centerX: centerXRatio,
    centerY: centerYRatio,
    widthRatio,
    heightRatio,
    rollDeg: pose.rollDeg,
    noseX: noseTip?.x ?? centerXRatio,
    noseY: noseTip?.y ?? centerYRatio,
  };

  const motion = measureFrameMotion(previousPose, poseSnapshot, elapsedMs);

  // Critical visibility & completeness checks
  const landmarksOk = true;
  const cropOk = crop.status !== 'partial';
  const visibleOk = landmarksOk && cropOk;

  // Normalized distance checks
  const isTooFar =
    heightRatio < LIVE_GUIDANCE_THRESHOLDS.minHeightRatio ||
    widthRatio < LIVE_GUIDANCE_THRESHOLDS.minWidthRatio;
  const nearEdgeCount = [
    faceBox.minY < frameHeight * LIVE_GUIDANCE_THRESHOLDS.edgeMarginRatio,
    faceBox.maxY > frameHeight * (1 - LIVE_GUIDANCE_THRESHOLDS.edgeMarginRatio),
    faceBox.minX < frameWidth * LIVE_GUIDANCE_THRESHOLDS.edgeMarginRatio,
    faceBox.maxX > frameWidth * (1 - LIVE_GUIDANCE_THRESHOLDS.edgeMarginRatio),
  ].filter(Boolean).length;
  const isTooClose =
    heightRatio > LIVE_GUIDANCE_THRESHOLDS.maxHeightRatio ||
    widthRatio > LIVE_GUIDANCE_THRESHOLDS.maxWidthRatio ||
    nearEdgeCount >= 2;
  const distanceOk = !isTooFar && !isTooClose;

  // Normalized centering checks
  const offsetX = centerXRatio - 0.5;
  const offsetY = centerYRatio - LIVE_GUIDANCE_THRESHOLDS.targetCenterY;
  const isOffX = Math.abs(offsetX) > LIVE_GUIDANCE_THRESHOLDS.centerXTolerance;
  const isOffY = Math.abs(offsetY) > LIVE_GUIDANCE_THRESHOLDS.centerYTolerance;
  const framingOk = !isOffX && !isOffY;

  // Pose checks (yaw, roll, pitch)
  const isTurned =
    pose.yawAsymmetry > LIVE_GUIDANCE_THRESHOLDS.maxYawAsymmetry ||
    yawAngleDeg > LIVE_GUIDANCE_THRESHOLDS.maxYawAngleDeg;
  const isTilted = Math.abs(pose.rollDeg) > LIVE_GUIDANCE_THRESHOLDS.maxRollDeg;
  const isLookingUp = pitchRatio < LIVE_GUIDANCE_THRESHOLDS.minPitchRatio;
  const isLookingDown = pitchRatio > LIVE_GUIDANCE_THRESHOLDS.maxPitchRatio;
  const poseOk = !isTurned && !isTilted && !isLookingUp && !isLookingDown;

  // Lighting & live sharpness/motion checks
  const lightingOk = !lighting || lighting.status === 'optimal';
  const isBlurry =
    sharpness !== null &&
    sharpness.status === 'blurry' &&
    sharpness.score < LIVE_GUIDANCE_THRESHOLDS.minLiveSharpnessScore;
  const sharpnessOk = !isBlurry && !motion.isMoving;

  const metrics: LiveGuidanceMetrics = {
    heightRatio: Math.round(heightRatio * 1000) / 1000,
    widthRatio: Math.round(widthRatio * 1000) / 1000,
    centerXRatio: Math.round(centerXRatio * 1000) / 1000,
    centerYRatio: Math.round(centerYRatio * 1000) / 1000,
    yawAngleDeg,
    signedYawOffset,
    pitchRatio,
    motionDelta: motion.delta,
    sharpnessScore: sharpness ? sharpness.score : null,
  };

  // Determine the single highest-priority corrective action
  let code: GuidanceCode = 'ready';
  let primaryMessage = "You're ready — hold still.";

  if (!landmarksOk) {
    code = 'incomplete_landmarks';
    primaryMessage = 'Keep your full face unobstructed and visible in the frame.';
  } else if (!cropOk) {
    code = 'partial_crop';
    primaryMessage = 'Part of your face is outside the frame. Center your full face.';
  } else if (isTooFar) {
    code = 'too_far';
    primaryMessage = 'Move slightly closer to the camera.';
  } else if (isTooClose) {
    code = 'too_close';
    primaryMessage = 'Move slightly farther back.';
  } else if (isOffX || isOffY) {
    // Report the dominant misalignment axis so instruction feels calm and actionable
    const normX = Math.abs(offsetX) / LIVE_GUIDANCE_THRESHOLDS.centerXTolerance;
    const normY = Math.abs(offsetY) / LIVE_GUIDANCE_THRESHOLDS.centerYTolerance;
    if (normX >= normY && isOffX) {
      // Mirrored preview: screen-left (offsetX < 0) is user's left -> move to their right.
      // Unmirrored rear camera: screen-left is subject's right -> move to their left.
      const shouldMoveRight = isMirrored ? offsetX < 0 : offsetX > 0;
      if (shouldMoveRight) {
        code = 'shift_right';
        primaryMessage = 'Move slightly to your right.';
      } else {
        code = 'shift_left';
        primaryMessage = 'Move slightly to your left.';
      }
    } else if (offsetY < 0) {
      code = 'too_high';
      primaryMessage = 'Your face is too high — lower slightly.';
    } else {
      code = 'too_low';
      primaryMessage = 'Your face is too low — move slightly higher.';
    }
  } else if (isTurned) {
    // signedYawOffset > 0 => nose closer to screen-left cheek.
    // Mirrored preview: turned left -> tell user to turn slightly to their right.
    const shouldTurnRight = isMirrored ? signedYawOffset > 0 : signedYawOffset < 0;
    if (Math.abs(signedYawOffset) < 0.04) {
      code = shouldTurnRight ? 'turn_right' : 'turn_left';
      primaryMessage = 'Face the camera straight on.';
    } else if (shouldTurnRight) {
      code = 'turn_right';
      primaryMessage = 'Turn your head slightly to your right.';
    } else {
      code = 'turn_left';
      primaryMessage = 'Turn your head slightly to your left.';
    }
  } else if (isTilted) {
    code = 'tilt_head';
    primaryMessage = 'Keep your head level.';
  } else if (isLookingUp) {
    code = 'pitch_down';
    primaryMessage = 'Lower your chin slightly.';
  } else if (isLookingDown) {
    code = 'pitch_up';
    primaryMessage = 'Raise your chin slightly.';
  } else if (lighting && lighting.status === 'dim') {
    code = 'poor_lighting';
    primaryMessage = 'More light needed — face a window or brighter light.';
  } else if (lighting && lighting.status === 'bright') {
    code = 'overexposed';
    primaryMessage = 'Lighting is too bright — step into softer indirect light.';
  } else if (lighting && lighting.status === 'uneven') {
    code = 'uneven_lighting';
    primaryMessage = 'Lighting is uneven — turn toward softer frontal light.';
  } else if (isBlurry) {
    code = 'blurry';
    primaryMessage = 'Hold still — camera image looks slightly blurry.';
  } else if (motion.isMoving) {
    code = 'moving';
    primaryMessage = 'Hold still for a moment.';
  }

  const allReady =
    visibleOk && distanceOk && framingOk && poseOk && lightingOk && sharpnessOk;

  return {
    status: allReady ? 'ready' : 'adjusting',
    code,
    statusLabel: allReady
      ? 'Ready'
      : code === 'moving'
        ? 'Hold still'
        : code === 'poor_lighting' || code === 'overexposed' || code === 'uneven_lighting'
          ? 'Check lighting'
          : code === 'blurry'
            ? 'Low focus'
            : 'Adjust position',
    primaryMessage,
    checks: [
      { id: 'face', label: 'One face', ok: true },
      { id: 'framing', label: 'Centered', ok: framingOk },
      { id: 'distance', label: 'Distance', ok: distanceOk },
      { id: 'pose', label: 'Head angle', ok: poseOk },
      { id: 'visible', label: 'Unobstructed', ok: visibleOk },
      { id: 'lighting', label: 'Lighting', ok: lightingOk },
      { id: 'sharpness', label: 'Sharp & steady', ok: sharpnessOk },
    ],
    faceBox,
    pose,
    lighting,
    sharpness,
    poseSnapshot,
    metrics,
    canAutoCapture: allReady,
    isSuboptimal: !allReady,
  };
}

/**
 * Convenience helper combining live frame luminance & sharpness sampling
 * with evaluateLiveGuidance. Never uploads or persists pixels.
 */
export function evaluateGuidanceFromCanvas(params: {
  sourceCanvas: HTMLCanvasElement;
  facesCount: number;
  landmarks: NormalizedLandmarkPoint[] | null;
  previousPose?: FacePoseSnapshot | null;
  elapsedMs?: number;
  isMirrored?: boolean;
  lightingCanvas?: HTMLCanvasElement;
  sharpnessCanvas?: HTMLCanvasElement;
}): LiveGuidanceResult {
  const {
    sourceCanvas,
    facesCount,
    landmarks,
    previousPose = null,
    elapsedMs,
    isMirrored = true,
    lightingCanvas,
    sharpnessCanvas,
  } = params;
  let lighting: LightingAssessment | null = null;
  let sharpness: SharpnessAssessment | null = null;

  if (facesCount === 1 && landmarks && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
    const box = computeFaceBoundingBox(landmarks, sourceCanvas.width, sourceCanvas.height);
    lighting = assessLightingFromImage(sourceCanvas, box, lightingCanvas);
    sharpness = assessSharpnessFromImage(sourceCanvas, box, sharpnessCanvas);
  }

  return evaluateLiveGuidance({
    facesCount,
    landmarks,
    frameWidth: sourceCanvas.width,
    frameHeight: sourceCanvas.height,
    lighting,
    sharpness,
    previousPose,
    elapsedMs,
    isMirrored,
  });
}
