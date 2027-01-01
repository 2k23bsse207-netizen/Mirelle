import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertModelStatus, assertValidId } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ productId: string; versionId: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { productId, versionId } = await context.params;
    const validProductId = assertValidId(productId, 'Product ID');
    const validVersionId = assertValidId(versionId, 'Version ID');
    const body = (await request.json()) as { status?: unknown; reviewNote?: unknown };
    const status = assertModelStatus(body?.status);
    const reviewNote =
      typeof body?.reviewNote === 'string' && body.reviewNote.trim()
        ? body.reviewNote.trim().slice(0, 600)
        : null;

    const backend = getCatalogBackend();
    let version;
    if (status === 'in_review') {
      version = await backend.publishing.submitModelForReview(
        validProductId,
        validVersionId,
        reviewNote
      );
    } else if (status === 'approved') {
      version = await backend.publishing.approveModelVersion(
        validProductId,
        validVersionId,
        auth.session.sub,
        reviewNote
      );
    } else if (status === 'rejected') {
      version = await backend.publishing.rejectModelVersion(
        validProductId,
        validVersionId,
        auth.session.sub,
        reviewNote
      );
    } else {
      version = await backend.publishing.revertModelToDraft(
        validProductId,
        validVersionId,
        reviewNote
      );
    }

    return adminJson({ ok: true, version });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to update model approval status.');
  }
}
