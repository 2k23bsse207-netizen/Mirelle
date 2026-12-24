import { NextRequest, NextResponse } from 'next/server';
import {
  BEARD_DENSITY_OPTIONS,
  FRAME_FINISH_OPTIONS,
  FRAME_WIDTH_OPTIONS,
  FRINGE_OPTIONS,
  HAIR_TEXTURE_OPTIONS,
  NECKLINE_OPTIONS,
  PARTING_OPTIONS,
  findTryOnPreset,
} from '@/data/tryOnPresets';
import { getTryOnProvider } from '@/lib/tryon';
import { buildTryOnPrompt } from '@/lib/tryon/promptBuilder';
import { checkTryOnRateLimit } from '@/lib/tryon/rateLimit';
import {
  ACCEPTED_TRYON_MIME_TYPES,
  MAX_TRYON_IMAGE_BYTES,
  TryOnProviderError,
  type AcceptedTryOnMimeType,
} from '@/lib/tryon/types';
import type {
  FaceShapeId,
  TryOnCategory,
  TryOnErrorResponse,
  TryOnFramingHints,
  TryOnModifiers,
  TryOnSuccessResponse,
} from '@/types/styling';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_CATEGORIES = new Set<TryOnCategory>(['hairstyle', 'eyewear', 'beard']);
const ALLOWED_MIME = new Set<string>(ACCEPTED_TRYON_MIME_TYPES);
const ALLOWED_SHAPES = new Set<FaceShapeId>([
  'oval',
  'round',
  'square',
  'heart',
  'diamond',
  'oblong',
]);

const FRINGE_IDS = new Set(FRINGE_OPTIONS.map((o) => o.id));
const PARTING_IDS = new Set(PARTING_OPTIONS.map((o) => o.id));
const TEXTURE_IDS = new Set(HAIR_TEXTURE_OPTIONS.map((o) => o.id));
const DENSITY_IDS = new Set(BEARD_DENSITY_OPTIONS.map((o) => o.id));
const NECKLINE_IDS = new Set(NECKLINE_OPTIONS.map((o) => o.id));
const WIDTH_IDS = new Set(FRAME_WIDTH_OPTIONS.map((o) => o.id));
const FINISH_IDS = new Set(FRAME_FINISH_OPTIONS.map((o) => o.id));

const JSON_HEADERS = {
  'Cache-Control': 'no-store, private',
};

function errorJson(
  code: TryOnErrorResponse['code'],
  error: string,
  status: number,
  retryable: boolean,
  extraHeaders?: Record<string, string>
) {
  const body: TryOnErrorResponse = { ok: false, code, error, retryable };
  return NextResponse.json(body, {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function getClientKey(request: NextRequest): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'local-client';
}

function verifyImageMagicBytes(
  bytes: Buffer,
  claimedMime: AcceptedTryOnMimeType
): boolean {
  if (bytes.length < 12) return false;
  if (claimedMime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (claimedMime === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (claimedMime === 'image/webp') {
    const riff = bytes.subarray(0, 4).toString('ascii');
    const webp = bytes.subarray(8, 12).toString('ascii');
    return riff === 'RIFF' && webp === 'WEBP';
  }
  return false;
}

function sanitizeModifiers(raw: unknown): TryOnModifiers {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: TryOnModifiers = {};

  if (typeof src.fringe === 'string' && FRINGE_IDS.has(src.fringe as never)) {
    out.fringe = src.fringe as TryOnModifiers['fringe'];
  }
  if (typeof src.parting === 'string' && PARTING_IDS.has(src.parting as never)) {
    out.parting = src.parting as TryOnModifiers['parting'];
  }
  if (typeof src.hairTexture === 'string' && TEXTURE_IDS.has(src.hairTexture as never)) {
    out.hairTexture = src.hairTexture as TryOnModifiers['hairTexture'];
  }
  if (typeof src.beardDensity === 'string' && DENSITY_IDS.has(src.beardDensity as never)) {
    out.beardDensity = src.beardDensity as TryOnModifiers['beardDensity'];
  }
  if (typeof src.neckline === 'string' && NECKLINE_IDS.has(src.neckline as never)) {
    out.neckline = src.neckline as TryOnModifiers['neckline'];
  }
  if (typeof src.frameWidth === 'string' && WIDTH_IDS.has(src.frameWidth as never)) {
    out.frameWidth = src.frameWidth as TryOnModifiers['frameWidth'];
  }
  if (typeof src.frameFinish === 'string' && FINISH_IDS.has(src.frameFinish as never)) {
    out.frameFinish = src.frameFinish as TryOnModifiers['frameFinish'];
  }

  return out;
}

function clampFinite(val: unknown, min: number, max: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  return Math.min(max, Math.max(min, val));
}

function sanitizeFramingHints(raw: unknown): TryOnFramingHints | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const out: TryOnFramingHints = {};

  if (typeof src.faceShape === 'string' && ALLOWED_SHAPES.has(src.faceShape as FaceShapeId)) {
    out.faceShape = src.faceShape as FaceShapeId;
  }
  const ratio = clampFinite(src.faceHeightToWidthRatio, 0.8, 2.2);
  if (ratio !== undefined) out.faceHeightToWidthRatio = ratio;

  const roll = clampFinite(src.rollDeg, -45, 45);
  if (roll !== undefined) out.rollDeg = roll;

  const wf = clampFinite(src.faceWidthFraction, 0.05, 1);
  if (wf !== undefined) out.faceWidthFraction = wf;

  const hf = clampFinite(src.faceHeightFraction, 0.05, 1);
  if (hf !== undefined) out.faceHeightFraction = hf;

  if (
    src.lightingStatus === 'optimal' ||
    src.lightingStatus === 'dim' ||
    src.lightingStatus === 'bright' ||
    src.lightingStatus === 'uneven'
  ) {
    out.lightingStatus = src.lightingStatus;
  }

  if (
    src.poseStatus === 'centered' ||
    src.poseStatus === 'mild_tilt' ||
    src.poseStatus === 'strong_turn'
  ) {
    out.poseStatus = src.poseStatus;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export async function GET() {
  const provider = getTryOnProvider();
  return NextResponse.json(provider.getStatus(), {
    status: 200,
    headers: JSON_HEADERS,
  });
}

export async function POST(request: NextRequest) {
  // Lightweight content-length guard before parsing JSON into memory
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    // Base64 inflates size by ~33%, allow headroom for JSON fields (~12 MB raw JSON cap)
    if (Number.isFinite(contentLength) && contentLength > 12 * 1024 * 1024) {
      return errorJson(
        'IMAGE_TOO_LARGE',
        'Uploaded portrait exceeds the 8 MB limit. Please resize or compress your photo and retry.',
        413,
        false
      );
    }
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return errorJson('INVALID_REQUEST', 'Request body must be a JSON object.', 400, false);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return errorJson('INVALID_REQUEST', 'Malformed JSON request payload.', 400, false);
  }

  // Require explicit consent before touching external APIs or even burning rate limit
  if (body.consent !== true) {
    return errorJson(
      'CONSENT_REQUIRED',
      'Please confirm one-time processing consent before generating a virtual try-on preview.',
      400,
      false
    );
  }

  const category = body.category;
  if (typeof category !== 'string' || !ALLOWED_CATEGORIES.has(category as TryOnCategory)) {
    return errorJson('INVALID_REQUEST', 'Invalid styling category.', 400, false);
  }

  const styleId = body.styleId;
  if (typeof styleId !== 'string' || styleId.trim().length === 0 || styleId.length > 64) {
    return errorJson('INVALID_REQUEST', 'Invalid style selection.', 400, false);
  }

  const preset = findTryOnPreset(category as TryOnCategory, styleId.trim());
  if (!preset) {
    return errorJson(
      'INVALID_REQUEST',
      'Selected style preset was not found in the Mirelle catalog.',
      400,
      false
    );
  }

  const mimeType = body.mimeType;
  if (typeof mimeType !== 'string' || !ALLOWED_MIME.has(mimeType)) {
    return errorJson(
      'UNSUPPORTED_MEDIA',
      'Only JPEG, PNG, and WebP portrait photographs are supported.',
      415,
      false
    );
  }

  const rawBase64 = body.imageBase64;
  if (typeof rawBase64 !== 'string' || rawBase64.trim().length === 0) {
    return errorJson('INVALID_REQUEST', 'Missing portrait image data.', 400, false);
  }

  // Strip optional data URL prefix if client ever sends it, and remove whitespace
  const cleanedBase64 = rawBase64
    .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    .replace(/\s+/g, '');

  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleanedBase64)) {
    return errorJson('INVALID_REQUEST', 'Image payload is not valid base64 data.', 400, false);
  }

  const decodedBytes = Buffer.from(cleanedBase64, 'base64');
  if (decodedBytes.length === 0) {
    return errorJson('INVALID_REQUEST', 'Decoded portrait image is empty.', 400, false);
  }
  if (decodedBytes.length > MAX_TRYON_IMAGE_BYTES) {
    return errorJson(
      'IMAGE_TOO_LARGE',
      'Uploaded portrait exceeds the 8 MB limit. Please resize or compress your photo and retry.',
      413,
      false
    );
  }

  if (!verifyImageMagicBytes(decodedBytes, mimeType as AcceptedTryOnMimeType)) {
    return errorJson(
      'UNSUPPORTED_MEDIA',
      'Image bytes do not match the declared JPEG, PNG, or WebP format.',
      415,
      false
    );
  }

  // Rate limit only after input validation passes
  const rateResult = checkTryOnRateLimit(getClientKey(request));
  if (!rateResult.allowed) {
    return errorJson(
      'RATE_LIMITED',
      `Preview limit reached (10 previews per 10 minutes). Please retry in ${rateResult.retryAfterSec} seconds.`,
      429,
      true,
      { 'Retry-After': String(rateResult.retryAfterSec) }
    );
  }

  const provider = getTryOnProvider();
  const status = provider.getStatus();
  if (!status.configured) {
    return errorJson(
      'PROVIDER_NOT_CONFIGURED',
      status.reason ?? 'Virtual try-on API credentials are not configured on the server.',
      503,
      false
    );
  }

  const modifiers = sanitizeModifiers(body.modifiers);
  const framingHints = sanitizeFramingHints(body.framingHints);
  const prompt = buildTryOnPrompt({
    category: category as TryOnCategory,
    preset,
    modifiers,
    framingHints,
  });

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), 85_000);
  const startedAt = Date.now();

  try {
    const output = await provider.editPortrait({
      imageBase64: cleanedBase64,
      mimeType: mimeType as AcceptedTryOnMimeType,
      category: category as TryOnCategory,
      preset,
      modifiers,
      prompt,
      framingHints,
      signal: controller.signal,
    });

    const response: TryOnSuccessResponse = {
      ok: true,
      imageDataUrl: `data:${output.mimeType};base64,${output.imageBase64}`,
      mimeType: output.mimeType,
      provider: output.provider,
      model: output.model,
      styleId: preset.id,
      category: category as TryOnCategory,
      processingMs: Date.now() - startedAt,
      notice:
        'AI-generated preview for visual exploration only. Not retained on Mirelle servers; lighting, texture, and minor facial nuances can vary from real-world results.',
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        'X-RateLimit-Remaining': String(rateResult.remaining),
      },
    });
  } catch (err) {
    if (err instanceof TryOnProviderError) {
      return errorJson(err.code, err.message, err.httpStatus, err.retryable);
    }
    return errorJson(
      'UPSTREAM_ERROR',
      'Unexpected server error while generating the try-on preview.',
      502,
      true
    );
  } finally {
    clearTimeout(timeoutHandle);
  }
}
