import {
  BEARD_DENSITY_OPTIONS,
  FRAME_FINISH_OPTIONS,
  FRAME_WIDTH_OPTIONS,
  FRINGE_OPTIONS,
  HAIR_TEXTURE_OPTIONS,
  NECKLINE_OPTIONS,
  PARTING_OPTIONS,
} from '@/data/tryOnPresets';
import type {
  TryOnCategory,
  TryOnFramingHints,
  TryOnModifiers,
  TryOnPreset,
} from '@/types/styling';

function lookupOption<T extends { id: string; promptText: string }>(
  list: T[],
  id: string | undefined
): string {
  if (!id) return '';
  const match = list.find((item) => item.id === id);
  return match?.promptText ?? '';
}

function buildFramingNote(hints: TryOnFramingHints | undefined): string {
  if (!hints) return '';
  const details: string[] = [];

  if (
    typeof hints.faceWidthFraction === 'number' &&
    typeof hints.faceHeightFraction === 'number'
  ) {
    const wPct = Math.round(hints.faceWidthFraction * 100);
    const hPct = Math.round(hints.faceHeightFraction * 100);
    details.push(
      `The subject’s face occupies approximately ${wPct}% of frame width and ${hPct}% of frame height.`
    );
  }
  if (typeof hints.rollDeg === 'number' && Math.abs(hints.rollDeg) > 1.5) {
    details.push(
      `Match the subject’s slight natural head tilt of roughly ${hints.rollDeg.toFixed(1)}° so the edited geometry stays physically aligned.`
    );
  }
  if (hints.lightingStatus && hints.lightingStatus !== 'optimal') {
    const lightingMap: Record<NonNullable<TryOnFramingHints['lightingStatus']>, string> = {
      optimal: '',
      dim: 'Match the portrait’s soft dim ambient lighting and natural shadows.',
      bright: 'Match the portrait’s bright ambient illumination and soft highlights.',
      uneven: 'Match the directional left/right light falloff already present on the subject’s face.',
      unavailable: '',
    };
    if (lightingMap[hints.lightingStatus]) {
      details.push(lightingMap[hints.lightingStatus]);
    }
  }
  if (hints.faceHeightToWidthRatio && hints.faceShape) {
    details.push(
      `Preserve the subject’s true ${hints.faceShape} facial structure and height-to-width ratio (${hints.faceHeightToWidthRatio.toFixed(2)}) without slimming, widening, or reshaping the skull or jaw.`
    );
  }

  return details.join(' ');
}

function buildModifierLines(category: TryOnCategory, modifiers: TryOnModifiers): string[] {
  const lines: string[] = [];

  if (category === 'hairstyle') {
    const fringe = lookupOption(FRINGE_OPTIONS, modifiers.fringe);
    const parting = lookupOption(PARTING_OPTIONS, modifiers.parting);
    const texture = lookupOption(HAIR_TEXTURE_OPTIONS, modifiers.hairTexture);
    if (fringe) lines.push(fringe);
    if (parting) lines.push(parting);
    if (texture) lines.push(texture);
  } else if (category === 'beard') {
    const density = lookupOption(BEARD_DENSITY_OPTIONS, modifiers.beardDensity);
    const neckline = lookupOption(NECKLINE_OPTIONS, modifiers.neckline);
    if (density) lines.push(density);
    if (neckline) lines.push(neckline);
  } else if (category === 'eyewear') {
    const width = lookupOption(FRAME_WIDTH_OPTIONS, modifiers.frameWidth);
    const finish = lookupOption(FRAME_FINISH_OPTIONS, modifiers.frameFinish);
    if (width) lines.push(width);
    if (finish) lines.push(finish);
  }

  return lines;
}

/**
 * Constructs an identity-preserving, photorealistic editorial editing prompt
 * strictly from allowlisted preset IDs, modifiers, and optional numerical framing hints.
 * Never accepts free-form untrusted client text.
 */
export function buildTryOnPrompt(params: {
  category: TryOnCategory;
  preset: TryOnPreset;
  modifiers: TryOnModifiers;
  framingHints?: TryOnFramingHints;
}): string {
  const { category, preset, modifiers, framingHints } = params;
  const modifierLines = buildModifierLines(category, modifiers);
  const framingNote = buildFramingNote(framingHints);

  const taskLine =
    category === 'hairstyle'
      ? `Edit this portrait photograph so the subject is wearing ${preset.promptDirective}.`
      : category === 'eyewear'
        ? `Edit this portrait photograph so the subject is wearing ${preset.promptDirective}.`
        : `Edit this portrait photograph so the subject has ${preset.promptDirective}.`;

  const sections = [
    taskLine,
    modifierLines.length > 0 ? `Styling specifications: ${modifierLines.join(' ')}` : '',
    `Identity & preservation constraints: ${preset.categoryGuardrail} Keep exact facial identity, age, ethnicity, eye spacing, nose shape, lip shape, skin texture with natural pores, expression, head pose, camera crop, framing, lighting direction, shadows, and original background completely intact. Do not apply beauty retouching, skin smoothing, studio relighting, or editorial filters.`,
    framingNote ? `Portrait alignment hints: ${framingNote}` : '',
    'Photographic realism: Output a single cohesive, natural photograph matching the original image resolution, grain, color temperature, lens depth-of-field, and compression. Avoid plastic textures, floating edges, warped ears, altered backgrounds, or duplicate glasses/hair artifacts.',
  ].filter(Boolean);

  return sections.join('\n\n');
}
