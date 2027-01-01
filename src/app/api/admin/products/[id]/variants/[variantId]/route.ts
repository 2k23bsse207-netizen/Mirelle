import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId, validateVariantInput } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string; variantId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id, variantId } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const validVariantId = assertValidId(variantId, 'Variant ID');
    const body = (await request.json()) as Record<string, unknown>;
    const existingList = await getCatalogBackend().variants.listVariants(validId);
    const existing = existingList.find((v) => v.id === validVariantId);
    if (!existing) {
      return adminJson({ ok: false, error: 'Variant not found.' }, 404);
    }
    const merged = validateVariantInput({
      name: body.name ?? existing.name,
      colorName: body.colorName ?? existing.colorName,
      colorHex: 'colorHex' in body ? body.colorHex : existing.colorHex,
      sku: 'sku' in body ? body.sku : existing.sku,
      finish: 'finish' in body ? body.finish : existing.finish,
      materialNote: 'materialNote' in body ? body.materialNote : existing.materialNote,
      imageId: 'imageId' in body ? body.imageId : existing.imageId,
      status: body.status ?? existing.status,
    });
    const variant = await getCatalogBackend().variants.updateVariant(validId, validVariantId, merged);
    return adminJson({ ok: true, variant });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to update product variant.');
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id, variantId } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const validVariantId = assertValidId(variantId, 'Variant ID');
    await getCatalogBackend().variants.removeVariant(validId, validVariantId);
    return adminJson({ ok: true, removedVariantId: validVariantId });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to remove product variant.');
  }
}
