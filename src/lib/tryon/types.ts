import type {
  TryOnCategory,
  TryOnFramingHints,
  TryOnModifiers,
  TryOnPreset,
  TryOnProviderStatus,
} from '@/types/styling';

export const ACCEPTED_TRYON_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AcceptedTryOnMimeType = (typeof ACCEPTED_TRYON_MIME_TYPES)[number];

/** Maximum decoded upload payload allowed for server-side editing (8 MB). */
export const MAX_TRYON_IMAGE_BYTES = 8 * 1024 * 1024;

export interface TryOnEditInput {
  imageBase64: string;
  mimeType: AcceptedTryOnMimeType;
  category: TryOnCategory;
  preset: TryOnPreset;
  modifiers: TryOnModifiers;
  prompt: string;
  framingHints?: TryOnFramingHints;
  signal: AbortSignal;
}

export interface TryOnEditOutput {
  imageBase64: string;
  mimeType: string;
  provider: string;
  model: string;
}

export class TryOnProviderError extends Error {
  readonly code:
    | 'PROVIDER_NOT_CONFIGURED'
    | 'SAFETY_BLOCKED'
    | 'RATE_LIMITED'
    | 'TIMEOUT'
    | 'UPSTREAM_ERROR';
  readonly httpStatus: number;
  readonly retryable: boolean;

  constructor(
    code: TryOnProviderError['code'],
    message: string,
    options?: { httpStatus?: number; retryable?: boolean }
  ) {
    super(message);
    this.name = 'TryOnProviderError';
    this.code = code;
    this.httpStatus =
      options?.httpStatus ??
      (code === 'PROVIDER_NOT_CONFIGURED'
        ? 503
        : code === 'RATE_LIMITED'
          ? 429
          : code === 'SAFETY_BLOCKED'
            ? 422
            : code === 'TIMEOUT'
              ? 504
              : 502);
    this.retryable =
      options?.retryable ?? (code === 'RATE_LIMITED' || code === 'TIMEOUT' || code === 'UPSTREAM_ERROR');
  }
}

export interface TryOnProviderAdapter {
  readonly id: string;
  getStatus(): TryOnProviderStatus;
  editPortrait(input: TryOnEditInput): Promise<TryOnEditOutput>;
}
