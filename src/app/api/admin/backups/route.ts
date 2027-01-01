import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = requireAdminApi(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const backend = getCatalogBackend();
    const [backups, info] = await Promise.all([
      backend.backups.listBackups(),
      backend.getInfo(),
    ]);
    return adminJson({ ok: true, backend: info, backups });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to load backup snapshots.');
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const body = (await request.json().catch(() => ({}))) as { reason?: unknown };
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 160)
        : 'Manual admin backup';
    const backup = await getCatalogBackend().backups.createBackup(reason, auth.session.sub);
    return adminJson({ ok: true, backup }, 201);
  } catch (error) {
    return handleAdminApiError(error, 'Failed to create backup snapshot.');
  }
}
