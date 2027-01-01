import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = requireAdminApi(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const backend = getCatalogBackend();
    const [summaries, info] = await Promise.all([
      backend.models.listProductsWithModelSummary(),
      backend.getInfo(),
    ]);
    return adminJson({ ok: true, backend: info, items: summaries });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to load 3D model studio data.');
  }
}
