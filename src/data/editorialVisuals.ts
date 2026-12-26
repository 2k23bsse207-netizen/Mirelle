import type { FaceShapeId } from '@/types/styling';

/**
 * Modular temporary editorial art-direction plates for Mirelle.
 * Original photographic assets in `/public/images/*` and `/src/data/assets.ts`
 * remain untouched so they can be restored cleanly at any time by swapping paths here.
 */
export const EDITORIAL_PLATES = {
  heroBust: {
    src: '/editorial/mirelle_hero_bust_plate_1797882342637.jpg',
    alt: 'Matte porcelain sculptural bust framed in soft natural daylight for facial proportion mapping',
    objectPosition: '54% 38%',
  },
  /** Theme-locked 16:9 hero plates: sculptural bust + monogram, ribbon and orbital backdrop. */
  heroAtelier: {
    light: {
      src: '/editorial/mirelle_hero_atelier_plate_light.jpg',
      alt: 'Porcelain sculptural bust in warm daylight with champagne drafting arc, M monogram and silk ribbons',
    },
    dark: {
      src: '/editorial/mirelle_hero_atelier_plate_dark.jpg',
      alt: 'Porcelain sculptural bust under bronze light with glowing drafting arc, M monogram and dark silk ribbons',
    },
  },
  analysisRelief: {
    src: '/editorial/mirelle_analysis_plaster_relief_1797882343356.jpg',
    alt: 'Architectural plaster study bust showing brow, cheekbone, and jawline lighting planes',
    objectPosition: '52% 40%',
  },
  hairLookbook: {
    src: '/editorial/mirelle_hair_editorial_study_1797882343052.jpg',
    alt: 'Fine-art monochrome ink and graphite editorial hair study on warm cotton paper',
    objectPosition: '50% 42%',
  },
  opticalStill: {
    src: '/editorial/mirelle_optical_frame_still_1797882345348.jpg',
    alt: 'Matte forest-charcoal acetate eyeglasses with brushed bronze hinges resting on pale limestone',
    objectPosition: '52% 48%',
  },
  groomingStudy: {
    src: '/editorial/mirelle_grooming_sculptural_study_1797882344822.jpg',
    alt: 'Minimalist monochrome charcoal illustration of a sculpted jawline and neck contour',
    objectPosition: '48% 45%',
  },
  privacyStill: {
    src: '/editorial/privacy_ondevice_analysis_1798118869963.jpg',
    alt: 'Front-facing editorial portrait with delicate champagne-bronze facial contour lines and landmark points representing private on-device facial analysis',
    objectPosition: '50% 34%',
  },
  hairAtelier: {
    src: '/editorial/style_hair_atelier_43_1798110776267.jpg',
    alt: 'Editorial studio portrait showcasing naturally layered collarbone brunette hair and soft curtain bangs in diffused daylight',
    objectPosition: '52% 28%',
  },
  glassesAtelier: {
    src: '/editorial/style_glasses_atelier_43_1798110776191.jpg',
    alt: 'Editorial studio portrait wearing slim espresso tortoiseshell and brushed bronze optical frames by a sunlit window',
    objectPosition: '52% 28%',
  },
  groomingAtelier: {
    src: '/editorial/style_grooming_atelier_43_1798110777521.jpg',
    alt: 'Editorial studio portrait featuring a neatly sculpted short boxed beard and clean tapered haircut in natural window light',
    objectPosition: '56% 26%',
  },
  stepCuration: {
    src: '/editorial/step_styling_curation_43_1798110777953.jpg',
    alt: 'Minimalist still life on travertine stone with matte charcoal eyeglasses, tortoiseshell comb, folded linen, and ceramic vessel',
    objectPosition: '50% 56%',
  },
  privacyMemory: {
    src: '/editorial/privacy_user_control_1798118870421.jpg',
    alt: 'Person reviewing their own front-facing portrait in a sunlit minimalist studio, representing personal photo control and privacy',
    objectPosition: '52% 48%',
  },
  porcelainStudy: {
    src: '/editorial/privacy_porcelain_portrait_1798108189712.jpg',
    alt: 'Matte porcelain bust with fine champagne-gold facial proportion drafting lines on a warm plaster ground',
    objectPosition: '50% 40%',
  },
} as const;

export interface ShapeProportionMetrics {
  forehead: number;
  cheekbones: number;
  jawline: number;
  verticalRatio: number;
  hairlineNote: string;
  keyCue: string;
}

/**
 * Relative geometric guide widths (0–100 scale, strictly educational reference values
 * derived from classical portraiture proportions — never fabricated user scan results).
 */
export const SHAPE_PROPORTION_GUIDE: Record<FaceShapeId, ShapeProportionMetrics> = {
  oval: {
    forehead: 78,
    cheekbones: 86,
    jawline: 70,
    verticalRatio: 90,
    hairlineNote: 'Softly arched hairline',
    keyCue: 'Balanced length exceeds cheekbone span by roughly a third.',
  },
  round: {
    forehead: 78,
    cheekbones: 92,
    jawline: 78,
    verticalRatio: 66,
    hairlineNote: 'Curved, even hairline',
    keyCue: 'Vertical height and midface width measure nearly equal.',
  },
  square: {
    forehead: 86,
    cheekbones: 86,
    jawline: 84,
    verticalRatio: 70,
    hairlineNote: 'Straight horizontal hairline',
    keyCue: 'Temples, cheeks, and crisp jaw corners align vertically.',
  },
  heart: {
    forehead: 92,
    cheekbones: 84,
    jawline: 52,
    verticalRatio: 80,
    hairlineNote: 'Wide brow or gentle peak',
    keyCue: 'Broad upper third tapers steadily toward a narrow chin.',
  },
  diamond: {
    forehead: 62,
    cheekbones: 96,
    jawline: 58,
    verticalRatio: 86,
    hairlineNote: 'Slender arched hairline',
    keyCue: 'Prominent high cheekbones stand clearly wider than brow and jaw.',
  },
  oblong: {
    forehead: 72,
    cheekbones: 74,
    jawline: 68,
    verticalRatio: 98,
    hairlineNote: 'Calm high hairline',
    keyCue: 'Extended vertical column with even lateral alignment.',
  },
};

export interface HairEditorialSpec {
  volumeZone: string;
  parting: string;
  finish: string;
  maintenance: string;
  balanceTarget: string;
}

export const HAIRSTYLE_EDITORIAL_SPECS: Record<string, HairEditorialSpec> = {
  'collarbone-layered-lob': {
    volumeZone: 'Mid-cheek to collarbone',
    parting: 'Soft center or off-center',
    finish: 'Airy internal bend',
    maintenance: 'Trim every 8–10 weeks',
    balanceTarget: 'Opens tight lateral jawlines',
  },
  'curtain-bangs-waves': {
    volumeZone: 'Cheekbone hollow & lower wave',
    parting: 'Balanced center part',
    finish: 'Brushed natural movement',
    maintenance: 'Fringe dust every 4–5 weeks',
    balanceTarget: 'Shortens tall forehead planes',
  },
  'french-chin-bob': {
    volumeZone: 'Jawline perimeter',
    parting: 'Feather fringe / subtle part',
    finish: 'Undone French texture',
    maintenance: 'Trim every 6–8 weeks',
    balanceTarget: 'Adds horizontal poise to narrow chins',
  },
  'long-internal-layers': {
    volumeZone: 'Below the chin line',
    parting: 'Long vertical fall',
    finish: 'Sleek feathered taper',
    maintenance: 'Trim every 10–12 weeks',
    balanceTarget: 'Draws eye gently downward',
  },
  'textured-side-crop': {
    volumeZone: 'Upper front crown',
    parting: 'Asymmetric side sweep',
    finish: 'Matte finger-shaped lift',
    maintenance: 'Taper refresh every 3–4 weeks',
    balanceTarget: 'Creates clean diagonal elevation',
  },
  'shoulder-blunt-wave': {
    volumeZone: 'Ear to shoulder edge',
    parting: 'Soft middle or slight shift',
    finish: 'Structured S-curve bend',
    maintenance: 'Trim every 8 weeks',
    balanceTarget: 'Widens narrow mid-to-lower frames',
  },
  'swept-pixie-taper': {
    volumeZone: 'Diagonal temple fringe',
    parting: 'Deep directional sweep',
    finish: 'Weightless sculpted nape',
    maintenance: 'Shape every 4–6 weeks',
    balanceTarget: 'Spotlights cheekbones and neckline',
  },
  'low-tucked-chignon': {
    volumeZone: 'Soft nape knot + tendrils',
    parting: 'Relaxed middle seam',
    finish: 'Polished satin low hold',
    maintenance: 'Minimal heat styling',
    balanceTarget: 'Clears jaw while softening cheeks',
  },
};

export interface EyewearEditorialSpec {
  lensRatio: string;
  material: string;
  rimWeight: string;
  templeProfile: string;
  stylingCue: string;
}

export const EYEWEAR_EDITORIAL_SPECS: Record<string, EyewearEditorialSpec> = {
  'structured-rectangle': {
    lensRatio: '52–18–145 mm · Wide horizontal',
    material: 'Hand-milled matte acetate',
    rimWeight: 'Medium architectural rim',
    templeProfile: 'Straight tapered arm',
    stylingCue: 'Counterbalances rounded cheek fullness with crisp top lines.',
  },
  'slim-round-wire': {
    lensRatio: '48–21–145 mm · Balanced circle',
    material: 'Brushed beta-titanium wire',
    rimWeight: 'Ultra-fine profile',
    templeProfile: 'Slender swan-tip arm',
    stylingCue: 'Softens defined jaw corners without obscuring cheekbones.',
  },
  'soft-cat-eye': {
    lensRatio: '51–19–142 mm · Gentle outer lift',
    material: 'Carved warm-toned acetate',
    rimWeight: 'Sculpted brow sweep',
    templeProfile: 'Elevated corner hinge',
    stylingCue: 'Lifts outer eye focus and subtly broadens upper temples.',
  },
  'classic-browline': {
    lensRatio: '50–20–145 mm · Upper-weighted',
    material: 'Acetate brow + thin metal rim',
    rimWeight: 'Pronounced top rail',
    templeProfile: 'Riveted classic hinge',
    stylingCue: 'Anchors the brow line to balance narrow upper thirds.',
  },
  'tailored-aviator': {
    lensRatio: '54–17–145 mm · Soft teardrop',
    material: 'Lightweight brushed alloy',
    rimWeight: 'Minimalist double-bridge',
    templeProfile: 'Fine curved drop tip',
    stylingCue: 'Brings lower-cheek warmth to tapered chins and strong brows.',
  },
  'hex-geometric': {
    lensRatio: '49–20–144 mm · Faceted edge',
    material: 'Thin beveled titanium',
    rimWeight: 'Delicate angular line',
    templeProfile: 'Crisp chamfered arm',
    stylingCue: 'Introduces quiet structural contrast without heavy visual weight.',
  },
};

export interface BeardEditorialSpec {
  guardLength: string;
  cheekLine: string;
  neckLine: string;
  cadence: string;
  sculptingNote: string;
}

export const BEARD_EDITORIAL_SPECS: Record<string, BeardEditorialSpec> = {
  'short-boxed-stubble': {
    guardLength: '3 – 5 mm uniform',
    cheekLine: 'High natural arc',
    neckLine: 'Two fingers above throat',
    cadence: 'Tidy every 3–4 days',
    sculptingNote: 'Traces existing bone structure cleanly with zero added bulk.',
  },
  'angular-tailored-beard': {
    guardLength: '5 mm sides → 10 mm chin',
    cheekLine: 'Crisp descending diagonal',
    neckLine: 'Sharp undercut contour',
    cadence: 'Sculpt weekly',
    sculptingNote: 'Adds subtle vertical projection to soften curved jaw arcs.',
  },
  'rounded-chin-taper': {
    guardLength: '4 mm cheeks → 8 mm jaw',
    cheekLine: 'Soft feathered transition',
    neckLine: 'Curved natural taper',
    cadence: 'Scissor-shape every 5 days',
    sculptingNote: 'Calms hard jaw corners with gently blended rounded edges.',
  },
  'fuller-lower-jaw': {
    guardLength: '6 mm cheeks → 12 mm lower jaw',
    cheekLine: 'Moderate straight slope',
    neckLine: 'Low anchored base line',
    cadence: 'Shape every 5–7 days',
    sculptingNote: 'Builds visual weight around slender chins to balance wider brows.',
  },
  'side-balanced-trim': {
    guardLength: '6 – 8 mm even sides',
    cheekLine: 'Natural full cheek',
    neckLine: 'Level horizontal chin base',
    cadence: 'Trim every 4–5 days',
    sculptingNote: 'Frames cheeks without elongating already tall facial ratios.',
  },
};
