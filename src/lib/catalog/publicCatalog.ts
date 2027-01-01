import { EYEWEAR_MEDIA } from '@/data/catalogMedia';
import { EYEWEAR_ATTRIBUTES, EYEWEAR_RECOMMENDATIONS } from '@/data/recommendations';
import { getCatalogBackend, resolveConfiguredBackendKind } from '@/lib/storage';
import type {
  EyewearProductRecord,
  Model3DVersionRecord,
  ProductImageRecord,
  PublicEyewearCatalogItem,
  PublicEyewearCatalogPayload,
  PublicEyewearMediaDTO,
} from '@/lib/storage/types';

function toPublicMediaUrl(image: ProductImageRecord): string {
  if (image.sourceType === 'uploaded' && image.mediaId) {
    return `/api/catalog/media/${encodeURIComponent(image.mediaId)}`;
  }
  return image.url;
}

function mapProductToPublicItem(
  product: EyewearProductRecord,
  approvedModel: Model3DVersionRecord | null
): PublicEyewearCatalogItem {
  const sortedImages = [...product.images].sort((a, b) => a.sortOrder - b.sortOrder);
  const primary =
    sortedImages.find((img) => img.id === product.primaryImageId) ??
    sortedImages.find((img) => img.isPrimary) ??
    sortedImages[0] ??
    null;

  const toMediaDto = (img: ProductImageRecord): PublicEyewearMediaDTO => ({
    src: toPublicMediaUrl(img),
    alt: img.alt || `${product.name} optical frame`,
    objectPosition: img.objectPosition || '50% 50%',
    sourceKind: img.sourceType === 'static' ? 'studio-editorial' : 'generated-studio',
  });

  const media = primary ? toMediaDto(primary) : null;
  const gallery = sortedImages.map(toMediaDto);

  return {
    product: {
      id: product.id,
      name: product.name,
      shape: product.shape,
      styleDirections: [...product.styleDirections],
      styleCategories: [...product.styleCategories],
      summary: product.summary,
      geometryNote: product.geometryNote,
      bestFor: [...product.bestFor],
      avoidFor: product.avoidFor,
      bridgeFit: product.bridgeFit,
    },
    attributes: {
      ...product.recommendationAttributes,
      effects: [...product.recommendationAttributes.effects],
      potentialDisadvantages: [...product.recommendationAttributes.potentialDisadvantages],
      avoidForTraits: [...product.recommendationAttributes.avoidForTraits],
      fit: { ...product.recommendationAttributes.fit },
    },
    media,
    gallery,
    slug: product.slug,
    description: product.description,
    material: product.specs.material,
    colors: [...product.colors],
    variants: product.variants
      .filter((v) => v.status === 'active')
      .map((v) => ({
        id: v.id,
        name: v.name,
        colorName: v.colorName,
        colorHex: v.colorHex,
        finish: v.finish,
      })),
    approvedModel3d: approvedModel
      ? {
          versionId: approvedModel.id,
          versionLabel: approvedModel.versionLabel,
          url: `/api/catalog/media/${encodeURIComponent(approvedModel.mediaId)}`,
          sizeBytes: approvedModel.sizeBytes,
          fittingConfig: approvedModel.fittingConfig,
          materialConfig: approvedModel.materialConfig,
          approvedAt: approvedModel.approvedAt ?? approvedModel.updatedAt,
        }
      : null,
  };
}

export function buildStaticFallbackPublicCatalog(): PublicEyewearCatalogPayload {
  const items: PublicEyewearCatalogItem[] = EYEWEAR_RECOMMENDATIONS.map((product) => {
    const attrs = EYEWEAR_ATTRIBUTES[product.id];
    const media = EYEWEAR_MEDIA[product.id];
    return {
      product,
      attributes: attrs,
      media: media
        ? {
            src: media.src,
            alt: media.alt,
            objectPosition: media.objectPosition,
            sourceKind: media.sourceKind,
            caption: media.caption,
          }
        : null,
      gallery: media
        ? [
            {
              src: media.src,
              alt: media.alt,
              objectPosition: media.objectPosition,
              sourceKind: media.sourceKind,
              caption: media.caption,
            },
          ]
        : [],
      slug: product.id,
      description: null,
      material: null,
      colors: [],
      variants: [],
      approvedModel3d: null,
    };
  });

  return {
    source: 'static-fallback',
    updatedAt: new Date().toISOString(),
    items,
  };
}

/**
 * Shared public eyewear catalogue loader.
 * Strictly returns ONLY published products and ONLY approved active 3D models.
 * Automatically falls back to the static TypeScript catalogue if storage fails.
 */
export async function loadPublicEyewearCatalog(): Promise<PublicEyewearCatalogPayload> {
  try {
    const backend = getCatalogBackend();
    const kind = resolveConfiguredBackendKind();
    const published = await backend.products.listPublishedProducts();
    const allModels = await backend.models.listAllVersions();

    const approvedByProduct = new Map<string, Model3DVersionRecord>();
    for (const model of allModels) {
      if (model.status === 'approved' && model.isActivePublic) {
        approvedByProduct.set(model.productId, model);
      }
    }

    const items = published.map((product) => {
      const approved =
        product.approvedModelVersionId &&
        approvedByProduct.get(product.id)?.id === product.approvedModelVersionId
          ? approvedByProduct.get(product.id)!
          : null;
      return mapProductToPublicItem(product, approved);
    });

    return {
      source: kind === 'firebase' ? 'firebase' : 'local-db',
      updatedAt: new Date().toISOString(),
      items,
    };
  } catch (err) {
    console.warn('[public-catalog] Falling back to static catalogue:', err);
    return buildStaticFallbackPublicCatalog();
  }
}
