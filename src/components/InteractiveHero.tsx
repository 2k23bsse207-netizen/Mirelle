'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Play, X } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

type HotspotId = 'forehead' | 'cheekbones' | 'jawline' | 'chin';

interface HeroHotspot {
  id: HotspotId;
  index: string;
  label: string;
  /** Marker center in % of the 1344 × 756 atelier plate (aligned to the bust). */
  x: number;
  y: number;
  /** Popup card anchor in % of the hero container on desktop. */
  popup: { x: number; y: number };
  description: string;
  tip: string;
}

const HERO_HOTSPOTS: readonly HeroHotspot[] = [
  {
    id: 'forehead',
    index: '01',
    label: 'Forehead / Hairline',
    x: 67.6,
    y: 22.8,
    popup: { x: 75.5, y: 19 },
    description:
      'Upper-face height and hairline contour guide fringe, parting, and crown volume.',
    tip: 'Balances vertical length & brow emphasis',
  },
  {
    id: 'cheekbones',
    index: '02',
    label: 'Cheekbones',
    x: 72.4,
    y: 38.6,
    popup: { x: 76.5, y: 39 },
    description:
      'Midface width shapes eyewear span, frame height, and soft layers around the eyes.',
    tip: 'Defines optimal glasses width',
  },
  {
    id: 'jawline',
    index: '03',
    label: 'Jawline',
    x: 62.6,
    y: 50.8,
    popup: { x: 74, y: 61 },
    description:
      'Jaw width and corner angle show whether styles should soften planes or add structure.',
    tip: 'Guides bob length & beard contours',
  },
  {
    id: 'chin',
    index: '04',
    label: 'Chin',
    x: 68.4,
    y: 58.6,
    popup: { x: 75, y: 74 },
    description:
      'Chin taper and lower-face length anchor overall vertical harmony down to the jaw tip.',
    tip: 'Anchors lower-face proportion',
  },
] as const;

const AVATAR_SRCS = [
  '/images/detector_framing_example_1797877640807.jpg',
  '/editorial/style_hair_atelier_43_1798110776267.jpg',
  '/editorial/style_glasses_atelier_43_1798110776191.jpg',
  '/editorial/style_grooming_atelier_43_1798110777521.jpg',
] as const;

const PLATE_W = 1344;
const PLATE_H = 756;
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

function getCalloutLeader(spot: HeroHotspot) {
  const x1 = (spot.x / 100) * PLATE_W;
  const y1 = (spot.y / 100) * PLATE_H;
  const x2 = (spot.popup.x / 100) * PLATE_W;
  const y2 = (spot.popup.y / 100) * PLATE_H;
  const dx = x2 - x1;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx * 0.4).toFixed(1)} ${y1.toFixed(1)}, ${(x1 + dx * 0.55).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function InteractiveHero() {
  const prefersReducedMotion = useReducedMotion();
  const hotspotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeId, setActiveId] = useState<HotspotId | null>(null);

  const activeHotspot = activeId
    ? HERO_HOTSPOTS.find((spot) => spot.id === activeId) ?? null
    : null;

  const handleHotspotKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = HERO_HOTSPOTS.length;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % count;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + count) % count;
    else if (e.key === 'Escape') {
      setActiveId(null);
      return;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveId(HERO_HOTSPOTS[nextIdx].id);
      hotspotRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-[var(--background)] text-[var(--text)] min-h-[600px] lg:min-h-[680px] flex items-center"
    >
      {/* Full-bleed theme-locked sculptural atelier plates */}
      <div className="pointer-events-none absolute inset-0 z-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={EDITORIAL_PLATES.heroAtelier.dark.src}
          alt=""
          aria-hidden="true"
          className="hero-plate hero-plate-dark absolute inset-0 h-full w-full object-cover object-[70%_20%] lg:object-center"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={EDITORIAL_PLATES.heroAtelier.light.src}
          alt=""
          aria-hidden="true"
          className="hero-plate hero-plate-light absolute inset-0 h-full w-full object-cover object-[70%_20%] lg:object-center"
        />

        {/* Subtle glowing silk wave ribbons & orbital hairlines */}
        <SectionBackdrop variant="hero" className="opacity-85" />

        {/* Subtle left scrim ensures crisp headline readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,var(--background)_0%,color-mix(in_srgb,var(--background)_80%,transparent)_34%,color-mix(in_srgb,var(--background)_16%,transparent)_60%,transparent_78%)]"
        />
        {/* Bottom soft fade into next section */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--background),transparent)]"
        />
      </div>

      {/* Interactive Glowing Dots locked to the sculpture */}
      <div
        role="group"
        aria-label="Interactive facial proportion dots"
        className="pointer-events-none hidden lg:block absolute inset-0 z-20"
      >
        {HERO_HOTSPOTS.map((spot, idx) => {
          const isActive = activeId === spot.id;
          const style = {
            left: `${spot.x}%`,
            top: `${spot.y}%`,
            '--hotspot-ring-delay': `${idx * 650}ms`,
          } as CSSProperties;
          return (
            <button
              key={spot.id}
              ref={(el) => {
                hotspotRefs.current[idx] = el;
              }}
              type="button"
              aria-label={`${spot.label} — click to inspect`}
              aria-expanded={isActive}
              data-active={isActive}
              onClick={() => setActiveId(isActive ? null : spot.id)}
              onKeyDown={(e) => handleHotspotKeyDown(e, idx)}
              style={style}
              className="hero-hotspot pointer-events-auto absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span className="hero-hotspot-ring" aria-hidden="true" />
              <span
                className="hero-hotspot-ring"
                aria-hidden="true"
                style={{ animationDelay: `${idx * 650 + 1400}ms` }}
              />
              <span
                aria-hidden="true"
                className="hero-hotspot-core relative flex h-6 w-6 items-center justify-center rounded-full"
              >
                <span
                  className="hero-hotspot-dot block rounded-full"
                  style={{ width: isActive ? 10 : 7, height: isActive ? 10 : 7 }}
                />
              </span>
            </button>
          );
        })}

        {/* Leader line connecting active glowing dot to popup */}
        {activeHotspot && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${PLATE_W} ${PLATE_H}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              key={activeHotspot.id}
              d={getCalloutLeader(activeHotspot)}
              pathLength={1}
              fill="none"
              stroke="var(--callout-leader)"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
              className="hero-callout-leader"
            />
          </svg>
        )}

        {/* Interactive Pop-up Card explaining the clicked landmark */}
        <AnimatePresence mode="wait">
          {activeHotspot && (
            <motion.div
              key={activeHotspot.id}
              role="dialog"
              aria-label={`${activeHotspot.label} explanation`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_OUT }}
              style={{
                left: `${activeHotspot.popup.x}%`,
                top: `${activeHotspot.popup.y}%`,
              }}
              className="hero-callout pointer-events-auto absolute z-30 w-[250px] -translate-y-1/2 rounded-[14px] border px-4 py-3.5"
            >
              <span aria-hidden="true" className="hero-callout-pin" />
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-serif italic text-[14px] leading-none text-[var(--accent-deep)]">
                    {activeHotspot.index}
                  </span>
                  <span aria-hidden="true" className="h-px w-6 bg-[var(--callout-rule)]" />
                  <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    Landmark
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  aria-label="Close popup"
                  className="text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <h3 className="mt-2 font-serif text-[20px] leading-tight text-[var(--text)]">
                {activeHotspot.label}
              </h3>
              <p className="mt-1.5 text-[12px] leading-[1.6] text-[var(--text-secondary)]">
                {activeHotspot.description}
              </p>
              <p className="mt-2.5 pt-2 border-t border-[var(--border)] text-[10.5px] font-medium text-[var(--accent-deep)]">
                {activeHotspot.tip}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Editorial Left Column */}
      <div className="relative z-10 mx-auto w-full max-w-[1280px] px-5 md:px-8 lg:px-10 py-16 lg:py-24">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0.7, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.6, ease: EASE_OUT }}
          className="max-w-[500px] space-y-6 lg:space-y-7"
        >
          {/* Kicker with trailing hairline rule */}
          <div className="flex items-center gap-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-deep)]">
              Face Analysis &amp; Style Guide
            </p>
            <span aria-hidden="true" className="h-px w-14 bg-[var(--accent)]/45" />
          </div>

          {/* 3-line Editorial Serif Headline */}
          <h1
            id="hero-title"
            className="font-serif text-[clamp(3rem,5.4vw,4.75rem)] leading-[1.01] tracking-[-0.02em] text-[var(--text)]"
          >
            Discover
            <br />
            your <em className="italic text-[var(--accent)]">natural</em>
            <br />
            proportion.
          </h1>

          {/* Concise Editorial Copy */}
          <p className="max-w-[36ch] text-[14.5px] leading-[1.7] text-[var(--text-secondary)] lg:text-[15.5px]">
            Get personalized insights and styling guidance to find the most flattering hairstyles,
            glasses and grooming styles for your unique features.
          </p>

          {/* CTA Row */}
          <div className="flex flex-wrap items-center gap-5 pt-1">
            <Link
              href="/detector"
              className="group btn-primary min-h-[46px] whitespace-nowrap px-7 py-2.5 text-[13.5px]"
            >
              Analyze Your Face
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="#explore-your-style"
              className="group inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap"
            >
              Explore Styles
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-strong)] text-[var(--text)] transition-colors group-hover:border-[var(--accent)] group-hover:text-[var(--accent-deep)]"
              >
                <Play className="h-3 w-3 fill-current ml-0.5" />
              </span>
            </Link>
          </div>

          {/* Social Proof Row + Subtle Hint for Glowing Dots */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {AVATAR_SRCS.map((src, i) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={src}
                    src={src}
                    alt=""
                    aria-hidden="true"
                    className="h-7 w-7 rounded-full object-cover object-top ring-2 ring-[var(--background)]"
                    style={{ zIndex: AVATAR_SRCS.length - i }}
                  />
                ))}
              </div>
              <p className="text-[12px] text-[var(--text-muted)]">
                Trusted by <span className="text-[var(--text-secondary)] font-medium">10k+ users</span> worldwide
              </p>
            </div>
            <p className="hidden lg:flex items-center gap-1.5 text-[11px] text-[var(--accent-deep)]/90">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
              Click glowing dots on bust to inspect
            </p>
          </div>
        </motion.div>

        {/* Mobile/Tablet interactive pill selector for landmarks */}
        <div className="lg:hidden mt-8 space-y-3">
          <div className="flex flex-wrap gap-2">
            {HERO_HOTSPOTS.map((spot) => {
              const active = activeId === spot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setActiveId(active ? null : spot.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'border-[var(--border)] bg-[var(--background)]/80 text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[var(--cta-fg)]' : 'bg-[var(--accent)]'}`}
                  />
                  {spot.label.split(' / ')[0]}
                </button>
              );
            })}
          </div>
          {activeHotspot && (
            <div className="hero-callout rounded-[14px] border px-4 py-3">
              <p className="font-serif text-[18px] text-[var(--text)]">{activeHotspot.label}</p>
              <p className="mt-1 text-[12px] leading-[1.55] text-[var(--text-secondary)]">
                {activeHotspot.description}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
