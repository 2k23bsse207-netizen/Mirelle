import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_RESPONSE_HEADERS,
  clearAdminSessionCookie,
  verifySameOriginCsrf,
} from '@/lib/admin/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!verifySameOriginCsrf(request)) {
    return NextResponse.json(
      { ok: false, error: 'Cross-origin request rejected.' },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: ADMIN_RESPONSE_HEADERS }
  );
  clearAdminSessionCookie(response, request);
  return response;
}
