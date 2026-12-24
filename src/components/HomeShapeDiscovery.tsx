'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState, type KeyboardEvent } from 'react';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import type { FaceShapeId } from '@/types/styling';
import { EditorialShapePlate, ShapeProportionBars } from './InteractiveVisuals';

/** Minimal geometric contour paths matching each shape's anatomical silhouette for the 6 selector tiles */
const MINI_CONTOURS: Record<FaceShapeId, string> = {
  oval: 'M20 5 C29 5, 34 13, 33 23 C32 34, 27 42, 20 43 C13 42, 8 34, 7 23 C6 13, 11 5, 20 5 Z',
  round: 'M20 8 C30 8, 35 16, 35 24 C35 33, 29 40, 20 41 C11 40, 5 33, 5 24 C5 16, 10 8, 20 8 Z',
  square: 'M20 7 C29 7, 34 9, 34 15 L34 32 C34 37, 30 40, 25 41 L15 41 C10 40, 6 37, 6 32 L6 15 C6 9, 11 7, 20 7 Z',
  heart: 'M20 6 C30 6, 36 11, 35 19 C34 29, 27 38, 20 43 C13 38, 6 29, 5 19 C4 11, 10 6, 20 6 Z',
  diamond: 'M20 5 C26 5, 30 11, 31 16 L36 24 L30 33 C27 38, 24 42, 20 43 C16 42, 13 38, 10 33 L4 24 L9 16 C10 11, 14 5, 20 5 Z',
  oblong: 'M20 3 C28 3, 32 8, 32 16 L32 32 C32 40, 27 44, 20 45 C13 44, 8 40, 8 32 L8 16 C8 8, 12 3, 20 3 Z',
};

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function HomeShapeDiscovery() {
  const [featuredShapeId, setFeaturedShapeId] = useState<FaceShapeId>('oval');
  const prefersReducedMotion = useReducedMotion();
  const featuredShape = FACE_SHAPE_MAP[featuredShapeId];

  const handleKeyNav = (e: KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFeaturedShapeId(FACE_SHAPES[(idx + 1) % FACE_SHAPES.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setFeaturedShapeId(FACE_SHAPES[(idx - 1 + FACE_SHAPES.length) % FACE_SHAPES.length].id);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFeaturedShapeId(FACE_SHAPES[0].id);
    } else if (e.key === 'End') {
      e.preventDefault();
      setFeaturedShapeId(FACE_SHAPES[FACE_SHAPES.length - 1].id);
    }
  };

  return (
    <div className="space-y-8">
      {/* Six visual silhouette selector tiles */}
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
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFeaturedShapeId(shape.id)}
              onKeyDown={(e) => handleKeyNav(e, idx)}
              className={`group min-h-[82px] rounded-[16px] px-4 py-3.5 flex items-center justify-between gap-2 text-left transition-[background-color,color,transform,border-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.985] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#242522] ${
                active
                  ? 'bg-[#242522] text-[#FAF9F6] border border-[#242522]'
                  : 'bg-[#FAF9F6] text-[#242522] border border-[#E5DFD5] hover:border-[#B99A72] hover:bg-[#F7F4EE]'
              }`}
            >
              <div className="space-y-1">
                <span
                  className={`block text-[11px] tabular-nums font-medium ${
                    active ? 'text-[#C8AD87]' : 'text-[#7A6142]'
                  }`}
                >
                  {shape.index}
                </span>
                <span className="block font-serif text-[20px] leading-none">{shape.name}</span>
              </div>

              <svg
                viewBox="0 0 40 48"
                fill="none"
                aria-hidden="true"
                className="w-8 h-10 shrink-0 transition-transform duration-200 group-hover:scale-105"
              >
                <path
                  d={MINI_CONTOURS[shape.id]}
                  fill={active ? 'rgba(185,154,114,0.22)' : 'rgba(232,226,216,0.6)'}
                  stroke={active ? '#C8AD87' : '#7A6142'}
                  strokeWidth="1.5"
                />
                <line
                  x1="20"
                  y1="4"
                  x2="20"
                  y2="44"
                  stroke={active ? 'rgba(250,249,246,0.3)' : 'rgba(36,37,34,0.18)'}
                  strokeWidth="0.9"
                  strokeDasharray="2 2"
                />
              </svg>
            </button>
          );
        })}
      </div>

      {/* Balanced single-elevation editorial showcase */}
      <div className="rounded-[22px] bg-[#FAF9F6] border border-[#E5DFD5] p-6 sm:p-8 lg:p-11 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Larger sculptural lithograph plate */}
        <div className="md:col-span-5 flex justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={featuredShape.id}
              initial={{ opacity: 0.35, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.35, scale: 0.98 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_OUT }}
              className="w-full max-w-[260px] lg:max-w-[290px]"
            >
              <EditorialShapePlate
                shape={featuredShape.id}
                variant="light"
                showDimensions
                className="w-full aspect-[240/284]"
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Balanced overview + relative proportion bars + direct guide CTA */}
        <div className="md:col-span-7 space-y-6 lg:space-y-7 max-w-[540px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={featuredShape.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: EASE_OUT }}
              className="space-y-4"
            >
              <p className="text-[12px] font-medium tracking-[0.06em] text-[#7A6142] tabular-nums">
                Shape {featuredShape.index} of 06 <span aria-hidden="true">·</span> {featuredShape.proportions.lengthToWidth} ratio
              </p>

              <div className="space-y-2.5">
                <h3 className="font-serif text-[clamp(2.35rem,3.6vw,3.15rem)] leading-none text-[#242522]">
                  {featuredShape.name}
                </h3>
                <p className="text-[15.5px] leading-[1.65] text-[#565752]">
                  {featuredShape.shortLine}
                </p>
              </div>

              <div className="pt-2 pb-1">
                <ShapeProportionBars shape={featuredShape.id} variant="light" />
              </div>

              <p className="text-[14px] leading-[1.62] text-[#242522]">
                <span className="font-semibold text-[#7A6142]">Styling focus · </span>
                {featuredShape.stylingGoal}
              </p>
            </motion.div>
          </AnimatePresence>

          <Link
            href={`/guides?shape=${featuredShape.id}`}
            className="group btn-primary min-h-[46px] px-7 py-3 text-[14px] whitespace-nowrap"
          >
            Read complete {featuredShape.name} Guide
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </div>
  );
}
