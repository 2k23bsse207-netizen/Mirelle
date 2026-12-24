import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

export function HomeConversionStage() {
  return (
    <div className="relative overflow-hidden rounded-[26px] bg-[#242522] text-[#FAF9F6] px-8 py-14 sm:px-14 sm:py-18 lg:px-16 lg:py-20">
      {/* Calm champagne-bronze top hairline framing the closing band on mobile */}
      <div
        aria-hidden="true"
        className="pointer-events-none mb-8 h-px w-12 bg-[#B99A72]/60 lg:hidden"
      />

      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-10">
        <div className="space-y-4 max-w-xl">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="hidden lg:inline-block h-px w-8 bg-[#B99A72]/70" />
            <p className="text-[12px] font-medium tracking-[0.06em] text-[#E4CFAF]">
              Ready when you are
            </p>
          </div>
          <h2 className="font-serif text-[clamp(2.25rem,3.8vw,3.35rem)] leading-[1.05] text-[#FAF9F6] text-balance">
            Find styles grounded in <em className="italic text-[#E4CFAF]">your</em> proportions.
          </h2>
          <p className="text-[15px] leading-[1.68] text-[#FAF9F6]/78 max-w-md">
            Upload a clear photo or use the live camera—no account required.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3.5 shrink-0">
          <Link
            href="/detector"
            className="group btn-on-dark min-h-[48px] px-8 py-3.5 text-[14.5px] whitespace-nowrap"
          >
            Analyze Your Face
            <ArrowRight className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1" />
          </Link>
          <Link
            href="/hairstyles"
            className="min-h-[48px] inline-flex items-center justify-center px-7 py-3.5 rounded-full border border-[#FAF9F6]/22 text-[#FAF9F6] hover:bg-[#FAF9F6]/12 hover:border-[#E4CFAF]/50 active:scale-[0.98] text-[14px] font-medium transition-[background-color,border-color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap"
          >
            Explore Your Style
          </Link>
        </div>
      </div>
    </div>
  );
}
