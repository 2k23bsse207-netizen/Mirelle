import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_RESPONSE_HEADERS,
  getAdminAuthConfigStatus,
  getAdminSessionFromRequest,
} from '@/lib/admin/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const session = getAdminSessionFromRequest(request);
  const configStatus = getAdminAuthConfigStatus();

  return NextResponse.json(
    {
      ok: true,
      authenticated: Boolean(session),
      configured: configStatus.configured,
      setupRequired: configStatus.setupRequired,
      source: configStatus.source,
      email: session ? session.sub : null,
    },
    { status: 200, headers: ADMIN_RESPONSE_HEADERS }
  );
}
