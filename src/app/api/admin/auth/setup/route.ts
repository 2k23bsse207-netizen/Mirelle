import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_RESPONSE_HEADERS,
  attachAdminSessionCookie,
  claimFirstRunAdmin,
  createAdminSessionToken,
  getClientIpKey,
  verifySameOriginCsrf,
} from '@/lib/admin/auth';
import { checkAdminAuthRateLimit } from '@/lib/admin/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!verifySameOriginCsrf(request)) {
    return NextResponse.json(
      { ok: false, error: 'Cross-origin request rejected.' },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const ipKey = `setup:${getClientIpKey(request)}`;
  const rateLimit = checkAdminAuthRateLimit(ipKey);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many setup attempts. Please wait and try again.' },
      {
        status: 429,
        headers: {
          ...ADMIN_RESPONSE_HEADERS,
          'Retry-After': String(rateLimit.retryAfterSec),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid request body.' },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const email =
    body && typeof body === 'object' && 'email' in body && typeof body.email === 'string'
      ? body.email
      : '';
  const password =
    body && typeof body === 'object' && 'password' in body && typeof body.password === 'string'
      ? body.password
      : '';

  const claimed = claimFirstRunAdmin(email, password);
  if (!claimed.ok) {
    return NextResponse.json(
      { ok: false, error: claimed.error },
      { status: claimed.status, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const token = createAdminSessionToken(claimed.email);
  const response = NextResponse.json(
    { ok: true, email: claimed.email },
    { status: 201, headers: ADMIN_RESPONSE_HEADERS }
  );
  attachAdminSessionCookie(response, request, token);
  return response;
}
