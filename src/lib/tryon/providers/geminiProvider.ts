import { GoogleGenAI } from '@google/genai';
import {
  ACCEPTED_TRYON_MIME_TYPES,
  MAX_TRYON_IMAGE_BYTES,
  TryOnProviderError,
  type TryOnEditInput,
  type TryOnEditOutput,
  type TryOnProviderAdapter,
} from '@/lib/tryon/types';
import type { TryOnProviderStatus } from '@/types/styling';

const DEFAULT_GEMINI_IMAGE_MODEL = 'gemini-3.1-flash-lite-image';
const ALLOWED_MODELS = new Set([
  'gemini-3.1-flash-lite-image',
  'gemini-nano-banana-3',
  'gemini-3-pro-image',
]);

function resolveModel(): string {
  const configured = process.env.TRYON_MODEL?.trim();
  if (configured && ALLOWED_MODELS.has(configured)) {
    return configured;
  }
  return DEFAULT_GEMINI_IMAGE_MODEL;
}

function estimateCostLabel(model: string): string {
  if (model === 'gemini-3-pro-image') return '~$0.134 per 1K–2K edit';
  if (model === 'gemini-nano-banana-3') return '~$0.034 (1K) to $0.050 (2K) per edit';
  return '~$0.034 per 1K edit';
}

function getApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

function extractImageFromInteraction(interaction: unknown): {
  data: string;
  mimeType: string;
} | null {
  if (!interaction || typeof interaction !== 'object') return null;
  const obj = interaction as {
    output_image?: { data?: string; mime_type?: string };
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; data?: string; mime_type?: string }>;
    }>;
  };

  if (obj.output_image?.data && typeof obj.output_image.data === 'string') {
    return {
      data: obj.output_image.data,
      mimeType: obj.output_image.mime_type || 'image/png',
    };
  }

  for (const step of obj.steps ?? []) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'image' && typeof block.data === 'string' && block.data.length > 0) {
          return {
            data: block.data,
            mimeType: block.mime_type || 'image/png',
          };
        }
      }
    }
  }

  return null;
}

function mapGeminiError(error: unknown): TryOnProviderError {
  if (error instanceof TryOnProviderError) return error;

  const message = error instanceof Error ? error.message : String(error ?? '');
  const lower = message.toLowerCase();

  if (lower.includes('abort') || lower.includes('timeout') || lower.includes('deadline')) {
    return new TryOnProviderError(
      'TIMEOUT',
      'The image-editing request timed out before finishing. Please try again with a slightly smaller portrait.',
      { httpStatus: 504, retryable: true }
    );
  }

  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted') || lower.includes('rate')) {
    return new TryOnProviderError(
      'RATE_LIMITED',
      'The image-editing provider is temporarily rate-limited or out of quota. Please wait a moment and retry.',
      { httpStatus: 429, retryable: true }
    );
  }

  if (lower.includes('safety') || lower.includes('prohibited') || lower.includes('blocked') || lower.includes('policy')) {
    return new TryOnProviderError(
      'SAFETY_BLOCKED',
      'The provider declined to edit this portrait under its content safety checks. Try a different clear front-facing photo.',
      { httpStatus: 422, retryable: false }
    );
  }

  if (
    lower.includes('api_key') ||
    lower.includes('permission') ||
    lower.includes('unauthorized') ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('billing') ||
    lower.includes('paid')
  ) {
    return new TryOnProviderError(
      'PROVIDER_NOT_CONFIGURED',
      'Server image-editing credentials are not enabled for this paid image model. Verify your billing-enabled Gemini API key in server configuration.',
      { httpStatus: 503, retryable: false }
    );
  }

  if (lower.includes('404') || lower.includes('not found')) {
    return new TryOnProviderError(
      'UPSTREAM_ERROR',
      'The configured Gemini image-editing model is unavailable for this account. Check TRYON_MODEL on the server.',
      { httpStatus: 502, retryable: false }
    );
  }

  return new TryOnProviderError(
    'UPSTREAM_ERROR',
    'Unable to complete the virtual try-on preview right now. Please try again shortly.',
    { httpStatus: 502, retryable: true }
  );
}

export class GeminiTryOnProvider implements TryOnProviderAdapter {
  readonly id = 'gemini';

  getStatus(): TryOnProviderStatus {
    const apiKey = getApiKey();
    const model = resolveModel();

    return {
      configured: Boolean(apiKey),
      provider: 'Google Gemini Image API',
      model,
      maxBytes: MAX_TRYON_IMAGE_BYTES,
      acceptedMimeTypes: [...ACCEPTED_TRYON_MIME_TYPES],
      retentionPolicy:
        'Single-turn stateless call (store: false). Mirelle stores zero uploaded or edited images on its server.',
      estimatedCostUsd: estimateCostLabel(model),
      ...(apiKey
        ? {}
        : {
            reason:
              'GEMINI_API_KEY is not configured in the server environment. Live virtual try-on generation is disabled until server credentials are provided.',
          }),
    };
  }

  async editPortrait(input: TryOnEditInput): Promise<TryOnEditOutput> {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new TryOnProviderError(
        'PROVIDER_NOT_CONFIGURED',
        'Live virtual try-on requires a server-side GEMINI_API_KEY. No image was modified or fabricated.',
        { httpStatus: 503, retryable: false }
      );
    }

    const model = resolveModel();
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 90_000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    try {
      const responseFormat =
        model === 'gemini-nano-banana-3' || model === 'gemini-3-pro-image'
          ? { type: 'image' as const, image_size: '1K' as const }
          : { type: 'image' as const };

      const interaction = await ai.interactions.create(
        {
          model,
          input: [
            {
              type: 'image',
              data: input.imageBase64,
              mime_type: input.mimeType,
            },
            {
              type: 'text',
              text: input.prompt,
            },
          ],
          response_format: responseFormat,
          store: false,
        },
        { signal: input.signal }
      );

      const image = extractImageFromInteraction(interaction);
      if (!image) {
        throw new TryOnProviderError(
          'SAFETY_BLOCKED',
          'The provider returned no edited image for this request. Try adjusting lighting or selecting another style.',
          { httpStatus: 422, retryable: true }
        );
      }

      return {
        imageBase64: image.data,
        mimeType: image.mimeType,
        provider: 'Google Gemini Image API',
        model,
      };
    } catch (error) {
      throw mapGeminiError(error);
    }
  }
}
