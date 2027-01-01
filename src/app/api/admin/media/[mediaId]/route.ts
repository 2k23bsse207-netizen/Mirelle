import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminApi } from '@/lib/admin/apiHelpers';
import { getCatalogBackend } from '@/lib/storage';
import { assertValidId } from '@/lib/storage/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ mediaId: string }>;
}

/**
 * Protected admin media preview route.
 * Serves uploaded images and GLB models (including draft/review/rejected assets)
 * exclusively to authenticated administrators from outside /public.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const auth = requireAdminApi(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { mediaId } = await context.params;
    const validMediaId = assertValidId(mediaId, 'Media ID');
    const backend = getCatalogBackend();
    const record = await backend.media.getMediaRecord(validMediaId);
    if (!record) {
      return NextResponse.json({ ok: false, error: 'Media not found.' }, { status: 404 });
    }
    const buffer = await backend.media.readObject(record.storageKey);
    if (!buffer) {
      return NextResponse.json({ ok: false, error: 'Media file missing.' }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': record.mimeType,
        'Content-Length': String(buffer.length),
        'Content-Disposition': `inline; filename="${record.originalFileName.replace(/"/g, '')}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid media request.' }, { status: 400 });
  }
}
