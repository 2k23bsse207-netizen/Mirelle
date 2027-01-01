import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertPublicationStatus, assertValidId } from '@/lib/storage/validation';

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
    const body = (await request.json()) as { status?: unknown };
    const status = assertPublicationStatus(body?.status);
    const backend = getCatalogBackend();

    let product;
    if (status === 'published') {
      product = await backend.publishing.publishProduct(validId);
    } else if (status === 'unpublished') {
      product = await backend.publishing.unpublishProduct(validId);
    } else if (status === 'archived') {
      product = await backend.publishing.archiveProduct(validId);
    } else {
      product = await backend.publishing.revertProductToDraft(validId);
    }

    return adminJson({ ok: true, product });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to update publication status.');
  }
}
