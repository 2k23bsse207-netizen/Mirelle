import { NextResponse, type NextRequest } from 'next/server';

const ADMIN_SESSION_COOKIE = 'mirelle_admin_session';

function addSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  response.headers.set('Cache-Control', 'no-store, private');
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect non-auth admin API endpoints at the proxy boundary too.
  if (pathname.startsWith('/api/admin/')) {
    if (pathname.startsWith('/api/admin/auth/')) {
      return addSecurityHeaders(NextResponse.next());
    }
    const cookieVal = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    if (!cookieVal || !cookieVal.includes('.')) {
      return addSecurityHeaders(
        NextResponse.json(
          { ok: false, error: 'Authentication required.' },
          { status: 401 }
        )
      );
    }
    return addSecurityHeaders(NextResponse.next());
  }

  // Protect /admin pages (except /admin/login). Full cryptographic verification
  // is always executed again in the Node.js Server Component layout & handlers.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (pathname === '/admin/login' || pathname.startsWith('/admin/login/')) {
      return addSecurityHeaders(NextResponse.next());
    }

    const cookieVal = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    if (!cookieVal || !cookieVal.includes('.')) {
      const loginUrl = new URL('/admin/login', request.url);
      if (pathname !== '/admin') {
        loginUrl.searchParams.set('next', pathname);
      }
      return addSecurityHeaders(NextResponse.redirect(loginUrl));
    }

    return addSecurityHeaders(NextResponse.next());
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/admin/:path*'],
};
