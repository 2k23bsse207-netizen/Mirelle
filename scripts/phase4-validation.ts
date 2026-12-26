/**
 * Phase 4 regression checks: confidence/score consistency, compatibility copy
 * semantics, unavailable quality sampling, upload/camera preprocessing parity,
 * repeatability, recommendations, and virtual try-on framing hints.
 *
 * Pure functions + deterministic synthetic landmarks and fake canvas contexts.
 * This is NOT a real-photo accuracy benchmark.
 *
 * Run: npm run test:phase4
 */
import { findTryOnPreset, TRYON_PRESETS_BY_CATEGORY, FRINGE_OPTIONS, PARTING_OPTIONS, HAIR_TEXTURE_OPTIONS, BEARD_DENSITY_OPTIONS, NECKLINE_OPTIONS, FRAME_WIDTH_OPTIONS, FRAME_FINISH_OPTIONS } from '@/data/tryOnPresets';
import {
  assessLightingFromImage,
  assessPose,
  calculateFacialMeasurements,
  classifyFaceShape,
  computeFaceBoundingBox,
  CONFIDENCE_SCORE_BANDS,
  FACE_CONTOUR_LOOPS,
  LANDMARK_INDICES,
  medianFacialMeasurements,
} from '@/lib/faceGeometry';
import {
  assessSharpnessFromImage,
  checkCropVisibility,
  checkLandmarkCompleteness,
  evaluatePortraitQuality,
} from '@/lib/faceQuality';
import { drawFrameToCanvas, type FrameDrawContext } from '@/lib/imagePreprocessing';
import {
  areCaptureFramesCompatible,
  createInitialGuidance,
  evaluateLiveGuidance,
} from '@/lib/liveGuidance';
import { generatePersonalizedStylingPlan } from '@/lib/recommendationEngine';
import { buildTryOnPrompt } from '@/lib/tryon/promptBuilder';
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
  type TryOnCategory,
  type TryOnModifiers,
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

const W = 720;
const H = 900;

const OPTIMAL_LIGHTING: LightingAssessment = {
  meanLuma: 128,
  leftRightDiff: 2,
  status: 'optimal',
  note: 'synthetic',
};
const UNAVAILABLE_LIGHTING: LightingAssessment = {
  meanLuma: 0,
  leftRightDiff: 0,
  status: 'unavailable',
  note: 'Lighting could not be sampled reliably on this image, so even lighting is not assumed.',
};
const CENTERED_POSE: PoseAssessment = {
  rollDeg: 0,
  yawAsymmetry: 0,
  status: 'centered',
  note: 'synthetic',
};
const SHARP: SharpnessAssessment = { score: 120, status: 'sharp', note: 'synthetic' };
const UNAVAILABLE_SHARPNESS: SharpnessAssessment = {
  score: 0,
  status: 'unavailable',
  note: 'Focus could not be sampled from this image, so sharpness is unknown.',
};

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

function buildFaceLandmarks(
  spec: FaceSpec,
  faceWidthPx: number,
  frameW = W,
  frameH = H
): NormalizedLandmarkPoint[] {
  const cx = frameW / 2;
  const cy = frameH / 2;
  const scale = faceWidthPx;
  const F = spec.lengthToWidth;
  const pts: NormalizedLandmarkPoint[] = new Array(478);

  const putPx = (idx: number, x: number, y: number, z = 0) => {
    pts[idx] = { x: x / frameW, y: y / frameH, z: z / frameW };
  };
  const putFace = (idx: number, x: number, yFrac: number, z = 0) => {
    putPx(idx, cx + x * scale, cy + (yFrac * F - F / 2) * scale, z * scale);
  };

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

const baseLandmarks = buildFaceLandmarks(BASE_FACE, 240);
const baseMeasurements = calculateFacialMeasurements(baseLandmarks, W, H);
const basePose = assessPose(baseLandmarks, W, H);

interface FeatureValues {
  lengthToWidth: number;
  foreheadToCheek: number;
  jawToCheek: number;
  chinTaper: number;
  contourAngle: number;
}

const SHAPES: FaceShapeId[] = ['oval', 'round', 'square', 'heart', 'diamond', 'oblong'];
const PROTOTYPES: Record<FaceShapeId, FeatureValues> = {
  oval: { lengthToWidth: 1.28, foreheadToCheek: 0.79, jawToCheek: 0.76, chinTaper: 0.61, contourAngle: 147 },
  round: { lengthToWidth: 1.13, foreheadToCheek: 0.78, jawToCheek: 0.81, chinTaper: 0.66, contourAngle: 152 },
  square: { lengthToWidth: 1.15, foreheadToCheek: 0.87, jawToCheek: 0.87, chinTaper: 0.71, contourAngle: 135 },
  heart: { lengthToWidth: 1.26, foreheadToCheek: 0.87, jawToCheek: 0.7, chinTaper: 0.56, contourAngle: 147 },
  diamond: { lengthToWidth: 1.28, foreheadToCheek: 0.72, jawToCheek: 0.7, chinTaper: 0.57, contourAngle: 144 },
  oblong: { lengthToWidth: 1.46, foreheadToCheek: 0.82, jawToCheek: 0.79, chinTaper: 0.65, contourAngle: 143 },
};

function measurementFromValues(values: FeatureValues): FacialMeasurements {
  return {
    ...baseMeasurements,
    faceHeightToWidthRatio: Number(values.lengthToWidth.toFixed(2)),
    foreheadToCheekboneRatio: Number(values.foreheadToCheek.toFixed(2)),
    jawToCheekboneRatio: Number(values.jawToCheek.toFixed(2)),
    foreheadToJawRatio: Number((values.foreheadToCheek / values.jawToCheek).toFixed(2)),
    chinTaperRatio: Number(values.chinTaper.toFixed(2)),
    lowerFaceContourAngleDeg: Number(values.contourAngle.toFixed(1)),
  };
}

function inBand(level: 'high' | 'moderate' | 'borderline', score: number): boolean {
  const band = CONFIDENCE_SCORE_BANDS[level];
  return score >= band.min && score <= band.max;
}

function makeGate(
  landmarks: NormalizedLandmarkPoint[],
  lighting: LightingAssessment = OPTIMAL_LIGHTING,
  sharpness: SharpnessAssessment = SHARP,
  frameW = W,
  frameH = H
) {
  const completeness = checkLandmarkCompleteness(landmarks);
  const crop = checkCropVisibility(landmarks);
  const faceBox = computeFaceBoundingBox(landmarks, frameW, frameH);
  const faceResolution: FaceResolutionMetrics = {
    originalImageWidth: frameW,
    originalImageHeight: frameH,
    inferenceWidth: frameW,
    inferenceHeight: frameH,
    originalFaceBox: faceBox,
    effectiveFaceBox: faceBox,
  };
  return evaluatePortraitQuality({
    completeness,
    crop,
    faceBox,
    faceResolution,
    pose: assessPose(landmarks, frameW, frameH),
    lighting,
    sharpness,
    landmarks,
  });
}

function makeAnalysis(params: {
  measurements: FacialMeasurements;
  classification: ReturnType<typeof classifyFaceShape>;
  lighting?: LightingAssessment;
  sharpness?: SharpnessAssessment;
  pose?: PoseAssessment;
  warnings?: string[];
  landmarks?: NormalizedLandmarkPoint[];
}): FaceAnalysisResult {
  const landmarks = params.landmarks ?? baseLandmarks;
  const faceBox = computeFaceBoundingBox(landmarks, W, H);
  return {
    analyzedAt: 0,
    engine: 'synthetic-phase4-check',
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
    landmarks,
    measurements: params.measurements,
    primaryShape: params.classification.primaryShape,
    secondaryShape: params.classification.secondaryShape,
    confidenceLevel: params.classification.confidenceLevel,
    confidenceScore: params.classification.confidenceScore,
    summary: params.classification.summary,
    classificationReasons: params.classification.classificationReasons,
    limitations: params.classification.limitations,
    shapeScores: params.classification.shapeScores,
    lighting: params.lighting ?? OPTIMAL_LIGHTING,
    pose: params.pose ?? CENTERED_POSE,
    sharpness: params.sharpness ?? SHARP,
    warnings: params.warnings ?? [],
  };
}

function makeFakeCanvas(ctx: unknown): HTMLCanvasElement {
  return {
    width: 0,
    height: 0,
    getContext: () => ctx as CanvasRenderingContext2D | null,
  } as unknown as HTMLCanvasElement;
}

function makeSampleContext(options: {
  pixel?: (x: number, y: number) => [number, number, number];
  throwDraw?: boolean;
  throwRead?: boolean;
}): CanvasRenderingContext2D {
  return {
    drawImage() {
      if (options.throwDraw) throw new Error('draw failed');
    },
    getImageData(_sx: number, _sy: number, w: number, h: number) {
      if (options.throwRead) throw new Error('read failed');
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const i = (y * w + x) * 4;
          const [r, g, b] = options.pixel ? options.pixel(x, y) : [128, 128, 128];
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = 255;
        }
      }
      return { data, width: w, height: h } as ImageData;
    },
  } as unknown as CanvasRenderingContext2D;
}

const SAMPLE_BOX = {
  minX: 40,
  minY: 40,
  maxX: 104,
  maxY: 104,
  width: 64,
  height: 64,
};

const MIRROR_PAIRS: Array<[number, number]> = [
  [LANDMARK_INDICES.foreheadLeft, LANDMARK_INDICES.foreheadRight],
  [LANDMARK_INDICES.templeLeft, LANDMARK_INDICES.templeRight],
  [LANDMARK_INDICES.cheekLeft, LANDMARK_INDICES.cheekRight],
  [LANDMARK_INDICES.cheekAltLeft, LANDMARK_INDICES.cheekAltRight],
  [LANDMARK_INDICES.jawLeft, LANDMARK_INDICES.jawRight],
  [LANDMARK_INDICES.chinLeft, LANDMARK_INDICES.chinRight],
  [LANDMARK_INDICES.eyeLeftInner, LANDMARK_INDICES.eyeRightInner],
  [LANDMARK_INDICES.eyeLeftOuter, LANDMARK_INDICES.eyeRightOuter],
];

/** Mirrors geometry and swaps left/right anchor indices, as a mirrored frame does. */
function mirrorLandmarks(lm: NormalizedLandmarkPoint[]): NormalizedLandmarkPoint[] {
  const mirrored = lm.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z }));
  for (const [a, b] of MIRROR_PAIRS) {
    const nextA = { ...mirrored[b] };
    const nextB = { ...mirrored[a] };
    mirrored[a] = nextA;
    mirrored[b] = nextB;
  }
  return mirrored;
}

function main(): void {
  console.log('Mirelle Phase 4 validation');
  console.log('NOTE: deterministic synthetic checks; no real labeled photos are used here.');

  section('Confidence score/level alignment and relative-compatibility semantics');
  {
    for (const shape of SHAPES) {
      const result = classifyFaceShape(
        measurementFromValues(PROTOTYPES[shape]),
        CENTERED_POSE,
        OPTIMAL_LIGHTING
      );
      const scores = result.shapeScores.map((s) => s.score);
      check(
        `${shape} prototype: aligned high band, six finite scores, not probability-summed`,
        result.primaryShape === shape &&
          result.confidenceLevel === 'high' &&
          inBand(result.confidenceLevel, result.confidenceScore) &&
          result.shapeScores.length === 6 &&
          new Set(result.shapeScores.map((s) => s.shapeId)).size === 6 &&
          scores.every((s) => Number.isFinite(s) && s >= 12 && s <= 99) &&
          scores.reduce((a, b) => a + b, 0) !== 100,
        `${result.confidenceLevel} ${result.confidenceScore}/100 · sum ${scores.reduce((a, b) => a + b, 0)}`
      );
    }

    const head = measurementFromValues(PROTOTYPES.heart);
    const cappedModerate = classifyFaceShape(head, CENTERED_POSE, OPTIMAL_LIGHTING, {
      confidenceCap: 'moderate',
      extraPenalty: 8,
    });
    const cappedBorderline = classifyFaceShape(head, CENTERED_POSE, OPTIMAL_LIGHTING, {
      confidenceCap: 'borderline',
      extraPenalty: 20,
    });
    const unavailableLighting = classifyFaceShape(
      head,
      CENTERED_POSE,
      UNAVAILABLE_LIGHTING
    );
    const dimLighting = classifyFaceShape(
      head,
      CENTERED_POSE,
      { ...OPTIMAL_LIGHTING, status: 'dim', meanLuma: 42 }
    );
    check(
      'caps force matching bands (moderate 50–75, borderline 24–49)',
      cappedModerate.confidenceLevel === 'moderate' &&
        inBand('moderate', cappedModerate.confidenceScore) &&
        cappedBorderline.confidenceLevel === 'borderline' &&
        inBand('borderline', cappedBorderline.confidenceScore),
      `moderate ${cappedModerate.confidenceScore}, borderline ${cappedBorderline.confidenceScore}`
    );
    check(
      'unavailable or dim lighting never stays high and stays in-band',
      unavailableLighting.confidenceLevel !== 'high' &&
        inBand(unavailableLighting.confidenceLevel, unavailableLighting.confidenceScore) &&
        dimLighting.confidenceLevel !== 'high' &&
        inBand(dimLighting.confidenceLevel, dimLighting.confidenceScore),
      `unavailable ${unavailableLighting.confidenceLevel} ${unavailableLighting.confidenceScore}, dim ${dimLighting.confidenceLevel} ${dimLighting.confidenceScore}`
    );

    const mid = classifyFaceShape(
      measurementFromValues({
        lengthToWidth: (PROTOTYPES.oval.lengthToWidth + PROTOTYPES.square.lengthToWidth) / 2,
        foreheadToCheek: (PROTOTYPES.oval.foreheadToCheek + PROTOTYPES.square.foreheadToCheek) / 2,
        jawToCheek: (PROTOTYPES.oval.jawToCheek + PROTOTYPES.square.jawToCheek) / 2,
        chinTaper: (PROTOTYPES.oval.chinTaper + PROTOTYPES.square.chinTaper) / 2,
        contourAngle: (PROTOTYPES.oval.contourAngle + PROTOTYPES.square.contourAngle) / 2,
      }),
      CENTERED_POSE,
      OPTIMAL_LIGHTING
    );
    check(
      'close silhouette blend is borderline in-band with a named secondary shape',
      mid.primaryShape !== null &&
        mid.secondaryShape !== null &&
        mid.confidenceLevel === 'borderline' &&
        inBand('borderline', mid.confidenceScore),
      `${mid.primaryShape} + ${mid.secondaryShape} · ${mid.confidenceScore}`
    );

    const allIds = [
      'height_width',
      'forehead_width',
      'cheekbone_width',
      'jaw_width',
      'chin_taper',
      'lower_face_contour_angle',
    ] as const;
    const insufficient = classifyFaceShape(head, CENTERED_POSE, OPTIMAL_LIGHTING, {
      unreliableMeasurements: allIds.map((id) => ({ id })),
    });
    check(
      'insufficient evidence preserves null shape, 24 borderline index, flat 12/99 scores',
      insufficient.primaryShape === null &&
        insufficient.secondaryShape === null &&
        insufficient.confidenceLevel === 'borderline' &&
        insufficient.confidenceScore === 24 &&
        inBand('borderline', insufficient.confidenceScore) &&
        insufficient.shapeScores.every((s) => s.score === 12 && s.distance === 99),
      `${insufficient.primaryShape} · ${insufficient.confidenceLevel} ${insufficient.confidenceScore}`
    );

    const copy = [
      classifyFaceShape(head, CENTERED_POSE, OPTIMAL_LIGHTING),
      mid,
      insufficient,
    ]
      .flatMap((result) => [result.summary, ...result.classificationReasons, ...result.limitations])
      .join(' | ');
    check(
      'classification copy uses relative compatibility language, not probability claims',
      copy.includes('relative compatibility') &&
        copy.includes('not probabilities') &&
        !/probability of|probable face shape|science-backed accuracy/i.test(copy)
    );
  }

  section('Clear / borderline / insufficient quality and resolution gates');
  {
    const goodGate = makeGate(baseLandmarks, OPTIMAL_LIGHTING, SHARP);
    const goodClass = classifyFaceShape(baseMeasurements, basePose, OPTIMAL_LIGHTING, {
      extraPenalty: goodGate.extraPenalty,
      confidenceCap: goodGate.confidenceCap,
      unreliableMeasurements: goodGate.reliability.unreliableMeasurements,
    });
    check(
      'clear portrait passes gate as good and yields an in-band shape call',
      goodGate.fatalError === null &&
        goodGate.reliability.overall === 'good' &&
        goodGate.confidenceCap === 'high' &&
        goodGate.extraPenalty === 0 &&
        goodClass.primaryShape !== null &&
        inBand(goodClass.confidenceLevel, goodClass.confidenceScore),
      `${goodClass.primaryShape} ${goodClass.confidenceLevel} ${goodClass.confidenceScore}`
    );

    const softLighting: LightingAssessment = {
      meanLuma: 130,
      leftRightDiff: 10,
      status: 'uneven',
      note: 'synthetic uneven lighting',
    };
    const softSharpness: SharpnessAssessment = {
      score: 45,
      status: 'soft',
      note: 'synthetic soft focus',
    };
    const borderlineGate = makeGate(baseLandmarks, softLighting, softSharpness);
    const borderlineClass = classifyFaceShape(baseMeasurements, basePose, softLighting, {
      extraPenalty: borderlineGate.extraPenalty,
      confidenceCap: borderlineGate.confidenceCap,
      unreliableMeasurements: borderlineGate.reliability.unreliableMeasurements,
    });
    check(
      'limited photo warns, caps moderate or lower, and stays in-band',
      borderlineGate.fatalError === null &&
        borderlineGate.warnings.length >= 2 &&
        borderlineGate.confidenceCap !== 'high' &&
        borderlineGate.reliability.overall === 'limited' &&
        borderlineClass.confidenceLevel !== 'high' &&
        inBand(borderlineClass.confidenceLevel, borderlineClass.confidenceScore),
      `cap ${borderlineGate.confidenceCap} · result ${borderlineClass.confidenceLevel} ${borderlineClass.confidenceScore}`
    );

    const tinyFace = buildFaceLandmarks(BASE_FACE, 24);
    const tinyGate = makeGate(tinyFace, OPTIMAL_LIGHTING, SHARP);
    check(
      'resolution failure (face too small) returns fatal small_face',
      tinyGate.fatalError?.code === 'small_face' &&
        tinyGate.reliability.overall === 'low',
      tinyGate.fatalError?.code
    );

    const missingChin = baseLandmarks.map((p) => ({ ...p }));
    missingChin[LANDMARK_INDICES.chin] = { x: NaN, y: NaN, z: NaN };
    const missingGate = makeGate(missingChin, OPTIMAL_LIGHTING, SHARP);
    check(
      'insufficient landmarks still rejected with incomplete_landmarks',
      missingGate.fatalError?.code === 'incomplete_landmarks'
    );
  }

  section('Lighting and sharpness sampling failures stay unknown/unavailable');
  {
    const source = {} as HTMLImageElement;
    const nullCtxCanvas = makeFakeCanvas(null);
    const noReadCanvas = makeFakeCanvas(
      makeSampleContext({ throwRead: true })
    );
    const noDrawCanvas = makeFakeCanvas(
      makeSampleContext({ throwDraw: true })
    );
    const solidCanvas = makeFakeCanvas(
      makeSampleContext({ pixel: () => [128, 128, 128] })
    );
    const checkerCanvas = makeFakeCanvas(
      makeSampleContext({ pixel: (x, y) => (((x + y) % 2 === 0) ? [0, 0, 0] : [255, 255, 255]) })
    );

    const lightingNoCtx = assessLightingFromImage(source, SAMPLE_BOX, nullCtxCanvas);
    const lightingReadFail = assessLightingFromImage(source, SAMPLE_BOX, noReadCanvas);
    const lightingDrawFail = assessLightingFromImage(source, SAMPLE_BOX, noDrawCanvas);
    const lightingTiny = assessLightingFromImage(
      source,
      { ...SAMPLE_BOX, width: 8, height: 8 },
      solidCanvas
    );
    const lightingOk = assessLightingFromImage(source, SAMPLE_BOX, solidCanvas);
    check(
      'failed lighting sampling returns unavailable with no fake optimal/even assumption',
      [lightingNoCtx, lightingReadFail, lightingDrawFail, lightingTiny].every(
        (a) => a.status === 'unavailable' && a.meanLuma === 0 && !/suitable|even frontal/i.test(a.note)
      ),
      `${lightingNoCtx.status}/${lightingReadFail.status}/${lightingDrawFail.status}/${lightingTiny.status}`
    );
    check(
      'working lighting sampler still reports optimal on even mid-gray',
      lightingOk.status === 'optimal' && lightingOk.meanLuma === 128,
      `${lightingOk.status} ${lightingOk.meanLuma}`
    );

    const sharpNoCtx = assessSharpnessFromImage(source, SAMPLE_BOX, makeFakeCanvas(null));
    const sharpReadFail = assessSharpnessFromImage(source, SAMPLE_BOX, noReadCanvas);
    const sharpDrawFail = assessSharpnessFromImage(source, SAMPLE_BOX, noDrawCanvas);
    const sharpFlat = assessSharpnessFromImage(source, SAMPLE_BOX, solidCanvas);
    const sharpChecker = assessSharpnessFromImage(source, SAMPLE_BOX, checkerCanvas);
    check(
      'failed sharpness sampling returns unavailable (score 0), never healthy/sharp',
      [sharpNoCtx, sharpReadFail, sharpDrawFail].every(
        (a) => a.status === 'unavailable' && a.score === 0 && !/crisp|sufficiently/i.test(a.note)
      ),
      `${sharpNoCtx.status}/${sharpReadFail.status}/${sharpDrawFail.status}`
    );
    check(
      'working sharpness sampler distinguishes blurry flat vs crisp checker',
      sharpFlat.status === 'blurry' && sharpFlat.score < 28 && sharpChecker.status === 'sharp' && sharpChecker.score >= 72,
      `flat ${sharpFlat.status} ${sharpFlat.score}, checker ${sharpChecker.status} ${sharpChecker.score}`
    );

    const lightingUnavailableGate = makeGate(
      baseLandmarks,
      UNAVAILABLE_LIGHTING,
      SHARP
    );
    const sharpnessUnavailableGate = makeGate(
      baseLandmarks,
      OPTIMAL_LIGHTING,
      UNAVAILABLE_SHARPNESS
    );
    const bothUnavailableGate = makeGate(
      baseLandmarks,
      UNAVAILABLE_LIGHTING,
      UNAVAILABLE_SHARPNESS
    );
    check(
      'unavailable lighting gate penalizes +4, caps moderate, marks reliability low',
      lightingUnavailableGate.fatalError === null &&
        lightingUnavailableGate.extraPenalty === 4 &&
        lightingUnavailableGate.confidenceCap === 'moderate' &&
        lightingUnavailableGate.reliability.overall === 'low' &&
        lightingUnavailableGate.warnings.some((w) => w.toLowerCase().includes('lighting could not'))
    );
    check(
      'unavailable sharpness gate penalizes +6, caps moderate, exposes unavailable status',
      sharpnessUnavailableGate.fatalError === null &&
        sharpnessUnavailableGate.extraPenalty === 6 &&
        sharpnessUnavailableGate.confidenceCap === 'moderate' &&
        sharpnessUnavailableGate.reliability.overall === 'low' &&
        sharpnessUnavailableGate.reliability.sharpnessStatus === 'unavailable' &&
        sharpnessUnavailableGate.warnings.some((w) => w.toLowerCase().includes('focus could not'))
    );
    check(
      'both failed checks combine conservatively with unverified-check summary',
      bothUnavailableGate.extraPenalty === 10 &&
        bothUnavailableGate.confidenceCap === 'moderate' &&
        bothUnavailableGate.reliability.overall === 'low' &&
        /unavailable checks limit reliability/i.test(bothUnavailableGate.reliability.summaryNote),
      `penalty ${bothUnavailableGate.extraPenalty}, note: ${bothUnavailableGate.reliability.summaryNote}`
    );

    const heart = measurementFromValues(PROTOTYPES.heart);
    const gateClass = classifyFaceShape(heart, CENTERED_POSE, UNAVAILABLE_LIGHTING, {
      extraPenalty: lightingUnavailableGate.extraPenalty,
      confidenceCap: lightingUnavailableGate.confidenceCap,
    });
    check(
      'unavailable lighting also caps classification and penalizes score within band',
      gateClass.confidenceLevel === 'moderate' &&
        inBand('moderate', gateClass.confidenceScore) &&
        gateClass.confidenceScore <= 75,
      `${gateClass.confidenceLevel} ${gateClass.confidenceScore}`
    );
  }

  section('Live guidance treats missing/failed lighting & sharpness as unknown');
  {
    const guidanceLandmarks = buildFaceLandmarks(BASE_FACE, 240, 640, 800);
    const baseGuidance = {
      facesCount: 1,
      landmarks: guidanceLandmarks,
      frameWidth: 640,
      frameHeight: 800,
    };
    const initial = createInitialGuidance();
    const multiple = evaluateLiveGuidance({
      ...baseGuidance,
      facesCount: 2,
    });
    const ready = evaluateLiveGuidance({
      ...baseGuidance,
      lighting: OPTIMAL_LIGHTING,
      sharpness: SHARP,
    });
    const missingChecks = evaluateLiveGuidance(baseGuidance);
    const lightingMissing = evaluateLiveGuidance({
      ...baseGuidance,
      sharpness: SHARP,
    });
    const sharpnessMissing = evaluateLiveGuidance({
      ...baseGuidance,
      lighting: OPTIMAL_LIGHTING,
    });
    const blurry = evaluateLiveGuidance({
      ...baseGuidance,
      lighting: OPTIMAL_LIGHTING,
      sharpness: { score: 4, status: 'blurry', note: 'synthetic blur' },
    });
    const incomplete = evaluateLiveGuidance({
      ...baseGuidance,
      landmarks: guidanceLandmarks.slice(0, 400),
    });

    const checkOk = (g: ReturnType<typeof evaluateLiveGuidance>, id: 'lighting' | 'sharpness') =>
      g.checks.find((c) => c.id === id)?.ok;

    check(
      'initial guidance does not pre-mark lighting or sharpness healthy',
      checkOk(initial, 'lighting') === false && checkOk(initial, 'sharpness') === false
    );
    check(
      'multiple faces and incomplete landmarks keep lighting/sharpness not-ok',
      checkOk(multiple, 'lighting') === false &&
        checkOk(multiple, 'sharpness') === false &&
        checkOk(incomplete, 'lighting') === false &&
        checkOk(incomplete, 'sharpness') === false
    );
    check(
      'clear face with optimal lighting + sharp focus is ready to auto-capture',
      ready.status === 'ready' &&
        ready.code === 'ready' &&
        ready.canAutoCapture === true &&
        checkOk(ready, 'lighting') === true &&
        checkOk(ready, 'sharpness') === true,
      `${ready.status} / ${ready.code}`
    );
    check(
      'omitted lighting/sharpness cannot be ready and returns unavailable guidance',
      missingChecks.status === 'adjusting' &&
        missingChecks.canAutoCapture === false &&
        missingChecks.isSuboptimal === true &&
        missingChecks.code === 'lighting_unavailable' &&
        checkOk(missingChecks, 'lighting') === false &&
        checkOk(missingChecks, 'sharpness') === false,
      `${missingChecks.code} / ${missingChecks.statusLabel}`
    );
    check(
      'lighting unavailable and sharpness unavailable produce distinct honest codes',
      lightingMissing.code === 'lighting_unavailable' &&
        checkOk(lightingMissing, 'lighting') === false &&
        sharpnessMissing.code === 'sharpness_unavailable' &&
        checkOk(sharpnessMissing, 'sharpness') === false &&
        !lightingMissing.canAutoCapture &&
        !sharpnessMissing.canAutoCapture,
      `${lightingMissing.code} / ${sharpnessMissing.code}`
    );
    check(
      'blurry live frame is flagged and blocked from auto-capture',
      blurry.code === 'blurry' &&
        blurry.status === 'adjusting' &&
        checkOk(blurry, 'sharpness') === false &&
        !blurry.canAutoCapture
    );
  }

  section('Repeatability, resize parity, mirroring, and format-agnostic preprocessing');
  {
    const runs = Array.from({ length: 5 }, () => {
      const measurements = calculateFacialMeasurements(baseLandmarks, W, H);
      const pose = assessPose(baseLandmarks, W, H);
      const classification = classifyFaceShape(measurements, pose, OPTIMAL_LIGHTING);
      return JSON.stringify({ measurements, pose, classification });
    });
    check(
      'five repeated identical analyses produce identical measurements and classification',
      runs.every((r) => r === runs[0])
    );

    const frames = Array.from({ length: 3 }, () =>
      calculateFacialMeasurements(baseLandmarks, W, H)
    );
    const medianIdentical = medianFacialMeasurements(frames);
    check(
      'median of three identical camera frames equals upload single-frame measurements',
      JSON.stringify(medianIdentical) === JSON.stringify(baseMeasurements)
    );

    const m720 = calculateFacialMeasurements(baseLandmarks, 720, 900);
    const m1080 = calculateFacialMeasurements(baseLandmarks, 1080, 1350);
    const m360 = calculateFacialMeasurements(baseLandmarks, 360, 450);
    const c720 = classifyFaceShape(m720, assessPose(baseLandmarks, 720, 900), OPTIMAL_LIGHTING);
    const c1080 = classifyFaceShape(m1080, assessPose(baseLandmarks, 1080, 1350), OPTIMAL_LIGHTING);
    const c360 = classifyFaceShape(m360, assessPose(baseLandmarks, 360, 450), OPTIMAL_LIGHTING);
    check(
      'aspect-preserving resizes (0.5x/1x/1.5x) preserve measurements and shape call',
      JSON.stringify(m720) === JSON.stringify(m1080) &&
        JSON.stringify(m720) === JSON.stringify(m360) &&
        c720.primaryShape === c1080.primaryShape &&
        c720.primaryShape === c360.primaryShape &&
        c720.confidenceScore === c1080.confidenceScore &&
        c720.confidenceScore === c360.confidenceScore,
      `${c720.primaryShape}/${c1080.primaryShape}/${c360.primaryShape}`
    );

    const mirrored = mirrorLandmarks(baseLandmarks);
    const mirrorMeasurements = calculateFacialMeasurements(mirrored, W, H);
    const mirrorPose = assessPose(mirrored, W, H);
    const mirrorClass = classifyFaceShape(mirrorMeasurements, mirrorPose, OPTIMAL_LIGHTING);
    const baseClass = classifyFaceShape(baseMeasurements, basePose, OPTIMAL_LIGHTING);
    check(
      'horizontally mirrored frame (with left/right anchor swap) preserves ratios and shape call',
      Math.abs(mirrorMeasurements.faceHeightToWidthRatio - baseMeasurements.faceHeightToWidthRatio) <= 0.01 &&
        Math.abs(mirrorMeasurements.foreheadToCheekboneRatio - baseMeasurements.foreheadToCheekboneRatio) <= 0.01 &&
        Math.abs(mirrorMeasurements.jawToCheekboneRatio - baseMeasurements.jawToCheekboneRatio) <= 0.01 &&
        mirrorPose.status === basePose.status &&
        mirrorClass.primaryShape === baseClass.primaryShape &&
        mirrorClass.confidenceLevel === baseClass.confidenceLevel &&
        mirrorClass.confidenceScore === baseClass.confidenceScore,
      `${baseClass.primaryShape}/${mirrorClass.primaryShape} · ${baseClass.confidenceScore}/${mirrorClass.confidenceScore}`
    );

    const guidanceLandmarks = buildFaceLandmarks(BASE_FACE, 240, 640, 800);
    const readyMirror = evaluateLiveGuidance({
      facesCount: 1,
      landmarks: guidanceLandmarks,
      frameWidth: 640,
      frameHeight: 800,
      lighting: OPTIMAL_LIGHTING,
      sharpness: SHARP,
      isMirrored: true,
    });
    const readyDirect = evaluateLiveGuidance({
      facesCount: 1,
      landmarks: guidanceLandmarks,
      frameWidth: 640,
      frameHeight: 800,
      lighting: OPTIMAL_LIGHTING,
      sharpness: SHARP,
      isMirrored: false,
    });
    check(
      'camera mirroring only changes guidance direction, not readiness/measurements',
      readyMirror.status === 'ready' &&
        readyDirect.status === 'ready' &&
        readyMirror.metrics?.heightRatio === readyDirect.metrics?.heightRatio &&
        readyMirror.metrics?.widthRatio === readyDirect.metrics?.widthRatio
    );

    const calls: string[] = [];
    const recordingCtx: FrameDrawContext = {
      save: () => calls.push('save'),
      restore: () => calls.push('restore'),
      translate: (x: number, y: number) => calls.push(`translate:${x},${y}`),
      scale: (x: number, y: number) => calls.push(`scale:${x},${y}`),
      drawImage: (src: unknown, ...args: number[]) =>
        calls.push(`drawImage:${(src as { label?: string }).label ?? 'src'}:${args.join(',')}`),
    };
    const sourceA = { label: 'image/jpeg' } as unknown as CanvasImageSource;
    const sourceB = { label: 'image/png' } as unknown as CanvasImageSource;
    drawFrameToCanvas(recordingCtx, sourceA, 320, 240);
    drawFrameToCanvas(recordingCtx, sourceB, 320, 240);
    const unmirroredCalls = calls.splice(0);
    check(
      'unmirrored preprocessing is format-agnostic and draws at full canvas size',
      JSON.stringify(unmirroredCalls) ===
        JSON.stringify([
          'save',
          'drawImage:image/jpeg:0,0,320,240',
          'restore',
          'save',
          'drawImage:image/png:0,0,320,240',
          'restore',
        ])
    );
    drawFrameToCanvas(recordingCtx, sourceA, 320, 240, { mirrored: true });
    const mirroredCalls = calls.splice(0);
    check(
      'shared mirrored draw path flips around canvas width before drawing',
      JSON.stringify(mirroredCalls) ===
        JSON.stringify([
          'save',
          'translate:320,0',
          'scale:-1,1',
          'drawImage:image/jpeg:0,0,320,240',
          'restore',
        ])
    );

    const compatibleA = {
      centerXRatio: 0.5,
      centerYRatio: 0.48,
      widthRatio: 0.35,
      heightRatio: 0.42,
      rollDeg: 0,
      yawAngleDeg: 2,
    };
    const compatibleB = {
      ...compatibleA,
      centerXRatio: 0.51,
      heightRatio: 0.43,
      yawAngleDeg: 4,
    };
    check(
      'nearby camera frames remain compatible for median capture; moved frames do not',
      areCaptureFramesCompatible(compatibleA, compatibleB) &&
        !areCaptureFramesCompatible(compatibleA, { ...compatibleA, centerXRatio: 0.65 })
    );
  }

  section('Hairstyle, eyewear, beard recommendations and null-shape fallback');
  {
    for (const shape of SHAPES) {
      const measurements = measurementFromValues(PROTOTYPES[shape]);
      const classification = classifyFaceShape(measurements, CENTERED_POSE, OPTIMAL_LIGHTING);
      const analysis = makeAnalysis({ measurements, classification });
      const plan = generatePersonalizedStylingPlan(analysis, DEFAULT_STYLING_PREFERENCES);
      const allScores = [
        ...plan.hairstyles,
        ...plan.eyewear,
        ...plan.beards,
      ].map((rec) => rec.compatibilityScore);
      check(
        `${shape}: hairstyle, eyewear and beard plans rank finite compatibility scores`,
        plan.mode === 'personalized' &&
          plan.confidenceLabel === 'High shape-call confidence' &&
          plan.confidenceNote.includes('not probabilities') &&
          plan.hairstyles.length > 0 &&
          plan.eyewear.length > 0 &&
          plan.beards.length > 0 &&
          allScores.every((s) => Number.isFinite(s) && s >= 20 && s <= 98),
        `${plan.confidenceLabel} · ${plan.hairstyles.length}/${plan.eyewear.length}/${plan.beards.length}`
      );
    }

    const headValues = measurementFromValues(PROTOTYPES.heart);
    const highClass = classifyFaceShape(headValues, CENTERED_POSE, OPTIMAL_LIGHTING);
    const optimalAnalysis = makeAnalysis({
      measurements: headValues,
      classification: highClass,
      lighting: OPTIMAL_LIGHTING,
    });
    const unavailableAnalysis = makeAnalysis({
      measurements: headValues,
      classification: highClass,
      lighting: UNAVAILABLE_LIGHTING,
    });
    const optPlan = generatePersonalizedStylingPlan(optimalAnalysis, DEFAULT_STYLING_PREFERENCES);
    const unavailPlan = generatePersonalizedStylingPlan(unavailableAnalysis, DEFAULT_STYLING_PREFERENCES);
    const categoryKeys = ['hairstyles', 'eyewear', 'beards'] as const;
    let dampingStrict = false;
    let dampingConservative = true;
    for (const key of categoryKeys) {
      const optById = new Map(optPlan[key].map((r) => [r.item.id, r.compatibilityScore]));
      for (const rec of unavailPlan[key]) {
        const optScore = optById.get(rec.item.id);
        if (optScore === undefined) {
          dampingConservative = false;
          continue;
        }
        if (Math.abs(rec.compatibilityScore - 58) > Math.abs(optScore - 58)) {
          dampingConservative = false;
        }
        if (Math.abs(rec.compatibilityScore - 58) < Math.abs(optScore - 58)) {
          dampingStrict = true;
        }
      }
    }
    check(
      'unavailable lighting adds conservative damping toward neutral scores',
      dampingConservative && dampingStrict
    );

    const allIds = [
      'height_width',
      'forehead_width',
      'cheekbone_width',
      'jaw_width',
      'chin_taper',
      'lower_face_contour_angle',
    ] as const;
    const insufficientClass = classifyFaceShape(headValues, CENTERED_POSE, UNAVAILABLE_LIGHTING, {
      unreliableMeasurements: allIds.map((id) => ({ id })),
    });
    const insufficientAnalysis = makeAnalysis({
      measurements: headValues,
      classification: insufficientClass,
      lighting: UNAVAILABLE_LIGHTING,
    });
    const nullPlan = generatePersonalizedStylingPlan(
      insufficientAnalysis,
      DEFAULT_STYLING_PREFERENCES
    );
    const referencePlan = generatePersonalizedStylingPlan(null, DEFAULT_STYLING_PREFERENCES);
    const serialized = JSON.stringify(nullPlan);
    check(
      'null primary shape falls back to limited general profiles with all recommendation families',
      nullPlan.mode === 'reference' &&
        nullPlan.confidenceLabel === 'Limited measurements · general guide' &&
        nullPlan.hairstyles.length > 0 &&
        nullPlan.eyewear.length > 0 &&
        nullPlan.beards.length > 0 &&
        !/null°|~null|NaN|undefined/.test(serialized),
      `${nullPlan.confidenceLabel} · ${nullPlan.hairstyles[0]?.item.name}`
    );
    check(
      'no portrait still returns general reference catalog',
      referencePlan.mode === 'reference' &&
        referencePlan.confidenceLabel === 'Reference catalog' &&
        referencePlan.hairstyles.length > 0 &&
        referencePlan.eyewear.length > 0 &&
        referencePlan.beards.length > 0
    );
  }

  section('Virtual try-on prompt + framing hints (including unavailable lighting)');
  {
    const modifiersByCategory: Record<TryOnCategory, TryOnModifiers> = {
      hairstyle: { fringe: 'curtain', parting: 'center', hairTexture: 'wavy' },
      eyewear: { frameWidth: 'balanced', frameFinish: 'tortoise' },
      beard: { beardDensity: 'medium', neckline: 'soft' },
    };
    const expectedModifierText: Record<TryOnCategory, string[]> = {
      hairstyle: [
        FRINGE_OPTIONS.find((o) => o.id === 'curtain')!.promptText,
        PARTING_OPTIONS.find((o) => o.id === 'center')!.promptText,
        HAIR_TEXTURE_OPTIONS.find((o) => o.id === 'wavy')!.promptText,
      ],
      eyewear: [
        FRAME_WIDTH_OPTIONS.find((o) => o.id === 'balanced')!.promptText,
        FRAME_FINISH_OPTIONS.find((o) => o.id === 'tortoise')!.promptText,
      ],
      beard: [
        BEARD_DENSITY_OPTIONS.find((o) => o.id === 'medium')!.promptText,
        NECKLINE_OPTIONS.find((o) => o.id === 'soft')!.promptText,
      ],
    };
    const baseHints = {
      faceShape: 'oval' as const,
      faceHeightToWidthRatio: 1.28,
      rollDeg: 2.5,
      faceWidthFraction: 0.36,
      faceHeightFraction: 0.44,
    };

    let allCategoriesOk = true;
    for (const category of ['hairstyle', 'eyewear', 'beard'] as const) {
      const preset = TRYON_PRESETS_BY_CATEGORY[category][0];
      const prompt = buildTryOnPrompt({
        category,
        preset,
        modifiers: modifiersByCategory[category],
        framingHints: { ...baseHints, lightingStatus: 'optimal' },
      });
      const ok =
        prompt.includes(preset.promptDirective) &&
        prompt.includes(preset.categoryGuardrail) &&
        expectedModifierText[category].every((text) => prompt.includes(text)) &&
        prompt.includes('approximately 36% of frame width and 44% of frame height') &&
        prompt.includes('natural head tilt of roughly 2.5°') &&
        prompt.includes('height-to-width ratio (1.28)') &&
        !prompt.includes('unavailable');
      if (!ok) allCategoriesOk = false;
    }
    check(
      'all try-on categories include preset guardrails, modifiers and non-light alignment hints',
      allCategoriesOk
    );

    const hairPreset = findTryOnPreset('hairstyle', 'collarbone-layered-lob')!;
    const promptFor = (lightingStatus: LightingAssessment['status']) =>
      buildTryOnPrompt({
        category: 'hairstyle',
        preset: hairPreset,
        modifiers: {},
        framingHints: { ...baseHints, lightingStatus },
      });
    const dimPrompt = promptFor('dim');
    const brightPrompt = promptFor('bright');
    const unevenPrompt = promptFor('uneven');
    const unavailablePrompt = promptFor('unavailable');
    check(
      'known non-optimal lighting hints add matching preservation copy',
      dimPrompt.includes('soft dim ambient lighting') &&
        brightPrompt.includes('bright ambient illumination') &&
        unevenPrompt.includes('directional left/right light falloff')
    );
    check(
      'unavailable lighting hint adds no invented lighting instruction or leaked status',
      !unavailablePrompt.includes('soft dim ambient lighting') &&
        !unavailablePrompt.includes('bright ambient illumination') &&
        !unavailablePrompt.includes('directional left/right light falloff') &&
        !unavailablePrompt.includes('unavailable') &&
        unavailablePrompt.includes('height-to-width ratio (1.28)')
    );
    const barePrompt = buildTryOnPrompt({
      category: 'beard',
      preset: TRYON_PRESETS_BY_CATEGORY.beard[0],
      modifiers: {},
      framingHints: undefined,
    });
    check(
      'missing framing hints produce a valid prompt without alignment section',
      barePrompt.includes('Identity & preservation constraints:') &&
        !barePrompt.includes('Portrait alignment hints:') &&
        !barePrompt.includes('undefined')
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
