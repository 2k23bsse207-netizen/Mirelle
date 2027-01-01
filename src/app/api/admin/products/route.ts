import { type NextRequest } from 'next/server';
import { adminJson, handleAdminApiError, requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { validateProductCreateInput } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = requireAdminApi(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const backend = getCatalogBackend();
    const [products, models, info] = await Promise.all([
      backend.products.listProducts(),
      backend.models.listAllVersions(),
      backend.getInfo(),
    ]);

    const modelsByProduct = new Map<string, number>();
    const approvedByProduct = new Set<string>();
    for (const m of models) {
      modelsByProduct.set(m.productId, (modelsByProduct.get(m.productId) ?? 0) + 1);
      if (m.status === 'approved' && m.isActivePublic) {
        approvedByProduct.add(m.productId);
      }
    }

    const enriched = products.map((product) => ({
      ...product,
      modelCount: modelsByProduct.get(product.id) ?? 0,
      hasApprovedModel: Boolean(
        product.approvedModelVersionId && approvedByProduct.has(product.id)
      ),
    }));

    return adminJson({ ok: true, backend: info, products: enriched });
  } catch (error) {
    return handleAdminApiError(error, 'Failed to load eyewear catalogue.');
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdminApi(request, { checkCsrf: true });
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const body = await request.json();
    const input = validateProductCreateInput(body);
    const backend = getCatalogBackend();
    const product = await backend.products.createProduct(input, auth.session.sub);
    return adminJson({ ok: true, product }, 201);
  } catch (error) {
    return handleAdminApiError(error, 'Failed to create eyewear product.');
  }
}
