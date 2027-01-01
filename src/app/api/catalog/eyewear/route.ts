import { NextResponse } from 'next/server';
import { loadPublicEyewearCatalog } from '@/lib/catalog/publicCatalog';

export const dynamic = 'force-dynamic';

/**
 * Public read-only eyewear catalogue endpoint.
 * Strictly returns published products and active approved 3D model metadata only.
 */
export async function GET() {
  const catalog = await loadPublicEyewearCatalog();
  return NextResponse.json(
    { ok: true, ...catalog },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    }
  );
}
