'use client';

import { AlertCircle, Upload } from 'lucide-react';
import type { ImageValidationError } from '@/lib/imageValidation';

interface ImageValidationAlertProps {
  error: ImageValidationError;
  onChooseAnother?: () => void;
  compact?: boolean;
}

export function ImageValidationAlert({
  error,
  onChooseAnother,
  compact = false,
}: ImageValidationAlertProps) {
  const showDimensions = Boolean(error.actualDimensions && error.minDimensions);

  return (
    <div
      role="alert"
      className={`rounded-2xl border border-[var(--accent)]/55 bg-[var(--surface)] text-[var(--text)] ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-deep)]"
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1">
            {showDimensions && (
              <p className="text-[14px] font-semibold text-[var(--text)]">
                {error.title}
              </p>
            )}
            <p className={`${compact ? 'text-[13px]' : 'text-[14px]'} leading-relaxed text-[var(--text)]`}>
              {error.message}
            </p>
          </div>

          {showDimensions && error.actualDimensions && error.minDimensions && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[var(--background)] border border-[var(--surface-strong)] px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  Your image
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-[var(--text)] tabular-nums">
                  {error.actualDimensions.width} × {error.actualDimensions.height} px
                </p>
              </div>
              <div className="rounded-xl bg-[var(--background)] border border-[var(--accent)]/45 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-deep)]">
                  Minimum required
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-[var(--text)] tabular-nums">
                  {error.minDimensions.width} × {error.minDimensions.height} px
                </p>
              </div>
            </div>
          )}

          {error.suggestion && (
            <p className={`${compact ? 'text-[12.5px]' : 'text-[13px]'} leading-relaxed text-[var(--text-secondary)]`}>
              {error.suggestion}
            </p>
          )}

          {error.allowChooseAnother && onChooseAnother && (
            <div className="pt-0.5">
              <button
                type="button"
                onClick={onChooseAnother}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-fg)] text-[12.5px] font-medium hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.8} />
                Choose another image
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
