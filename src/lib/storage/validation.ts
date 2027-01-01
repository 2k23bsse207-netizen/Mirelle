import path from 'node:path';
import type {
  EyewearAttributes,
  FaceShapeId,
  FrameShapeId,
  StyleAudience,
  StyleDirection,
} from '@/types/styling';
import {
  ALL_FACE_SHAPES,
  ALL_FRAME_SHAPES,
  ALL_STYLE_AUDIENCES,
  ALL_STYLE_DIRECTIONS,
  DEFAULT_FITTING_CONFIG,
  DEFAULT_MATERIAL_CONFIG,
  STORAGE_LIMITS,
  type MaterialFinishPreset,
  type Model3DVersionRecord,
  type ModelApprovalStatus,
  type ModelFileMetadata,
  type ModelFittingConfig,
  type ModelMaterialConfig,
  type ProductCreateInput,
  type ProductSpecsRecord,
  type ProductUpdateInput,
  type PublicationStatus,
  type VariantInput,
  type VisualWeight,
} from './types';

export class ValidationError extends Error {
  public readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ValidationError';
    this.status = status;
  }
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const PUBLICATION_STATUSES: readonly PublicationStatus[] = [
  'draft',
  'published',
  'unpublished',
  'archived',
] as const;

const MODEL_STATUSES: readonly ModelApprovalStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
] as const;

const FINISH_PRESETS: readonly MaterialFinishPreset[] = [
  'original',
  'matte-acetate',
  'gloss-acetate',
  'brushed-metal',
  'translucent-acetate',
] as const;

const VISUAL_WEIGHTS: readonly VisualWeight[] = ['Light', 'Medium', 'Bold'] as const;

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72);
}

export function assertValidId(raw: string, label = 'ID'): string {
  const value = raw.trim();
  if (!value || value.length > 80 || !SLUG_REGEX.test(value)) {
    throw new ValidationError(
      `${label} must contain only lowercase letters, numbers, and single hyphens (max 80 chars).`
    );
  }
  return value;
}

export function assertValidSlug(raw: string): string {
  const value = sanitizeSlug(raw);
  if (!value || !SLUG_REGEX.test(value)) {
    throw new ValidationError('Slug must contain only lowercase letters, numbers, and hyphens.');
  }
  return value;
}

function asCleanString(value: unknown, maxLen: number, label: string, required = false): string {
  if (value === undefined || value === null) {
    if (required) throw new ValidationError(`${label} is required.`);
    return '';
  }
  if (typeof value !== 'string') {
    throw new ValidationError(`${label} must be text.`);
  }
  const trimmed = value.trim();
  if (required && !trimmed) {
    throw new ValidationError(`${label} cannot be empty.`);
  }
  if (trimmed.length > maxLen) {
    throw new ValidationError(`${label} exceeds maximum length of ${maxLen} characters.`);
  }
  return trimmed;
}

function asNullableString(value: unknown, maxLen: number, label: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new ValidationError(`${label} must be text.`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) {
    throw new ValidationError(`${label} exceeds maximum length of ${maxLen} characters.`);
  }
  return trimmed;
}

function asStringArray(value: unknown, maxItems: number, maxItemLen: number, label: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new ValidationError(`${label} must be a list.`);
  }
  const result: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== 'string') {
      throw new ValidationError(`${label} entries must be text.`);
    }
    const clean = entry.trim();
    if (!clean) continue;
    if (clean.length > maxItemLen) {
      throw new ValidationError(`${label} entries must be at most ${maxItemLen} characters.`);
    }
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
    if (result.length >= maxItems) break;
  }
  return result;
}

function asEnumArray<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
  required = false
): T[] {
  if (!Array.isArray(value)) {
    if (required) throw new ValidationError(`${label} must be a non-empty list.`);
    return [];
  }
  const allowedSet = new Set<string>(allowed);
  const out: T[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !allowedSet.has(item)) {
      throw new ValidationError(`Invalid ${label} value.`);
    }
    if (!out.includes(item as T)) out.push(item as T);
  }
  if (required && out.length === 0) {
    throw new ValidationError(`Select at least one value for ${label}.`);
  }
  return out;
}

export function assertPublicationStatus(value: unknown): PublicationStatus {
  if (typeof value !== 'string' || !PUBLICATION_STATUSES.includes(value as PublicationStatus)) {
    throw new ValidationError('Invalid publication status.');
  }
  return value as PublicationStatus;
}

export function assertModelStatus(value: unknown): ModelApprovalStatus {
  if (typeof value !== 'string' || !MODEL_STATUSES.includes(value as ModelApprovalStatus)) {
    throw new ValidationError('Invalid model status.');
  }
  return value as ModelApprovalStatus;
}

export function assertSafeHexColor(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !HEX_COLOR_REGEX.test(value.trim())) {
    throw new ValidationError(`${label} must be a 6-digit hex color (e.g. #2B241E).`);
  }
  return value.trim().toUpperCase();
}

export function assertSafeDisplayUrl(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith('/') && !raw.startsWith('//')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeOriginalFileName(raw: string): string {
  const base = path.basename(raw || 'upload');
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .slice(0, 120);
  return cleaned || 'upload';
}

function validateSpecsInput(raw: unknown): Partial<ProductSpecsRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: Partial<ProductSpecsRecord> = {};

  if ('frameWidth' in src) out.frameWidth = asNullableString(src.frameWidth, 100, 'Frame width');
  if ('lensDimensions' in src) out.lensDimensions = asNullableString(src.lensDimensions, 100, 'Lens dimensions');
  if ('templeLength' in src) out.templeLength = asNullableString(src.templeLength, 100, 'Temple length');
  if ('rimThickness' in src) out.rimThickness = asNullableString(src.rimThickness, 120, 'Rim thickness');
  if ('material' in src) out.material = asNullableString(src.material, 120, 'Material');
  if ('templeProfile' in src) out.templeProfile = asNullableString(src.templeProfile, 120, 'Temple profile');
  if ('bestProportions' in src) out.bestProportions = asNullableString(src.bestProportions, 220, 'Best proportions');
  if ('physicalFitNote' in src) out.physicalFitNote = asNullableString(src.physicalFitNote, 400, 'Physical fit note');
  if ('visualWeight' in src) {
    if (src.visualWeight === null || src.visualWeight === '') {
      out.visualWeight = null;
    } else if (
      typeof src.visualWeight === 'string' &&
      VISUAL_WEIGHTS.includes(src.visualWeight as VisualWeight)
    ) {
      out.visualWeight = src.visualWeight as VisualWeight;
    } else {
      throw new ValidationError('Invalid visual weight value.');
    }
  }
  return out;
}

function validateRecommendationAttributesPartial(raw: unknown): Partial<EyewearAttributes> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: Partial<EyewearAttributes> = {};
  const widthValues = ['compact', 'balanced', 'slightly-wider'] as const;
  const depthValues = ['shallow', 'medium', 'deep'] as const;
  const angularityValues = ['soft', 'balanced', 'angular'] as const;
  const upperValues = ['light', 'balanced', 'heavy'] as const;
  const effectsValues = ['balanced', 'elongate', 'soften', 'sharpen', 'widen'] as const;
  const avoidTraitValues = [
    'long_face',
    'compact_face',
    'wide_jaw',
    'wide_forehead',
    'narrow_brow',
    'narrow_chin',
  ] as const;

  if (typeof src.widthProfile === 'string' && widthValues.includes(src.widthProfile as (typeof widthValues)[number])) {
    out.widthProfile = src.widthProfile as EyewearAttributes['widthProfile'];
  }
  if (typeof src.lensDepth === 'string' && depthValues.includes(src.lensDepth as (typeof depthValues)[number])) {
    out.lensDepth = src.lensDepth as EyewearAttributes['lensDepth'];
  }
  if (typeof src.angularity === 'string' && angularityValues.includes(src.angularity as (typeof angularityValues)[number])) {
    out.angularity = src.angularity as EyewearAttributes['angularity'];
  }
  if (typeof src.upperWeight === 'string' && upperValues.includes(src.upperWeight as (typeof upperValues)[number])) {
    out.upperWeight = src.upperWeight as EyewearAttributes['upperWeight'];
  }
  if (Array.isArray(src.effects)) {
    const effects = asEnumArray(src.effects, effectsValues, 'Visual effects', true);
    out.effects = effects;
  }
  if (typeof src.proportionGuidance === 'string') {
    out.proportionGuidance = asCleanString(src.proportionGuidance, 400, 'Proportion guidance');
  }
  if (typeof src.widthBalanceGuidance === 'string') {
    out.widthBalanceGuidance = asCleanString(src.widthBalanceGuidance, 400, 'Width balance guidance');
  }
  if (Array.isArray(src.potentialDisadvantages)) {
    out.potentialDisadvantages = asStringArray(src.potentialDisadvantages, 6, 300, 'Tradeoffs');
  }
  if (Array.isArray(src.avoidForTraits)) {
    out.avoidForTraits = asEnumArray(src.avoidForTraits, avoidTraitValues, 'Avoid traits');
  }
  return out;
}

export function validateProductCreateInput(raw: unknown): ProductCreateInput {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Request body must be a JSON object.');
  }
  const src = raw as Record<string, unknown>;
  const name = asCleanString(src.name, 120, 'Product name', true);
  const shapeRaw = asCleanString(src.shape, 40, 'Frame shape', true);
  if (!ALL_FRAME_SHAPES.includes(shapeRaw as FrameShapeId)) {
    throw new ValidationError('Invalid frame shape.');
  }

  const requestedId =
    typeof src.id === 'string' && src.id.trim() ? assertValidId(src.id, 'Product ID') : undefined;
  const requestedSlug =
    typeof src.slug === 'string' && src.slug.trim() ? assertValidSlug(src.slug) : undefined;

  const summary = asCleanString(src.summary, 400, 'Summary', true);
  const geometryNote = asCleanString(src.geometryNote, 500, 'Geometry note', true);
  const styleDirections = asEnumArray<Exclude<StyleDirection, 'all'>>(
    src.styleDirections,
    ALL_STYLE_DIRECTIONS,
    'Style directions',
    true
  );
  const styleCategories = asEnumArray<StyleAudience>(
    src.styleCategories,
    ALL_STYLE_AUDIENCES,
    'Audience categories',
    true
  );
  const bestFor = asEnumArray<FaceShapeId>(src.bestFor, ALL_FACE_SHAPES, 'Best for face shapes', true);

  return {
    id: requestedId,
    slug: requestedSlug,
    sku: asNullableString(src.sku, 64, 'SKU'),
    name,
    description: asNullableString(src.description, 2000, 'Description'),
    summary,
    geometryNote,
    shape: shapeRaw as FrameShapeId,
    styleDirections,
    styleCategories,
    bestFor,
    avoidFor: asCleanString(src.avoidFor, 400, 'Avoid for note'),
    bridgeFit: asCleanString(src.bridgeFit, 180, 'Bridge fit'),
    colors: asStringArray(src.colors, 16, 48, 'Colors'),
    recommendationTags: asStringArray(src.recommendationTags, 16, 48, 'Recommendation tags'),
    specs: validateSpecsInput(src.specs),
    recommendationAttributes: validateRecommendationAttributesPartial(src.recommendationAttributes),
    publicationStatus:
      src.publicationStatus !== undefined
        ? assertPublicationStatus(src.publicationStatus)
        : 'draft',
  };
}

export function validateProductUpdateInput(raw: unknown): ProductUpdateInput {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Request body must be a JSON object.');
  }
  const src = raw as Record<string, unknown>;
  const out: ProductUpdateInput = {};

  if ('slug' in src && src.slug !== undefined) out.slug = assertValidSlug(String(src.slug));
  if ('sku' in src) out.sku = asNullableString(src.sku, 64, 'SKU');
  if ('name' in src) out.name = asCleanString(src.name, 120, 'Product name', true);
  if ('description' in src) out.description = asNullableString(src.description, 2000, 'Description');
  if ('summary' in src) out.summary = asCleanString(src.summary, 400, 'Summary', true);
  if ('geometryNote' in src) out.geometryNote = asCleanString(src.geometryNote, 500, 'Geometry note', true);
  if ('shape' in src) {
    const shapeRaw = asCleanString(src.shape, 40, 'Frame shape', true);
    if (!ALL_FRAME_SHAPES.includes(shapeRaw as FrameShapeId)) {
      throw new ValidationError('Invalid frame shape.');
    }
    out.shape = shapeRaw as FrameShapeId;
  }
  if ('styleDirections' in src) {
    out.styleDirections = asEnumArray<Exclude<StyleDirection, 'all'>>(
      src.styleDirections,
      ALL_STYLE_DIRECTIONS,
      'Style directions',
      true
    );
  }
  if ('styleCategories' in src) {
    out.styleCategories = asEnumArray<StyleAudience>(
      src.styleCategories,
      ALL_STYLE_AUDIENCES,
      'Audience categories',
      true
    );
  }
  if ('bestFor' in src) {
    out.bestFor = asEnumArray<FaceShapeId>(src.bestFor, ALL_FACE_SHAPES, 'Best for face shapes', true);
  }
  if ('avoidFor' in src) out.avoidFor = asCleanString(src.avoidFor, 400, 'Avoid for note');
  if ('bridgeFit' in src) out.bridgeFit = asCleanString(src.bridgeFit, 180, 'Bridge fit');
  if ('colors' in src) out.colors = asStringArray(src.colors, 16, 48, 'Colors');
  if ('recommendationTags' in src) {
    out.recommendationTags = asStringArray(src.recommendationTags, 16, 48, 'Recommendation tags');
  }
  if ('specs' in src) out.specs = validateSpecsInput(src.specs);
  if ('recommendationAttributes' in src) {
    out.recommendationAttributes = validateRecommendationAttributesPartial(
      src.recommendationAttributes
    );
  }
  if ('primaryImageId' in src) {
    out.primaryImageId =
      src.primaryImageId === null ? null : asNullableString(src.primaryImageId, 120, 'Primary image ID');
  }
  return out;
}

export function validateVariantInput(raw: unknown): VariantInput {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Variant body must be a JSON object.');
  }
  const src = raw as Record<string, unknown>;
  const statusRaw = src.status === undefined ? 'active' : src.status;
  if (statusRaw !== 'active' && statusRaw !== 'inactive') {
    throw new ValidationError('Variant status must be active or inactive.');
  }
  return {
    name: asCleanString(src.name, 80, 'Variant name', true),
    colorName: asCleanString(src.colorName, 60, 'Color name', true),
    colorHex: assertSafeHexColor(src.colorHex, 'Color hex'),
    sku: asNullableString(src.sku, 64, 'Variant SKU'),
    finish: asNullableString(src.finish, 60, 'Finish'),
    materialNote: asNullableString(src.materialNote, 200, 'Material note'),
    imageId: asNullableString(src.imageId, 120, 'Linked image ID'),
    status: statusRaw,
  };
}

function clampFinite(value: unknown, min: number, max: number, fallback: number, label: string): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(`${label} must be a valid number.`);
  }
  return Math.max(min, Math.min(max, value));
}

export function validateFittingConfig(
  raw: unknown,
  current: ModelFittingConfig = DEFAULT_FITTING_CONFIG
): ModelFittingConfig {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Fitting configuration must be an object.');
  }
  const src = raw as Record<string, unknown>;
  const pos = (src.position && typeof src.position === 'object'
    ? src.position
    : {}) as Record<string, unknown>;
  const rot = (src.rotationDeg && typeof src.rotationDeg === 'object'
    ? src.rotationDeg
    : {}) as Record<string, unknown>;

  return {
    scale: Number(clampFinite(src.scale, 0.1, 5, current.scale, 'Scale').toFixed(4)),
    position: {
      x: Number(clampFinite(pos.x, -5, 5, current.position.x, 'Position X').toFixed(4)),
      y: Number(clampFinite(pos.y, -5, 5, current.position.y, 'Position Y').toFixed(4)),
      z: Number(clampFinite(pos.z, -5, 5, current.position.z, 'Position Z').toFixed(4)),
    },
    rotationDeg: {
      x: Number(clampFinite(rot.x, -180, 180, current.rotationDeg.x, 'Rotation X').toFixed(2)),
      y: Number(clampFinite(rot.y, -180, 180, current.rotationDeg.y, 'Rotation Y').toFixed(2)),
      z: Number(clampFinite(rot.z, -180, 180, current.rotationDeg.z, 'Rotation Z').toFixed(2)),
    },
    bridgeOffsetY: Number(clampFinite(src.bridgeOffsetY, -2, 2, current.bridgeOffsetY, 'Bridge offset').toFixed(4)),
    templeWidthScale: Number(
      clampFinite(src.templeWidthScale, 0.5, 1.8, current.templeWidthScale, 'Temple width scale').toFixed(4)
    ),
    nosePadDepth: Number(clampFinite(src.nosePadDepth, -2, 2, current.nosePadDepth, 'Nose pad depth').toFixed(4)),
  };
}

export function validateMaterialConfig(
  raw: unknown,
  current: ModelMaterialConfig = DEFAULT_MATERIAL_CONFIG
): ModelMaterialConfig {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Material configuration must be an object.');
  }
  const src = raw as Record<string, unknown>;
  const finishPresetRaw = src.finishPreset ?? current.finishPreset;
  if (
    typeof finishPresetRaw !== 'string' ||
    !FINISH_PRESETS.includes(finishPresetRaw as MaterialFinishPreset)
  ) {
    throw new ValidationError('Invalid material finish preset.');
  }
  return {
    overrideEnabled:
      typeof src.overrideEnabled === 'boolean' ? src.overrideEnabled : current.overrideEnabled,
    finishPreset: finishPresetRaw as MaterialFinishPreset,
    frameTintHex:
      'frameTintHex' in src
        ? assertSafeHexColor(src.frameTintHex, 'Frame tint')
        : current.frameTintHex,
    metalness: Number(clampFinite(src.metalness, 0, 1, current.metalness, 'Metalness').toFixed(3)),
    roughness: Number(clampFinite(src.roughness, 0.04, 1, current.roughness, 'Roughness').toFixed(3)),
    lensTintHex:
      'lensTintHex' in src
        ? assertSafeHexColor(src.lensTintHex, 'Lens tint')
        : current.lensTintHex,
    lensOpacity: Number(clampFinite(src.lensOpacity, 0, 1, current.lensOpacity, 'Lens opacity').toFixed(3)),
  };
}

export interface ValidatedImageUpload {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
  sizeBytes: number;
}

export function validateImageSignature(buffer: Buffer, claimedMime?: string): ValidatedImageUpload {
  if (!buffer || buffer.length < 16) {
    throw new ValidationError('Uploaded file is empty or too small to be a valid image.');
  }
  if (buffer.length > STORAGE_LIMITS.maxImageBytes) {
    throw new ValidationError('Image exceeds the 8 MB maximum file size.', 413);
  }

  let detected: ValidatedImageUpload | null = null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detected = { mimeType: 'image/jpeg', ext: 'jpg', sizeBytes: buffer.length };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  else if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    detected = { mimeType: 'image/png', ext: 'png', sizeBytes: buffer.length };
  }
  // WebP: RIFF....WEBP
  else if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    detected = { mimeType: 'image/webp', ext: 'webp', sizeBytes: buffer.length };
  }

  if (!detected) {
    throw new ValidationError(
      'Unsupported image signature. Upload a genuine JPEG, PNG, or WebP file.',
      415
    );
  }

  if (
    claimedMime &&
    claimedMime !== 'application/octet-stream' &&
    claimedMime.toLowerCase() !== detected.mimeType
  ) {
    throw new ValidationError(
      `Image content (${detected.mimeType}) does not match declared file type (${claimedMime}).`,
      415
    );
  }

  return detected;
}

const GLB_MAGIC_LE = 0x46546c67; // 'glTF'
const GLB_CHUNK_JSON_LE = 0x4e4f534a; // 'JSON'

export function validateGlbSignatureAndExtractMetadata(
  buffer: Buffer,
  fileName: string
): ModelFileMetadata {
  if (!fileName.toLowerCase().endsWith('.glb')) {
    throw new ValidationError('Only binary .glb files are accepted in the 3D Model Studio.', 415);
  }
  if (!buffer || buffer.length < 28) {
    throw new ValidationError('Uploaded file is too small to be a valid binary GLB model.', 415);
  }
  if (buffer.length > STORAGE_LIMITS.maxGlbBytes) {
    throw new ValidationError('GLB model exceeds the 25 MB maximum file size.', 413);
  }

  const magic = buffer.readUInt32LE(0);
  if (magic !== GLB_MAGIC_LE) {
    throw new ValidationError(
      'Invalid GLB file signature. Expected binary glTF magic header ("glTF").',
      415
    );
  }

  const version = buffer.readUInt32LE(4);
  if (version !== 2) {
    throw new ValidationError(
      `Unsupported glTF binary version (${version}). Please export as glTF 2.0 (.glb).`,
      415
    );
  }

  const declaredLength = buffer.readUInt32LE(8);
  if (declaredLength !== buffer.length) {
    throw new ValidationError(
      'GLB file appears truncated or corrupted (header byte length mismatch).',
      415
    );
  }

  const jsonChunkLength = buffer.readUInt32LE(12);
  const jsonChunkType = buffer.readUInt32LE(16);
  if (jsonChunkType !== GLB_CHUNK_JSON_LE) {
    throw new ValidationError('Invalid GLB structure: first chunk must be JSON.', 415);
  }
  if (jsonChunkLength <= 0 || 20 + jsonChunkLength > buffer.length) {
    throw new ValidationError('Invalid GLB JSON chunk bounds.', 415);
  }
  if (jsonChunkLength > 10 * 1024 * 1024) {
    throw new ValidationError('GLB JSON metadata chunk is unreasonably large.', 413);
  }

  const jsonText = buffer.subarray(20, 20 + jsonChunkLength).toString('utf8').trim();
  let parsed: Record<string, unknown>;
  try {
    const candidate = JSON.parse(jsonText) as unknown;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw new Error('Root must be an object');
    }
    parsed = candidate as Record<string, unknown>;
  } catch {
    throw new ValidationError('GLB file contains malformed glTF JSON metadata.', 415);
  }

  const meshes = Array.isArray(parsed.meshes) ? parsed.meshes : [];
  const nodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
  const materials = Array.isArray(parsed.materials) ? parsed.materials : [];
  const textures = Array.isArray(parsed.textures) ? parsed.textures : [];
  const asset =
    parsed.asset && typeof parsed.asset === 'object'
      ? (parsed.asset as Record<string, unknown>)
      : {};

  const materialNames: string[] = [];
  for (const mat of materials) {
    if (mat && typeof mat === 'object' && typeof (mat as { name?: unknown }).name === 'string') {
      const name = (mat as { name: string }).name.trim();
      if (name && !materialNames.includes(name) && materialNames.length < 24) {
        materialNames.push(name.slice(0, 64));
      }
    }
  }

  return {
    format: 'glb',
    gltfVersion: version,
    meshCount: meshes.length,
    nodeCount: nodes.length,
    materialCount: materials.length,
    materialNames,
    hasTextures: textures.length > 0,
    generator: typeof asset.generator === 'string' ? asset.generator.slice(0, 100) : null,
  };
}

export function canTransitionModelStatus(
  from: ModelApprovalStatus,
  to: ModelApprovalStatus
): boolean {
  if (from === to) return true;
  const allowed: Record<ModelApprovalStatus, ModelApprovalStatus[]> = {
    draft: ['in_review', 'approved', 'rejected'],
    in_review: ['approved', 'rejected', 'draft'],
    approved: ['draft', 'in_review', 'rejected'],
    rejected: ['draft', 'in_review'],
  };
  return allowed[from].includes(to);
}

export function buildDefaultModelVersionLabel(versionNumber: number): string {
  return `v${versionNumber}.0`;
}

export function isApprovedActiveModel(version: Model3DVersionRecord): boolean {
  return version.status === 'approved' && version.isActivePublic;
}
