'use client';

import { motion } from 'framer-motion';
import { useState } from 'react';
import {
  EDITORIAL_PLATES,
  SHAPE_PROPORTION_GUIDE,
} from '@/data/editorialVisuals';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import type { FaceShapeId, FrameShapeId } from '@/types/styling';

/**
 * Art-directed modular visual system for Mirelle.
 * Studio plates come from `/editorial/*` (registered in `src/data/editorialVisuals.ts`),
 * leaving original photography in `/public/images/*` and `src/data/assets.ts` untouched.
 * Dynamic item previews (6 face shapes, 8 hairstyles, 6 eyewear frames, 5 beard trims)
 * use bespoke architectural fine-line drawings with distinct geometry per item.
 */

export type LandmarkFocusId = 'balance' | 'proportion' | 'harmony' | 'confidence';

/* -------------------------------------------------------------------------- */
/*  Chapter 1 & Detector — Sculptural Bust + Precision Caliper Overlay        */
/* -------------------------------------------------------------------------- */

const HERO_LANDMARKS: Array<{
  id: LandmarkFocusId;
  label: string;
  readout: string;
  cx: number;
  cy: number;
  bandY: number;
  bandH: number;
}> = [
  {
    id: 'balance',
    label: 'Midline',
    readout: 'Vertical center axis',
    cx: 50,
    cy: 26,
    bandY: 16,
    bandH: 52,
  },
  {
    id: 'proportion',
    label: 'Brow Span',
    readout: 'Upper temple plane',
    cx: 62,
    cy: 34.5,
    bandY: 29,
    bandH: 10,
  },
  {
    id: 'harmony',
    label: 'Cheekbone',
    readout: 'Zygomatic width plane',
    cx: 38.5,
    cy: 46,
    bandY: 41,
    bandH: 11,
  },
  {
    id: 'confidence',
    label: 'Chin Line',
    readout: 'Lower mandible curve',
    cx: 50,
    cy: 67.5,
    bandY: 60,
    bandH: 13,
  },
];

export function AbstractPortraitCanvas({
  activePillar,
  onSelectPillar,
  tilt = { x: 0, y: 0 },
  className = '',
}: {
  activePillar: LandmarkFocusId;
  onSelectPillar: (id: LandmarkFocusId) => void;
  tilt?: { x: number; y: number };
  className?: string;
}) {
  const activeNode =
    HERO_LANDMARKS.find((node) => node.id === activePillar) ?? HERO_LANDMARKS[0];

  return (
    <div
      className={`relative rounded-[20px] bg-[var(--surface-strong)] overflow-hidden select-none shadow-[0_28px_72px_-32px_rgba(36,37,34,0.22)] ${className}`}
    >
      {/* Sculptural porcelain bust photograph cropped cleanly on center axis */}
      <motion.div
        animate={{ x: tilt.x * -5, y: tilt.y * -4 }}
        transition={{ type: 'spring', stiffness: 120, damping: 22 }}
        className="relative w-full h-full"
      >
        <img
          src={EDITORIAL_PLATES.heroBust.src}
          alt={EDITORIAL_PLATES.heroBust.alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-[1.32] object-[59%_32%] transition-transform duration-700"
        />

        {/* Soft subtle veil strictly around edges for hairline legibility */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(36,37,34,0.06) 0%, rgba(36,37,34,0) 24%, rgba(36,37,34,0) 72%, rgba(36,37,34,0.42) 100%)',
          }}
        />
      </motion.div>

      {/* Precision anatomical drafting overlay synced to selected landmark */}
      <svg
        viewBox="0 0 100 120"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {/* Active horizontal anatomical region highlight band */}
        {activePillar !== 'balance' ? (
          <motion.g
            key={activePillar}
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            <rect
              x="16"
              y={activeNode.bandY * 1.2}
              width="68"
              height={activeNode.bandH * 1.2}
              fill="rgba(185, 154, 114, 0.14)"
              stroke="rgba(185, 154, 114, 0.7)"
              strokeWidth="0.28"
            />
            <line
              x1="12"
              y1={activeNode.cy * 1.2}
              x2="88"
              y2={activeNode.cy * 1.2}
              stroke="var(--accent)"
              strokeWidth="0.45"
            />
            {/* Endpoint ticks */}
            <line x1="12" y1={activeNode.cy * 1.2 - 1.8} x2="12" y2={activeNode.cy * 1.2 + 1.8} stroke="var(--text)" strokeWidth="0.45" />
            <line x1="88" y1={activeNode.cy * 1.2 - 1.8} x2="88" y2={activeNode.cy * 1.2 + 1.8} stroke="var(--text)" strokeWidth="0.45" />
          </motion.g>
        ) : (
          <motion.g
            key="balance"
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            {/* Bilateral center symmetry axis */}
            <line
              x1="50"
              y1="14"
              x2="50"
              y2="92"
              stroke="var(--accent)"
              strokeWidth="0.5"
            />
            <line x1="47.5" y1="14" x2="52.5" y2="14" stroke="var(--text)" strokeWidth="0.45" />
            <line x1="47.5" y1="92" x2="52.5" y2="92" stroke="var(--text)" strokeWidth="0.45" />
            {/* Quiet horizontal eye & chin registration hairlines */}
            <line x1="28" y1="47" x2="72" y2="47" stroke="rgba(36,37,34,0.3)" strokeWidth="0.25" strokeDasharray="1.4 1.4" />
            <line x1="34" y1="74" x2="66" y2="74" stroke="rgba(36,37,34,0.3)" strokeWidth="0.25" strokeDasharray="1.4 1.4" />
          </motion.g>
        )}
      </svg>

      {/* Interactive clickable anatomical landmark pins */}
      {HERO_LANDMARKS.map((node) => {
        const active = activePillar === node.id;
        return (
          <button
            key={node.id}
            type="button"
            onClick={() => onSelectPillar(node.id)}
            aria-label={`Highlight ${node.label} — ${node.readout}`}
            aria-pressed={active}
            style={{ left: `${node.cx}%`, top: `${node.cy}%` }}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center cursor-pointer transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] rounded-full ${
              active ? 'z-20 scale-110' : 'z-10 hover:scale-110'
            }`}
          >
            <span
              className={`flex items-center justify-center rounded-full border transition-all duration-200 ${
                active
                  ? 'w-7 h-7 bg-[var(--text)]/90 border-[var(--accent)] shadow-[0_6px_16px_rgba(36,37,34,0.35)]'
                  : 'w-5 h-5 bg-[var(--background)]/90 border-[var(--text)]/55 group-hover:border-[var(--text)]'
              }`}
            >
              <span
                className={`rounded-full transition-colors ${
                  active ? 'w-2 h-2 bg-[var(--accent)]' : 'w-1.5 h-1.5 bg-[var(--text)]'
                }`}
              />
            </span>
            <span
              className={`pointer-events-none absolute left-full ml-2.5 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-opacity duration-200 ${
                active
                  ? 'bg-[var(--text)] text-[var(--background)] opacity-100 shadow-sm'
                  : 'bg-[var(--background)]/92 text-[var(--text)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              }`}
            >
              {node.label}
            </span>
          </button>
        );
      })}

      {/* Minimal bottom plate caption bar inside frame */}
      <div className="absolute inset-x-0 bottom-0 px-5 py-4 flex items-end justify-between gap-4 text-[var(--background)]">
        <div>
          <p className="text-[11px] tracking-[0.14em] uppercase text-[var(--background)]/75">
            Active region
          </p>
          <p className="font-serif text-[21px] leading-tight mt-0.5">
            {activeNode.label} — <span className="italic text-[var(--accent)]">{activeNode.readout}</span>
          </p>
        </div>
        <span className="text-[11.5px] tabular-nums text-[var(--background)]/80 shrink-0">
          Tap pins to inspect
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Chapter 2 & 6 — Six Unmistakably Distinct Face Shape Lithograph Plates    */
/* -------------------------------------------------------------------------- */

const SHAPE_ART: Record<
  FaceShapeId,
  {
    facePath: string;
    shadowPath: string;
    hairPath: string;
    earL: string;
    earR: string;
    fhY: number;
    fhX: [number, number];
    cbY: number;
    cbX: [number, number];
    jwY: number;
    jwX: [number, number];
    topY: number;
    chinY: number;
    browY: number;
    lipY: number;
    neckW: number;
    jawLabel: string;
  }
> = {
  oval: {
    facePath:
      'M120 46 C158 46, 179 84, 177 128 C175 178, 150 220, 120 222 C90 220, 65 178, 63 128 C61 84, 82 46, 120 46 Z',
    shadowPath:
      'M120 46 C158 46, 179 84, 177 128 C175 178, 150 220, 120 222 L120 198 C142 192, 157 162, 157 124 C157 90, 144 64, 120 56 Z',
    hairPath:
      'M58 124 C54 60, 82 32, 120 32 C158 32, 186 60, 182 124 C178 92, 160 64, 120 56 C80 64, 62 92, 58 124 Z',
    earL: 'M62 118 C54 118, 53 144, 62 148',
    earR: 'M178 118 C186 118, 187 144, 178 148',
    fhY: 82,
    fhX: [74, 166],
    cbY: 128,
    cbX: [63, 177],
    jwY: 184,
    jwX: [78, 162],
    topY: 46,
    chinY: 222,
    browY: 108,
    lipY: 182,
    neckW: 24,
    jawLabel: 'Tapered curve',
  },
  round: {
    facePath:
      'M120 60 C166 60, 190 96, 190 134 C190 176, 162 210, 120 212 C78 210, 50 176, 50 134 C50 96, 74 60, 120 60 Z',
    shadowPath:
      'M120 60 C166 60, 190 96, 190 134 C190 176, 162 210, 120 212 L120 190 C148 186, 168 164, 168 134 C168 102, 150 76, 120 68 Z',
    hairPath:
      'M45 130 C44 74, 76 44, 120 44 C164 44, 196 74, 195 130 C186 98, 162 72, 120 68 C78 72, 54 98, 45 130 Z',
    earL: 'M50 124 C42 124, 42 146, 50 150',
    earR: 'M190 124 C198 124, 198 146, 190 150',
    fhY: 90,
    fhX: [66, 174],
    cbY: 134,
    cbX: [50, 190],
    jwY: 178,
    jwX: [66, 174],
    topY: 60,
    chinY: 212,
    browY: 112,
    lipY: 176,
    neckW: 26,
    jawLabel: 'Circular arc',
  },
  square: {
    facePath:
      'M120 58 C160 58, 180 64, 182 90 L182 174 C182 198, 166 208, 144 212 L120 214 L96 212 C74 208, 58 198, 58 174 L58 90 C60 64, 80 58, 120 58 Z',
    shadowPath:
      'M120 58 C160 58, 180 64, 182 90 L182 174 C182 198, 166 208, 144 212 L120 214 L120 192 L144 190 C158 186, 162 176, 162 162 L162 96 C160 76, 148 68, 120 68 Z',
    hairPath:
      'M54 110 C54 62, 74 44, 120 44 C166 44, 186 62, 186 110 L180 86 C172 68, 152 64, 120 64 C88 64, 68 68, 60 86 Z',
    earL: 'M58 122 C50 122, 50 148, 58 152',
    earR: 'M182 122 C190 122, 190 148, 182 152',
    fhY: 84,
    fhX: [58, 182],
    cbY: 130,
    cbX: [58, 182],
    jwY: 186,
    jwX: [61, 179],
    topY: 58,
    chinY: 214,
    browY: 112,
    lipY: 178,
    neckW: 28,
    jawLabel: 'Crisp angle',
  },
  heart: {
    facePath:
      'M120 52 C164 52, 190 74, 188 108 C184 152, 152 198, 120 220 C88 198, 56 152, 52 108 C50 74, 76 52, 120 52 Z',
    shadowPath:
      'M120 52 C164 52, 190 74, 188 108 C184 152, 152 198, 120 220 L120 194 C146 176, 164 140, 166 106 C166 80, 148 64, 120 64 Z',
    hairPath:
      'M47 110 C46 58, 76 38, 120 38 C164 38, 194 58, 193 110 L185 88 C168 62, 134 58, 120 72 C106 58, 72 62, 55 88 Z',
    earL: 'M54 114 C46 114, 46 138, 56 142',
    earR: 'M186 114 C194 114, 194 138, 184 142',
    fhY: 82,
    fhX: [54, 186],
    cbY: 116,
    cbX: [55, 185],
    jwY: 178,
    jwX: [86, 154],
    topY: 52,
    chinY: 220,
    browY: 106,
    lipY: 178,
    neckW: 21,
    jawLabel: 'Fine pointed chin',
  },
  diamond: {
    facePath:
      'M120 46 C148 46, 164 68, 170 92 L192 132 L166 176 C152 202, 136 220, 120 222 C104 220, 88 202, 74 176 L48 132 L70 92 C76 68, 92 46, 120 46 Z',
    shadowPath:
      'M120 46 C148 46, 164 68, 170 92 L192 132 L166 176 C152 202, 136 220, 120 222 L120 198 C134 192, 148 176, 156 160 L172 132 L154 96 C146 74, 134 62, 120 58 Z',
    hairPath:
      'M66 96 C70 54, 92 34, 120 34 C148 34, 170 54, 174 96 C160 68, 142 56, 120 56 C98 56, 80 68, 66 96 Z',
    earL: 'M54 122 C46 122, 46 144, 56 148',
    earR: 'M186 122 C194 122, 194 144, 184 148',
    fhY: 78,
    fhX: [76, 164],
    cbY: 132,
    cbX: [48, 192],
    jwY: 184,
    jwX: [78, 162],
    topY: 46,
    chinY: 222,
    browY: 108,
    lipY: 180,
    neckW: 22,
    jawLabel: 'Sculpted cheek peak',
  },
  oblong: {
    facePath:
      'M120 30 C156 30, 172 52, 172 88 L172 174 C172 208, 150 232, 120 234 C90 232, 68 208, 68 174 L68 88 C68 52, 84 30, 120 30 Z',
    shadowPath:
      'M120 30 C156 30, 172 52, 172 88 L172 174 C172 208, 150 232, 120 234 L120 212 C142 208, 154 188, 154 166 L154 88 C154 62, 142 44, 120 42 Z',
    hairPath:
      'M64 96 C64 40, 86 18, 120 18 C154 18, 176 40, 176 96 C168 62, 150 42, 120 42 C90 42, 72 62, 64 96 Z',
    earL: 'M68 122 C60 122, 60 148, 68 152',
    earR: 'M172 122 C180 122, 180 148, 172 152',
    fhY: 66,
    fhX: [68, 172],
    cbY: 132,
    cbX: [68, 172],
    jwY: 196,
    jwX: [74, 166],
    topY: 30,
    chinY: 234,
    browY: 106,
    lipY: 186,
    neckW: 22,
    jawLabel: 'Long even column',
  },
};

export function EditorialShapePlate({
  shape,
  variant = 'light',
  showDimensions = true,
  className = '',
}: {
  shape: FaceShapeId;
  variant?: 'light' | 'dark';
  showDimensions?: boolean;
  className?: string;
}) {
  const art = SHAPE_ART[shape];
  const profile = FACE_SHAPE_MAP[shape];
  const isDark = variant === 'dark';
  const ink = isDark ? 'var(--background)' : 'var(--text)';
  const muted = isDark ? 'rgba(250,249,246,0.42)' : 'rgba(36,37,34,0.34)';
  const accent = 'var(--accent)';
  const faceFill = isDark ? 'var(--surface)' : 'var(--background)';
  const hatchId = `hatch-${shape}-${variant}`;

  return (
    <div className={`relative select-none ${className}`}>
      <svg viewBox="0 0 240 284" fill="none" className="w-full h-full" aria-hidden="true">
        <defs>
          <pattern
            id={hatchId}
            width="5"
            height="5"
            patternTransform="rotate(38)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="5"
              stroke={isDark ? 'var(--accent)' : 'var(--text)'}
              strokeWidth={isDark ? '0.65' : '0.55'}
              opacity={isDark ? '0.28' : '0.14'}
            />
          </pattern>
        </defs>

        {/* Fine vertical facial midline (hairline to chin) */}
        <line x1="120" y1={art.topY} x2="120" y2={art.chinY} stroke={accent} strokeWidth="0.85" strokeDasharray="3 3" opacity="0.68" />

        {/* Sculptural neck & shoulder suggestion */}
        <path
          d={`M${120 - art.neckW} ${art.chinY - 12} L${120 - art.neckW - 4} 260 L${120 + art.neckW + 4} 260 L${120 + art.neckW} ${art.chinY - 12} Z`}
          fill={isDark ? 'rgba(250,249,246,0.06)' : 'var(--surface-strong)'}
        />
        <path
          d={`M${120 - art.neckW} ${art.chinY - 8} L${120 - art.neckW - 3} 252 M${120 + art.neckW} ${art.chinY - 8} L${120 + art.neckW + 3} 252`}
          stroke={ink}
          strokeWidth="1"
          opacity="0.45"
        />
        <path
          d={`M38 274 C60 250, 92 246, 120 246 C148 246, 180 250, 202 274`}
          stroke={ink}
          strokeWidth="1.1"
          opacity="0.35"
        />

        {/* Ears */}
        <path d={art.earL} stroke={ink} strokeWidth="1.2" opacity="0.65" />
        <path d={art.earR} stroke={ink} strokeWidth="1.2" opacity="0.65" />

        {/* Cranial hair cap (solid matte ink with hairline contour) */}
        <path d={art.hairPath} fill={isDark ? 'var(--accent)' : 'var(--text)'} opacity={isDark ? '0.26' : '0.9'} />

        {/* Face silhouette */}
        <path
          d={art.facePath}
          fill={faceFill}
          stroke={ink}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Engraved right-plane shadow hatching for real sculptural depth */}
        <path d={art.shadowPath} fill={`url(#${hatchId})`} />

        {/* Minimal classical anatomical plane hints (refined editorial, never cartoonish) */}
        <g stroke={ink} strokeLinecap="round" opacity="0.52">
          <path d={`M86 ${art.browY} Q100 ${art.browY - 5} 112 ${art.browY - 1}`} strokeWidth="1.2" />
          <path d={`M128 ${art.browY - 1} Q140 ${art.browY - 5} 154 ${art.browY}`} strokeWidth="1.2" />
          <path d={`M120 ${art.browY + 12} L117 ${art.lipY - 22} Q120 ${art.lipY - 18} 125 ${art.lipY - 22}`} strokeWidth="0.9" fill="none" />
          <path d={`M105 ${art.lipY} Q120 ${art.lipY + 6} 135 ${art.lipY}`} strokeWidth="1" fill="none" />
        </g>

        {/* Horizontal drafting caliper bars */}
        {showDimensions && (
          <g>
            {/* Vertical span bracket */}
            <line x1="24" y1={art.topY} x2="24" y2={art.chinY} stroke={accent} strokeWidth="0.95" />
            <line x1="19" y1={art.topY} x2="29" y2={art.topY} stroke={accent} strokeWidth="0.95" />
            <line x1="19" y1={art.chinY} x2="29" y2={art.chinY} stroke={accent} strokeWidth="0.95" />
            <text
              x="15"
              y={(art.topY + art.chinY) / 2}
              textAnchor="middle"
              fontSize="8.6"
              fontWeight="600"
              fill={isDark ? 'var(--accent)' : 'var(--accent-deep)'}
              transform={`rotate(-90 15 ${(art.topY + art.chinY) / 2})`}
              letterSpacing="0.09em"
            >
              HEIGHT {profile.proportions.lengthToWidth}
            </text>

            {/* FH */}
            <line x1={art.fhX[0]} y1={art.fhY} x2={art.fhX[1]} y2={art.fhY} stroke={accent} strokeWidth="1.2" strokeDasharray="3 2.5" />
            <circle cx={art.fhX[0]} cy={art.fhY} r="2.4" fill={ink} />
            <circle cx={art.fhX[1]} cy={art.fhY} r="2.4" fill={ink} />
            <text x="205" y={art.fhY + 3} fontSize="8.6" fontWeight="600" fill={isDark ? 'var(--accent)' : 'var(--accent-deep)'}>FH</text>

            {/* CB (primary widest plane) */}
            <line x1={art.cbX[0]} y1={art.cbY} x2={art.cbX[1]} y2={art.cbY} stroke={accent} strokeWidth="1.8" />
            <circle cx={art.cbX[0]} cy={art.cbY} r="3.2" fill={accent} stroke={faceFill} strokeWidth="1.2" />
            <circle cx={art.cbX[1]} cy={art.cbY} r="3.2" fill={accent} stroke={faceFill} strokeWidth="1.2" />
            <text x="205" y={art.cbY + 3} fontSize="8.8" fontWeight="700" fill={ink}>CB</text>

            {/* JW */}
            <line x1={art.jwX[0]} y1={art.jwY} x2={art.jwX[1]} y2={art.jwY} stroke={accent} strokeWidth="1.2" strokeDasharray="3 2.5" />
            <circle cx={art.jwX[0]} cy={art.jwY} r="2.4" fill={ink} />
            <circle cx={art.jwX[1]} cy={art.jwY} r="2.4" fill={ink} />
            <text x="205" y={art.jwY + 3} fontSize="8.6" fontWeight="600" fill={isDark ? 'var(--accent)' : 'var(--accent-deep)'}>JW</text>

            {/* Subtle jaw plate note */}
            <text
              x="120"
              y="274"
              textAnchor="middle"
              fontSize="8.8"
              letterSpacing="0.13em"
              fill={isDark ? 'rgba(250,249,246,0.72)' : 'var(--text-muted)'}
            >
              {art.jawLabel.toUpperCase()}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Reusable Proportion Metric Bars (Chapters 2 & 6)                          */
/* -------------------------------------------------------------------------- */

export function ShapeProportionBars({
  shape,
  variant = 'light',
}: {
  shape: FaceShapeId;
  variant?: 'light' | 'dark';
}) {
  const m = SHAPE_PROPORTION_GUIDE[shape];
  const isDark = variant === 'dark';
  const rows = [
    { label: 'Forehead', value: m.forehead },
    { label: 'Cheekbones', value: m.cheekbones },
    { label: 'Jawline', value: m.jawline },
    { label: 'Height', value: m.verticalRatio },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[88px_1fr] items-center gap-3">
          <span
            className={`text-[12px] font-medium ${
              isDark ? 'text-[var(--background)]/75' : 'text-[var(--text-secondary)]'
            }`}
          >
            {row.label}
          </span>
          <div
            className={`h-[4px] w-full overflow-hidden ${
              isDark ? 'bg-[var(--background)]/14' : 'bg-[var(--surface-strong)]'
            }`}
          >
            <motion.div
              initial={false}
              animate={{ scaleX: row.value / 100 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: 'left center' }}
              className="h-full bg-[var(--accent)]"
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Chapter 4 & /hairstyles — 8 Distinct Couture Salon Lookbook Croquis       */
/* -------------------------------------------------------------------------- */

export function HairstyleSilhouetteVisual({
  styleId,
  active = false,
  compact = false,
}: {
  styleId: string;
  active?: boolean;
  compact?: boolean;
}) {
  const hairInk = active ? 'var(--text)' : 'var(--text)';
  const strand = active ? 'var(--background)' : 'var(--surface-strong)';
  const accent = 'var(--accent)';
  const bg = active ? 'var(--surface-soft)' : 'var(--surface)';
  const hatchId = `hair-hatch-${styleId}-${compact ? 'c' : 'l'}`;

  const renderHairBack = () => {
    switch (styleId) {
      case 'french-chin-bob':
        return (
          <g>
            {/* Sculpted inward-curving chin bob mass */}
            <path d="M58 122 C54 64, 78 36, 110 36 C142 36, 166 64, 162 122 C164 146, 158 164, 144 166 L142 96 L78 96 L76 166 C62 164, 56 146, 58 122 Z" fill={hairInk} />
            <path d="M65 138 Q68 158 78 162 M155 138 Q152 158 142 162" stroke={strand} strokeWidth="1.2" opacity="0.55" fill="none" />
          </g>
        );
      case 'collarbone-layered-lob':
        return (
          <g>
            <path d="M55 120 C52 60, 78 32, 110 32 C142 32, 168 60, 165 120 L176 198 C162 204, 152 198, 144 184 L142 96 L78 96 L76 184 C68 198, 58 204, 44 198 Z" fill={hairInk} />
            <path d="M60 144 Q52 170 58 194 M160 144 Q168 170 162 194" stroke={strand} strokeWidth="1.2" opacity="0.48" fill="none" />
          </g>
        );
      case 'curtain-bangs-waves':
        return (
          <g>
            <path d="M52 118 C46 58, 76 30, 110 30 C144 30, 174 58, 168 118 C178 146, 164 174, 176 202 C180 212, 174 218, 164 218 L142 218 C150 186, 140 160, 146 126 L142 94 L78 94 L74 126 C80 160, 70 186, 78 218 L56 218 C46 218, 40 212, 44 202 C56 174, 42 146, 52 118 Z" fill={hairInk} />
            <path d="M58 138 Q68 164 56 196 M162 138 Q152 164 164 196" stroke={strand} strokeWidth="1.25" opacity="0.48" fill="none" />
          </g>
        );
      case 'long-internal-layers':
        return (
          <g>
            <path d="M56 116 C52 54, 78 30, 110 30 C142 30, 168 54, 164 116 L170 218 L140 218 L142 94 L78 94 L80 218 L50 218 Z" fill={hairInk} />
            <path d="M64 148 L60 210 M156 148 L160 210 M70 174 L68 212 M150 174 L152 212" stroke={strand} strokeWidth="1" opacity="0.45" />
          </g>
        );
      case 'textured-side-crop':
        return (
          <g>
            {/* Clean tailored tapered short cut */}
            <path d="M72 116 C68 62, 86 38, 114 38 C142 38, 158 60, 150 116 L144 92 L76 92 Z" fill={hairInk} />
            <path d="M68 118 L74 134 L77 126 M152 118 L146 134 L143 126" fill={hairInk} opacity="0.82" />
          </g>
        );
      case 'shoulder-blunt-wave':
        return (
          <g>
            <path d="M48 124 C44 64, 74 34, 110 34 C146 34, 176 64, 172 124 C182 146, 170 170, 178 190 L142 190 C144 162, 146 126, 142 96 L78 96 C74 126, 76 162, 78 190 L42 190 C50 170, 38 146, 48 124 Z" fill={hairInk} />
            <path d="M54 134 C44 152, 62 164, 52 184 M166 134 C176 152, 158 164, 168 184" stroke={strand} strokeWidth="1.25" opacity="0.5" fill="none" />
          </g>
        );
      case 'swept-pixie-taper':
        return (
          <g>
            <path d="M70 120 C68 58, 86 34, 114 34 C144 34, 160 58, 152 112 L144 90 L76 90 Z" fill={hairInk} />
            <path d="M76 116 L76 136 M144 114 L144 128" stroke={hairInk} strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );
      case 'french-textured-crop':
        return (
          <g>
            <path d="M72 114 C70 58, 88 38, 110 38 C132 38, 150 58, 148 114 L143 88 L77 88 Z" fill={hairInk} />
            <path d="M70 112 L75 128 M150 112 L145 128" stroke={hairInk} strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'classic-taper-cut':
        return (
          <g>
            <path d="M72 116 C69 56, 86 36, 110 36 C134 36, 151 56, 148 116 L142 92 L78 92 Z" fill={hairInk} />
            <path d="M72 104 Q76 124 75 138 M148 104 Q144 124 145 138" stroke={hairInk} strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'defined-coily-taper':
        return (
          <g>
            <path d="M68 108 C62 84, 70 60, 82 48 C90 36, 102 30, 110 30 C118 30, 130 36, 138 48 C150 60, 158 84, 152 108 L143 92 L77 92 Z" fill={hairInk} />
            <circle cx="80" cy="54" r="9" fill={hairInk} />
            <circle cx="96" cy="40" r="10" fill={hairInk} />
            <circle cx="110" cy="36" r="10" fill={hairInk} />
            <circle cx="124" cy="40" r="10" fill={hairInk} />
            <circle cx="140" cy="54" r="9" fill={hairInk} />
            <circle cx="72" cy="70" r="8" fill={hairInk} />
            <circle cx="148" cy="70" r="8" fill={hairInk} />
          </g>
        );
      case 'modern-quiff-part':
        return (
          <g>
            <path d="M72 118 C68 62, 82 28, 112 24 C140 28, 154 62, 148 118 L142 90 L78 90 Z" fill={hairInk} />
          </g>
        );
      case 'layered-wolf-shag':
        return (
          <g>
            <path d="M56 118 C50 64, 78 32, 110 32 C142 32, 170 64, 164 118 L178 156 L166 164 L176 196 C160 198, 148 190, 142 178 L142 96 L78 96 L78 178 C72 190, 60 198, 44 196 L54 164 L42 156 Z" fill={hairInk} />
            <path d="M62 128 L48 158 M158 128 L172 158 M68 164 L54 192 M152 164 L166 192" stroke={strand} strokeWidth="1.2" opacity="0.5" />
          </g>
        );
      case 'swept-flow-medium':
        return (
          <g>
            <path d="M60 120 C56 64, 78 34, 110 34 C142 34, 164 64, 160 120 C168 144, 162 168, 154 182 L142 172 L142 96 L78 96 L78 172 L66 182 C58 168, 52 144, 60 120 Z" fill={hairInk} />
            <path d="M64 128 Q56 154 68 176 M156 128 Q164 154 152 176" stroke={strand} strokeWidth="1.1" opacity="0.45" fill="none" />
          </g>
        );
      case 'soft-butterfly-layers':
        return (
          <g>
            <path d="M48 124 C42 64, 76 30, 110 30 C144 30, 178 64, 172 124 C186 146, 178 168, 170 182 C180 194, 182 214, 170 220 L140 220 C146 188, 144 158, 142 96 L78 96 C76 158, 74 188, 80 220 L50 220 C38 214, 40 194, 50 182 C42 168, 34 146, 48 124 Z" fill={hairInk} />
            <path d="M56 130 C44 148, 60 166, 54 180 M164 130 C176 148, 160 166, 166 180 M62 184 Q56 202 64 216 M158 184 Q164 202 156 216" stroke={strand} strokeWidth="1.25" opacity="0.52" fill="none" />
          </g>
        );
      default: // low-tucked-chignon
        return (
          <g>
            {/* Sculpted low chignon bun resting naturally at the nape behind neck */}
            <ellipse cx="144" cy="172" rx="22" ry="17" fill={hairInk} />
            <ellipse cx="146" cy="172" rx="14" ry="10" stroke={strand} strokeWidth="1" opacity="0.45" fill="none" />
            <path d="M70 112 C68 58, 86 36, 110 36 C134 36, 152 58, 150 112 L142 96 L78 96 Z" fill={hairInk} />
          </g>
        );
    }
  };

  const renderHairFront = () => {
    switch (styleId) {
      case 'french-chin-bob':
        return (
          <g>
            {/* Airy brow-grazing French fringe */}
            <path d="M74 96 C78 66, 94 56, 110 56 C126 56, 142 66, 146 96 C134 86, 126 94, 118 86 C112 95, 104 86, 96 94 C88 86, 80 94, 74 96 Z" fill={hairInk} />
            {/* Bronze horizontal chin-balance guide */}
            <line x1="56" y1="164" x2="164" y2="164" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        );
      case 'collarbone-layered-lob':
        return (
          <g>
            {/* Soft off-center sweeping hair opening cheekbone */}
            <path d="M74 102 C78 66, 96 54, 116 54 C132 54, 146 66, 148 104 C140 82, 128 70, 114 68 C94 74, 82 86, 74 102 Z" fill={hairInk} />
            <path d="M76 130 C72 150, 74 170, 82 186 M144 130 C148 150, 146 170, 138 186" stroke={hairInk} strokeWidth="3.2" strokeLinecap="round" fill="none" />
            <line x1="48" y1="196" x2="172" y2="196" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        );
      case 'curtain-bangs-waves':
        return (
          <g>
            {/* Distinct parted curtain fringe sweeping away across both cheekbones */}
            <path d="M110 54 C92 54, 72 72, 68 118 L79 118 C82 90, 96 72, 110 64 C124 72, 138 90, 141 118 L152 118 C148 72, 128 54, 110 54 Z" fill={hairInk} />
            <path d="M110 56 L110 66" stroke={strand} strokeWidth="1.4" />
            <path d="M72 126 Q86 134 74 150 M148 126 Q134 134 146 150" stroke={accent} strokeWidth="1.15" fill="none" />
          </g>
        );
      case 'long-internal-layers':
        return (
          <g>
            <path d="M74 100 C78 66, 94 52, 110 52 C126 52, 142 66, 146 100 C134 76, 122 68, 110 66 C98 68, 86 76, 74 100 Z" fill={hairInk} />
            {/* Elongated vertical balance lines */}
            <line x1="50" y1="158" x2="50" y2="212" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" />
            <line x1="170" y1="158" x2="170" y2="212" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        );
      case 'textured-side-crop':
        return (
          <g>
            {/* Distinct sculptural asymmetric side-swept top lift */}
            <path d="M74 96 C72 64, 92 40, 122 42 C146 44, 158 58, 148 86 C138 66, 122 62, 102 68 C88 72, 78 82, 74 96 Z" fill={hairInk} />
            <path d="M84 56 Q116 40 144 56 M88 64 Q118 50 142 64" stroke={strand} strokeWidth="1.15" opacity="0.6" fill="none" />
            <line x1="100" y1="32" x2="152" y2="48" stroke={accent} strokeWidth="1.25" />
          </g>
        );
      case 'shoulder-blunt-wave':
        return (
          <g>
            <path d="M74 98 C78 66, 94 54, 110 54 C126 54, 142 66, 146 98 C134 76, 122 70, 110 68 C98 70, 86 76, 74 98 Z" fill={hairInk} />
            <line x1="42" y1="190" x2="178" y2="190" stroke={accent} strokeWidth="1.35" />
          </g>
        );
      case 'swept-pixie-taper':
        return (
          <g>
            {/* Dramatic diagonal brow sweep + exposed ear line */}
            <path d="M72 104 C74 58, 96 42, 126 42 C152 42, 158 64, 148 88 C132 76, 102 82, 72 104 Z" fill={hairInk} />
            <path d="M78 84 Q110 58 144 62" stroke={strand} strokeWidth="1.2" opacity="0.65" fill="none" />
            <line x1="70" y1="104" x2="148" y2="66" stroke={accent} strokeWidth="1.25" strokeDasharray="3 3" />
          </g>
        );
      case 'french-textured-crop':
        return (
          <g>
            <path d="M76 89 C78 62, 92 50, 110 50 C128 50, 142 62, 144 89 L136 84 L128 90 L118 83 L110 89 L102 83 L92 90 L84 84 Z" fill={hairInk} />
            <path d="M88 64 L94 76 M106 58 L108 74 M124 62 L120 75" stroke={strand} strokeWidth="1.1" opacity="0.52" strokeLinecap="round" />
            <line x1="74" y1="90" x2="146" y2="90" stroke={accent} strokeWidth="1.25" strokeDasharray="3 3" />
          </g>
        );
      case 'classic-taper-cut':
        return (
          <g>
            <path d="M74 96 C76 62, 92 48, 110 48 C128 48, 144 62, 146 96 C134 74, 120 68, 106 68 C92 68, 82 76, 74 96 Z" fill={hairInk} />
            <path d="M84 62 Q110 50 134 62" stroke={strand} strokeWidth="1.1" opacity="0.5" fill="none" />
            <line x1="76" y1="54" x2="144" y2="54" stroke={accent} strokeWidth="1.1" strokeDasharray="3 3" />
          </g>
        );
      case 'defined-coily-taper':
        return (
          <g>
            <circle cx="88" cy="64" r="7" fill={hairInk} />
            <circle cx="102" cy="58" r="8" fill={hairInk} />
            <circle cx="118" cy="58" r="8" fill={hairInk} />
            <circle cx="132" cy="64" r="7" fill={hairInk} />
            <path d="M78 72 C92 64, 128 64, 142 72" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" fill="none" />
          </g>
        );
      case 'modern-quiff-part':
        return (
          <g>
            <path d="M76 92 C74 52, 86 24, 116 24 C138 26, 148 52, 144 86 C134 66, 118 58, 100 62 C88 66, 80 78, 76 92 Z" fill={hairInk} />
            <path d="M88 54 C96 36, 114 32, 134 42 M94 60 C104 44, 118 40, 134 50" stroke={strand} strokeWidth="1.2" opacity="0.58" fill="none" />
            <line x1="110" y1="20" x2="110" y2="52" stroke={accent} strokeWidth="1.3" />
          </g>
        );
      case 'layered-wolf-shag':
        return (
          <g>
            <path d="M110 52 C88 54, 72 76, 68 112 L78 106 L82 90 C92 78, 102 68, 110 64 C118 68, 128 78, 138 90 L142 106 L152 112 C148 76, 132 54, 110 52 Z" fill={hairInk} />
            <path d="M68 120 Q58 136 72 152 M152 120 Q162 136 148 152" stroke={accent} strokeWidth="1.2" fill="none" />
          </g>
        );
      case 'swept-flow-medium':
        return (
          <g>
            <path d="M110 52 C88 54, 72 72, 70 112 L79 112 C82 88, 94 70, 110 64 C126 70, 138 88, 141 112 L150 112 C148 72, 132 54, 110 52 Z" fill={hairInk} />
            <path d="M110 52 L110 65" stroke={strand} strokeWidth="1.2" />
            <path d="M74 114 Q64 134 74 150 M146 114 Q156 134 146 150" stroke={accent} strokeWidth="1.15" strokeDasharray="3 3" fill="none" />
          </g>
        );
      case 'soft-butterfly-layers':
        return (
          <g>
            <path d="M110 50 C88 52, 68 74, 64 126 C72 116, 78 104, 82 90 C92 74, 102 66, 110 62 C118 66, 128 74, 138 90 C142 104, 148 116, 156 126 C152 74, 132 52, 110 50 Z" fill={hairInk} />
            <path d="M62 126 C76 138, 66 156, 56 168 M158 126 C144 138, 154 156, 164 168" stroke={accent} strokeWidth="1.35" fill="none" />
          </g>
        );
      default: // low-tucked-chignon
        return (
          <g>
            {/* Smooth slicked middle-parted crown + slender cheek tendrils */}
            <path d="M74 102 C78 64, 94 54, 110 54 C126 54, 142 64, 146 102 C136 74, 122 66, 110 64 C98 66, 84 74, 74 102 Z" fill={hairInk} />
            <path d="M78 106 Q70 134 80 158 M142 106 Q150 134 140 158" stroke={hairInk} strokeWidth="1.9" strokeLinecap="round" fill="none" />
            <ellipse cx="144" cy="172" rx="25" ry="20" stroke={accent} strokeWidth="1.15" strokeDasharray="3 3" fill="none" />
          </g>
        );
    }
  };

  return (
    <div
      className={`relative w-full ${
        compact ? 'aspect-[4/3.25]' : 'aspect-[4/4]'
      } rounded-[18px] overflow-hidden flex items-center justify-center transition-colors duration-300`}
      style={{ backgroundColor: bg }}
    >
      <svg
        viewBox="0 0 220 228"
        fill="none"
        className={`${compact ? 'w-[86%] h-[92%]' : 'w-[88%] h-[88%]'} transition-transform duration-500 ease-out group-hover:scale-[1.03]`}
        aria-hidden="true"
      >
        <defs>
          <pattern id={hatchId} width="4.5" height="4.5" patternTransform="rotate(38)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="4.5" stroke="var(--text)" strokeWidth="0.5" opacity="0.12" />
          </pattern>
        </defs>

        {/* Neck & collarbone editorial framing */}
        <path d="M96 156 L94 196 C78 202, 62 208, 54 222 L166 222 C158 208, 142 202, 126 196 L124 156 Z" fill="var(--background)" stroke="var(--text)" strokeWidth="0.95" opacity="0.9" />
        <path d="M124 156 L126 196 C140 202, 152 208, 160 222 L110 222 L110 168 Z" fill={`url(#${hatchId})`} />

        {/* Hair back mass */}
        {renderHairBack()}

        {/* Sculpted ears */}
        <path d="M74 114 C69 114, 69 130, 75 133" stroke="var(--text)" strokeWidth="0.95" opacity="0.55" />
        <path d="M146 114 C151 114, 151 130, 145 133" stroke="var(--text)" strokeWidth="0.95" opacity="0.55" />

        {/* Clean editorial fashion-sketch face profile */}
        <path
          d="M110 62 C136 62, 146 86, 145 114 C144 142, 129 164, 110 166 C91 164, 76 142, 75 114 C74 86, 84 62, 110 62 Z"
          fill="var(--background)"
          stroke="var(--text)"
          strokeWidth="1.2"
        />
        {/* Subtle side shadow plane */}
        <path
          d="M110 62 C136 62, 146 86, 145 114 C144 142, 129 164, 110 166 L110 148 C126 146, 134 128, 134 110 C134 90, 126 74, 110 68 Z"
          fill={`url(#${hatchId})`}
        />

        {/* Restrained lookbook brow/nose/lip ink strokes */}
        <g stroke="var(--text)" strokeLinecap="round" opacity="0.58">
          <path d="M88 101 Q96 97 104 100 M116 100 Q124 97 132 101" strokeWidth="1.05" />
          <path d="M110 112 L108 128 Q110 131 113 128" strokeWidth="0.85" fill="none" />
          <path d="M99 140 Q110 144 121 140" strokeWidth="1" fill="none" />
        </g>

        {/* Front hair layering + bronze styling guideline */}
        {renderHairFront()}
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Chapter 5 & /glasses — Realistic Eyewear Spec Sheet + Side Temple Drop    */
/* -------------------------------------------------------------------------- */

function DetailedFrameElevation({ shape }: { shape: FrameShapeId }) {
  const frameDark = 'var(--text)';
  const metal = 'var(--accent)';
  const lensTint = 'rgba(232, 226, 216, 0.35)';

  return (
    <svg viewBox="0 0 260 92" fill="none" className="w-full h-auto" aria-hidden="true">
      {shape === 'rectangular' && (
        <g>
          <rect x="20" y="18" width="90" height="50" rx="7" fill={lensTint} stroke={frameDark} strokeWidth="6.5" />
          <rect x="150" y="18" width="90" height="50" rx="7" fill={lensTint} stroke={frameDark} strokeWidth="6.5" />
          {/* Bridge & hinge rivets */}
          <path d="M110 34 C122 28, 138 28, 150 34" stroke={frameDark} strokeWidth="6" strokeLinecap="round" />
          <line x1="12" y1="28" x2="21" y2="28" stroke={metal} strokeWidth="4" />
          <line x1="239" y1="28" x2="248" y2="28" stroke={metal} strokeWidth="4" />
          <circle cx="27" cy="28" r="1.8" fill={metal} />
          <circle cx="233" cy="28" r="1.8" fill={metal} />
          <line x1="34" y1="28" x2="54" y2="48" stroke="var(--background)" strokeWidth="1.6" opacity="0.6" />
          <line x1="164" y1="28" x2="184" y2="48" stroke="var(--background)" strokeWidth="1.6" opacity="0.6" />
        </g>
      )}
      {shape === 'round' && (
        <g>
          <circle cx="66" cy="46" r="32" fill={lensTint} stroke={frameDark} strokeWidth="2.8" />
          <circle cx="66" cy="46" r="29" stroke={metal} strokeWidth="0.9" opacity="0.65" />
          <circle cx="194" cy="46" r="32" fill={lensTint} stroke={frameDark} strokeWidth="2.8" />
          <circle cx="194" cy="46" r="29" stroke={metal} strokeWidth="0.9" opacity="0.65" />
          <path d="M98 38 C114 29, 146 29, 162 38" stroke={metal} strokeWidth="2.8" strokeLinecap="round" />
          {/* Nose pads */}
          <ellipse cx="106" cy="52" rx="3" ry="6" stroke={metal} strokeWidth="1.4" transform="rotate(-18 106 52)" />
          <ellipse cx="154" cy="52" rx="3" ry="6" stroke={metal} strokeWidth="1.4" transform="rotate(18 154 52)" />
          <line x1="18" y1="40" x2="34" y2="40" stroke={frameDark} strokeWidth="2.6" />
          <line x1="226" y1="40" x2="242" y2="40" stroke={frameDark} strokeWidth="2.6" />
        </g>
      )}
      {shape === 'cat-eye' && (
        <g>
          <path d="M12 20 C36 20, 74 21, 96 27 C112 31, 114 48, 106 60 C96 74, 70 74, 48 68 C26 62, 18 42, 12 20 Z" fill={lensTint} stroke={frameDark} strokeWidth="6" strokeLinejoin="round" />
          <path d="M248 20 C224 20, 186 21, 164 27 C148 31, 146 48, 154 60 C164 74, 190 74, 212 68 C234 62, 242 42, 248 20 Z" fill={lensTint} stroke={frameDark} strokeWidth="6" strokeLinejoin="round" />
          <path d="M108 36 C122 30, 138 30, 152 36" stroke={frameDark} strokeWidth="5.2" />
          <circle cx="26" cy="27" r="2" fill={metal} />
          <circle cx="234" cy="27" r="2" fill={metal} />
          <line x1="40" y1="30" x2="62" y2="54" stroke="var(--background)" strokeWidth="1.6" opacity="0.55" />
          <line x1="178" y1="30" x2="200" y2="54" stroke="var(--background)" strokeWidth="1.6" opacity="0.55" />
        </g>
      )}
      {shape === 'browline' && (
        <g>
          {/* Thin lower metal rim */}
          <path d="M24 34 C24 62, 42 74, 68 74 C94 74, 110 62, 110 34" fill={lensTint} stroke={metal} strokeWidth="2.4" />
          <path d="M236 34 C236 62, 218 74, 192 74 C166 74, 150 62, 150 34" fill={lensTint} stroke={metal} strokeWidth="2.4" />
          {/* Heavy sculptural acetate brow bar */}
          <path d="M15 29 C22 14, 92 14, 112 29 L111 38 C92 27, 30 27, 17 37 Z" fill={frameDark} />
          <path d="M245 29 C238 14, 168 14, 148 29 L149 38 C168 27, 230 27, 243 37 Z" fill={frameDark} />
          <path d="M112 31 C124 26, 136 26, 148 31" stroke={metal} strokeWidth="3.2" />
          <circle cx="28" cy="25" r="1.8" fill={metal} />
          <circle cx="232" cy="25" r="1.8" fill={metal} />
        </g>
      )}
      {shape === 'aviator' && (
        <g>
          <path d="M20 26 C40 16, 86 16, 108 26 C112 52, 98 76, 66 76 C34 76, 14 54, 20 26 Z" fill={lensTint} stroke={metal} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M240 26 C220 16, 174 16, 152 26 C148 52, 162 76, 194 76 C226 76, 246 54, 240 26 Z" fill={lensTint} stroke={metal} strokeWidth="2.8" strokeLinejoin="round" />
          {/* Double-bar top bridge */}
          <line x1="100" y1="21" x2="160" y2="21" stroke={frameDark} strokeWidth="2.4" />
          <path d="M108 32 C122 27, 138 27, 152 32" stroke={metal} strokeWidth="2.4" />
          <line x1="36" y1="32" x2="58" y2="58" stroke="var(--background)" strokeWidth="1.6" opacity="0.65" />
          <line x1="176" y1="32" x2="198" y2="58" stroke="var(--background)" strokeWidth="1.6" opacity="0.65" />
        </g>
      )}
      {shape === 'geometric' && (
        <g>
          <polygon points="36,16 90,16 112,40 94,72 38,72 16,42" fill={lensTint} stroke={frameDark} strokeWidth="3.2" strokeLinejoin="round" />
          <polygon points="224,16 170,16 148,40 166,72 222,72 244,42" fill={lensTint} stroke={frameDark} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M112 36 C124 31, 136 31, 148 36" stroke={metal} strokeWidth="2.8" />
          <circle cx="26" cy="40" r="1.8" fill={metal} />
          <circle cx="234" cy="40" r="1.8" fill={metal} />
          <line x1="42" y1="24" x2="62" y2="54" stroke="var(--background)" strokeWidth="1.6" opacity="0.6" />
          <line x1="174" y1="24" x2="194" y2="54" stroke="var(--background)" strokeWidth="1.6" opacity="0.6" />
        </g>
      )}
      {shape === 'square' && (
        <g>
          <rect x="22" y="14" width="86" height="64" rx="10" fill={lensTint} stroke={frameDark} strokeWidth="6.8" />
          <rect x="152" y="14" width="86" height="64" rx="10" fill={lensTint} stroke={frameDark} strokeWidth="6.8" />
          <path d="M108 32 C122 25, 138 25, 152 32" stroke={frameDark} strokeWidth="6" strokeLinecap="round" />
          <circle cx="30" cy="24" r="1.9" fill={metal} />
          <circle cx="230" cy="24" r="1.9" fill={metal} />
          <line x1="36" y1="26" x2="58" y2="56" stroke="var(--background)" strokeWidth="1.6" opacity="0.58" />
          <line x1="166" y1="26" x2="188" y2="56" stroke="var(--background)" strokeWidth="1.6" opacity="0.58" />
        </g>
      )}
      {shape === 'oval' && (
        <g>
          <ellipse cx="66" cy="46" rx="44" ry="27" fill={lensTint} stroke={frameDark} strokeWidth="3.2" />
          <ellipse cx="194" cy="46" rx="44" ry="27" fill={lensTint} stroke={frameDark} strokeWidth="3.2" />
          <path d="M110 40 C122 32, 138 32, 150 40" stroke={metal} strokeWidth="3" strokeLinecap="round" />
          <line x1="14" y1="40" x2="22" y2="40" stroke={frameDark} strokeWidth="3" />
          <line x1="238" y1="40" x2="246" y2="40" stroke={frameDark} strokeWidth="3" />
          <line x1="40" y1="30" x2="58" y2="54" stroke="var(--background)" strokeWidth="1.5" opacity="0.58" />
          <line x1="168" y1="30" x2="186" y2="54" stroke="var(--background)" strokeWidth="1.5" opacity="0.58" />
        </g>
      )}
      {shape === 'butterfly' && (
        <g>
          <path d="M10 18 C36 12, 84 16, 108 32 C112 56, 98 78, 66 78 C36 78, 18 58, 10 18 Z" fill={lensTint} stroke={frameDark} strokeWidth="5.6" strokeLinejoin="round" />
          <path d="M250 18 C224 12, 176 16, 152 32 C148 56, 162 78, 194 78 C224 78, 242 58, 250 18 Z" fill={lensTint} stroke={frameDark} strokeWidth="5.6" strokeLinejoin="round" />
          <path d="M108 36 C122 29, 138 29, 152 36" stroke={frameDark} strokeWidth="5" />
          <circle cx="26" cy="24" r="2" fill={metal} />
          <circle cx="234" cy="24" r="2" fill={metal} />
          <line x1="36" y1="28" x2="58" y2="60" stroke="var(--background)" strokeWidth="1.6" opacity="0.55" />
          <line x1="176" y1="28" x2="198" y2="60" stroke="var(--background)" strokeWidth="1.6" opacity="0.55" />
        </g>
      )}
      {shape === 'oversized' && (
        <g>
          <rect x="14" y="8" width="96" height="74" rx="18" fill={lensTint} stroke={frameDark} strokeWidth="7" />
          <rect x="150" y="8" width="96" height="74" rx="18" fill={lensTint} stroke={frameDark} strokeWidth="7" />
          <path d="M110 28 C122 20, 138 20, 150 28" stroke={frameDark} strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="26" cy="22" r="2.2" fill={metal} />
          <circle cx="234" cy="22" r="2.2" fill={metal} />
          <line x1="32" y1="22" x2="62" y2="64" stroke="var(--background)" strokeWidth="1.8" opacity="0.55" />
          <line x1="168" y1="22" x2="198" y2="64" stroke="var(--background)" strokeWidth="1.8" opacity="0.55" />
        </g>
      )}
      {shape === 'transparent' && (
        <g>
          <path d="M22 26 C28 12, 98 12, 108 26 C113 50, 98 76, 66 76 C34 76, 18 52, 22 26 Z" fill="rgba(216,199,174,0.22)" stroke="var(--accent)" strokeWidth="6" strokeOpacity="0.6" strokeLinejoin="round" />
          <path d="M238 26 C232 12, 162 12, 152 26 C147 50, 162 76, 194 76 C226 76, 242 52, 238 26 Z" fill="rgba(216,199,174,0.22)" stroke="var(--accent)" strokeWidth="6" strokeOpacity="0.6" strokeLinejoin="round" />
          <path d="M108 32 C122 24, 138 24, 152 32" stroke="var(--accent)" strokeWidth="5.2" strokeOpacity="0.65" />
          <line x1="14" y1="28" x2="22" y2="28" stroke="var(--text)" strokeWidth="2.5" opacity="0.5" />
          <line x1="238" y1="28" x2="246" y2="28" stroke="var(--text)" strokeWidth="2.5" opacity="0.5" />
          <line x1="36" y1="28" x2="58" y2="58" stroke="var(--background)" strokeWidth="1.8" opacity="0.72" />
          <line x1="166" y1="28" x2="188" y2="58" stroke="var(--background)" strokeWidth="1.8" opacity="0.72" />
        </g>
      )}
      {shape === 'minimalist' && (
        <g>
          <rect x="24" y="20" width="84" height="52" rx="14" fill="rgba(232,226,216,0.16)" stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
          <rect x="152" y="20" width="84" height="52" rx="14" fill="rgba(232,226,216,0.16)" stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
          <path d="M108 38 C122 30, 138 30, 152 38" stroke={metal} strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="105" cy="48" rx="2.6" ry="5.5" stroke={metal} strokeWidth="1.2" transform="rotate(-14 105 48)" />
          <ellipse cx="155" cy="48" rx="2.6" ry="5.5" stroke={metal} strokeWidth="1.2" transform="rotate(14 155 48)" />
          <circle cx="108" cy="38" r="2.2" fill={frameDark} />
          <circle cx="152" cy="38" r="2.2" fill={frameDark} />
          <line x1="10" y1="34" x2="24" y2="34" stroke={metal} strokeWidth="2.2" />
          <line x1="236" y1="34" x2="250" y2="34" stroke={metal} strokeWidth="2.2" />
          <circle cx="24" cy="34" r="2.2" fill={frameDark} />
          <circle cx="236" cy="34" r="2.2" fill={frameDark} />
          <line x1="40" y1="30" x2="58" y2="56" stroke="var(--background)" strokeWidth="1.4" opacity="0.7" />
          <line x1="168" y1="30" x2="186" y2="56" stroke="var(--background)" strokeWidth="1.4" opacity="0.7" />
        </g>
      )}
    </svg>
  );
}

export function EyewearStageVisual({
  shape,
  label,
  tilt = { x: 0, y: 0 },
}: {
  shape: FrameShapeId;
  label: string;
  tilt?: { x: number; y: number };
}) {
  return (
    <div className="relative rounded-[20px] bg-[var(--surface)] overflow-hidden p-7 sm:p-9 space-y-6">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[var(--accent-deep)]">
        <span>Front Elevation</span>
        <span>{shape.replace('-', ' ')}</span>
      </div>

      {/* Main detailed optical elevation */}
      <motion.div
        key={shape}
        initial={{ opacity: 0.4, y: 8, scale: 0.97 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
          x: tilt.x * 6,
          rotateY: tilt.x * 5,
        }}
        transition={{ type: 'spring', stiffness: 180, damping: 20 }}
        className="py-5 flex items-center justify-center relative"
      >
        {/* Subtle horizontal alignment guide behind lenses */}
        <div
          className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-px bg-[var(--accent)]/45"
          aria-hidden="true"
        />
        <div className="relative z-10 w-full max-w-[310px] drop-shadow-[0_14px_20px_rgba(36,37,34,0.1)]">
          <DetailedFrameElevation shape={shape} />
        </div>
      </motion.div>

      {/* Side-profile temple architectural drawing */}
      <div className="pt-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
          <span>Temple profile &amp; hinge line</span>
          <span className="font-medium text-[var(--text)]">{label}</span>
        </div>
        <svg viewBox="0 0 280 54" fill="none" className="w-full h-12" aria-hidden="true">
          <line x1="10" y1="46" x2="270" y2="46" stroke="var(--border)" strokeWidth="1.2" />
          <path
            d={
              shape === 'browline' || shape === 'rectangular'
                ? 'M18 10 L32 10 L32 37 L18 37 Z M32 16 L220 15 Q242 15 256 36'
                : 'M20 12 L28 12 L28 37 L20 37 Z M28 18 L222 15 Q244 15 258 37'
            }
            stroke="var(--text)"
            strokeWidth={shape === 'rectangular' || shape === 'cat-eye' ? '3.1' : '2.2'}
            strokeLinecap="round"
            fill="none"
          />
          <rect x="29" y="13" width="14" height="6.5" rx="1" fill="var(--accent)" />
          <circle cx="256" cy="36" r="2.8" fill="var(--accent)" />
        </svg>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Chapter 5 & /glasses — Authentic Barber-Chart Grooming Engraving Plates   */
/* -------------------------------------------------------------------------- */

function getBeardGeometry(beardId: string) {
  switch (beardId) {
    case 'short-boxed-stubble':
      return {
        beardPath:
          'M100 132 Q122 148 160 146 Q198 148 220 132 L218 172 C214 206, 188 228, 160 230 C132 228, 106 206, 102 172 Z',
        mustachePath: 'M130 162 Q160 156 190 162 Q188 170 160 168 Q132 170 130 162 Z',
        trimGuide: 'M102 184 Q160 234 218 184',
        density: 0.34,
        spacing: 4.5,
      };
    case 'angular-tailored-beard':
      return {
        beardPath:
          'M102 138 L124 150 L160 148 L196 150 L218 138 L214 176 L180 228 L160 242 L140 228 L106 176 Z',
        mustachePath: 'M128 160 Q160 152 192 160 Q190 172 160 169 Q130 172 128 160 Z',
        trimGuide: 'M104 176 L160 244 L216 176',
        density: 0.72,
        spacing: 2.8,
      };
    case 'rounded-chin-taper':
      return {
        beardPath:
          'M100 142 Q126 156 160 152 Q194 156 220 142 C218 192, 192 224, 160 226 C128 224, 102 192, 100 142 Z',
        mustachePath: 'M130 162 Q160 156 190 162 Q186 171 160 168 Q134 171 130 162 Z',
        trimGuide: 'M102 190 Q160 230 218 190',
        density: 0.56,
        spacing: 3.4,
      };
    case 'fuller-lower-jaw':
      return {
        beardPath:
          'M94 134 Q122 150 160 146 Q198 150 226 134 C232 186, 212 232, 160 238 C108 232, 88 186, 94 134 Z',
        mustachePath: 'M126 160 Q160 151 194 160 Q192 174 160 170 Q128 174 126 160 Z',
        trimGuide: 'M94 184 Q160 244 226 184',
        density: 0.85,
        spacing: 2.5,
      };
    default: // side-balanced-trim
      return {
        beardPath:
          'M96 136 Q122 152 160 150 Q198 152 224 136 L224 188 C218 216, 190 224, 160 224 C130 224, 102 216, 96 188 Z',
        mustachePath: 'M128 161 Q160 154 192 161 Q190 172 160 169 Q130 172 128 161 Z',
        trimGuide: 'M96 206 L124 224 L196 224 L224 206',
        density: 0.68,
        spacing: 3,
      };
  }
}

export function BeardMiniVisual({
  beardId,
  active = false,
}: {
  beardId: string;
  active?: boolean;
}) {
  const g = getBeardGeometry(beardId);
  const ink = active ? 'var(--background)' : 'var(--text)';
  const accent = 'var(--accent)';
  const pid = `bmini-${beardId}-${active ? 'a' : 'i'}`;

  return (
    <svg viewBox="80 100 160 152" fill="none" className="w-14 h-14 shrink-0" aria-hidden="true">
      <defs>
        <pattern id={pid} width={g.spacing} height={g.spacing} patternTransform="rotate(-28)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2={g.spacing} stroke={ink} strokeWidth="0.9" opacity={g.density} />
        </pattern>
      </defs>
      <path d="M100 110 C100 180, 126 224, 160 228 C194 224, 220 180, 220 110" stroke={ink} strokeWidth="1.2" opacity="0.45" />
      <path d={g.beardPath} fill={`url(#${pid})`} />
      <path d={g.mustachePath} fill={ink} opacity={Math.min(0.9, g.density + 0.15)} />
      <path d={g.trimGuide} stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" />
    </svg>
  );
}

export function BeardStageVisual({
  beardId,
  label,
}: {
  beardId: string;
  label: string;
}) {
  const g = getBeardGeometry(beardId);
  const pid = `beard-stage-hatch-${beardId}`;

  return (
    <div className="relative rounded-[20px] bg-[var(--surface)] overflow-hidden p-7 sm:p-9 space-y-4">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[var(--accent-deep)]">
        <span>Grooming Contour Plate</span>
        <span>{label}</span>
      </div>

      <motion.svg
        key={beardId}
        initial={{ opacity: 0.45, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        viewBox="64 46 192 214"
        fill="none"
        className="w-full max-w-[270px] mx-auto"
        aria-hidden="true"
      >
        <defs>
          <pattern id={pid} width={g.spacing} height={g.spacing} patternTransform="rotate(-32)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2={g.spacing} stroke="var(--text)" strokeWidth="1.05" opacity={g.density} />
          </pattern>
        </defs>

        {/* Neck & collar contour */}
        <path d="M132 216 L128 256 L192 256 L188 216 Z" fill="var(--surface-strong)" />

        {/* Lower-face classical head profile */}
        <path
          d="M160 56 C198 56, 222 86, 220 132 C218 186, 192 224, 160 228 C128 224, 102 186, 100 132 C98 86, 122 56, 160 56 Z"
          fill="var(--background)"
          stroke="var(--text)"
          strokeWidth="1.3"
        />

        {/* Subtle upper brow / nose structure */}
        <g stroke="var(--text)" strokeLinecap="round" opacity="0.52">
          <path d="M120 96 Q134 89 148 94 M172 94 Q186 89 200 96" strokeWidth="1.2" />
          <path d="M160 112 L156 146 Q160 150 164 146" strokeWidth="1.05" fill="none" />
        </g>

        {/* Fine-line engraved beard density */}
        <path d={g.beardPath} fill={`url(#${pid})`} />
        <path d={g.beardPath} stroke="var(--text)" strokeWidth="0.7" opacity="0.35" fill="none" />

        {/* Mustache texture */}
        <path d={g.mustachePath} fill="var(--text)" opacity={Math.min(0.85, g.density + 0.1)} />

        {/* Subtle lip parting */}
        <path d="M142 174 Q160 180 178 174" stroke="var(--background)" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M142 174 Q160 180 178 174" stroke="var(--text)" strokeWidth="1" strokeLinecap="round" opacity="0.7" />

        {/* Champagne bronze trim line */}
        <path d={g.trimGuide} stroke="var(--accent)" strokeWidth="1.65" strokeDasharray="4 3.5" fill="none" />
        <text x="160" y="252" textAnchor="middle" fontSize="8" letterSpacing="0.14em" fill="var(--accent-deep)">
          TRIM LINE
        </text>
      </motion.svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Chapter 7 — Privacy & Integrity Interactive Architectural Blueprint       */
/* -------------------------------------------------------------------------- */

const PRIVACY_FLOW_STATES = [
  {
    id: 'local',
    title: 'Browser-Only Memory',
    boundary: 'Device tab boundary · No network transfer',
    nodes: [
      { label: 'Photo / Camera', state: 'Decoded locally' },
      { label: 'Object URL RAM', state: 'Temporary buffer' },
      { label: 'Tab Close', state: 'Cleared instantly' },
    ],
  },
  {
    id: 'criteria',
    title: 'Transparent Rule Trace',
    boundary: 'Direct proportion-to-styling mapping',
    nodes: [
      { label: 'FH · CB · JW', state: 'Relative ratios' },
      { label: 'Shape Guide', state: 'Plain explanation' },
      { label: 'Cut & Frame', state: 'Wearable direction' },
    ],
  },
  {
    id: 'honest',
    title: 'Zero Vanity Scores',
    boundary: 'Real measurements only · No attractiveness ratings',
    nodes: [
      { label: 'No Beauty %', state: 'Intentionally absent' },
      { label: 'No Fake Scan', state: 'Real landmarks only' },
      { label: 'On-Device Scan', state: 'MediaPipe in browser' },
    ],
  },
] as const;

export function PrivacyDiagramVisual({ activeIndex }: { activeIndex: number }) {
  const current = PRIVACY_FLOW_STATES[activeIndex] ?? PRIVACY_FLOW_STATES[0];

  return (
    <div className="space-y-6">
      {/* Studio still-life photograph */}
      <div className="relative aspect-[16/10] rounded-[20px] overflow-hidden bg-[var(--surface)]">
        <img
          src={EDITORIAL_PLATES.privacyStill.src}
          alt={EDITORIAL_PLATES.privacyStill.alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(36,37,34,0) 55%, rgba(36,37,34,0.48) 100%)',
          }}
        />
        <div className="absolute bottom-5 left-6 right-6 flex items-baseline justify-between gap-4 text-[var(--background)]">
          <p className="font-serif text-[24px] leading-none">{current.title}</p>
          <span className="text-[11.5px] text-[var(--background)]/85 hidden sm:inline">
            {current.boundary}
          </span>
        </div>
      </div>

      {/* Synchronized live architectural flow schematic */}
      <div className="rounded-[20px] bg-[var(--surface)] p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[var(--accent-deep)]">
          <span>Principle 0{activeIndex + 1} Architecture</span>
          <span>Live diagram</span>
        </div>

        <motion.div
          key={current.id}
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-2.5 sm:gap-2 relative"
        >
          {current.nodes.map((node, i) => (
            <div key={node.label} className="contents">
              <div
                className={`rounded-xl p-4 space-y-1 transition-colors flex flex-col justify-between ${
                  i === 1
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'bg-[var(--background)] text-[var(--text)]'
                }`}
              >
                <span
                  className={`text-[10.5px] tabular-nums font-semibold ${
                    i === 1 ? 'text-[var(--accent)]' : 'text-[var(--accent-deep)]'
                  }`}
                >
                  0{i + 1}
                </span>
                <p className="text-[14px] font-semibold leading-snug">{node.label}</p>
                <p
                  className={`text-[12px] leading-snug ${
                    i === 1 ? 'text-[var(--background)]/72' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {node.state}
                </p>
              </div>
              {i < current.nodes.length - 1 && (
                <div
                  aria-hidden="true"
                  className="hidden sm:flex items-center justify-center text-[var(--accent)] text-[15px] font-medium px-0.5 select-none"
                >
                  →
                </div>
              )}
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Chapter 8 — Final Charcoal Conversion Stage with All 6 Silhouettes        */
/* -------------------------------------------------------------------------- */

export function ConversionStageVisual({
  selectedShape,
  onSelectShape,
}: {
  selectedShape: FaceShapeId;
  onSelectShape: (id: FaceShapeId) => void;
}) {
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const activeProfile = FACE_SHAPE_MAP[selectedShape];

  return (
    <div
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        const r = e.currentTarget.getBoundingClientRect();
        setPointer({
          x: ((e.clientX - r.left) / r.width - 0.5) * 2,
          y: ((e.clientY - r.top) / r.height - 0.5) * 2,
        });
      }}
      onPointerLeave={() => setPointer({ x: 0, y: 0 })}
      className="relative rounded-[20px] bg-[var(--surface)] p-7 sm:p-9 space-y-6"
    >
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <motion.div
          animate={{ x: pointer.x * 5, y: pointer.y * 4 }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          className="w-40 h-48 shrink-0"
        >
          <EditorialShapePlate
            shape={selectedShape}
            variant="dark"
            showDimensions
            className="w-full h-full"
          />
        </motion.div>

        <div className="space-y-3 text-center sm:text-left flex-1 min-w-0">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--accent)] tabular-nums">
            Silhouette {activeProfile.index} · {activeProfile.proportions.lengthToWidth}
          </p>
          <h3 className="font-serif text-[32px] leading-none text-[var(--background)]">
            {activeProfile.name}
          </h3>
          <p className="text-[13.5px] leading-[1.6] text-[var(--background)]/76">
            {activeProfile.stylingGoal}
          </p>
        </div>
      </div>

      <div
        className="grid grid-cols-3 sm:grid-cols-6 gap-2"
        role="tablist"
        aria-label="Preview a face shape guide"
      >
        {FACE_SHAPES.map((shape) => {
          const active = shape.id === selectedShape;
          return (
            <button
              key={shape.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectShape(shape.id)}
              className={`py-2 px-2 rounded-full text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--accent)] text-[var(--text)]'
                  : 'bg-[var(--text)] text-[var(--background)]/80 hover:text-[var(--background)]'
              }`}
            >
              {shape.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
