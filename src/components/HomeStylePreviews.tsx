'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

const PREVIEW_CARDS = [
  {
    index: '01',
    label: 'Cuts & layers',
    title: 'Hairstyles',
    description:
      'Fifteen cuts across short, medium, and long lengths—with optional style direction, texture, fringe, and upkeep filters.',
    href: '/hairstyles',
    cta: 'Explore Hairstyles',
    plate: EDITORIAL_PLATES.hairAtelier,
  },
  {
    index: '02',
    label: 'Optical frames',
    title: 'Glasses',
    description:
      'Twelve frame shapes with clear guidance on how each balances your features and fits your face.',
    href: '/glasses?tab=eyewear',
    cta: 'Explore Glasses',
    plate: EDITORIAL_PLATES.glassesAtelier,
  },
  {
    index: '03',
    label: 'Optional · jaw & contours',
    title: 'Beard & Grooming',
    description:
      'Stubble to full beard shapes organized by length and maintenance—completely optional to browse or skip.',
    href: '/glasses?tab=beards',
    cta: 'Explore Grooming',
    plate: EDITORIAL_PLATES.groomingAtelier,
  },
] as const;

export function HomeStylePreviews() {
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-xl">
          <p className="text-[12px] font-medium tracking-[0.06em] text-[#7A6142]">
            Explore your style
          </p>
          <h2 className="font-serif text-[clamp(2.2rem,3.6vw,3.1rem)] leading-[1.06] text-[#242522] text-balance">
            Dedicated catalogues, <em className="italic text-[#B99A72]">open to all</em>.
          </h2>
        </div>
        <p className="text-[15px] leading-[1.65] text-[#565752] max-w-md">
          Browse every collection directly, with optional preferences you can adjust or clear anytime.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8 items-stretch">
        {PREVIEW_CARDS.map((card) => {
          const isFailed = failedSrcs[card.plate.src];
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col h-full gap-5 pb-6 border-b border-[#DFD8CD] transition-[border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-[#B99A72] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#242522] rounded-t-[20px]"
            >
              <div className="overflow-hidden rounded-[20px] bg-[#ECE7DE] aspect-[4/3]">
                {!isFailed ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={card.plate.src}
                    alt={card.plate.alt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedSrcs((prev) => ({ ...prev, [card.plate.src]: true }))
                    }
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.035]"
                    style={{ objectPosition: card.plate.objectPosition }}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#7A6142]">
                    <span className="font-serif text-[24px] text-[#242522]">{card.title}</span>
                    <span className="text-[12.5px] mt-1">{card.label}</span>
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-between gap-5 px-0.5">
                <div className="space-y-2">
                  <p className="text-[12px] font-medium tracking-[0.03em] text-[#7A6142] tabular-nums">
                    {card.index} <span aria-hidden="true">·</span> {card.label}
                  </p>
                  <h3 className="font-serif text-[28px] leading-tight text-[#242522] group-hover:text-[#7A6142] transition-colors duration-200">
                    {card.title}
                  </h3>
                  <p className="text-[14.5px] leading-[1.66] text-[#565752]">
                    {card.description}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#242522] group-hover:text-[#7A6142] transition-colors duration-200 whitespace-nowrap min-h-[28px]">
                  {card.cta}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
