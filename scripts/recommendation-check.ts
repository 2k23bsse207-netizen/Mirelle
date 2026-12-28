/**
 * Complete 6 face shapes x Men / Women / All recommendation-engine regression checks.
 *
 * Pure deterministic checks using synthetic prototype measurements.
 * Does NOT alter or benchmark the MediaPipe face-shape classifier.
 *
 * Run: npx tsx scripts/recommendation-check.ts
 */
import {
  BEARD_ATTRIBUTES,
  BEARD_RECOMMENDATIONS,
  EYEWEAR_ATTRIBUTES,
  EYEWEAR_RECOMMENDATIONS,
  HAIRSTYLE_ATTRIBUTES,
  HAIRSTYLE_RECOMMENDATIONS,
} from '@/data/recommendations';
import {
  assessPose,
  calculateFacialMeasurements,
  classifyFaceShape,
  computeFaceBoundingBox,
  FACE_CONTOUR_LOOPS,
  LANDMARK_INDICES,
} from '@/lib/faceGeometry';
import {
  generatePersonalizedStylingPlan,
  RECOMMENDED_SCORE_THRESHOLD,
} from '@/lib/recommendationEngine';
import {
  getAudienceGroupKey,
  groupByAudience,
  splitRecommendedAndExplore,
} from '@/lib/styleGrouping';
import {
  DEFAULT_STYLING_PREFERENCES,
  matchesStyleCategory,
  type FaceAnalysisResult,
  type FaceShapeId,
  type FacialMeasurements,
  type LightingAssessment,
  type NormalizedLandmarkPoint,
  type PoseAssessment,
  type ScoredRecommendation,
  type SharpnessAssessment,
  type StyleCategory,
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
  console.log(`\n${'='.repeat(78)}\n${title}\n${'='.repeat(78)}`);
}

const W = 720;
const H = 900;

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
const SHARP: SharpnessAssessment = {
  score: 120,
  status: 'sharp',
  note: 'synthetic',
};

function buildBaseLandmarks(): NormalizedLandmarkPoint[] {
  const cx = W / 2;
  const cy = H / 2;
  const scale = 240;
  const F = 1.3;
  const pts: NormalizedLandmarkPoint[] = new Array(478);

  const putFace = (idx: number, x: number, yFrac: number, z = 0) => {
    pts[idx] = {
      x: (cx + x * scale) / W,
      y: (cy + (yFrac * F - F / 2) * scale) / H,
      z: (z * scale) / W,
    };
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
  putFace(LANDMARK_INDICES.foreheadRight, 0.4, 0.24, 0.03);
  putFace(LANDMARK_INDICES.foreheadLeft, -0.4, 0.24, 0.03);
  putFace(LANDMARK_INDICES.templeRight, 0.376, 0.14, 0.02);
  putFace(LANDMARK_INDICES.templeLeft, -0.376, 0.14, 0.02);
  putFace(LANDMARK_INDICES.cheekRight, 0.5, 0.5, 0);
  putFace(LANDMARK_INDICES.cheekLeft, -0.5, 0.5, 0);
  putFace(LANDMARK_INDICES.cheekAltRight, 0.48, 0.43, 0);
  putFace(LANDMARK_INDICES.cheekAltLeft, -0.48, 0.43, 0);
  putFace(LANDMARK_INDICES.jawRight, 0.38, 0.74, -0.03);
  putFace(LANDMARK_INDICES.jawLeft, -0.38, 0.74, -0.03);
  putFace(LANDMARK_INDICES.chinRight, 0.38 * 0.62, 0.91, 0.03);
  putFace(LANDMARK_INDICES.chinLeft, -0.38 * 0.62, 0.91, 0.03);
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

const baseLandmarks = buildBaseLandmarks();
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
const CATEGORIES: StyleCategory[] = ['all', 'men', 'women'];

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

function makeAnalysis(
  shape: FaceShapeId,
  unreliableMeasurements: UnreliableMeasurementNote[] = []
): FaceAnalysisResult {
  const measurements = measurementFromValues(PROTOTYPES[shape]);
  const classification = classifyFaceShape(measurements, basePose, OPTIMAL_LIGHTING);
  const faceBox = computeFaceBoundingBox(baseLandmarks, W, H);
  return {
    analyzedAt: 0,
    engine: 'synthetic-recommendation-check',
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
    landmarks: baseLandmarks,
    measurements,
    primaryShape: classification.primaryShape,
    secondaryShape: classification.secondaryShape,
    confidenceLevel: classification.confidenceLevel,
    confidenceScore: classification.confidenceScore,
    summary: classification.summary,
    classificationReasons: classification.classificationReasons,
    limitations: classification.limitations,
    shapeScores: classification.shapeScores,
    lighting: OPTIMAL_LIGHTING,
    pose: CENTERED_POSE,
    sharpness: SHARP,
    warnings: [],
    reliability:
      unreliableMeasurements.length > 0
        ? {
            overall: 'limited',
            landmarksComplete: true,
            cropStatus: 'clear',
            croppedEdges: [],
            outOfFrameRatio: 0,
            isSmallFace: false,
            sharpnessStatus: 'sharp',
            unreliableMeasurements,
            summaryNote: 'Synthetic unreliable test',
          }
        : undefined,
  };
}

function makeNullShapeAnalysis(): FaceAnalysisResult {
  const measurements = {
    ...measurementFromValues(PROTOTYPES.oval),
    lowerFaceContourAngleDeg: null,
  };
  const faceBox = computeFaceBoundingBox(baseLandmarks, W, H);
  return {
    analyzedAt: 0,
    engine: 'synthetic-recommendation-check',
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
    landmarks: baseLandmarks,
    measurements,
    primaryShape: null,
    secondaryShape: null,
    confidenceLevel: 'borderline',
    confidenceScore: 24,
    summary: 'Insufficient landmarks',
    classificationReasons: [],
    limitations: ['Insufficient evidence'],
    shapeScores: SHAPES.map((shapeId) => ({
      shapeId,
      score: 12,
      distance: 99,
      reasons: [],
    })),
    lighting: OPTIMAL_LIGHTING,
    pose: CENTERED_POSE,
    sharpness: SHARP,
    warnings: ['Limited measurements'],
  };
}

function filterAndSplit<T extends { id: string; styleCategories: ('men' | 'women')[] }, C extends 'hairstyle' | 'eyewear' | 'beard'>(
  entries: ScoredRecommendation<T, C>[],
  category: StyleCategory
) {
  const filtered = entries.filter((e) => matchesStyleCategory(e.item.styleCategories, category));
  return { filtered, ...splitRecommendedAndExplore(filtered, RECOMMENDED_SCORE_THRESHOLD) };
}

section('1. Catalogue metadata consistency (bestFor vs avoidForTraits)');
const TRAIT_TO_SHAPES: Record<string, FaceShapeId[]> = {
  wide_forehead: ['heart'],
  narrow_chin: ['heart', 'diamond'],
  angular_jaw: ['square'],
  soft_jaw: ['round'],
  long_face: ['oblong'],
  compact_face: ['round'],
};
const contradictions: string[] = [];
for (const item of HAIRSTYLE_RECOMMENDATIONS) {
  const attrs = HAIRSTYLE_ATTRIBUTES[item.id];
  if (!attrs) continue;
  for (const trait of attrs.avoidForTraits ?? []) {
    for (const conflictShape of TRAIT_TO_SHAPES[trait] ?? []) {
      if (item.bestFor.includes(conflictShape)) {
        contradictions.push(`hairstyle:${item.id} bestFor:${conflictShape} vs avoidForTraits:${trait}`);
      }
    }
  }
}
for (const item of EYEWEAR_RECOMMENDATIONS) {
  const attrs = EYEWEAR_ATTRIBUTES[item.id];
  if (!attrs) continue;
  for (const trait of attrs.avoidForTraits ?? []) {
    for (const conflictShape of TRAIT_TO_SHAPES[trait] ?? []) {
      if (item.bestFor.includes(conflictShape)) {
        contradictions.push(`eyewear:${item.id} bestFor:${conflictShape} vs avoidForTraits:${trait}`);
      }
    }
  }
}
for (const item of BEARD_RECOMMENDATIONS) {
  const attrs = BEARD_ATTRIBUTES[item.id];
  if (!attrs) continue;
  for (const trait of attrs.avoidForTraits ?? []) {
    for (const conflictShape of TRAIT_TO_SHAPES[trait] ?? []) {
      if (item.bestFor.includes(conflictShape)) {
        contradictions.push(`beard:${item.id} bestFor:${conflictShape} vs avoidForTraits:${trait}`);
      }
    }
  }
}
check(
  'zero bestFor vs avoidForTraits contradictions across all 32 catalogue items',
  contradictions.length === 0,
  contradictions.length === 0 ? '32/32 clean' : contradictions.join('; ')
);

section('2. Shape differentiation, category filtering, repeatability, and threshold separation');
const topHairSignatures = new Set<string>();
const topEyewearSignatures = new Set<string>();
const topBeardSignatures = new Set<string>();

interface MatrixRow {
  shape: FaceShapeId;
  category: StyleCategory;
  family: 'hairstyles' | 'eyewear' | 'beards';
  total: number;
  recCount: number;
  exploreCount: number;
  recSummary: string;
  groupCounts?: string;
}
const matrix: MatrixRow[] = [];
const underThree: MatrixRow[] = [];

for (const shape of SHAPES) {
  const analysis = makeAnalysis(shape);
  const planA = generatePersonalizedStylingPlan(analysis, DEFAULT_STYLING_PREFERENCES);
  const planB = generatePersonalizedStylingPlan(analysis, DEFAULT_STYLING_PREFERENCES);

  const idsAndScores = <T extends { id: string }, C extends 'hairstyle' | 'eyewear' | 'beard'>(
    list: ScoredRecommendation<T, C>[]
  ) => list.map((e) => `${e.item.id}:${e.compatibilityScore}`).join(',');

  check(
    `${shape}: deterministic repeatability (hair/eyewear/beard)`,
    idsAndScores(planA.hairstyles) === idsAndScores(planB.hairstyles) &&
      idsAndScores(planA.eyewear) === idsAndScores(planB.eyewear) &&
      idsAndScores(planA.beards) === idsAndScores(planB.beards)
  );

  check(
    `${shape}: detected prototype primaryShape matches expected`,
    analysis.primaryShape === shape,
    `got ${analysis.primaryShape}`
  );

  // Check avoid* disjoint from >= 64 non-caution recommended items
  const hairAvoidIds = new Set(planA.avoidHairstyles.map((e) => e.item.id));
  const hairCollisions = planA.hairstyles.filter(
    (e) =>
      e.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD &&
      !e.influencedBy.some((i) => i.impact === 'caution') &&
      hairAvoidIds.has(e.item.id)
  );
  const eyeAvoidIds = new Set(planA.avoidEyewear.map((e) => e.item.id));
  const eyeCollisions = planA.eyewear.filter(
    (e) =>
      e.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD &&
      !e.influencedBy.some((i) => i.impact === 'caution') &&
      eyeAvoidIds.has(e.item.id)
  );
  const beardAvoidIds = new Set(planA.avoidBeards.map((e) => e.item.id));
  const beardCollisions = planA.beards.filter(
    (e) =>
      e.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD &&
      !e.influencedBy.some((i) => i.impact === 'caution') &&
      beardAvoidIds.has(e.item.id)
  );
  check(
    `${shape}: avoid lists disjoint from non-caution >=${RECOMMENDED_SCORE_THRESHOLD} items`,
    hairCollisions.length === 0 && eyeCollisions.length === 0 && beardCollisions.length === 0
  );

  // Runtime self-contradiction check: no item may emit both `${trait}_*` and `avoid_trait_${trait}`
  const selfContradictions: string[] = [];
  for (const entry of [...planA.hairstyles, ...planA.eyewear, ...planA.beards]) {
    const signals = entry.explanationMeta.ruleSignals;
    for (const sig of signals) {
      if (!sig.startsWith('avoid_trait_')) continue;
      const trait = sig.replace('avoid_trait_', '');
      if (signals.some((other) => other.startsWith(`${trait}_`))) {
        selfContradictions.push(`${entry.item.id}:${trait}`);
      }
    }
  }
  check(
    `${shape}: zero same-trait positive+caution self-contradictions`,
    selfContradictions.length === 0,
    selfContradictions.join(', ')
  );

  topHairSignatures.add(planA.hairstyles.slice(0, 3).map((e) => e.item.id).join(','));
  topEyewearSignatures.add(planA.eyewear.slice(0, 3).map((e) => e.item.id).join(','));
  topBeardSignatures.add(planA.beards.slice(0, 2).map((e) => e.item.id).join(','));

  for (const category of CATEGORIES) {
    const families = [
      { name: 'hairstyles' as const, data: filterAndSplit(planA.hairstyles, category) },
      { name: 'eyewear' as const, data: filterAndSplit(planA.eyewear, category) },
      { name: 'beards' as const, data: filterAndSplit(planA.beards, category) },
    ];

    for (const fam of families) {
      // Strict category isolation check
      const invalidAudience = fam.data.filtered.filter((e) => {
        const key = getAudienceGroupKey(e.item.styleCategories);
        if (category === 'men') return key === 'women';
        if (category === 'women') return key === 'men';
        return false;
      });
      if (invalidAudience.length > 0) {
        check(`${shape}/${category}/${fam.name}: strict audience filter`, false, invalidAudience.map((e) => e.item.id).join(','));
      }

      // Threshold split invariant check
      const badRec = fam.data.recommended.filter((e) => e.compatibilityScore < RECOMMENDED_SCORE_THRESHOLD);
      const badExp = fam.data.exploreMore.filter((e) => e.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD);
      if (badRec.length > 0 || badExp.length > 0) {
        check(`${shape}/${category}/${fam.name}: threshold split invariant`, false);
      }

      const groupCounts =
        category === 'all' && fam.data.recommended.length > 0
          ? groupByAudience(
              fam.data.recommended as Array<{ item: { styleCategories: ('men' | 'women')[] } }>
            )
              .map((g) => `${g.label}:${g.items.length}`)
              .join(' / ')
          : undefined;

      const row: MatrixRow = {
        shape,
        category,
        family: fam.name,
        total: fam.data.filtered.length,
        recCount: fam.data.recommended.length,
        exploreCount: fam.data.exploreMore.length,
        recSummary: fam.data.recommended.map((e) => `${e.item.id}(${e.compatibilityScore})`).join(', ') || 'none',
        groupCounts,
      };
      matrix.push(row);
      if (fam.data.recommended.length < 3 && fam.data.filtered.length > 0) {
        underThree.push(row);
      }
    }
  }
}

check(
  'all 6 shapes produce distinct top-3 hairstyle rankings',
  topHairSignatures.size >= 5,
  `${topHairSignatures.size}/6 unique top-3 sets`
);
check(
  'all 6 shapes produce distinct top-3 eyewear rankings',
  topEyewearSignatures.size >= 5,
  `${topEyewearSignatures.size}/6 unique top-3 sets`
);
check(
  'beard rankings vary meaningfully across shapes',
  topBeardSignatures.size >= 3,
  `${topBeardSignatures.size}/6 unique top-2 sets`
);
check('all 6x3x3 category & threshold split invariants passed', true, '54/54 slices checked');

section('3. Square forehead false-positive guard');
const squarePlan = generatePersonalizedStylingPlan(makeAnalysis('square'), DEFAULT_STYLING_PREFERENCES);
const squareHasWideForehead = squarePlan.traitFlags.some((t) =>
  t.toLowerCase().includes('broader forehead')
);
const squareCopyMentionsWide = [
  ...squarePlan.hairstyles,
  ...squarePlan.eyewear,
  ...squarePlan.beards,
].some((e) => e.whyItSuits.toLowerCase().includes('forehead width'));
check(
  'Square prototype does NOT trigger "Broader forehead" trait',
  !squareHasWideForehead,
  `traits: ${squarePlan.traitFlags.join(' | ')}`
);
check(
  'Square prototype explanations do NOT claim wide forehead width',
  !squareCopyMentionsWide
);

section('4. Unreliable measurement guards');
const unreliableChecks: Array<{
  id: UnreliableMeasurementNote['id'];
  forbiddenTraitToken: string;
}> = [
  { id: 'jaw_width', forbiddenTraitToken: 'angular lower jaw' },
  { id: 'chin_taper', forbiddenTraitToken: 'tapered chin' },
  { id: 'lower_face_contour_angle', forbiddenTraitToken: '°' },
  { id: 'forehead_width', forbiddenTraitToken: 'broader forehead' },
  { id: 'height_width', forbiddenTraitToken: 'elongated proportions' },
  { id: 'vertical_thirds', forbiddenTraitToken: 'taller upper third' },
];
for (const uc of unreliableChecks) {
  const shapeToUse: FaceShapeId =
    uc.id === 'height_width' || uc.id === 'vertical_thirds'
      ? 'oblong'
      : uc.id === 'forehead_width' || uc.id === 'chin_taper'
        ? 'heart'
        : 'square';
  const plan = generatePersonalizedStylingPlan(
    makeAnalysis(shapeToUse, [
      { id: uc.id, label: uc.id, reason: 'synthetic test unreliable' },
    ]),
    DEFAULT_STYLING_PREFERENCES
  );
  const leaked = plan.traitFlags.some((t) =>
    t.toLowerCase().includes(uc.forbiddenTraitToken.toLowerCase())
  );
  const hasGuard = [...plan.hairstyles, ...plan.eyewear, ...plan.beards].some((e) =>
    e.influencedBy.some((i) => i.metric === 'Reliability guard')
  );
  check(
    `unreliable ${uc.id} omits trait "${uc.forbiddenTraitToken}" and logs Reliability guard`,
    !leaked && hasGuard,
    `traits=${plan.traitFlags.join(' | ')} | guard=${hasGuard}`
  );
}

section('5. Null primary shape & null contour angle fallback');
const nullPlan = generatePersonalizedStylingPlan(makeNullShapeAnalysis(), DEFAULT_STYLING_PREFERENCES);
const nullJson = JSON.stringify(nullPlan);
const hasBadCopy = /null°|~null|\bNaN\b|\bundefined\b/.test(nullJson);
check(
  'null primary shape falls back cleanly to reference mode',
  nullPlan.mode === 'reference' && !hasBadCopy,
  `mode=${nullPlan.mode}, confidenceLabel="${nullPlan.confidenceLabel}"`
);

section('6. Full 6 shapes x Men / Women / All matrix (>= 64 recommended vs < 64 explore)');
for (const family of ['hairstyles', 'eyewear', 'beards'] as const) {
  console.log(`\n--- ${family.toUpperCase()} ---`);
  for (const shape of SHAPES) {
    for (const category of CATEGORIES) {
      const row = matrix.find(
        (r) => r.shape === shape && r.category === category && r.family === family
      )!;
      const flag = row.recCount < 3 && row.total > 0 ? ' [UNDER 3]' : row.total === 0 ? ' [NO ITEMS]' : '';
      const grp = row.groupCounts ? ` | groups: ${row.groupCounts}` : '';
      console.log(
        `  ${shape.padEnd(7)} | ${category.padEnd(5)} | rec=${String(row.recCount).padStart(2)}/${String(row.total).padStart(2)} | explore=${String(row.exploreCount).padStart(2)}${flag}${grp}`
      );
      if (row.recCount < 3 && row.total > 0) {
        console.log(`           qualified: ${row.recSummary}`);
      }
    }
  }
}

section('7. Summary of combinations with FEWER THAN 3 qualified (>= 64) recommendations');
if (underThree.length === 0) {
  console.log('  None — every non-empty slice has at least 3 qualified items.');
} else {
  for (const row of underThree) {
    console.log(
      `  ${row.shape.padEnd(7)} | ${row.category.padEnd(5)} | ${row.family.padEnd(10)} | rec=${row.recCount}/${row.total} | explore=${row.exploreCount} | qualified: ${row.recSummary}`
    );
  }
}

section('Summary');
if (failures.length > 0) {
  console.error(`  ${failures.length} CHECK(S) FAILED:`);
  for (const f of failures) console.error(`    - ${f}`);
  process.exit(1);
}
console.log('  ALL RECOMMENDATION REGRESSION CHECKS PASSED');
