import { FaceShapeProfile } from '../types/styling';

export const FACE_SHAPES: FaceShapeProfile[] = [
  {
    id: 'oval',
    name: 'Oval',
    index: '01',
    shortLine: 'Balanced vertical length with gently rounded contours.',
    description:
      'An oval face is slightly longer than it is wide, with cheekbones forming the widest plane and a forehead that tapers smoothly toward a softly curved chin.',
    keyTraits: [
      'Face length exceeds cheekbone width by roughly one-third',
      'Forehead sits marginally wider than the lower jawline',
      'No pronounced corners along the hairline or jaw angle',
    ],
    proportions: {
      lengthToWidth: '1.35 – 1.50',
      foreheadVsJaw: 'Slightly wider forehead',
      cheekboneLine: 'Widest point, gently arched',
      jawContour: 'Smooth, softly tapered curve',
    },
    stylingGoal:
      'Preserve natural vertical harmony rather than artificially elongating or widening the silhouette.',
    bestHairHighlights: ['Collarbone layered lob', 'Soft center-part waves', 'Textured crop'],
    bestFrameShapes: ['Rectangular', 'Cat-Eye', 'Geometric'],
    bestBeardStyles: ['Short boxed stubble', 'Tailored full beard'],
  },
  {
    id: 'round',
    name: 'Round',
    index: '02',
    shortLine: 'Equal length and width with soft, curved cheek volume.',
    description:
      'Round faces exhibit nearly equal height and width across the midface. Cheeks feel plush and curved, and the jawline carries a gentle arc with minimal angularity.',
    keyTraits: [
      'Face height and cheekbone span measure closely',
      'Fullness concentrates around the outer cheek plane',
      'Chin and jawline follow an uninterrupted circular curve',
    ],
    proportions: {
      lengthToWidth: '1.00 – 1.15',
      foreheadVsJaw: 'Balanced, gently curved',
      cheekboneLine: 'Full and softly rounded',
      jawContour: 'Minimal corner definition',
    },
    stylingGoal:
      'Introduce subtle vertical length and crisp architectural lines to complement soft natural curves.',
    bestHairHighlights: ['Long face-framing layers', 'Side-swept lob', 'Volume at the crown'],
    bestFrameShapes: ['Rectangular', 'Browline', 'Geometric'],
    bestBeardStyles: ['Extended goatee', 'Angular short beard'],
  },
  {
    id: 'square',
    name: 'Square',
    index: '03',
    shortLine: 'Strong, balanced width across forehead, cheeks, and jaw.',
    description:
      'A square silhouette is defined by straight lateral sides and a horizontal jawline whose corners align vertically beneath the temples and outer cheekbones.',
    keyTraits: [
      'Forehead, cheekbones, and jaw share nearly identical width',
      'Jaw angle turns decisively below the ear',
      'Flat or subtly squared hairline anchors the upper third',
    ],
    proportions: {
      lengthToWidth: '1.00 – 1.18',
      foreheadVsJaw: 'Equal width',
      cheekboneLine: 'Aligned vertically with jaw',
      jawContour: 'Crisp, defined horizontal corner',
    },
    stylingGoal:
      'Soften prominent horizontal planes with movement, airy layers, or gently curved contours.',
    bestHairHighlights: ['Curtain bangs with waves', 'Layered collarbone shag', 'Textured taper'],
    bestFrameShapes: ['Round', 'Aviator', 'Cat-Eye'],
    bestBeardStyles: ['Rounded stubble', 'Slightly longer chin taper'],
  },
  {
    id: 'heart',
    name: 'Heart',
    index: '04',
    shortLine: 'Wider brow and temples narrowing toward a delicate chin.',
    description:
      'Heart-shaped faces carry visual emphasis in the upper third, broadening across the forehead and cheekbones before tapering gracefully to a narrow, defined chin.',
    keyTraits: [
      'Forehead represents the widest horizontal dimension',
      'Cheekbones sit high and taper inward rapidly',
      'Chin comes to a refined, comparatively narrow point',
    ],
    proportions: {
      lengthToWidth: '1.15 – 1.32',
      foreheadVsJaw: 'Noticeably wider forehead',
      cheekboneLine: 'High-set and prominent',
      jawContour: 'Fine, tapered chin point',
    },
    stylingGoal:
      'Create gentle visual fullness near the jawline while keeping temple volume light and open.',
    bestHairHighlights: ['Chin-skimming soft bob', 'Deep side part', 'Shoulder waves with volume below jaw'],
    bestFrameShapes: ['Round', 'Aviator', 'Geometric'],
    bestBeardStyles: ['Fuller jaw-level beard', 'Heavy balanced stubble'],
  },
  {
    id: 'diamond',
    name: 'Diamond',
    index: '05',
    shortLine: 'Prominent cheekbones paired with a slender brow and chin.',
    description:
      'Diamond proportions place maximum width cleanly at the midface. Both the forehead and jawline step inward symmetrically, emphasizing sculpted cheekbones.',
    keyTraits: [
      'Cheekbones are unmistakably the widest axis',
      'Narrow hairline and tapered chin mirror one another',
      'Angular transitions between midface and lower jaw',
    ],
    proportions: {
      lengthToWidth: '1.25 – 1.40',
      foreheadVsJaw: 'Both narrower than cheeks',
      cheekboneLine: 'High, sculptural widest plane',
      jawContour: 'Tapered and angular',
    },
    stylingGoal:
      'Bring quiet width to the upper brow and lower jaw while celebrating expressive cheekbones.',
    bestHairHighlights: ['Wispy fringe with mid-length cut', 'Tucked chin-length bob', 'Swept-back volume'],
    bestFrameShapes: ['Cat-Eye', 'Browline', 'Round'],
    bestBeardStyles: ['Full squared chin beard', 'Classic boxed beard'],
  },
  {
    id: 'oblong',
    name: 'Oblong',
    index: '06',
    shortLine: 'Elongated vertical proportion with even lateral alignment.',
    description:
      'Oblong (or rectangular) faces share the even side walls of oval and square profiles, stretched into a noticeably longer vertical ratio between hairline and chin.',
    keyTraits: [
      'Vertical face length clearly dominates horizontal width',
      'Cheekbones and temples align in a calm vertical column',
      'Higher forehead or elongated lower third common',
    ],
    proportions: {
      lengthToWidth: '1.50 – 1.65',
      foreheadVsJaw: 'Even, vertically elongated',
      cheekboneLine: 'Narrow and balanced',
      jawContour: 'Softly squared or elongated curve',
    },
    stylingGoal:
      'Introduce gentle horizontal breadth across the cheeks and temple zone to balance vertical height.',
    bestHairHighlights: ['Full curtain bangs', 'Textured shoulder-width waves', 'Mid-length blunt bob'],
    bestFrameShapes: ['Browline', 'Aviator', 'Rectangular'],
    bestBeardStyles: ['Short side-full beard', 'Low-profile uniform stubble'],
  },
];

export const FACE_SHAPE_MAP = Object.fromEntries(
  FACE_SHAPES.map((shape) => [shape.id, shape])
) as Record<FaceShapeProfile['id'], FaceShapeProfile>;
