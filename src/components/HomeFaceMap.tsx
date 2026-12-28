'use client';

import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion';

type FaceRegionId = 'forehead' | 'cheekbones' | 'jawline' | 'chin';

interface FaceRegion {
  id: FaceRegionId;
  index: string;
  label: string;
  spanLabel: string;
  /** Exact coordinates in native 1200 × 896 image pixel space (verified on grid-facemap.jpg). */
  x1: number;
  x2: number;
  y: number;
  dotX: number;
  dotY: number;
  summary: string;
  guides: string;
}

const IMG_W = 1200;
const IMG_H = 896;

const FACE_REGIONS: readonly FaceRegion[] = [
  {
    id: 'forehead',
    index: '01',
    label: 'Forehead',
    spanLabel: 'Landmarks #54 – #284',
    x1: 37.8 * (IMG_W / 100),
    x2: 62.2 * (IMG_W / 100),
    y: 25.0 * (IMG_H / 100),
    dotX: 62.2 * (IMG_W / 100),
    dotY: 25.0 * (IMG_H / 100),
    summary:
      'Measures your upper-face width across the frontotemporal brow line relative to your cheekbones and jaw.',
    guides: 'Helps calibrate fringe style, parting placement, and top frame balance.',
  },
  {
    id: 'cheekbones',
    index: '02',
    label: 'Cheekbones',
    spanLabel: 'Landmarks #234 – #454',
    x1: 35.8 * (IMG_W / 100),
    x2: 64.2 * (IMG_W / 100),
    y: 43.0 * (IMG_H / 100),
    dotX: 64.2 * (IMG_W / 100),
    dotY: 43.0 * (IMG_H / 100),
    summary:
      'Measures your midface bizygomatic span — the widest reference line used across all width and height ratios.',
    guides: 'Anchors eyewear frame width and mid-cheek hair volume.',
  },
  {
    id: 'jawline',
    index: '03',
    label: 'Jawline',
    spanLabel: 'Landmarks #172 – #397',
    x1: 39.7 * (IMG_W / 100),
    x2: 60.3 * (IMG_W / 100),
    y: 58.2 * (IMG_H / 100),
    dotX: 39.7 * (IMG_W / 100),
    dotY: 58.2 * (IMG_H / 100),
    summary:
      'Measures lower-face width and contour angle from cheek to jaw corner to detect soft curves versus crisp edges.',
    guides: 'Informs bob length, layered tapering, and beard corner shaping.',
  },
  {
    id: 'chin',
    index: '04',
    label: 'Chin',
    spanLabel: 'Landmarks #149 – #378 · #152',
    x1: 44.0 * (IMG_W / 100),
    x2: 56.0 * (IMG_W / 100),
    y: 65.5 * (IMG_H / 100),
    dotX: 50.0 * (IMG_W / 100),
    dotY: 67.6 * (IMG_H / 100),
    summary:
      'Measures chin taper width and marks the lower apex for your full upper-forehead-to-chin height ratio.',
    guides: 'Balances vertical length and lower-third visual weight.',
  },
] as const;

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

export function HomeFaceMap() {
  const prefersReducedMotion = useHydratedReducedMotion();
  const [activeId, setActiveId] = useState<FaceRegionId>('cheekbones');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeRegion =
    FACE_REGIONS.find((region) => region.id === activeId) ?? FACE_REGIONS[1];

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % FACE_REGIONS.length;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + FACE_REGIONS.length) % FACE_REGIONS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = FACE_REGIONS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setActiveId(FACE_REGIONS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
            Interactive Face Map
          </p>
          <h2 className="font-serif text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.08] text-[var(--text)]">
            Your features, understood.
          </h2>
        </div>
        <p className="text-[14px] leading-[1.6] text-[var(--text-secondary)] max-w-[36ch]">
          Select any point on the portrait to see exactly which landmarks Mirelle measures and why they matter.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center">
        {/* Left: Front-facing studio portrait with pixel-locked span lines */}
        <div className="lg:col-span-6">
          <div className="relative aspect-[1200/896] w-full overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--plate-shadow)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/detector_framing_example_1797877640807.jpg"
              alt="Front-facing studio portrait showing interactive measurement spans for forehead, cheekbones, jawline, and chin"
              className="h-full w-full object-cover"
            />

            <svg
              viewBox={`0 0 ${IMG_W} ${IMG_H}`}
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {/* Subtle vertical midline from upper forehead (#10) to chin apex (#152) */}
              <line
                x1={50 * (IMG_W / 100)}
                y1={17.5 * (IMG_H / 100)}
                x2={50 * (IMG_W / 100)}
                y2={67.8 * (IMG_H / 100)}
                stroke="rgba(36, 35, 33, 0.28)"
                strokeWidth="1.4"
                strokeDasharray="6 6"
              />

              {/* Horizontal measurement spans */}
              {FACE_REGIONS.map((region) => {
                const isActive = region.id === activeId;
                return (
                  <g key={region.id} className="transition-opacity duration-300">
                    <line
                      x1={region.x1}
                      y1={region.y}
                      x2={region.x2}
                      y2={region.y}
                      stroke={isActive ? '#242321' : 'rgba(36, 35, 33, 0.28)'}
                      strokeWidth={isActive ? '2.6' : '1.4'}
                    />
                    <line
                      x1={region.x1}
                      y1={region.y - (isActive ? 11 : 6)}
                      x2={region.x1}
                      y2={region.y + (isActive ? 11 : 6)}
                      stroke={isActive ? '#242321' : 'rgba(36, 35, 33, 0.28)'}
                      strokeWidth={isActive ? '2.2' : '1.2'}
                    />
                    <line
                      x1={region.x2}
                      y1={region.y - (isActive ? 11 : 6)}
                      x2={region.x2}
                      y2={region.y + (isActive ? 11 : 6)}
                      stroke={isActive ? '#242321' : 'rgba(36, 35, 33, 0.28)'}
                      strokeWidth={isActive ? '2.2' : '1.2'}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Interactive touch targets pinned accurately on the portrait */}
            <div
              role="group"
              aria-label="Face map measurement points"
              className="absolute inset-0"
            >
              {FACE_REGIONS.map((region) => {
                const isActive = region.id === activeId;
                return (
                  <button
                    key={region.id}
                    type="button"
                    aria-label={`${region.label} measurement point`}
                    aria-pressed={isActive}
                    data-facemap-point={region.id}
                    onClick={() => setActiveId(region.id)}
                    style={{
                      left: `${(region.dotX / IMG_W) * 100}%`,
                      top: `${(region.dotY / IMG_H) * 100}%`,
                    }}
                    className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#242321]"
                  >
                    <span
                      aria-hidden="true"
                      className={`block rounded-full border-2 transition-all duration-200 ${
                        isActive
                          ? 'h-4 w-4 border-[#FAF9F6] bg-[#C6A783] shadow-[0_0_0_5px_rgba(36,35,33,0.22)]'
                          : 'h-3 w-3 border-[#FAF9F6] bg-[#242321]/75 hover:bg-[#C6A783]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 text-[12px] text-[var(--text-muted)]">
            Illustrative studio portrait · Upper height starts at forehead landmark #10, below the scalp hairline.
          </p>
        </div>

        {/* Right: Calm synchronized feature tabs + clear measurement explanation */}
        <div className="lg:col-span-6 space-y-6">
          <div
            role="tablist"
            aria-label="Measured facial regions"
            aria-orientation="vertical"
            className="divide-y divide-[var(--border)] border-y border-[var(--border)]"
          >
            {FACE_REGIONS.map((region, idx) => {
              const isActive = region.id === activeId;
              return (
                <button
                  key={region.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`facemap-tab-${region.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`facemap-panel-${region.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveId(region.id)}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                  className={`w-full text-left py-4 sm:py-5 px-3 sm:px-4 transition-colors duration-200 cursor-pointer flex items-start gap-4 ${
                    isActive
                      ? 'bg-[var(--surface)]/80'
                      : 'hover:bg-[var(--surface)]/40'
                  }`}
                >
                  <span
                    className={`mt-0.5 text-[11px] font-semibold tabular-nums tracking-[0.08em] shrink-0 ${
                      isActive ? 'text-[var(--accent-deep)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {region.index}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-serif text-[21px] leading-tight text-[var(--text)]">
                        {region.label}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {region.spanLabel}
                      </span>
                    </div>

                    <div
                      id={`facemap-panel-${region.id}`}
                      role="tabpanel"
                      aria-labelledby={`facemap-tab-${region.id}`}
                      hidden={!isActive}
                    >
                      <motion.div
                        key={region.id}
                        initial={prefersReducedMotion ? false : { opacity: 0.4, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_CALM }}
                        className="space-y-1.5 pt-0.5"
                      >
                        <p className="text-[13.5px] leading-[1.6] text-[var(--text-secondary)]">
                          {region.summary}
                        </p>
                        <p className="text-[12.5px] font-medium text-[var(--accent-deep)]">
                          {region.guides}
                        </p>
                      </motion.div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <p className="text-[13px] text-[var(--text-secondary)]">
              Active region: <strong className="font-medium text-[var(--text)]">{activeRegion.label}</strong>
            </p>
            <Link
              href="/detector"
              className="group inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] transition-colors"
            >
              Measure your own proportions
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
