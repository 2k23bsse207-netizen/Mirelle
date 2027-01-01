import crypto from 'node:crypto';
import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import {
  DEFAULT_FITTING_CONFIG,
  DEFAULT_MATERIAL_CONFIG,
  getCatalogBackend,
  type MediaAssetRecord,
} from '@/lib/storage';
import {
  ValidationError,
  assertValidId,
  sanitizeOriginalFileName,
  validateGlbSignatureAndExtractMetadata,
} from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const formData = await request.formData();
    const rawProductId = formData.get('productId');
    if (typeof rawProductId !== 'string' || !rawProductId.trim()) {
      throw new ValidationError('Select a product to attach this 3D model to.');
    }
    const productId = assertValidId(rawProductId, 'Product ID');
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new ValidationError('Attach a .glb model file under the "file" field.');
    }

    const backend = getCatalogBackend();
    const product = await backend.products.getProductById(productId);
    if (!product) {
      throw new ValidationError(`Product "${productId}" not found.`, 404);
    }

    const originalFileName = sanitizeOriginalFileName(file.name);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Strictly validate .glb binary magic header, version 2, declared length, and JSON chunk.
    const metadata = validateGlbSignatureAndExtractMetadata(buffer, originalFileName);

    const notesRaw = formData.get('notes');
    const notes = typeof notesRaw === 'string' && notesRaw.trim() ? notesRaw.trim().slice(0, 600) : null;

    // Inherit fitting/material defaults from the latest version (if one exists) without overwriting it.
    const existingVersions = await backend.models.listVersionsByProduct(productId);
    const baseVersion = existingVersions[0] ?? null;

    const versionId = `mdl-${crypto.randomUUID()}`;
    const mediaId = `glb-${crypto.randomUUID()}`;
    const storageKey = `models/${productId}-${versionId}.glb`;
    const nowIso = new Date().toISOString();

    const mediaRecord: MediaAssetRecord = {
      id: mediaId,
      kind: 'model-glb',
      productId,
      versionId,
      storageKey,
      originalFileName,
      mimeType: 'model/gltf-binary',
      sizeBytes: buffer.length,
      sha256: '',
      alt: `${product.name} 3D model`,
      createdAt: nowIso,
      createdBy: auth.session.sub,
    };

    const savedMedia = await backend.media.saveObject({
      storageKey,
      buffer,
      mimeType: 'model/gltf-binary',
      record: mediaRecord,
    });

    const version = await backend.models.createVersion(productId, {
      id: versionId,
      productId,
      mediaId: savedMedia.id,
      storageKey: savedMedia.storageKey,
      originalFileName,
      mimeType: 'model/gltf-binary',
      sizeBytes: savedMedia.sizeBytes,
      sha256: savedMedia.sha256,
      status: 'draft',
      isActivePublic: false,
      notes,
      reviewNote: null,
      fittingConfig: baseVersion ? { ...baseVersion.fittingConfig, position: { ...baseVersion.fittingConfig.position }, rotationDeg: { ...baseVersion.fittingConfig.rotationDeg } } : { ...DEFAULT_FITTING_CONFIG, position: { ...DEFAULT_FITTING_CONFIG.position }, rotationDeg: { ...DEFAULT_FITTING_CONFIG.rotationDeg } },
      materialConfig: baseVersion ? { ...baseVersion.materialConfig } : { ...DEFAULT_MATERIAL_CONFIG },
      metadata,
      uploadedBy: auth.session.sub,
      reviewedBy: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      reviewedAt: null,
      approvedAt: null,
      rejectedAt: null,
    });

    return adminJson({ ok: true, version }, 201);
  } catch (error) {
    return handleAdminApiError(error, 'Failed to upload 3D GLB model.');
  }
}
