'use client';

import { motion } from 'framer-motion';
import { ArrowRight, Info } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { FACE_SHAPE_MEDIA } from '@/data/catalogMedia';
import { SHAPE_PROPORTION_GUIDE } from '@/data/editorialVisuals';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion';
import type { FaceShapeId } from '@/types/styling';

const MINI_CONTOURS: Record<FaceShapeId, string> = {
  oval: 'M12 2.5 C17 2.5, 20 6.5, 19.5 12 C19 17.5, 16 21.5, 12 22 C8 21.5, 5 17.5, 4.5 12 C4 6.5, 7 2.5, 12 2.5 Z',
  round: 'M12 4 C17.5 4, 20.5 8, 20.5 12.5 C20.5 17, 17.5 21, 12 21 C6.5 21, 3.5 17, 3.5 12.5 C3.5 8, 6.5 4, 12 4 Z',
  square: 'M12 3.5 C17 3.5, 19.5 4.5, 19.5 8 L19.5 17 C19.5 19.5, 17.5 21, 14.5 21 L9.5 21 C6.5 21, 4.5 19.5, 4.5 17 L4.5 8 C4.5 4.5, 7 3.5, 12 3.5 Z',
  heart: 'M12 3 C17.5 3, 20.5 5.5, 20 10 C19.5 15, 15.5 19.5, 12 22 C8.5 19.5, 4.5 15, 4 10 C3.5 5.5, 6.5 3, 12 3 Z',
  diamond: 'M12 2.5 C15 2.5, 17 5.5, 17.5 8.5 L20.5 12.5 L17 17 C15.5 19.5, 14 21.5, 12 22 C10 21.5, 8.5 19.5, 7 17 L3.5 12.5 L6.5 8.5 C7 5.5, 9 2.5, 12 2.5 Z',
  oblong: 'M12 1.8 C16.5 1.8, 18.5 4.5, 18.5 8.5 L18.5 16.5 C18.5 20.5, 16.5 22.2, 12 22.2 C7.5 22.2, 5.5 20.5, 5.5 16.5 L5.5 8.5 C5.5 4.5, 7.5 1.8, 12 1.8 Z',
};

const DIAGRAM_PATHS: Record<FaceShapeId, { outline: string; hair: string; jawWidth: number; cbWidth: number; fhWidth: number }> = {
  oval: {
    outline: 'M130 56 C164 56, 182 88, 180 128 C178 176, 156 212, 130 216 C104 212, 82 176, 80 128 C78 88, 96 56, 130 56 Z',
    hair: 'M76 122 C74 66, 98 44, 130 44 C162 44, 186 66, 184 122',
    fhWidth: 82,
    cbWidth: 100,
    jawWidth: 72,
  },
  round: {
    outline: 'M130 68 C170 68, 192 98, 192 134 C192 172, 168 206, 130 208 C92 206, 68 172, 68 134 C68 98, 90 68, 130 68 Z',
    hair: 'M64 126 C64 78, 92 54, 130 54 C168 54, 196 78, 196 126',
    fhWidth: 92,
    cbWidth: 122,
    jawWidth: 92,
  },
  square: {
    outline: 'M130 64 C164 64, 184 72, 184 96 L184 168 C184 194, 168 204, 148 208 L112 208 C92 204, 76 194, 76 168 L76 96 C76 72, 96 64, 130 64 Z',
    hair: 'M72 110 C72 68, 92 50, 130 50 C168 50, 188 68, 188 110',
    fhWidth: 108,
    cbWidth: 108,
    jawWidth: 104,
  },
  heart: {
    outline: 'M130 58 C170 58, 192 78, 190 112 C186 154, 158 194, 130 216 C102 194, 74 154, 70 112 C68 78, 90 58, 130 58 Z',
    hair: 'M66 112 C66 64, 92 44, 130 44 C168 44, 194 64, 194 112',
    fhWidth: 116,
    cbWidth: 106,
    jawWidth: 64,
  },
  diamond: {
    outline: 'M130 56 C154 56, 170 76, 174 96 L194 132 L170 174 C156 198, 144 214, 130 216 C116 214, 104 198, 90 174 L66 132 L86 96 C90 76, 106 56, 130 56 Z',
    hair: 'M82 98 C86 60, 106 44, 130 44 C154 44, 174 60, 178 98',
    fhWidth: 78,
    cbWidth: 126,
    jawWidth: 70,
  },
  oblong: {
    outline: 'M130 42 C160 42, 176 62, 176 92 L176 172 C176 204, 158 224, 130 226 C102 224, 84 204, 84 172 L84 92 C84 62, 100 42, 130 42 Z',
    hair: 'M80 96 C80 48, 100 30, 130 30 C160 30, 180 48, 180 96',
    fhWidth: 92,
    cbWidth: 92,
    jawWidth: 84,
  },
};

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function HomeShapeDiscovery() {
  const [featuredShapeId, setFeaturedShapeId] = useState<FaceShapeId>('oval');
  const [viewMode, setViewMode] = useState<'photo' | 'diagram'>('photo');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prefersReducedMotion = useHydratedReducedMotion();
  const featuredShape = FACE_SHAPE_MAP[featuredShapeId];
  const metrics = SHAPE_PROPORTION_GUIDE[featuredShapeId];
  const diagram = DIAGRAM_PATHS[featuredShapeId];

  const handleKeyNav = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % FACE_SHAPES.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + FACE_SHAPES.length) % FACE_SHAPES.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = FACE_SHAPES.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setFeaturedShapeId(FACE_SHAPES[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const bars = [
    { label: 'Forehead', value: metrics.forehead },
    { label: 'Cheekbones', value: metrics.cheekbones },
    { label: 'Jawline', value: metrics.jawline },
    { label: 'Chin', value: Math.round((metrics.jawline + metrics.verticalRatio) / 2) },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Row of 6 compact horizontal selector pills */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 lg:gap-3"
        role="tablist"
        aria-label="Select a face shape silhouette"
      >
        {FACE_SHAPES.map((shape, idx) => {
          const active = shape.id === featuredShape.id;
          return (
            <button
              key={shape.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`shape-tab-${shape.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`shape-panel-${shape.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setFeaturedShapeId(shape.id)}
              onKeyDown={(e) => handleKeyNav(e, idx)}
              className={`group h-[44px] rounded-[10px] px-3.5 sm:px-4 flex items-center justify-between gap-2 text-left transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                active
                  ? 'bg-[var(--shape-pill-active-bg)] text-[var(--shape-pill-active-fg)] border border-[var(--shape-pill-active-bg)] shadow-[0_8px_22px_-10px_rgba(0,0,0,0.4)]'
                  : 'bg-[var(--shape-pill-bg)] text-[var(--text)] border border-[var(--border)] hover:border-[var(--accent)]'
              }`}
            >
              <span className="text-[13px] font-medium whitespace-nowrap">{shape.name}</span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="w-4 h-4 shrink-0"
              >
                <path
                  d={MINI_CONTOURS[shape.id]}
                  stroke={active ? 'var(--shape-pill-active-fg)' : 'var(--accent)'}
                  strokeWidth="1.4"
                />
              </svg>
            </button>
          );
        })}
      </div>

      {/* Showcase Card */}
      <div className="relative overflow-hidden rounded-[20px] bg-[var(--shape-card-bg)] border border-[var(--border)] p-5 sm:p-8 lg:p-12 shadow-[var(--plate-shadow)]">
        {/* Subtle decorative drafting arc on bottom-right corner */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 260"
          fill="none"
          className="pointer-events-none absolute -right-12 -bottom-16 w-[360px] h-[240px] opacity-25"
        >
          <circle cx="320" cy="240" r="190" stroke="var(--accent)" strokeWidth="0.9" />
          <circle cx="320" cy="240" r="240" stroke="var(--accent)" strokeWidth="0.7" strokeDasharray="3 6" />
        </svg>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-7 sm:gap-8 lg:gap-12 items-center">
          {/* Left: Real Studio Portrait with Optional Proportion Diagram Toggle */}
          <div className="md:col-span-5 space-y-3">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)]">
              {/* Keep all 6 face-shape portraits mounted for zero-flicker instant crossfade */}
              {FACE_SHAPES.map((shape) => {
                const isSelected = shape.id === featuredShape.id;
                const active = isSelected && viewMode === 'photo';
                return (
                  <motion.div
                    key={shape.id}
                    id={`shape-panel-${shape.id}`}
                    role="tabpanel"
                    aria-labelledby={`shape-tab-${shape.id}`}
                    aria-hidden={!active}
                    initial={false}
                    animate={{
                      opacity: active ? 1 : 0,
                      scale: prefersReducedMotion ? 1 : active ? 1 : 1.03,
                    }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.36, ease: EASE_OUT }
                    }
                    className={`absolute inset-0 ${
                      active ? 'z-20' : 'z-10 pointer-events-none'
                    }`}
                  >
                    <CatalogPhoto
                      media={FACE_SHAPE_MEDIA[shape.id]}
                      className="w-full h-full"
                    />
                  </motion.div>
                );
              })}

              {/* Optional anatomical proportion diagram view */}
              <motion.div
                aria-hidden={viewMode !== 'diagram'}
                initial={false}
                animate={{
                  opacity: viewMode === 'diagram' ? 1 : 0,
                  scale: prefersReducedMotion ? 1 : viewMode === 'diagram' ? 1 : 0.97,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.28, ease: EASE_OUT }
                }
                className={`absolute inset-0 flex items-center justify-center bg-[var(--shape-card-bg)] p-3 ${
                  viewMode === 'diagram' ? 'z-30' : 'z-0 pointer-events-none'
                }`}
              >
                <svg viewBox="0 0 260 280" fill="none" className="h-full max-h-[250px] w-auto" aria-hidden="true">
                  <line
                    x1="130"
                    y1="42"
                    x2="130"
                    y2="226"
                    stroke="var(--diagram-hair)"
                    strokeWidth="0.9"
                    strokeDasharray="3 3"
                  />
                  <line x1="42" y1="54" x2="42" y2="216" stroke="var(--diagram-muted)" strokeWidth="0.85" />
                  <line x1="38" y1="54" x2="46" y2="54" stroke="var(--diagram-muted)" strokeWidth="0.85" />
                  <line x1="38" y1="216" x2="46" y2="216" stroke="var(--diagram-muted)" strokeWidth="0.85" />
                  <text
                    x="28"
                    y="136"
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="var(--text-muted)"
                    transform="rotate(-90 28 136)"
                    letterSpacing="0.06em"
                  >
                    Face Height
                  </text>
                  <path
                    d={diagram.outline}
                    fill="var(--diagram-fill)"
                    stroke="var(--accent)"
                    strokeWidth="1.5"
                  />
                  <path d={diagram.hair} stroke="var(--diagram-ink)" strokeWidth="1" opacity="0.55" />
                  <g stroke="var(--diagram-ink)" strokeLinecap="round" opacity="0.55">
                    <path d="M98 112 Q111 107 121 111" strokeWidth="1" />
                    <path d="M139 111 Q149 107 162 112" strokeWidth="1" />
                    <ellipse cx="109" cy="122" rx="7" ry="2.6" strokeWidth="0.9" />
                    <ellipse cx="151" cy="122" rx="7" ry="2.6" strokeWidth="0.9" />
                    <path d="M130 120 L127 151 Q130 155 133 151" strokeWidth="0.9" />
                    <path d="M114 176 Q130 181 146 176" strokeWidth="1" />
                    <path d="M119 178 Q130 185 141 178" strokeWidth="0.7" opacity="0.7" />
                  </g>
                  <path
                    d="M106 208 L104 236 C86 240, 66 248, 56 258 M154 208 L156 236 C174 240, 194 248, 204 258"
                    stroke="var(--diagram-muted)"
                    strokeWidth="0.95"
                  />
                  <line
                    x1={130 - diagram.fhWidth / 2}
                    y1="92"
                    x2="216"
                    y2="92"
                    stroke="var(--diagram-hair)"
                    strokeWidth="0.8"
                    strokeDasharray="2 3"
                  />
                  <circle cx="216" cy="92" r="1.8" fill="var(--accent)" />
                  <text x="223" y="95" fontSize="8" fill="var(--text-muted)">
                    {metrics.forehead}
                  </text>
                  <line
                    x1={130 - diagram.cbWidth / 2}
                    y1="132"
                    x2="216"
                    y2="132"
                    stroke="var(--accent)"
                    strokeWidth="0.9"
                    strokeOpacity="0.65"
                  />
                  <circle cx="216" cy="132" r="2.2" fill="var(--accent)" />
                  <text x="223" y="135" fontSize="8" fontWeight="600" fill="var(--accent-deep)">
                    {metrics.cheekbones}
                  </text>
                  <line
                    x1={130 - diagram.jawWidth / 2}
                    y1="178"
                    x2="216"
                    y2="178"
                    stroke="var(--diagram-hair)"
                    strokeWidth="0.8"
                    strokeDasharray="2 3"
                  />
                  <circle cx="216" cy="178" r="1.8" fill="var(--accent)" />
                  <text x="223" y="181" fontSize="8" fill="var(--text-muted)">
                    {metrics.jawline}
                  </text>
                  <line x1="78" y1="252" x2="182" y2="252" stroke="var(--diagram-muted)" strokeWidth="0.7" />
                  <text x="130" y="268" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)" letterSpacing="0.06em">
                    Face Width
                  </text>
                </svg>
              </motion.div>
            </div>

            {/* Subtle toggle between Portrait and Proportion Diagram */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {viewMode === 'photo' ? 'Studio study' : 'Proportion guide'}
              </span>
              <div
                className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[11px] font-medium"
                role="group"
                aria-label="Face shape visual mode"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'photo'}
                  onClick={() => setViewMode('photo')}
                  className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer min-h-[40px] ${
                    viewMode === 'photo'
                      ? 'bg-[var(--text)] text-[var(--background)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'diagram'}
                  onClick={() => setViewMode('diagram')}
                  className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer min-h-[40px] ${
                    viewMode === 'diagram'
                      ? 'bg-[var(--text)] text-[var(--background)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  Diagram
                </button>
              </div>
            </div>
          </div>

          {/* Right: Shape Summary, Proportion Bars & CTA — synchronized immediately with photo */}
          <div className="md:col-span-7 space-y-5 max-w-[520px]">
            <motion.div
              key={featuredShape.id}
              initial={prefersReducedMotion ? false : { opacity: 0.35, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.32, ease: EASE_OUT }}
              className="space-y-4"
            >
              <p className="text-[11.5px] font-medium tracking-[0.06em] text-[var(--accent-deep)] tabular-nums">
                Shape <span aria-hidden="true">•</span> {featuredShape.proportions.lengthToWidth} ratio
              </p>

              <div className="space-y-1.5">
                <h3 className="font-serif text-[clamp(2rem,3.2vw,2.75rem)] leading-none text-[var(--text)]">
                  {featuredShape.name}
                </h3>
                <p className="text-[13.5px] leading-[1.6] text-[var(--text-secondary)]">
                  {featuredShape.shortLine}
                </p>
              </div>

              {/* 4 Slim Horizontal Proportion Bars */}
              <div className="space-y-2.5 pt-2">
                {bars.map((bar) => (
                  <div key={bar.label} className="grid grid-cols-[88px_1fr] sm:grid-cols-[92px_1fr] items-center gap-3">
                    <span className="text-[11.5px] text-[var(--text-muted)]">
                      {bar.label}
                    </span>
                    <div className="h-[4px] w-full rounded-full overflow-hidden bg-[var(--diagram-track)]">
                      <motion.div
                        initial={false}
                        animate={{ scaleX: bar.value / 100 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.36, ease: EASE_OUT }}
                        style={{ transformOrigin: 'left center' }}
                        className="h-full rounded-full bg-[var(--accent)]"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-start gap-2 pt-2 text-[12.5px] leading-[1.55] text-[var(--text-secondary)]">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-deep)]" />
                <p>{featuredShape.stylingGoal}</p>
              </div>
            </motion.div>

            <div className="pt-1">
              <Link
                href={`/guides?shape=${featuredShape.id}`}
                className="group btn-primary min-h-[46px] w-full sm:w-auto justify-center px-6 py-2.5 text-[13px] whitespace-nowrap"
              >
                View Detailed Analysis
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
