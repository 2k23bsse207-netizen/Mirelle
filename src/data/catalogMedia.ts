import type { FaceShapeId } from '@/types/styling';

export interface CatalogMediaEntry {
  src: string;
  alt: string;
  objectPosition?: string;
  fallbackSrc?: string;
  sourceKind: 'studio-editorial' | 'cc0-photo' | 'generated-studio';
  caption?: string;
}

export const FACE_SHAPE_MEDIA: Record<FaceShapeId, CatalogMediaEntry> = {
  oval: {
    src: '/images/male_shape_oval.jpg',
    alt: 'Front-facing male studio portrait demonstrating an oval face shape with balanced width and gently rounded jaw',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
    caption: 'Balanced oval proportion study',
  },
  round: {
    src: '/images/male_shape_round.jpg',
    alt: 'Front-facing male studio portrait demonstrating a round face shape with fuller cheeks and softly curved jaw',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
    caption: 'Soft curved round proportion study',
  },
  square: {
    src: '/images/male_shape_square.jpg',
    alt: 'Front-facing male studio portrait demonstrating a square face shape with defined angular jawline and even forehead',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
    caption: 'Structured square proportion study',
  },
  heart: {
    src: '/images/male_shape_heart.jpg',
    alt: 'Front-facing male studio portrait demonstrating a heart face shape with broader forehead tapering to a narrower chin',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
    caption: 'Tapering heart proportion study',
  },
  diamond: {
    src: '/images/male_shape_diamond.jpg',
    alt: 'Front-facing male studio portrait demonstrating a diamond face shape with prominent cheekbones and narrower brow and chin',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
    caption: 'Cheekbone-led diamond proportion study',
  },
  oblong: {
    src: '/images/male_shape_oblong.jpg',
    alt: 'Front-facing male studio portrait demonstrating an oblong face shape with elongated vertical proportion and balanced sides',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
    caption: 'Elongated oblong proportion study',
  },
};

export const HAIRSTYLE_MEDIA: Record<string, CatalogMediaEntry> = {
  'collarbone-layered-lob': {
    src: '/images/hairstyle_editorial_bob_1797877638087.jpg',
    alt: 'Editorial studio portrait showing a collarbone layered lob haircut',
    objectPosition: '50% 20%',
    sourceKind: 'studio-editorial',
  },
  'curtain-bangs-waves': {
    src: '/images/hairstyle_editorial_waves_1797877640358.jpg',
    alt: 'Editorial studio portrait showing curtain bangs paired with long soft waves',
    objectPosition: '50% 20%',
    sourceKind: 'studio-editorial',
  },
  'french-chin-bob': {
    src: '/images/campaign_hair_french_bob_1797878911336.jpg',
    alt: 'Editorial portrait showing a soft jaw-skimming French chin bob with wispy fringe',
    objectPosition: '50% 20%',
    sourceKind: 'studio-editorial',
  },
  'long-internal-layers': {
    src: '/images/catalog/hairstyles/long-internal-layers.jpg',
    alt: 'Studio portrait showing long feathered chestnut hair layers beginning beneath the chin',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
  'textured-side-crop': {
    src: '/images/catalog/hairstyles/textured-side-crop.jpg',
    alt: 'Studio portrait showing a short textured side-part men’s haircut with directional front lift',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
  'shoulder-blunt-wave': {
    src: '/images/campaign_hair_curls_editorial_1797878912495.jpg',
    alt: 'Editorial portrait showing shoulder-width textured S-waves and soft curls',
    objectPosition: '50% 20%',
    sourceKind: 'studio-editorial',
  },
  'swept-pixie-taper': {
    src: '/images/catalog/hairstyles/swept-pixie-taper.jpg',
    alt: 'Studio portrait showing a tapered swept pixie haircut with side-swept top layers',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
  'low-tucked-chignon': {
    src: '/images/hero_editorial_portrait_1797877636778.jpg',
    alt: 'Editorial portrait showing a loose low tucked chignon updo with soft tendrils',
    objectPosition: '50% 20%',
    sourceKind: 'studio-editorial',
  },
  'french-textured-crop': {
    src: '/images/catalog/hairstyles/french-textured-crop.jpg',
    alt: 'Studio portrait showing a men’s French crop haircut with tapered sides and choppy blunt fringe',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
  'classic-taper-cut': {
    src: '/images/catalog/hairstyles/classic-taper-cut.jpg',
    alt: 'Studio portrait showing a classic scissor-blended tapered men’s haircut',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
  'defined-coily-taper': {
    src: '/images/catalog/hairstyles/defined-coily-taper.jpg',
    alt: 'Studio portrait showing defined natural coils sculpted into a balanced tapered silhouette',
    objectPosition: '50% 22%',
    sourceKind: 'cc0-photo',
  },
  'modern-quiff-part': {
    src: '/images/catalog/hairstyles/modern-quiff-part.jpg',
    alt: 'Studio portrait showing a tailored men’s quiff brushed softly upward away from the forehead',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
  'layered-wolf-shag': {
    src: '/editorial/style_hair_atelier_43_1798110776267.jpg',
    alt: 'Studio portrait showing a modern layered wolf shag haircut with feathered movement',
    objectPosition: '50% 22%',
    sourceKind: 'studio-editorial',
  },
  'swept-flow-medium': {
    src: '/images/catalog/hairstyles/swept-flow-medium.jpg',
    alt: 'Studio portrait showing medium curtain flow hair parted gently near the center and tucked back',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
  'soft-butterfly-layers': {
    src: '/images/catalog/hairstyles/soft-butterfly-layers.jpg',
    alt: 'Studio portrait showing a butterfly layered haircut with outward cheek-framing pieces',
    objectPosition: '50% 18%',
    sourceKind: 'generated-studio',
  },
};

export const EYEWEAR_MEDIA: Record<string, CatalogMediaEntry> = {
  'structured-rectangle': {
    src: '/images/catalog/eyewear/structured-rectangle.jpg',
    alt: 'Studio portrait wearing structured dark rectangular acetate optical eyeglasses',
    objectPosition: '50% 24%',
    sourceKind: 'cc0-photo',
  },
  'slim-round-wire': {
    src: '/images/eyewear_bronze_frames_1797877639685.jpg',
    alt: 'Still-life photograph of slim brushed bronze round wire optical frames',
    objectPosition: '50% 50%',
    sourceKind: 'studio-editorial',
  },
  'soft-cat-eye': {
    src: '/images/catalog/eyewear/soft-cat-eye.jpg',
    alt: 'Studio still-life photograph of dark espresso acetate cat-eye optical eyeglasses on travertine stone',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
  'classic-browline': {
    src: '/images/catalog/eyewear/classic-browline.jpg',
    alt: 'Studio still-life photograph of weighted tortoiseshell browline optical eyeglasses with gold lower wire',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
  'tailored-aviator': {
    src: '/images/catalog/eyewear/tailored-aviator.jpg',
    alt: 'Studio still-life photograph of slim brushed bronze optical aviator eyeglasses on travertine stone',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
  'hex-geometric': {
    src: '/images/catalog/eyewear/hex-geometric.jpg',
    alt: 'Studio still-life photograph of minimalist champagne-gold geometric hexagonal optical eyeglasses',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
  'classic-square': {
    src: '/editorial/mirelle_optical_frame_still_1797882345348.jpg',
    alt: 'Editorial still-life photograph of classic square optical eyeglasses',
    objectPosition: '50% 50%',
    sourceKind: 'studio-editorial',
  },
  'soft-oval': {
    src: '/images/eyewear_acetate_tortoise_1797877638955.jpg',
    alt: 'Still-life photograph of soft oval tortoiseshell acetate optical eyeglasses',
    objectPosition: '50% 50%',
    sourceKind: 'studio-editorial',
  },
  'sculpted-butterfly': {
    src: '/images/catalog/eyewear/sculpted-butterfly.jpg',
    alt: 'Studio still-life photograph of warm amber tortoiseshell sculpted butterfly optical eyeglasses',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
  'crystal-transparent': {
    src: '/images/catalog/eyewear/crystal-transparent.jpg',
    alt: 'Studio still-life photograph of translucent champagne crystal acetate panto optical eyeglasses',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
  'oversized-frame': {
    src: '/images/catalog/eyewear/oversized-frame.jpg',
    alt: 'Studio still-life photograph of dark charcoal-tortoise oversized square editorial optical frames',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
  'rimless-minimalist': {
    src: '/images/catalog/eyewear/rimless-minimalist.jpg',
    alt: 'Studio still-life photograph of minimalist drilled-lens rimless titanium optical eyeglasses',
    objectPosition: '50% 50%',
    sourceKind: 'generated-studio',
  },
};

export const BEARD_MEDIA: Record<string, CatalogMediaEntry> = {
  'short-boxed-stubble': {
    src: '/editorial/style_grooming_atelier_43_1798110777521.jpg',
    alt: 'Editorial studio portrait showing short boxed stubble with crisp neckline',
    objectPosition: '50% 22%',
    sourceKind: 'studio-editorial',
  },
  'angular-tailored-beard': {
    src: '/images/catalog/beards/angular-tailored-beard.jpg',
    alt: 'Studio portrait showing an angular tailored beard with tapered cheeks and sculpted chin length',
    objectPosition: '50% 22%',
    sourceKind: 'generated-studio',
  },
  'rounded-chin-taper': {
    src: '/images/catalog/beards/rounded-chin-taper.jpg',
    alt: 'Studio portrait showing a rounded light beard with soft curved lower perimeter',
    objectPosition: '50% 22%',
    sourceKind: 'generated-studio',
  },
  'fuller-lower-jaw': {
    src: '/images/catalog/beards/fuller-lower-jaw.jpg',
    alt: 'Studio portrait showing a fuller jawline-anchoring beard in warm studio light',
    objectPosition: '50% 26%',
    sourceKind: 'cc0-photo',
  },
  'side-balanced-trim': {
    src: '/images/campaign_mens_grooming_1797878915243.jpg',
    alt: 'Editorial portrait showing a uniform short full beard with natural cheek balance',
    objectPosition: '50% 22%',
    sourceKind: 'studio-editorial',
  },
};

export function getCatalogMedia(
  category: 'hairstyle' | 'eyewear' | 'beard',
  id: string
): CatalogMediaEntry | null {
  if (category === 'hairstyle') return HAIRSTYLE_MEDIA[id] ?? null;
  if (category === 'eyewear') return EYEWEAR_MEDIA[id] ?? null;
  return BEARD_MEDIA[id] ?? null;
}
