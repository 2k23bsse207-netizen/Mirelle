import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_RESPONSE_HEADERS,
  getAdminSessionFromRequest,
  verifySameOriginCsrf,
  type AdminSessionPayload,
} from './auth';
import { FirebaseNotConfiguredError } from '@/lib/storage/adapters/firebase/firebaseAdapter';
import { ValidationError } from '@/lib/storage/validation';

export function adminJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: ADMIN_RESPONSE_HEADERS });
}

export function requireAdminApi(
  request: NextRequest,
  options: { checkCsrf?: boolean } = {}
): { session: AdminSessionPayload } | { errorResponse: NextResponse } {
  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return {
      errorResponse: adminJson({ ok: false, error: 'Authentication required.' }, 401),
    };
  }
  if (options.checkCsrf && !verifySameOriginCsrf(request)) {
    return {
      errorResponse: adminJson(
        { ok: false, error: 'Invalid request origin. Refresh and try again.' },
        403
      ),
    };
  }
  return { session };
}

export function handleAdminApiError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof ValidationError) {
    return adminJson({ ok: false, error: error.message }, error.status);
  }
  if (error instanceof FirebaseNotConfiguredError) {
    return adminJson({ ok: false, error: error.message }, error.status);
  }
  console.error('[mirelle-admin-api]', error);
  return adminJson({ ok: false, error: fallbackMessage }, 500);
}
