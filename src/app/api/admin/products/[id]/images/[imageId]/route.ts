import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string; imageId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id, imageId } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const validImageId = assertValidId(imageId, 'Image ID');
    const body = (await request.json()) as {
      alt?: unknown;
      isPrimary?: unknown;
      objectPosition?: unknown;
    };

    const patch: { alt?: string; isPrimary?: boolean; objectPosition?: string } = {};
    if (typeof body.alt === 'string') patch.alt = body.alt.trim().slice(0, 220);
    if (typeof body.isPrimary === 'boolean') patch.isPrimary = body.isPrimary;
    if (typeof body.objectPosition === 'string') {
      patch.objectPosition = body.objectPosition.trim().slice(0, 40);
    }

    const product = await getCatalogBackend().products.updateProductImage(
      validId,
      validImageId,
      patch
    );
    return adminJson({ ok: true, product });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to update product photograph.');
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id, imageId } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const validImageId = assertValidId(imageId, 'Image ID');
    const backend = getCatalogBackend();
    const { product, removedImage } = await backend.products.removeProductImage(
      validId,
      validImageId
    );
    if (removedImage.sourceType === 'uploaded' && removedImage.mediaId) {
      await backend.media.deleteObject(removedImage.mediaId);
    }
    return adminJson({ ok: true, product, removedImageId: validImageId });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to remove product photograph.');
  }
}
