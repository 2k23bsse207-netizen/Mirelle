import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getAdminOverviewSnapshot } from '@/lib/admin/overviewData';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = requireAdminApi(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const snapshot = await getAdminOverviewSnapshot();
    return adminJson({ ok: true, snapshot });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to load admin overview.');
  }
}
