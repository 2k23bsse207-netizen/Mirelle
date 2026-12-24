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
      className={`rounded-2xl border border-[#B99A72]/55 bg-[#F3F0EA] text-[#242522] ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="w-4 h-4 shrink-0 mt-0.5 text-[#7A6142]"
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1">
            {showDimensions && (
              <p className="text-[14px] font-semibold text-[#242522]">
                {error.title}
              </p>
            )}
            <p className={`${compact ? 'text-[13px]' : 'text-[14px]'} leading-relaxed text-[#242522]`}>
              {error.message}
            </p>
          </div>

          {showDimensions && error.actualDimensions && error.minDimensions && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#FAF9F6] border border-[#EAE5DC] px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6D67]">
                  Your image
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-[#242522] tabular-nums">
                  {error.actualDimensions.width} × {error.actualDimensions.height} px
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] border border-[#B99A72]/45 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7A6142]">
                  Minimum required
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-[#242522] tabular-nums">
                  {error.minDimensions.width} × {error.minDimensions.height} px
                </p>
              </div>
            </div>
          )}

          {error.suggestion && (
            <p className={`${compact ? 'text-[12.5px]' : 'text-[13px]'} leading-relaxed text-[#565752]`}>
              {error.suggestion}
            </p>
          )}

          {error.allowChooseAnother && onChooseAnother && (
            <div className="pt-0.5">
              <button
                type="button"
                onClick={onChooseAnother}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#242522] text-[#FAF9F6] text-[12.5px] font-medium hover:bg-[#353732] transition-colors cursor-pointer whitespace-nowrap"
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
