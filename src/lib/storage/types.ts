import type {
  EyewearAttributes,
  EyewearRecommendation,
  FaceShapeId,
  FrameShapeId,
  StyleAudience,
  StyleDirection,
} from '@/types/styling';

export type StorageBackendKind = 'local' | 'firebase';

export type PublicationStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export type ModelApprovalStatus = 'draft' | 'in_review' | 'approved' | 'rejected';

export type VisualWeight = 'Light' | 'Medium' | 'Bold';

export const STORAGE_LIMITS = {
  maxImageBytes: 8 * 1024 * 1024, // 8 MB
  maxGlbBytes: 25 * 1024 * 1024, // 25 MB
  allowedImageMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
  allowedModelMimeTypes: ['model/gltf-binary', 'application/octet-stream'] as const,
} as const;

export const ALL_FACE_SHAPES: readonly FaceShapeId[] = [
  'oval',
  'round',
  'square',
  'heart',
  'diamond',
  'oblong',
] as const;

export const ALL_FRAME_SHAPES: readonly FrameShapeId[] = [
  'rectangular',
  'square',
  'round',
  'oval',
  'cat-eye',
  'butterfly',
  'browline',
  'aviator',
  'geometric',
  'oversized',
  'transparent',
  'minimalist',
] as const;

export const ALL_STYLE_DIRECTIONS: readonly Exclude<StyleDirection, 'all'>[] = [
  'masculine',
  'feminine',
  'androgynous',
] as const;

export const ALL_STYLE_AUDIENCES: readonly StyleAudience[] = ['men', 'women'] as const;

export interface ProductSpecsRecord {
  frameWidth: string | null;
  lensDimensions: string | null;
  templeLength: string | null;
  rimThickness: string | null;
  visualWeight: VisualWeight | null;
  material: string | null;
  templeProfile: string | null;
  bestProportions: string | null;
  physicalFitNote: string | null;
}

export interface ProductImageRecord {
  id: string;
  /** Either an existing static public path (e.g. /images/...) or controlled media ID. */
  sourceType: 'static' | 'uploaded';
  url: string;
  mediaId: string | null;
  storageKey: string | null;
  alt: string;
  objectPosition: string;
  isPrimary: boolean;
  sortOrder: number;
  originalFileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: string;
}

export interface ProductVariantRecord {
  id: string;
  name: string;
  colorName: string;
  colorHex: string | null;
  sku: string | null;
  finish: string | null;
  materialNote: string | null;
  imageId: string | null;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface EyewearProductRecord {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  description: string | null;
  summary: string;
  geometryNote: string;
  shape: FrameShapeId;
  styleDirections: Array<Exclude<StyleDirection, 'all'>>;
  styleCategories: StyleAudience[];
  bestFor: FaceShapeId[];
  avoidFor: string;
  bridgeFit: string;
  /** Optional colour tags for catalogue curation & future search. */
  colors: string[];
  recommendationTags: string[];
  publicationStatus: PublicationStatus;
  specs: ProductSpecsRecord;
  /** Preserved recommendation engine metadata so existing scoring rules keep working identically. */
  recommendationAttributes: EyewearAttributes;
  images: ProductImageRecord[];
  primaryImageId: string | null;
  variants: ProductVariantRecord[];
  /** Points strictly to the single approved 3D model version exposed publicly. */
  approvedModelVersionId: string | null;
  /** True when originally imported from Mirelle's static TypeScript catalogue. */
  isSeeded: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  archivedAt: string | null;
}

export interface Vector3Config {
  x: number;
  y: number;
  z: number;
}

export interface ModelFittingConfig {
  scale: number;
  position: Vector3Config;
  rotationDeg: Vector3Config;
  bridgeOffsetY: number;
  templeWidthScale: number;
  nosePadDepth: number;
}

export type MaterialFinishPreset =
  | 'original'
  | 'matte-acetate'
  | 'gloss-acetate'
  | 'brushed-metal'
  | 'translucent-acetate';

export interface ModelMaterialConfig {
  overrideEnabled: boolean;
  finishPreset: MaterialFinishPreset;
  frameTintHex: string | null;
  metalness: number;
  roughness: number;
  lensTintHex: string | null;
  lensOpacity: number;
}

export interface ModelFileMetadata {
  format: 'glb';
  gltfVersion: number;
  meshCount: number;
  nodeCount: number;
  materialCount: number;
  materialNames: string[];
  hasTextures: boolean;
  generator: string | null;
}

export interface Model3DVersionRecord {
  id: string;
  productId: string;
  versionNumber: number;
  versionLabel: string;
  mediaId: string;
  storageKey: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  status: ModelApprovalStatus;
  /** Only true for the single approved version exposed to public try-on. */
  isActivePublic: boolean;
  notes: string | null;
  reviewNote: string | null;
  fittingConfig: ModelFittingConfig;
  materialConfig: ModelMaterialConfig;
  metadata: ModelFileMetadata;
  uploadedBy: string;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
}

export interface MediaAssetRecord {
  id: string;
  kind: 'product-image' | 'model-glb';
  productId: string;
  versionId: string | null;
  storageKey: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  alt: string | null;
  createdAt: string;
  createdBy: string;
}

export interface BackupRecord {
  id: string;
  fileName: string;
  reason: string;
  createdAt: string;
  createdBy: string;
  counts: {
    products: number;
    models: number;
    media: number;
  };
}

export interface StorageConfigRecord {
  activeBackend: StorageBackendKind;
  schemaVersion: number;
  seededFromStaticAt: string | null;
  updatedAt: string;
}

export interface ProductCreateInput {
  id?: string;
  slug?: string;
  sku?: string | null;
  name: string;
  description?: string | null;
  summary: string;
  geometryNote: string;
  shape: FrameShapeId;
  styleDirections: Array<Exclude<StyleDirection, 'all'>>;
  styleCategories: StyleAudience[];
  bestFor: FaceShapeId[];
  avoidFor?: string;
  bridgeFit?: string;
  colors?: string[];
  recommendationTags?: string[];
  specs?: Partial<ProductSpecsRecord>;
  recommendationAttributes?: Partial<EyewearAttributes>;
  publicationStatus?: PublicationStatus;
}

export interface ProductUpdateInput {
  slug?: string;
  sku?: string | null;
  name?: string;
  description?: string | null;
  summary?: string;
  geometryNote?: string;
  shape?: FrameShapeId;
  styleDirections?: Array<Exclude<StyleDirection, 'all'>>;
  styleCategories?: StyleAudience[];
  bestFor?: FaceShapeId[];
  avoidFor?: string;
  bridgeFit?: string;
  colors?: string[];
  recommendationTags?: string[];
  specs?: Partial<ProductSpecsRecord>;
  recommendationAttributes?: Partial<EyewearAttributes>;
  primaryImageId?: string | null;
}

export interface VariantInput {
  name: string;
  colorName: string;
  colorHex?: string | null;
  sku?: string | null;
  finish?: string | null;
  materialNote?: string | null;
  imageId?: string | null;
  status?: 'active' | 'inactive';
}

export interface PublicEyewearMediaDTO {
  src: string;
  alt: string;
  objectPosition?: string;
  sourceKind: 'studio-editorial' | 'cc0-photo' | 'generated-studio';
  caption?: string;
}

export interface PublicApprovedModelDTO {
  versionId: string;
  versionLabel: string;
  url: string;
  sizeBytes: number;
  fittingConfig: ModelFittingConfig;
  materialConfig: ModelMaterialConfig;
  approvedAt: string;
}

export interface PublicEyewearCatalogItem {
  product: EyewearRecommendation;
  attributes: EyewearAttributes;
  media: PublicEyewearMediaDTO | null;
  gallery: PublicEyewearMediaDTO[];
  slug: string;
  description: string | null;
  material: string | null;
  colors: string[];
  variants: Array<{
    id: string;
    name: string;
    colorName: string;
    colorHex: string | null;
    finish: string | null;
  }>;
  approvedModel3d: PublicApprovedModelDTO | null;
}

export interface PublicEyewearCatalogPayload {
  source: 'local-db' | 'firebase' | 'static-fallback';
  updatedAt: string;
  items: PublicEyewearCatalogItem[];
}

export const DEFAULT_FITTING_CONFIG: ModelFittingConfig = {
  scale: 1,
  position: { x: 0, y: 0, z: 0 },
  rotationDeg: { x: 0, y: 0, z: 0 },
  bridgeOffsetY: 0,
  templeWidthScale: 1,
  nosePadDepth: 0,
};

export const DEFAULT_MATERIAL_CONFIG: ModelMaterialConfig = {
  overrideEnabled: false,
  finishPreset: 'original',
  frameTintHex: null,
  metalness: 0.25,
  roughness: 0.4,
  lensTintHex: '#d8e4ec',
  lensOpacity: 0.2,
};

export interface ProductWithModelsSummary {
  product: EyewearProductRecord;
  modelVersions: Model3DVersionRecord[];
  activeApprovedModel: Model3DVersionRecord | null;
  latestModel: Model3DVersionRecord | null;
  uploadStatus: 'not_uploaded' | 'draft' | 'in_review' | 'approved' | 'rejected';
}
