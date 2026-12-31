import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import type {
  CaptureMetricSpread,
  FaceBoundingBox,
  FaceShapeId,
  FacialMeasurements,
  LightingAssessment,
  NormalizedLandmarkPoint,
  PoseAssessment,
  ShapeScoreBreakdown,
  UnreliableMeasurementNote,
} from '@/types/styling';

/**
 * Standard MediaPipe Face Mesh (478-landmark) anatomical reference indices.
 *
 * Important definition notes:
 * - Landmark #10 is the top of the modeled upper-forehead skin surface, which
 *   normally sits below the actual scalp hairline. It is never treated as a
 *   hairline landmark.
 * - Measurement spans use fixed landmark pairs: forehead #54–#284, cheekbones
 *   #234–#454, jaw contour #172–#397, lower chin #149–#378. The alternate
 *   contour indices (#127/#356, #103/#332) are retained as topology references
 *   but do not switch into the width formulas.
 */
export const LANDMARK_INDICES = {
  upperForehead: 10,
  glabella: 9,
  noseTip: 1,
  noseBase: 2,
  chin: 152,
  foreheadLeft: 54,
  foreheadRight: 284,
  templeLeft: 103,
  templeRight: 332,
  cheekLeft: 234,
  cheekRight: 454,
  cheekAltLeft: 127,
  cheekAltRight: 356,
  jawLeft: 172,
  jawRight: 397,
  chinLeft: 149,
  chinRight: 378,
  eyeLeftOuter: 33,
  eyeLeftInner: 133,
  eyeRightInner: 362,
  eyeRightOuter: 263,
} as const;

/** Clean ordered contour loops for rendering minimalist editorial overlays */
export const FACE_CONTOUR_LOOPS: Record<string, number[]> = {
  faceOval: [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
    378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
    162, 21, 54, 103, 67, 109, 10,
  ],
  leftBrow: [70, 63, 105, 66, 107],
  rightBrow: [300, 293, 334, 296, 336],
  leftEye: [33, 160, 158, 133, 153, 144, 33],
  rightEye: [362, 385, 387, 263, 373, 380, 362],
  noseBridge: [168, 6, 197, 195, 5, 4, 1, 2],
  lipsOuter: [
    61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17,
    84, 181, 91, 146, 61,
  ],
};

interface Point2D {
  x: number;
  y: number;
}

function toPixelPoint(
  landmark: NormalizedLandmarkPoint,
  imageWidth: number,
  imageHeight: number
): Point2D {
  return {
    x: landmark.x * imageWidth,
    y: landmark.y * imageHeight,
  };
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleDeg(a: Point2D, vertex: Point2D, c: Point2D): number | null {
  if (
    !Number.isFinite(a.x) ||
    !Number.isFinite(a.y) ||
    !Number.isFinite(vertex.x) ||
    !Number.isFinite(vertex.y) ||
    !Number.isFinite(c.x) ||
    !Number.isFinite(c.y)
  ) {
    return null;
  }
  const v1 = { x: a.x - vertex.x, y: a.y - vertex.y };
  const v2 = { x: c.x - vertex.x, y: c.y - vertex.y };
  const mag1 = Math.hypot(v1.x, v1.y);
  const mag2 = Math.hypot(v2.x, v2.y);
  // Degenerate rays have no defined angle; report unavailable instead of inventing one.
  if (mag1 < 1e-6 || mag2 < 1e-6) return null;
  const cosTheta = Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / (mag1 * mag2)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

function rotatePoint(p: Point2D, center: Point2D, cosA: number, sinA: number): Point2D {
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cosA - dy * sinA,
    y: center.y + dx * sinA + dy * cosA,
  };
}

function round(n: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

export function computeFaceBoundingBox(
  landmarks: NormalizedLandmarkPoint[],
  imageWidth: number,
  imageHeight: number
): FaceBoundingBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const lm of landmarks) {
    const px = lm.x * imageWidth;
    const py = lm.y * imageHeight;
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }

  minX = Math.max(0, minX);
  minY = Math.max(0, minY);
  maxX = Math.min(imageWidth, maxX);
  maxY = Math.min(imageHeight, maxY);

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

export function assessPose(
  landmarks: NormalizedLandmarkPoint[],
  imageWidth: number,
  imageHeight: number
): PoseAssessment {
  const leftEye = toPixelPoint(landmarks[LANDMARK_INDICES.eyeLeftOuter], imageWidth, imageHeight);
  const rightEye = toPixelPoint(landmarks[LANDMARK_INDICES.eyeRightOuter], imageWidth, imageHeight);
  const noseTip = toPixelPoint(landmarks[LANDMARK_INDICES.noseTip], imageWidth, imageHeight);
  const cheekLeft = toPixelPoint(landmarks[LANDMARK_INDICES.cheekLeft], imageWidth, imageHeight);
  const cheekRight = toPixelPoint(landmarks[LANDMARK_INDICES.cheekRight], imageWidth, imageHeight);
  const chin = toPixelPoint(landmarks[LANDMARK_INDICES.chin], imageWidth, imageHeight);

  const rollRad = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const rollDeg = (rollRad * 180) / Math.PI;

  const eyeMidY = (leftEye.y + rightEye.y) / 2;
  const upperPitch = noseTip.y - eyeMidY;
  const lowerPitch = chin.y - noseTip.y;
  const totalPitch = upperPitch + lowerPitch;
  const pitchRatio = totalPitch > 1e-5 ? round(upperPitch / totalPitch, 3) : 0.38;

  const dLeft = dist(noseTip, cheekLeft);
  const dRight = dist(noseTip, cheekRight);
  const yawAsymmetry =
    dLeft + dRight > 1e-6 ? Math.abs(dLeft - dRight) / (dLeft + dRight) : 0;

  if (Math.abs(rollDeg) > 18 || yawAsymmetry > 0.24) {
    return {
      rollDeg: round(rollDeg, 1),
      yawAsymmetry: round(yawAsymmetry, 2),
      pitchRatio,
      status: 'strong_turn',
      note:
        yawAsymmetry > 0.24
          ? 'Noticeable side turn detected — forehead and jaw widths may skew. A straight-on portrait improves accuracy.'
          : 'Strong head tilt detected — ratios are roll-corrected, though a level portrait is recommended.',
    };
  }

  if (Math.abs(rollDeg) > 9 || yawAsymmetry > 0.13) {
    return {
      rollDeg: round(rollDeg, 1),
      yawAsymmetry: round(yawAsymmetry, 2),
      pitchRatio,
      status: 'mild_tilt',
      note: 'Slight head tilt or turn detected; coordinates were aligned automatically along the eye axis.',
    };
  }

  return {
    rollDeg: round(rollDeg, 1),
    yawAsymmetry: round(yawAsymmetry, 2),
    pitchRatio,
    status: 'centered',
    note: 'Front-facing pose well aligned for proportion measurement.',
  };
}

/**
 * Computes real luminance statistics inside the detected face bounding box
 * from an HTMLImageElement or HTMLCanvasElement without uploading anything.
 */
export function assessLightingFromImage(
  source: HTMLImageElement | HTMLCanvasElement,
  box: FaceBoundingBox,
  targetCanvas?: HTMLCanvasElement
): LightingAssessment {
  const sampleW = 64;
  const sampleH = 64;
  const canvas = targetCanvas ?? document.createElement('canvas');
  if (canvas.width !== sampleW) canvas.width = sampleW;
  if (canvas.height !== sampleH) canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx || box.width < 10 || box.height < 10) {
    return {
      meanLuma: 0,
      leftRightDiff: 0,
      status: 'unavailable',
      note: 'Lighting could not be sampled reliably on this image, so even lighting is not assumed.',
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

    let sumAll = 0;
    let countAll = 0;
    let sumLeft = 0;
    let countLeft = 0;
    let sumRight = 0;
    let countRight = 0;

    for (let y = 0; y < sampleH; y++) {
      for (let x = 0; x < sampleW; x++) {
        // Focus inside elliptical central face region to ignore hair/background
        const nx = (x / sampleW - 0.5) * 2;
        const ny = (y / sampleH - 0.5) * 2;
        if (nx * nx + ny * ny > 0.85) continue;

        const idx = (y * sampleW + x) * 4;
        const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        sumAll += luma;
        countAll += 1;

        if (x < sampleW / 2) {
          sumLeft += luma;
          countLeft += 1;
        } else {
          sumRight += luma;
          countRight += 1;
        }
      }
    }

    const meanLuma = countAll > 0 ? sumAll / countAll : NaN;
    if (!Number.isFinite(meanLuma)) {
      return {
        meanLuma: 0,
        leftRightDiff: 0,
        status: 'unavailable',
        note: 'Lighting could not be sampled reliably on this image, so even lighting is not assumed.',
      };
    }
    const leftMean = countLeft > 0 ? sumLeft / countLeft : meanLuma;
    const rightMean = countRight > 0 ? sumRight / countRight : meanLuma;
    const leftRightDiff = Math.abs(leftMean - rightMean);

    if (meanLuma < 58) {
      return {
        meanLuma: round(meanLuma, 0),
        leftRightDiff: round(leftRightDiff, 0),
        status: 'dim',
        note: 'Lighting appears dim across the face. Brighter frontal daylight can sharpen jaw and temple contours.',
      };
    }

    if (meanLuma > 218) {
      return {
        meanLuma: round(meanLuma, 0),
        leftRightDiff: round(leftRightDiff, 0),
        status: 'bright',
        note: 'Highlights look slightly overexposed. Softer indirect light helps preserve cheekbone definition.',
      };
    }

    if (leftRightDiff > 44) {
      return {
        meanLuma: round(meanLuma, 0),
        leftRightDiff: round(leftRightDiff, 0),
        status: 'uneven',
        note: 'Strong side lighting noticed between left and right cheeks. Facing light directly improves symmetry readings.',
      };
    }

    return {
      meanLuma: round(meanLuma, 0),
      leftRightDiff: round(leftRightDiff, 0),
      status: 'optimal',
      note: 'Even frontal lighting suitable for landmark alignment.',
    };
  } catch {
    return {
      meanLuma: 0,
      leftRightDiff: 0,
      status: 'unavailable',
      note: 'Lighting could not be sampled reliably on this image, so even lighting is not assumed.',
    };
  }
}

export function calculateFacialMeasurements(
  landmarks: NormalizedLandmarkPoint[],
  imageWidth: number,
  imageHeight: number
): FacialMeasurements {
  const raw = (idx: number) => toPixelPoint(landmarks[idx], imageWidth, imageHeight);

  // Align coordinates cleanly along the eye-corner horizon so slight tilt never distorts widths
  const eyeL = raw(LANDMARK_INDICES.eyeLeftOuter);
  const eyeR = raw(LANDMARK_INDICES.eyeRightOuter);
  const eyeMid = { x: (eyeL.x + eyeR.x) / 2, y: (eyeL.y + eyeR.y) / 2 };
  const rollAngle = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x);
  const cosA = Math.cos(-rollAngle);
  const sinA = Math.sin(-rollAngle);
  const aligned = (idx: number) => rotatePoint(raw(idx), eyeMid, cosA, sinA);

  const upperForeheadIdx = LANDMARK_INDICES.upperForehead;
  const browIdx = LANDMARK_INDICES.glabella;
  const noseBaseIdx = LANDMARK_INDICES.noseBase;
  const chinIdx = LANDMARK_INDICES.chin;

  // Fixed bizygomatic cheekbone landmarks (no per-image pair switching).
  const cheekLeftIdx = LANDMARK_INDICES.cheekLeft;
  const cheekRightIdx = LANDMARK_INDICES.cheekRight;

  // Fixed frontotemporal forehead landmarks; no synthetic averaging with temples.
  const fhLeftRaw = landmarks[LANDMARK_INDICES.foreheadLeft];
  const fhRightRaw = landmarks[LANDMARK_INDICES.foreheadRight];
  const fhLeftAligned = aligned(LANDMARK_INDICES.foreheadLeft);
  const fhRightAligned = aligned(LANDMARK_INDICES.foreheadRight);

  const cheekLeftA = aligned(cheekLeftIdx);
  const cheekRightA = aligned(cheekRightIdx);
  const jawLeftA = aligned(LANDMARK_INDICES.jawLeft);
  const jawRightA = aligned(LANDMARK_INDICES.jawRight);
  const chinLeftA = aligned(LANDMARK_INDICES.chinLeft);
  const chinRightA = aligned(LANDMARK_INDICES.chinRight);
  const upperForeheadA = aligned(upperForeheadIdx);
  const browA = aligned(browIdx);
  const noseBaseA = aligned(noseBaseIdx);
  const chinA = aligned(chinIdx);

  const cheekboneWidth = Math.max(1, Math.abs(cheekRightA.x - cheekLeftA.x));
  const foreheadWidth = Math.max(1, Math.abs(fhRightAligned.x - fhLeftAligned.x));
  const jawWidth = Math.max(1, Math.abs(jawRightA.x - jawLeftA.x));
  const chinWidth = Math.max(1, Math.abs(chinRightA.x - chinLeftA.x));
  const faceHeight = Math.max(1, Math.abs(chinA.y - upperForeheadA.y));

  // Vertical thirds measured from upper forehead landmark #10 (not scalp hairline)
  const upperThirdRaw = Math.max(1, browA.y - upperForeheadA.y);
  const middleThirdRaw = Math.max(1, noseBaseA.y - browA.y);
  const lowerThirdRaw = Math.max(1, chinA.y - noseBaseA.y);
  const thirdsSum = upperThirdRaw + middleThirdRaw + lowerThirdRaw;

  const upperPct = round((upperThirdRaw / thirdsSum) * 100, 1);
  const middlePct = round((middleThirdRaw / thirdsSum) * 100, 1);
  const lowerPct = round(Math.max(0, 100 - upperPct - middlePct), 1);

  // Bilateral lower-face contour angle (cheek → jaw contour corner → chin tip).
  // This is not a clinical gonial angle; either degenerate side makes it unavailable.
  const leftContourAngle = angleDeg(cheekLeftA, jawLeftA, chinA);
  const rightContourAngle = angleDeg(cheekRightA, jawRightA, chinA);
  const lowerFaceContourAngleDeg =
    leftContourAngle === null || rightContourAngle === null
      ? null
      : (leftContourAngle + rightContourAngle) / 2;

  const faceHeightToWidthRatio = faceHeight / cheekboneWidth;
  const foreheadToCheekboneRatio = foreheadWidth / cheekboneWidth;
  const jawToCheekboneRatio = jawWidth / cheekboneWidth;
  const foreheadToJawRatio = foreheadWidth / jawWidth;
  const chinTaperRatio = chinWidth / jawWidth;

  const maxSpan = Math.max(foreheadWidth, cheekboneWidth, jawWidth);

  return {
    faceHeightToWidthRatio: round(faceHeightToWidthRatio, 2),
    foreheadToCheekboneRatio: round(foreheadToCheekboneRatio, 2),
    jawToCheekboneRatio: round(jawToCheekboneRatio, 2),
    foreheadToJawRatio: round(foreheadToJawRatio, 2),
    chinTaperRatio: round(chinTaperRatio, 2),
    lowerFaceContourAngleDeg:
      lowerFaceContourAngleDeg === null ? null : round(lowerFaceContourAngleDeg, 1),
    verticalThirds: {
      upper: upperPct,
      middle: middlePct,
      lower: lowerPct,
    },
    lowerToUpperRatio: round(lowerThirdRaw / upperThirdRaw, 2),
    normalizedBars: {
      forehead: Math.round((foreheadWidth / maxSpan) * 100),
      cheekbones: Math.round((cheekboneWidth / maxSpan) * 100),
      jawline: Math.round((jawWidth / maxSpan) * 100),
      // Scale height bar smoothly where 1.0 → 64 and 1.48 → 100
      faceHeight: Math.round(Math.max(36, Math.min(100, ((faceHeightToWidthRatio - 0.7) / 0.78) * 100))),
    },
    landmarksCount: landmarks.length,
    anchors: {
      foreheadTop: landmarks[upperForeheadIdx],
      browCenter: landmarks[browIdx],
      noseBase: landmarks[noseBaseIdx],
      chin: landmarks[chinIdx],
      foreheadLeft: fhLeftRaw,
      foreheadRight: fhRightRaw,
      cheekLeft: landmarks[cheekLeftIdx],
      cheekRight: landmarks[cheekRightIdx],
      jawLeft: landmarks[LANDMARK_INDICES.jawLeft],
      jawRight: landmarks[LANDMARK_INDICES.jawRight],
      chinLeft: landmarks[LANDMARK_INDICES.chinLeft],
      chinRight: landmarks[LANDMARK_INDICES.chinRight],
    },
  };
}

/**
 * Element-wise median across measurements of the SAME face captured in quick
 * succession. The caller must first verify the frames are pose/position
 * compatible (see areCaptureFramesCompatible) — the median rejects landmark
 * jitter but must never blend measurements taken in different poses.
 *
 * Derived fields (vertical thirds sum, lower-to-upper ratio, normalized bars)
 * are recomputed from the median primitives so internal invariants hold.
 * Landmark count and anchor points stay from the first (primary) frame.
 */
export function medianFacialMeasurements(frames: FacialMeasurements[]): FacialMeasurements {
  if (frames.length === 0) {
    throw new Error('medianFacialMeasurements requires at least one frame.');
  }
  if (frames.length === 1) {
    return frames[0];
  }

  const median = (values: number[]): number => {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  const primary = frames[0];
  const pick = (select: (m: FacialMeasurements) => number): number =>
    median(frames.map(select).filter((v) => Number.isFinite(v)));
  const pickOptional = (
    select: (m: FacialMeasurements) => number | null
  ): number | null => {
    const values = frames
      .map(select)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    return values.length > 0 ? median(values) : null;
  };

  const faceHeightToWidthRatio = round(pick((m) => m.faceHeightToWidthRatio), 2);
  const foreheadToCheekboneRatio = round(pick((m) => m.foreheadToCheekboneRatio), 2);
  const jawToCheekboneRatio = round(pick((m) => m.jawToCheekboneRatio), 2);
  const foreheadToJawRatio =
    jawToCheekboneRatio > 0
      ? round(foreheadToCheekboneRatio / jawToCheekboneRatio, 2)
      : round(pick((m) => m.foreheadToJawRatio), 2);
  const chinTaperRatio = round(pick((m) => m.chinTaperRatio), 2);
  const lowerContourAngle = pickOptional((m) => m.lowerFaceContourAngleDeg);
  const lowerFaceContourAngleDeg =
    lowerContourAngle === null ? null : round(lowerContourAngle, 1);

  // Median each third independently, then re-enforce the sum-to-100 invariant
  // with the same rounding rule calculateFacialMeasurements uses.
  const rawUpper = pick((m) => m.verticalThirds.upper);
  const rawMiddle = pick((m) => m.verticalThirds.middle);
  const rawLower = pick((m) => m.verticalThirds.lower);
  const rawSum = rawUpper + rawMiddle + rawLower;
  const scale = rawSum > 0 ? 100 / rawSum : 1;
  const upper = round(rawUpper * scale, 1);
  const middle = round(rawMiddle * scale, 1);
  const lower = round(Math.max(0, 100 - upper - middle), 1);

  const lowerToUpperRatio =
    upper > 0 ? round(lower / upper, 2) : primary.lowerToUpperRatio;

  // Rebuild derived bars on a cheekbone = 1 basis, mirroring the original formula.
  const foreheadW = foreheadToCheekboneRatio;
  const jawW = jawToCheekboneRatio;
  const maxSpan = Math.max(foreheadW, 1, jawW);
  const normalizedBars = {
    forehead: Math.round((foreheadW / maxSpan) * 100),
    cheekbones: Math.round((1 / maxSpan) * 100),
    jawline: Math.round((jawW / maxSpan) * 100),
    faceHeight: Math.round(
      Math.max(36, Math.min(100, ((faceHeightToWidthRatio - 0.7) / 0.78) * 100))
    ),
  };

  return {
    faceHeightToWidthRatio,
    foreheadToCheekboneRatio,
    jawToCheekboneRatio,
    foreheadToJawRatio,
    chinTaperRatio,
    lowerFaceContourAngleDeg,
    verticalThirds: { upper, middle, lower },
    lowerToUpperRatio,
    normalizedBars,
    landmarksCount: primary.landmarksCount,
    anchors: primary.anchors,
  };
}

/**
 * Computes max − min range across compatible frames for each weighted ratio so
 * multi-frame stability can be validated and surfaced transparently.
 */
export function computeMeasurementSpread(frames: FacialMeasurements[]): CaptureMetricSpread {
  if (frames.length <= 1) {
    return {
      heightToWidth: 0,
      foreheadToCheek: 0,
      jawToCheek: 0,
      chinTaper: 0,
      contourAngleDeg: frames[0]?.lowerFaceContourAngleDeg === null ? null : 0,
    };
  }

  const rangeOf = (values: number[]): number => {
    let min = Infinity;
    let max = -Infinity;
    for (const v of values) {
      if (!Number.isFinite(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return min === Infinity ? 0 : round(max - min, 3);
  };

  const angles = frames
    .map((f) => f.lowerFaceContourAngleDeg)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  return {
    heightToWidth: rangeOf(frames.map((f) => f.faceHeightToWidthRatio)),
    foreheadToCheek: rangeOf(frames.map((f) => f.foreheadToCheekboneRatio)),
    jawToCheek: rangeOf(frames.map((f) => f.jawToCheekboneRatio)),
    chinTaper: rangeOf(frames.map((f) => f.chinTaperRatio)),
    contourAngleDeg: angles.length >= 2 ? round(rangeOf(angles), 1) : null,
  };
}

/**
 * Anthropometric feature prototypes calibrated strictly to MediaPipe's
 * 478-landmark topology (where landmark #10 marks the upper forehead mesh
 * below the true scalp hairline, yielding slightly shorter L/W values than
 * hairline-to-chin tape measurements).
 *
 * Phase 3 calibration: prototypes were recentered on defined synthetic
 * anthropometric range midpoints for each silhouette (not empirically validated
 * labels). Forehead-to-jaw is excluded from the weighted distance because it is
 * algebraically forehead-to-cheek ÷ jaw-to-cheek and would double-count those
 * width traits; it remains a reported reference measurement.
 */
interface ShapePrototype {
  lengthToWidth: number;
  foreheadToCheek: number;
  jawToCheek: number;
  chinTaper: number;
  lowerFaceContourAngle: number;
}

export const PROTOTYPES: Record<FaceShapeId, ShapePrototype> = {
  oval: {
    lengthToWidth: 1.28,
    foreheadToCheek: 0.79,
    jawToCheek: 0.76,
    chinTaper: 0.61,
    lowerFaceContourAngle: 147,
  },
  round: {
    lengthToWidth: 1.13,
    foreheadToCheek: 0.78,
    jawToCheek: 0.81,
    chinTaper: 0.66,
    lowerFaceContourAngle: 152,
  },
  square: {
    lengthToWidth: 1.15,
    foreheadToCheek: 0.87,
    jawToCheek: 0.87,
    chinTaper: 0.71,
    lowerFaceContourAngle: 135,
  },
  heart: {
    lengthToWidth: 1.26,
    foreheadToCheek: 0.87,
    jawToCheek: 0.70,
    chinTaper: 0.56,
    lowerFaceContourAngle: 147,
  },
  diamond: {
    lengthToWidth: 1.28,
    foreheadToCheek: 0.72,
    jawToCheek: 0.70,
    chinTaper: 0.57,
    lowerFaceContourAngle: 144,
  },
  oblong: {
    lengthToWidth: 1.46,
    foreheadToCheek: 0.82,
    jawToCheek: 0.79,
    chinTaper: 0.65,
    lowerFaceContourAngle: 143,
  },
};

type ShapeFeatureKey = keyof ShapePrototype;

/**
 * Five independent features total 10.0. Length/forehead together total 5.0
 * (exactly half), allowing moderate confidence when jaw-dependent features are
 * unreliable only if the margin and quality support it. Forehead-to-jaw is
 * intentionally absent to avoid double-counting its two component ratios.
 */
export const WEIGHTS: Record<ShapeFeatureKey, number> = {
  lengthToWidth: 2.9,
  foreheadToCheek: 2.1,
  jawToCheek: 2.3,
  chinTaper: 1.1,
  lowerFaceContourAngle: 1.6,
};

export const TOTAL_FEATURE_WEIGHT = Object.values(WEIGHTS).reduce((sum, weight) => sum + weight, 0);

interface ShapeFeatureDefinition {
  key: ShapeFeatureKey;
  label: string;
  normalizer: number;
  /** Reliability flags that make this feature untrustworthy. */
  reliability: readonly UnreliableMeasurementNote['id'][];
  read: (m: FacialMeasurements) => number | null;
}

const SHAPE_FEATURES: readonly ShapeFeatureDefinition[] = [
  {
    key: 'lengthToWidth',
    label: 'height-to-width ratio',
    normalizer: 0.14,
    reliability: ['height_width', 'cheekbone_width'],
    read: (m) => m.faceHeightToWidthRatio,
  },
  {
    key: 'foreheadToCheek',
    label: 'forehead-to-cheekbone ratio',
    normalizer: 0.08,
    reliability: ['forehead_width', 'cheekbone_width'],
    read: (m) => m.foreheadToCheekboneRatio,
  },
  {
    key: 'jawToCheek',
    label: 'jaw-to-cheekbone ratio',
    normalizer: 0.08,
    reliability: ['jaw_width', 'cheekbone_width'],
    read: (m) => m.jawToCheekboneRatio,
  },
  {
    key: 'chinTaper',
    label: 'chin taper ratio',
    normalizer: 0.09,
    reliability: ['chin_taper', 'jaw_width'],
    read: (m) => m.chinTaperRatio,
  },
  {
    key: 'lowerFaceContourAngle',
    label: 'lower-face contour angle',
    normalizer: 10,
    reliability: ['lower_face_contour_angle', 'jaw_width', 'cheekbone_width'],
    read: (m) => m.lowerFaceContourAngleDeg,
  },
];

function buildReasonsForShape(
  shapeId: FaceShapeId,
  m: FacialMeasurements,
  activeKeys: Set<ShapeFeatureKey>
): string[] {
  const has = (key: ShapeFeatureKey) => activeKeys.has(key);
  const angle = m.lowerFaceContourAngleDeg;
  const r: string[] = [];

  if (shapeId === 'oval') {
    if (has('lengthToWidth')) {
      r.push(
        `Measured height-to-width ratio (${m.faceHeightToWidthRatio}) reads moderately longer than wide without strong elongation.`
      );
    }
    if (has('foreheadToCheek') && has('jawToCheek')) {
      r.push(
        `Forehead (${m.foreheadToCheekboneRatio}× cheek) and jawline (${m.jawToCheekboneRatio}× cheek) stay close and gently tapered.`
      );
    }
  } else if (shapeId === 'round') {
    if (has('lengthToWidth')) {
      r.push(
        `Compact height-to-width ratio (${m.faceHeightToWidthRatio}) places facial length close to cheekbone breadth.`
      );
    }
    if (has('lowerFaceContourAngle') && angle !== null) {
      r.push(
        `Broad midface with an obtuse lower-face contour angle (approx. ${angle}°) suggests softer circular contours.`
      );
    } else {
      r.push('Broad midface relative to facial length suggests softer circular contours.');
    }
  } else if (shapeId === 'square') {
    if (has('foreheadToCheek') && has('jawToCheek')) {
      r.push(
        `Forehead (${m.foreheadToCheekboneRatio}× cheek) and jawline (${m.jawToCheekboneRatio}× cheek) read closely aligned in width.`
      );
    }
    if (has('lengthToWidth') && has('lowerFaceContourAngle') && angle !== null) {
      r.push(
        `Compact ratio (${m.faceHeightToWidthRatio}) paired with a firmer lower-face contour angle (approx. ${angle}°).`
      );
    } else if (has('lengthToWidth')) {
      r.push(`Compact height-to-width ratio (${m.faceHeightToWidthRatio}) adds square structure.`);
    }
  } else if (shapeId === 'heart') {
    if (has('foreheadToCheek') && has('jawToCheek')) {
      r.push(
        `Forehead span (${m.foreheadToCheekboneRatio}× cheek) sits wider than the jawline (${m.jawToCheekboneRatio}× cheek; ${m.foreheadToJawRatio}× jaw width).`
      );
    } else if (has('foreheadToCheek')) {
      r.push(
        `Forehead span (${m.foreheadToCheekboneRatio}× cheek) reads relatively broad above a narrower lower face.`
      );
    }
    if (has('jawToCheek') && has('chinTaper')) {
      r.push(
        `Lower third narrows toward the chin (jaw ${m.jawToCheekboneRatio}× cheek width, chin taper ${m.chinTaperRatio}).`
      );
    }
  } else if (shapeId === 'diamond') {
    if (has('foreheadToCheek') && has('jawToCheek')) {
      r.push(
        `Cheekbones form the widest horizontal plane relative to both forehead (${m.foreheadToCheekboneRatio}×) and jaw (${m.jawToCheekboneRatio}×).`
      );
    }
    if (has('chinTaper')) {
      r.push(
        `Narrowed brow and tapered lower jaw (chin taper ${m.chinTaperRatio}) accentuate midface structure.`
      );
    }
  } else {
    if (has('lengthToWidth')) {
      r.push(
        `Elongated height-to-width ratio (${m.faceHeightToWidthRatio}) reads clearly longer than cheekbone width.`
      );
    }
    if (has('foreheadToCheek') && has('jawToCheek')) {
      r.push(
        `Forehead (${m.foreheadToCheekboneRatio}×) and jawline (${m.jawToCheekboneRatio}×) track relatively evenly down the face.`
      );
    }
  }

  if (r.length === 0) {
    r.push('Ranked from the remaining reliable proportion measurements after quality exclusions.');
  }
  return r;
}

const BASE_LIMITATIONS = [
  '2D projection: Single photographs compress facial depth; subtle camera lens distance or focal length can shift cheekbone-to-jaw ratios.',
  'Upper-forehead boundary (not a hairline): Landmark #10 marks the top of the modeled forehead skin surface below the scalp hairline, so face height and the upper vertical section run shorter than hairline-to-chin tape measurements.',
  'Contour angle definition: The lower-face contour angle follows cheek → jaw contour corner → chin tip; it is not a clinical gonial angle measured against the ear-side jaw ramus.',
  'Shared width inputs: Forehead-to-jaw is algebraically derived from forehead-to-cheek and jaw-to-cheek, so width traits are correlated; it is reported for reference and excluded from weighted shape distance to avoid double-counting.',
  'Prototype calibration: The six prototypes and feature weights are geometric reference points calibrated on defined anthropometric ranges, not clinically validated population norms.',
  'Pose, bangs & expression: Smiling, parted hair obscuring temples, or tilted chins shift perceived widths—many faces naturally sit between two classic categories.',
  'Geometry compatibility only: Mirelle never produces attractiveness scores or subjective aesthetic ratings. Shape scores are relative compatibility heuristics, not probabilities.',
];

/**
 * confidenceScore always lies inside the band implied by confidenceLevel.
 * This keeps the numeric index and the categorical label from contradicting
 * each other when margins, coverage or quality caps differ.
 */
export const CONFIDENCE_SCORE_BANDS = {
  borderline: { min: 24, max: 49 },
  moderate: { min: 50, max: 75 },
  high: { min: 76, max: 95 },
} as const;

export function classifyFaceShape(
  measurements: FacialMeasurements,
  pose: PoseAssessment,
  lighting: LightingAssessment,
  qualityAdjustment?: {
    extraPenalty?: number;
    confidenceCap?: 'high' | 'moderate' | 'borderline';
    unreliableMeasurements?: ReadonlyArray<Pick<UnreliableMeasurementNote, 'id'>>;
    /** Uniform reliability multiplier (0.3–1.0) for non-optimal lighting so uncertainty lowers effective weight without distorting relative ratios or collapsing to null. */
    lightingWeightScale?: number;
  }
): {
  primaryShape: FaceShapeId | null;
  secondaryShape: FaceShapeId | null;
  confidenceLevel: 'high' | 'moderate' | 'borderline';
  confidenceScore: number;
  summary: string;
  classificationReasons: string[];
  limitations: string[];
  shapeScores: ShapeScoreBreakdown[];
} {
  const shapeIds: FaceShapeId[] = ['oval', 'round', 'square', 'heart', 'diamond', 'oblong'];
  const unreliableIds = new Set(
    (qualityAdjustment?.unreliableMeasurements ?? []).map((item) => item.id)
  );

  const activeFeatures: Array<ShapeFeatureDefinition & { value: number }> = [];
  const excludedByReliability: string[] = [];
  const unavailableFeatures: string[] = [];

  for (const feature of SHAPE_FEATURES) {
    if (feature.reliability.some((id) => unreliableIds.has(id))) {
      excludedByReliability.push(feature.label);
      continue;
    }
    const value = feature.read(measurements);
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      unavailableFeatures.push(feature.label);
      continue;
    }
    activeFeatures.push({ ...feature, value });
  }

  const rawActiveWeight = activeFeatures.reduce((sum, feature) => sum + WEIGHTS[feature.key], 0);
  const clampedLightingScale =
    typeof qualityAdjustment?.lightingWeightScale === 'number' &&
    Number.isFinite(qualityAdjustment.lightingWeightScale)
      ? Math.max(0.3, Math.min(1, qualityAdjustment.lightingWeightScale))
      : lighting.status === 'optimal'
        ? 1
        : lighting.status === 'unavailable'
          ? 0.85
          : 0.78;
  const activeWeight = rawActiveWeight * clampedLightingScale;

  if (activeFeatures.length < 2) {
    const onlyFeature =
      activeFeatures.length === 1
        ? ` Only ${activeFeatures[0].label} remained reliable, which is not enough to separate six silhouettes.`
        : '';
    return {
      primaryShape: null,
      secondaryShape: null,
      confidenceLevel: 'borderline',
      confidenceScore: 24,
      summary: `Reliable measurements were too limited to assign a face shape without guessing.${onlyFeature} Try a clearer, straight-on portrait.`,
      classificationReasons: [
        `Reliability filter: fewer than two independent measurement features remained reliable enough to compare against the six shape prototypes.${onlyFeature}`,
      ],
      limitations: BASE_LIMITATIONS,
      shapeScores: shapeIds.map((shapeId) => ({
        shapeId,
        score: 12,
        distance: 99,
        reasons: ['Insufficient reliable measurements remained after quality exclusions.'],
      })),
    };
  }

  const activeKeys = new Set<ShapeFeatureKey>(activeFeatures.map((feature) => feature.key));

  const rawEntries = shapeIds.map((shapeId) => {
    const p = PROTOTYPES[shapeId];
    let weightedSq = 0;
    for (const feature of activeFeatures) {
      const d = (feature.value - p[feature.key]) / feature.normalizer;
      weightedSq += WEIGHTS[feature.key] * d * d;
    }
    const distance = Math.sqrt(weightedSq / rawActiveWeight);
    // Gaussian affinity mapping: distance 0 → 100, distance 1.5 → ~52
    const score = Math.round(Math.max(12, Math.min(99, 100 * Math.exp(-0.34 * distance * distance))));

    return {
      shapeId,
      score,
      distance,
      reasons: buildReasonsForShape(shapeId, measurements, activeKeys),
    };
  });

  // Sort by raw distance before display rounding so near-ties keep geometric order.
  rawEntries.sort((a, b) => a.distance - b.distance);

  const best = rawEntries[0];
  const second = rawEntries[1];
  const margin = best.score - second.score;
  const distanceGap = Math.max(0, second.distance - best.distance);

  // Transparent quality adjustment: never claim high certainty on turned/dim/blurry/tiny photos
  let qualityPenalty = qualityAdjustment?.extraPenalty ?? 0;
  if (pose.status === 'strong_turn') qualityPenalty += 14;
  else if (pose.status === 'mild_tilt') qualityPenalty += 5;
  if (lighting.status === 'dim' || lighting.status === 'bright') qualityPenalty += 6;
  else if (lighting.status === 'uneven') qualityPenalty += 4;
  else if (lighting.status === 'unavailable') qualityPenalty += 4;

  let confidenceLevel: 'high' | 'moderate' | 'borderline';
  if (margin >= 10 && qualityPenalty <= 5 && best.distance < 0.85) {
    confidenceLevel = 'high';
  } else if (margin >= 5 && qualityPenalty <= 10) {
    confidenceLevel = 'moderate';
  } else {
    confidenceLevel = 'borderline';
  }

  const capConfidence = (cap: 'high' | 'moderate' | 'borderline') => {
    const rank = { borderline: 0, moderate: 1, high: 2 };
    if (rank[cap] < rank[confidenceLevel]) {
      confidenceLevel = cap;
    }
  };

  if (qualityAdjustment?.confidenceCap) {
    capConfidence(qualityAdjustment.confidenceCap);
  }
  if (lighting.status === 'unavailable') {
    capConfidence('moderate');
  }

  if (activeWeight < TOTAL_FEATURE_WEIGHT) {
    // Missing, attenuated, or unreliable evidence can never support a high-confidence call.
    capConfidence(activeWeight < TOTAL_FEATURE_WEIGHT / 2 ? 'borderline' : 'moderate');
  }

  // Smooth continuous confidence index: avoids jumping straight from 49 to 75
  // when margin crosses 4 → 5 on a 0.01 ratio shift. Uses raw distance separation,
  // prototype fit quality, quality penalties, and evidence coverage continuously,
  // then aligns cleanly within CONFIDENCE_SCORE_BANDS[confidenceLevel].
  const coveragePenalty = Math.round((TOTAL_FEATURE_WEIGHT - activeWeight) * 1.5);
  const continuousMargin = Math.max(0, 100 * Math.exp(-0.34 * best.distance * best.distance) - 100 * Math.exp(-0.34 * second.distance * second.distance));
  const fitFactor = Math.max(0, Math.min(1, (best.score - 40) / 55));
  const separationScore =
    26 +
    Math.min(23, continuousMargin * 4.6) + // margin 0 → 26, margin 5 → 49
    (continuousMargin > 5 ? Math.min(26, (continuousMargin - 5) * 4.8) : 0) + // margin 5 → 49, margin 10 → 73
    (continuousMargin > 10 ? Math.min(19, (continuousMargin - 10) * 1.9 + distanceGap * 6) : 0);
  const blendedEvidence =
    separationScore * (0.82 + 0.18 * fitFactor) - qualityPenalty * 0.9 - coveragePenalty * 0.8;
  const band = CONFIDENCE_SCORE_BANDS[confidenceLevel];
  const confidenceScore = Math.max(
    band.min,
    Math.min(band.max, Math.round(blendedEvidence))
  );

  const secondaryShape =
    margin <= 14 ? second.shapeId : null;

  const primaryName = FACE_SHAPE_MAP[best.shapeId].name;
  const secondaryName = secondaryShape ? FACE_SHAPE_MAP[secondaryShape].name : null;

  const fmt = (value: number): string => (Number.isFinite(value) ? String(value) : 'n/a');
  const summary =
    confidenceLevel === 'borderline' && secondaryName
      ? `Your measured landmark proportions sit right between ${primaryName} and ${secondaryName} (height-to-width ${fmt(measurements.faceHeightToWidthRatio)}, jaw-to-cheek ${fmt(measurements.jawToCheekboneRatio)}). Real faces commonly blend traits from two silhouettes—explore both guides for the best styling fit.`
      : secondaryName
        ? `Your detected proportions lean closest to ${primaryName} with noticeable ${secondaryName} nuance (height-to-width ${fmt(measurements.faceHeightToWidthRatio)}, forehead-to-jaw ${fmt(measurements.foreheadToJawRatio)}).`
        : `Your detected proportions align most closely with ${primaryName} (height-to-width ${fmt(measurements.faceHeightToWidthRatio)}, forehead ${fmt(measurements.foreheadToCheekboneRatio)}× and jaw ${fmt(measurements.jawToCheekboneRatio)}× cheekbone width).`;

  const exclusionNoteParts: string[] = [];
  if (excludedByReliability.length > 0) {
    exclusionNoteParts.push(`quality flags excluded ${excludedByReliability.join(', ')}`);
  }
  if (unavailableFeatures.length > 0) {
    exclusionNoteParts.push(`unavailable geometry excluded ${unavailableFeatures.join(', ')}`);
  }
  if (clampedLightingScale < 1 && lighting.status !== 'optimal') {
    exclusionNoteParts.push(
      `lighting conditions (${lighting.status}) lowered effective measurement weight to ${Math.round(clampedLightingScale * 100)}% without dropping landmarks`
    );
  }
  const exclusionNote =
    exclusionNoteParts.length > 0
      ? `Reliability filter: ${exclusionNoteParts.join('; ')}.`
      : null;

  const classificationReasons = [
    ...best.reasons,
    `Relative vertical balance across upper forehead / midface / lower third reads ${fmt(measurements.verticalThirds.upper)}% / ${fmt(measurements.verticalThirds.middle)}% / ${fmt(measurements.verticalThirds.lower)}% (upper forehead starts at landmark #10, not the scalp hairline).`,
    ...(exclusionNote ? [exclusionNote] : []),
    secondaryName
      ? `Runner-up silhouette is ${secondaryName} (${second.score} vs. ${best.score} relative compatibility).`
      : `Next closest silhouette is ${FACE_SHAPE_MAP[second.shapeId].name} (${second.score} vs. ${best.score} relative compatibility).`,
  ];

  return {
    primaryShape: best.shapeId,
    secondaryShape,
    confidenceLevel,
    confidenceScore,
    summary,
    classificationReasons,
    limitations: BASE_LIMITATIONS,
    shapeScores: rawEntries.map((entry) => ({
      ...entry,
      distance: round(entry.distance, 2),
    })),
  };
}
