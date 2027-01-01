import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId, validateVariantInput } from '@/lib/storage/validation';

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
    const body = await request.json();
    const input = validateVariantInput(body);
    const backend = getCatalogBackend();
    const variant = await backend.variants.addVariant(validId, input);
    return adminJson({ ok: true, variant }, 201);
  } catch (error) {
    return handleAdminApiError(error, 'Failed to add product variant.');
  }
}
