import { NextResponse, type NextRequest } from 'next/server';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ mediaId: string }>;
}

/**
 * Controlled public media route.
 * Serves an uploaded file ONLY if:
 *  - It is a photograph belonging to a published product, OR
 *  - It is the active approved 3D GLB model of a published product.
 * Draft, unpublished, archived, in-review, or rejected assets always return 404.
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { mediaId } = await context.params;
    const validMediaId = assertValidId(mediaId, 'Media ID');
    const backend = getCatalogBackend();
    const record = await backend.media.getMediaRecord(validMediaId);
    if (!record) {
      return NextResponse.json({ ok: false, error: 'Asset not found.' }, { status: 404 });
    }

    const product = await backend.products.getProductById(record.productId);
    if (!product || product.publicationStatus !== 'published') {
      return NextResponse.json({ ok: false, error: 'Asset not found.' }, { status: 404 });
    }

    if (record.kind === 'product-image') {
      const isAttached = product.images.some(
        (img) => img.sourceType === 'uploaded' && img.mediaId === validMediaId
      );
      if (!isAttached) {
        return NextResponse.json({ ok: false, error: 'Asset not found.' }, { status: 404 });
      }
    } else if (record.kind === 'model-glb') {
      const approved = await backend.models.getApprovedPublicVersion(product.id);
      if (!approved || approved.mediaId !== validMediaId) {
        return NextResponse.json({ ok: false, error: 'Asset not found.' }, { status: 404 });
      }
    } else {
      return NextResponse.json({ ok: false, error: 'Asset not found.' }, { status: 404 });
    }

    const buffer = await backend.media.readObject(record.storageKey);
    if (!buffer) {
      return NextResponse.json({ ok: false, error: 'Asset not found.' }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': record.mimeType,
        'Content-Length': String(buffer.length),
        'Content-Disposition': `inline; filename="${record.originalFileName.replace(/"/g, '')}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid asset request.' }, { status: 400 });
  }
}
