import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_RESPONSE_HEADERS,
  attachAdminSessionCookie,
  createAdminSessionToken,
  getAdminAuthConfigStatus,
  getClientIpKey,
  normalizeAdminEmail,
  verifyAdminCredentials,
  verifySameOriginCsrf,
} from '@/lib/admin/auth';
import {
  checkAdminAuthRateLimit,
  resetAdminAuthRateLimit,
} from '@/lib/admin/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!verifySameOriginCsrf(request)) {
    return NextResponse.json(
      { ok: false, error: 'Cross-origin request rejected.' },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const configStatus = getAdminAuthConfigStatus();
  if (configStatus.setupRequired) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Initial administrator setup has not been completed yet.',
        setupRequired: true,
      },
      { status: 409, headers: ADMIN_RESPONSE_HEADERS }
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

  const rawEmail =
    body && typeof body === 'object' && 'email' in body && typeof body.email === 'string'
      ? body.email
      : '';
  const password =
    body && typeof body === 'object' && 'password' in body && typeof body.password === 'string'
      ? body.password
      : '';

  const normalizedEmail = normalizeAdminEmail(rawEmail);
  if (!normalizedEmail || !password) {
    return NextResponse.json(
      { ok: false, error: 'Enter both your email address and password.' },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const rateKey = `login:${getClientIpKey(request)}:${normalizedEmail.slice(0, 64)}`;
  const rateLimit = checkAdminAuthRateLimit(rateKey);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many sign-in attempts. Try again in ${Math.ceil(rateLimit.retryAfterSec / 60)} minute(s).`,
      },
      {
        status: 429,
        headers: {
          ...ADMIN_RESPONSE_HEADERS,
          'Retry-After': String(rateLimit.retryAfterSec),
        },
      }
    );
  }

  const result = verifyAdminCredentials(normalizedEmail, password);
  if (!result.valid || !result.email) {
    return NextResponse.json(
      { ok: false, error: 'Invalid email address or password.' },
      { status: 401, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  resetAdminAuthRateLimit(rateKey);
  const token = createAdminSessionToken(result.email);
  const response = NextResponse.json(
    { ok: true, email: result.email },
    { status: 200, headers: ADMIN_RESPONSE_HEADERS }
  );
  attachAdminSessionCookie(response, request, token);
  return response;
}
