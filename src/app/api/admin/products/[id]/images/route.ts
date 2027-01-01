import crypto from 'node:crypto';
import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend, type MediaAssetRecord, type ProductImageRecord } from '@/lib/storage';
import {
  ValidationError,
  assertValidId,
  sanitizeOriginalFileName,
  validateImageSignature,
} from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const backend = getCatalogBackend();
    const product = await backend.products.getProductById(validId);
    if (!product) {
      throw new ValidationError(`Product "${validId}" not found.`, 404);
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new ValidationError('Attach an image file under the "file" field.');
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const validated = validateImageSignature(buffer, file.type);

    const altRaw = formData.get('alt');
    const alt =
      typeof altRaw === 'string' && altRaw.trim()
        ? altRaw.trim().slice(0, 220)
        : `${product.name} studio photograph`;
    const isPrimary = formData.get('isPrimary') === 'true';

    const mediaId = `img-${crypto.randomUUID()}`;
    const storageKey = `images/${validId}-${mediaId}.${validated.ext}`;
    const originalFileName = sanitizeOriginalFileName(file.name);
    const nowIso = new Date().toISOString();

    const mediaRecord: MediaAssetRecord = {
      id: mediaId,
      kind: 'product-image',
      productId: validId,
      versionId: null,
      storageKey,
      originalFileName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      sha256: '',
      alt,
      createdAt: nowIso,
      createdBy: auth.session.sub,
    };

    await backend.media.saveObject({
      storageKey,
      buffer,
      mimeType: validated.mimeType,
      record: mediaRecord,
    });

    const imageRecord: ProductImageRecord = {
      id: mediaId,
      sourceType: 'uploaded',
      url: `/api/admin/media/${encodeURIComponent(mediaId)}`,
      mediaId,
      storageKey,
      alt,
      objectPosition: '50% 50%',
      isPrimary,
      sortOrder: product.images.length,
      originalFileName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      createdAt: nowIso,
    };

    const updatedProduct = await backend.products.attachProductImage(validId, imageRecord);
    return adminJson({ ok: true, image: imageRecord, product: updatedProduct }, 201);
  } catch (error) {
    return handleAdminApiError(error, 'Failed to upload product photograph.');
  }
}
