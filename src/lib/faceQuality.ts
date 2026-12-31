import { FACE_CONTOUR_LOOPS, LANDMARK_INDICES } from '@/lib/faceGeometry';
import type {
  AnalysisErrorCode,
  FaceBoundingBox,
  FaceResolutionMetrics,
  LightingAssessment,
  MeasurementReliability,
  NormalizedLandmarkPoint,
  PoseAssessment,
  SharpnessAssessment,
  UnreliableMeasurementNote,
} from '@/types/styling';

export const MIN_REQUIRED_LANDMARKS = 468;

/**
 * Degenerate face-span floor below which MediaPipe anchor points collapse into
 * too few pixels for any meaningful ratio measurement. Smaller real faces
 * above this floor are analyzed with explicit reliability warnings instead of
 * being blocked by an arbitrary 240 × 240 image rule.
 */
export const MIN_USABLE_FACE_WIDTH_PX = 36;
export const MIN_USABLE_FACE_HEIGHT_PX = 44;

/** Below this face span, ratios remain calculable but lose sub-pixel stability. */
export const COMFORTABLE_FACE_WIDTH_PX = 76;
export const COMFORTABLE_FACE_HEIGHT_PX = 96;

/** Pose thresholds calibrated against MediaPipe nose-to-cheek asymmetry & 3D yaw. */
export const EXTREME_YAW_THRESHOLD = 0.34;
export const EXTREME_YAW_ANGLE_DEG = 38;
export const EXTREME_ROLL_DEG = 35;

/**
 * Post-capture vertical head-pitch warning thresholds (nose-tip vertical ratio
 * between eye midpoint and chin; straight-on faces typically sit ~0.31–0.44).
 * Non-fatal: warns honestly and caps confidence when chin is noticeably lifted or tucked.
 */
export const PITCH_WARN_MIN_RATIO = 0.29;
export const PITCH_WARN_MAX_RATIO = 0.46;

/**
 * Severe blur floor below which jaw, temple, and chin edges lose dependable
 * definition even on a full-resolution portrait capture.
 */
export const SEVERE_BLUR_REJECT_SCORE = 12;

/**
 * Normalized framing threshold above which 2D close-up wide-angle lens
 * perspective begins to noticeably alter apparent cheek/jaw/length ratios.
 */
export const PERSPECTIVE_CLOSE_UP_HEIGHT_RATIO = 0.66;
export const PERSPECTIVE_CLOSE_UP_WIDTH_RATIO = 0.68;

/**
 * Computes approximate 3D head yaw angle (degrees from straight-on) using
 * MediaPipe's normalized cheekbone coordinates (x and z share image-width scale).
 * Catches near-90° side profiles where 2D nose-to-cheek distances can collapse.
 */
export function estimateYawAngleDeg(
  landmarks: NormalizedLandmarkPoint[]
): number {
  const cheekL = landmarks[LANDMARK_INDICES.cheekLeft];
  const cheekR = landmarks[LANDMARK_INDICES.cheekRight];
  if (!cheekL || !cheekR) return 0;

  const dx = Math.abs(cheekR.x - cheekL.x);
  const dz = Math.abs(cheekR.z - cheekL.z);
  if (dx < 1e-6 && dz < 1e-6) return 0;
  return Math.round(((Math.atan2(dz, Math.max(1e-6, dx)) * 180) / Math.PI) * 10) / 10;
}

const REQUIRED_ANCHOR_INDICES: readonly number[] = Array.from(
  new Set(Object.values(LANDMARK_INDICES))
);

export interface LandmarkCompletenessReport {
  presentCount: number;
  requiredAnchorsPresent: boolean;
  missingAnchors: number[];
}

export function checkLandmarkCompleteness(
  landmarks: NormalizedLandmarkPoint[]
): LandmarkCompletenessReport {
  const missingAnchors: number[] = [];

  for (const idx of REQUIRED_ANCHOR_INDICES) {
    const lm = landmarks[idx];
    if (
      !lm ||
      !Number.isFinite(lm.x) ||
      !Number.isFinite(lm.y) ||
      !Number.isFinite(lm.z)
    ) {
      missingAnchors.push(idx);
    }
  }

  return {
    presentCount: landmarks.length,
    requiredAnchorsPresent:
      landmarks.length >= MIN_REQUIRED_LANDMARKS && missingAnchors.length === 0,
    missingAnchors,
  };
}

export interface CropVisibilityReport {
  status: 'clear' | 'tight' | 'partial';
  croppedEdges: Array<'top' | 'bottom' | 'left' | 'right'>;
  tightEdges: Array<'top' | 'bottom' | 'left' | 'right'>;
  outOfFrameRatio: number;
  outOfFrameAnchors: string[];
  note: string;
}

const CRITICAL_CROP_ANCHORS: Array<{
  idx: number;
  label: string;
  edge: 'top' | 'bottom' | 'left' | 'right';
}> = [
  { idx: LANDMARK_INDICES.upperForehead, label: 'upper forehead', edge: 'top' },
  { idx: LANDMARK_INDICES.chin, label: 'chin', edge: 'bottom' },
  { idx: LANDMARK_INDICES.cheekLeft, label: 'left cheek', edge: 'left' },
  { idx: LANDMARK_INDICES.cheekRight, label: 'right cheek', edge: 'right' },
  { idx: LANDMARK_INDICES.jawLeft, label: 'left jaw corner', edge: 'left' },
  { idx: LANDMARK_INDICES.jawRight, label: 'right jaw corner', edge: 'right' },
];

export function checkCropVisibility(
  landmarks: NormalizedLandmarkPoint[]
): CropVisibilityReport {
  const severeMargin = 0.035;
  const edgeMargin = 0.008;
  const tightMargin = 0.018;

  const croppedEdgeSet = new Set<'top' | 'bottom' | 'left' | 'right'>();
  const severeEdgeSet = new Set<'top' | 'bottom' | 'left' | 'right'>();
  const tightEdgeSet = new Set<'top' | 'bottom' | 'left' | 'right'>();
  const outOfFrameAnchors: string[] = [];

  for (const anchor of CRITICAL_CROP_ANCHORS) {
    const lm = landmarks[anchor.idx];
    if (!lm) continue;

    if (anchor.edge === 'top') {
      if (lm.y < -severeMargin) {
        severeEdgeSet.add('top');
        croppedEdgeSet.add('top');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.y < edgeMargin) {
        croppedEdgeSet.add('top');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.y < tightMargin) {
        tightEdgeSet.add('top');
      }
    } else if (anchor.edge === 'bottom') {
      if (lm.y > 1 + severeMargin) {
        severeEdgeSet.add('bottom');
        croppedEdgeSet.add('bottom');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.y > 1 - edgeMargin) {
        croppedEdgeSet.add('bottom');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.y > 1 - tightMargin) {
        tightEdgeSet.add('bottom');
      }
    } else if (anchor.edge === 'left') {
      const minX = Math.min(lm.x, landmarks[LANDMARK_INDICES.eyeLeftOuter]?.x ?? lm.x);
      if (minX < -severeMargin || lm.x < -severeMargin) {
        severeEdgeSet.add('left');
        croppedEdgeSet.add('left');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.x < edgeMargin) {
        croppedEdgeSet.add('left');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.x < tightMargin) {
        tightEdgeSet.add('left');
      }
    } else if (anchor.edge === 'right') {
      const maxX = Math.max(lm.x, landmarks[LANDMARK_INDICES.eyeRightOuter]?.x ?? lm.x);
      if (maxX > 1 + severeMargin || lm.x > 1 + severeMargin) {
        severeEdgeSet.add('right');
        croppedEdgeSet.add('right');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.x > 1 - edgeMargin) {
        croppedEdgeSet.add('right');
        outOfFrameAnchors.push(anchor.label);
      } else if (lm.x > 1 - tightMargin) {
        tightEdgeSet.add('right');
      }
    }
  }

  const ovalIndices = FACE_CONTOUR_LOOPS.faceOval;
  let outsideCount = 0;
  for (const idx of ovalIndices) {
    const lm = landmarks[idx];
    if (!lm) continue;
    if (lm.x < 0 || lm.x > 1 || lm.y < 0 || lm.y > 1) {
      outsideCount += 1;
    }
  }
  const outOfFrameRatio = ovalIndices.length > 0 ? outsideCount / ovalIndices.length : 0;

  const croppedEdges = Array.from(croppedEdgeSet);
  const tightEdges = Array.from(tightEdgeSet);
  const uniqueAnchors = Array.from(new Set(outOfFrameAnchors));

  if (severeEdgeSet.size >= 1 || croppedEdgeSet.size >= 2 || outOfFrameRatio >= 0.22) {
    const areaText =
      uniqueAnchors.length > 0 ? uniqueAnchors.join(', ') : 'edges of the face contour';
    return {
      status: 'partial',
      croppedEdges,
      tightEdges,
      outOfFrameRatio: Math.round(outOfFrameRatio * 100) / 100,
      outOfFrameAnchors: uniqueAnchors,
      note: `Key facial boundaries (${areaText}) extend outside the frame. Upload a slightly wider portrait showing your full forehead, both cheeks, and chin.`,
    };
  }

  if (croppedEdges.length > 0 || tightEdges.length > 0 || outOfFrameRatio > 0.05) {
    const edgeList = Array.from(new Set([...croppedEdges, ...tightEdges])).join(', ');
    return {
      status: 'tight',
      croppedEdges: Array.from(new Set([...croppedEdges, ...tightEdges])),
      tightEdges,
      outOfFrameRatio: Math.round(outOfFrameRatio * 100) / 100,
      outOfFrameAnchors: uniqueAnchors,
      note: `Face sits very close to the ${edgeList} edge${edgeList.includes(',') ? 's' : ''}. Nearby contour estimates may be slightly less dependable.`,
    };
  }

  return {
    status: 'clear',
    croppedEdges: [],
    tightEdges: [],
    outOfFrameRatio: 0,
    outOfFrameAnchors: [],
    note: 'Full facial contour sits cleanly inside the frame.',
  };
}

/**
 * Computes real on-device sharpness (variance of discrete 3×3 Laplacian)
 * inside the detected face crop without upscaling small portraits.
 */
export function assessSharpnessFromImage(
  source: HTMLImageElement | HTMLCanvasElement,
  box: FaceBoundingBox,
  targetCanvas?: HTMLCanvasElement
): SharpnessAssessment {
  const maxSample = 160;
  const sampleW = Math.min(maxSample, Math.max(0, Math.round(box.width)));
  const sampleH = Math.min(maxSample, Math.max(0, Math.round(box.height)));

  if (sampleW < 16 || sampleH < 16) {
    return {
      score: 0,
      status: 'soft',
      note: 'Face crop has limited pixel detail for a sharpness reading.',
    };
  }

  const canvas = targetCanvas ?? document.createElement('canvas');
  if (canvas.width !== sampleW) canvas.width = sampleW;
  if (canvas.height !== sampleH) canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    return {
      score: 0,
      status: 'unavailable',
      note: 'Focus could not be sampled on this browser, so sharpness is unknown.',
    };
  }

  try {
    ctx.drawImage(
      source,
      box.minX,
      box.minY,
      box.width,
      box.height,
      0,
      0,
      sampleW,
      sampleH
    );
    const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
    const luma = new Float32Array(sampleW * sampleH);

    for (let i = 0; i < sampleW * sampleH; i++) {
      const p = i * 4;
      luma[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    }

    // Laplacian variance strictly inside the central facial ellipse
    let sum = 0;
    let sumSq = 0;
    let count = 0;

    for (let y = 1; y < sampleH - 1; y++) {
      const ny = (y / sampleH - 0.5) * 2;
      for (let x = 1; x < sampleW - 1; x++) {
        const nx = (x / sampleW - 0.5) * 2;
        if (nx * nx + ny * ny > 0.85) continue;

        const idx = y * sampleW + x;
        const lap =
          luma[idx - sampleW] +
          luma[idx + sampleW] +
          luma[idx - 1] +
          luma[idx + 1] -
          4 * luma[idx];
        sum += lap;
        sumSq += lap * lap;
        count += 1;
      }
    }

    const mean = count > 0 ? sum / count : 0;
    const variance = count > 0 ? Math.max(0, sumSq / count - mean * mean) : 0;
    const score = Math.round(variance);

    if (count === 0) {
      return {
        score: 0,
        status: 'unavailable',
        note: 'Focus could not be sampled from the face region, so sharpness is unknown.',
      };
    }

    if (score < 28) {
      return {
        score,
        status: 'blurry',
        note: 'The face region appears noticeably blurred or out of focus. Subtle jaw, temple, and chin boundaries may shift.',
      };
    }

    if (score < 85) {
      return {
        score,
        status: 'soft',
        note: 'Portrait focus looks slightly soft. Fine edge contours such as the lower-face contour angle and chin taper may be approximate.',
      };
    }

    return {
      score,
      status: 'sharp',
      note: 'Facial details appear sufficiently crisp for landmark placement.',
    };
  } catch {
    return {
      score: 0,
      status: 'unavailable',
      note: 'Focus could not be sampled from this image, so sharpness is unknown.',
    };
  }
}

export interface QualityGateOutcome {
  fatalError: { code: AnalysisErrorCode; message: string } | null;
  reliability: MeasurementReliability;
  warnings: string[];
  confidenceCap: 'high' | 'moderate' | 'borderline';
  extraPenalty: number;
}

/**
 * Combines real landmark completeness, crop visibility, actual face pixel span,
 * head pose, lighting, and focus sharpness into an honest reliability decision.
 */
export function evaluatePortraitQuality(params: {
  completeness: LandmarkCompletenessReport;
  crop: CropVisibilityReport;
  faceBox: FaceBoundingBox;
  faceResolution: FaceResolutionMetrics;
  pose: PoseAssessment;
  lighting: LightingAssessment;
  sharpness: SharpnessAssessment;
  landmarks?: NormalizedLandmarkPoint[];
}): QualityGateOutcome {
  const { completeness, crop, faceBox, faceResolution, pose, lighting, sharpness, landmarks } = params;
  const effectiveFaceBox = faceResolution.effectiveFaceBox;
  const downscaled =
    faceResolution.inferenceWidth < faceResolution.originalImageWidth ||
    faceResolution.inferenceHeight < faceResolution.originalImageHeight;
  const yawAngleDeg = landmarks ? estimateYawAngleDeg(landmarks) : 0;

  const unreliableMeasurements: UnreliableMeasurementNote[] = [];
  const addUnreliable = (
    id: UnreliableMeasurementNote['id'],
    label: string,
    reason: string
  ) => {
    if (!unreliableMeasurements.some((m) => m.id === id)) {
      unreliableMeasurements.push({ id, label, reason });
    }
  };

  // Fatal gates: never fabricate landmarks or classify clearly unusable portraits
  if (!completeness.requiredAnchorsPresent) {
    return {
      fatalError: {
        code: 'incomplete_landmarks',
        message:
          completeness.presentCount < MIN_REQUIRED_LANDMARKS
            ? `Only ${completeness.presentCount} of ${MIN_REQUIRED_LANDMARKS}+ required facial landmarks were detected, which is insufficient for dependable proportion measurements. Please try a clearer, unobstructed front-facing portrait.`
            : 'Key anatomical landmarks (forehead, cheekbones, jawline, or chin) could not be detected reliably. Please try another photograph.',
      },
      reliability: {
        overall: 'low',
        landmarksComplete: false,
        cropStatus: crop.status,
        croppedEdges: crop.croppedEdges,
        outOfFrameRatio: crop.outOfFrameRatio,
        isSmallFace: false,
        sharpnessStatus: sharpness.status,
        unreliableMeasurements: [],
        summaryNote: 'Insufficient landmarks detected for proportion analysis.',
      },
      warnings: [],
      confidenceCap: 'borderline',
      extraPenalty: 25,
    };
  }

  if (crop.status === 'partial') {
    return {
      fatalError: {
        code: 'partial_crop',
        message: crop.note,
      },
      reliability: {
        overall: 'low',
        landmarksComplete: true,
        cropStatus: 'partial',
        croppedEdges: crop.croppedEdges,
        outOfFrameRatio: crop.outOfFrameRatio,
        isSmallFace: false,
        sharpnessStatus: sharpness.status,
        unreliableMeasurements: [],
        summaryNote: crop.note,
      },
      warnings: [],
      confidenceCap: 'borderline',
      extraPenalty: 25,
    };
  }

  if (
    pose.yawAsymmetry > EXTREME_YAW_THRESHOLD ||
    yawAngleDeg > EXTREME_YAW_ANGLE_DEG ||
    Math.abs(pose.rollDeg) > EXTREME_ROLL_DEG
  ) {
    return {
      fatalError: {
        code: 'extreme_pose',
        message:
          pose.yawAsymmetry > EXTREME_YAW_THRESHOLD || yawAngleDeg > EXTREME_YAW_ANGLE_DEG
            ? 'This portrait shows a strong side-facing angle, which obscures one side of the forehead, cheekbone, and jaw. Please upload a straight-on photograph for bilateral proportions.'
            : 'This head angle is heavily tilted beyond reliable eye-axis alignment. Please upload a more level, front-facing photograph.',
      },
      reliability: {
        overall: 'low',
        landmarksComplete: true,
        cropStatus: crop.status,
        croppedEdges: crop.croppedEdges,
        outOfFrameRatio: crop.outOfFrameRatio,
        isSmallFace: false,
        sharpnessStatus: sharpness.status,
        unreliableMeasurements: [],
        summaryNote: 'Face angle too turned or tilted for bilateral width comparisons.',
      },
      warnings: [],
      confidenceCap: 'borderline',
      extraPenalty: 25,
    };
  }

  if (
    effectiveFaceBox.width < MIN_USABLE_FACE_WIDTH_PX ||
    effectiveFaceBox.height < MIN_USABLE_FACE_HEIGHT_PX
  ) {
    const effectiveLabel = `${Math.round(effectiveFaceBox.width)} × ${Math.round(effectiveFaceBox.height)} px`;
    const originalLabel = `${Math.round(faceBox.width)} × ${Math.round(faceBox.height)} px`;
    const downscaleNote = downscaled
      ? ` at the ${faceResolution.inferenceWidth} × ${faceResolution.inferenceHeight} px analysis resolution (after downscaling the ${faceResolution.originalImageWidth} × ${faceResolution.originalImageHeight} px image; original face span ${originalLabel})`
      : ' inside the image';
    return {
      fatalError: {
        code: 'small_face',
        message: `The detected face spans only ${effectiveLabel}${downscaleNote}, which is too small to separate forehead, cheekbone, and jawline landmarks reliably. Try cropping closer around the head and shoulders or using a clearer photo.`,
      },
      reliability: {
        overall: 'low',
        landmarksComplete: true,
        cropStatus: crop.status,
        croppedEdges: crop.croppedEdges,
        outOfFrameRatio: crop.outOfFrameRatio,
        isSmallFace: true,
        sharpnessStatus: sharpness.status,
        unreliableMeasurements: [],
        summaryNote: 'Detected face span is too small for dependable landmark separation.',
      },
      warnings: [],
      confidenceCap: 'borderline',
      extraPenalty: 25,
    };
  }

  if (
    sharpness.status === 'blurry' &&
    sharpness.score < SEVERE_BLUR_REJECT_SCORE
  ) {
    return {
      fatalError: {
        code: 'unstable_capture',
        message:
          'This photo is too blurry for dependable facial measurements. Hold still, wipe the lens if hazy, and capture a sharper straight-on portrait.',
      },
      reliability: {
        overall: 'low',
        landmarksComplete: true,
        cropStatus: crop.status,
        croppedEdges: crop.croppedEdges,
        outOfFrameRatio: crop.outOfFrameRatio,
        isSmallFace: false,
        sharpnessStatus: sharpness.status,
        unreliableMeasurements: [],
        summaryNote: 'Image focus is too blurry for dependable landmark edge detection.',
      },
      warnings: [sharpness.note],
      confidenceCap: 'borderline',
      extraPenalty: 25,
    };
  }

  // Non-fatal quality checks: allow analysis transparently with honest warnings & per-metric flags
  const warnings: string[] = [];
  let extraPenalty = 0;
  let confidenceCap: 'high' | 'moderate' | 'borderline' = 'high';

  const capTo = (next: 'high' | 'moderate' | 'borderline') => {
    const order = { high: 2, moderate: 1, borderline: 0 };
    if (order[next] < order[confidenceCap]) {
      confidenceCap = next;
    }
  };

  const isSmallFace =
    effectiveFaceBox.width < COMFORTABLE_FACE_WIDTH_PX ||
    effectiveFaceBox.height < COMFORTABLE_FACE_HEIGHT_PX;

  if (isSmallFace) {
    warnings.push(
      downscaled
        ? `Facial detail is compact: the face spans ${Math.round(faceBox.width)} × ${Math.round(faceBox.height)} px in the original image, but only ${Math.round(effectiveFaceBox.width)} × ${Math.round(effectiveFaceBox.height)} px after downscaling ${faceResolution.originalImageWidth} × ${faceResolution.originalImageHeight} to ${faceResolution.inferenceWidth} × ${faceResolution.inferenceHeight} for analysis. Analysis completed without upscaling, though fine contour ratios may vary slightly.`
        : `Compact face resolution (${Math.round(effectiveFaceBox.width)} × ${Math.round(effectiveFaceBox.height)} px detected). Analysis completed without upscaling, though fine contour ratios may vary slightly.`
    );
    extraPenalty += 10;
    capTo('moderate');
    addUnreliable('chin_taper', 'Chin taper ratio', 'Small pixel span reduces lower-chin boundary precision.');
    addUnreliable(
      'lower_face_contour_angle',
      'Lower-face contour angle',
      'Fine angular estimates fluctuate on compact face crops.'
    );
  }

  if (sharpness.status === 'unavailable') {
    warnings.push(sharpness.note);
    extraPenalty += 6;
    capTo('moderate');
  } else if (sharpness.status === 'blurry') {
    warnings.push(sharpness.note);
    extraPenalty += 14;
    capTo('borderline');
    addUnreliable('forehead_width', 'Forehead width', 'Blur softens upper temple boundaries.');
    addUnreliable('jaw_width', 'Jaw width', 'Blur softens lower jaw corner contours.');
    addUnreliable('chin_taper', 'Chin taper ratio', 'Blur reduces chin edge sharpness.');
    addUnreliable(
      'lower_face_contour_angle',
      'Lower-face contour angle',
      'Softened cheek-to-jaw curves lower angle stability.'
    );
  } else if (sharpness.status === 'soft') {
    warnings.push(sharpness.note);
    extraPenalty += 5;
    capTo('moderate');
    addUnreliable(
      'lower_face_contour_angle',
      'Lower-face contour angle',
      'Slightly soft focus reduces lower-contour angle precision.'
    );
  }

  if (crop.status === 'tight') {
    warnings.push(crop.note);
    extraPenalty += 6;
    capTo('moderate');
    if (crop.croppedEdges.includes('top')) {
      addUnreliable('height_width', 'Height-to-width ratio', 'Forehead sits very close to the top crop edge.');
      addUnreliable('vertical_thirds', 'Vertical facial thirds', 'Upper-third boundary sits near the top frame edge.');
      addUnreliable('forehead_width', 'Forehead width', 'Upper temples sit tightly near the frame edge.');
    }
    if (crop.croppedEdges.includes('bottom')) {
      addUnreliable('height_width', 'Height-to-width ratio', 'Chin sits very close to the bottom crop edge.');
      addUnreliable('vertical_thirds', 'Vertical facial thirds', 'Lower-third boundary sits near the bottom edge.');
      addUnreliable('chin_taper', 'Chin taper ratio', 'Chin sits tightly against the bottom frame edge.');
      addUnreliable(
        'lower_face_contour_angle',
        'Lower-face contour angle',
        'Chin apex sits tightly near the bottom frame edge.'
      );
    }
    if (crop.croppedEdges.includes('left') || crop.croppedEdges.includes('right')) {
      addUnreliable('cheekbone_width', 'Cheekbone width', 'Side cheek contour sits very close to the frame edge.');
      addUnreliable('jaw_width', 'Jaw width', 'Outer jaw contour sits close to the frame edge.');
    }
  }

  if (pose.status === 'strong_turn') {
    warnings.push(pose.note);
    capTo('borderline');
    addUnreliable('forehead_width', 'Forehead width', 'Head turn foreshortens the far temple.');
    addUnreliable('jaw_width', 'Jaw width', 'Head turn skews left/right jaw corner balance.');
    addUnreliable('cheekbone_width', 'Cheekbone width', 'Asymmetric turn compresses horizontal width span.');
  } else if (pose.status === 'mild_tilt') {
    warnings.push(pose.note);
    capTo('moderate');
  }

  if (
    typeof pose.pitchRatio === 'number' &&
    (pose.pitchRatio < PITCH_WARN_MIN_RATIO || pose.pitchRatio > PITCH_WARN_MAX_RATIO)
  ) {
    warnings.push(
      pose.pitchRatio < PITCH_WARN_MIN_RATIO
        ? 'Your chin appears tilted upward, which compresses apparent face length and widens lower-face ratios. Keeping your chin level improves consistency.'
        : 'Your chin appears tilted downward, which shifts forehead, cheek, and lower-contour proportions. Keeping your chin level improves consistency.'
    );
    extraPenalty += 6;
    capTo('moderate');
    addUnreliable(
      'height_width',
      'Height-to-width ratio',
      'Vertical head pitch shifts apparent face height relative to cheekbone width.'
    );
    addUnreliable(
      'lower_face_contour_angle',
      'Lower-face contour angle',
      'Lifting or tucking the chin alters perceived cheek-to-jaw-to-chin angle.'
    );
  }

  const frameHeightRatio =
    faceResolution.originalImageHeight > 0
      ? faceBox.height / faceResolution.originalImageHeight
      : 0;
  const frameWidthRatio =
    faceResolution.originalImageWidth > 0
      ? faceBox.width / faceResolution.originalImageWidth
      : 0;
  if (
    frameHeightRatio > PERSPECTIVE_CLOSE_UP_HEIGHT_RATIO ||
    frameWidthRatio > PERSPECTIVE_CLOSE_UP_WIDTH_RATIO
  ) {
    warnings.push(
      'Close-up framing detected: standing very close to a wide-angle phone or webcam lens can subtly exaggerate central features and narrow outer jaw/temple ratios. Stepping back to arm’s length gives steadier proportions.'
    );
    capTo('moderate');
  }

  const hasSevereExposure =
    lighting.status === 'dim' && lighting.meanLuma < 42
      ? true
      : lighting.status === 'bright' && lighting.meanLuma > 232
        ? true
        : false;
  const hasSevereSideShadow =
    lighting.status === 'uneven' && lighting.leftRightDiff > 80;

  if (lighting.status === 'unavailable') {
    warnings.push(lighting.note);
    extraPenalty += 4;
    capTo('moderate');
  } else if (lighting.status !== 'optimal') {
    warnings.push(lighting.note);
    if (hasSevereExposure || hasSevereSideShadow) {
      warnings.push(
        hasSevereExposure
          ? 'Extreme exposure lowers cheekbone and jaw edge certainty. Confidence is capped at borderline until retaken in softer frontal light.'
          : 'Strong directional shadow across the face reduces bilateral certainty. Confidence is capped at borderline until retaken facing even light.'
      );
      extraPenalty += 12;
      capTo('borderline');
    } else {
      // Moderate dim, bright, or directional lighting reduces measurement
      // certainty via uniform weight attenuation & warnings rather than
      // dropping 3–4 features and distorting remaining prototype distances.
      extraPenalty += 6;
      capTo('moderate');
    }
  }

  let overall: MeasurementReliability['overall'] = 'good';
  if (
    sharpness.status === 'blurry' ||
    sharpness.status === 'unavailable' ||
    pose.status === 'strong_turn' ||
    lighting.status === 'unavailable' ||
    hasSevereExposure ||
    hasSevereSideShadow ||
    (isSmallFace && (sharpness.status !== 'sharp' || lighting.status !== 'optimal'))
  ) {
    overall = 'low';
  } else if (warnings.length > 0) {
    overall = 'limited';
  }

  const summaryNote =
    overall === 'good'
      ? 'All key landmarks are visible with clear framing, focus, and lighting.'
      : overall === 'limited'
        ? 'Usable landmark detection completed with minor quality limitations or unverified checks. Treat flagged estimates as approximate.'
        : 'Landmarks were detected, but portrait quality or unavailable checks limit reliability. Use these results as a rough guide and try a clearer frontal photo when possible.';

  return {
    fatalError: null,
    reliability: {
      overall,
      landmarksComplete: true,
      cropStatus: crop.status,
      croppedEdges: crop.croppedEdges,
      outOfFrameRatio: crop.outOfFrameRatio,
      isSmallFace,
      sharpnessStatus: sharpness.status,
      unreliableMeasurements,
      summaryNote,
    },
    warnings,
    confidenceCap,
    extraPenalty,
  };
}
