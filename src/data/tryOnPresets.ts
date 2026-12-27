import {
  BEARD_ATTRIBUTES,
  BEARD_RECOMMENDATIONS,
  EYEWEAR_RECOMMENDATIONS,
  HAIRSTYLE_RECOMMENDATIONS,
} from '@/data/recommendations';
import type {
  TryOnBeardDensityModifier,
  TryOnCategory,
  TryOnFrameFinishModifier,
  TryOnFrameWidthModifier,
  TryOnFringeModifier,
  TryOnHairTextureModifier,
  TryOnNecklineModifier,
  TryOnPartingModifier,
  TryOnPreset,
} from '@/types/styling';

const HAIRSTYLE_DIRECTIVES: Record<string, string> = {
  'collarbone-layered-lob':
    'a polished collarbone-length layered lob with soft internal layering ending just above the collarbone, subtle natural lift at the crown, and airy movement grazing around the jawline',
  'curtain-bangs-waves':
    'relaxed long waves starting below the cheekbone paired with center-parted sweeping curtain bangs that frame the temples and soften the upper forehead',
  'french-chin-bob':
    'a chic jaw-skimming French chin bob with softly feathered ends and a light, airy brow-grazing fringe adding delicate horizontal balance across the lower third',
  'long-internal-layers':
    'long feathered hair with smooth internal layers beginning underneath the chin, creating calm elongated vertical lines and minimal side bulk',
  'textured-side-crop':
    'a tailored short back and sides crop with crisp temple tapering and subtle directional height swept diagonally across the top',
  'shoulder-blunt-wave':
    'a shoulder-length even-perimeter cut styled with gentle S-bend waves beginning around ear level for balanced lateral fullness',
  'swept-pixie-taper':
    'a refined tapered pixie cut with a close-cropped nape and elongated top layers swept diagonally across the brow, exposing the cheekbones cleanly',
  'low-tucked-chignon':
    'a softly knotted low chignon updo resting at the nape of the neck with gentle natural fullness at the crown and two delicate loose tendrils framing the outer cheekbones',
  'french-textured-crop':
    'a tailored French crop haircut with neatly tapered short sides and choppy matte texture brushed forward into a soft blunt fringe across the upper forehead',
  'classic-taper-cut':
    'a classic scissor-tapered short haircut blending smoothly around the ears and nape with understated natural length and soft texture across the crown',
  'defined-coily-taper':
    'a sculpted short coily tapered cut with defined natural coils rounded cleanly above neatly faded temples and nape',
  'modern-quiff-part':
    'a tailored medium-length quiff haircut brushed softly upward and back from the forehead with neat graduated sides and controlled natural matte texture',
  'layered-wolf-shag':
    'a modern medium wolf shag haircut with choppy textured crown layers, feathered cheek-grazing pieces, and relaxed ends flipping gently around the collar',
  'swept-flow-medium':
    'a relaxed medium-length curtain flow haircut parted loosely near the center and tucked softly behind the ears with natural movement',
  'soft-butterfly-layers':
    'a long butterfly layered haircut with shorter face-framing wing layers sweeping outward near the cheekbones cascading into full relaxed waves',
};

const EYEWEAR_DIRECTIVES: Record<string, string> = {
  'structured-rectangle':
    'minimalist structured rectangular optical eyeglasses with a clean horizontal top rail, crisp slightly rounded corners, shallow-to-medium clear lenses, and realistic nose bridge seating',
  'slim-round-wire':
    'slim architectural round optical eyeglasses with minimalist circular clear lenses, refined slender rims, adjustable nose pads, and subtle natural lens reflections',
  'soft-cat-eye':
    'refined modern cat-eye optical eyeglasses with a subtle upward lift at the outer brow corners (understated, never theatrical), clear prescription-style lenses, and sculpted bridge fit',
  'classic-browline':
    'classic weighted browline optical eyeglasses combining a structured upper brow bar with delicate exposed thin lower metal wire rims and clear lenses',
  'tailored-aviator':
    'tailored optical aviator eyeglasses with a softly tapered teardrop-leaning silhouette proportioned for everyday wear, clear lenses, and a slender bridge bar',
  'hex-geometric':
    'understated muted geometric (softly hexagonal/octagonal) optical eyeglasses with slender architectural rims, clear lenses, and balanced temple alignment',
  'classic-square':
    'classic balanced square optical eyeglasses with even-height squared clear lenses, softly eased outer corners, and refined medium-weight acetate rims',
  'soft-oval':
    'delicate soft oval optical eyeglasses with smooth horizontally elliptical clear lenses, slim rims, and understated temple alignment',
  'sculpted-butterfly':
    'sculpted butterfly optical eyeglasses with gently flaring outer brow corners tapering smoothly into deeper rounded lower lenses, clear lenses, and refined acetate finish',
  'crystal-transparent':
    'crystal-clear transparent champagne acetate optical eyeglasses in a versatile rounded-square panto shape with whisper-light visual weight and clear lenses',
  'oversized-frame':
    'tasteful oversized editorial optical eyeglasses with generous lens height, clean architectural corners, balanced acetate rim thickness, and clear lenses',
  'rimless-minimalist':
    'featherlight rimless minimalist optical eyeglasses with drilled clear lenses mounted on slender titanium bridge and temples with adjustable nose pads',
};

const BEARD_DIRECTIVES: Record<string, string> = {
  'clean-shaven':
    'a cleanly shaven lower face and upper lip with natural skin texture, pores, tone, and subtle jaw shadowing matching the rest of the face (remove any existing beard or stubble naturally without over-smoothing skin)',
  'short-boxed-stubble':
    'short boxed stubble approximately 3–5 mm evenly trimmed across the cheeks, jawline, upper lip, and chin with a crisp natural cheek edge and clean neck line',
  'angular-tailored-beard':
    'an angular tailored short beard with tightly tapered 4–6 mm sides along the cheeks transitioning cleanly into slightly fuller 8–12 mm length along the chin for subtle vertical definition',
  'rounded-chin-taper':
    'a rounded light beard approximately 5–9 mm with softly blended cheek transitions and a gently curved lower perimeter along the jaw corners (no harsh square bottom edges)',
  'fuller-lower-jaw':
    'a well-groomed jawline-anchoring full beard approximately 10–16 mm with neat upper cheek edges and slightly fuller balanced density along the chin and lower jaw sides',
  'side-balanced-trim':
    'a uniform short full beard approximately 6–8 mm kept neatly level and straight underneath the chin with even natural fullness along the sides',
};

const HAIR_GUARDRAIL =
  'Only modify the hair on the head (cut, length, parting, fringe, and texture). Preserve the exact natural hairline position where compatible, natural hair color family unless texture highlights shift light slightly, ears, eyebrows, forehead proportions, eyes, nose, lips, skin tone, expression, neck, clothing, and background.';

const EYEWEAR_GUARDRAIL =
  'Only add realistically proportioned optical eyeglasses seated naturally on the nose bridge and resting symmetrically toward the ears. Keep lenses crystal-clear with very subtle, physically accurate environmental reflection so both eyes remain fully visible and unchanged. Do not alter hair, eyebrows, facial structure, skin texture, expression, lighting direction, clothing, or background.';

const BEARD_GUARDRAIL =
  'Only modify facial hair on the jaw, chin, cheeks, sideburns, and upper lip. Match the subject’s natural hair color and realistic follicular density with individual hair strands blending seamlessly into the skin. Keep upper cheekbones, eyes, nose, eyebrows, scalp hair, expression, age cues, skin tone, clothing, and background unchanged.';

export const HAIRSTYLE_TRYON_PRESETS: TryOnPreset[] = HAIRSTYLE_RECOMMENDATIONS.map((item) => ({
  id: item.id,
  category: 'hairstyle',
  name: item.name,
  shortLabel: item.name.replace(' & Long Waves', ' Waves'),
  description: item.summary,
  styleCategories: item.styleCategories,
  linkedToCatalog: true,
  metaLabel: item.length,
  promptDirective: HAIRSTYLE_DIRECTIVES[item.id] ?? item.summary,
  categoryGuardrail: HAIR_GUARDRAIL,
}));

export const EYEWEAR_TRYON_PRESETS: TryOnPreset[] = EYEWEAR_RECOMMENDATIONS.map((item) => ({
  id: item.id,
  category: 'eyewear',
  name: item.name,
  shortLabel: item.name,
  description: item.summary,
  styleCategories: item.styleCategories,
  linkedToCatalog: true,
  metaLabel: item.shape.replace('-', ' '),
  promptDirective: EYEWEAR_DIRECTIVES[item.id] ?? item.summary,
  categoryGuardrail: EYEWEAR_GUARDRAIL,
}));

export const BEARD_TRYON_PRESETS: TryOnPreset[] = [
  {
    id: 'clean-shaven',
    category: 'beard',
    name: 'Clean-Shaven Finish',
    shortLabel: 'Clean-Shaven',
    description:
      'Smoothly removes existing facial hair to reveal natural jawline planes, cheek contours, and chin proportion.',
    styleCategories: ['men', 'women'],
    linkedToCatalog: false,
    metaLabel: '0 mm',
    promptDirective: BEARD_DIRECTIVES['clean-shaven'],
    categoryGuardrail: BEARD_GUARDRAIL,
  },
  ...BEARD_RECOMMENDATIONS.map((item) => ({
    id: item.id,
    category: 'beard' as const,
    name: item.name,
    shortLabel: item.name,
    description: item.summary,
    styleCategories: item.styleCategories,
    linkedToCatalog: true,
    metaLabel: BEARD_ATTRIBUTES[item.id]?.lengthMm ?? 'Tailored',
    promptDirective: BEARD_DIRECTIVES[item.id] ?? item.summary,
    categoryGuardrail: BEARD_GUARDRAIL,
  })),
];

export const TRYON_PRESETS_BY_CATEGORY: Record<TryOnCategory, TryOnPreset[]> = {
  hairstyle: HAIRSTYLE_TRYON_PRESETS,
  eyewear: EYEWEAR_TRYON_PRESETS,
  beard: BEARD_TRYON_PRESETS,
};

export const ALL_TRYON_PRESETS: TryOnPreset[] = [
  ...HAIRSTYLE_TRYON_PRESETS,
  ...EYEWEAR_TRYON_PRESETS,
  ...BEARD_TRYON_PRESETS,
];

export function findTryOnPreset(
  category: TryOnCategory,
  styleId: string
): TryOnPreset | undefined {
  return TRYON_PRESETS_BY_CATEGORY[category].find((preset) => preset.id === styleId);
}

/* -------------------------------------------------------------------------- */
/*  Allowlisted Modifier Option Labels & Prompt Hints                         */
/* -------------------------------------------------------------------------- */

export const FRINGE_OPTIONS: Array<{
  id: TryOnFringeModifier;
  label: string;
  promptText: string;
}> = [
  { id: 'default', label: 'Cut default', promptText: '' },
  { id: 'none', label: 'No fringe', promptText: 'Style with an open forehead and no bangs or fringe.' },
  { id: 'curtain', label: 'Curtain', promptText: 'Include soft center-split curtain bangs sweeping past the temples.' },
  { id: 'wispy', label: 'Wispy', promptText: 'Include airy, feathered wispy brow-skimming bangs showing forehead light.' },
  { id: 'side-swept', label: 'Side-swept', promptText: 'Include diagonal side-swept fringe grazing toward one cheekbone.' },
];

export const PARTING_OPTIONS: Array<{
  id: TryOnPartingModifier;
  label: string;
  promptText: string;
}> = [
  { id: 'default', label: 'Cut default', promptText: '' },
  { id: 'center', label: 'Center part', promptText: 'Use a clean natural center parting.' },
  { id: 'side-left', label: 'Left part', promptText: 'Use a soft side parting on the viewer’s left side.' },
  { id: 'side-right', label: 'Right part', promptText: 'Use a soft side parting on the viewer’s right side.' },
  { id: 'brushed-back', label: 'Off face', promptText: 'Brush the front gently away from the forehead with minimal parting.' },
];

export const HAIR_TEXTURE_OPTIONS: Array<{
  id: TryOnHairTextureModifier;
  label: string;
  promptText: string;
}> = [
  { id: 'match-photo', label: 'Match photo', promptText: 'Preserve the subject’s natural hair texture visible in the original portrait.' },
  { id: 'straight', label: 'Straight', promptText: 'Render the style in smooth, natural straight hair with fine strand detail.' },
  { id: 'wavy', label: 'Wavy', promptText: 'Render the style in soft S-wave texture with relaxed movement.' },
  { id: 'curly', label: 'Curly', promptText: 'Render the style with defined, natural medium curls and soft volume.' },
  { id: 'coily', label: 'Coily', promptText: 'Render the style with rich, authentic coily texture and natural shrinkage silhouette.' },
];

export const BEARD_DENSITY_OPTIONS: Array<{
  id: TryOnBeardDensityModifier;
  label: string;
  promptText: string;
}> = [
  { id: 'natural', label: 'Natural', promptText: 'Use realistic, natural facial hair density matching the subject’s face.' },
  { id: 'light', label: 'Light', promptText: 'Keep coverage slightly lighter and airier with subtle skin peeking through.' },
  { id: 'medium', label: 'Medium', promptText: 'Use neat, balanced medium density without looking overly thick.' },
  { id: 'full', label: 'Full', promptText: 'Render healthy, cohesive full density while remaining neatly groomed.' },
];

export const NECKLINE_OPTIONS: Array<{
  id: TryOnNecklineModifier;
  label: string;
  promptText: string;
}> = [
  { id: 'soft', label: 'Soft taper', promptText: 'Fade the cheek and neck edges softly for an understated natural finish.' },
  { id: 'crisp', label: 'Crisp barbershop', promptText: 'Finish the cheek edge and neckline cleanly just above the Adam’s apple.' },
];

export const FRAME_WIDTH_OPTIONS: Array<{
  id: TryOnFrameWidthModifier;
  label: string;
  promptText: string;
}> = [
  { id: 'compact', label: 'Compact', promptText: 'Size the frame width snugly inside the outer cheekbone line.' },
  { id: 'balanced', label: 'Balanced', promptText: 'Align the outer frame hinges smoothly with the outer cheekbone width.' },
  { id: 'slightly-wider', label: 'Slightly wider', promptText: 'Allow the outer frame corners to extend delicately 2–4 mm beyond the cheekbones.' },
];

export const FRAME_FINISH_OPTIONS: Array<{
  id: TryOnFrameFinishModifier;
  label: string;
  promptText: string;
  swatch: string;
}> = [
  {
    id: 'espresso-acetate',
    label: 'Espresso',
    promptText: 'Craft the frame in refined deep espresso-dark acetate with a subtle satin polish.',
    swatch: 'var(--surface)',
  },
  {
    id: 'tortoise',
    label: 'Tortoise',
    promptText: 'Craft the frame in classic warm dark tortoise acetate with restrained amber veining.',
    swatch: 'var(--accent-deep)',
  },
  {
    id: 'brushed-gold',
    label: 'Brushed gold',
    promptText: 'Craft the frame in delicate brushed champagne-gold thin metal.',
    swatch: 'var(--accent)',
  },
  {
    id: 'matte-black',
    label: 'Charcoal',
    promptText: 'Craft the frame in thin matte forest-charcoal finish.',
    swatch: 'var(--text)',
  },
  {
    id: 'translucent-champagne',
    label: 'Champagne',
    promptText: 'Craft the frame in translucent warm champagne crystal acetate.',
    swatch: 'var(--accent)',
  },
];
