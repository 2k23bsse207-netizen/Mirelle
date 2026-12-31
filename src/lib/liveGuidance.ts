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
  | 'lighting_unavailable'
  | 'blurry'
  | 'sharpness_unavailable'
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

/**
 * Normalized frame-relative thresholds (resolution-independent).
 *
 * Distance band derivation (measured against the old 0.27–0.80 / 0.16–0.72
 * band — the width bounds bind first on portrait phones, the height bounds on
 * landscape laptops, so effective bands were ~0.27–0.567 (9:16) and
 * ~0.40–0.80 (16:9), a ≈2.0–2.1× spread in apparent face size, i.e. the
 * camera-to-subject distance could vary ~2× between two "ready" captures and
 * still pass. Perspective distortion scales inversely with subject distance,
 * so that spread is the dominant source of close-vs-far disagreement.
 *
 * New bounds cut the spread to ≈1.78× (9:16: 0.30–0.535) and ≈1.56× (16:9:
 * 0.42–0.66) while staying reachable at natural distances:
 * - min height 0.30 keeps phone-at-arm's-length framing (0.38–0.50) easy;
 *   on laptops the width bound (0.17) still binds at ≈0.42, only 6% above
 *   the old ≈0.40, so no awkward lean-in is required.
 * - max height 0.66 keeps the full face inside the 0.025 edge margin at the
 *   worst allowed centering (0.48 ± 0.17) and excludes the extreme close-ups
 *   that produced the strongest perspective skew.
 */
export const LIVE_GUIDANCE_THRESHOLDS = {
  minHeightRatio: 0.32,
  maxHeightRatio: 0.60,
  minWidthRatio: 0.17,
  maxWidthRatio: 0.62,
  centerXTolerance: 0.13,
  centerYTolerance: 0.14,
  targetCenterY: 0.48,
  edgeMarginRatio: 0.03,
  maxYawAsymmetry: 0.13,
  maxYawAngleDeg: 16,
  maxRollDeg: 7.0,
  /** Neutral MediaPipe nose-tip vertical ratio between eye midpoint and chin. */
  minPitchRatio: 0.29,
  maxPitchRatio: 0.46,
  /** Minimum central-ellipse Laplacian variance matching post-capture blurry cutoff. */
  minLiveSharpnessScore: 28,
  /** Max normalized frame-to-frame shift allowed before flagging motion. */
  maxCenterMotionDelta: 0.038,
  maxSizeMotionDelta: 0.044,
  maxRollMotionDeltaDeg: 5.5,
} as const;

/** Target oval geometry expressed as fractions of the standardized frame. */
export const OVAL_GUIDE_GEOMETRY = {
  targetCenterY: LIVE_GUIDANCE_THRESHOLDS.targetCenterY,
  targetHeightRatio: 0.50,
  aspectRatio: 3 / 4,
} as const;

/**
 * Yaw is estimated from cheekbone z-depth and runs noticeably noisier than
 * roll, so cross-frame yaw tolerance is slightly looser than the 5.5° roll
 * motion tolerance. A real head turn within a burst exceeds this quickly.
 */
export const MAX_CAPTURE_YAW_DELTA_DEG = 6;
/** Maximum allowed chin up/down pitch ratio shift across frames in one burst. */
export const MAX_CAPTURE_PITCH_DELTA = 0.06;

/**
 * Maximum acceptable max − min dispersion across accepted frames in a single
 * burst. Captures fluctuating beyond these limits are rejected as unstable
 * instead of silently averaging incompatible measurements.
 */
export const MAX_METRIC_SPREAD_THRESHOLDS = {
  heightToWidth: 0.08,
  foreheadToCheek: 0.06,
  jawToCheek: 0.06,
  chinTaper: 0.07,
  contourAngleDeg: 10,
} as const;

export interface CaptureFrameMetrics {
  centerXRatio: number;
  centerYRatio: number;
  widthRatio: number;
  heightRatio: number;
  rollDeg: number;
  yawAngleDeg: number;
  pitchRatio?: number;
}

export interface FrameCompatibilityResult {
  compatible: boolean;
  reason?: string;
}

/**
 * Explains why a secondary frame is rejected from median combination, checking
 * center shift, apparent distance change, roll, yaw, and (when provided) pitch.
 */
export function evaluateCaptureFrameCompatibility(
  primary: CaptureFrameMetrics,
  frame: CaptureFrameMetrics
): FrameCompatibilityResult {
  const centerDelta = Math.hypot(
    frame.centerXRatio - primary.centerXRatio,
    frame.centerYRatio - primary.centerYRatio
  );
  if (centerDelta > LIVE_GUIDANCE_THRESHOLDS.maxCenterMotionDelta) {
    return { compatible: false, reason: 'face shifted position' };
  }
  const sizeDelta = Math.max(
    Math.abs(frame.widthRatio - primary.widthRatio),
    Math.abs(frame.heightRatio - primary.heightRatio)
  );
  if (sizeDelta > LIVE_GUIDANCE_THRESHOLDS.maxSizeMotionDelta) {
    return { compatible: false, reason: 'camera distance changed' };
  }
  const rollDelta = Math.abs(frame.rollDeg - primary.rollDeg);
  if (rollDelta > LIVE_GUIDANCE_THRESHOLDS.maxRollMotionDeltaDeg) {
    return { compatible: false, reason: 'head tilted' };
  }
  const yawDelta = Math.abs(frame.yawAngleDeg - primary.yawAngleDeg);
  if (yawDelta > MAX_CAPTURE_YAW_DELTA_DEG) {
    return { compatible: false, reason: 'head rotated left or right' };
  }
  if (
    typeof primary.pitchRatio === 'number' &&
    typeof frame.pitchRatio === 'number' &&
    Math.abs(frame.pitchRatio - primary.pitchRatio) > MAX_CAPTURE_PITCH_DELTA
  ) {
    return { compatible: false, reason: 'chin angle shifted up or down' };
  }
  return { compatible: true };
}

/**
 * Decides whether a secondary capture frame may be combined with the primary
 * frame. Reuses the proven live-motion tolerances (center 0.038 / size 0.044 /
 * roll 5.5°) plus yaw and optional pitch tolerances — frames outside these
 * bounds are treated as different poses and must never be median-blended.
 */
export function areCaptureFramesCompatible(
  primary: CaptureFrameMetrics,
  frame: CaptureFrameMetrics
): boolean {
  return evaluateCaptureFrameCompatibility(primary, frame).compatible;
}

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
      { id: 'lighting', label: 'Lighting', ok: false },
      { id: 'sharpness', label: 'Sharp & steady', ok: false },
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

function isLightingAcceptable(lighting: LightingAssessment | null): boolean {
  return Boolean(lighting && lighting.status === 'optimal');
}

function isSharpnessAcceptable(sharpness: SharpnessAssessment | null): boolean {
  if (!sharpness || sharpness.status === 'unavailable') return false;
  return (
    sharpness.status !== 'blurry' &&
    sharpness.score >= LIVE_GUIDANCE_THRESHOLDS.minLiveSharpnessScore
  );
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
        { id: 'lighting', label: 'Lighting', ok: false },
        { id: 'sharpness', label: 'Sharp & steady', ok: false },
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
        { id: 'lighting', label: 'Lighting', ok: isLightingAcceptable(lighting) },
        { id: 'sharpness', label: 'Sharp & steady', ok: isSharpnessAcceptable(sharpness) },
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

  // Lighting & live sharpness/motion checks: missing or failed checks stay unknown, never healthy.
  const lightingOk = isLightingAcceptable(lighting);
  const isBlurry =
    sharpness !== null &&
    (sharpness.status === 'blurry' ||
      (sharpness.status !== 'unavailable' &&
        sharpness.score < LIVE_GUIDANCE_THRESHOLDS.minLiveSharpnessScore));
  const sharpnessOk = isSharpnessAcceptable(sharpness) && !motion.isMoving;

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
    primaryMessage = 'Lower your chin slightly and keep the camera at eye level.';
  } else if (isLookingDown) {
    code = 'pitch_up';
    primaryMessage = 'Raise your chin slightly and keep the camera at eye level.';
  } else if (!lighting || lighting.status === 'unavailable') {
    code = 'lighting_unavailable';
    primaryMessage = 'Lighting check unavailable — face a steady light source.';
  } else if (lighting.status === 'dim') {
    code = 'poor_lighting';
    primaryMessage = 'More light needed — face a window or brighter light.';
  } else if (lighting.status === 'bright') {
    code = 'overexposed';
    primaryMessage = 'Lighting is too bright — step into softer indirect light.';
  } else if (lighting.status === 'uneven') {
    code = 'uneven_lighting';
    primaryMessage = 'Lighting is uneven — turn toward softer frontal light.';
  } else if (!sharpness || sharpness.status === 'unavailable') {
    code = 'sharpness_unavailable';
    primaryMessage = 'Focus check unavailable — hold still while the camera adjusts.';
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
        : code === 'poor_lighting' ||
            code === 'overexposed' ||
            code === 'uneven_lighting' ||
            code === 'lighting_unavailable'
          ? 'Check lighting'
          : code === 'blurry' || code === 'sharpness_unavailable'
            ? 'Check focus'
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
