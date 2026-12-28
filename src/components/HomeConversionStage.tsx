import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

export function HomeConversionStage() {
  return (
    <section
      aria-labelledby="conversion-title"
      className="rounded-[24px] border border-[var(--border)] bg-[var(--banner-base)] px-6 py-12 sm:px-12 sm:py-16 lg:px-16 text-center"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
          Start Your Analysis
        </p>

        <h2
          id="conversion-title"
          className="font-serif text-[clamp(2rem,3.8vw,3.1rem)] leading-[1.08] tracking-[-0.015em] text-[var(--text)]"
        >
          Ready to discover what suits you?
        </h2>

        <p className="mx-auto max-w-[46ch] text-[15px] leading-[1.65] text-[var(--text-secondary)]">
          Upload a clear front-facing photo to get your face shape, real proportion measurements,
          and tailored styling guidance in seconds.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
          <Link
            href="/detector"
            className="group btn-primary min-h-[48px] w-full sm:w-auto justify-center whitespace-nowrap px-7 py-3 text-[14px]"
          >
            Analyze My Face
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <Link
            href="/try-on"
            className="btn-secondary min-h-[48px] w-full sm:w-auto justify-center whitespace-nowrap px-6 py-3 text-[14px]"
          >
            Explore Virtual Try-On
          </Link>
        </div>

        <p className="pt-1 text-[12px] text-[var(--text-muted)]">
          On-device analysis <span aria-hidden="true" className="mx-1.5">·</span> Free to use <span aria-hidden="true" className="mx-1.5">·</span> No sign-up required
        </p>
      </div>
    </section>
  );
}
