import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId, validateProductUpdateInput } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const backend = getCatalogBackend();
    const [product, modelVersions] = await Promise.all([
      backend.products.getProductById(validId),
      backend.models.listVersionsByProduct(validId),
    ]);
    if (!product) {
      return adminJson({ ok: false, error: 'Product not found.' }, 404);
    }
    return adminJson({ ok: true, product, modelVersions });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to load product.');
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const body = await request.json();
    const patch = validateProductUpdateInput(body);
    const backend = getCatalogBackend();
    const product = await backend.products.updateProduct(validId, patch, auth.session.sub);
    return adminJson({ ok: true, product });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to update product.');
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const validId = assertValidId(id, 'Product ID');
    const backend = getCatalogBackend();
    const result = await backend.products.deleteProduct(validId, auth.session.sub);
    return adminJson({ ok: true, ...result });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to delete product.');
  }
}
