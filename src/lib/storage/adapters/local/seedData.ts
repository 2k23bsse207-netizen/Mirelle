import { EYEWEAR_MEDIA } from '@/data/catalogMedia';
import { EYEWEAR_EDITORIAL_SPECS } from '@/data/editorialVisuals';
import { EYEWEAR_ATTRIBUTES, EYEWEAR_RECOMMENDATIONS } from '@/data/recommendations';
import type { EyewearProductRecord, ProductImageRecord } from '../../types';

/**
 * Builds the initial persistent eyewear records from Mirelle's existing 12 static
 * TypeScript products. Preserves all IDs, recommendation attributes, and image paths
 * verbatim — never invents missing SKUs, prices, weights, or unrecorded specs.
 */
export function buildSeededEyewearProducts(nowIso = new Date().toISOString()): EyewearProductRecord[] {
  return EYEWEAR_RECOMMENDATIONS.map((item) => {
    const attrs = EYEWEAR_ATTRIBUTES[item.id];
    const media = EYEWEAR_MEDIA[item.id];
    const editorial = EYEWEAR_EDITORIAL_SPECS[item.id];
    const imageId = media ? `static-${item.id}` : null;

    const images: ProductImageRecord[] = media
      ? [
          {
            id: imageId!,
            sourceType: 'static',
            url: media.src,
            mediaId: null,
            storageKey: null,
            alt: media.alt,
            objectPosition: media.objectPosition ?? '50% 50%',
            isPrimary: true,
            sortOrder: 0,
            originalFileName: media.src.split('/').pop() ?? null,
            mimeType: media.src.endsWith('.png') ? 'image/png' : 'image/jpeg',
            sizeBytes: null,
            createdAt: nowIso,
          },
        ]
      : [];

    return {
      id: item.id,
      slug: item.id,
      sku: null, // Not present in static catalogue — intentionally left blank.
      name: item.name,
      description: null,
      summary: item.summary,
      geometryNote: item.geometryNote,
      shape: item.shape,
      styleDirections: [...item.styleDirections],
      styleCategories: [...item.styleCategories],
      bestFor: [...item.bestFor],
      avoidFor: item.avoidFor,
      bridgeFit: item.bridgeFit,
      colors: [],
      recommendationTags: attrs ? [...attrs.effects] : [],
      publicationStatus: 'published',
      specs: {
        frameWidth: attrs?.fit.frameWidth ?? null,
        lensDimensions: attrs?.fit.lensDimensions ?? null,
        templeLength: attrs?.fit.templeLength ?? null,
        rimThickness: attrs?.fit.rimThickness ?? null,
        visualWeight: attrs?.fit.visualWeight ?? null,
        material: editorial?.material ?? null,
        templeProfile: editorial?.templeProfile ?? null,
        bestProportions: attrs?.fit.bestProportions ?? null,
        physicalFitNote: attrs?.fit.physicalFitNote ?? null,
      },
      recommendationAttributes: attrs
        ? {
            ...attrs,
            effects: [...attrs.effects],
            potentialDisadvantages: [...attrs.potentialDisadvantages],
            avoidForTraits: [...attrs.avoidForTraits],
            fit: { ...attrs.fit },
          }
        : {
            widthProfile: 'balanced',
            lensDepth: 'medium',
            angularity: 'balanced',
            upperWeight: 'balanced',
            effects: ['balanced'],
            proportionGuidance: '',
            widthBalanceGuidance: '',
            fit: {
              frameWidth: '',
              lensDimensions: '',
              templeLength: '',
              rimThickness: '',
              visualWeight: 'Medium',
              bestProportions: '',
              physicalFitNote:
                'A 2D portrait can guide visual balance only. Confirm exact lens width, bridge slope, pupillary distance, and temple comfort in person or against an existing well-fitting pair.',
            },
            potentialDisadvantages: [],
            avoidForTraits: [],
          },
      images,
      primaryImageId: imageId,
      variants: [],
      approvedModelVersionId: null,
      isSeeded: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      publishedAt: nowIso,
      archivedAt: null,
    };
  });
}
