import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { EyewearAttributes } from '@/types/styling';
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
import type {
  BackupRecord,
  EyewearProductRecord,
  MediaAssetRecord,
  Model3DVersionRecord,
  ProductCreateInput,
  ProductImageRecord,
  ProductUpdateInput,
  ProductVariantRecord,
  ProductWithModelsSummary,
  StorageConfigRecord,
  VariantInput,
} from '../../types';
import {
  ValidationError,
  assertValidId,
  assertValidSlug,
  buildDefaultModelVersionLabel,
  canTransitionModelStatus,
  sanitizeSlug,
} from '../../validation';
import {
  ensureLocalDirs,
  readJsonFile,
  resolveLocalDataPaths,
  resolveSafeChildPath,
  sha256Hex,
  withLocalDbLock,
  writeBinaryFileAtomic,
  writeJsonFileAtomic,
  type LocalDataPaths,
} from './fileStore';
import { buildSeededEyewearProducts } from './seedData';

const DEFAULT_PHYSICAL_FIT_NOTE =
  'A 2D portrait can guide visual balance only. Confirm exact lens width, bridge slope, pupillary distance, and temple comfort in person or against an existing well-fitting pair.';

interface BackupSnapshotPayload {
  schemaVersion: number;
  backupId: string;
  reason: string;
  createdAt: string;
  createdBy: string;
  products: EyewearProductRecord[];
  models: Model3DVersionRecord[];
  media: MediaAssetRecord[];
  config: StorageConfigRecord;
}

function defaultRecommendationAttributes(
  input: ProductCreateInput
): EyewearAttributes {
  const partial = input.recommendationAttributes ?? {};
  const specs = input.specs ?? {};
  return {
    widthProfile: partial.widthProfile ?? 'balanced',
    lensDepth: partial.lensDepth ?? 'medium',
    angularity: partial.angularity ?? 'balanced',
    upperWeight: partial.upperWeight ?? 'balanced',
    effects: partial.effects && partial.effects.length > 0 ? partial.effects : ['balanced'],
    proportionGuidance:
      partial.proportionGuidance ??
      'Confirm lens height sits comfortably between brow arch and cheekbone.',
    widthBalanceGuidance:
      partial.widthBalanceGuidance ??
      'Align total frame width closely with outer zygomatic cheekbones.',
    fit: {
      frameWidth: specs.frameWidth ?? '',
      lensDimensions: specs.lensDimensions ?? '',
      templeLength: specs.templeLength ?? '',
      rimThickness: specs.rimThickness ?? '',
      visualWeight: specs.visualWeight ?? 'Medium',
      bestProportions: specs.bestProportions ?? '',
      physicalFitNote: specs.physicalFitNote ?? DEFAULT_PHYSICAL_FIT_NOTE,
    },
    potentialDisadvantages: partial.potentialDisadvantages ?? [],
    avoidForTraits: partial.avoidForTraits ?? [],
  };
}

function syncFitDetailsFromSpecs(
  attrs: EyewearAttributes,
  specs: EyewearProductRecord['specs']
): EyewearAttributes {
  return {
    ...attrs,
    fit: {
      frameWidth: specs.frameWidth ?? attrs.fit.frameWidth ?? '',
      lensDimensions: specs.lensDimensions ?? attrs.fit.lensDimensions ?? '',
      templeLength: specs.templeLength ?? attrs.fit.templeLength ?? '',
      rimThickness: specs.rimThickness ?? attrs.fit.rimThickness ?? '',
      visualWeight: specs.visualWeight ?? attrs.fit.visualWeight ?? 'Medium',
      bestProportions: specs.bestProportions ?? attrs.fit.bestProportions ?? '',
      physicalFitNote: specs.physicalFitNote ?? attrs.fit.physicalFitNote ?? DEFAULT_PHYSICAL_FIT_NOTE,
    },
  };
}

function computeUploadStatus(
  versions: Model3DVersionRecord[],
  activeApproved: Model3DVersionRecord | null
): ProductWithModelsSummary['uploadStatus'] {
  if (versions.length === 0) return 'not_uploaded';
  if (activeApproved) return 'approved';
  const latest = versions[0];
  if (!latest) return 'not_uploaded';
  return latest.status;
}

export class LocalCatalogBackendAdapter implements CatalogBackendAdapter {
  public readonly kind = 'local' as const;

  private readonly paths: LocalDataPaths;
  private initialized = false;

  constructor(paths: LocalDataPaths = resolveLocalDataPaths()) {
    this.paths = paths;
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) {
      try {
        await fs.access(this.paths.productsFile);
        return;
      } catch {
        this.initialized = false;
      }
    }
    await ensureLocalDirs(this.paths);

    // Check whether the products file exists. Seed only when missing (never overwrite edits/deletes).
    let needsSeed = false;
    try {
      await fs.access(this.paths.productsFile);
    } catch {
      needsSeed = true;
    }

    const nowIso = new Date().toISOString();
    if (needsSeed) {
      const seeded = buildSeededEyewearProducts(nowIso);
      await writeJsonFileAtomic(this.paths.productsFile, seeded);
      await writeJsonFileAtomic(this.paths.modelsFile, []);
      await writeJsonFileAtomic(this.paths.mediaFile, []);
      const config: StorageConfigRecord = {
        activeBackend: 'local',
        schemaVersion: 1,
        seededFromStaticAt: nowIso,
        updatedAt: nowIso,
      };
      await writeJsonFileAtomic(this.paths.configFile, config);
      await writeJsonFileAtomic(this.paths.backupsIndexFile, []);
      // Save an initial pristine baseline snapshot immediately for rollback safety.
      await this.writeBackupSnapshotInternal('Initial static catalogue seed backup', 'system');
    } else {
      // Ensure companion files exist cleanly if partially created.
      const models = await readJsonFile<Model3DVersionRecord[] | null>(this.paths.modelsFile, null);
      if (models === null) await writeJsonFileAtomic(this.paths.modelsFile, []);
      const media = await readJsonFile<MediaAssetRecord[] | null>(this.paths.mediaFile, null);
      if (media === null) await writeJsonFileAtomic(this.paths.mediaFile, []);
      const backups = await readJsonFile<BackupRecord[] | null>(this.paths.backupsIndexFile, null);
      if (backups === null) await writeJsonFileAtomic(this.paths.backupsIndexFile, []);
      const config = await readJsonFile<StorageConfigRecord | null>(this.paths.configFile, null);
      if (config === null) {
        await writeJsonFileAtomic(this.paths.configFile, {
          activeBackend: 'local',
          schemaVersion: 1,
          seededFromStaticAt: null,
          updatedAt: nowIso,
        } satisfies StorageConfigRecord);
      }
    }

    this.initialized = true;
  }

  private async readProductsRaw(): Promise<EyewearProductRecord[]> {
    await this.ensureInitialized();
    return readJsonFile<EyewearProductRecord[]>(this.paths.productsFile, []);
  }

  private async readModelsRaw(): Promise<Model3DVersionRecord[]> {
    await this.ensureInitialized();
    return readJsonFile<Model3DVersionRecord[]>(this.paths.modelsFile, []);
  }

  private async readMediaRaw(): Promise<MediaAssetRecord[]> {
    await this.ensureInitialized();
    return readJsonFile<MediaAssetRecord[]>(this.paths.mediaFile, []);
  }

  private async readConfigRaw(): Promise<StorageConfigRecord> {
    await this.ensureInitialized();
    return readJsonFile<StorageConfigRecord>(this.paths.configFile, {
      activeBackend: 'local',
      schemaVersion: 1,
      seededFromStaticAt: null,
      updatedAt: new Date().toISOString(),
    });
  }

  private async writeBackupSnapshotInternal(
    reason: string,
    actor: string
  ): Promise<BackupRecord> {
    await ensureLocalDirs(this.paths);
    const products = await readJsonFile<EyewearProductRecord[]>(this.paths.productsFile, []);
    const models = await readJsonFile<Model3DVersionRecord[]>(this.paths.modelsFile, []);
    const media = await readJsonFile<MediaAssetRecord[]>(this.paths.mediaFile, []);
    const config = await readJsonFile<StorageConfigRecord>(this.paths.configFile, {
      activeBackend: 'local',
      schemaVersion: 1,
      seededFromStaticAt: null,
      updatedAt: new Date().toISOString(),
    });

    const createdAt = new Date().toISOString();
    const stamp = createdAt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const id = `backup-${stamp}-${crypto.randomBytes(3).toString('hex')}`;
    const fileName = `${id}.json`;
    const filePath = resolveSafeChildPath(this.paths.backupsDir, fileName);

    const snapshot: BackupSnapshotPayload = {
      schemaVersion: 1,
      backupId: id,
      reason: reason.slice(0, 160),
      createdAt,
      createdBy: actor,
      products,
      models,
      media,
      config,
    };

    await writeJsonFileAtomic(filePath, snapshot);

    const record: BackupRecord = {
      id,
      fileName,
      reason: snapshot.reason,
      createdAt,
      createdBy: actor,
      counts: {
        products: products.length,
        models: models.length,
        media: media.length,
      },
    };

    const index = await readJsonFile<BackupRecord[]>(this.paths.backupsIndexFile, []);
    const updatedIndex = [record, ...index].slice(0, 50);
    await writeJsonFileAtomic(this.paths.backupsIndexFile, updatedIndex);

    return record;
  }

  public async getInfo(): Promise<CatalogBackendInfo> {
    const config = await withLocalDbLock(() => this.readConfigRaw());
    return {
      activeBackend: 'local',
      label: 'Local Development Storage (JSON + uploads/)',
      persistentAcrossRestarts: true,
      firebaseActivated: false,
      dataLocationHint: path.relative(process.cwd(), this.paths.rootDir) || this.paths.rootDir,
      config,
    };
  }

  public readonly products: ProductDatabaseAdapter = {
    listProducts: async () => {
      const items = await withLocalDbLock(() => this.readProductsRaw());
      return [...items].sort((a, b) => a.name.localeCompare(b.name));
    },

    listPublishedProducts: async () => {
      const items = await withLocalDbLock(() => this.readProductsRaw());
      return items.filter((p) => p.publicationStatus === 'published');
    },

    getProductById: async (id: string) => {
      const items = await withLocalDbLock(() => this.readProductsRaw());
      return items.find((p) => p.id === id) ?? null;
    },

    getProductBySlug: async (slug: string) => {
      const items = await withLocalDbLock(() => this.readProductsRaw());
      return items.find((p) => p.slug === slug) ?? null;
    },

    createProduct: async (input: ProductCreateInput, _actor: string) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const baseSlug = input.slug ? assertValidSlug(input.slug) : sanitizeSlug(input.name);
        if (!baseSlug) {
          throw new ValidationError('Could not generate a valid slug from the product name.');
        }

        const id = input.id ? assertValidId(input.id, 'Product ID') : baseSlug;
        if (products.some((p) => p.id === id)) {
          throw new ValidationError(`A product with ID "${id}" already exists.`, 409);
        }

        let slug = baseSlug;
        if (products.some((p) => p.slug === slug)) {
          slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
        }

        const nowIso = new Date().toISOString();
        const status = input.publicationStatus ?? 'draft';
        const specs: EyewearProductRecord['specs'] = {
          frameWidth: input.specs?.frameWidth ?? null,
          lensDimensions: input.specs?.lensDimensions ?? null,
          templeLength: input.specs?.templeLength ?? null,
          rimThickness: input.specs?.rimThickness ?? null,
          visualWeight: input.specs?.visualWeight ?? null,
          material: input.specs?.material ?? null,
          templeProfile: input.specs?.templeProfile ?? null,
          bestProportions: input.specs?.bestProportions ?? null,
          physicalFitNote: input.specs?.physicalFitNote ?? DEFAULT_PHYSICAL_FIT_NOTE,
        };

        const record: EyewearProductRecord = {
          id,
          slug,
          sku: input.sku ?? null,
          name: input.name,
          description: input.description ?? null,
          summary: input.summary,
          geometryNote: input.geometryNote,
          shape: input.shape,
          styleDirections: input.styleDirections,
          styleCategories: input.styleCategories,
          bestFor: input.bestFor,
          avoidFor: input.avoidFor ?? '',
          bridgeFit: input.bridgeFit ?? '',
          colors: input.colors ?? [],
          recommendationTags:
            input.recommendationTags ?? input.recommendationAttributes?.effects ?? [],
          publicationStatus: status,
          specs,
          recommendationAttributes: defaultRecommendationAttributes(input),
          images: [],
          primaryImageId: null,
          variants: [],
          approvedModelVersionId: null,
          isSeeded: false,
          createdAt: nowIso,
          updatedAt: nowIso,
          publishedAt: status === 'published' ? nowIso : null,
          archivedAt: status === 'archived' ? nowIso : null,
        };

        products.push(record);
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return record;
      });
    },

    updateProduct: async (id: string, patch: ProductUpdateInput, _actor: string) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === id);
        if (idx === -1) {
          throw new ValidationError(`Product "${id}" not found.`, 404);
        }

        const existing = products[idx];
        if (patch.slug && patch.slug !== existing.slug) {
          if (products.some((p) => p.id !== id && p.slug === patch.slug)) {
            throw new ValidationError(`Slug "${patch.slug}" is already used by another product.`, 409);
          }
        }

        const nextSpecs: EyewearProductRecord['specs'] = {
          ...existing.specs,
          ...(patch.specs ?? {}),
        };

        const nextAttrsBase: EyewearAttributes = {
          ...existing.recommendationAttributes,
          ...(patch.recommendationAttributes ?? {}),
          fit: existing.recommendationAttributes.fit,
        };
        const nextAttrs = syncFitDetailsFromSpecs(nextAttrsBase, nextSpecs);

        let nextPrimaryImageId =
          patch.primaryImageId !== undefined ? patch.primaryImageId : existing.primaryImageId;
        let nextImages = existing.images;
        if (patch.primaryImageId !== undefined) {
          if (
            patch.primaryImageId !== null &&
            !existing.images.some((img) => img.id === patch.primaryImageId)
          ) {
            throw new ValidationError('Selected primary image does not belong to this product.');
          }
          nextImages = existing.images.map((img) => ({
            ...img,
            isPrimary: img.id === patch.primaryImageId,
          }));
          nextPrimaryImageId = patch.primaryImageId;
        }

        const updated: EyewearProductRecord = {
          ...existing,
          slug: patch.slug ?? existing.slug,
          sku: patch.sku !== undefined ? patch.sku : existing.sku,
          name: patch.name ?? existing.name,
          description: patch.description !== undefined ? patch.description : existing.description,
          summary: patch.summary ?? existing.summary,
          geometryNote: patch.geometryNote ?? existing.geometryNote,
          shape: patch.shape ?? existing.shape,
          styleDirections: patch.styleDirections ?? existing.styleDirections,
          styleCategories: patch.styleCategories ?? existing.styleCategories,
          bestFor: patch.bestFor ?? existing.bestFor,
          avoidFor: patch.avoidFor ?? existing.avoidFor,
          bridgeFit: patch.bridgeFit ?? existing.bridgeFit,
          colors: patch.colors ?? existing.colors,
          recommendationTags: patch.recommendationTags ?? existing.recommendationTags,
          specs: nextSpecs,
          recommendationAttributes: nextAttrs,
          images: nextImages,
          primaryImageId: nextPrimaryImageId,
          updatedAt: new Date().toISOString(),
        };

        products[idx] = updated;
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return updated;
      });
    },

    duplicateProduct: async (id: string, _actor: string) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const source = products.find((p) => p.id === id);
        if (!source) {
          throw new ValidationError(`Product "${id}" not found.`, 404);
        }

        const suffix = crypto.randomBytes(2).toString('hex');
        const newId = sanitizeSlug(`${source.id}-copy-${suffix}`);
        const nowIso = new Date().toISOString();

        const copy: EyewearProductRecord = {
          ...source,
          id: newId,
          slug: newId,
          sku: source.sku ? `${source.sku}-COPY` : null,
          name: `${source.name} (Copy)`,
          publicationStatus: 'draft',
          variants: source.variants.map((v) => ({
            ...v,
            id: `var-${crypto.randomBytes(4).toString('hex')}`,
            sku: v.sku ? `${v.sku}-COPY` : null,
            createdAt: nowIso,
            updatedAt: nowIso,
          })),
          images: source.images
            .filter((img) => img.sourceType === 'static')
            .map((img) => ({
              ...img,
              id: `img-${crypto.randomBytes(4).toString('hex')}`,
              createdAt: nowIso,
            })),
          approvedModelVersionId: null,
          isSeeded: false,
          createdAt: nowIso,
          updatedAt: nowIso,
          publishedAt: null,
          archivedAt: null,
        };
        copy.primaryImageId = copy.images[0]?.id ?? null;

        products.push(copy);
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return copy;
      });
    },

    deleteProduct: async (id: string, actor: string) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === id);
        if (idx === -1) {
          throw new ValidationError(`Product "${id}" not found.`, 404);
        }

        // Automatically snapshot before deletion so rollback is always possible.
        const backup = await this.writeBackupSnapshotInternal(`Before deleting product ${id}`, actor);

        const [removed] = products.splice(idx, 1);
        await writeJsonFileAtomic(this.paths.productsFile, products);

        // Detach model versions and clean up records only — keep files in backups/disk safe.
        const models = await this.readModelsRaw();
        const remainingModels = models.filter((m) => m.productId !== id);
        if (remainingModels.length !== models.length) {
          await writeJsonFileAtomic(this.paths.modelsFile, remainingModels);
        }

        const media = await this.readMediaRaw();
        const mediaToRemove = media.filter((m) => m.productId === id);
        if (mediaToRemove.length > 0) {
          const remainingMedia = media.filter((m) => m.productId !== id);
          await writeJsonFileAtomic(this.paths.mediaFile, remainingMedia);
        }

        return { deletedProductId: removed.id, backupId: backup.id };
      });
    },

    attachProductImage: async (productId: string, image: ProductImageRecord) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === productId);
        if (idx === -1) {
          throw new ValidationError(`Product "${productId}" not found.`, 404);
        }
        const product = products[idx];
        const shouldBePrimary = image.isPrimary || product.images.length === 0;
        const normalizedImages = shouldBePrimary
          ? product.images.map((img) => ({ ...img, isPrimary: false }))
          : [...product.images];

        const savedImage: ProductImageRecord = {
          ...image,
          isPrimary: shouldBePrimary,
          sortOrder: normalizedImages.length,
        };
        normalizedImages.push(savedImage);

        const updated: EyewearProductRecord = {
          ...product,
          images: normalizedImages,
          primaryImageId: shouldBePrimary ? savedImage.id : product.primaryImageId,
          updatedAt: new Date().toISOString(),
        };
        products[idx] = updated;
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return updated;
      });
    },

    updateProductImage: async (productId, imageId, patch) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === productId);
        if (idx === -1) throw new ValidationError(`Product "${productId}" not found.`, 404);
        const product = products[idx];
        if (!product.images.some((img) => img.id === imageId)) {
          throw new ValidationError('Image not found on this product.', 404);
        }

        const nextImages = product.images.map((img) => {
          if (img.id === imageId) {
            return {
              ...img,
              alt: patch.alt !== undefined ? patch.alt : img.alt,
              objectPosition: patch.objectPosition ?? img.objectPosition,
              isPrimary: patch.isPrimary === true ? true : img.isPrimary,
            };
          }
          if (patch.isPrimary === true) {
            return { ...img, isPrimary: false };
          }
          return img;
        });

        const updated: EyewearProductRecord = {
          ...product,
          images: nextImages,
          primaryImageId: patch.isPrimary === true ? imageId : product.primaryImageId,
          updatedAt: new Date().toISOString(),
        };
        products[idx] = updated;
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return updated;
      });
    },

    removeProductImage: async (productId, imageId) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === productId);
        if (idx === -1) throw new ValidationError(`Product "${productId}" not found.`, 404);
        const product = products[idx];
        const imgIdx = product.images.findIndex((img) => img.id === imageId);
        if (imgIdx === -1) throw new ValidationError('Image not found on this product.', 404);

        const [removedImage] = product.images.splice(imgIdx, 1);
        let nextPrimary = product.primaryImageId;
        if (nextPrimary === imageId) {
          nextPrimary = product.images[0]?.id ?? null;
        }
        const nextImages = product.images.map((img, i) => ({
          ...img,
          isPrimary: img.id === nextPrimary,
          sortOrder: i,
        }));

        const updated: EyewearProductRecord = {
          ...product,
          images: nextImages,
          primaryImageId: nextPrimary,
          variants: product.variants.map((v) =>
            v.imageId === imageId ? { ...v, imageId: null } : v
          ),
          updatedAt: new Date().toISOString(),
        };
        products[idx] = updated;
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return { product: updated, removedImage };
      });
    },
  };

  public readonly variants: ProductVariantAdapter = {
    listVariants: async (productId) => {
      const product = await this.products.getProductById(productId);
      if (!product) throw new ValidationError(`Product "${productId}" not found.`, 404);
      return product.variants;
    },

    addVariant: async (productId: string, input: VariantInput) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === productId);
        if (idx === -1) throw new ValidationError(`Product "${productId}" not found.`, 404);
        const nowIso = new Date().toISOString();
        const variant: ProductVariantRecord = {
          id: `var-${crypto.randomBytes(5).toString('hex')}`,
          name: input.name,
          colorName: input.colorName,
          colorHex: input.colorHex ?? null,
          sku: input.sku ?? null,
          finish: input.finish ?? null,
          materialNote: input.materialNote ?? null,
          imageId: input.imageId ?? null,
          status: input.status ?? 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        products[idx] = {
          ...products[idx],
          variants: [...products[idx].variants, variant],
          updatedAt: nowIso,
        };
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return variant;
      });
    },

    updateVariant: async (productId, variantId, patch) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === productId);
        if (idx === -1) throw new ValidationError(`Product "${productId}" not found.`, 404);
        const vIdx = products[idx].variants.findIndex((v) => v.id === variantId);
        if (vIdx === -1) throw new ValidationError('Variant not found.', 404);

        const existing = products[idx].variants[vIdx];
        const nowIso = new Date().toISOString();
        const updated: ProductVariantRecord = {
          ...existing,
          name: patch.name ?? existing.name,
          colorName: patch.colorName ?? existing.colorName,
          colorHex: patch.colorHex !== undefined ? patch.colorHex : existing.colorHex,
          sku: patch.sku !== undefined ? patch.sku : existing.sku,
          finish: patch.finish !== undefined ? patch.finish : existing.finish,
          materialNote: patch.materialNote !== undefined ? patch.materialNote : existing.materialNote,
          imageId: patch.imageId !== undefined ? patch.imageId : existing.imageId,
          status: patch.status ?? existing.status,
          updatedAt: nowIso,
        };

        const nextVariants = [...products[idx].variants];
        nextVariants[vIdx] = updated;
        products[idx] = {
          ...products[idx],
          variants: nextVariants,
          updatedAt: nowIso,
        };
        await writeJsonFileAtomic(this.paths.productsFile, products);
        return updated;
      });
    },

    removeVariant: async (productId, variantId) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        const idx = products.findIndex((p) => p.id === productId);
        if (idx === -1) throw new ValidationError(`Product "${productId}" not found.`, 404);
        const nextVariants = products[idx].variants.filter((v) => v.id !== variantId);
        if (nextVariants.length === products[idx].variants.length) {
          throw new ValidationError('Variant not found.', 404);
        }
        products[idx] = {
          ...products[idx],
          variants: nextVariants,
          updatedAt: new Date().toISOString(),
        };
        await writeJsonFileAtomic(this.paths.productsFile, products);
      });
    },
  };

  public readonly models: ModelVersionAdapter = {
    listAllVersions: async () => {
      const models = await withLocalDbLock(() => this.readModelsRaw());
      return [...models].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    listVersionsByProduct: async (productId) => {
      const models = await withLocalDbLock(() => this.readModelsRaw());
      return models
        .filter((m) => m.productId === productId)
        .sort((a, b) => b.versionNumber - a.versionNumber);
    },

    getVersion: async (productId, versionId) => {
      const models = await withLocalDbLock(() => this.readModelsRaw());
      return models.find((m) => m.productId === productId && m.id === versionId) ?? null;
    },

    getApprovedPublicVersion: async (productId) => {
      const [products, models] = await withLocalDbLock(async () => [
        await this.readProductsRaw(),
        await this.readModelsRaw(),
      ] as const);
      const product = products.find((p) => p.id === productId);
      if (!product || product.publicationStatus !== 'published' || !product.approvedModelVersionId) {
        return null;
      }
      const match = models.find(
        (m) =>
          m.productId === productId &&
          m.id === product.approvedModelVersionId &&
          m.status === 'approved' &&
          m.isActivePublic
      );
      return match ?? null;
    },

    listProductsWithModelSummary: async () => {
      const [products, models] = await withLocalDbLock(async () => [
        await this.readProductsRaw(),
        await this.readModelsRaw(),
      ] as const);

      return [...products]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((product) => {
          const versions = models
            .filter((m) => m.productId === product.id)
            .sort((a, b) => b.versionNumber - a.versionNumber);
          const activeApproved =
            versions.find(
              (v) =>
                v.id === product.approvedModelVersionId &&
                v.status === 'approved' &&
                v.isActivePublic
            ) ?? null;
          return {
            product,
            modelVersions: versions,
            activeApprovedModel: activeApproved,
            latestModel: versions[0] ?? null,
            uploadStatus: computeUploadStatus(versions, activeApproved),
          };
        });
    },

    createVersion: async (productId, input) => {
      return withLocalDbLock(async () => {
        const products = await this.readProductsRaw();
        if (!products.some((p) => p.id === productId)) {
          throw new ValidationError(`Product "${productId}" not found.`, 404);
        }
        const models = await this.readModelsRaw();
        const existingVersions = models.filter((m) => m.productId === productId);
        const maxVersion = existingVersions.reduce((max, v) => Math.max(max, v.versionNumber), 0);
        const versionNumber = maxVersion + 1;

        // Uploading a new version ALWAYS starts as draft and NEVER overwrites an approved model.
        const record: Model3DVersionRecord = {
          ...input,
          productId,
          versionNumber,
          versionLabel: buildDefaultModelVersionLabel(versionNumber),
          status: 'draft',
          isActivePublic: false,
        };

        models.push(record);
        await writeJsonFileAtomic(this.paths.modelsFile, models);
        return record;
      });
    },

    updateVersionConfig: async (productId, versionId, patch) => {
      return withLocalDbLock(async () => {
        const models = await this.readModelsRaw();
        const idx = models.findIndex((m) => m.productId === productId && m.id === versionId);
        if (idx === -1) {
          throw new ValidationError('3D model version not found.', 404);
        }
        const existing = models[idx];
        const updated: Model3DVersionRecord = {
          ...existing,
          notes: patch.notes !== undefined ? patch.notes : existing.notes,
          fittingConfig: patch.fittingConfig ?? existing.fittingConfig,
          materialConfig: patch.materialConfig ?? existing.materialConfig,
          updatedAt: new Date().toISOString(),
        };
        models[idx] = updated;
        await writeJsonFileAtomic(this.paths.modelsFile, models);
        return updated;
      });
    },

    deleteVersion: async (productId, versionId) => {
      return withLocalDbLock(async () => {
        const models = await this.readModelsRaw();
        const idx = models.findIndex((m) => m.productId === productId && m.id === versionId);
        if (idx === -1) {
          throw new ValidationError('3D model version not found.', 404);
        }
        const target = models[idx];
        if (target.isActivePublic && target.status === 'approved') {
          throw new ValidationError(
            'Cannot delete the currently active approved model. Reject or revert it to draft first.',
            409
          );
        }
        const [removedVersion] = models.splice(idx, 1);
        await writeJsonFileAtomic(this.paths.modelsFile, models);
        return { removedVersion };
      });
    },
  };

  public readonly media: MediaStorageAdapter = {
    saveObject: async ({ storageKey, buffer, record }) => {
      return withLocalDbLock(async () => {
        await ensureLocalDirs(this.paths);
        const destPath = resolveSafeChildPath(this.paths.uploadsDir, storageKey);
        await writeBinaryFileAtomic(destPath, buffer);

        const mediaList = await this.readMediaRaw();
        const saved: MediaAssetRecord = {
          ...record,
          storageKey,
          sizeBytes: buffer.length,
          sha256: sha256Hex(buffer),
        };
        mediaList.push(saved);
        await writeJsonFileAtomic(this.paths.mediaFile, mediaList);
        return saved;
      });
    },

    getMediaRecord: async (mediaId) => {
      const list = await withLocalDbLock(() => this.readMediaRaw());
      return list.find((m) => m.id === mediaId) ?? null;
    },

    listMediaRecords: async () => {
      return withLocalDbLock(() => this.readMediaRaw());
    },

    readObject: async (storageKey) => {
      await this.ensureInitialized();
      const filePath = resolveSafeChildPath(this.paths.uploadsDir, storageKey);
      try {
        return await fs.readFile(filePath);
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
        throw err;
      }
    },

    objectExists: async (storageKey) => {
      await this.ensureInitialized();
      const filePath = resolveSafeChildPath(this.paths.uploadsDir, storageKey);
      try {
        await fs.access(filePath);
        return true;
      } catch {
        return false;
      }
    },

    deleteObject: async (mediaId) => {
      return withLocalDbLock(async () => {
        const list = await this.readMediaRaw();
        const idx = list.findIndex((m) => m.id === mediaId);
        if (idx === -1) return;
        const [removed] = list.splice(idx, 1);
        await writeJsonFileAtomic(this.paths.mediaFile, list);
        try {
          const filePath = resolveSafeChildPath(this.paths.uploadsDir, removed.storageKey);
          await fs.unlink(filePath);
        } catch {
          // Ignore if already absent on disk.
        }
      });
    },
  };

  public readonly publishing: PublishingAdapter = {
    publishProduct: async (productId) => {
      return this.transitionProductPublication(productId, 'published');
    },
    unpublishProduct: async (productId) => {
      return this.transitionProductPublication(productId, 'unpublished');
    },
    archiveProduct: async (productId) => {
      return this.transitionProductPublication(productId, 'archived');
    },
    revertProductToDraft: async (productId) => {
      return this.transitionProductPublication(productId, 'draft');
    },

    submitModelForReview: async (productId, versionId, note) => {
      return this.transitionModelVersionStatus(productId, versionId, 'in_review', 'system', note);
    },

    approveModelVersion: async (productId, versionId, actor, reviewNote) => {
      return this.transitionModelVersionStatus(productId, versionId, 'approved', actor, reviewNote);
    },

    rejectModelVersion: async (productId, versionId, actor, reviewNote) => {
      return this.transitionModelVersionStatus(productId, versionId, 'rejected', actor, reviewNote);
    },

    revertModelToDraft: async (productId, versionId, reviewNote) => {
      return this.transitionModelVersionStatus(productId, versionId, 'draft', 'system', reviewNote);
    },
  };

  private async transitionProductPublication(
    productId: string,
    nextStatus: EyewearProductRecord['publicationStatus']
  ): Promise<EyewearProductRecord> {
    return withLocalDbLock(async () => {
      const products = await this.readProductsRaw();
      const idx = products.findIndex((p) => p.id === productId);
      if (idx === -1) throw new ValidationError(`Product "${productId}" not found.`, 404);
      const nowIso = new Date().toISOString();
      const current = products[idx];
      const updated: EyewearProductRecord = {
        ...current,
        publicationStatus: nextStatus,
        updatedAt: nowIso,
        publishedAt: nextStatus === 'published' ? nowIso : current.publishedAt,
        archivedAt: nextStatus === 'archived' ? nowIso : nextStatus === 'published' || nextStatus === 'draft' ? null : current.archivedAt,
      };
      products[idx] = updated;
      await writeJsonFileAtomic(this.paths.productsFile, products);
      return updated;
    });
  }

  private async transitionModelVersionStatus(
    productId: string,
    versionId: string,
    nextStatus: Model3DVersionRecord['status'],
    actor: string,
    reviewNote?: string | null
  ): Promise<Model3DVersionRecord> {
    return withLocalDbLock(async () => {
      const products = await this.readProductsRaw();
      const pIdx = products.findIndex((p) => p.id === productId);
      if (pIdx === -1) throw new ValidationError(`Product "${productId}" not found.`, 404);

      const models = await this.readModelsRaw();
      const mIdx = models.findIndex((m) => m.productId === productId && m.id === versionId);
      if (mIdx === -1) throw new ValidationError('3D model version not found.', 404);

      const target = models[mIdx];
      if (!canTransitionModelStatus(target.status, nextStatus)) {
        throw new ValidationError(
          `Cannot transition model from "${target.status}" to "${nextStatus}".`,
          409
        );
      }

      const nowIso = new Date().toISOString();

      if (nextStatus === 'approved') {
        // Demote any previously active public flag on older versions while preserving their history.
        for (let i = 0; i < models.length; i += 1) {
          if (models[i].productId === productId && models[i].id !== versionId) {
            if (models[i].isActivePublic) {
              models[i] = {
                ...models[i],
                isActivePublic: false,
                updatedAt: nowIso,
              };
            }
          }
        }
        models[mIdx] = {
          ...target,
          status: 'approved',
          isActivePublic: true,
          reviewNote: reviewNote !== undefined ? reviewNote : target.reviewNote,
          reviewedBy: actor,
          reviewedAt: nowIso,
          approvedAt: nowIso,
          updatedAt: nowIso,
        };
        products[pIdx] = {
          ...products[pIdx],
          approvedModelVersionId: versionId,
          updatedAt: nowIso,
        };
      } else {
        const wasActive = target.isActivePublic;
        models[mIdx] = {
          ...target,
          status: nextStatus,
          isActivePublic: false,
          reviewNote: reviewNote !== undefined ? reviewNote : target.reviewNote,
          reviewedBy: nextStatus === 'rejected' ? actor : target.reviewedBy,
          reviewedAt: nextStatus === 'rejected' ? nowIso : target.reviewedAt,
          rejectedAt: nextStatus === 'rejected' ? nowIso : target.rejectedAt,
          updatedAt: nowIso,
        };
        if (wasActive && products[pIdx].approvedModelVersionId === versionId) {
          products[pIdx] = {
            ...products[pIdx],
            approvedModelVersionId: null,
            updatedAt: nowIso,
          };
        }
      }

      await writeJsonFileAtomic(this.paths.modelsFile, models);
      await writeJsonFileAtomic(this.paths.productsFile, products);
      return models[mIdx];
    });
  }

  public readonly backups: BackupAdapter = {
    createBackup: async (reason, actor) => {
      return withLocalDbLock(() => this.writeBackupSnapshotInternal(reason, actor));
    },

    listBackups: async () => {
      return withLocalDbLock(async () => {
        await this.ensureInitialized();
        return readJsonFile<BackupRecord[]>(this.paths.backupsIndexFile, []);
      });
    },

    restoreBackup: async (backupId, actor) => {
      return withLocalDbLock(async () => {
        await this.ensureInitialized();
        const index = await readJsonFile<BackupRecord[]>(this.paths.backupsIndexFile, []);
        const entry = index.find((b) => b.id === backupId);
        if (!entry) {
          throw new ValidationError('Backup snapshot not found.', 404);
        }

        const snapshotPath = resolveSafeChildPath(this.paths.backupsDir, entry.fileName);
        const snapshot = await readJsonFile<BackupSnapshotPayload | null>(snapshotPath, null);
        if (!snapshot || !Array.isArray(snapshot.products) || !Array.isArray(snapshot.models)) {
          throw new ValidationError('Backup snapshot file is missing or invalid.', 500);
        }

        // Always create a safety backup of the current state before rolling back.
        const safety = await this.writeBackupSnapshotInternal(
          `Safety backup before restoring ${backupId}`,
          actor
        );

        await writeJsonFileAtomic(this.paths.productsFile, snapshot.products);
        await writeJsonFileAtomic(this.paths.modelsFile, snapshot.models);
        await writeJsonFileAtomic(this.paths.mediaFile, snapshot.media ?? []);
        await writeJsonFileAtomic(this.paths.configFile, {
          ...snapshot.config,
          activeBackend: 'local',
          updatedAt: new Date().toISOString(),
        } satisfies StorageConfigRecord);

        return { restoredFrom: backupId, safetyBackupId: safety.id };
      });
    },
  };
}
