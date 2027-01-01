import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import {
  assertValidId,
  validateFittingConfig,
  validateMaterialConfig,
} from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ productId: string; versionId: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { productId, versionId } = await context.params;
    const validProductId = assertValidId(productId, 'Product ID');
    const validVersionId = assertValidId(versionId, 'Version ID');
    const version = await getCatalogBackend().models.getVersion(validProductId, validVersionId);
    if (!version) {
      return adminJson({ ok: false, error: 'Model version not found.' }, 404);
    }
    return adminJson({ ok: true, version });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to load model version.');
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { productId, versionId } = await context.params;
    const validProductId = assertValidId(productId, 'Product ID');
    const validVersionId = assertValidId(versionId, 'Version ID');
    const backend = getCatalogBackend();
    const existing = await backend.models.getVersion(validProductId, validVersionId);
    if (!existing) {
      return adminJson({ ok: false, error: 'Model version not found.' }, 404);
    }

    const body = (await request.json()) as Record<string, unknown>;
    const notes =
      'notes' in body
        ? typeof body.notes === 'string' && body.notes.trim()
          ? body.notes.trim().slice(0, 600)
          : null
        : existing.notes;
    const fittingConfig =
      'fittingConfig' in body
        ? validateFittingConfig(body.fittingConfig, existing.fittingConfig)
        : existing.fittingConfig;
    const materialConfig =
      'materialConfig' in body
        ? validateMaterialConfig(body.materialConfig, existing.materialConfig)
        : existing.materialConfig;

    const updated = await backend.models.updateVersionConfig(validProductId, validVersionId, {
      notes,
      fittingConfig,
      materialConfig,
    });
    return adminJson({ ok: true, version: updated });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to save 3D model configuration.');
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { productId, versionId } = await context.params;
    const validProductId = assertValidId(productId, 'Product ID');
    const validVersionId = assertValidId(versionId, 'Version ID');
    const backend = getCatalogBackend();
    const { removedVersion } = await backend.models.deleteVersion(validProductId, validVersionId);
    await backend.media.deleteObject(removedVersion.mediaId);
    return adminJson({ ok: true, removedVersionId: validVersionId });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to delete model version.');
  }
}
