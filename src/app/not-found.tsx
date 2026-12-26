import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { ContourProfileMark } from '@/components/FacialGeometryArtwork';

export default function NotFound() {
  return (
    <section className="bg-[var(--background)] text-[var(--text)] min-h-[70vh] flex items-center">
      <div className="mx-auto max-w-[1360px] px-6 lg:px-10 py-28 lg:py-36 flex flex-col items-center text-center">
        <div className="rounded-3xl bg-[var(--surface)] p-8 mb-8">
          <ContourProfileMark stroke="var(--accent)" className="w-24 h-32" />
        </div>
        <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)] mb-3">
          Page Not Found
        </p>
        <h1 className="font-serif text-[clamp(2.4rem,4vw,3.4rem)] leading-tight text-[var(--text)] mb-4">
          This study could not be located.
        </h1>
        <p className="text-[15.5px] text-[var(--text-secondary)] max-w-md mb-9 leading-relaxed">
          Return to the Mirelle studio homepage or browse our face shape library directly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/" className="group btn-primary px-7 py-3.5 text-[14px]">
            Return home
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
          <Link href="/detector" className="btn-secondary px-6 py-3.5 text-[14px]">
            Open detector
          </Link>
        </div>
      </div>
    </section>
  );
}
