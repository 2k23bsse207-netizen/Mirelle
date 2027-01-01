import type {
  BackupAdapter,
  CatalogBackendAdapter,
  CatalogBackendInfo,
  MediaStorageAdapter,
  ModelVersionAdapter,
  ProductDatabaseAdapter,
  ProductVariantAdapter,
  PublishingAdapter,
} from '../interfaces';
import { readFirebaseEnvConfig } from './firebaseConfig';

export class FirebaseNotConfiguredError extends Error {
  public readonly status = 503;
  constructor(operation: string) {
    super(
      `Firebase backend is not activated (${operation}). Keep DATA_BACKEND=local until your Firebase project, Firestore database, Storage bucket, and server IAM permissions are configured.`
    );
    this.name = 'FirebaseNotConfiguredError';
  }
}

function unconfigured(op: string): never {
  throw new FirebaseNotConfiguredError(op);
}

/**
 * Dormant Firebase Firestore + Storage adapter skeleton.
 * Implements the exact CatalogBackendAdapter contract so activating Firebase later
 * requires wiring the Firebase Admin SDK inside this file only — without rewriting
 * admin UI components, API route contracts, or public catalogue loaders.
 *
 * Intentionally does NOT import or initialize firebase-admin until approved.
 */
export class FirebaseCatalogBackendAdapter implements CatalogBackendAdapter {
  public readonly kind = 'firebase' as const;

  public async getInfo(): Promise<CatalogBackendInfo> {
    const cfg = readFirebaseEnvConfig();
    return {
      activeBackend: 'firebase',
      label: cfg.isConfigured
        ? 'Firebase (Configured · SDK pending activation)'
        : 'Firebase (Prepared · Not activated)',
      persistentAcrossRestarts: true,
      firebaseActivated: false,
      dataLocationHint: cfg.projectId
        ? `project:${cfg.projectId} / bucket:${cfg.storageBucket ?? 'unset'}`
        : 'Not configured (using dormant skeleton)',
      config: {
        activeBackend: 'firebase',
        schemaVersion: 1,
        seededFromStaticAt: null,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  public readonly products: ProductDatabaseAdapter = {
    listProducts: async () => unconfigured('products.listProducts'),
    listPublishedProducts: async () => unconfigured('products.listPublishedProducts'),
    getProductById: async () => unconfigured('products.getProductById'),
    getProductBySlug: async () => unconfigured('products.getProductBySlug'),
    createProduct: async () => unconfigured('products.createProduct'),
    updateProduct: async () => unconfigured('products.updateProduct'),
    duplicateProduct: async () => unconfigured('products.duplicateProduct'),
    deleteProduct: async () => unconfigured('products.deleteProduct'),
    attachProductImage: async () => unconfigured('products.attachProductImage'),
    updateProductImage: async () => unconfigured('products.updateProductImage'),
    removeProductImage: async () => unconfigured('products.removeProductImage'),
  };

  public readonly variants: ProductVariantAdapter = {
    listVariants: async () => unconfigured('variants.listVariants'),
    addVariant: async () => unconfigured('variants.addVariant'),
    updateVariant: async () => unconfigured('variants.updateVariant'),
    removeVariant: async () => unconfigured('variants.removeVariant'),
  };

  public readonly models: ModelVersionAdapter = {
    listAllVersions: async () => unconfigured('models.listAllVersions'),
    listVersionsByProduct: async () => unconfigured('models.listVersionsByProduct'),
    getVersion: async () => unconfigured('models.getVersion'),
    getApprovedPublicVersion: async () => unconfigured('models.getApprovedPublicVersion'),
    listProductsWithModelSummary: async () => unconfigured('models.listProductsWithModelSummary'),
    createVersion: async () => unconfigured('models.createVersion'),
    updateVersionConfig: async () => unconfigured('models.updateVersionConfig'),
    deleteVersion: async () => unconfigured('models.deleteVersion'),
  };

  public readonly media: MediaStorageAdapter = {
    saveObject: async () => unconfigured('media.saveObject'),
    getMediaRecord: async () => unconfigured('media.getMediaRecord'),
    listMediaRecords: async () => unconfigured('media.listMediaRecords'),
    readObject: async () => unconfigured('media.readObject'),
    objectExists: async () => unconfigured('media.objectExists'),
    deleteObject: async () => unconfigured('media.deleteObject'),
  };

  public readonly publishing: PublishingAdapter = {
    publishProduct: async () => unconfigured('publishing.publishProduct'),
    unpublishProduct: async () => unconfigured('publishing.unpublishProduct'),
    archiveProduct: async () => unconfigured('publishing.archiveProduct'),
    revertProductToDraft: async () => unconfigured('publishing.revertProductToDraft'),
    submitModelForReview: async () => unconfigured('publishing.submitModelForReview'),
    approveModelVersion: async () => unconfigured('publishing.approveModelVersion'),
    rejectModelVersion: async () => unconfigured('publishing.rejectModelVersion'),
    revertModelToDraft: async () => unconfigured('publishing.revertModelToDraft'),
  };

  public readonly backups: BackupAdapter = {
    createBackup: async () => unconfigured('backups.createBackup'),
    listBackups: async () => unconfigured('backups.listBackups'),
    restoreBackup: async () => unconfigured('backups.restoreBackup'),
  };
}
