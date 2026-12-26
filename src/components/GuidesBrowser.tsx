'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Disclosure } from '@/components/Disclosure';
import { FaceShapeDiagram } from '@/components/FaceShapeDiagram';
import { CaliperRule } from '@/components/FacialGeometryArtwork';
import { EditorialShapePlate, ShapeProportionBars } from '@/components/InteractiveVisuals';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import type { FaceShapeId } from '@/types/styling';

interface GuidesBrowserProps {
  initialShape: FaceShapeId;
}

export function GuidesBrowser({ initialShape }: GuidesBrowserProps) {
  const [selectedShape, setSelectedShape] = useState<FaceShapeId>(initialShape);
  const shape = FACE_SHAPE_MAP[selectedShape] || FACE_SHAPES[0];

  return (
    <div className="bg-[var(--background)]">
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1360px] px-6 lg:px-10 py-10 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                Face Shape Library
              </p>
              <h1 className="font-serif text-[clamp(2.5rem,4.5vw,3.9rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)]">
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

      <section className="mx-auto max-w-[1360px] px-6 lg:px-10 pt-8 pb-4">
        <div
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3"
          role="tablist"
          aria-label="Face shape profiles"
        >
          {FACE_SHAPES.map((item) => {
            const active = item.id === shape.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSelectedShape(item.id)}
                className={`py-4 px-3 rounded-2xl flex flex-col items-center gap-2 transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-[var(--text)] text-[var(--background)] shadow-[0_14px_30px_-14px_rgba(36,37,34,0.32)]'
                    : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <FaceShapeDiagram
                  shape={item.id}
                  variant={active ? 'dark' : 'light'}
                  showAxes={false}
                  className="w-10 h-12"
                />
                <span className="text-[13px] font-medium whitespace-nowrap">
                  {item.name}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-6 lg:px-10 py-8 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 rounded-[28px] bg-[var(--text)] text-[var(--background)] p-8 sm:p-12 flex flex-col items-center justify-center shadow-[0_24px_56px_-28px_rgba(36,37,34,0.38)] space-y-6">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)] tabular-nums">
              Profile {shape.index} / 06
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={shape.id}
                initial={{ opacity: 0.35, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.35, scale: 0.98 }}
                transition={{ duration: 0.25 }}
                className="w-full max-w-[260px]"
              >
                <EditorialShapePlate
                  shape={shape.id}
                  variant="dark"
                  showDimensions
                  className="w-full aspect-[240/284]"
                />
              </motion.div>
            </AnimatePresence>
            <div className="w-full pt-2">
              <ShapeProportionBars shape={shape.id} variant="dark" />
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={shape.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="lg:col-span-7 space-y-8"
            >
              <div className="space-y-4">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                  {shape.shortLine}
                </p>
                <h2 className="font-serif text-[clamp(2.5rem,4vw,3.6rem)] leading-none text-[var(--text)]">
                  {shape.name} face shape
                </h2>
                <p className="text-[16px] leading-[1.72] text-[var(--text-secondary)] max-w-2xl">
                  {shape.description}
                </p>
              </div>

              <div className="rounded-[24px] bg-[var(--surface)] p-6 sm:p-8 space-y-4">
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

              <p className="font-serif italic text-[24px] leading-[1.35] text-[var(--text)]">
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

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={`/hairstyles?shape=${shape.id}`}
                  className="group btn-primary px-7 py-3.5 text-[13.5px] whitespace-nowrap"
                >
                  Hairstyles for {shape.name}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <Link
                  href={`/glasses?shape=${shape.id}`}
                  className="btn-secondary px-6 py-3.5 text-[13.5px] whitespace-nowrap"
                >
                  Glasses &amp; beards
                </Link>
                <Link
                  href="/detector"
                  className="px-5 py-3.5 text-[13.5px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-4 whitespace-nowrap"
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
