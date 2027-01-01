import type {
  BackupRecord,
  EyewearProductRecord,
  MediaAssetRecord,
  Model3DVersionRecord,
  ModelFittingConfig,
  ModelMaterialConfig,
  ProductCreateInput,
  ProductImageRecord,
  ProductUpdateInput,
  ProductVariantRecord,
  ProductWithModelsSummary,
  StorageBackendKind,
  StorageConfigRecord,
  VariantInput,
} from '../types';

export interface ProductDatabaseAdapter {
  listProducts(): Promise<EyewearProductRecord[]>;
  listPublishedProducts(): Promise<EyewearProductRecord[]>;
  getProductById(id: string): Promise<EyewearProductRecord | null>;
  getProductBySlug(slug: string): Promise<EyewearProductRecord | null>;
  createProduct(input: ProductCreateInput, actor: string): Promise<EyewearProductRecord>;
  updateProduct(
    id: string,
    patch: ProductUpdateInput,
    actor: string
  ): Promise<EyewearProductRecord>;
  duplicateProduct(id: string, actor: string): Promise<EyewearProductRecord>;
  deleteProduct(id: string, actor: string): Promise<{ deletedProductId: string; backupId: string }>;
  attachProductImage(
    productId: string,
    image: ProductImageRecord
  ): Promise<EyewearProductRecord>;
  updateProductImage(
    productId: string,
    imageId: string,
    patch: { alt?: string; isPrimary?: boolean; objectPosition?: string }
  ): Promise<EyewearProductRecord>;
  removeProductImage(
    productId: string,
    imageId: string
  ): Promise<{ product: EyewearProductRecord; removedImage: ProductImageRecord }>;
}

export interface ProductVariantAdapter {
  listVariants(productId: string): Promise<ProductVariantRecord[]>;
  addVariant(productId: string, input: VariantInput): Promise<ProductVariantRecord>;
  updateVariant(
    productId: string,
    variantId: string,
    patch: Partial<VariantInput>
  ): Promise<ProductVariantRecord>;
  removeVariant(productId: string, variantId: string): Promise<void>;
}

export interface ModelVersionAdapter {
  listAllVersions(): Promise<Model3DVersionRecord[]>;
  listVersionsByProduct(productId: string): Promise<Model3DVersionRecord[]>;
  getVersion(productId: string, versionId: string): Promise<Model3DVersionRecord | null>;
  getApprovedPublicVersion(productId: string): Promise<Model3DVersionRecord | null>;
  listProductsWithModelSummary(): Promise<ProductWithModelsSummary[]>;
  createVersion(
    productId: string,
    record: Omit<Model3DVersionRecord, 'versionNumber' | 'versionLabel'>
  ): Promise<Model3DVersionRecord>;
  updateVersionConfig(
    productId: string,
    versionId: string,
    patch: {
      notes?: string | null;
      fittingConfig?: ModelFittingConfig;
      materialConfig?: ModelMaterialConfig;
    }
  ): Promise<Model3DVersionRecord>;
  deleteVersion(
    productId: string,
    versionId: string
  ): Promise<{ removedVersion: Model3DVersionRecord }>;
}

export interface MediaStorageAdapter {
  saveObject(params: {
    storageKey: string;
    buffer: Buffer;
    mimeType: string;
    record: MediaAssetRecord;
  }): Promise<MediaAssetRecord>;
  getMediaRecord(mediaId: string): Promise<MediaAssetRecord | null>;
  listMediaRecords(): Promise<MediaAssetRecord[]>;
  readObject(storageKey: string): Promise<Buffer | null>;
  objectExists(storageKey: string): Promise<boolean>;
  deleteObject(mediaId: string): Promise<void>;
}

export interface PublishingAdapter {
  publishProduct(productId: string): Promise<EyewearProductRecord>;
  unpublishProduct(productId: string): Promise<EyewearProductRecord>;
  archiveProduct(productId: string): Promise<EyewearProductRecord>;
  revertProductToDraft(productId: string): Promise<EyewearProductRecord>;
  submitModelForReview(
    productId: string,
    versionId: string,
    note?: string | null
  ): Promise<Model3DVersionRecord>;
  approveModelVersion(
    productId: string,
    versionId: string,
    actor: string,
    reviewNote?: string | null
  ): Promise<Model3DVersionRecord>;
  rejectModelVersion(
    productId: string,
    versionId: string,
    actor: string,
    reviewNote?: string | null
  ): Promise<Model3DVersionRecord>;
  revertModelToDraft(
    productId: string,
    versionId: string,
    reviewNote?: string | null
  ): Promise<Model3DVersionRecord>;
}

export interface BackupAdapter {
  createBackup(reason: string, actor: string): Promise<BackupRecord>;
  listBackups(): Promise<BackupRecord[]>;
  restoreBackup(backupId: string, actor: string): Promise<{ restoredFrom: string; safetyBackupId: string }>;
}

export interface CatalogBackendInfo {
  activeBackend: StorageBackendKind;
  label: string;
  persistentAcrossRestarts: boolean;
  firebaseActivated: boolean;
  dataLocationHint: string;
  config: StorageConfigRecord;
}

export interface CatalogBackendAdapter {
  readonly kind: StorageBackendKind;
  getInfo(): Promise<CatalogBackendInfo>;
  readonly products: ProductDatabaseAdapter;
  readonly variants: ProductVariantAdapter;
  readonly models: ModelVersionAdapter;
  readonly media: MediaStorageAdapter;
  readonly publishing: PublishingAdapter;
  readonly backups: BackupAdapter;
}
