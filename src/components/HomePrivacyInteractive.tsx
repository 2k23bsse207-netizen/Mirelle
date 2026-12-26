'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Lock, Shield, SlidersHorizontal, Zap } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

type PrivacyStepId = 'on-device' | 'control' | 'try-on';

const PRIVACY_ITEMS = [
  {
    id: 'on-device' as const,
    icon: Shield,
    title: 'On-device Analysis',
    description: 'All processing happens locally in your browser.',
    detail:
      'Your face landmarks and proportion ratios are computed entirely on your device. Your photo is never uploaded for analysis.',
  },
  {
    id: 'control' as const,
    icon: Lock,
    title: 'Your Control',
    description: 'You decide what to share.',
    detail:
      'Replace or remove your photo anytime. It lives only in your active tab session and clears automatically when you refresh or close.',
  },
  {
    id: 'try-on' as const,
    icon: Zap,
    title: 'Optional Virtual Try-On',
    description: 'Try styles with your photo, only if you choose.',
    detail:
      'Drag the vertical line to preview eyewear before & after. External previews run only after your explicit consent.',
  },
] as const;

const BEFORE_SRC = '/images/detector_framing_example_1797877640807.jpg';
const AFTER_SRC = '/editorial/privacy_tryon_after_eyewear_1798109398304.jpg';
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function HomePrivacyInteractive() {
  const [activeId, setActiveId] = useState<PrivacyStepId>('on-device');
  const [splitPct, setSplitPct] = useState(50);
  const prefersReducedMotion = useReducedMotion();

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = PRIVACY_ITEMS.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveId(PRIVACY_ITEMS[(idx + 1) % count].id);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveId(PRIVACY_ITEMS[(idx - 1 + count) % count].id);
    }
  };

  return (
    <div className="space-y-9">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-xl">
          <div className="flex items-center gap-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-deep)]">
              Privacy &amp; Trust
            </p>
            <span aria-hidden="true" className="h-px w-12 bg-[var(--accent)]/45" />
          </div>
          <h2 className="font-serif text-[clamp(2.1rem,3.6vw,2.95rem)] leading-[1.06] text-[var(--text)]">
            Built for quiet trust,
            <br />
            with clear boundaries.
          </h2>
        </div>
        <p className="text-[13.5px] leading-[1.65] text-[var(--text-secondary)] max-w-[300px]">
          Select any principle below to see how your photo is handled.
        </p>
      </div>

      {/* Split Content: Interactive Visual on Left + 3 Selectable Trust Pillars on Right */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Interactive Visual Stage */}
        <div className="md:col-span-6 relative">
          <AnimatePresence mode="wait" initial={false}>
            {activeId === 'on-device' && (
              <motion.div
                key="privacy-on-device"
                initial={prefersReducedMotion ? false : { opacity: 0.4, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4, scale: 0.985 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.28, ease: EASE_OUT }}
                className="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] border border-[var(--border)] shadow-[var(--plate-shadow)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/editorial/privacy_profile_dark.jpg"
                  alt="Serene woman profile in warm bronze rim lighting representing private on-device facial analysis"
                  className="privacy-portrait privacy-portrait-dark absolute inset-0 h-full w-full object-cover object-center"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/editorial/privacy_profile_light.jpg"
                  alt="Serene woman profile in warm natural daylight representing private on-device facial analysis"
                  className="privacy-portrait privacy-portrait-light absolute inset-0 h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,var(--surface)_100%)] opacity-55"
                />
              </motion.div>
            )}

            {activeId === 'control' && (
              <motion.div
                key="privacy-control"
                initial={prefersReducedMotion ? false : { opacity: 0.4, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4, scale: 0.985 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.28, ease: EASE_OUT }}
                className="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] border border-[var(--border)] shadow-[var(--plate-shadow)] bg-[var(--surface-card)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={EDITORIAL_PLATES.privacyMemory.src}
                  alt={EDITORIAL_PLATES.privacyMemory.alt}
                  className="h-full w-full object-cover"
                  style={{ objectPosition: EDITORIAL_PLATES.privacyMemory.objectPosition }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,rgba(13,11,9,0.72),transparent)]"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 flex items-center justify-between text-[#F2ECE4]">
                  <span className="font-serif text-[17px]">Session-only memory</span>
                  <span className="text-[10.5px] uppercase tracking-[0.16em] text-[#DFC3A3]">
                    No saved profile
                  </span>
                </div>
              </motion.div>
            )}

            {activeId === 'try-on' && (
              <motion.div
                key="privacy-tryon"
                initial={prefersReducedMotion ? false : { opacity: 0.4, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4, scale: 0.985 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.28, ease: EASE_OUT }}
                className="relative aspect-[4/3] w-full select-none overflow-hidden rounded-[18px] border border-[var(--accent)]/40 shadow-[var(--plate-shadow)] bg-[var(--surface-card)]"
              >
                {/* Before portrait */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BEFORE_SRC}
                  alt="Original portrait before Virtual Try-On preview"
                  className="absolute inset-0 h-full w-full object-cover"
                />

                {/* After eyewear preview clipped by draggable vertical split */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={AFTER_SRC}
                    alt="Virtual Try-On preview showing eyeglasses on the same portrait"
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Vertical draggable divider line + knob */}
                <div
                  aria-hidden="true"
                  style={{ left: `${splitPct}%` }}
                  className="pointer-events-none absolute inset-y-0 w-[1.5px] -translate-x-1/2 bg-[var(--accent-deep)] shadow-[0_0_12px_rgba(207,175,142,0.85)]"
                >
                  <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-[0_6px_20px_rgba(0,0,0,0.45)]">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                </div>

                {/* Accessible range slider capturing mouse drag, touch, and keyboard */}
                <input
                  type="range"
                  min={8}
                  max={92}
                  value={splitPct}
                  aria-label="Drag to compare before and after Virtual Try-On"
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                />

                {/* Corner labels */}
                <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/65 px-3 py-1 text-[11px] font-medium text-[#F5EFE7] backdrop-blur-sm">
                  Before
                </span>
                <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-[var(--cta-bg)]/95 px-3 py-1 text-[11px] font-semibold text-[var(--cta-fg)]">
                  After Try-On
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Selectable Trust Pillar Tabs */}
        <div
          role="tablist"
          aria-label="Privacy and trust features"
          className="md:col-span-6 md:pl-4 lg:pl-8 space-y-3"
        >
          {PRIVACY_ITEMS.map(({ id, icon: Icon, title, description, detail }, idx) => {
            const isActive = activeId === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(id)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={`w-full text-left flex items-start gap-4 rounded-[16px] border p-4 transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'border-[var(--accent)]/55 bg-[var(--accent-soft)] shadow-[0_12px_28px_-18px_rgba(0,0,0,0.45)]'
                    : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--surface-card)]/60'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                </span>

                <div className="space-y-1 pt-0.5 min-w-0">
                  <h3 className="text-[14.5px] font-semibold text-[var(--text)] leading-snug">
                    {title}
                  </h3>
                  <p className="text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                    {description}
                  </p>
                  {isActive && (
                    <p className="pt-1 text-[12px] leading-[1.6] text-[var(--accent-deep)]">
                      {detail}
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
