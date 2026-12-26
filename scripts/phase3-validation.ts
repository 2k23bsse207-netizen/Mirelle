/**
 * Phase 3 classification validation and regression checks.
 *
 * The benchmark below is an explicit SYNTHETIC anthropometric model using
 * ranges defined for this project. It is not a real-world accuracy estimate.
 * No labeled/consented real-portrait dataset or independent human assessment
 * is bundled in this repository.
 *
 * Run: npm run test:phase3
 */
import {
  calculateFacialMeasurements,
  classifyFaceShape,
  FACE_CONTOUR_LOOPS,
  LANDMARK_INDICES,
} from '@/lib/faceGeometry';
import { generatePersonalizedStylingPlan } from '@/lib/recommendationEngine';
import {
  DEFAULT_STYLING_PREFERENCES,
  type FaceAnalysisResult,
  type FaceShapeId,
  type FacialMeasurements,
  type LightingAssessment,
  type NormalizedLandmarkPoint,
  type PoseAssessment,
  type UnreliableMeasurementNote,
} from '@/types/styling';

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

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface FeatureValues {
  lengthToWidth: number;
  foreheadToCheek: number;
  jawToCheek: number;
  chinTaper: number;
  contourAngle: number;
}

interface Range {
  lengthToWidth: [number, number];
  foreheadToCheek: [number, number];
  jawToCheek: [number, number];
  chinTaper: [number, number];
  contourAngle: [number, number];
}

/** Synthetic range model; deliberately overlapping at shape boundaries. */
const SHAPE_RANGES: Record<FaceShapeId, Range> = {
  oval: {
    lengthToWidth: [1.2, 1.36],
    foreheadToCheek: [0.74, 0.83],
    jawToCheek: [0.71, 0.8],
    chinTaper: [0.56, 0.66],
    contourAngle: [142, 152],
  },
  round: {
    lengthToWidth: [1.06, 1.2],
    foreheadToCheek: [0.73, 0.83],
    jawToCheek: [0.76, 0.85],
    chinTaper: [0.6, 0.71],
    contourAngle: [146, 158],
  },
  square: {
    lengthToWidth: [1.08, 1.22],
    foreheadToCheek: [0.82, 0.92],
    jawToCheek: [0.82, 0.92],
    chinTaper: [0.66, 0.76],
    contourAngle: [128, 141],
  },
  heart: {
    lengthToWidth: [1.18, 1.34],
    foreheadToCheek: [0.82, 0.92],
    jawToCheek: [0.65, 0.75],
    chinTaper: [0.5, 0.61],
    contourAngle: [141, 153],
  },
  diamond: {
    lengthToWidth: [1.2, 1.36],
    foreheadToCheek: [0.67, 0.77],
    jawToCheek: [0.65, 0.75],
    chinTaper: [0.52, 0.62],
    contourAngle: [138, 150],
  },
  oblong: {
    lengthToWidth: [1.38, 1.54],
    foreheadToCheek: [0.77, 0.86],
    jawToCheek: [0.74, 0.84],
    chinTaper: [0.6, 0.7],
    contourAngle: [137, 148],
  },
};

/** Pinned Phase 3 prototypes (defined synthetic range midpoints, not labels). */
const PHASE3_PROTOTYPES: Record<FaceShapeId, FeatureValues> = {
  oval: {
    lengthToWidth: 1.28,
    foreheadToCheek: 0.79,
    jawToCheek: 0.76,
    chinTaper: 0.61,
    contourAngle: 147,
  },
  round: {
    lengthToWidth: 1.13,
    foreheadToCheek: 0.78,
    jawToCheek: 0.81,
    chinTaper: 0.66,
    contourAngle: 152,
  },
  square: {
    lengthToWidth: 1.15,
    foreheadToCheek: 0.87,
    jawToCheek: 0.87,
    chinTaper: 0.71,
    contourAngle: 135,
  },
  heart: {
    lengthToWidth: 1.26,
    foreheadToCheek: 0.87,
    jawToCheek: 0.7,
    chinTaper: 0.56,
    contourAngle: 147,
  },
  diamond: {
    lengthToWidth: 1.28,
    foreheadToCheek: 0.72,
    jawToCheek: 0.7,
    chinTaper: 0.57,
    contourAngle: 144,
  },
  oblong: {
    lengthToWidth: 1.46,
    foreheadToCheek: 0.82,
    jawToCheek: 0.79,
    chinTaper: 0.65,
    contourAngle: 143,
  },
};

const SHAPES: FaceShapeId[] = ['oval', 'round', 'square', 'heart', 'diamond', 'oblong'];

const OPTIMAL_LIGHTING: LightingAssessment = {
  meanLuma: 128,
  leftRightDiff: 2,
  status: 'optimal',
  note: 'synthetic',
};
const CENTERED_POSE: PoseAssessment = {
  rollDeg: 0,
  yawAsymmetry: 0,
  status: 'centered',
  note: 'synthetic',
};
const DIM_LIGHTING: LightingAssessment = {
  meanLuma: 52,
  leftRightDiff: 18,
  status: 'dim',
  note: 'synthetic',
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleRange(rng: () => number, range: [number, number]): number {
  return lerp(range[0], range[1], rng());
}

function rangeMidpoint(range: Range): FeatureValues {
  return {
    lengthToWidth: (range.lengthToWidth[0] + range.lengthToWidth[1]) / 2,
    foreheadToCheek: (range.foreheadToCheek[0] + range.foreheadToCheek[1]) / 2,
    jawToCheek: (range.jawToCheek[0] + range.jawToCheek[1]) / 2,
    chinTaper: (range.chinTaper[0] + range.chinTaper[1]) / 2,
    contourAngle: (range.contourAngle[0] + range.contourAngle[1]) / 2,
  };
}

const W = 720;
const H = 900;

function baselineMeasurements(): FacialMeasurements {
  const pts: NormalizedLandmarkPoint[] = new Array(478);
  const put = (idx: number, x: number, y: number, z = 0) => {
    pts[idx] = { x: (W / 2 + x * 240) / W, y: (H / 2 + (y - 0.6) * 240) / H, z };
  };
  for (let i = 0; i < 478; i += 1) {
    put(i, ((((i * 53) % 100) / 100) * 2 - 1) * 0.1, 0.2 + ((i * 37) % 60) / 100);
  }
  put(LANDMARK_INDICES.upperForehead, 0, 0, 0.04);
  put(LANDMARK_INDICES.glabella, 0, 0.34, 0.1);
  put(LANDMARK_INDICES.noseTip, 0, 0.6, 0.24);
  put(LANDMARK_INDICES.noseBase, 0, 0.68, 0.16);
  put(LANDMARK_INDICES.chin, 0, 1, 0.08);
  put(LANDMARK_INDICES.foreheadRight, 0.4, 0.24, 0.03);
  put(LANDMARK_INDICES.foreheadLeft, -0.4, 0.24, 0.03);
  put(LANDMARK_INDICES.templeRight, 0.376, 0.14, 0.02);
  put(LANDMARK_INDICES.templeLeft, -0.376, 0.14, 0.02);
  put(LANDMARK_INDICES.cheekRight, 0.5, 0.5, 0);
  put(LANDMARK_INDICES.cheekLeft, -0.5, 0.5, 0);
  put(LANDMARK_INDICES.cheekAltRight, 0.48, 0.43, 0);
  put(LANDMARK_INDICES.cheekAltLeft, -0.48, 0.43, 0);
  put(LANDMARK_INDICES.jawRight, 0.38, 0.74, -0.03);
  put(LANDMARK_INDICES.jawLeft, -0.38, 0.74, -0.03);
  put(LANDMARK_INDICES.chinRight, 0.236, 0.91, 0.03);
  put(LANDMARK_INDICES.chinLeft, -0.236, 0.91, 0.03);
  put(LANDMARK_INDICES.eyeRightOuter, 0.16, 0.4, 0.06);
  put(LANDMARK_INDICES.eyeLeftOuter, -0.16, 0.4, 0.06);
  put(LANDMARK_INDICES.eyeRightInner, 0.07, 0.4, 0.05);
  put(LANDMARK_INDICES.eyeLeftInner, -0.07, 0.4, 0.05);
  for (const idx of FACE_CONTOUR_LOOPS.faceOval) {
    if (pts[idx]) continue;
    put(idx, 0.2, 0.5);
  }
  return calculateFacialMeasurements(pts, W, H);
}

const BASE_MEASUREMENTS = baselineMeasurements();

function measurementFromValues(values: FeatureValues): FacialMeasurements {
  return {
    ...BASE_MEASUREMENTS,
    faceHeightToWidthRatio: Number(values.lengthToWidth.toFixed(2)),
    foreheadToCheekboneRatio: Number(values.foreheadToCheek.toFixed(2)),
    jawToCheekboneRatio: Number(values.jawToCheek.toFixed(2)),
    foreheadToJawRatio: Number((values.foreheadToCheek / values.jawToCheek).toFixed(2)),
    chinTaperRatio: Number(values.chinTaper.toFixed(2)),
    lowerFaceContourAngleDeg: Number(values.contourAngle.toFixed(1)),
  };
}

function makeMeasurement(shape: FaceShapeId, rng: () => number): FacialMeasurements {
  const range = SHAPE_RANGES[shape];
  return measurementFromValues({
    lengthToWidth: sampleRange(rng, range.lengthToWidth),
    foreheadToCheek: sampleRange(rng, range.foreheadToCheek),
    jawToCheek: sampleRange(rng, range.jawToCheek),
    chinTaper: sampleRange(rng, range.chinTaper),
    contourAngle: sampleRange(rng, range.contourAngle),
  });
}

function interpolate(a: FeatureValues, b: FeatureValues, t: number): FeatureValues {
  return {
    lengthToWidth: lerp(a.lengthToWidth, b.lengthToWidth, t),
    foreheadToCheek: lerp(a.foreheadToCheek, b.foreheadToCheek, t),
    jawToCheek: lerp(a.jawToCheek, b.jawToCheek, t),
    chinTaper: lerp(a.chinTaper, b.chinTaper, t),
    contourAngle: lerp(a.contourAngle, b.contourAngle, t),
  };
}

interface Metrics {
  n: number;
  top1: number;
  top2: number;
  high: number;
  moderate: number;
  borderline: number;
  insufficient: number;
  highCorrect: number;
  squareOvalConfusions: number;
  perShape: Record<FaceShapeId, { n: number; top1: number }>;
}

function emptyMetrics(): Metrics {
  return {
    n: 0,
    top1: 0,
    top2: 0,
    high: 0,
    moderate: 0,
    borderline: 0,
    insufficient: 0,
    highCorrect: 0,
    squareOvalConfusions: 0,
    perShape: {
      oval: { n: 0, top1: 0 },
      round: { n: 0, top1: 0 },
      square: { n: 0, top1: 0 },
      heart: { n: 0, top1: 0 },
      diamond: { n: 0, top1: 0 },
      oblong: { n: 0, top1: 0 },
    },
  };
}

function runSample(
  metrics: Metrics,
  truth: FaceShapeId,
  measurement: FacialMeasurements,
  options?: {
    pose?: PoseAssessment;
    lighting?: LightingAssessment;
    unreliableMeasurements?: ReadonlyArray<Pick<UnreliableMeasurementNote, 'id'>>;
  }
): void {
  const result = classifyFaceShape(
    measurement,
    options?.pose ?? CENTERED_POSE,
    options?.lighting ?? OPTIMAL_LIGHTING,
    options?.unreliableMeasurements
      ? { unreliableMeasurements: options.unreliableMeasurements }
      : undefined
  );
  const topTwo = result.shapeScores.slice(0, 2).map((s) => s.shapeId);
  metrics.n += 1;
  metrics.perShape[truth].n += 1;
  if (result.primaryShape === truth) {
    metrics.top1 += 1;
    metrics.perShape[truth].top1 += 1;
    if (result.confidenceLevel === 'high') metrics.highCorrect += 1;
  }
  if (topTwo.includes(truth)) metrics.top2 += 1;
  if (result.primaryShape === null) metrics.insufficient += 1;
  else {
    metrics[result.confidenceLevel] += 1;
    if (
      (truth === 'square' && result.primaryShape === 'oval') ||
      (truth === 'oval' && result.primaryShape === 'square')
    ) {
      metrics.squareOvalConfusions += 1;
    }
  }
}

function printMetrics(label: string, m: Metrics): void {
  const pct = (v: number) => (m.n > 0 ? `${((v / m.n) * 100).toFixed(1)}%` : 'n/a');
  console.log(`\n${label}`);
  console.log(`  n=${m.n}  top1=${pct(m.top1)}  top2=${pct(m.top2)}  insuff=${m.insufficient}`);
  console.log(
    `  confidence: high=${m.high} moderate=${m.moderate} borderline=${m.borderline} insufficient=${m.insufficient}`
  );
  console.log(
    `  high-confidence precision=${m.high > 0 ? ((m.highCorrect / m.high) * 100).toFixed(1) : 'n/a'}%`
  );
  console.log(`  square↔oval confusions=${m.squareOvalConfusions}`);
  console.log(
    `  per-shape top1: ${SHAPES.map((shape) => {
      const p = m.perShape[shape];
      return `${shape}=${p.n > 0 ? ((p.top1 / p.n) * 100).toFixed(1) : 'n/a'}%`;
    }).join('  ')}`
  );
}

function main(): void {
  console.log('Mirelle Phase 3 classification validation');
  console.log('NOTE: synthetic anthropometric benchmark only; no real labeled dataset is bundled.');

  section('Phase 3 feature calibration invariants');
  {
    const square = measurementFromValues(PHASE3_PROTOTYPES.square);
    const withoutJaw = classifyFaceShape(square, CENTERED_POSE, OPTIMAL_LIGHTING, {
      unreliableMeasurements: [{ id: 'jaw_width' }],
    });
    const result = classifyFaceShape(square, CENTERED_POSE, OPTIMAL_LIGHTING);
    const reasonsText = [
      result.summary,
      ...result.classificationReasons,
      ...result.limitations,
    ].join(' | ');
    check(
      'shared-width limitation documents forehead-to-jaw as derived/reference-only',
      result.limitations.some(
        (line) =>
          line.includes('Shared width inputs') &&
          line.includes('excluded from weighted shape distance')
      )
    );
    check(
      'forehead-to-jaw is not in the active distance (changing it alone changes no score)',
      (() => {
        const altered = {
          ...square,
          foreheadToJawRatio: square.foreheadToJawRatio + 0.35,
        };
        const a = classifyFaceShape(square, CENTERED_POSE, OPTIMAL_LIGHTING);
        const b = classifyFaceShape(altered, CENTERED_POSE, OPTIMAL_LIGHTING);
        return (
          a.primaryShape === b.primaryShape &&
          a.shapeScores.every(
            (entry, idx) =>
              entry.distance === b.shapeScores[idx].distance &&
              entry.score === b.shapeScores[idx].score
          )
        );
      })()
    );
    check(
      'calibration copy does not claim clinically validated population norms',
      reasonsText.includes('not clinically validated population norms')
    );
    check(
      'jaw-width exclusion leaves enough evidence (two independent width features) for a shape',
      withoutJaw.primaryShape !== null &&
        withoutJaw.shapeScores.length === 6 &&
        withoutJaw.classificationReasons.some((r) =>
          r.includes('Reliability filter: quality flags excluded')
        ),
      `${withoutJaw.primaryShape} / ${withoutJaw.confidenceLevel}`
    );
  }

  section('All six prototypes and Square ↔ Oval boundary');
  {
    for (const shape of SHAPES) {
      const result = classifyFaceShape(
        measurementFromValues(PHASE3_PROTOTYPES[shape]),
        CENTERED_POSE,
        OPTIMAL_LIGHTING
      );
      check(
        `prototype ${shape} self-classifies with a finite score`,
        result.primaryShape === shape &&
          result.confidenceLevel === 'high' &&
          result.shapeScores.every((s) => Number.isFinite(s.score) && Number.isFinite(s.distance)),
        `${result.primaryShape} / ${result.confidenceLevel} / ${result.confidenceScore}`
      );
    }

    const midpoint = interpolate(
      PHASE3_PROTOTYPES.oval,
      PHASE3_PROTOTYPES.square,
      0.5
    );
    const midResult = classifyFaceShape(
      measurementFromValues(midpoint),
      CENTERED_POSE,
      OPTIMAL_LIGHTING
    );
    const midTop2 = midResult.shapeScores.slice(0, 2).map((s) => s.shapeId);
    check(
      'square/oval midpoint stays borderline with both silhouettes in top two',
      midResult.confidenceLevel === 'borderline' &&
        midResult.primaryShape !== null &&
        midTop2.includes('oval') &&
        midTop2.includes('square') &&
        midResult.secondaryShape !== null,
      `${midResult.primaryShape} + ${midResult.secondaryShape} (${midResult.confidenceLevel})`
    );

    let nearBoundaryHigh = 0;
    let nearBoundaryTotal = 0;
    let bothInTop2 = 0;
    for (let i = 0; i <= 10; i += 1) {
      const t = 0.45 + (0.1 * i) / 10;
      const r = classifyFaceShape(
        measurementFromValues(interpolate(PHASE3_PROTOTYPES.oval, PHASE3_PROTOTYPES.square, t)),
        CENTERED_POSE,
        OPTIMAL_LIGHTING
      );
      nearBoundaryTotal += 1;
      if (r.confidenceLevel === 'high') nearBoundaryHigh += 1;
      const ids = r.shapeScores.slice(0, 2).map((s) => s.shapeId);
      if (ids.includes('oval') && ids.includes('square')) bothInTop2 += 1;
    }
    check(
      'square/oval central boundary band carries both candidates and never claims high certainty',
      nearBoundaryHigh === 0 && bothInTop2 === nearBoundaryTotal,
      `bothTop2 ${bothInTop2}/${nearBoundaryTotal}, high ${nearBoundaryHigh}`
    );

    const ovalSide = classifyFaceShape(
      measurementFromValues(interpolate(PHASE3_PROTOTYPES.oval, PHASE3_PROTOTYPES.square, 0.1)),
      CENTERED_POSE,
      OPTIMAL_LIGHTING
    );
    const squareSide = classifyFaceShape(
      measurementFromValues(interpolate(PHASE3_PROTOTYPES.oval, PHASE3_PROTOTYPES.square, 0.9)),
      CENTERED_POSE,
      OPTIMAL_LIGHTING
    );
    check(
      'clear oval-side and square-side samples resolve to their respective shapes',
      ovalSide.primaryShape === 'oval' && squareSide.primaryShape === 'square',
      `${ovalSide.primaryShape} / ${squareSide.primaryShape}`
    );

    // Before the raw-distance sort fix, rounding made these tie at 0.56 and kept oval first.
    const tie = classifyFaceShape(
      measurementFromValues({
        lengthToWidth: 1.21,
        foreheadToCheek: 0.83,
        jawToCheek: 0.81,
        chinTaper: 0.66,
        contourAngle: 140.4,
      }),
      CENTERED_POSE,
      OPTIMAL_LIGHTING
    );
    check(
      'rounded display ties keep raw-distance ordering (square ahead of oval)',
      tie.primaryShape === 'square' &&
        tie.secondaryShape === 'oval' &&
        tie.shapeScores[0].score === 90 &&
        tie.shapeScores[1].score === 90 &&
        tie.shapeScores[0].distance === tie.shapeScores[1].distance,
      `${tie.shapeScores[0].shapeId}:${tie.shapeScores[0].score}/${tie.shapeScores[0].distance} vs ${tie.shapeScores[1].shapeId}:${tie.shapeScores[1].score}/${tie.shapeScores[1].distance}`
    );
  }

  section('Secondary, borderline, pose and quality outcomes');
  {
    const blend = classifyFaceShape(
      measurementFromValues(interpolate(PHASE3_PROTOTYPES.oval, PHASE3_PROTOTYPES.round, 0.5)),
      CENTERED_POSE,
      OPTIMAL_LIGHTING
    );
    check(
      'close runner-up is exposed as secondary shape with borderline confidence',
      blend.secondaryShape !== null &&
        blend.confidenceLevel !== 'high' &&
        blend.shapeScores.slice(0, 2).some((s) => s.shapeId === blend.secondaryShape),
      `${blend.primaryShape} + ${blend.secondaryShape} (${blend.confidenceLevel})`
    );

    const clearHeart = measurementFromValues(PHASE3_PROTOTYPES.heart);
    const clearHeartResult = classifyFaceShape(clearHeart, CENTERED_POSE, OPTIMAL_LIGHTING);
    const dim = classifyFaceShape(clearHeart, CENTERED_POSE, DIM_LIGHTING);
    const turned = classifyFaceShape(
      clearHeart,
      { ...CENTERED_POSE, status: 'strong_turn', rollDeg: 20 },
      OPTIMAL_LIGHTING
    );
    const tilted = classifyFaceShape(
      clearHeart,
      { ...CENTERED_POSE, status: 'mild_tilt', rollDeg: 8 },
      OPTIMAL_LIGHTING
    );
    const tiltedCapped = classifyFaceShape(
      clearHeart,
      { ...CENTERED_POSE, status: 'mild_tilt', rollDeg: 8 },
      OPTIMAL_LIGHTING,
      { extraPenalty: 5, confidenceCap: 'moderate' }
    );
    check(
      'dim lighting, strong turn and capped mild tilt prevent high confidence',
      dim.confidenceLevel !== 'high' &&
        turned.confidenceLevel !== 'high' &&
        tiltedCapped.confidenceLevel !== 'high',
      `${dim.confidenceLevel}/${turned.confidenceLevel}/${tiltedCapped.confidenceLevel}`
    );
    check(
      'mild tilt and strong turn still reduce the confidence score',
      tilted.confidenceScore < clearHeartResult.confidenceScore &&
        turned.confidenceScore < tilted.confidenceScore,
      `${clearHeartResult.confidenceScore} > ${tilted.confidenceScore} > ${turned.confidenceScore}`
    );
  }

  section('Insufficient reliable evidence (no forced Oval)');
  {
    const allIds: UnreliableMeasurementNote['id'][] = [
      'height_width',
      'forehead_width',
      'cheekbone_width',
      'jaw_width',
      'chin_taper',
      'lower_face_contour_angle',
    ];
    const none = classifyFaceShape(
      measurementFromValues(PHASE3_PROTOTYPES.oval),
      CENTERED_POSE,
      OPTIMAL_LIGHTING,
      { unreliableMeasurements: allIds.map((id) => ({ id })) }
    );
    check(
      'zero reliable features returns no primary/secondary shape and flat 12 scores',
      none.primaryShape === null &&
        none.secondaryShape === null &&
        none.confidenceLevel === 'borderline' &&
        none.confidenceScore === 24 &&
        none.shapeScores.every((s) => s.score === 12 && s.distance === 99),
      `${none.primaryShape} / ${none.confidenceLevel} / ${none.confidenceScore}`
    );

    const oneFeature = classifyFaceShape(
      measurementFromValues(PHASE3_PROTOTYPES.diamond),
      CENTERED_POSE,
      OPTIMAL_LIGHTING,
      { unreliableMeasurements: [{ id: 'cheekbone_width' }] }
    );
    check(
      'one reliable feature is treated as insufficient rather than forcing a shape',
      oneFeature.primaryShape === null &&
        oneFeature.secondaryShape === null &&
        oneFeature.confidenceScore === 24 &&
        oneFeature.classificationReasons.some((r) => r.includes('Only chin taper ratio')),
      `${oneFeature.primaryShape} / ${oneFeature.confidenceScore}`
    );

    const missingGeometry = classifyFaceShape(
      {
        ...BASE_MEASUREMENTS,
        faceHeightToWidthRatio: NaN,
        foreheadToCheekboneRatio: NaN,
        jawToCheekboneRatio: NaN,
        foreheadToJawRatio: NaN,
        chinTaperRatio: NaN,
        lowerFaceContourAngleDeg: null,
      },
      CENTERED_POSE,
      OPTIMAL_LIGHTING
    );
    check(
      'unavailable geometry returns insufficient result without NaN/Infinity copy',
      missingGeometry.primaryShape === null &&
        missingGeometry.confidenceScore === 24 &&
        ![
          missingGeometry.summary,
          ...missingGeometry.classificationReasons,
          ...missingGeometry.shapeScores.flatMap((s) => s.reasons),
        ].some((text) => text.includes('NaN') || text.includes('Infinity'))
    );

    const faceBox = {
      minX: 120,
      minY: 100,
      maxX: 600,
      maxY: 760,
      width: 480,
      height: 660,
    };
    const analysis: FaceAnalysisResult = {
      analyzedAt: 0,
      engine: 'synthetic-phase3-check',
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
      landmarks: [],
      measurements: BASE_MEASUREMENTS,
      ...none,
      lighting: OPTIMAL_LIGHTING,
      pose: CENTERED_POSE,
      warnings: [],
    };
    const plan = generatePersonalizedStylingPlan(analysis, DEFAULT_STYLING_PREFERENCES);
    check(
      'null primary shape falls back to reference styling plan without shape-specific claims',
      plan.mode === 'reference' &&
        plan.confidenceLabel.includes('Limited measurements') &&
        plan.futureLlmContext.primaryShape === null &&
        plan.avoidHairstyles.length === 0 &&
        plan.avoidEyewear.length === 0 &&
        plan.avoidBeards.length === 0,
      `${plan.mode} / ${plan.confidenceLabel}`
    );
  }

  section('Synthetic benchmark: clear archetypes');
  const clear = emptyMetrics();
  for (let i = 0; i < 100; i += 1) {
    for (const shape of SHAPES) {
      const jRng = mulberry32(0xa11ce + i * 31 + SHAPES.indexOf(shape));
      const base = PHASE3_PROTOTYPES[shape];
      const jittered: FeatureValues = {
        lengthToWidth: base.lengthToWidth + (jRng() - 0.5) * 0.02,
        foreheadToCheek: base.foreheadToCheek + (jRng() - 0.5) * 0.02,
        jawToCheek: base.jawToCheek + (jRng() - 0.5) * 0.02,
        chinTaper: base.chinTaper + (jRng() - 0.5) * 0.02,
        contourAngle: base.contourAngle + (jRng() - 0.5) * 2,
      };
      const result = classifyFaceShape(
        measurementFromValues(jittered),
        CENTERED_POSE,
        OPTIMAL_LIGHTING
      );
      const topTwo = result.shapeScores.slice(0, 2).map((s) => s.shapeId);
      clear.n += 1;
      clear.perShape[shape].n += 1;
      if (result.primaryShape === shape) {
        clear.top1 += 1;
        clear.perShape[shape].top1 += 1;
        if (result.confidenceLevel === 'high') clear.highCorrect += 1;
      }
      if (topTwo.includes(shape)) clear.top2 += 1;
      if (result.primaryShape === null) clear.insufficient += 1;
      else clear[result.confidenceLevel] += 1;
    }
  }
  printMetrics('Clear archetypes (prototype midpoints, ±small jitter)', clear);
  check(
    'clear archetypes classify at 100% top1/top2 with no insufficient results',
    clear.n === 600 &&
      clear.top1 === clear.n &&
      clear.top2 === clear.n &&
      clear.insufficient === 0
  );

  section('Synthetic benchmark: within-shape anthropometric ranges');
  const rng = mulberry32(0x5eed1234);
  const normal = emptyMetrics();
  for (let i = 0; i < 300; i += 1) {
    for (const shape of SHAPES) {
      runSample(normal, shape, makeMeasurement(shape, rng));
    }
  }
  printMetrics('Within-shape range samples', normal);
  check(
    'within-shape top1 >= 95% and top2 >= 99%',
    normal.top1 / normal.n >= 0.95 && normal.top2 / normal.n >= 0.99,
    `top1 ${((normal.top1 / normal.n) * 100).toFixed(1)}%, top2 ${((normal.top2 / normal.n) * 100).toFixed(1)}%`
  );
  check(
    'every shape reaches at least 90% top1 in its own range',
    SHAPES.every((shape) => normal.perShape[shape].top1 / normal.perShape[shape].n >= 0.9),
    SHAPES.map(
      (shape) =>
        `${shape} ${((normal.perShape[shape].top1 / normal.perShape[shape].n) * 100).toFixed(1)}%`
    ).join(' ')
  );
  check(
    'no high-confidence misclassifications within ranges',
    normal.highCorrect === normal.high,
    `${normal.highCorrect}/${normal.high}`
  );
  check(
    'square↔oval confusion stays zero across within-shape ranges',
    normal.squareOvalConfusions === 0
  );

  section('Synthetic benchmark: noisy measurements');
  {
    const noisy = emptyMetrics();
    const noiseRng = mulberry32(0x70b1e5);
    for (let i = 0; i < 120; i += 1) {
      for (const shape of SHAPES) {
        const measurement = makeMeasurement(shape, noiseRng);
        const jittered: FacialMeasurements = {
          ...measurement,
          faceHeightToWidthRatio: Number(
            (measurement.faceHeightToWidthRatio + (noiseRng() - 0.5) * 0.04).toFixed(2)
          ),
          foreheadToCheekboneRatio: Number(
            (measurement.foreheadToCheekboneRatio + (noiseRng() - 0.5) * 0.03).toFixed(2)
          ),
          jawToCheekboneRatio: Number(
            (measurement.jawToCheekboneRatio + (noiseRng() - 0.5) * 0.03).toFixed(2)
          ),
          chinTaperRatio: Number(
            (measurement.chinTaperRatio + (noiseRng() - 0.5) * 0.025).toFixed(2)
          ),
          lowerFaceContourAngleDeg:
            measurement.lowerFaceContourAngleDeg === null
              ? null
              : Number(
                  (
                    measurement.lowerFaceContourAngleDeg +
                    (noiseRng() - 0.5) * 4
                  ).toFixed(1)
                ),

        };
        jittered.foreheadToJawRatio = Number(
          (jittered.foreheadToCheekboneRatio / jittered.jawToCheekboneRatio).toFixed(2)
        );
        runSample(noisy, shape, jittered);
      }
    }
    printMetrics('Within-shape ranges + realistic measurement jitter', noisy);
    check(
      'noisy synthetic measurements keep top1 >= 85% and top2 >= 95%',
      noisy.top1 / noisy.n >= 0.85 && noisy.top2 / noisy.n >= 0.95,
      `top1 ${((noisy.top1 / noisy.n) * 100).toFixed(1)}%, top2 ${((noisy.top2 / noisy.n) * 100).toFixed(1)}%`
    );
    check(
      'noisy synthetic measurements never produce high-confidence errors',
      noisy.highCorrect === noisy.high && noisy.insufficient === 0,
      `high ${noisy.highCorrect}/${noisy.high}`
    );
  }

  section('Synthetic benchmark: reliability-filtered (jaw_width flagged)');
  const reduced = emptyMetrics();
  const reducedRng = mulberry32(0x5eed1234);
  for (let i = 0; i < 150; i += 1) {
    for (const shape of SHAPES) {
      runSample(reduced, shape, makeMeasurement(shape, reducedRng), {
        unreliableMeasurements: [{ id: 'jaw_width' }],
      });
    }
  }
  printMetrics('Within-shape ranges with jaw_width flagged', reduced);
  check(
    'jaw-width filtering keeps every result shaped and never high confidence',
    reduced.insufficient === 0 && reduced.high === 0
  );
  check(
    'jaw-width filtering recovers moderate confidence for clear separations while staying cautious',
    reduced.moderate > 0 && reduced.borderline > 0,
    `moderate=${reduced.moderate}, borderline=${reduced.borderline}`
  );
  check(
    'jaw-width filtering preserves >= 80% top1 and >= 95% top2',
    reduced.top1 / reduced.n >= 0.8 && reduced.top2 / reduced.n >= 0.95,
    `top1 ${((reduced.top1 / reduced.n) * 100).toFixed(1)}%, top2 ${((reduced.top2 / reduced.n) * 100).toFixed(1)}%`
  );

  section('Diagnostic: interpolation blends (no single ground truth)');
  {
    const blends = emptyMetrics();
    let highBlends = 0;
    let blendCount = 0;
    for (let i = 0; i < SHAPES.length; i += 1) {
      for (let j = i + 1; j < SHAPES.length; j += 1) {
        for (let k = 0; k < 20; k += 1) {
          const r = classifyFaceShape(
            measurementFromValues(
              interpolate(PHASE3_PROTOTYPES[SHAPES[i]], PHASE3_PROTOTYPES[SHAPES[j]], 0.5)
            ),
            CENTERED_POSE,
            OPTIMAL_LIGHTING
          );
          blendCount += 1;
          if (r.confidenceLevel === 'high') highBlends += 1;
          blends.n += 1;
          if (r.primaryShape === null) blends.insufficient += 1;
          else blends[r.confidenceLevel] += 1;
        }
      }
    }
    console.log(`\nPair midpoint diagnostics (n=${blendCount}; labels are not ground truth)`);
    console.log(
      `  confidence: high=${blends.high} moderate=${blends.moderate} borderline=${blends.borderline} insufficient=${blends.insufficient}`
    );
    check(
      'exact pair midpoints are not forced into insufficient results',
      blends.insufficient === 0,
      `insufficient=${blends.insufficient}`
    );
  }

  console.log(`\n${'='.repeat(72)}\nSummary\n${'='.repeat(72)}`);
  if (failures.length === 0) {
    console.log('  ALL PHASE 3 CHECKS PASSED');
  } else {
    console.log(`  ${failures.length} CHECK(S) FAILED:`);
    for (const failure of failures) console.log(`   - ${failure}`);
    process.exitCode = 1;
  }
}

main();
