'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

const PREVIEW_CARDS = [
  {
    title: 'Hairstyles',
    description:
      'Find hairstyles that suit your face shape, hair texture and personal style.',
    href: '/hairstyles',
    cta: 'Explore Hairstyles',
    plate: EDITORIAL_PLATES.hairAtelier,
  },
  {
    title: 'Glasses',
    description:
      'Discover frames that complement your features and enhance your look.',
    href: '/glasses?tab=eyewear',
    cta: 'Explore Glasses',
    plate: EDITORIAL_PLATES.glassesAtelier,
  },
  {
    title: 'Beard & Grooming',
    description:
      'Find the perfect grooming style for your face shape and lifestyle.',
    href: '/glasses?tab=beards',
    cta: 'Explore Grooming',
    plate: EDITORIAL_PLATES.groomingAtelier,
  },
] as const;

export function HomeStylePreviews() {
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-xl">
          <div className="flex items-center gap-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-deep)]">
              Explore Styles
            </p>
            <span aria-hidden="true" className="h-px w-12 bg-[var(--accent)]/40" />
          </div>
          <h2 className="font-serif text-[clamp(2rem,3.6vw,2.95rem)] leading-[1.06] text-[var(--text)]">
            Dedicated catalogues,
            <br />
            <em className="italic text-[var(--accent)]">open to all.</em>
          </h2>
        </div>
        <p className="text-[13.5px] leading-[1.65] text-[var(--text-secondary)] max-w-[300px]">
          Curated collections of hairstyles, glasses and grooming styles for every look.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 items-stretch">
        {PREVIEW_CARDS.map((card) => {
          const isFailed = failedSrcs[card.plate.src];
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col h-full gap-4"
            >
              <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--surface-strong)] aspect-[16/10]">
                {!isFailed ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={card.plate.src}
                    alt={card.plate.alt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedSrcs((prev) => ({ ...prev, [card.plate.src]: true }))
                    }
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                    style={{ objectPosition: card.plate.objectPosition }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center text-[var(--accent-deep)]">
                    <span className="font-serif text-[22px] text-[var(--text)]">{card.title}</span>
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-between gap-3 px-0.5">
                <div className="space-y-1.5">
                  <h3 className="font-serif text-[22px] leading-snug text-[var(--text)] group-hover:text-[var(--accent-deep)] transition-colors duration-200">
                    {card.title}
                  </h3>
                  <p className="text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                    {card.description}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text)] group-hover:text-[var(--accent-deep)] transition-colors duration-200 whitespace-nowrap pt-1">
                  {card.cta}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
