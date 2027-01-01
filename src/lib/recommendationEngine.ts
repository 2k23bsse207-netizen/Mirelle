import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import {
  BEARD_ATTRIBUTES,
  BEARD_RECOMMENDATIONS,
  EYEWEAR_ATTRIBUTES,
  EYEWEAR_RECOMMENDATIONS,
  HAIRSTYLE_ATTRIBUTES,
  HAIRSTYLE_RECOMMENDATIONS,
} from '@/data/recommendations';
import {
  DEFAULT_STYLING_PREFERENCES,
  type BeardRecommendation,
  type BeardStrategy,
  type DesiredAppearancePreference,
  type EyewearAttributes,
  type EyewearRecommendation,
  type EyewearStrategy,
  type FaceAnalysisResult,
  type FaceShapeId,
  type FacialMeasurements,
  type HairstyleRecommendation,
  type HairstyleStrategy,
  type MatchTier,
  type PersonalizedStylingPlan,
  type RecommendationInfluence,
  type ScoredRecommendation,
  type StylingPreferences,
  type UnreliableMeasurementNote,
} from '@/types/styling';

export const RECOMMENDED_SCORE_THRESHOLD = 64;

type FacialTrait =
  | 'long_face'
  | 'compact_face'
  | 'wide_jaw'
  | 'wide_forehead'
  | 'narrow_brow'
  | 'narrow_chin'
  | 'tall_upper_third'
  | 'tall_lower_third'
  | 'soft_jaw';

interface DerivedTraitProfile {
  traits: Set<FacialTrait>;
  labels: string[];
  excludedGroups: string[];
}

function getUnreliableSet(
  analysis: FaceAnalysisResult | null
): Set<UnreliableMeasurementNote['id']> {
  return new Set(
    (analysis?.reliability?.unreliableMeasurements ?? []).map((item) => item.id)
  );
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function jawProfileValue(
  m: FacialMeasurements,
  angleReliable: boolean
): string {
  return !angleReliable || m.lowerFaceContourAngleDeg === null
    ? String(m.jawToCheekboneRatio)
    : `${m.jawToCheekboneRatio} (~${m.lowerFaceContourAngleDeg}°)`;
}

function contourAngleText(
  m: FacialMeasurements,
  angleReliable: boolean
): string {
  return !angleReliable || m.lowerFaceContourAngleDeg === null
    ? ''
    : ` (~${m.lowerFaceContourAngleDeg}°)`;
}

function matchTierFromScore(score: number): MatchTier {
  if (score >= 78) return 'Strong fit';
  if (score >= RECOMMENDED_SCORE_THRESHOLD) return 'Good fit';
  if (score >= 50) return 'Consider with care';
  return 'Less suited';
}

function extractFacialTraits(
  m: FacialMeasurements,
  unreliable: Set<UnreliableMeasurementNote['id']>
): DerivedTraitProfile {
  const traits = new Set<FacialTrait>();
  const labels: string[] = [];
  const excludedGroups: string[] = [];

  const cheekOk = !unreliable.has('cheekbone_width');
  const heightOk = cheekOk && !unreliable.has('height_width');
  const foreheadOk = cheekOk && !unreliable.has('forehead_width');
  const jawOk = cheekOk && !unreliable.has('jaw_width');
  const chinOk = jawOk && !unreliable.has('chin_taper');
  const angleOk =
    jawOk &&
    cheekOk &&
    !unreliable.has('lower_face_contour_angle') &&
    m.lowerFaceContourAngleDeg !== null;
  const fhJawOk = foreheadOk && jawOk;
  const thirdsOk = !unreliable.has('vertical_thirds');

  if (!heightOk) excludedGroups.push('height-to-width');
  if (!foreheadOk) excludedGroups.push('forehead width');
  if (!jawOk) excludedGroups.push('jaw width');
  if (!chinOk && jawOk) excludedGroups.push('chin taper');
  if (!angleOk && jawOk && m.lowerFaceContourAngleDeg !== null) {
    excludedGroups.push('lower-face contour angle');
  }
  if (!thirdsOk) excludedGroups.push('vertical thirds');

  if (heightOk) {
    if (m.faceHeightToWidthRatio >= 1.33) {
      traits.add('long_face');
      labels.push(`Elongated ratio (H÷W ${m.faceHeightToWidthRatio})`);
    } else if (m.faceHeightToWidthRatio <= 1.21) {
      traits.add('compact_face');
      labels.push(`Compact ratio (H÷W ${m.faceHeightToWidthRatio})`);
    }
  }

  const contourAngle = angleOk ? m.lowerFaceContourAngleDeg : null;
  if (
    (jawOk && m.jawToCheekboneRatio >= 0.82) ||
    (contourAngle !== null && contourAngle <= 139)
  ) {
    traits.add('wide_jaw');
    if (jawOk && m.jawToCheekboneRatio >= 0.82) {
      labels.push(
        `Broad jawline (JW÷CB ${jawProfileValue(m, angleOk)})`
      );
    } else if (contourAngle !== null) {
      labels.push(`Defined lower-face contour angle (~${contourAngle}°)`);
    }
  }

  if (contourAngle !== null && contourAngle >= 150) {
    traits.add('soft_jaw');
    labels.push(`Soft jaw curve (${contourAngle}°)`);
  }

  // Require true forehead-over-jaw excess so equal-width square faces
  // (e.g., FH÷CB 0.87, JW÷CB 0.87, FH÷JW 1.00) are not labeled wide_forehead.
  if (
    (fhJawOk && m.foreheadToJawRatio >= 1.12) ||
    (fhJawOk &&
      m.foreheadToCheekboneRatio >= 0.85 &&
      m.foreheadToJawRatio >= 1.08)
  ) {
    traits.add('wide_forehead');
    labels.push(`Broader forehead (FH÷JW ${m.foreheadToJawRatio})`);
  } else if (foreheadOk && m.foreheadToCheekboneRatio <= 0.76) {
    traits.add('narrow_brow');
    labels.push(`Slender upper temples (FH÷CB ${m.foreheadToCheekboneRatio})`);
  }

  if (
    (jawOk && m.jawToCheekboneRatio <= 0.74) ||
    (chinOk && m.chinTaperRatio <= 0.59)
  ) {
    traits.add('narrow_chin');
    labels.push(
      chinOk
        ? `Tapered chin (chin taper ${m.chinTaperRatio})`
        : `Narrower jaw (JW÷CB ${m.jawToCheekboneRatio})`
    );
  }

  if (thirdsOk && m.verticalThirds.upper >= 26) {
    traits.add('tall_upper_third');
    labels.push(`Prominent upper third (${Math.round(m.verticalThirds.upper)}%)`);
  }

  if (thirdsOk && m.verticalThirds.lower >= 41) {
    traits.add('tall_lower_third');
    labels.push(`Longer lower third (${Math.round(m.verticalThirds.lower)}%)`);
  }

  if (labels.length === 0) {
    if (heightOk && fhJawOk) {
      labels.push(
        `Balanced proportions (H÷W ${m.faceHeightToWidthRatio}, FH÷JW ${m.foreheadToJawRatio})`
      );
    } else if (heightOk) {
      labels.push(`Measured height ratio (H÷W ${m.faceHeightToWidthRatio})`);
    } else {
      labels.push('Limited reliable ratios available');
    }
  }

  return { traits, labels, excludedGroups };
}

/**
 * Computes a weighted shape-affinity base (0–100) using ALL of the user's real
 * Phase 1 face-shape affinity scores — never just a binary primary-shape check.
 */
function computeShapeAffinityBase(
  analysis: FaceAnalysisResult,
  bestFor: FaceShapeId[]
): {
  base: number;
  matchedShapes: string[];
  bestAffinity: number;
  isPrimaryMatch: boolean;
  isSecondaryMatch: boolean;
} {
  const scoreMap = new Map<FaceShapeId, number>();
  for (const s of analysis.shapeScores) {
    scoreMap.set(s.shapeId, s.score);
  }

  const bestForScores = bestFor.map((id) => scoreMap.get(id) ?? 55);
  const maxMatchScore = Math.max(...bestForScores, 40);
  const avgMatchScore =
    bestForScores.reduce((acc, v) => acc + v, 0) / Math.max(1, bestForScores.length);

  const top1 = analysis.shapeScores[0];
  const top2 = analysis.shapeScores[1];
  let blendBonus = 0;
  const matchedShapes: string[] = [];
  const isPrimaryMatch = Boolean(top1 && bestFor.includes(top1.shapeId));
  const isSecondaryMatch = Boolean(top2 && bestFor.includes(top2.shapeId));

  if (isPrimaryMatch && top1) {
    blendBonus += 9;
    matchedShapes.push(`${FACE_SHAPE_MAP[top1.shapeId].name} (${top1.score})`);
  }
  if (isSecondaryMatch && top2) {
    const secondWeight = analysis.secondaryShape === top2.shapeId ? 6 : 3;
    blendBonus += secondWeight;
    matchedShapes.push(`${FACE_SHAPE_MAP[top2.shapeId].name} (${top2.score})`);
  }

  const base = maxMatchScore * 0.44 + avgMatchScore * 0.16 + blendBonus;
  return {
    base: clamp(base, 30, 68),
    matchedShapes,
    bestAffinity: Math.round(maxMatchScore),
    isPrimaryMatch,
    isSecondaryMatch,
  };
}

interface SortMeta {
  isPrimaryMatch: boolean;
  bestAffinity: number;
}

interface RankedEntry<T, C extends 'hairstyle' | 'eyewear' | 'beard'> {
  entry: ScoredRecommendation<T, C>;
  meta: SortMeta;
}

function buildMeasurementExplanation(
  baseText: string,
  analysis: FaceAnalysisResult | null,
  affinity: ReturnType<typeof computeShapeAffinityBase> | null,
  bestFor: FaceShapeId[],
  whyParts: string[]
): string {
  if (!analysis || !affinity) return baseText;

  const primaryName = analysis.primaryShape
    ? FACE_SHAPE_MAP[analysis.primaryShape].name
    : 'your detected';
  const bits: string[] = [];

  if (affinity.matchedShapes.length > 0) {
    bits.push(`Matches ${affinity.matchedShapes.join(' + ')}`);
  } else {
    bits.push(
      `Primarily suited to ${bestFor.map((s) => FACE_SHAPE_MAP[s].name).join(', ')} profiles rather than ${primaryName}`
    );
  }

  if (whyParts.length > 0) {
    bits.push(`specifically ${whyParts.join(' and ')}`);
  }

  return `${baseText} ${bits.join('; ')}.`;
}

function appendExcludedGuard(
  influences: RecommendationInfluence[],
  excludedGroups: string[]
): void {
  if (excludedGroups.length === 0) return;
  influences.push({
    metric: 'Reliability guard',
    value: 'Excluded',
    impact: 'neutral',
    note: `Skipped rules depending on ${excludedGroups.join(', ')} due to image-quality reliability flags.`,
  });
}

/**
 * Conservative damping when detection confidence is borderline or lighting/pose
 * warnings exist, keeping recommendations honest rather than overconfident.
 */
function dampForConfidence(rawScore: number, analysis: FaceAnalysisResult): number {
  let damping = 1;
  if (analysis.confidenceLevel === 'borderline') damping *= 0.8;
  else if (analysis.confidenceLevel === 'moderate') damping *= 0.93;
  if (analysis.pose.status === 'strong_turn') damping *= 0.8;
  if (
    analysis.lighting.status === 'dim' ||
    analysis.lighting.status === 'uneven' ||
    analysis.lighting.status === 'unavailable'
  ) {
    damping *= 0.92;
  }
  const centered = 58 + (rawScore - 58) * damping;
  return Math.round(clamp(centered, 22, 96));
}

function goalLabel(goal: DesiredAppearancePreference): string {
  switch (goal) {
    case 'elongate':
      return 'subtly lengthen vertical presence';
    case 'soften':
      return 'soften angular planes with gentle movement';
    case 'sharpen':
      return 'add crisp definition and clean structure';
    case 'widen':
      return 'introduce calm horizontal balance and fullness';
    default:
      return 'preserve harmonious overall balance';
  }
}

/* -------------------------------------------------------------------------- */
/*  Hairstyle Scoring                                                         */
/* -------------------------------------------------------------------------- */

function scoreHairstyle(
  item: HairstyleRecommendation,
  analysis: FaceAnalysisResult | null,
  traits: DerivedTraitProfile,
  prefs: StylingPreferences,
  unreliable: Set<UnreliableMeasurementNote['id']>
): RankedEntry<HairstyleRecommendation, 'hairstyle'> {
  const attrs = HAIRSTYLE_ATTRIBUTES[item.id];
  const influences: RecommendationInfluence[] = [];
  const prefNotes: string[] = [];
  const disadvantages = [...attrs.potentialDisadvantages];
  const ruleSignals: string[] = [];
  const angleOk =
    !unreliable.has('lower_face_contour_angle') &&
    !unreliable.has('jaw_width') &&
    !unreliable.has('cheekbone_width');
  const chinOk = !unreliable.has('chin_taper') && !unreliable.has('jaw_width');

  let score = 68;
  const whyParts: string[] = [];
  let affinity: ReturnType<typeof computeShapeAffinityBase> | null = null;

  if (analysis) {
    const m = analysis.measurements;
    affinity = computeShapeAffinityBase(analysis, item.bestFor);
    score = affinity.base;

    if (affinity.matchedShapes.length > 0) {
      influences.push({
        metric: 'Shape affinity',
        value: affinity.matchedShapes.join(' · '),
        impact: 'positive',
        note: 'Matches top detected silhouette affinity.',
      });
      ruleSignals.push('shape_affinity_match');
    } else {
      score -= 10;
      influences.push({
        metric: 'Shape affinity',
        value: `Best ${affinity.bestAffinity}`,
        impact: 'caution',
        note: `Primarily tailored to ${item.bestFor.map((s) => FACE_SHAPE_MAP[s].name).join(', ')} profiles.`,
      });
      ruleSignals.push('shape_affinity_gap');
    }

    if (traits.traits.has('long_face')) {
      if (attrs.hasFringe || attrs.sideVolume === 'full') {
        score += 11;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'positive',
          note: attrs.hasFringe
            ? 'Fringe trims perceived vertical height cleanly.'
            : 'Lateral movement adds balancing width.',
        });
        whyParts.push(
          attrs.hasFringe
            ? `breaks vertical length (H÷W ${m.faceHeightToWidthRatio})`
            : `adds lateral balance (H÷W ${m.faceHeightToWidthRatio})`
        );
        ruleSignals.push('long_face_balance');
      } else if (attrs.crownLift === 'high' || (item.length === 'Long' && attrs.sideVolume === 'slim')) {
        score -= 13;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'caution',
          note: 'Vertical lift or flat straight sides can lengthen an already tall ratio.',
        });
        disadvantages.unshift('May visually elongate your face further if worn with high crown volume or flat sides.');
        ruleSignals.push('long_face_caution');
      }
    }

    if (traits.traits.has('compact_face')) {
      if (attrs.crownLift === 'high' || (item.length === 'Long' && attrs.sideVolume === 'slim')) {
        score += 11;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'positive',
          note: 'Creates subtle vertical draw against compact cheek proportions.',
        });
        whyParts.push(`adds vertical elongation (H÷W ${m.faceHeightToWidthRatio})`);
        ruleSignals.push('compact_face_elongate');
      } else if (attrs.sideVolume === 'full') {
        score -= 12;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'caution',
          note: 'Extra cheek-level fullness can widen a compact silhouette.',
        });
        disadvantages.unshift('Adds horizontal breadth around midface and cheeks.');
        ruleSignals.push('compact_face_caution');
      }
    }

    if (traits.traits.has('wide_jaw')) {
      const jawVal = jawProfileValue(m, angleOk);
      if (attrs.jawVolume === 'strong' && item.length === 'Short') {
        score -= 12;
        influences.push({
          metric: 'Jaw ÷ Cheek',
          value: jawVal,
          impact: 'caution',
          note: 'Jaw-ending blunt weight can accentuate lower corner width.',
        });
        disadvantages.unshift('Sharp jaw-level length can mirror strong mandibular angles.');
        ruleSignals.push('wide_jaw_caution');
      } else if (attrs.effects.includes('soften') || item.length === 'Medium' || item.length === 'Long') {
        score += 7;
        influences.push({
          metric: 'Jaw ÷ Cheek',
          value: jawVal,
          impact: 'positive',
          note: 'Flowing layers soften lateral jaw structure gracefully.',
        });
        whyParts.push(`softens jaw corners (JW÷CB ${jawVal})`);
        ruleSignals.push('wide_jaw_soften');
      }
    }

    if (traits.traits.has('narrow_chin')) {
      const chinVal = chinOk ? String(m.chinTaperRatio) : `JW÷CB ${m.jawToCheekboneRatio}`;
      if (attrs.jawVolume === 'strong' || attrs.jawVolume === 'light') {
        score += 8;
        influences.push({
          metric: chinOk ? 'Chin taper' : 'Jaw ÷ Cheek',
          value: chinOk ? String(m.chinTaperRatio) : String(m.jawToCheekboneRatio),
          impact: 'positive',
          note: 'Lower-third movement adds gentle visual balance beneath a slender chin.',
        });
        whyParts.push(`balances a tapered chin (${chinOk ? `taper ${chinVal}` : chinVal})`);
        ruleSignals.push('narrow_chin_support');
      } else {
        score -= 6;
      }
    }

    if (traits.traits.has('wide_forehead')) {
      if (attrs.hasFringe) {
        score += 8;
        influences.push({
          metric: 'Forehead ÷ Jaw',
          value: String(m.foreheadToJawRatio),
          impact: 'positive',
          note: 'Soft framing tempers a comparatively broad upper third.',
        });
        whyParts.push(`tempers forehead width (FH÷JW ${m.foreheadToJawRatio})`);
        ruleSignals.push('wide_forehead_fringe');
      } else if (attrs.crownLift === 'high') {
        score -= 5;
      }
    }

    if (traits.traits.has('narrow_brow')) {
      if (attrs.partingGuidance.toLowerCase().includes('side') || attrs.hasFringe) {
        score += 6;
        influences.push({
          metric: 'Forehead ÷ Cheek',
          value: String(m.foreheadToCheekboneRatio),
          impact: 'positive',
          note: 'Temple-opening framing softens the transition from cheekbones to brow.',
        });
        whyParts.push(`balances narrow temples (FH÷CB ${m.foreheadToCheekboneRatio})`);
        ruleSignals.push('narrow_brow_balance');
      }
    }

    if (traits.traits.has('tall_upper_third') && attrs.hasFringe) {
      score += 5;
      influences.push({
        metric: 'Upper third',
        value: `${Math.round(m.verticalThirds.upper)}%`,
        impact: 'positive',
        note: 'Light brow or curtain fringe visually balances the upper third.',
      });
      whyParts.push(`balances a taller upper third (${Math.round(m.verticalThirds.upper)}%)`);
      ruleSignals.push('upper_third_fringe');
    }

    if (traits.traits.has('tall_lower_third') && attrs.jawVolume !== 'none') {
      score += 4;
      influences.push({
        metric: 'Lower third',
        value: `${Math.round(m.verticalThirds.lower)}%`,
        impact: 'positive',
        note: 'Subtle movement near the jaw balances a longer lower facial third.',
      });
    }

    const avoidedMatched = attrs.avoidForTraits.find(
      (t) =>
        traits.traits.has(t) &&
        !ruleSignals.some((r) => r.startsWith(`${t}_`))
    );
    if (avoidedMatched && !ruleSignals.some((r) => r.includes('caution'))) {
      ruleSignals.push(`avoid_trait_${avoidedMatched}`);
      influences.push({
        metric: 'Style caution',
        value: avoidedMatched.replace('_', ' '),
        impact: 'caution',
        note: 'Listed as a silhouette trade-off for this detected proportion trait.',
      });
    }

    appendExcludedGuard(influences, traits.excludedGroups);
  } else {
    influences.push({
      metric: 'Reference mode',
      value: 'No portrait',
      impact: 'neutral',
      note: 'Ranked strictly by your chosen preferences until a face is analyzed.',
    });
  }

  if (prefs.hairLength !== 'any') {
    if (item.length.toLowerCase() === prefs.hairLength) {
      score += 14;
      prefNotes.push(`Matches preferred ${prefs.hairLength} length.`);
      ruleSignals.push('pref_length_match');
    } else {
      score -= 16;
      prefNotes.push(`Outside preferred ${prefs.hairLength} length (${item.length}).`);
      ruleSignals.push('pref_length_mismatch');
    }
  }

  if (prefs.hairTexture !== 'any') {
    if (attrs.textures.includes(prefs.hairTexture)) {
      score += 9;
      prefNotes.push(`Works naturally with ${prefs.hairTexture} texture.`);
      ruleSignals.push('pref_texture_match');
    } else {
      score -= 11;
      prefNotes.push(`Needs extra styling for ${prefs.hairTexture} hair.`);
      disadvantages.unshift(`Less effortless on ${prefs.hairTexture} hair without heat or shaping prep.`);
      ruleSignals.push('pref_texture_mismatch');
    }
  }

  if (prefs.maintenance !== 'any') {
    if (attrs.maintenance === prefs.maintenance) {
      score += 8;
      prefNotes.push(`Aligns with ${prefs.maintenance}-maintenance routine.`);
      ruleSignals.push('pref_maintenance_match');
    } else if (
      (prefs.maintenance === 'low' && attrs.maintenance === 'high') ||
      (prefs.maintenance === 'high' && attrs.maintenance === 'low')
    ) {
      score -= 10;
      prefNotes.push(`Requires ${attrs.maintenance} upkeep vs. your ${prefs.maintenance} preference.`);
      ruleSignals.push('pref_maintenance_gap');
    } else {
      score -= 4;
    }
  }

  if (attrs.effects.includes(prefs.desiredAppearance)) {
    score += 7;
    prefNotes.push(`Supports goal: ${goalLabel(prefs.desiredAppearance)}.`);
    ruleSignals.push('pref_goal_match');
  } else if (prefs.desiredAppearance !== 'balanced') {
    score -= 5;
  }

  const finalScore = analysis
    ? dampForConfidence(score, analysis)
    : Math.round(clamp(score, 26, 94));

  const whyItSuits = buildMeasurementExplanation(
    item.whyItWorks,
    analysis,
    affinity,
    item.bestFor,
    whyParts
  );

  return {
    entry: {
      category: 'hairstyle',
      item,
      compatibilityScore: finalScore,
      rank: 0,
      matchTier: matchTierFromScore(finalScore),
      whyItSuits,
      influencedBy: influences.slice(0, 4),
      expectedEffect: `${attrs.silhouetteGuidance} Goal alignment: ${goalLabel(
        attrs.effects[0]
      )}.`,
      potentialDisadvantages: disadvantages.slice(0, 3),
      preferenceFitNotes: prefNotes,
      explanationMeta: {
        source: 'deterministic_rules_v1',
        ruleSignals,
      },
    },
    meta: {
      isPrimaryMatch: affinity?.isPrimaryMatch ?? false,
      bestAffinity: affinity?.bestAffinity ?? 0,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Eyewear Scoring                                                           */
/* -------------------------------------------------------------------------- */

function scoreEyewear(
  item: EyewearRecommendation,
  analysis: FaceAnalysisResult | null,
  traits: DerivedTraitProfile,
  prefs: StylingPreferences,
  unreliable: Set<UnreliableMeasurementNote['id']>,
  attrsOverride?: Record<string, EyewearAttributes>
): RankedEntry<EyewearRecommendation, 'eyewear'> {
  const attrs: EyewearAttributes =
    attrsOverride?.[item.id] ??
    EYEWEAR_ATTRIBUTES[item.id] ?? {
      angularity: 'soft',
      lensDepth: 'medium',
      upperWeight: 'balanced',
      widthProfile: 'aligned',
      effects: ['balanced'],
      avoidForTraits: [],
      widthBalanceGuidance: 'Match outer frame width close to your cheekbone span.',
      proportionGuidance: 'Verify bridge alignment and lens depth in person.',
      potentialDisadvantages: [],
      fit: {
        frameWidth: 'Not specified',
        lensDimensions: 'Not specified',
        templeLength: 'Not specified',
        rimThickness: 'Not specified',
        visualWeight: 'Medium',
        bestProportions: 'Balanced proportions',
        physicalFitNote: 'Aesthetic geometry guidance only; verify physical comfort in person.',
      },
    };
  const influences: RecommendationInfluence[] = [];
  const prefNotes: string[] = [];
  const disadvantages = [...attrs.potentialDisadvantages];
  const ruleSignals: string[] = [];
  const angleOk =
    !unreliable.has('lower_face_contour_angle') &&
    !unreliable.has('jaw_width') &&
    !unreliable.has('cheekbone_width');
  const chinOk = !unreliable.has('chin_taper') && !unreliable.has('jaw_width');

  let score = 68;
  const whyParts: string[] = [];
  let affinity: ReturnType<typeof computeShapeAffinityBase> | null = null;

  if (analysis) {
    const m = analysis.measurements;
    affinity = computeShapeAffinityBase(analysis, item.bestFor);
    score = affinity.base;

    if (affinity.matchedShapes.length > 0) {
      influences.push({
        metric: 'Shape affinity',
        value: affinity.matchedShapes.join(' · '),
        impact: 'positive',
        note: 'Frame geometry contrasts well with your primary silhouette blend.',
      });
      ruleSignals.push('shape_affinity_match');
    } else {
      score -= 10;
      influences.push({
        metric: 'Shape affinity',
        value: `Best ${affinity.bestAffinity}`,
        impact: 'caution',
        note: `More traditionally suited to ${item.bestFor.map((s) => FACE_SHAPE_MAP[s].name).join(', ')} profiles.`,
      });
      ruleSignals.push('shape_affinity_gap');
    }

    if (traits.traits.has('compact_face')) {
      if (attrs.angularity === 'angular') {
        score += 11;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'positive',
          note: 'Crisp frame lines provide structure against softer midface curves.',
        });
        whyParts.push(`adds angular contrast (H÷W ${m.faceHeightToWidthRatio})`);
        ruleSignals.push('compact_face_angular');
      } else {
        score -= 10;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'caution',
          note: 'Rounded lenses mirror circular curves instead of defining edges.',
        });
        disadvantages.unshift('Rounded lens curves can reinforce cheek fullness on compact faces.');
        ruleSignals.push('compact_face_caution');
      }
    }

    if (traits.traits.has('wide_jaw')) {
      const jawVal = jawProfileValue(m, angleOk);
      if (attrs.angularity === 'soft') {
        score += 10;
        influences.push({
          metric: 'Jaw ÷ Cheek',
          value: jawVal,
          impact: 'positive',
          note: 'Curved rims soften pronounced mandibular angles effortlessly.',
        });
        whyParts.push(`softens defined jaw lines (JW÷CB ${jawVal})`);
        ruleSignals.push('wide_jaw_soft');
      } else if (item.shape === 'rectangular') {
        score -= 12;
        influences.push({
          metric: 'Jaw ÷ Cheek',
          value: jawVal,
          impact: 'caution',
          note: 'Flat rectangular lower edges echo strong jaw corners.',
        });
        disadvantages.unshift('Sharp rectangular bottoms may emphasize squareness across the jaw.');
        ruleSignals.push('wide_jaw_caution');
      }
    }

    if (traits.traits.has('long_face')) {
      if (attrs.lensDepth === 'deep' || attrs.upperWeight === 'heavy') {
        score += 9;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'positive',
          note: 'Deeper lenses or a weighted browline divide taller vertical space cleanly.',
        });
        whyParts.push(`balances vertical length (H÷W ${m.faceHeightToWidthRatio})`);
        ruleSignals.push('long_face_depth');
      } else if (attrs.lensDepth === 'shallow') {
        score -= 7;
        ruleSignals.push('long_face_caution');
      }
    }

    if (traits.traits.has('wide_forehead')) {
      if (attrs.upperWeight === 'heavy' || item.shape === 'cat-eye') {
        score -= 11;
        influences.push({
          metric: 'Forehead ÷ Jaw',
          value: String(m.foreheadToJawRatio),
          impact: 'caution',
          note: 'Top-heavy or flared corners amplify upper-third width.',
        });
        disadvantages.unshift('Draws extra emphasis toward a wider forehead line.');
        ruleSignals.push('wide_forehead_caution');
      } else if (attrs.upperWeight === 'light') {
        score += 8;
        influences.push({
          metric: 'Forehead ÷ Jaw',
          value: String(m.foreheadToJawRatio),
          impact: 'positive',
          note: 'Lighter slim rims keep the upper third calm and balanced.',
        });
        whyParts.push(`keeps upper weight light (FH÷JW ${m.foreheadToJawRatio})`);
        ruleSignals.push('wide_forehead_light');
      }
    }

    if (traits.traits.has('narrow_brow') && attrs.widthProfile === 'slightly-wider') {
      score += 9;
      influences.push({
        metric: 'Forehead ÷ Cheek',
        value: String(m.foreheadToCheekboneRatio),
        impact: 'positive',
        note: 'Gentle upper rim lift broadens narrower temples visually.',
      });
      whyParts.push(`adds upper temple width (FH÷CB ${m.foreheadToCheekboneRatio})`);
      ruleSignals.push('narrow_brow_balance');
    }

    if (traits.traits.has('narrow_chin') && attrs.lensDepth === 'deep' && attrs.angularity === 'soft') {
      score += 6;
      influences.push({
        metric: chinOk ? 'Chin taper' : 'Jaw ÷ Cheek',
        value: chinOk ? String(m.chinTaperRatio) : String(m.jawToCheekboneRatio),
        impact: 'positive',
        note: 'Soft lower lens curve complements a slender lower third.',
      });
      whyParts.push(`softens a slender lower third (${chinOk ? `taper ${m.chinTaperRatio}` : `JW÷CB ${m.jawToCheekboneRatio}`})`);
    }

    const avoidedMatched = attrs.avoidForTraits.find(
      (t) =>
        traits.traits.has(t) &&
        !ruleSignals.some((r) => r.startsWith(`${t}_`))
    );
    if (avoidedMatched && !ruleSignals.some((r) => r.includes('caution'))) {
      ruleSignals.push(`avoid_trait_${avoidedMatched}`);
      influences.push({
        metric: 'Frame caution',
        value: avoidedMatched.replace('_', ' '),
        impact: 'caution',
        note: 'Listed as a proportion trade-off for this detected facial trait.',
      });
    }

    appendExcludedGuard(influences, traits.excludedGroups);
  } else {
    influences.push({
      metric: 'Reference mode',
      value: 'No portrait',
      impact: 'neutral',
      note: 'General optical frame balance shown until facial landmarks are measured.',
    });
  }

  if (attrs.effects.includes(prefs.desiredAppearance)) {
    score += 9;
    prefNotes.push(`Matches goal: ${goalLabel(prefs.desiredAppearance)}.`);
    ruleSignals.push('pref_goal_match');
  } else if (prefs.desiredAppearance !== 'balanced') {
    score -= 6;
  }

  const finalScore = analysis
    ? dampForConfidence(score, analysis)
    : Math.round(clamp(score, 26, 94));

  const whyItSuits = buildMeasurementExplanation(
    item.geometryNote,
    analysis,
    affinity,
    item.bestFor,
    whyParts
  );

  return {
    entry: {
      category: 'eyewear',
      item,
      compatibilityScore: finalScore,
      rank: 0,
      matchTier: matchTierFromScore(finalScore),
      whyItSuits,
      influencedBy: influences.slice(0, 4),
      expectedEffect: `${attrs.widthBalanceGuidance} ${attrs.proportionGuidance}`,
      potentialDisadvantages: disadvantages.slice(0, 3),
      preferenceFitNotes: prefNotes,
      explanationMeta: {
        source: 'deterministic_rules_v1',
        ruleSignals,
      },
    },
    meta: {
      isPrimaryMatch: affinity?.isPrimaryMatch ?? false,
      bestAffinity: affinity?.bestAffinity ?? 0,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Beard & Grooming Scoring                                                  */
/* -------------------------------------------------------------------------- */

function scoreBeard(
  item: BeardRecommendation,
  analysis: FaceAnalysisResult | null,
  traits: DerivedTraitProfile,
  prefs: StylingPreferences,
  unreliable: Set<UnreliableMeasurementNote['id']>
): RankedEntry<BeardRecommendation, 'beard'> {
  const attrs = BEARD_ATTRIBUTES[item.id];
  const influences: RecommendationInfluence[] = [];
  const prefNotes: string[] = [];
  const disadvantages = [...attrs.potentialDisadvantages];
  const ruleSignals: string[] = [];
  const angleOk =
    !unreliable.has('lower_face_contour_angle') &&
    !unreliable.has('jaw_width') &&
    !unreliable.has('cheekbone_width');
  const fhJawOk =
    !unreliable.has('forehead_width') &&
    !unreliable.has('jaw_width') &&
    !unreliable.has('cheekbone_width');

  let score = 68;
  const whyParts: string[] = [];
  let affinity: ReturnType<typeof computeShapeAffinityBase> | null = null;

  if (analysis) {
    const m = analysis.measurements;
    affinity = computeShapeAffinityBase(analysis, item.bestFor);
    score = affinity.base;

    if (affinity.matchedShapes.length > 0) {
      influences.push({
        metric: 'Shape affinity',
        value: affinity.matchedShapes.join(' · '),
        impact: 'positive',
        note: 'Trim contour supports your strongest detected shape affinity.',
      });
      ruleSignals.push('shape_affinity_match');
    } else {
      score -= 10;
      influences.push({
        metric: 'Shape affinity',
        value: `Best ${affinity.bestAffinity}`,
        impact: 'caution',
        note: `Better suited to ${item.bestFor.map((s) => FACE_SHAPE_MAP[s].name).join(', ')} profiles.`,
      });
      ruleSignals.push('shape_affinity_gap');
    }

    if (traits.traits.has('compact_face')) {
      if (attrs.chinProjection === 'strong' && attrs.sideFullness === 'slim') {
        score += 12;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'positive',
          note: 'Tapered cheeks plus subtle chin length add clean vertical definition.',
        });
        whyParts.push(`creates vertical chin length (H÷W ${m.faceHeightToWidthRatio})`);
        ruleSignals.push('compact_face_lengthen');
      } else if (attrs.sideFullness === 'full') {
        score -= 11;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'caution',
          note: 'Full cheek density widens compact midfaces.',
        });
        disadvantages.unshift('Side fullness can visually shorten and widen compact proportions.');
        ruleSignals.push('compact_face_caution');
      }
    }

    if (traits.traits.has('long_face')) {
      if (attrs.chinProjection === 'minimal' && attrs.sideFullness !== 'slim') {
        score += 10;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'positive',
          note: 'Squared short chin length avoids adding extra vertical drop.',
        });
        whyParts.push(`avoids extra vertical length (H÷W ${m.faceHeightToWidthRatio})`);
        ruleSignals.push('long_face_balance');
      } else if (attrs.chinProjection === 'strong') {
        score -= 13;
        influences.push({
          metric: 'Height ÷ Width',
          value: String(m.faceHeightToWidthRatio),
          impact: 'caution',
          note: 'Pointed chin length exaggerates taller vertical proportions.',
        });
        disadvantages.unshift('Extra chin drop accentuates vertical elongation.');
        ruleSignals.push('long_face_caution');
      }
    }

    if (traits.traits.has('wide_jaw')) {
      if (attrs.effects.includes('soften')) {
        score += 9;
        influences.push({
          metric:
            angleOk && m.lowerFaceContourAngleDeg !== null
              ? 'Lower-face contour angle'
              : 'Jaw ÷ Cheek',
          value:
            angleOk && m.lowerFaceContourAngleDeg !== null
              ? `~${m.lowerFaceContourAngleDeg}°`
              : String(m.jawToCheekboneRatio),
          impact: 'positive',
          note: 'Softly rounded bottom lines temper pronounced jaw corners.',
        });
        whyParts.push(
          angleOk && m.lowerFaceContourAngleDeg !== null
            ? `softens jaw angles (~${m.lowerFaceContourAngleDeg}°)`
            : `softens a broad jawline (JW÷CB ${m.jawToCheekboneRatio})`
        );
        ruleSignals.push('wide_jaw_soften');
      } else if (attrs.sideFullness === 'full') {
        score -= 9;
        ruleSignals.push('wide_jaw_caution');
      }
    }

    if (traits.traits.has('narrow_chin') || traits.traits.has('wide_forehead')) {
      if (attrs.lengthCategory === 'full' || attrs.sideFullness === 'full') {
        score += 10;
        influences.push({
          metric: fhJawOk ? 'Forehead ÷ Jaw' : 'Jaw ÷ Cheek',
          value: fhJawOk ? String(m.foreheadToJawRatio) : String(m.jawToCheekboneRatio),
          impact: 'positive',
          note: 'Lower-jaw fullness builds counterweight beneath a wider brow or tapered chin.',
        });
        whyParts.push(
          fhJawOk
            ? `balances brow-to-jaw span (FH÷JW ${m.foreheadToJawRatio})`
            : `builds lower-third balance (JW÷CB ${m.jawToCheekboneRatio})`
        );
        ruleSignals.push('lower_third_balance');
      } else if (attrs.lengthCategory === 'stubble') {
        score -= 5;
      }
    }

    if (traits.traits.has('tall_lower_third') && attrs.chinProjection === 'strong') {
      score -= 8;
      influences.push({
        metric: 'Lower third',
        value: `${Math.round(m.verticalThirds.lower)}%`,
        impact: 'caution',
        note: 'Keeping chin length shorter helps maintain vertical third harmony.',
      });
      ruleSignals.push('tall_lower_third_caution');
    }

    const avoidedMatched = attrs.avoidForTraits.find(
      (t) =>
        traits.traits.has(t) &&
        !ruleSignals.some((r) => r.startsWith(`${t}_`))
    );
    if (avoidedMatched && !ruleSignals.some((r) => r.includes('caution'))) {
      ruleSignals.push(`avoid_trait_${avoidedMatched}`);
      influences.push({
        metric: 'Trim caution',
        value: avoidedMatched.replace('_', ' '),
        impact: 'caution',
        note: 'Listed as a proportion trade-off for this detected facial trait.',
      });
    }

    appendExcludedGuard(influences, traits.excludedGroups);
  } else {
    influences.push({
      metric: 'Reference mode',
      value: 'No portrait',
      impact: 'neutral',
      note: 'General grooming guidance ranked by your beard preference.',
    });
  }

  if (prefs.beardPreference !== 'open' && prefs.beardPreference !== 'clean') {
    if (attrs.lengthCategory === prefs.beardPreference) {
      score += 14;
      prefNotes.push(`Matches preferred ${prefs.beardPreference} beard length.`);
      ruleSignals.push('pref_beard_length_match');
    } else {
      score -= 15;
      prefNotes.push(`Different length than your ${prefs.beardPreference} preference (${attrs.lengthMm}).`);
    }
  } else if (prefs.beardPreference === 'clean') {
    if (attrs.lengthCategory === 'stubble') {
      score += 8;
      prefNotes.push('Closest low-profile option if you ever step up from clean-shaven.');
    } else {
      score -= 10;
      prefNotes.push('Listed strictly for reference since you selected clean-shaven.');
    }
  }

  if (prefs.maintenance !== 'any') {
    if (attrs.maintenance === prefs.maintenance) {
      score += 6;
      prefNotes.push(`Fits ${prefs.maintenance} grooming upkeep.`);
    } else if (
      (prefs.maintenance === 'low' && attrs.maintenance === 'high') ||
      (prefs.maintenance === 'high' && attrs.maintenance === 'low')
    ) {
      score -= 8;
    }
  }

  if (attrs.effects.includes(prefs.desiredAppearance)) {
    score += 7;
    prefNotes.push(`Supports goal: ${goalLabel(prefs.desiredAppearance)}.`);
  }

  const finalScore = analysis
    ? dampForConfidence(score, analysis)
    : Math.round(clamp(score, 26, 94));

  const whyItSuits = buildMeasurementExplanation(
    item.balanceEffect,
    analysis,
    affinity,
    item.bestFor,
    whyParts
  );

  return {
    entry: {
      category: 'beard',
      item,
      compatibilityScore: finalScore,
      rank: 0,
      matchTier: matchTierFromScore(finalScore),
      whyItSuits,
      influencedBy: influences.slice(0, 4),
      expectedEffect: `${attrs.jawEnhancement} Chin: ${attrs.chinCoverage} Cheeks: ${attrs.cheekCoverage}`,
      potentialDisadvantages: disadvantages.slice(0, 3),
      preferenceFitNotes: prefNotes,
      explanationMeta: {
        source: 'deterministic_rules_v1',
        ruleSignals,
      },
    },
    meta: {
      isPrimaryMatch: affinity?.isPrimaryMatch ?? false,
      bestAffinity: affinity?.bestAffinity ?? 0,
    },
  };
}

function rankList<T extends { id: string }, C extends 'hairstyle' | 'eyewear' | 'beard'>(
  items: RankedEntry<T, C>[]
): ScoredRecommendation<T, C>[] {
  return [...items]
    .sort((a, b) => {
      if (b.entry.compatibilityScore !== a.entry.compatibilityScore) {
        return b.entry.compatibilityScore - a.entry.compatibilityScore;
      }
      if (a.meta.isPrimaryMatch !== b.meta.isPrimaryMatch) {
        return a.meta.isPrimaryMatch ? -1 : 1;
      }
      if (b.meta.bestAffinity !== a.meta.bestAffinity) {
        return b.meta.bestAffinity - a.meta.bestAffinity;
      }
      const aCaution = a.entry.influencedBy.filter((i) => i.impact === 'caution').length;
      const bCaution = b.entry.influencedBy.filter((i) => i.impact === 'caution').length;
      if (aCaution !== bCaution) return aCaution - bCaution;

      const aPref = a.entry.preferenceFitNotes.filter(
        (n) =>
          n.startsWith('Matches') ||
          n.startsWith('Works') ||
          n.startsWith('Aligns') ||
          n.startsWith('Fits')
      ).length;
      const bPref = b.entry.preferenceFitNotes.filter(
        (n) =>
          n.startsWith('Matches') ||
          n.startsWith('Works') ||
          n.startsWith('Aligns') ||
          n.startsWith('Fits')
      ).length;
      if (bPref !== aPref) return bPref - aPref;

      return a.entry.item.id.localeCompare(b.entry.item.id);
    })
    .map(({ entry }, idx) => ({ ...entry, rank: idx + 1 }));
}

/* -------------------------------------------------------------------------- */
/*  Category Strategy Synthesizers                                            */
/* -------------------------------------------------------------------------- */

function buildHairstyleStrategy(
  traits: Set<FacialTrait>,
  analysis: FaceAnalysisResult | null,
  prefs: StylingPreferences,
  unreliable: Set<UnreliableMeasurementNote['id']>
): HairstyleStrategy {
  if (!analysis) {
    return {
      fringe: 'Analyze a portrait to receive tailored fringe placement based on your forehead third.',
      parting: 'Gentle off-center parts suit most profiles when aiming for effortless harmony.',
      volume: 'Balance crown height and cheek-level texture around your natural hair movement.',
      silhouette: 'Select your preferred hair length, texture, and upkeep to sort catalog cuts.',
    };
  }

  const m = analysis.measurements;
  const thirdsOk = !unreliable.has('vertical_thirds');
  const fringeDetails: string[] = [];
  if (thirdsOk) fringeDetails.push(`${Math.round(m.verticalThirds.upper)}% upper third`);
  if (traits.has('wide_forehead')) fringeDetails.push(`FH÷JW ${m.foreheadToJawRatio}`);
  if (traits.has('long_face')) fringeDetails.push(`H÷W ${m.faceHeightToWidthRatio}`);

  const fringe = traits.has('tall_upper_third') || traits.has('long_face') || traits.has('wide_forehead')
    ? `Light curtain or feathered brow-skimming fringe recommended to soften the upper third${fringeDetails.length > 0 ? ` (${fringeDetails.join(', ')})` : ''}.`
    : traits.has('compact_face')
      ? `Open forehead or diagonal side-swept pieces preferred over heavy straight-across bangs (keeps H÷W ${m.faceHeightToWidthRatio} visually open).`
      : 'Optional long cheek-grazing pieces work nicely without requiring heavy blunt bangs.';

  const parting = traits.has('wide_jaw') || traits.has('compact_face')
    ? 'Slight off-center or crisp side part introduces subtle asymmetry to break horizontal weight.'
    : traits.has('long_face')
      ? 'Centered or soft slight-offset part pairs best with sweeping side fringe to broaden temples.'
      : 'Flexible center or soft off-center part preserves balanced bilateral symmetry.';

  const volume = traits.has('compact_face')
    ? 'Focus lift gently at the crown while keeping ear-to-cheek sides lean and tapered.'
    : traits.has('long_face')
      ? 'Keep crown height restrained and concentrate gentle bend or texture around mid-ear to shoulder.'
      : traits.has('narrow_chin')
        ? 'Light volume below the cheekbone creates calm counterweight beside a tapered chin.'
        : 'Balanced airy texture through mid-lengths respects natural cheek-to-jaw proportions.';

  const silhouette =
    prefs.hairLength !== 'any'
      ? `Prioritizing ${prefs.hairLength} silhouettes tuned to ${goalLabel(prefs.desiredAppearance)}.`
      : traits.has('wide_jaw')
        ? 'Layered movement past the chin softens firm corner transitions smoothly.'
        : traits.has('long_face')
          ? 'Horizontal collarbone-to-shoulder baselines calm taller ratios.'
          : `Versatile tapered contours suited to ${goalLabel(prefs.desiredAppearance)}.`;

  return { fringe, parting, volume, silhouette };
}

function buildEyewearStrategy(
  traits: Set<FacialTrait>,
  analysis: FaceAnalysisResult | null,
  rankedFrames: ScoredRecommendation<EyewearRecommendation, 'eyewear'>[],
  unreliable: Set<UnreliableMeasurementNote['id']>
): EyewearStrategy {
  const recommendedShapes = (
    analysis
      ? rankedFrames.filter((r) => r.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD)
      : rankedFrames
  )
    .slice(0, 3)
    .map((r) => r.item.name);
  if (!analysis) {
    return {
      recommendedShapes,
      proportionRule: 'Aim for lens height that sits comfortably between brow arch and cheekbone peak.',
      widthBalance: 'Outer frame width should align closely with your zygomatic cheekbones.',
      bridgeGuidance: 'Choose nose pads for slender bridges or sculpted keyhole acetate for taller bridges.',
    };
  }

  const m = analysis.measurements;
  const thirdsOk = !unreliable.has('vertical_thirds');
  const proportionRule = traits.has('long_face')
    ? `Select medium-to-deep lenses (38–46 mm) to divide vertical length cleanly (H÷W ${m.faceHeightToWidthRatio}).`
    : traits.has('compact_face')
      ? `Choose moderate lens depth with crisp top edges to lend subtle structure (H÷W ${m.faceHeightToWidthRatio}).`
      : thirdsOk
        ? `Balanced medium lens depth aligns cleanly with your measured middle third (${Math.round(m.verticalThirds.middle)}%).`
        : 'Balanced medium lens depth keeps the frame proportional between brow and cheekbone.';

  const widthBalance = traits.has('narrow_brow')
    ? `Subtly wider upper corners (2–4 mm past cheekbones) help open narrow temples (FH÷CB ${m.foreheadToCheekboneRatio}).`
    : traits.has('wide_forehead')
      ? `Avoid wide protruding wings; align rims squarely with cheekbones to stay light above (FH÷JW ${m.foreheadToJawRatio}).`
      : `Match total temple-to-temple frame width closely to your outer cheekbone span.`;

  const bridgeGuidance = traits.has('wide_jaw')
    ? 'Slender metal or rounded acetate bridges soften angular contrast alongside jaw corners.'
    : 'A clean keyhole or adjustable pad bridge keeps lens centers aligned evenly with your pupils.';

  return { recommendedShapes, proportionRule, widthBalance, bridgeGuidance };
}

function buildBeardStrategy(
  traits: Set<FacialTrait>,
  analysis: FaceAnalysisResult | null,
  prefs: StylingPreferences,
  unreliable: Set<UnreliableMeasurementNote['id']>
): BeardStrategy {
  const angleOk =
    !unreliable.has('lower_face_contour_angle') &&
    !unreliable.has('jaw_width') &&
    !unreliable.has('cheekbone_width');
  const fhJawOk =
    !unreliable.has('forehead_width') &&
    !unreliable.has('jaw_width') &&
    !unreliable.has('cheekbone_width');
  const cleanShavenNote =
    prefs.beardPreference === 'clean'
      ? analysis
        ? `Clean-shaven wears cleanly with your measured lower-face contour angle${contourAngleText(analysis.measurements, angleOk)}. Keep skincare matte along the mandible to preserve natural bone-structure definition.`
        : 'Clean-shaven highlights natural jaw and chin lines directly; explore the ranked styles below only if you decide to grow facial hair later.'
      : undefined;

  if (!analysis) {
    return {
      recommendedDirection: 'Select a beard length preference to refine grooming styles and trim guidelines.',
      lengthRange: '3–12 mm depending on desired jaw structure',
      jawlineEnhancement: 'Define necklines roughly 1–2 cm above the Adam’s apple for clean contour separation.',
      chinAndCheekCoverage: 'Balance cheek fade height against chin projection based on your face shape.',
      cleanShavenNote,
    };
  }

  const m = analysis.measurements;
  if (traits.has('compact_face')) {
    return {
      recommendedDirection: 'Tapered sides with modest chin projection to lengthen compact contours.',
      lengthRange: '4–6 mm sides · 8–11 mm chin',
      jawlineEnhancement: `Carve clean diagonal cheek lines to sharpen a softer jaw curve${contourAngleText(m, angleOk)}.`,
      chinAndCheekCoverage: 'Keep outer cheeks trimmed leaner than the chin tip so width stays controlled.',
      cleanShavenNote,
    };
  }
  if (traits.has('long_face')) {
    return {
      recommendedDirection: 'Short uniform length with flat-trimmed chin base to preserve balanced height.',
      lengthRange: '4–8 mm uniform',
      jawlineEnhancement: `Square the lower baseline softly rather than pointing the chin (H÷W ${m.faceHeightToWidthRatio}).`,
      chinAndCheekCoverage: 'Maintain natural side density and keep chin drop minimal.',
      cleanShavenNote,
    };
  }
  if (traits.has('wide_forehead') || traits.has('narrow_chin')) {
    return {
      recommendedDirection: 'Slightly fuller lower-jaw coverage to balance a broader forehead or tapered chin.',
      lengthRange: '7–14 mm lower jaw · tapered upper cheek',
      jawlineEnhancement: fhJawOk
        ? `Adds calm visual counterweight to the lower third (FH÷JW ${m.foreheadToJawRatio}).`
        : 'Adds calm visual counterweight along the lower third.',
      chinAndCheekCoverage: 'Keep upper cheeks modest while leaving fuller length along jaw corners and chin.',
      cleanShavenNote,
    };
  }
  if (traits.has('wide_jaw')) {
    return {
      recommendedDirection: 'Softly rounded light beard or refined stubble to smooth crisp mandibular angles.',
      lengthRange: '3–8 mm',
      jawlineEnhancement: `Round outer corner fades gently with scissors rather than razor-sharp corners${contourAngleText(m, angleOk)}.`,
      chinAndCheekCoverage: 'Light even cheek coverage blended cleanly beneath the ear.',
      cleanShavenNote,
    };
  }

  return {
    recommendedDirection: 'Clean proportional stubble or uniform short trim highlighting natural symmetry.',
    lengthRange: '3–7 mm',
    jawlineEnhancement:
      !unreliable.has('jaw_width') && !unreliable.has('cheekbone_width')
        ? `Follow your existing jaw line cleanly without excessive cheek or chin bulk (JW÷CB ${m.jawToCheekboneRatio}).`
        : 'Follow your existing jaw line cleanly without excessive cheek or chin bulk.',
    chinAndCheekCoverage: 'Balanced cheek-to-chin density keeps vertical thirds steady.',
    cleanShavenNote,
  };
}

/* -------------------------------------------------------------------------- */
/*  Public Entrypoint                                                         */
/* -------------------------------------------------------------------------- */

export interface StylingCatalogOverride {
  eyewear?: EyewearRecommendation[];
  eyewearAttributes?: Record<string, EyewearAttributes>;
}

export function generatePersonalizedStylingPlan(
  analysis: FaceAnalysisResult | null | undefined,
  preferences: StylingPreferences = DEFAULT_STYLING_PREFERENCES,
  catalogOverride?: StylingCatalogOverride
): PersonalizedStylingPlan {
  const realAnalysis = analysis ?? null;
  const hasPrimaryShape = Boolean(realAnalysis?.primaryShape);
  const shapeAnalysis = hasPrimaryShape ? realAnalysis : null;
  const unreliable = getUnreliableSet(shapeAnalysis);
  const primaryShapeName = realAnalysis?.primaryShape
    ? FACE_SHAPE_MAP[realAnalysis.primaryShape].name
    : null;
  const traits: DerivedTraitProfile = shapeAnalysis
    ? extractFacialTraits(shapeAnalysis.measurements, unreliable)
    : { traits: new Set<FacialTrait>(), labels: ['Awaiting facial analysis'], excludedGroups: [] };

  const mode: PersonalizedStylingPlan['mode'] = !shapeAnalysis
    ? 'reference'
    : shapeAnalysis.confidenceLevel === 'borderline' || shapeAnalysis.pose.status === 'strong_turn'
      ? 'low_confidence'
      : 'personalized';

  const confidenceLabel = !realAnalysis
    ? 'Reference catalog'
    : !hasPrimaryShape
      ? 'Limited measurements · general guide'
      : mode === 'low_confidence'
        ? 'Borderline / cautious fit'
        : shapeAnalysis?.confidenceLevel === 'high'
          ? 'High shape-call confidence'
          : 'Moderate shape-call confidence';

  const confidenceNote = !realAnalysis
    ? 'Showing general styling profiles weighted strictly by your selected preferences. Analyze a front-facing portrait in the Detector Studio for real measurement-based ranking.'
    : !hasPrimaryShape
      ? 'Reliable measurements were too limited to assign a face shape, so this brief uses general styling profiles weighted by your preferences. Try a clearer, front-facing portrait for shape-specific ranking.'
      : mode === 'low_confidence'
        ? `Scores are conservatively damped because this portrait shows borderline shape separation or framing warnings (${realAnalysis.warnings[0] ?? 'close runner-up affinity'}). Treat top matches across both silhouettes as starting points.`
        : `Ranked deterministically from your real MediaPipe measurements (${realAnalysis.measurements.landmarksCount} landmarks, ${primaryShapeName}${realAnalysis.secondaryShape ? ` + ${FACE_SHAPE_MAP[realAnalysis.secondaryShape].name}` : ''}). Shape scores and compatibility indices express relative geometric compatibility, not probabilities or validated scientific accuracy.`;

  const eyewearCatalog = catalogOverride?.eyewear ?? EYEWEAR_RECOMMENDATIONS;
  const eyewearAttrsOverride = catalogOverride?.eyewearAttributes;

  const hairstyles = rankList(
    HAIRSTYLE_RECOMMENDATIONS.map((item) =>
      scoreHairstyle(item, shapeAnalysis, traits, preferences, unreliable)
    )
  );
  const eyewear = rankList(
    eyewearCatalog.map((item) =>
      scoreEyewear(item, shapeAnalysis, traits, preferences, unreliable, eyewearAttrsOverride)
    )
  );
  const beards = rankList(
    BEARD_RECOMMENDATIONS.map((item) =>
      scoreBeard(item, shapeAnalysis, traits, preferences, unreliable)
    )
  );

  // Styles to approach with care: items below the Good-fit threshold or flagged with caution
  const avoidHairstyles = shapeAnalysis
    ? [...hairstyles]
        .reverse()
        .filter(
          (s) =>
            s.compatibilityScore < RECOMMENDED_SCORE_THRESHOLD ||
            s.explanationMeta.ruleSignals.some((r) => r.includes('caution'))
        )
        .slice(0, 2)
    : [];
  const avoidEyewear = shapeAnalysis
    ? [...eyewear]
        .reverse()
        .filter(
          (s) =>
            s.compatibilityScore < RECOMMENDED_SCORE_THRESHOLD ||
            s.influencedBy.some((inf) => inf.impact === 'caution')
        )
        .slice(0, 2)
    : [];
  const avoidBeards = shapeAnalysis
    ? [...beards]
        .reverse()
        .filter(
          (s) =>
            s.compatibilityScore < RECOMMENDED_SCORE_THRESHOLD ||
            s.influencedBy.some((inf) => inf.impact === 'caution')
        )
        .slice(0, 2)
    : [];

  return {
    mode,
    generatedAt: Date.now(),
    confidenceLabel,
    confidenceNote,
    goalSummary: `Tuned to ${goalLabel(preferences.desiredAppearance)}.`,
    traitFlags: traits.labels,
    hairstyles,
    hairstylesByLength: {
      short: hairstyles.filter((h) => h.item.length === 'Short'),
      medium: hairstyles.filter((h) => h.item.length === 'Medium'),
      long: hairstyles.filter((h) => h.item.length === 'Long'),
    },
    avoidHairstyles,
    hairstyleStrategy: buildHairstyleStrategy(traits.traits, shapeAnalysis, preferences, unreliable),
    eyewear,
    avoidEyewear,
    eyewearStrategy: buildEyewearStrategy(traits.traits, shapeAnalysis, eyewear, unreliable),
    beards,
    avoidBeards,
    beardStrategy: buildBeardStrategy(traits.traits, shapeAnalysis, preferences, unreliable),
    futureLlmContext: {
      hasRealAnalysis: Boolean(realAnalysis),
      ratios: realAnalysis
        ? {
            faceHeightToWidth: realAnalysis.measurements.faceHeightToWidthRatio,
            foreheadToCheekbone: realAnalysis.measurements.foreheadToCheekboneRatio,
            jawToCheekbone: realAnalysis.measurements.jawToCheekboneRatio,
            foreheadToJaw: realAnalysis.measurements.foreheadToJawRatio,
            lowerFaceContourAngleDeg: realAnalysis.measurements.lowerFaceContourAngleDeg,
            thirds: { ...realAnalysis.measurements.verticalThirds },
          }
        : null,
      primaryShape: realAnalysis?.primaryShape ?? null,
      secondaryShape: realAnalysis?.secondaryShape ?? null,
      preferences: { ...preferences },
    },
  };
}
