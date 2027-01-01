import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextRequest, NextResponse } from 'next/server';
import { resolveLocalDataPaths } from '@/lib/storage/adapters/local/fileStore';

export const ADMIN_SESSION_COOKIE = 'mirelle_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const SCRYPT_KEYLEN = 64;

export interface AdminSessionPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
  ver: number;
}

interface StoredClaimedAdmin {
  email: string;
  passwordSalt: string;
  passwordHashHex: string;
  claimedAt: number;
  version: number;
}

const globalAdminState = globalThis as typeof globalThis & {
  __mirelleAdminSessionSecret?: Buffer;
  __mirelleClaimedAdmin?: StoredClaimedAdmin | null;
  __mirelleClaimedAdminLoaded?: boolean;
  __mirelleAdminSessionVersion?: number;
};

function getAuthStorePath(): string {
  const paths = resolveLocalDataPaths();
  return path.join(paths.dbDir, 'auth.json');
}

function loadClaimedAdminFromDisk(): StoredClaimedAdmin | null {
  if (globalAdminState.__mirelleClaimedAdminLoaded) {
    return globalAdminState.__mirelleClaimedAdmin ?? null;
  }
  globalAdminState.__mirelleClaimedAdminLoaded = true;
  try {
    const raw = fs.readFileSync(getAuthStorePath(), 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredClaimedAdmin>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.passwordSalt === 'string' &&
      typeof parsed.passwordHashHex === 'string' &&
      typeof parsed.claimedAt === 'number' &&
      typeof parsed.version === 'number'
    ) {
      globalAdminState.__mirelleClaimedAdmin = parsed as StoredClaimedAdmin;
      globalAdminState.__mirelleAdminSessionVersion = parsed.version;
      return parsed as StoredClaimedAdmin;
    }
  } catch {
    // Missing or unreadable auth record simply means unclaimed.
  }
  globalAdminState.__mirelleClaimedAdmin = null;
  return null;
}

function saveClaimedAdminToDisk(record: StoredClaimedAdmin): void {
  const filePath = getAuthStorePath();
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(record, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tempPath, filePath);
}

function getSessionSecret(): Buffer {
  const fromEnv = process.env.ADMIN_SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    return crypto.createHash('sha256').update(fromEnv).digest();
  }
  if (!globalAdminState.__mirelleAdminSessionSecret) {
    globalAdminState.__mirelleAdminSessionSecret = crypto.randomBytes(32);
  }
  return globalAdminState.__mirelleAdminSessionSecret;
}

function getSessionVersion(): number {
  loadClaimedAdminFromDisk();
  return globalAdminState.__mirelleAdminSessionVersion ?? 1;
}

export function normalizeAdminEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidAdminEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function hashPasswordWithSalt(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), SCRYPT_KEYLEN);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function getEnvAdminCredentials(): { email: string; password: string } | null {
  const rawEmail = process.env.ADMIN_EMAIL?.trim() ?? '';
  const rawPassword = process.env.ADMIN_PASSWORD ?? '';
  if (!rawEmail || !rawPassword) return null;
  return {
    email: normalizeAdminEmail(rawEmail),
    password: rawPassword,
  };
}

export function getAdminAuthConfigStatus(): {
  source: 'env' | 'claimed' | 'unconfigured';
  configured: boolean;
  setupRequired: boolean;
  configuredEmailHint: string | null;
} {
  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    return {
      source: 'env',
      configured: true,
      setupRequired: false,
      configuredEmailHint: null,
    };
  }
  if (loadClaimedAdminFromDisk()) {
    return {
      source: 'claimed',
      configured: true,
      setupRequired: false,
      configuredEmailHint: null,
    };
  }
  return {
    source: 'unconfigured',
    configured: false,
    setupRequired: true,
    configuredEmailHint: null,
  };
}

export function claimFirstRunAdmin(email: string, password: string): {
  ok: true;
  email: string;
} | {
  ok: false;
  error: string;
  status: number;
} {
  // Environment-configured credentials always override and lock first-run setup.
  if (getEnvAdminCredentials()) {
    return {
      ok: false,
      error: 'Administrator credentials are already configured via environment variables.',
      status: 403,
    };
  }
  if (loadClaimedAdminFromDisk()) {
    return {
      ok: false,
      error: 'Initial administrator setup has already been completed.',
      status: 403,
    };
  }

  const normalized = normalizeAdminEmail(email);
  if (!isValidAdminEmail(normalized)) {
    return { ok: false, error: 'Enter a valid administrator email address.', status: 400 };
  }
  if (password.length < 10) {
    return { ok: false, error: 'Password must be at least 10 characters long.', status: 400 };
  }
  if (password.length > 200) {
    return { ok: false, error: 'Password exceeds maximum allowed length.', status: 400 };
  }

  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasswordWithSalt(password, saltHex).toString('hex');
  const nextVer = getSessionVersion() + 1;

  globalAdminState.__mirelleAdminSessionVersion = nextVer;
  const claimedRecord: StoredClaimedAdmin = {
    email: normalized,
    passwordSalt: saltHex,
    passwordHashHex: hashHex,
    claimedAt: Date.now(),
    version: nextVer,
  };
  globalAdminState.__mirelleClaimedAdmin = claimedRecord;
  globalAdminState.__mirelleClaimedAdminLoaded = true;
  saveClaimedAdminToDisk(claimedRecord);

  return { ok: true, email: normalized };
}

export function verifyAdminCredentials(email: string, password: string): {
  valid: boolean;
  email: string | null;
} {
  const normalized = normalizeAdminEmail(email);
  if (!normalized || !password || password.length > 200) {
    return { valid: false, email: null };
  }

  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    // Always perform constant-time comparisons for both email and password.
    const emailMatch = timingSafeStringEqual(normalized, envCreds.email);
    const passwordMatch = timingSafeStringEqual(password, envCreds.password);
    return {
      valid: emailMatch && passwordMatch,
      email: emailMatch && passwordMatch ? envCreds.email : null,
    };
  }

  const claimed = loadClaimedAdminFromDisk();
  if (!claimed) {
    return { valid: false, email: null };
  }

  const emailMatch = timingSafeStringEqual(normalized, claimed.email);
  const candidateHash = hashPasswordWithSalt(password, claimed.passwordSalt);
  const expectedHash = Buffer.from(claimed.passwordHashHex, 'hex');
  const passwordMatch =
    candidateHash.length === expectedHash.length &&
    crypto.timingSafeEqual(candidateHash, expectedHash);

  return {
    valid: emailMatch && passwordMatch,
    email: emailMatch && passwordMatch ? claimed.email : null,
  };
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signTokenPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createAdminSessionToken(email: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    sub: normalizeAdminEmail(email),
    role: 'admin',
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(16).toString('hex'),
    ver: getSessionVersion(),
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signTokenPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminSessionToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) return null;

  const expectedSignature = signTokenPayload(encodedPayload);
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const candidate = parsed as Partial<AdminSessionPayload>;
  const nowSec = Math.floor(Date.now() / 1000);

  if (
    typeof candidate.sub !== 'string' ||
    candidate.role !== 'admin' ||
    typeof candidate.iat !== 'number' ||
    typeof candidate.exp !== 'number' ||
    typeof candidate.jti !== 'string' ||
    typeof candidate.ver !== 'number'
  ) {
    return null;
  }

  if (candidate.exp <= nowSec || candidate.iat > nowSec + 60) return null;
  if (candidate.ver !== getSessionVersion()) return null;

  // Ensure session email still matches the currently active credential source.
  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    if (!timingSafeStringEqual(candidate.sub, envCreds.email)) return null;
  } else {
    const claimed = loadClaimedAdminFromDisk();
    if (!claimed || !timingSafeStringEqual(candidate.sub, claimed.email)) return null;
  }

  return candidate as AdminSessionPayload;
}

export function isHttpsRequest(request: NextRequest): boolean {
  const fwdProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (fwdProto === 'https') return true;
  if (request.url.startsWith('https://')) return true;
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  if (!host) return true;
  // Only relax Secure cookie attribute for plain local loopback development.
  return !/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host);
}

export function attachAdminSessionCookie(
  response: NextResponse,
  request: NextRequest,
  token: string
): void {
  const secure = isHttpsRequest(request);
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  response.headers.append('Set-Cookie', parts.join('; '));
}

export function clearAdminSessionCookie(
  response: NextResponse,
  request: NextRequest
): void {
  const secure = isHttpsRequest(request);
  const parts = [
    `${ADMIN_SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  response.headers.append('Set-Cookie', parts.join('; '));
}

export function verifySameOriginCsrf(request: NextRequest): boolean {
  const customHeader = request.headers.get('x-requested-with');
  const expectedHost = (
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    ''
  )
    .split(',')[0]
    ?.trim()
    .toLowerCase();

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (expectedHost && originHost === expectedHost) return true;
      return false;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (expectedHost && refererHost === expectedHost) return true;
      return false;
    } catch {
      return false;
    }
  }

  return customHeader === 'mirelle-admin';
}

export function getClientIpKey(request: NextRequest): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'local-client';
}

export function getAdminSessionFromRequest(request: NextRequest): AdminSessionPayload | null {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export async function requireAdminSession(): Promise<AdminSessionPayload> {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }
  return session;
}

export const ADMIN_RESPONSE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, private',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};
