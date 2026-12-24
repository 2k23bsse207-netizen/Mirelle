import { GeminiTryOnProvider } from '@/lib/tryon/providers/geminiProvider';
import type { TryOnProviderAdapter } from '@/lib/tryon/types';

/**
 * Modular server-side provider factory.
 * Future adapters (e.g. OpenAI Images or FLUX Kontext/BFL) can be registered
 * here without changing API route handlers or client studio components.
 */
export function getTryOnProvider(): TryOnProviderAdapter {
  const configured = (process.env.TRYON_PROVIDER?.trim() || 'gemini').toLowerCase();

  switch (configured) {
    case 'gemini':
    default:
      return new GeminiTryOnProvider();
  }
}
