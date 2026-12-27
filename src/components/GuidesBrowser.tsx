'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { Disclosure } from '@/components/Disclosure';
import { FaceShapeDiagram } from '@/components/FaceShapeDiagram';
import { CaliperRule } from '@/components/FacialGeometryArtwork';
import { EditorialShapePlate, ShapeProportionBars } from '@/components/InteractiveVisuals';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import { FACE_SHAPE_MEDIA } from '@/data/catalogMedia';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import type { FaceShapeId } from '@/types/styling';

interface GuidesBrowserProps {
  initialShape: FaceShapeId;
}

export function GuidesBrowser({ initialShape }: GuidesBrowserProps) {
  const [selectedShape, setSelectedShape] = useState<FaceShapeId>(initialShape);
  const [viewMode, setViewMode] = useState<'photo' | 'diagram'>('photo');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prefersReducedMotion = useReducedMotion();
  const shape = FACE_SHAPE_MAP[selectedShape] || FACE_SHAPES[0];
  const shapeMedia = FACE_SHAPE_MEDIA[shape.id];

  const handleTabKey = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % FACE_SHAPES.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + FACE_SHAPES.length) % FACE_SHAPES.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = FACE_SHAPES.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      setSelectedShape(FACE_SHAPES[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="bg-[var(--background)]">
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-10 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                Face Shape Library
              </p>
              <h1 className="font-serif text-[clamp(2.25rem,4.5vw,3.9rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)]">
                Six silhouettes, studied <em className="italic text-[var(--accent)]">in detail</em>.
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-3">
              <CaliperRule color="var(--accent)" className="w-40 h-3" />
              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                Compare how forehead span, cheekbone width, jawline contour, and length-to-width ratio shape every styling decision.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 pt-8 pb-4">
        <div
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 sm:gap-3"
          role="tablist"
          aria-label="Face shape profiles"
        >
          {FACE_SHAPES.map((item, idx) => {
            const active = item.id === shape.id;
            return (
              <motion.button
                key={item.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                onClick={() => setSelectedShape(item.id)}
                onKeyDown={(e) => handleTabKey(e, idx)}
                className={`py-3.5 sm:py-4 px-3 rounded-2xl flex flex-col items-center gap-2 transition-all duration-200 cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  active
                    ? 'bg-[var(--text)] text-[var(--background)] shadow-[var(--plate-shadow)]'
                    : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <FaceShapeDiagram
                  shape={item.id}
                  variant={active ? 'dark' : 'light'}
                  showAxes={false}
                  className="w-9 h-11 sm:w-10 sm:h-12"
                />
                <span className="text-[13px] font-medium whitespace-nowrap">
                  {item.name}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-8 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-5 rounded-[24px] sm:rounded-[28px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-5 sm:p-8 lg:p-9 flex flex-col items-center justify-center shadow-[var(--plate-shadow)] space-y-5 sm:space-y-6">
            <div className="w-full flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)] tabular-nums">
                Profile {shape.index} / 06
              </p>
              <div
                className="inline-flex items-center rounded-full bg-[var(--background)] border border-[var(--border)] p-0.5 text-[11px] font-medium"
                role="group"
                aria-label="Visual display mode"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'photo'}
                  onClick={() => setViewMode('photo')}
                  className={`px-3 py-1 rounded-full transition-colors cursor-pointer min-h-[30px] ${
                    viewMode === 'photo'
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'diagram'}
                  onClick={() => setViewMode('diagram')}
                  className={`px-3 py-1 rounded-full transition-colors cursor-pointer min-h-[30px] ${
                    viewMode === 'diagram'
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  Diagram
                </button>
              </div>
            </div>

            <div className="relative w-full">
              <AnimatePresence mode="wait" initial={false}>
                {viewMode === 'photo' ? (
                  <motion.div
                    key={`photo-${shape.id}`}
                    initial={prefersReducedMotion ? false : { opacity: 0.35, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.35, scale: 0.985 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.28 }}
                    className="w-full"
                  >
                    <CatalogPhoto
                      media={shapeMedia}
                      className="w-full aspect-[4/3] rounded-[18px] ring-1 ring-[var(--border)]"
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key={`diagram-${shape.id}`}
                    initial={prefersReducedMotion ? false : { opacity: 0.35, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.35, scale: 0.98 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
                    className="w-full max-w-[260px] mx-auto"
                  >
                    <EditorialShapePlate
                      shape={shape.id}
                      variant="light"
                      showDimensions
                      className="w-full aspect-[240/284]"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="w-full pt-1">
              <ShapeProportionBars shape={shape.id} variant="light" />
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={shape.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
              className="lg:col-span-7 space-y-7 sm:space-y-8"
            >
              <div className="space-y-4">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                  {shape.shortLine}
                </p>
                <h2 className="font-serif text-[clamp(2.2rem,4vw,3.6rem)] leading-none text-[var(--text)]">
                  {shape.name} face shape
                </h2>
                <p className="text-[15.5px] sm:text-[16px] leading-[1.72] text-[var(--text-secondary)] max-w-2xl">
                  {shape.description}
                </p>
              </div>

              <div className="rounded-[22px] sm:rounded-[24px] bg-[var(--surface)] p-5 sm:p-8 space-y-4">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                  Defining structural traits
                </h3>
                <ul className="space-y-2.5 text-[14.5px] text-[var(--text)]">
                  {shape.keyTraits.map((trait) => (
                    <li key={trait} className="flex items-start gap-3">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-2 shrink-0" aria-hidden="true" />
                      <span>{trait}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="font-serif italic text-[22px] sm:text-[24px] leading-[1.35] text-[var(--text)]">
                “{shape.stylingGoal}”
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-[13.5px]">
                <div className="rounded-2xl bg-[var(--surface)] p-5 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                    Best Haircuts
                  </p>
                  <p className="text-[var(--text)] font-medium">
                    {shape.bestHairHighlights.join(', ')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--surface)] p-5 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                    Best Glasses
                  </p>
                  <p className="text-[var(--text)] font-medium">
                    {shape.bestFrameShapes.join(', ')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--surface)] p-5 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                    Best Beard Styles
                  </p>
                  <p className="text-[var(--text)] font-medium">
                    {shape.bestBeardStyles.join(', ')}
                  </p>
                </div>
              </div>

              <Disclosure
                title="Reference proportions & numbers"
                subtitle="Exact ratio notes comparing forehead, cheeks, jaw, and face length"
                variant="light"
                className="rounded-2xl overflow-hidden"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[14px]">
                  {[
                    ['Length-to-width ratio', shape.proportions.lengthToWidth],
                    ['Forehead vs. jaw', shape.proportions.foreheadVsJaw],
                    ['Cheekbone width', shape.proportions.cheekboneLine],
                    ['Jawline curve', shape.proportions.jawContour],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl bg-[var(--surface)] p-4 space-y-1">
                      <p className="text-[11.5px] text-[var(--text-muted)]">{label}</p>
                      <p className="font-semibold text-[var(--text)] tabular-nums">{val}</p>
                    </div>
                  ))}
                </div>
              </Disclosure>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
                <Link
                  href={`/hairstyles?shape=${shape.id}`}
                  className="group btn-primary min-h-[46px] justify-center px-7 py-3 text-[13.5px] whitespace-nowrap"
                >
                  Hairstyles for {shape.name}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <Link
                  href={`/glasses?shape=${shape.id}`}
                  className="btn-secondary min-h-[46px] justify-center px-6 py-3 text-[13.5px] whitespace-nowrap"
                >
                  Glasses &amp; beards
                </Link>
                <Link
                  href="/detector"
                  className="inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-[13.5px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-4 whitespace-nowrap"
                >
                  Analyze my photo
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}
