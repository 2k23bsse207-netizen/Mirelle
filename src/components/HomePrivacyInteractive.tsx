'use client';

import { motion } from 'framer-motion';
import { Lock, Shield, Sparkles } from 'lucide-react';
import { useRef, useState, type KeyboardEvent } from 'react';
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion';

type PrivacyStepId = 'on-device' | 'control' | 'try-on';

const PRIVACY_ITEMS = [
  {
    id: 'on-device' as const,
    icon: Shield,
    title: 'On-device face analysis',
    summary: 'MediaPipe runs locally in your browser. Your photo is not uploaded for analysis.',
    detail:
      'All landmark detection, ratio calculations, and face-shape estimates happen directly on your device.',
    image: '/images/hero_editorial_portrait_1797877636778.jpg',
    imageAlt: 'Natural sunlit portrait representing private on-device facial analysis',
    objectPosition: '50% 34%',
  },
  {
    id: 'control' as const,
    icon: Lock,
    title: 'Your photo stays under your control',
    summary: 'Replace or remove your portrait anytime. Nothing is saved to an account.',
    detail:
      'Uploaded photos live only in your active tab session and clear automatically when you refresh or close.',
    image: '/images/campaign_portrait_inset_1797878914037.jpg',
    imageAlt: 'Soft daylight profile portrait representing user privacy and control',
    objectPosition: '50% 35%',
  },
  {
    id: 'try-on' as const,
    icon: Sparkles,
    title: 'Optional virtual try-on',
    summary: 'Try-on previews are strictly opt-in and only run when you choose to continue.',
    detail:
      'You can browse recommendations and guides completely offline from external image previews unless you consent.',
    image: '/editorial/style_glasses_atelier_43_1798110776191.jpg',
    imageAlt: 'Natural portrait wearing slim optical glasses in soft window light',
    objectPosition: '50% 28%',
  },
] as const;

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

export function HomePrivacyInteractive() {
  const [activeId, setActiveId] = useState<PrivacyStepId>('on-device');
  const prefersReducedMotion = useHydratedReducedMotion();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % PRIVACY_ITEMS.length;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + PRIVACY_ITEMS.length) % PRIVACY_ITEMS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = PRIVACY_ITEMS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setActiveId(PRIVACY_ITEMS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
            Privacy &amp; Trust
          </p>
          <h2 className="font-serif text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.08] text-[var(--text)]">
            Private by design, simple by choice.
          </h2>
        </div>
        <p className="text-[14px] leading-[1.6] text-[var(--text-secondary)] max-w-[36ch]">
          Clear boundaries around how your photo is analyzed, stored, and optionally previewed.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center">
        {/* Clean natural photography stage */}
        <div className="lg:col-span-5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)]">
            {PRIVACY_ITEMS.map((item) => {
              const isActive = item.id === activeId;
              return (
                <motion.div
                  key={item.id}
                  id={`privacy-panel-${item.id}`}
                  role="tabpanel"
                  aria-labelledby={`privacy-tab-${item.id}`}
                  aria-hidden={!isActive}
                  initial={false}
                  animate={{
                    opacity: isActive ? 1 : 0,
                    scale: prefersReducedMotion ? 1 : isActive ? 1 : 1.02,
                  }}
                  transition={
                    prefersReducedMotion ? { duration: 0 } : { duration: 0.35, ease: EASE_CALM }
                  }
                  className={`absolute inset-0 ${
                    isActive ? 'z-20' : 'z-10 pointer-events-none'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.imageAlt}
                    className="h-full w-full object-cover"
                    style={{ objectPosition: item.objectPosition }}
                  />
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Clean 3-principle list */}
        <div
          role="tablist"
          aria-label="Privacy principles"
          aria-orientation="vertical"
          className="lg:col-span-7 divide-y divide-[var(--border)] border-y border-[var(--border)]"
        >
          {PRIVACY_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`privacy-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`privacy-panel-${item.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveId(item.id)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={`w-full text-left flex items-start gap-4 px-3 sm:px-4 py-5 transition-colors duration-200 cursor-pointer ${
                  isActive ? 'bg-[var(--surface)]/85' : 'hover:bg-[var(--surface)]/40'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                      : 'border-[var(--border)] bg-transparent text-[var(--text-muted)]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="font-serif text-[20px] leading-snug text-[var(--text)]">
                    {item.title}
                  </h3>
                  <p className="text-[13.5px] leading-[1.6] text-[var(--text-secondary)]">
                    {item.summary}
                  </p>
                  {isActive && (
                    <p className="pt-1 text-[12.5px] leading-[1.55] text-[var(--accent-deep)]">
                      {item.detail}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
