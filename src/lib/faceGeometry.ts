import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import type {
  FaceBoundingBox,
  FaceShapeId,
  FacialMeasurements,
  LightingAssessment,
  NormalizedLandmarkPoint,
  PoseAssessment,
  ShapeScoreBreakdown,
} from '@/types/styling';

/**
 * Standard MediaPipe Face Mesh (478-landmark) anatomical reference indices.
 * Note: landmark 10 sits on the upper forehead skin boundary (just below the
 * scalp hairline on most faces), so all classification prototypes are
 * calibrated strictly in MediaPipe landmark space rather than raw salon charts.
 */
export const LANDMARK_INDICES = {
  foreheadTop: 10,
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

function angleDeg(a: Point2D, vertex: Point2D, c: Point2D): number {
  const v1 = { x: a.x - vertex.x, y: a.y - vertex.y };
  const v2 = { x: c.x - vertex.x, y: c.y - vertex.y };
  const mag1 = Math.hypot(v1.x, v1.y);
  const mag2 = Math.hypot(v2.x, v2.y);
  if (mag1 < 1e-6 || mag2 < 1e-6) return 140;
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

  const rollRad = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const rollDeg = (rollRad * 180) / Math.PI;

  const dLeft = dist(noseTip, cheekLeft);
  const dRight = dist(noseTip, cheekRight);
  const yawAsymmetry =
    dLeft + dRight > 1e-6 ? Math.abs(dLeft - dRight) / (dLeft + dRight) : 0;

  if (Math.abs(rollDeg) > 18 || yawAsymmetry > 0.24) {
    return {
      rollDeg: round(rollDeg, 1),
      yawAsymmetry: round(yawAsymmetry, 2),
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
      status: 'mild_tilt',
      note: 'Slight head tilt or turn detected; coordinates were aligned automatically along the eye axis.',
    };
  }

  return {
    rollDeg: round(rollDeg, 1),
    yawAsymmetry: round(yawAsymmetry, 2),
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
      meanLuma: 128,
      leftRightDiff: 0,
      status: 'optimal',
      note: 'Lighting could not be sampled directly on this image.',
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

    const meanLuma = countAll > 0 ? sumAll / countAll : 128;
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
      meanLuma: 128,
      leftRightDiff: 0,
      status: 'optimal',
      note: 'Lighting could not be sampled directly on this image.',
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

  const foreheadTopIdx = LANDMARK_INDICES.foreheadTop;
  const browIdx = LANDMARK_INDICES.glabella;
  const noseBaseIdx = LANDMARK_INDICES.noseBase;
  const chinIdx = LANDMARK_INDICES.chin;

  // Choose outermost zygomatic cheekbone pair accurately
  const cheekSpanPrimary = Math.abs(
    aligned(LANDMARK_INDICES.cheekRight).x - aligned(LANDMARK_INDICES.cheekLeft).x
  );
  const cheekSpanAlt = Math.abs(
    aligned(LANDMARK_INDICES.cheekAltRight).x - aligned(LANDMARK_INDICES.cheekAltLeft).x
  );
  const cheekLeftIdx =
    cheekSpanAlt > cheekSpanPrimary ? LANDMARK_INDICES.cheekAltLeft : LANDMARK_INDICES.cheekLeft;
  const cheekRightIdx =
    cheekSpanAlt > cheekSpanPrimary ? LANDMARK_INDICES.cheekAltRight : LANDMARK_INDICES.cheekRight;

  // Average frontotemporal corners (54/284) & upper temples (103/332) for steadier forehead reading
  const fhLeftRaw = {
    x: (landmarks[LANDMARK_INDICES.foreheadLeft].x * 0.65 + landmarks[LANDMARK_INDICES.templeLeft].x * 0.35),
    y: (landmarks[LANDMARK_INDICES.foreheadLeft].y * 0.65 + landmarks[LANDMARK_INDICES.templeLeft].y * 0.35),
    z: landmarks[LANDMARK_INDICES.foreheadLeft].z,
  };
  const fhRightRaw = {
    x: (landmarks[LANDMARK_INDICES.foreheadRight].x * 0.65 + landmarks[LANDMARK_INDICES.templeRight].x * 0.35),
    y: (landmarks[LANDMARK_INDICES.foreheadRight].y * 0.65 + landmarks[LANDMARK_INDICES.templeRight].y * 0.35),
    z: landmarks[LANDMARK_INDICES.foreheadRight].z,
  };

  const fhLeftAligned = rotatePoint(
    toPixelPoint(fhLeftRaw, imageWidth, imageHeight),
    eyeMid,
    cosA,
    sinA
  );
  const fhRightAligned = rotatePoint(
    toPixelPoint(fhRightRaw, imageWidth, imageHeight),
    eyeMid,
    cosA,
    sinA
  );

  const cheekLeftA = aligned(cheekLeftIdx);
  const cheekRightA = aligned(cheekRightIdx);
  const jawLeftA = aligned(LANDMARK_INDICES.jawLeft);
  const jawRightA = aligned(LANDMARK_INDICES.jawRight);
  const chinLeftA = aligned(LANDMARK_INDICES.chinLeft);
  const chinRightA = aligned(LANDMARK_INDICES.chinRight);
  const foreheadTopA = aligned(foreheadTopIdx);
  const browA = aligned(browIdx);
  const noseBaseA = aligned(noseBaseIdx);
  const chinA = aligned(chinIdx);

  const cheekboneWidth = Math.max(1, Math.abs(cheekRightA.x - cheekLeftA.x));
  const foreheadWidth = Math.max(1, Math.abs(fhRightAligned.x - fhLeftAligned.x));
  const jawWidth = Math.max(1, Math.abs(jawRightA.x - jawLeftA.x));
  const chinWidth = Math.max(1, Math.abs(chinRightA.x - chinLeftA.x));
  const faceHeight = Math.max(1, Math.abs(chinA.y - foreheadTopA.y));

  // Vertical thirds measured directly in aligned vertical axis
  const upperThirdRaw = Math.max(1, browA.y - foreheadTopA.y);
  const middleThirdRaw = Math.max(1, noseBaseA.y - browA.y);
  const lowerThirdRaw = Math.max(1, chinA.y - noseBaseA.y);
  const thirdsSum = upperThirdRaw + middleThirdRaw + lowerThirdRaw;

  const upperPct = round((upperThirdRaw / thirdsSum) * 100, 1);
  const middlePct = round((middleThirdRaw / thirdsSum) * 100, 1);
  const lowerPct = round(Math.max(0, 100 - upperPct - middlePct), 1);

  // Bilateral mean gonial jaw angle (cheek → jaw corner → chin tip)
  const leftJawAngle = angleDeg(cheekLeftA, jawLeftA, chinA);
  const rightJawAngle = angleDeg(cheekRightA, jawRightA, chinA);
  const jawAngleDeg = (leftJawAngle + rightJawAngle) / 2;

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
    jawAngleDeg: round(jawAngleDeg, 1),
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
      foreheadTop: landmarks[foreheadTopIdx],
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
  const pick = (select: (m: FacialMeasurements) => number): number => median(frames.map(select));

  const faceHeightToWidthRatio = round(pick((m) => m.faceHeightToWidthRatio), 2);
  const foreheadToCheekboneRatio = round(pick((m) => m.foreheadToCheekboneRatio), 2);
  const jawToCheekboneRatio = round(pick((m) => m.jawToCheekboneRatio), 2);
  const foreheadToJawRatio = round(pick((m) => m.foreheadToJawRatio), 2);
  const chinTaperRatio = round(pick((m) => m.chinTaperRatio), 2);
  const jawAngleDeg = round(pick((m) => m.jawAngleDeg), 1);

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
    jawAngleDeg,
    verticalThirds: { upper, middle, lower },
    lowerToUpperRatio,
    normalizedBars,
    landmarksCount: primary.landmarksCount,
    anchors: primary.anchors,
  };
}

/**
 * Anthropometric feature prototypes calibrated strictly to MediaPipe's
 * 478-landmark topology (where forehead landmark #10 sits slightly below
 * the true scalp hairline, yielding slightly shorter L/W values than
 * hairline-to-chin tape measurements).
 */
interface ShapePrototype {
  lengthToWidth: number;
  foreheadToCheek: number;
  jawToCheek: number;
  foreheadToJaw: number;
  chinTaper: number;
  jawAngle: number;
}

const PROTOTYPES: Record<FaceShapeId, ShapePrototype> = {
  oval: {
    lengthToWidth: 1.29,
    foreheadToCheek: 0.79,
    jawToCheek: 0.76,
    foreheadToJaw: 1.05,
    chinTaper: 0.62,
    jawAngle: 147,
  },
  round: {
    lengthToWidth: 1.13,
    foreheadToCheek: 0.78,
    jawToCheek: 0.80,
    foreheadToJaw: 0.98,
    chinTaper: 0.66,
    jawAngle: 152,
  },
  square: {
    lengthToWidth: 1.16,
    foreheadToCheek: 0.86,
    jawToCheek: 0.86,
    foreheadToJaw: 1.00,
    chinTaper: 0.71,
    jawAngle: 135,
  },
  heart: {
    lengthToWidth: 1.25,
    foreheadToCheek: 0.87,
    jawToCheek: 0.70,
    foreheadToJaw: 1.24,
    chinTaper: 0.56,
    jawAngle: 148,
  },
  diamond: {
    lengthToWidth: 1.27,
    foreheadToCheek: 0.72,
    jawToCheek: 0.70,
    foreheadToJaw: 1.03,
    chinTaper: 0.57,
    jawAngle: 145,
  },
  oblong: {
    lengthToWidth: 1.44,
    foreheadToCheek: 0.82,
    jawToCheek: 0.80,
    foreheadToJaw: 1.03,
    chinTaper: 0.66,
    jawAngle: 142,
  },
};

const WEIGHTS = {
  lengthToWidth: 3.1,
  foreheadToCheek: 2.3,
  jawToCheek: 2.7,
  foreheadToJaw: 2.2,
  chinTaper: 1.2,
  jawAngle: 1.6,
};

function buildReasonsForShape(shapeId: FaceShapeId, m: FacialMeasurements): string[] {
  const r: string[] = [];

  if (shapeId === 'oval') {
    r.push(
      `Measured height-to-width ratio (${m.faceHeightToWidthRatio}) reads moderately longer than wide without strong elongation.`
    );
    r.push(
      `Forehead (${m.foreheadToCheekboneRatio}× cheek) and jawline (${m.jawToCheekboneRatio}× cheek) stay close and gently tapered.`
    );
  } else if (shapeId === 'round') {
    r.push(
      `Compact height-to-width ratio (${m.faceHeightToWidthRatio}) places facial length close to cheekbone breadth.`
    );
    r.push(
      `Broad midface with an obtuse jaw curve (approx. ${m.jawAngleDeg}°) suggests softer circular contours.`
    );
  } else if (shapeId === 'square') {
    r.push(
      `Forehead (${m.foreheadToCheekboneRatio}× cheek) and jawline (${m.jawToCheekboneRatio}× cheek) read closely aligned in width.`
    );
    r.push(
      `Compact ratio (${m.faceHeightToWidthRatio}) paired with a firmer jaw corner angle (approx. ${m.jawAngleDeg}°).`
    );
  } else if (shapeId === 'heart') {
    r.push(
      `Forehead span sits noticeably wider than the jawline (${m.foreheadToJawRatio}× jaw width).`
    );
    r.push(
      `Lower third narrows toward the chin (jaw ${m.jawToCheekboneRatio}× cheek width, chin taper ${m.chinTaperRatio}).`
    );
  } else if (shapeId === 'diamond') {
    r.push(
      `Cheekbones form the widest horizontal plane relative to both forehead (${m.foreheadToCheekboneRatio}×) and jaw (${m.jawToCheekboneRatio}×).`
    );
    r.push(
      `Narrowed brow and tapered lower jaw (chin taper ${m.chinTaperRatio}) accentuate midface structure.`
    );
  } else {
    r.push(
      `Elongated height-to-width ratio (${m.faceHeightToWidthRatio}) reads clearly longer than cheekbone width.`
    );
    r.push(
      `Forehead (${m.foreheadToCheekboneRatio}×) and jawline (${m.jawToCheekboneRatio}×) track relatively evenly down the face.`
    );
  }

  return r;
}

export function classifyFaceShape(
  measurements: FacialMeasurements,
  pose: PoseAssessment,
  lighting: LightingAssessment,
  qualityAdjustment?: {
    extraPenalty?: number;
    confidenceCap?: 'high' | 'moderate' | 'borderline';
  }
): {
  primaryShape: FaceShapeId;
  secondaryShape: FaceShapeId | null;
  confidenceLevel: 'high' | 'moderate' | 'borderline';
  confidenceScore: number;
  summary: string;
  classificationReasons: string[];
  limitations: string[];
  shapeScores: ShapeScoreBreakdown[];
} {
  const shapeIds: FaceShapeId[] = ['oval', 'round', 'square', 'heart', 'diamond', 'oblong'];

  const rawEntries = shapeIds.map((shapeId) => {
    const p = PROTOTYPES[shapeId];
    const dLW = (measurements.faceHeightToWidthRatio - p.lengthToWidth) / 0.14;
    const dFC = (measurements.foreheadToCheekboneRatio - p.foreheadToCheek) / 0.08;
    const dJC = (measurements.jawToCheekboneRatio - p.jawToCheek) / 0.08;
    const dFJ = (measurements.foreheadToJawRatio - p.foreheadToJaw) / 0.14;
    const dCT = (measurements.chinTaperRatio - p.chinTaper) / 0.09;
    const dJA = (measurements.jawAngleDeg - p.jawAngle) / 10;

    const weightedSq =
      WEIGHTS.lengthToWidth * dLW * dLW +
      WEIGHTS.foreheadToCheek * dFC * dFC +
      WEIGHTS.jawToCheek * dJC * dJC +
      WEIGHTS.foreheadToJaw * dFJ * dFJ +
      WEIGHTS.chinTaper * dCT * dCT +
      WEIGHTS.jawAngle * dJA * dJA;

    const weightSum =
      WEIGHTS.lengthToWidth +
      WEIGHTS.foreheadToCheek +
      WEIGHTS.jawToCheek +
      WEIGHTS.foreheadToJaw +
      WEIGHTS.chinTaper +
      WEIGHTS.jawAngle;

    const distance = Math.sqrt(weightedSq / weightSum);
    // Gaussian affinity mapping: distance 0 → 100, distance 1.5 → ~52
    const score = Math.round(Math.max(12, Math.min(99, 100 * Math.exp(-0.34 * distance * distance))));

    return {
      shapeId,
      score,
      distance: round(distance, 2),
      reasons: buildReasonsForShape(shapeId, measurements),
    };
  });

  rawEntries.sort((a, b) => a.distance - b.distance);

  const best = rawEntries[0];
  const second = rawEntries[1];
  const margin = best.score - second.score;

  // Transparent quality adjustment: never claim high certainty on turned/dim/blurry/tiny photos
  let qualityPenalty = qualityAdjustment?.extraPenalty ?? 0;
  if (pose.status === 'strong_turn') qualityPenalty += 14;
  else if (pose.status === 'mild_tilt') qualityPenalty += 5;
  if (lighting.status === 'dim' || lighting.status === 'bright') qualityPenalty += 6;
  else if (lighting.status === 'uneven') qualityPenalty += 4;

  const adjustedFit = Math.max(24, Math.min(95, best.score - qualityPenalty));

  let confidenceLevel: 'high' | 'moderate' | 'borderline';
  if (margin >= 10 && qualityPenalty <= 5 && best.distance < 0.85) {
    confidenceLevel = 'high';
  } else if (margin >= 5 && qualityPenalty <= 10) {
    confidenceLevel = 'moderate';
  } else {
    confidenceLevel = 'borderline';
  }

  if (qualityAdjustment?.confidenceCap) {
    const rank = { borderline: 0, moderate: 1, high: 2 };
    if (rank[qualityAdjustment.confidenceCap] < rank[confidenceLevel]) {
      confidenceLevel = qualityAdjustment.confidenceCap;
    }
  }

  const secondaryShape =
    margin <= 14 ? second.shapeId : null;

  const primaryName = FACE_SHAPE_MAP[best.shapeId].name;
  const secondaryName = secondaryShape ? FACE_SHAPE_MAP[secondaryShape].name : null;

  const summary =
    confidenceLevel === 'borderline' && secondaryName
      ? `Your measured landmark proportions sit right between ${primaryName} and ${secondaryName} (height-to-width ${measurements.faceHeightToWidthRatio}, jaw-to-cheek ${measurements.jawToCheekboneRatio}). Real faces commonly blend traits from two silhouettes—explore both guides for the best styling fit.`
      : secondaryName
        ? `Your detected proportions lean closest to ${primaryName} with noticeable ${secondaryName} nuance (height-to-width ${measurements.faceHeightToWidthRatio}, forehead-to-jaw ${measurements.foreheadToJawRatio}).`
        : `Your detected proportions align most closely with ${primaryName} (height-to-width ${measurements.faceHeightToWidthRatio}, forehead ${measurements.foreheadToCheekboneRatio}× and jaw ${measurements.jawToCheekboneRatio}× cheekbone width).`;

  const classificationReasons = [
    ...best.reasons,
    `Relative vertical balance across forehead / midface / lower third reads ${measurements.verticalThirds.upper}% / ${measurements.verticalThirds.middle}% / ${measurements.verticalThirds.lower}%.`,
    secondaryName
      ? `Runner-up silhouette is ${secondaryName} (${second.score} vs. ${best.score} geometry fit).`
      : `Next closest silhouette is ${FACE_SHAPE_MAP[second.shapeId].name} (${second.score} vs. ${best.score} geometry fit).`,
  ];

  const limitations = [
    '2D projection: Single photographs compress facial depth; subtle camera lens distance or focal length can shift cheekbone-to-jaw ratios.',
    'Hairline boundary: Landmark #10 estimates the upper forehead skin contour rather than a full scalp hairline, so measured height-to-width ratios typically run slightly lower than tape measurements.',
    'Pose, bangs & expression: Smiling, parted hair obscuring temples, or tilted chins shift perceived widths—many faces naturally sit between two classic categories.',
    'Geometry fit only: Mirelle never produces attractiveness scores or subjective aesthetic ratings.',
  ];

  return {
    primaryShape: best.shapeId,
    secondaryShape,
    confidenceLevel,
    confidenceScore: adjustedFit,
    summary,
    classificationReasons,
    limitations,
    shapeScores: rawEntries,
  };
}
