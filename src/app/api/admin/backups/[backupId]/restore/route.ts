import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ backupId: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { backupId } = await context.params;
    const validBackupId = assertValidId(backupId, 'Backup ID');
    const result = await getCatalogBackend().backups.restoreBackup(validBackupId, auth.session.sub);
    return adminJson({ ok: true, ...result });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to restore backup snapshot.');
  }
}
