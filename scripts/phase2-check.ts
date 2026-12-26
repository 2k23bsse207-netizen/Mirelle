/**
 * Phase 2 face-shape accuracy check.
 *
 * Pure functions only: no camera, no DOM, no network. Covers reliability-aware
 * classification, fixed measurement definitions, invalid geometry handling,
 * nullable contour angle, all six shape prototypes, recommendation null-safety,
 * and synthetic size / pose / expression / missing-landmark workflows.
 *
 * Run: npm run test:phase2
 */
import {
  assessPose,
  calculateFacialMeasurements,
  classifyFaceShape,
  computeFaceBoundingBox,
  FACE_CONTOUR_LOOPS,
  LANDMARK_INDICES,
  medianFacialMeasurements,
} from '@/lib/faceGeometry';
import {
  checkCropVisibility,
  checkLandmarkCompleteness,
  evaluatePortraitQuality,
} from '@/lib/faceQuality';
import { generatePersonalizedStylingPlan } from '@/lib/recommendationEngine';
import {
  DEFAULT_STYLING_PREFERENCES,
  type FaceAnalysisResult,
  type FaceResolutionMetrics,
  type FaceShapeId,
  type FacialMeasurements,
  type LightingAssessment,
  type NormalizedLandmarkPoint,
  type PoseAssessment,
  type SharpnessAssessment,
} from '@/types/styling';

const W = 720;
const H = 900;

const OPTIMAL_LIGHTING: LightingAssessment = {
  meanLuma: 128,
  leftRightDiff: 2,
  status: 'optimal',
  note: 'synthetic',
};
const SHARP: SharpnessAssessment = { score: 120, status: 'sharp', note: 'synthetic' };

const failures: string[] = [];
function check(label: string, ok: boolean, detail = ''): void {
  if (ok) {
    console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push(label);
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string): void {
  console.log(`\n${'='.repeat(72)}\n${title}\n${'='.repeat(72)}`);
}

interface FaceSpec {
  lengthToWidth: number;
  foreheadHalf: number;
  jawHalf: number;
  chinHalf: number;
}

const BASE_FACE: FaceSpec = {
  lengthToWidth: 1.3,
  foreheadHalf: 0.4,
  jawHalf: 0.38,
  chinHalf: 0.38 * 0.62,
};

/** 478 landmarks with a centered face of the requested pixel width. */
function buildFaceLandmarks(spec: FaceSpec, faceWidthPx: number): NormalizedLandmarkPoint[] {
  const cx = W / 2;
  const cy = H / 2;
  const scale = faceWidthPx;
  const F = spec.lengthToWidth;
  const pts: NormalizedLandmarkPoint[] = new Array(478);

  const putPx = (idx: number, x: number, y: number, z = 0) => {
    pts[idx] = { x: x / W, y: y / H, z: z / W };
  };
  const putFace = (idx: number, x: number, yFrac: number, z = 0) => {
    putPx(idx, cx + x * scale, cy + (yFrac * F - F / 2) * scale, z * scale);
  };

  // Interior filler inside the contour so it cannot expand the bounding box.
  for (let i = 0; i < 478; i += 1) {
    const fx = ((((i * 53) % 100) / 100) * 2 - 1) * 0.28;
    const fy = 0.18 + ((i * 37) % 64) / 100;
    putFace(i, fx, fy, 0.02);
  }

  putFace(LANDMARK_INDICES.upperForehead, 0, 0, 0.04);
  putFace(LANDMARK_INDICES.glabella, 0, 0.34, 0.1);
  putFace(LANDMARK_INDICES.noseTip, 0, 0.6, 0.24);
  putFace(LANDMARK_INDICES.noseBase, 0, 0.68, 0.16);
  putFace(LANDMARK_INDICES.chin, 0, 1, 0.08);
  putFace(LANDMARK_INDICES.foreheadRight, spec.foreheadHalf, 0.24, 0.03);
  putFace(LANDMARK_INDICES.foreheadLeft, -spec.foreheadHalf, 0.24, 0.03);
  putFace(LANDMARK_INDICES.templeRight, spec.foreheadHalf * 0.94, 0.14, 0.02);
  putFace(LANDMARK_INDICES.templeLeft, -spec.foreheadHalf * 0.94, 0.14, 0.02);
  putFace(LANDMARK_INDICES.cheekRight, 0.5, 0.5, 0);
  putFace(LANDMARK_INDICES.cheekLeft, -0.5, 0.5, 0);
  putFace(LANDMARK_INDICES.cheekAltRight, 0.48, 0.43, 0);
  putFace(LANDMARK_INDICES.cheekAltLeft, -0.48, 0.43, 0);
  putFace(LANDMARK_INDICES.jawRight, spec.jawHalf, 0.74, -0.03);
  putFace(LANDMARK_INDICES.jawLeft, -spec.jawHalf, 0.74, -0.03);
  putFace(LANDMARK_INDICES.chinRight, spec.chinHalf, 0.91, 0.03);
  putFace(LANDMARK_INDICES.chinLeft, -spec.chinHalf, 0.91, 0.03);
  putFace(LANDMARK_INDICES.eyeRightOuter, 0.16, 0.4, 0.06);
  putFace(LANDMARK_INDICES.eyeLeftOuter, -0.16, 0.4, 0.06);
  putFace(LANDMARK_INDICES.eyeRightInner, 0.07, 0.4, 0.05);
  putFace(LANDMARK_INDICES.eyeLeftInner, -0.07, 0.4, 0.05);

  for (const idx of FACE_CONTOUR_LOOPS.faceOval) {
    if ((Object.values(LANDMARK_INDICES) as number[]).includes(idx)) continue;
    const angle = (idx * 0.618) % 1;
    putFace(idx, Math.cos(angle * Math.PI * 2) * 0.42, 0.5 + Math.sin(angle * Math.PI * 2) * 0.38);
  }

  return pts;
}

function cloneLandmarks(lm: NormalizedLandmarkPoint[]): NormalizedLandmarkPoint[] {
  return lm.map((p) => ({ ...p }));
}

function rotateLandmarks(
  lm: NormalizedLandmarkPoint[],
  deg: number
): NormalizedLandmarkPoint[] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = W / 2;
  const cy = H / 2;
  return lm.map((p) => {
    const x = p.x * W - cx;
    const y = p.y * H - cy;
    return {
      x: (cx + x * cos - y * sin) / W,
      y: (cy + x * sin + y * cos) / H,
      z: p.z,
    };
  });
}

function measureAndClassify(lm: NormalizedLandmarkPoint[]) {
  const measurements = calculateFacialMeasurements(lm, W, H);
  const pose = assessPose(lm, W, H);
  const classification = classifyFaceShape(measurements, pose, OPTIMAL_LIGHTING);
  return { measurements, pose, classification };
}

function evaluateGate(lm: NormalizedLandmarkPoint[], pose?: PoseAssessment) {
  const completeness = checkLandmarkCompleteness(lm);
  const crop = checkCropVisibility(lm);
  const faceBox = computeFaceBoundingBox(lm, W, H);
  const faceResolution: FaceResolutionMetrics = {
    originalImageWidth: W,
    originalImageHeight: H,
    inferenceWidth: W,
    inferenceHeight: H,
    originalFaceBox: faceBox,
    effectiveFaceBox: faceBox,
  };
  return evaluatePortraitQuality({
    completeness,
    crop,
    faceBox,
    faceResolution,
    pose: pose ?? assessPose(lm, W, H),
    lighting: OPTIMAL_LIGHTING,
    sharpness: SHARP,
    landmarks: lm,
  });
}

function measurementsForPrototype(values: {
  lengthToWidth: number;
  foreheadToCheek: number;
  jawToCheek: number;
  chinTaper: number;
  contourAngle: number;
}): FacialMeasurements {
  const baseLm = buildFaceLandmarks(BASE_FACE, 240);
  const base = calculateFacialMeasurements(baseLm, W, H);
  return {
    ...base,
    faceHeightToWidthRatio: values.lengthToWidth,
    foreheadToCheekboneRatio: values.foreheadToCheek,
    jawToCheekboneRatio: values.jawToCheek,
    foreheadToJawRatio: Number(
      (values.foreheadToCheek / values.jawToCheek).toFixed(2)
    ),
    chinTaperRatio: values.chinTaper,
    lowerFaceContourAngleDeg: values.contourAngle,
  };
}

function main(): void {
  console.log('Mirelle Phase 2 face-shape accuracy check');

  const baseLm = buildFaceLandmarks(BASE_FACE, 240);
  const baseMeasurements = calculateFacialMeasurements(baseLm, W, H);
  const basePose = assessPose(baseLm, W, H);
  const baseClass = classifyFaceShape(baseMeasurements, basePose, OPTIMAL_LIGHTING);

  section('Fixed measurement definitions (no pair switching / temple blend)');
  {
    const movedCheekAlt = cloneLandmarks(baseLm);
    movedCheekAlt[LANDMARK_INDICES.cheekAltLeft] = { x: 0.02, y: 0.5, z: 0 };
    movedCheekAlt[LANDMARK_INDICES.cheekAltRight] = { x: 0.98, y: 0.5, z: 0 };
    movedCheekAlt[LANDMARK_INDICES.templeLeft] = { x: 0.1, y: 0.2, z: 0 };
    movedCheekAlt[LANDMARK_INDICES.templeRight] = { x: 0.9, y: 0.2, z: 0 };
    const movedM = calculateFacialMeasurements(movedCheekAlt, W, H);

    check(
      'alternate cheek pair (#127/#356) and temples (#103/#332) do not change width ratios',
      movedM.foreheadToCheekboneRatio === baseMeasurements.foreheadToCheekboneRatio &&
        movedM.jawToCheekboneRatio === baseMeasurements.jawToCheekboneRatio &&
        movedM.foreheadToJawRatio === baseMeasurements.foreheadToJawRatio &&
        movedM.chinTaperRatio === baseMeasurements.chinTaperRatio,
      `base FC ${baseMeasurements.foreheadToCheekboneRatio}, moved FC ${movedM.foreheadToCheekboneRatio}`
    );

    const expectedFc =
      Math.abs(baseLm[LANDMARK_INDICES.foreheadRight].x - baseLm[LANDMARK_INDICES.foreheadLeft].x) /
      Math.abs(baseLm[LANDMARK_INDICES.cheekRight].x - baseLm[LANDMARK_INDICES.cheekLeft].x);
    check(
      'forehead ratio equals fixed #54–#284 ÷ #234–#454',
      Math.abs(baseMeasurements.foreheadToCheekboneRatio - Number(expectedFc.toFixed(2))) <= 0.011,
      `${baseMeasurements.foreheadToCheekboneRatio} vs ${expectedFc.toFixed(3)}`
    );

    const expectedJaw =
      Math.abs(baseLm[LANDMARK_INDICES.jawRight].x - baseLm[LANDMARK_INDICES.jawLeft].x) /
      Math.abs(baseLm[LANDMARK_INDICES.cheekRight].x - baseLm[LANDMARK_INDICES.cheekLeft].x);
    check(
      'jaw ratio equals fixed #172–#397 ÷ #234–#454',
      Math.abs(baseMeasurements.jawToCheekboneRatio - Number(expectedJaw.toFixed(2))) <= 0.011,
      `${baseMeasurements.jawToCheekboneRatio} vs ${expectedJaw.toFixed(3)}`
    );
  }

  section('Redundant forehead-to-jaw ratio identity');
  {
    const identityDiff = Math.abs(
      baseMeasurements.foreheadToJawRatio -
        baseMeasurements.foreheadToCheekboneRatio / baseMeasurements.jawToCheekboneRatio
    );
    check(
      'foreheadToJawRatio = foreheadToCheekboneRatio ÷ jawToCheekboneRatio (rounding tolerance)',
      identityDiff <= 0.02,
      `diff ${identityDiff.toFixed(4)}`
    );
    check(
      'limitations disclose shared width inputs',
      baseClass.limitations.some((line) => line.includes('Shared width inputs'))
    );
  }

  section('Invalid geometry / no hard-coded 140° fallback');
  {
    const degenerateLeft = cloneLandmarks(baseLm);
    degenerateLeft[LANDMARK_INDICES.jawLeft] = { ...degenerateLeft[LANDMARK_INDICES.cheekLeft] };
    const mLeft = calculateFacialMeasurements(degenerateLeft, W, H);
    check(
      'collapsed jaw-corner ray reports contour angle unavailable (null, not 140)',
      mLeft.lowerFaceContourAngleDeg === null,
      String(mLeft.lowerFaceContourAngleDeg)
    );

    const degenerateRight = cloneLandmarks(baseLm);
    degenerateRight[LANDMARK_INDICES.jawRight] = { ...degenerateRight[LANDMARK_INDICES.chin] };
    const mRight = calculateFacialMeasurements(degenerateRight, W, H);
    check(
      'collapsed chin ray reports contour angle unavailable (null, not 140)',
      mRight.lowerFaceContourAngleDeg === null,
      String(mRight.lowerFaceContourAngleDeg)
    );

    const nonFinite = cloneLandmarks(baseLm);
    nonFinite[LANDMARK_INDICES.jawLeft] = { x: NaN, y: NaN, z: 0 };
    const mNonFinite = calculateFacialMeasurements(nonFinite, W, H);
    check(
      'non-finite landmark coordinates yield null angle',
      mNonFinite.lowerFaceContourAngleDeg === null,
      String(mNonFinite.lowerFaceContourAngleDeg)
    );

    const cls = classifyFaceShape(mLeft, basePose, OPTIMAL_LIGHTING);
    const text = [cls.summary, ...cls.classificationReasons, ...cls.limitations].join(' | ');
    check('null-angle classification never renders 140° fallback copy', !text.includes('140°'));
    check(
      'null-angle feature is excluded as unavailable geometry',
      cls.classificationReasons.some(
        (r) => r.includes('unavailable geometry excluded lower-face contour angle')
      )
    );

    const medianWithNulls = medianFacialMeasurements([
      { ...baseMeasurements, lowerFaceContourAngleDeg: null },
      baseMeasurements,
      { ...baseMeasurements, lowerFaceContourAngleDeg: 150 },
    ]);
    check(
      'median ignores null angle values and uses available finite angles',
      medianWithNulls.lowerFaceContourAngleDeg !== null &&
        medianWithNulls.lowerFaceContourAngleDeg >= 145 &&
        medianWithNulls.lowerFaceContourAngleDeg <= 155,
      String(medianWithNulls.lowerFaceContourAngleDeg)
    );
    const allNullMedian = medianFacialMeasurements([
      { ...baseMeasurements, lowerFaceContourAngleDeg: null },
      { ...baseMeasurements, lowerFaceContourAngleDeg: null },
    ]);
    check('median of all-null angles stays null', allNullMedian.lowerFaceContourAngleDeg === null);
  }

  section('Reliability-aware classification (exclude + renormalize)');
  {
    const noJaw = classifyFaceShape(baseMeasurements, basePose, OPTIMAL_LIGHTING, {
      unreliableMeasurements: [{ id: 'jaw_width' }],
    });
    check(
      'reliability flags exclude dependent features and document exclusions',
      noJaw.classificationReasons.some(
        (r) =>
          r.includes('Reliability filter: quality flags excluded') &&
          r.includes('jaw-to-cheekbone ratio') &&
          r.includes('lower-face contour angle')
      )
    );
    check(
      'excluding measurements caps confidence below high',
      noJaw.confidenceLevel !== 'high',
      noJaw.confidenceLevel
    );
    check(
      'remaining features still produce finite six-shape scores',
      noJaw.shapeScores.length === 6 &&
        noJaw.shapeScores.every((s) => Number.isFinite(s.score) && Number.isFinite(s.distance))
    );

    const allUnreliableIds = [
      'height_width',
      'forehead_width',
      'cheekbone_width',
      'jaw_width',
      'chin_taper',
      'lower_face_contour_angle',
    ] as const;
    const noneLeft = classifyFaceShape(baseMeasurements, basePose, OPTIMAL_LIGHTING, {
      unreliableMeasurements: allUnreliableIds.map((id) => ({ id })),
    });
    check(
      'all measurements unreliable → safe borderline fallback (score 24, all shapes 12)',
      noneLeft.confidenceLevel === 'borderline' &&
        noneLeft.confidenceScore === 24 &&
        noneLeft.shapeScores.every((s) => s.score === 12 && s.distance === 99),
      `${noneLeft.confidenceLevel} ${noneLeft.confidenceScore}`
    );

    const unavailable = classifyFaceShape(
      {
        ...baseMeasurements,
        faceHeightToWidthRatio: NaN,
        foreheadToCheekboneRatio: Infinity,
        jawToCheekboneRatio: NaN,
        foreheadToJawRatio: NaN,
        chinTaperRatio: NaN,
        lowerFaceContourAngleDeg: null,
      },
      basePose,
      OPTIMAL_LIGHTING
    );
    const unavailableText = [
      unavailable.summary,
      ...unavailable.classificationReasons,
      ...unavailable.shapeScores.flatMap((s) => s.reasons),
    ].join(' | ');
    check(
      'all missing/unavailable values → safe fallback without NaN in copy',
      unavailable.confidenceLevel === 'borderline' &&
        unavailable.confidenceScore === 24 &&
        !unavailableText.includes('NaN') &&
        !unavailableText.includes('Infinity')
    );

    // Active: forehead-to-cheek (2.0) + jaw-to-cheek (2.6) = 4.6 of 10.0.
    const belowHalfWeight = classifyFaceShape(baseMeasurements, basePose, OPTIMAL_LIGHTING, {
      unreliableMeasurements: [
        { id: 'height_width' },
        { id: 'chin_taper' },
        { id: 'lower_face_contour_angle' },
      ],
    });
    check(
      'active weight below half total caps confidence at borderline',
      belowHalfWeight.confidenceLevel === 'borderline',
      belowHalfWeight.confidenceLevel
    );
  }

  section('All six face shapes from calibrated prototypes');
  {
    const prototypes: Array<{
      id: FaceShapeId;
      values: {
        lengthToWidth: number;
        foreheadToCheek: number;
        jawToCheek: number;
        chinTaper: number;
        contourAngle: number;
      };
    }> = [
      { id: 'oval', values: { lengthToWidth: 1.29, foreheadToCheek: 0.79, jawToCheek: 0.76, chinTaper: 0.62, contourAngle: 147 } },
      { id: 'round', values: { lengthToWidth: 1.13, foreheadToCheek: 0.78, jawToCheek: 0.80, chinTaper: 0.66, contourAngle: 152 } },
      { id: 'square', values: { lengthToWidth: 1.16, foreheadToCheek: 0.86, jawToCheek: 0.86, chinTaper: 0.71, contourAngle: 135 } },
      { id: 'heart', values: { lengthToWidth: 1.25, foreheadToCheek: 0.87, jawToCheek: 0.70, chinTaper: 0.56, contourAngle: 148 } },
      { id: 'diamond', values: { lengthToWidth: 1.27, foreheadToCheek: 0.72, jawToCheek: 0.70, chinTaper: 0.57, contourAngle: 145 } },
      { id: 'oblong', values: { lengthToWidth: 1.44, foreheadToCheek: 0.82, jawToCheek: 0.80, chinTaper: 0.66, contourAngle: 142 } },
    ];
    for (const proto of prototypes) {
      const m = measurementsForPrototype(proto.values);
      const result = classifyFaceShape(m, basePose, OPTIMAL_LIGHTING);
      check(
        `prototype ${proto.id} classifies as ${proto.id}`,
        result.primaryShape === proto.id,
        `${result.primaryShape} (score ${result.confidenceScore}, ${result.confidenceLevel})`
      );
    }
  }

  section('Face sizes, poses, expressions and missing landmarks');
  {
    const comfortable = buildFaceLandmarks(BASE_FACE, 220);
    const comfortableGate = evaluateGate(comfortable);
    const comfortableCls = classifyFaceShape(
      calculateFacialMeasurements(comfortable, W, H),
      assessPose(comfortable, W, H),
      OPTIMAL_LIGHTING,
      {
        extraPenalty: comfortableGate.extraPenalty,
        confidenceCap: comfortableGate.confidenceCap,
        unreliableMeasurements: comfortableGate.reliability.unreliableMeasurements,
      }
    );
    check(
      'comfortable face clears quality gate and classifies normally',
      comfortableGate.fatalError === null &&
        !comfortableGate.reliability.isSmallFace &&
        comfortableGate.warnings.length === 0 &&
        comfortableGate.reliability.unreliableMeasurements.length === 0 &&
        comfortableCls.shapeScores.every((s) => Number.isFinite(s.score)),
      `${comfortableCls.primaryShape} / ${comfortableCls.confidenceLevel}`
    );

    const compact = buildFaceLandmarks(BASE_FACE, 60);
    const compactGate = evaluateGate(compact);
    const compactCls = classifyFaceShape(
      calculateFacialMeasurements(compact, W, H),
      assessPose(compact, W, H),
      OPTIMAL_LIGHTING,
      {
        extraPenalty: compactGate.extraPenalty,
        confidenceCap: compactGate.confidenceCap,
        unreliableMeasurements: compactGate.reliability.unreliableMeasurements,
      }
    );
    check(
      'compact face warns and reliability flags flow into classification exclusions',
      compactGate.fatalError === null &&
        compactGate.reliability.isSmallFace &&
        compactGate.reliability.unreliableMeasurements.some(
          (m) => m.id === 'lower_face_contour_angle'
        ) &&
        compactCls.classificationReasons.some((r) =>
          r.includes('Reliability filter: quality flags excluded')
        ) &&
        compactCls.confidenceLevel !== 'high',
      `${compactCls.confidenceLevel}: ${compactCls.classificationReasons.find((r) => r.includes('Reliability filter')) ?? 'no exclusion note'}`
    );

    const tiny = buildFaceLandmarks(BASE_FACE, 30);
    const tinyGate = evaluateGate(tiny);
    check(
      'sub-minimum face is rejected as fatal small_face',
      tinyGate.fatalError?.code === 'small_face'
    );

    const mildTilt = rotateLandmarks(buildFaceLandmarks(BASE_FACE, 240), 12);
    const mildPose = assessPose(mildTilt, W, H);
    const mildGate = evaluateGate(mildTilt, mildPose);
    const mildCls = classifyFaceShape(
      calculateFacialMeasurements(mildTilt, W, H),
      mildPose,
      OPTIMAL_LIGHTING,
      {
        extraPenalty: mildGate.extraPenalty,
        confidenceCap: mildGate.confidenceCap,
        unreliableMeasurements: mildGate.reliability.unreliableMeasurements,
      }
    );
    check(
      '12° roll is mild_tilt, roll-corrected, and confidence capped',
      mildPose.status === 'mild_tilt' &&
        mildGate.fatalError === null &&
        mildCls.shapeScores.every((s) => Number.isFinite(s.score)) &&
        mildCls.confidenceLevel !== 'high',
      `pose ${mildPose.status}, conf ${mildCls.confidenceLevel}`
    );

    const strongRoll = rotateLandmarks(buildFaceLandmarks(BASE_FACE, 240), 22);
    const strongPose = assessPose(strongRoll, W, H);
    const strongGate = evaluateGate(strongRoll, strongPose);
    const strongCls = classifyFaceShape(
      calculateFacialMeasurements(strongRoll, W, H),
      strongPose,
      OPTIMAL_LIGHTING,
      {
        extraPenalty: strongGate.extraPenalty,
        confidenceCap: strongGate.confidenceCap,
        unreliableMeasurements: strongGate.reliability.unreliableMeasurements,
      }
    );
    check(
      '22° roll is strong_turn, flags width features, and becomes borderline',
      strongPose.status === 'strong_turn' &&
        strongGate.fatalError === null &&
        strongGate.reliability.unreliableMeasurements.some((m) => m.id === 'jaw_width') &&
        strongCls.confidenceLevel === 'borderline',
      `pose ${strongPose.status}, conf ${strongCls.confidenceLevel}`
    );

    const extremeRoll = rotateLandmarks(buildFaceLandmarks(BASE_FACE, 240), 45);
    const extremePose = assessPose(extremeRoll, W, H);
    const extremeGate = evaluateGate(extremeRoll, extremePose);
    check(
      '45° roll is rejected as extreme_pose',
      extremePose.status === 'strong_turn' && extremeGate.fatalError?.code === 'extreme_pose'
    );

    const strongYaw = cloneLandmarks(baseLm);
    const dx = Math.abs(
      strongYaw[LANDMARK_INDICES.cheekRight].x - strongYaw[LANDMARK_INDICES.cheekLeft].x
    );
    strongYaw[LANDMARK_INDICES.cheekRight] = {
      ...strongYaw[LANDMARK_INDICES.cheekRight],
      z: strongYaw[LANDMARK_INDICES.cheekLeft].z + dx * 1.1,
    };
    const yawPose = assessPose(strongYaw, W, H);
    const yawGate = evaluateGate(strongYaw, yawPose);
    check(
      'strong side-facing cheek depth is rejected as extreme_pose via yaw angle',
      yawGate.fatalError?.code === 'extreme_pose',
      yawGate.fatalError?.message
    );

    const smile = cloneLandmarks(baseLm);
    smile[LANDMARK_INDICES.cheekLeft] = {
      ...smile[LANDMARK_INDICES.cheekLeft],
      x: smile[LANDMARK_INDICES.cheekLeft].x - 0.04 * (240 / W),
    };
    smile[LANDMARK_INDICES.cheekRight] = {
      ...smile[LANDMARK_INDICES.cheekRight],
      x: smile[LANDMARK_INDICES.cheekRight].x + 0.04 * (240 / W),
    };
    smile[LANDMARK_INDICES.jawLeft] = {
      ...smile[LANDMARK_INDICES.jawLeft],
      x: smile[LANDMARK_INDICES.jawLeft].x - 0.05 * (240 / W),
    };
    smile[LANDMARK_INDICES.jawRight] = {
      ...smile[LANDMARK_INDICES.jawRight],
      x: smile[LANDMARK_INDICES.jawRight].x + 0.05 * (240 / W),
    };
    const smileResult = measureAndClassify(smile);
    check(
      'smile-like width perturbation stays finite and yields a valid six-shape result',
      Number.isFinite(smileResult.measurements.jawToCheekboneRatio) &&
        (smileResult.measurements.lowerFaceContourAngleDeg === null ||
          Number.isFinite(smileResult.measurements.lowerFaceContourAngleDeg)) &&
        smileResult.classification.shapeScores.length === 6 &&
        smileResult.classification.shapeScores.every(
          (s) => Number.isFinite(s.score) && s.score >= 0 && s.score <= 100
        ),
      `jaw/cheek ${smileResult.measurements.jawToCheekboneRatio}, shape ${smileResult.classification.primaryShape}`
    );

    const clench = cloneLandmarks(baseLm);
    clench[LANDMARK_INDICES.chin] = {
      ...clench[LANDMARK_INDICES.chin],
      y: clench[LANDMARK_INDICES.chin].y + 0.035 * (240 / H),
    };
    const clenchResult = measureAndClassify(clench);
    check(
      'chin-drop/expression perturbation stays finite and yields a valid six-shape result',
      Number.isFinite(clenchResult.measurements.faceHeightToWidthRatio) &&
        clenchResult.classification.shapeScores.length === 6 &&
        clenchResult.classification.classificationReasons.every((r) => !r.includes('NaN')),
      `H/W ${clenchResult.measurements.faceHeightToWidthRatio}, shape ${clenchResult.classification.primaryShape}`
    );

    const missingChin = cloneLandmarks(baseLm);
    missingChin[LANDMARK_INDICES.chin] = { x: NaN, y: NaN, z: NaN };
    const completeness = checkLandmarkCompleteness(missingChin);
    const missingGate = evaluateGate(missingChin);
    check(
      'missing required landmark is detected and rejected with incomplete_landmarks',
      !completeness.requiredAnchorsPresent &&
        completeness.missingAnchors.includes(LANDMARK_INDICES.chin) &&
        missingGate.fatalError?.code === 'incomplete_landmarks'
    );

    const truncated = baseLm.slice(0, 400);
    const truncatedGate = evaluateGate(truncated, basePose);
    check(
      'truncated landmark array is rejected with incomplete_landmarks',
      truncatedGate.fatalError?.code === 'incomplete_landmarks'
    );
  }

  section('Null-safe personalized styling recommendations');
  {
    const nullAngleMeasurements: FacialMeasurements = {
      ...baseMeasurements,
      lowerFaceContourAngleDeg: null,
    };
    const faceBox = computeFaceBoundingBox(baseLm, W, H);
    const analysis: FaceAnalysisResult = {
      analyzedAt: Date.now(),
      engine: 'synthetic-phase2-check',
      delegate: 'CPU',
      imageWidth: W,
      imageHeight: H,
      faceBox,
      faceResolution: {
        originalImageWidth: W,
        originalImageHeight: H,
        inferenceWidth: W,
        inferenceHeight: H,
        originalFaceBox: faceBox,
        effectiveFaceBox: faceBox,
      },
      landmarks: baseLm,
      measurements: nullAngleMeasurements,
      primaryShape: baseClass.primaryShape,
      secondaryShape: baseClass.secondaryShape,
      confidenceLevel: baseClass.confidenceLevel,
      confidenceScore: baseClass.confidenceScore,
      summary: baseClass.summary,
      classificationReasons: baseClass.classificationReasons,
      limitations: baseClass.limitations,
      shapeScores: baseClass.shapeScores,
      lighting: OPTIMAL_LIGHTING,
      pose: basePose,
      sharpness: SHARP,
      warnings: [],
    };
    const plan = generatePersonalizedStylingPlan(analysis, {
      ...DEFAULT_STYLING_PREFERENCES,
      beardPreference: 'clean',
    });
    const serialized = JSON.stringify(plan);
    check(
      'recommendation plan with null contour angle renders no null°/NaN/undefined copy',
      !/null°|~null|NaN|undefined/.test(serialized),
      `mode ${plan.mode}, clean-shaven note: ${plan.beardStrategy.cleanShavenNote ?? 'none'}`
    );
    check(
      'futureLlmContext carries nullable lowerFaceContourAngleDeg',
      plan.futureLlmContext.ratios?.lowerFaceContourAngleDeg === null
    );
  }

  section('Summary');
  if (failures.length === 0) {
    console.log('  ALL CHECKS PASSED');
  } else {
    console.log(`  ${failures.length} CHECK(S) FAILED:`);
    for (const f of failures) console.log(`   - ${f}`);
    process.exitCode = 1;
  }
}

main();
