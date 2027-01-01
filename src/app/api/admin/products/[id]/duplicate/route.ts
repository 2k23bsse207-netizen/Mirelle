import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId } from '@/lib/storage/validation';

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
    const product = await backend.products.duplicateProduct(validId, auth.session.sub);
    return adminJson({ ok: true, product }, 201);
  } catch (error) {
    return handleAdminApiError(error, 'Failed to duplicate product.');
  }
}
