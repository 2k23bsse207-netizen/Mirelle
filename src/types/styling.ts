export type FaceShapeId =
  | 'oval'
  | 'round'
  | 'square'
  | 'heart'
  | 'diamond'
  | 'oblong';

export interface FaceShapeProfile {
  id: FaceShapeId;
  name: string;
  index: string;
  shortLine: string;
  description: string;
  keyTraits: string[];
  proportions: {
    lengthToWidth: string;
    foreheadVsJaw: string;
    cheekboneLine: string;
    jawContour: string;
  };
  stylingGoal: string;
  bestHairHighlights: string[];
  bestFrameShapes: string[];
  bestBeardStyles: string[];
}

export type HairLength = 'All' | 'Short' | 'Medium' | 'Long';

export type StyleDirection = 'all' | 'masculine' | 'feminine' | 'androgynous';

export type StyleAudience = 'men' | 'women';
export type StyleCategory = 'all' | StyleAudience;

export function matchesStyleCategory(
  categories: StyleAudience[],
  selected: StyleCategory
): boolean {
  return selected === 'all' || categories.includes(selected);
}

export function formatStyleCategoryLabel(categories: StyleAudience[]): string {
  const hasMen = categories.includes('men');
  const hasWomen = categories.includes('women');
  if (hasMen && hasWomen) return 'Unisex · Men & Women';
  if (hasMen) return 'Men';
  if (hasWomen) return 'Women';
  return 'All';
}

export interface HairstyleRecommendation {
  id: string;
  name: string;
  length: Exclude<HairLength, 'All'>;
  styleDirections: Array<Exclude<StyleDirection, 'all'>>;
  styleCategories: StyleAudience[];
  summary: string;
  whyItWorks: string;
  bestFor: FaceShapeId[];
  cautionFor: string;
  imageKey?: 'hairBob' | 'hairWaves' | 'hairFrenchBob' | 'hairCurls';
}

export type FrameShapeId =
  | 'rectangular'
  | 'square'
  | 'round'
  | 'oval'
  | 'cat-eye'
  | 'butterfly'
  | 'browline'
  | 'aviator'
  | 'geometric'
  | 'oversized'
  | 'transparent'
  | 'minimalist';

export interface EyewearFitDetails {
  frameWidth: string;
  lensDimensions: string;
  templeLength: string;
  rimThickness: string;
  visualWeight: 'Light' | 'Medium' | 'Bold';
  bestProportions: string;
  physicalFitNote: string;
}

export interface EyewearRecommendation {
  id: string;
  name: string;
  shape: FrameShapeId;
  styleDirections: Array<Exclude<StyleDirection, 'all'>>;
  styleCategories: StyleAudience[];
  summary: string;
  geometryNote: string;
  bestFor: FaceShapeId[];
  avoidFor: string;
  bridgeFit: string;
}

export interface BeardRecommendation {
  id: string;
  name: string;
  styleCategories: StyleAudience[];
  summary: string;
  balanceEffect: string;
  bestFor: FaceShapeId[];
  trimGuidance: string;
}

export type AnalysisOverlayMode = 'original' | 'landmarks' | 'measurements';

export interface NormalizedLandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export type AnalysisErrorCode =
  | 'no_face'
  | 'multiple_faces'
  | 'small_face'
  | 'partial_crop'
  | 'extreme_pose'
  | 'incomplete_landmarks'
  | 'unsupported_image'
  | 'unstable_capture'
  | 'model_error';

export interface LightingAssessment {
  meanLuma: number;
  leftRightDiff: number;
  status: 'optimal' | 'dim' | 'bright' | 'uneven' | 'unavailable';
  note: string;
}

export interface PoseAssessment {
  rollDeg: number;
  yawAsymmetry: number;
  /** Optional normalized nose-tip vertical ratio (low = chin up, high = chin down). */
  pitchRatio?: number;
  status: 'centered' | 'mild_tilt' | 'strong_turn';
  note: string;
}

export interface SharpnessAssessment {
  /** Discrete Laplacian variance inside the face region (higher = sharper). */
  score: number;
  status: 'sharp' | 'soft' | 'blurry' | 'unavailable';
  note: string;
}

export interface UnreliableMeasurementNote {
  id:
    | 'height_width'
    | 'forehead_width'
    | 'cheekbone_width'
    | 'jaw_width'
    | 'chin_taper'
    | 'lower_face_contour_angle'
    | 'vertical_thirds';
  label: string;
  reason: string;
}

export interface MeasurementReliability {
  overall: 'good' | 'limited' | 'low';
  landmarksComplete: boolean;
  cropStatus: 'clear' | 'tight' | 'partial';
  croppedEdges: Array<'top' | 'bottom' | 'left' | 'right'>;
  outOfFrameRatio: number;
  isSmallFace: boolean;
  sharpnessStatus: 'sharp' | 'soft' | 'blurry' | 'unavailable';
  unreliableMeasurements: UnreliableMeasurementNote[];
  summaryNote: string;
}

export interface FaceBoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface FacialMeasurementAnchors {
  foreheadTop: NormalizedLandmarkPoint;
  browCenter: NormalizedLandmarkPoint;
  noseBase: NormalizedLandmarkPoint;
  chin: NormalizedLandmarkPoint;
  foreheadLeft: NormalizedLandmarkPoint;
  foreheadRight: NormalizedLandmarkPoint;
  cheekLeft: NormalizedLandmarkPoint;
  cheekRight: NormalizedLandmarkPoint;
  jawLeft: NormalizedLandmarkPoint;
  jawRight: NormalizedLandmarkPoint;
  chinLeft: NormalizedLandmarkPoint;
  chinRight: NormalizedLandmarkPoint;
}

export interface FacialMeasurements {
  /**
   * Landmark #10 (upper forehead mesh boundary, below the scalp hairline — not
   * a hairline landmark) to #152 (chin apex) ÷ fixed bizygomatic span #234–#454.
   */
  faceHeightToWidthRatio: number;
  /** Fixed frontotemporal span #54–#284 (below the hairline) ÷ fixed cheek span #234–#454. */
  foreheadToCheekboneRatio: number;
  /** Jaw contour span #172–#397 ÷ fixed bizygomatic span #234–#454. */
  jawToCheekboneRatio: number;
  /**
   * Fixed forehead span ÷ jaw contour span. Algebraically equal to
   * foreheadToCheekboneRatio ÷ jawToCheekboneRatio (apart from rounding), so
   * these three width ratios are correlated rather than independent.
   */
  foreheadToJawRatio: number;
  /** Lower chin-base span #149–#378 ÷ jaw contour span #172–#397. */
  chinTaperRatio: number;
  /**
   * Bilateral mean angle cheek (#234/#454) → jaw contour corner (#172/#397) →
   * chin apex (#152), in degrees. This is a lower-face contour angle, not a
   * clinical gonial angle; null when geometry is degenerate/unavailable.
   */
  lowerFaceContourAngleDeg: number | null;
  /**
   * Percentage breakdown summing to ~100 from upper-forehead landmark #10
   * (below the scalp hairline) → glabella #9 → nose base #2 → chin #152.
   */
  verticalThirds: {
    upper: number;
    middle: number;
    lower: number;
  };
  /** Lower face height (#2 → #152) ÷ upper forehead section (#10 → #9, not hairline-to-brow). */
  lowerToUpperRatio: number;
  /** Normalized 0–100 bar lengths scaled relative to the widest horizontal plane / reference span. */
  normalizedBars: {
    forehead: number;
    cheekbones: number;
    jawline: number;
    faceHeight: number;
  };
  landmarksCount: number;
  anchors: FacialMeasurementAnchors;
}

export interface ShapeScoreBreakdown {
  shapeId: FaceShapeId;
  /**
   * Relative geometric compatibility score (0–100) against this shape
   * prototype. Not a probability; scores do not sum to 100.
   */
  score: number;
  /** Weighted distance in feature space (lower is closer). */
  distance: number;
  reasons: string[];
}

export interface FaceResolutionMetrics {
  originalImageWidth: number;
  originalImageHeight: number;
  /** Actual canvas dimensions passed to MediaPipe (downscaled to a max side of 1024). */
  inferenceWidth: number;
  inferenceHeight: number;
  /** Face bounding box in original image pixels, kept for reference and overlays. */
  originalFaceBox: FaceBoundingBox;
  /** Face bounding box in inference-canvas pixels — the detail MediaPipe actually saw. */
  effectiveFaceBox: FaceBoundingBox;
}

export interface CaptureMetricSpread {
  heightToWidth: number;
  foreheadToCheek: number;
  jawToCheek: number;
  chinTaper: number;
  contourAngleDeg: number | null;
}

export interface CaptureStabilitySummary {
  source: 'camera' | 'upload';
  framesCaptured: number;
  framesAccepted: number;
  framesRejected: number;
  rejectionReasons: string[];
  /** Fraction of accepted frames whose individual leading shape matches the majority/winner (0–1). */
  frameAgreementRatio: number;
  /** Distinct primary shapes predicted across accepted frames. */
  distinctShapes: FaceShapeId[];
  /** Max − min range across accepted frames for each weighted ratio. */
  metricSpread: CaptureMetricSpread;
  status: 'reliable' | 'borderline' | 'single_frame';
  /** Original frame index (in the capture burst) selected as the analyzed anchor frame. */
  anchorFrameIndex?: number;
  /** Flags close-up framing where 2D lens perspective distortion rises. */
  perspectiveRisk: 'normal' | 'close_up';
  /** Normalized face height ÷ frame height on the primary analyzed frame. */
  frameFaceHeightRatio: number;
  /** Persisted note if the user manually bypassed a live-guidance warning. */
  manualOverrideWarning?: string;
  /** Actionable plain-language summary of capture reliability. */
  note: string;
}

export interface FaceAnalysisResult {
  analyzedAt: number;
  engine: string;
  delegate: 'GPU' | 'CPU';
  imageWidth: number;
  imageHeight: number;
  faceBox: FaceBoundingBox;
  faceResolution: FaceResolutionMetrics;
  landmarks: NormalizedLandmarkPoint[];
  measurements: FacialMeasurements;
  primaryShape: FaceShapeId | null;
  secondaryShape: FaceShapeId | null;
  confidenceLevel: 'high' | 'moderate' | 'borderline';
  /**
   * Evidence-confidence index (24–95) for the shape call, aligned to
   * confidenceLevel bands. Not a probability; see CONFIDENCE_SCORE_BANDS.
   */
  confidenceScore: number;
  summary: string;
  classificationReasons: string[];
  limitations: string[];
  shapeScores: ShapeScoreBreakdown[];
  lighting: LightingAssessment;
  pose: PoseAssessment;
  sharpness?: SharpnessAssessment;
  reliability?: MeasurementReliability;
  captureStability?: CaptureStabilitySummary;
  warnings: string[];
}

export interface UploadedPhotoState {
  previewUrl: string;
  fileName: string;
  width: number;
  height: number;
  sizeBytes: number;
  source: 'upload' | 'camera';
  mimeType: string;
  /**
   * Camera captures only: extra frames grabbed during a short burst after the
   * initial frame, used to select the sharpest anchor frame and stabilize
   * measurements via median combination. Uploads omit this and use single-frame analysis.
   */
  analysisFrameUrls?: string[];
  analysis?: FaceAnalysisResult | null;
}

/* -------------------------------------------------------------------------- */
/*  Phase 2: Personalized Styling Preferences & Recommendation Engine Types   */
/* -------------------------------------------------------------------------- */

export type HairLengthPreference = 'any' | 'short' | 'medium' | 'long';
export type HairTexturePreference = 'any' | 'straight' | 'wavy' | 'curly' | 'coily';
export type MaintenancePreference = 'any' | 'low' | 'moderate' | 'high';
export type DesiredAppearancePreference =
  | 'balanced'
  | 'elongate'
  | 'soften'
  | 'sharpen'
  | 'widen';
export type BeardPreference = 'open' | 'clean' | 'stubble' | 'short' | 'full';

export interface StylingPreferences {
  styleDirection: StyleDirection;
  hairLength: HairLengthPreference;
  hairTexture: HairTexturePreference;
  maintenance: MaintenancePreference;
  desiredAppearance: DesiredAppearancePreference;
  beardPreference: BeardPreference;
}

export const DEFAULT_STYLING_PREFERENCES: StylingPreferences = {
  styleDirection: 'all',
  hairLength: 'any',
  hairTexture: 'any',
  maintenance: 'any',
  desiredAppearance: 'balanced',
  beardPreference: 'open',
};

export type VisualEffectTag =
  | 'balanced'
  | 'elongate'
  | 'soften'
  | 'sharpen'
  | 'widen';

export type RecommendationCategory = 'hairstyle' | 'eyewear' | 'beard';

export interface HairstyleAttributes {
  textures: Array<Exclude<HairTexturePreference, 'any'>>;
  maintenance: Exclude<MaintenancePreference, 'any'>;
  effects: VisualEffectTag[];
  hasFringe: boolean;
  crownLift: 'low' | 'moderate' | 'high';
  sideVolume: 'slim' | 'balanced' | 'full';
  jawVolume: 'none' | 'light' | 'strong';
  fringeGuidance: string;
  partingGuidance: string;
  volumeGuidance: string;
  silhouetteGuidance: string;
  potentialDisadvantages: string[];
  avoidForTraits: Array<
    'long_face' | 'compact_face' | 'wide_jaw' | 'wide_forehead' | 'narrow_brow' | 'narrow_chin'
  >;
}

export interface EyewearAttributes {
  widthProfile: 'compact' | 'balanced' | 'slightly-wider';
  lensDepth: 'shallow' | 'medium' | 'deep';
  angularity: 'soft' | 'balanced' | 'angular';
  upperWeight: 'light' | 'balanced' | 'heavy';
  effects: VisualEffectTag[];
  proportionGuidance: string;
  widthBalanceGuidance: string;
  fit: EyewearFitDetails;
  potentialDisadvantages: string[];
  avoidForTraits: Array<
    'long_face' | 'compact_face' | 'wide_jaw' | 'wide_forehead' | 'narrow_brow' | 'narrow_chin'
  >;
}

export interface BeardAttributes {
  lengthCategory: Exclude<BeardPreference, 'open' | 'clean'>;
  lengthMm: string;
  maintenance: Exclude<MaintenancePreference, 'any'>;
  effects: VisualEffectTag[];
  jawEnhancement: string;
  chinCoverage: string;
  cheekCoverage: string;
  chinProjection: 'minimal' | 'moderate' | 'strong';
  sideFullness: 'slim' | 'balanced' | 'full';
  potentialDisadvantages: string[];
  avoidForTraits: Array<
    'long_face' | 'compact_face' | 'wide_jaw' | 'wide_forehead' | 'narrow_brow' | 'narrow_chin'
  >;
}

export interface RecommendationInfluence {
  metric: string;
  value: string;
  impact: 'positive' | 'neutral' | 'caution';
  note: string;
}

export type MatchTier =
  | 'Strong fit'
  | 'Good fit'
  | 'Consider with care'
  | 'Less suited';

export interface ScoredRecommendation<
  T,
  C extends RecommendationCategory = RecommendationCategory,
> {
  category: C;
  item: T;
  /** Deterministic rule-based compatibility index (20–98). Not a validated probability. */
  compatibilityScore: number;
  rank: number;
  matchTier: MatchTier;
  whyItSuits: string;
  influencedBy: RecommendationInfluence[];
  expectedEffect: string;
  potentialDisadvantages: string[];
  preferenceFitNotes: string[];
  /** Explicit extension point for a future LLM natural-language phrasing layer (geometry-only, never images). */
  explanationMeta: {
    source: 'deterministic_rules_v1';
    ruleSignals: string[];
  };
}

export interface HairstyleStrategy {
  fringe: string;
  parting: string;
  volume: string;
  silhouette: string;
}

export interface EyewearStrategy {
  recommendedShapes: string[];
  proportionRule: string;
  widthBalance: string;
  bridgeGuidance: string;
}

export interface BeardStrategy {
  recommendedDirection: string;
  lengthRange: string;
  jawlineEnhancement: string;
  chinAndCheekCoverage: string;
  cleanShavenNote?: string;
}

export interface PersonalizedStylingPlan {
  mode: 'personalized' | 'low_confidence' | 'reference';
  generatedAt: number;
  confidenceLabel: string;
  confidenceNote: string;
  goalSummary: string;
  traitFlags: string[];
  hairstyles: ScoredRecommendation<HairstyleRecommendation, 'hairstyle'>[];
  hairstylesByLength: {
    short: ScoredRecommendation<HairstyleRecommendation, 'hairstyle'>[];
    medium: ScoredRecommendation<HairstyleRecommendation, 'hairstyle'>[];
    long: ScoredRecommendation<HairstyleRecommendation, 'hairstyle'>[];
  };
  avoidHairstyles: ScoredRecommendation<HairstyleRecommendation, 'hairstyle'>[];
  hairstyleStrategy: HairstyleStrategy;
  eyewear: ScoredRecommendation<EyewearRecommendation, 'eyewear'>[];
  avoidEyewear: ScoredRecommendation<EyewearRecommendation, 'eyewear'>[];
  eyewearStrategy: EyewearStrategy;
  beards: ScoredRecommendation<BeardRecommendation, 'beard'>[];
  avoidBeards: ScoredRecommendation<BeardRecommendation, 'beard'>[];
  beardStrategy: BeardStrategy;
  /** Privacy-safe non-image numerical summary suitable for optional future LLM explanation APIs. */
  futureLlmContext: {
    hasRealAnalysis: boolean;
    ratios: {
      faceHeightToWidth: number;
      foreheadToCheekbone: number;
      jawToCheekbone: number;
      foreheadToJaw: number;
      lowerFaceContourAngleDeg: number | null;
      thirds: { upper: number; middle: number; lower: number };
    } | null;
    primaryShape: FaceShapeId | null;
    secondaryShape: FaceShapeId | null;
    preferences: StylingPreferences;
  };
}

/* -------------------------------------------------------------------------- */
/*  Phase 3: Virtual Try-On Studio Types                                      */
/* -------------------------------------------------------------------------- */

export type TryOnCategory = RecommendationCategory;

export type TryOnFringeModifier = 'default' | 'none' | 'curtain' | 'wispy' | 'side-swept';
export type TryOnPartingModifier = 'default' | 'center' | 'side-left' | 'side-right' | 'brushed-back';
export type TryOnHairTextureModifier = 'match-photo' | 'straight' | 'wavy' | 'curly' | 'coily';

export type TryOnBeardDensityModifier = 'natural' | 'light' | 'medium' | 'full';
export type TryOnNecklineModifier = 'soft' | 'crisp';

export type TryOnFrameWidthModifier = 'compact' | 'balanced' | 'slightly-wider';
export type TryOnFrameFinishModifier = 'tortoise' | 'espresso-acetate' | 'brushed-gold' | 'matte-black' | 'translucent-champagne';

export interface TryOnModifiers {
  fringe?: TryOnFringeModifier;
  parting?: TryOnPartingModifier;
  hairTexture?: TryOnHairTextureModifier;
  beardDensity?: TryOnBeardDensityModifier;
  neckline?: TryOnNecklineModifier;
  frameWidth?: TryOnFrameWidthModifier;
  frameFinish?: TryOnFrameFinishModifier;
}

export interface TryOnPreset {
  id: string;
  category: TryOnCategory;
  name: string;
  shortLabel: string;
  description: string;
  styleCategories: StyleAudience[];
  /** True when the preset maps directly to a Phase 2 recommendation catalog ID. */
  linkedToCatalog: boolean;
  /** Optional Phase 2 badge text (e.g. length band, frame shape, beard length). */
  metaLabel: string;
  /** Concise editing prompt directive describing the physical change accurately. */
  promptDirective: string;
  /** Guardrails to reduce distortion of facial identity and background. */
  categoryGuardrail: string;
}

export interface TryOnFramingHints {
  faceShape?: FaceShapeId;
  faceHeightToWidthRatio?: number;
  rollDeg?: number;
  lightingStatus?: LightingAssessment['status'];
  poseStatus?: PoseAssessment['status'];
  faceWidthFraction?: number;
  faceHeightFraction?: number;
}

export interface TryOnRequestPayload {
  /** Base64-encoded image bytes (without data: URL prefix). */
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  category: TryOnCategory;
  styleId: string;
  modifiers?: TryOnModifiers;
  /** Explicit user consent acknowledging one-time external provider processing. */
  consent: boolean;
  /** Optional non-image numeric framing context derived locally by MediaPipe. */
  framingHints?: TryOnFramingHints;
}

export interface TryOnProviderStatus {
  configured: boolean;
  provider: string;
  model: string;
  maxBytes: number;
  acceptedMimeTypes: Array<'image/jpeg' | 'image/png' | 'image/webp'>;
  retentionPolicy: string;
  estimatedCostUsd: string;
  reason?: string;
}

export interface TryOnSuccessResponse {
  ok: true;
  imageDataUrl: string;
  mimeType: string;
  provider: string;
  model: string;
  styleId: string;
  category: TryOnCategory;
  processingMs: number;
  notice: string;
}

export interface TryOnErrorResponse {
  ok: false;
  code:
    | 'PROVIDER_NOT_CONFIGURED'
    | 'CONSENT_REQUIRED'
    | 'INVALID_REQUEST'
    | 'UNSUPPORTED_MEDIA'
    | 'IMAGE_TOO_LARGE'
    | 'RATE_LIMITED'
    | 'SAFETY_BLOCKED'
    | 'UPSTREAM_ERROR'
    | 'TIMEOUT';
  error: string;
  retryable: boolean;
}

