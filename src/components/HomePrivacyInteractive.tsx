'use client';

import { motion } from 'framer-motion';
import { Lock, Shield, SlidersHorizontal, Zap } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion';

type PrivacyStepId = 'on-device' | 'control' | 'try-on';

const PRIVACY_ITEMS = [
  {
    id: 'on-device' as const,
    index: '01',
    icon: Shield,
    title: 'On-device Analysis',
    description: 'All processing happens locally in your browser.',
    detail:
      'Your face landmarks and proportion ratios are computed entirely on your device. Your photo is never uploaded for analysis.',
    captionTitle: 'Local browser processing',
    captionMeta: 'Zero upload for detection',
  },
  {
    id: 'control' as const,
    index: '02',
    icon: Lock,
    title: 'Your Control',
    description: 'You decide what to share.',
    detail:
      'Replace or remove your photo anytime. It lives only in your active tab session and clears automatically when you refresh or close.',
    captionTitle: 'Session-only memory',
    captionMeta: 'No saved profile',
  },
  {
    id: 'try-on' as const,
    index: '03',
    icon: Zap,
    title: 'Optional Virtual Try-On',
    description: 'Try styles with your photo, only if you choose.',
    detail:
      'Drag the divider to preview eyewear before & after. External previews run only after your explicit consent.',
    captionTitle: 'Consent-first previews',
    captionMeta: 'Opt-in only',
  },
] as const;

const BEFORE_SRC = '/images/detector_framing_example_1797877640807.jpg';
const AFTER_SRC = '/editorial/privacy_tryon_after_eyewear_1798109398304.jpg';
const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export function HomePrivacyInteractive() {
  const [activeId, setActiveId] = useState<PrivacyStepId>('on-device');
  const [splitPct, setSplitPct] = useState(50);
  const prefersReducedMotion = useHydratedReducedMotion();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const touchStartXRef = useRef<number | null>(null);

  const activeIdx = PRIVACY_ITEMS.findIndex((item) => item.id === activeId);
  const activeItem = PRIVACY_ITEMS[activeIdx] ?? PRIVACY_ITEMS[0];

  const selectByIndex = (idx: number, moveFocus = false) => {
    const nextIdx = (idx + PRIVACY_ITEMS.length) % PRIVACY_ITEMS.length;
    setActiveId(PRIVACY_ITEMS[nextIdx].id);
    if (moveFocus) {
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      selectByIndex(idx + 1, true);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      selectByIndex(idx - 1, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectByIndex(0, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectByIndex(PRIVACY_ITEMS.length - 1, true);
    }
  };

  const handleStageTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    // Do not hijack horizontal drag when comparing eyewear on the Try-On tab
    if (activeId === 'try-on') {
      touchStartXRef.current = null;
      return;
    }
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleStageTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (activeId === 'try-on' || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 48) {
      selectByIndex(delta < 0 ? activeIdx + 1 : activeIdx - 1, false);
    }
  };

  const layerTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.48, ease: EASE_EDITORIAL };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-xl">
          <div className="flex items-center gap-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-deep)]">
              Privacy &amp; Trust
            </p>
            <span aria-hidden="true" className="h-px w-12 bg-[var(--accent)]/45" />
          </div>
          <h2 className="font-serif text-[clamp(2rem,3.6vw,2.95rem)] leading-[1.06] text-[var(--text)]">
            Built for quiet trust,
            <br />
            with clear boundaries.
          </h2>
        </div>
        <p className="text-[13.5px] leading-[1.65] text-[var(--text-secondary)] max-w-[300px]">
          Select any principle below to explore how your portrait is handled at every step.
        </p>
      </div>

      {/* Split Content: Persistent Crossfading Visual Stage + Accessible Synchronized Pillar Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-7 sm:gap-8 lg:gap-12 items-center">
        {/* Left Persistent Crossfading Stage — zero unmount flicker or layout shift */}
        <div className="md:col-span-6 space-y-3">
          <div
            onTouchStart={handleStageTouchStart}
            onTouchEnd={handleStageTouchEnd}
            className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-card)] shadow-[var(--plate-shadow)]"
          >
            {/* Layer 1: On-Device Analysis (always mounted for instant crossfade + theme sync) */}
            <motion.div
              id="privacy-panel-on-device"
              role="tabpanel"
              aria-labelledby="privacy-tab-on-device"
              aria-hidden={activeId !== 'on-device'}
              initial={false}
              animate={{
                opacity: activeId === 'on-device' ? 1 : 0,
                scale: prefersReducedMotion ? 1 : activeId === 'on-device' ? 1 : 1.03,
                y: prefersReducedMotion ? 0 : activeId === 'on-device' ? 0 : 8,
              }}
              transition={layerTransition}
              className={`absolute inset-0 will-change-[opacity,transform] ${
                activeId === 'on-device' ? 'z-20' : 'z-10 pointer-events-none'
              }`}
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
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,var(--surface)_100%)] opacity-45"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--photo-scrim),transparent)]"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-3 text-[var(--photo-overlay-ink)]">
                <span className="font-serif text-[17px] sm:text-[18px] leading-tight">
                  {PRIVACY_ITEMS[0].captionTitle}
                </span>
                <span className="text-[10px] sm:text-[10.5px] uppercase tracking-[0.16em] text-[var(--photo-overlay-accent)] shrink-0">
                  {PRIVACY_ITEMS[0].captionMeta}
                </span>
              </div>
            </motion.div>

            {/* Layer 2: User Control / Session Memory */}
            <motion.div
              id="privacy-panel-control"
              role="tabpanel"
              aria-labelledby="privacy-tab-control"
              aria-hidden={activeId !== 'control'}
              initial={false}
              animate={{
                opacity: activeId === 'control' ? 1 : 0,
                scale: prefersReducedMotion ? 1 : activeId === 'control' ? 1 : 1.03,
                y: prefersReducedMotion ? 0 : activeId === 'control' ? 0 : 8,
              }}
              transition={layerTransition}
              className={`absolute inset-0 will-change-[opacity,transform] ${
                activeId === 'control' ? 'z-20' : 'z-10 pointer-events-none'
              }`}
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
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--photo-scrim),transparent)]"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-3 text-[var(--photo-overlay-ink)]">
                <span className="font-serif text-[17px] sm:text-[18px] leading-tight">
                  {PRIVACY_ITEMS[1].captionTitle}
                </span>
                <span className="text-[10px] sm:text-[10.5px] uppercase tracking-[0.16em] text-[var(--photo-overlay-accent)] shrink-0">
                  {PRIVACY_ITEMS[1].captionMeta}
                </span>
              </div>
            </motion.div>

            {/* Layer 3: Optional Virtual Try-On Before / After Interactive Comparison */}
            <motion.div
              id="privacy-panel-try-on"
              role="tabpanel"
              aria-labelledby="privacy-tab-try-on"
              aria-hidden={activeId !== 'try-on'}
              initial={false}
              animate={{
                opacity: activeId === 'try-on' ? 1 : 0,
                scale: prefersReducedMotion ? 1 : activeId === 'try-on' ? 1 : 1.03,
                y: prefersReducedMotion ? 0 : activeId === 'try-on' ? 0 : 8,
              }}
              transition={layerTransition}
              className={`absolute inset-0 select-none will-change-[opacity,transform] ${
                activeId === 'try-on' ? 'z-20' : 'z-10 pointer-events-none'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={BEFORE_SRC}
                alt="Original portrait before Virtual Try-On preview"
                className="absolute inset-0 h-full w-full object-cover"
              />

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

              <div
                aria-hidden="true"
                style={{ left: `${splitPct}%` }}
                className="pointer-events-none absolute inset-y-0 w-[1.5px] -translate-x-1/2 bg-[var(--accent-deep)] shadow-[0_0_12px_rgba(207,175,142,0.85)]"
              >
                <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-[0_6px_20px_rgba(0,0,0,0.45)]">
                  <SlidersHorizontal className="h-4 w-4" />
                </span>
              </div>

              <input
                type="range"
                min={8}
                max={92}
                value={splitPct}
                tabIndex={activeId === 'try-on' ? 0 : -1}
                aria-label="Drag to compare before and after Virtual Try-On"
                aria-valuetext={`${splitPct}% original portrait, ${100 - splitPct}% eyewear preview`}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0 touch-pan-y"
              />

              <span className="pointer-events-none absolute bottom-3.5 left-3.5 rounded-full bg-[var(--photo-scrim)] px-3 py-1 text-[11px] font-medium text-[var(--photo-overlay-ink)] backdrop-blur-sm">
                Before
              </span>
              <span className="pointer-events-none absolute bottom-3.5 right-3.5 rounded-full bg-[var(--cta-bg)]/95 px-3 py-1 text-[11px] font-semibold text-[var(--cta-fg)]">
                After Try-On
              </span>
            </motion.div>
          </div>

          {/* Minimal synchronized step hairline bar below stage */}
          <div className="flex items-center justify-between gap-4 px-1">
            <div className="flex items-center gap-2" aria-hidden="true">
              {PRIVACY_ITEMS.map((item) => {
                const selected = item.id === activeId;
                return (
                  <span
                    key={item.id}
                    className={`h-[2px] rounded-full transition-all duration-300 ${
                      selected
                        ? 'w-8 bg-[var(--accent-deep)]'
                        : 'w-3 bg-[var(--border-strong)]'
                    }`}
                  />
                );
              })}
            </div>
            <p className="text-[11px] tracking-[0.12em] uppercase text-[var(--text-muted)] tabular-nums">
              {activeItem.index} / 03
              {activeId === 'try-on' ? ' · Drag image to compare' : ' · Swipe or select'}
            </p>
          </div>
        </div>

        {/* Right Accessible Synchronized Pillar Tabs */}
        <div
          role="tablist"
          aria-label="Privacy and trust features"
          aria-orientation="vertical"
          className="md:col-span-6 md:pl-3 lg:pl-8 space-y-2.5 sm:space-y-3"
        >
          {PRIVACY_ITEMS.map(({ id, index, icon: Icon, title, description, detail }, idx) => {
            const isActive = activeId === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`privacy-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`privacy-panel-${id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveId(id)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={`relative w-full text-left flex items-start gap-4 rounded-[18px] border p-4 sm:p-5 transition-colors duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  isActive
                    ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)] shadow-[0_14px_30px_-20px_rgba(0,0,0,0.42)]'
                    : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--surface-card)]/65'
                }`}
              >
                {/* Sliding refined accent indicator */}
                {isActive && (
                  <motion.span
                    layoutId="privacyActiveRail"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 360, damping: 32 }
                    }
                    aria-hidden="true"
                    className="absolute left-0 top-4 bottom-4 w-[2.5px] rounded-full bg-[var(--accent-deep)]"
                  />
                )}

                <span
                  aria-hidden="true"
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                </span>

                <span className="block pt-0.5 min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                      {title}
                    </span>
                    <span
                      className={`text-[10.5px] font-medium tabular-nums shrink-0 transition-colors duration-300 ${
                        isActive ? 'text-[var(--accent-deep)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {index}
                    </span>
                  </span>
                  <span className="block mt-0.5 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                    {description}
                  </span>

                  {/* Smooth CSS grid-row accordion expansion prevents abrupt layout jumps */}
                  <span
                    className={`grid transition-[grid-template-rows,opacity] ease-out ${
                      prefersReducedMotion ? 'duration-0' : 'duration-300'
                    } ${
                      isActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                    aria-hidden={!isActive}
                  >
                    <span className="block overflow-hidden">
                      <span className="block pt-2.5 text-[12.5px] leading-[1.6] text-[var(--accent-deep)]">
                        {detail}
                      </span>
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
