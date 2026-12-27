'use client';

import { motion } from 'framer-motion';
import { ArrowRight, Play, X } from 'lucide-react';
import Link from 'next/link';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion';

type HotspotId = 'forehead' | 'cheekbones' | 'jawline' | 'chin';

interface HeroHotspot {
  id: HotspotId;
  index: string;
  label: string;
  /** Exact anatomical marker center in % of the 1344 × 756 atelier plate. */
  x: number;
  y: number;
  /** Preferred vertical anchor in % of the rendered plate on desktop. */
  desktopY: number;
  /** Preferred side relative to the bust on desktop. */
  preferredSide: 'right' | 'left';
  description: string;
  tip: string;
}

const HERO_HOTSPOTS: readonly HeroHotspot[] = [
  {
    id: 'forehead',
    index: '01',
    label: 'Forehead / Hairline',
    x: 68.0,
    y: 23.6,
    desktopY: 22,
    preferredSide: 'right',
    description:
      'Upper-face height and hairline contour guide fringe, parting, and crown volume.',
    tip: 'Balances vertical length & brow emphasis',
  },
  {
    id: 'cheekbones',
    index: '02',
    label: 'Cheekbones',
    x: 74.0,
    y: 42.8,
    desktopY: 42,
    preferredSide: 'right',
    description:
      'Midface width shapes eyewear span, frame height, and soft layers around the eyes.',
    tip: 'Defines optimal glasses width',
  },
  {
    id: 'jawline',
    index: '03',
    label: 'Jawline',
    x: 61.6,
    y: 56.2,
    desktopY: 57,
    preferredSide: 'left',
    description:
      'Jaw width and corner angle show whether styles should soften planes or add structure.',
    tip: 'Guides bob length & beard contours',
  },
  {
    id: 'chin',
    index: '04',
    label: 'Chin',
    x: 68.0,
    y: 58.2,
    desktopY: 73,
    preferredSide: 'right',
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

// Mathematically exact 4:3 crop centered on the sculptural bust inside the 1344 × 756 plate:
// x ∈ [44%, 92%] (w = 645.12px), y ∈ [7%, 71%] (h = 483.84px) => 645.12 / 483.84 = 4/3 exactly.
// Forehead (68%) & Chin (68%) sit dead center at 50.0% horizontally with zero distortion.
const CROP_X0 = 44;
const CROP_W = 48;
const CROP_Y0 = 7;
const CROP_H = 64;

const MOBILE_PLATE_BOX_STYLE: CSSProperties = {
  left: `${-(CROP_X0 / CROP_W) * 100}%`,
  top: `${-(CROP_Y0 / CROP_H) * 100}%`,
  width: `${(100 / CROP_W) * 100}%`,
  height: `${(100 / CROP_H) * 100}%`,
};

// Anatomical face bounding box in % of the 1344 × 756 plate so floating popups never cover key features.
const FACE_SAFE_X_MIN = 55.5;
const FACE_SAFE_X_MAX = 79.2;

interface PlateMetrics {
  heroW: number;
  heroH: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface FloatingLayout {
  left: number;
  top: number;
  width: number;
  pinSide: 'left' | 'right';
  leaderPath: string;
}

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function computePlateMetrics(heroW: number, heroH: number): PlateMetrics {
  const imgAspect = PLATE_W / PLATE_H;
  const boxAspect = heroW / heroH;
  // Slightly bias `object-position` right on compact desktop (1024–1279px) so the bust
  // opens extra breathing room along the right edge for the floating landmark callout.
  const objPosX = heroW < 1280 ? 0.68 : 0.5;
  let width: number;
  let height: number;
  let left: number;
  let top: number;
  if (boxAspect > imgAspect) {
    width = heroW;
    height = heroW / imgAspect;
    left = 0;
    top = (heroH - height) / 2;
  } else {
    height = heroH;
    width = heroH * imgAspect;
    left = (heroW - width) * objPosX;
    top = 0;
  }
  return { heroW, heroH, left, top, width, height };
}

function computeFloatingLayout(spot: HeroHotspot, m: PlateMetrics): FloatingLayout {
  const dotX = m.left + (spot.x / 100) * m.width;
  const dotY = m.top + (spot.y / 100) * m.height;
  const faceLeftPx = m.left + (FACE_SAFE_X_MIN / 100) * m.width;
  const faceRightPx = m.left + (FACE_SAFE_X_MAX / 100) * m.width;

  const isCompact = m.heroW < 1320;
  const width = m.heroW < 1140 ? 222 : isCompact ? 228 : 254;
  const edgePad = isCompact ? 16 : 24;
  const faceGap = isCompact ? 16 : 20;
  const popupHalfH = isCompact ? 78 : 84;

  // Check real room on right vs left of the bust (left side must clear the copy column).
  const rightSpace = m.heroW - edgePad - (faceRightPx + faceGap);
  const copyColRight = m.heroW >= 1280 ? Math.max((m.heroW - 1280) / 2, 0) + 40 + 460 : 40 + 410;
  const leftSpace = faceLeftPx - faceGap - copyColRight;

  const canPlaceRight = rightSpace >= width - 16;
  const canPlaceLeft = leftSpace >= width - 12;

  let pinSide: 'left' | 'right' = 'left';
  let left: number;

  if (spot.preferredSide === 'left' && canPlaceLeft && !isCompact) {
    pinSide = 'right';
    left = clamp(faceLeftPx - faceGap - width, copyColRight + 10, faceLeftPx - width - 12);
  } else if (canPlaceRight) {
    pinSide = 'left';
    left = clamp(faceRightPx + faceGap, faceRightPx + 8, m.heroW - width - edgePad);
  } else if (canPlaceLeft) {
    pinSide = 'right';
    left = clamp(faceLeftPx - faceGap - width, copyColRight + 8, faceLeftPx - width - 10);
  } else {
    // Compact desktop fallback (e.g. 1024px): park cleanly in the lower-right safe corner away from the face.
    pinSide = 'left';
    left = m.heroW - width - edgePad;
  }

  const desiredTop =
    !canPlaceRight && !canPlaceLeft
      ? m.heroH - popupHalfH - 22
      : m.top + (spot.desktopY / 100) * m.height;
  const top = clamp(desiredTop, popupHalfH + 22, m.heroH - popupHalfH - 22);

  const pinX = pinSide === 'left' ? left : left + width;
  const pinY = top;
  const dx = pinX - dotX;
  const midX = dotX + dx * 0.45;
  // Route the leader cleanly beneath the chin when connecting from the left jawline dot to a right-side card.
  let leaderPath: string;
  if (pinSide === 'left' && spot.id === 'jawline') {
    const dipY = Math.max(dotY, pinY) + 52;
    leaderPath = `M ${dotX.toFixed(1)} ${dotY.toFixed(1)} C ${(dotX + 36).toFixed(1)} ${dipY.toFixed(1)}, ${(pinX - 64).toFixed(1)} ${dipY.toFixed(1)}, ${pinX.toFixed(1)} ${pinY.toFixed(1)}`;
  } else if (!canPlaceRight && !canPlaceLeft) {
    const swingX = Math.min(pinX - 24, faceRightPx + 22);
    leaderPath = `M ${dotX.toFixed(1)} ${dotY.toFixed(1)} C ${swingX.toFixed(1)} ${dotY.toFixed(1)}, ${swingX.toFixed(1)} ${pinY.toFixed(1)}, ${pinX.toFixed(1)} ${pinY.toFixed(1)}`;
  } else {
    leaderPath = `M ${dotX.toFixed(1)} ${dotY.toFixed(1)} C ${midX.toFixed(1)} ${dotY.toFixed(1)}, ${(dotX + dx * 0.6).toFixed(1)} ${pinY.toFixed(1)}, ${pinX.toFixed(1)} ${pinY.toFixed(1)}`;
  }

  return { left, top, width, pinSide, leaderPath };
}

interface LandmarkPopupProps {
  hotspot: HeroHotspot;
  onClose: () => void;
  prefersReducedMotion: boolean;
  variant: 'floating' | 'docked';
  pinSide: 'left' | 'right' | 'top';
  pinOffsetPct?: number;
  style?: CSSProperties;
}

function LandmarkPopup({
  hotspot,
  onClose,
  prefersReducedMotion,
  variant,
  pinSide,
  pinOffsetPct,
  style,
}: LandmarkPopupProps) {
  const isDocked = variant === 'docked';
  const pinClass =
    pinSide === 'right'
      ? 'hero-callout-pin hero-callout-pin-right'
      : pinSide === 'top'
        ? 'hero-callout-pin hero-callout-pin-top'
        : 'hero-callout-pin hero-callout-pin-left';

  return (
    <div
      role="dialog"
      aria-label={`${hotspot.label} explanation`}
      style={style}
      className={
        isDocked
          ? 'hero-callout relative w-full rounded-[14px] border px-3.5 py-2.5 sm:px-4 sm:py-3'
          : 'hero-callout pointer-events-auto absolute z-30 -translate-y-1/2 rounded-[14px] border px-4 py-3.5 transition-[left,top,width] duration-300 ease-out'
      }
    >
      <span
        aria-hidden="true"
        className={pinClass}
        style={pinSide === 'top' ? { left: `${clamp(pinOffsetPct ?? 50, 12, 88)}%` } : undefined}
      />
      <motion.div
        key={hotspot.id}
        initial={prefersReducedMotion ? false : { opacity: 0.45, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: EASE_OUT }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 pt-0.5">
            <span className="font-serif italic text-[13px] leading-none text-[var(--accent-deep)] tabular-nums">
              {hotspot.index}
            </span>
            <span aria-hidden="true" className="h-px w-5 bg-[var(--callout-rule)]" />
            <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              Landmark
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close landmark popup"
            className="-m-1.5 flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-strong)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <h3
          className={
            isDocked
              ? 'mt-0.5 font-serif text-[17px] sm:text-[18.5px] leading-tight text-[var(--text)]'
              : 'mt-1.5 font-serif text-[19.5px] leading-tight text-[var(--text)]'
          }
        >
          {hotspot.label}
        </h3>
        <p
          className={
            isDocked
              ? 'mt-0.5 text-[11.5px] leading-[1.45] text-[var(--text-secondary)]'
              : 'mt-1.5 text-[12px] leading-[1.58] text-[var(--text-secondary)]'
          }
        >
          {hotspot.description}
        </p>
        <p
          className={
            isDocked
              ? 'mt-1.5 pt-1.5 border-t border-[var(--border)] text-[10.5px] font-medium text-[var(--accent-deep)]'
              : 'mt-2.5 pt-2 border-t border-[var(--border)] text-[10.5px] font-medium text-[var(--accent-deep)]'
          }
        >
          {hotspot.tip}
        </p>
      </motion.div>
    </div>
  );
}

interface HotspotButtonProps {
  spot: HeroHotspot;
  idx: number;
  isActive: boolean;
  isMobile: boolean;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onSelect: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
}

function HotspotButton({
  spot,
  idx,
  isActive,
  isMobile,
  buttonRef,
  onSelect,
  onKeyDown,
}: HotspotButtonProps) {
  const style = {
    left: `${spot.x}%`,
    top: `${spot.y}%`,
    '--hotspot-ring-delay': `${idx * 650}ms`,
  } as CSSProperties;

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${spot.label} — ${isMobile ? 'tap' : 'click'} to inspect`}
      aria-expanded={isActive}
      data-active={isActive}
      data-hotspot-id={spot.id}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      style={style}
      className={`hero-hotspot pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
        isMobile ? 'h-11 w-11' : 'h-12 w-12'
      }`}
    >
      <span className="hero-hotspot-ring" aria-hidden="true" />
      {!isMobile && (
        <span
          className="hero-hotspot-ring"
          aria-hidden="true"
          style={{ animationDelay: `${idx * 650 + 1400}ms` }}
        />
      )}
      <span
        aria-hidden="true"
        className={`hero-hotspot-core relative flex items-center justify-center rounded-full ${
          isMobile ? 'h-5 w-5' : 'h-6 w-6'
        }`}
      >
        <span
          className="hero-hotspot-dot block rounded-full"
          style={{
            width: isActive ? (isMobile ? 9 : 10) : isMobile ? 6.5 : 7,
            height: isActive ? (isMobile ? 9 : 10) : isMobile ? 6.5 : 7,
          }}
        />
      </span>
    </button>
  );
}

export function InteractiveHero() {
  const prefersReducedMotion = useHydratedReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);
  const desktopHotspotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mobileHotspotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeId, setActiveId] = useState<HotspotId | null>(null);
  const [plateMetrics, setPlateMetrics] = useState<PlateMetrics | null>(null);

  // Measure the rendered `object-cover` 1344×756 image rectangle so desktop hotspots,
  // SVG leader line, and floating popup stay pixel-locked and unobstructed at every width.
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;

    const updateBox = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setPlateMetrics(computePlateMetrics(rect.width, rect.height));
    };

    updateBox();
    const ro = new ResizeObserver(updateBox);
    ro.observe(el);
    window.addEventListener('resize', updateBox, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateBox);
    };
  }, []);

  const activeHotspot = activeId
    ? HERO_HOTSPOTS.find((spot) => spot.id === activeId) ?? null
    : null;

  const desktopPlateBoxStyle: CSSProperties = plateMetrics
    ? {
        left: `${plateMetrics.left}px`,
        top: `${plateMetrics.top}px`,
        width: `${plateMetrics.width}px`,
        height: `${plateMetrics.height}px`,
      }
    : { inset: 0 };

  const floatingLayout = useMemo(() => {
    if (!activeHotspot || !plateMetrics || plateMetrics.heroW < 1024) return null;
    return computeFloatingLayout(activeHotspot, plateMetrics);
  }, [activeHotspot, plateMetrics]);

  const dockedPinOffsetPct = activeHotspot
    ? ((activeHotspot.x - CROP_X0) / CROP_W) * 100
    : 50;

  const selectHotspot = (id: HotspotId | null) => {
    setActiveId(id);
  };

  const handleHotspotKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    idx: number,
    refs: Array<HTMLButtonElement | null>
  ) => {
    const count = HERO_HOTSPOTS.length;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % count;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + count) % count;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = count - 1;
    else if (e.key === 'Escape') {
      selectHotspot(null);
      return;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      selectHotspot(HERO_HOTSPOTS[nextIdx].id);
      refs[nextIdx]?.focus();
    }
  };

  return (
    <section
      ref={heroRef}
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-[var(--background)] text-[var(--text)] lg:flex lg:min-h-[640px] lg:h-[min(calc(100svh-72px),820px)] xl:h-[min(calc(100svh-72px),860px)] lg:items-center"
    >
      {/* Desktop full-bleed theme-locked sculptural atelier plates */}
      <div className="pointer-events-none hidden lg:block absolute inset-0 z-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={EDITORIAL_PLATES.heroAtelier.dark.src}
          alt=""
          aria-hidden="true"
          className="hero-plate hero-plate-dark absolute inset-0 h-full w-full object-cover object-[68%_50%] xl:object-center"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={EDITORIAL_PLATES.heroAtelier.light.src}
          alt=""
          aria-hidden="true"
          className="hero-plate hero-plate-light absolute inset-0 h-full w-full object-cover object-[68%_50%] xl:object-center"
        />

        <SectionBackdrop variant="hero" className="opacity-80" />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,var(--background)_0%,color-mix(in_srgb,var(--background)_82%,transparent)_30%,color-mix(in_srgb,var(--background)_16%,transparent)_56%,transparent_74%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(to_top,var(--background),transparent)]"
        />
      </div>

      {/* Subtle ambient backdrop for mobile & tablet stacked hero */}
      <div className="pointer-events-none lg:hidden absolute inset-0 z-0 overflow-hidden">
        <SectionBackdrop variant="hero" className="opacity-55" />
      </div>

      {/* Desktop interactive glowing hotspots & floating leader-connected popup */}
      <div
        role="group"
        aria-label="Interactive facial proportion landmarks"
        className="pointer-events-none hidden lg:block absolute inset-0 z-20"
      >
        <div className="pointer-events-none absolute" style={desktopPlateBoxStyle}>
          {HERO_HOTSPOTS.map((spot, idx) => (
            <HotspotButton
              key={spot.id}
              spot={spot}
              idx={idx}
              isActive={activeId === spot.id}
              isMobile={false}
              buttonRef={(el) => {
                desktopHotspotRefs.current[idx] = el;
              }}
              onSelect={() => selectHotspot(activeId === spot.id ? null : spot.id)}
              onKeyDown={(e) => handleHotspotKeyDown(e, idx, desktopHotspotRefs.current)}
            />
          ))}
        </div>

        {/* Container-space SVG leader line connects the exact rendered dot to the popup pin */}
        {activeHotspot && floatingLayout && plateMetrics && (
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${plateMetrics.heroW} ${plateMetrics.heroH}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              key={activeHotspot.id}
              d={floatingLayout.leaderPath}
              pathLength={1}
              fill="none"
              stroke="var(--callout-leader)"
              strokeWidth="1.2"
              className="hero-callout-leader"
            />
          </svg>
        )}

        {activeHotspot && floatingLayout && (
          <LandmarkPopup
            hotspot={activeHotspot}
            onClose={() => selectHotspot(null)}
            prefersReducedMotion={prefersReducedMotion}
            variant="floating"
            pinSide={floatingLayout.pinSide}
            style={{
              left: `${floatingLayout.left}px`,
              top: `${floatingLayout.top}px`,
              width: `${floatingLayout.width}px`,
            }}
          />
        )}
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10 pt-3.5 pb-6 sm:pt-6 sm:pb-8 lg:py-0">
        <div className="grid grid-cols-1 min-[700px]:grid-cols-12 lg:block gap-3.5 min-[700px]:gap-7 items-center">
          {/* Editorial Copy Column — balanced against the sculptural face center */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0.78, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: EASE_OUT }}
            className="min-[700px]:col-span-6 lg:max-w-[430px] xl:max-w-[470px] space-y-2.5 sm:space-y-3.5 lg:space-y-6"
          >
            {/* Kicker with trailing hairline rule */}
            <div className="flex items-center gap-3">
              <p className="text-[9.5px] sm:text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-deep)]">
                Face Analysis &amp; Style Guide
              </p>
              <span aria-hidden="true" className="h-px w-8 sm:w-12 bg-[var(--accent)]/45" />
            </div>

            {/* Responsive Editorial Serif Headline */}
            <h1
              id="hero-title"
              className="font-serif text-[clamp(2.05rem,8.4vw,2.85rem)] min-[700px]:text-[clamp(2.6rem,4.8vw,3.45rem)] lg:text-[clamp(3.35rem,4.7vw,4.65rem)] leading-[1.02] tracking-[-0.02em] text-[var(--text)]"
            >
              Discover
              <br />
              your <em className="italic text-[var(--accent)]">natural</em>
              <br />
              proportion.
            </h1>

            {/* Concise Editorial Copy */}
            <p className="max-w-[38ch] text-[13px] leading-[1.48] text-[var(--text-secondary)] sm:text-[14.5px] sm:leading-[1.6] lg:text-[15.5px] lg:leading-[1.66]">
              Get personalized insights and styling guidance to find the most flattering hairstyles,
              glasses and grooming styles for your unique features.
            </p>

            {/* CTA Row — stays crisp and side-by-side even on narrow phones */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-5 pt-0.5 lg:pt-1">
              <Link
                href="/detector"
                className="group btn-primary min-h-[42px] sm:min-h-[48px] justify-center whitespace-nowrap px-5 sm:px-7 py-2 sm:py-3 text-[12.5px] sm:text-[13.5px]"
              >
                Analyze Your Face
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>

              <Link
                href="#explore-your-style"
                className="group inline-flex min-h-[42px] items-center gap-2 text-[12.5px] sm:text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap"
              >
                Explore Styles
                <span
                  aria-hidden="true"
                  className="flex h-6.5 w-6.5 sm:h-7 sm:w-7 items-center justify-center rounded-full border border-[var(--border-strong)] text-[var(--text)] transition-colors group-hover:border-[var(--accent)] group-hover:text-[var(--accent-deep)]"
                >
                  <Play className="h-2.5 w-2.5 sm:h-3 sm:w-3 fill-current ml-0.5" />
                </span>
              </Link>
            </div>

            {/* Social Proof Row */}
            <div className="space-y-2 lg:pt-1">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="flex -space-x-2 shrink-0">
                  {AVATAR_SRCS.map((src, i) => (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      key={src}
                      src={src}
                      alt=""
                      aria-hidden="true"
                      className="h-6 w-6 sm:h-7 sm:w-7 rounded-full object-cover object-top ring-2 ring-[var(--background)]"
                      style={{ zIndex: AVATAR_SRCS.length - i }}
                    />
                  ))}
                </div>
                <p className="text-[11px] sm:text-[12px] text-[var(--text-muted)]">
                  Trusted by{' '}
                  <span className="font-medium text-[var(--text-secondary)]">10k+ users</span>{' '}
                  worldwide
                </p>
              </div>

              <p className="hidden lg:flex items-center gap-2 text-[11px] text-[var(--accent-deep)]/90">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]"
                />
                Select a glowing point on the bust to inspect proportions
              </p>
            </div>
          </motion.div>

          {/* Mobile & Tablet Interactive Sculptural Bust — zero redundant selector buttons */}
          <div className="min-[700px]:col-span-6 lg:hidden space-y-2.5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--plate-shadow)]">
              {/* Exact aspect-locked crop box matching 1344 × 756 plate */}
              <div className="absolute" style={MOBILE_PLATE_BOX_STYLE}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={EDITORIAL_PLATES.heroAtelier.dark.src}
                  alt="Sculptural facial proportion bust study in warm dark bronze lighting"
                  className="hero-plate hero-plate-dark absolute inset-0 h-full w-full object-fill"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={EDITORIAL_PLATES.heroAtelier.light.src}
                  alt="Sculptural facial proportion bust study in warm ivory daylight"
                  className="hero-plate hero-plate-light absolute inset-0 h-full w-full object-fill"
                />

                {/* Soft ambient edge vignette */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_68%_42%,transparent_36%,var(--background)_92%)] opacity-40"
                />

                {/* Interactive glowing hotspots pixel-locked to the anatomical bust points */}
                <div
                  role="group"
                  aria-label="Interactive facial proportion landmarks"
                  className="absolute inset-0 z-10"
                >
                  {HERO_HOTSPOTS.map((spot, idx) => (
                    <HotspotButton
                      key={spot.id}
                      spot={spot}
                      idx={idx}
                      isActive={activeId === spot.id}
                      isMobile={true}
                      buttonRef={(el) => {
                        mobileHotspotRefs.current[idx] = el;
                      }}
                      onSelect={() => selectHotspot(activeId === spot.id ? null : spot.id)}
                      onKeyDown={(e) => handleHotspotKeyDown(e, idx, mobileHotspotRefs.current)}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Quiet interaction cue when closed; smoothly becomes the shared docked popup when tapped */}
            {activeHotspot ? (
              <LandmarkPopup
                hotspot={activeHotspot}
                onClose={() => selectHotspot(null)}
                prefersReducedMotion={prefersReducedMotion}
                variant="docked"
                pinSide="top"
                pinOffsetPct={dockedPinOffsetPct}
              />
            ) : (
              <p className="flex items-center justify-center gap-2 pt-0.5 text-[11px] font-medium tracking-[0.03em] text-[var(--text-muted)]">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]"
                />
                Tap a glowing point on the bust to inspect proportions
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
