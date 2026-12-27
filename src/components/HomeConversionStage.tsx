import { ArrowRight, Play } from 'lucide-react';
import Link from 'next/link';

export function HomeConversionStage() {
  return (
    <section
      aria-labelledby="conversion-title"
      className="relative overflow-hidden rounded-[20px] border border-[var(--banner-border)] bg-[var(--banner-base)] text-[var(--banner-text)] shadow-[var(--banner-shadow)]"
    >
      {/* Subtle silk drapery ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(45% 110% at 6% 80%, var(--banner-glow), transparent 65%), radial-gradient(42% 100% at 96% 20%, var(--banner-glow), transparent 65%)',
        }}
      />

      {/* Flowing translucent wave accents inside banner edges */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 220"
        fill="none"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
      >
        <path
          d="M-20 180 C120 90, 220 200, 380 120"
          stroke="var(--banner-accent)"
          strokeOpacity="0.24"
          strokeWidth="1.2"
        />
        <path
          d="M840 100 C980 20, 1080 150, 1220 40"
          stroke="var(--banner-accent)"
          strokeOpacity="0.24"
          strokeWidth="1.2"
        />
        <path
          d="M900 180 C1020 110, 1110 190, 1220 110"
          stroke="var(--banner-accent)"
          strokeOpacity="0.16"
          strokeWidth="1"
        />
      </svg>

      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-7 sm:gap-8 px-5 py-9 sm:px-12 sm:py-12 lg:py-14">
        {/* Left headline */}
        <div className="md:col-span-7 md:pr-8 md:border-r md:border-[var(--banner-border)] space-y-3">
          <div className="flex items-center gap-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--banner-accent)]">
              Ready to Explore
            </p>
            <span aria-hidden="true" className="h-px w-10 bg-[var(--banner-accent)]/40" />
          </div>

          <h2
            id="conversion-title"
            className="font-serif text-[clamp(1.85rem,3.1vw,2.65rem)] leading-[1.08] tracking-[-0.015em] text-[var(--banner-text)]"
          >
            Find styles grounded
            <br />
            in <em className="italic text-[var(--banner-accent)]">your</em> proportions.
          </h2>
        </div>

        {/* Right copy + buttons */}
        <div className="md:col-span-5 space-y-5 md:pl-4">
          <p className="text-[13.5px] leading-[1.65] text-[var(--banner-muted)] max-w-[36ch]">
            Unlock a more confident you with personalized style recommendations.
          </p>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
            <Link
              href="/detector"
              className="group inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--banner-btn-bg)] px-6 py-2.5 text-[13px] font-semibold text-[var(--banner-btn-fg)] transition-all duration-200 hover:bg-[var(--banner-btn-hover)] active:scale-[0.98]"
            >
              Analyze Your Face
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/try-on"
              className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--banner-border)] px-5 py-2.5 text-[13px] font-medium text-[var(--banner-text)] transition-colors hover:border-[var(--banner-accent)]"
            >
              <Play className="h-3 w-3 fill-current" />
              Try-On Studio
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
