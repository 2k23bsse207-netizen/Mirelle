'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

type HotspotId = 'forehead' | 'cheekbones' | 'jawline' | 'chin';

interface HeroHotspot {
  id: HotspotId;
  index: string;
  label: string;
  /** Interactive marker position directly on the face (% of aspect-[4/4.2] frame) */
  x: number;
  y: number;
  /** Short anatomical tick endpoint (SVG 0-100 x 0-105) */
  tickX: number;
  tickY: number;
  /** Desktop popover leader-line anchor (SVG 0-100 x 0-105) */
  popoverLineEnd: [number, number];
  /** Desktop popover placement class (lg+) over calm negative space — never over eyes/nose/mouth */
  desktopPopoverClass: string;
  description: string;
}

/**
 * Coordinates locked directly to the cropped sculptural bust (`scale-[1.24] object-[58%_30%]`)
 * inside a fixed `aspect-[4/4.2]` container so markers hold identically across desktop,
 * tablet, and mobile.
 */
const HERO_HOTSPOTS: readonly HeroHotspot[] = [
  {
    id: 'forehead',
    index: '01',
    label: 'Forehead / Hairline',
    x: 49.5,
    y: 25.5,
    tickX: 49.5,
    tickY: 22.8,
    popoverLineEnd: [31, 14.5],
    desktopPopoverClass: 'lg:top-[3.5%] lg:-left-[6%] lg:right-auto lg:bottom-auto',
    description:
      'Upper-face height and hairline contour guide fringe, parting, and crown lift.',
  },
  {
    id: 'cheekbones',
    index: '02',
    label: 'Cheekbones',
    x: 61.5,
    y: 49.8,
    tickX: 65.5,
    tickY: 50.8,
    popoverLineEnd: [76, 48],
    desktopPopoverClass: 'lg:top-[44%] lg:-translate-y-1/2 lg:-right-[5%] lg:left-auto lg:bottom-auto',
    description:
      'Midface width shapes eyewear span and soft framing around the eyes.',
  },
  {
    id: 'jawline',
    index: '03',
    label: 'Jawline',
    x: 38.6,
    y: 61.2,
    tickX: 35.8,
    tickY: 61.2,
    popoverLineEnd: [25, 65],
    desktopPopoverClass: 'lg:top-[61%] lg:-translate-y-1/2 lg:-left-[6%] lg:right-auto lg:bottom-auto',
    description:
      'Jaw width and corner angle show whether styles soften planes or add structure.',
  },
  {
    id: 'chin',
    index: '04',
    label: 'Chin',
    x: 50.2,
    y: 67.8,
    tickX: 50.2,
    tickY: 70.6,
    popoverLineEnd: [50.2, 82],
    desktopPopoverClass: 'lg:bottom-[3.5%] lg:left-1/2 lg:-translate-x-1/2 lg:top-auto lg:right-auto',
    description:
      'Chin taper and lower-face length anchor vertical balance down to the jaw tip.',
  },
] as const;

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function InteractiveHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const hotspotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [imageFailed, setImageFailed] = useState(false);
  const [activeId, setActiveId] = useState<HotspotId>('forehead');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const activeIndex = HERO_HOTSPOTS.findIndex((h) => h.id === activeId);
  const activeHotspot = HERO_HOTSPOTS[activeIndex] ?? HERO_HOTSPOTS[0];

  const handleHotspotKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = HERO_HOTSPOTS.length;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % count;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + count) % count;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = count - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const target = HERO_HOTSPOTS[nextIdx];
      setActiveId(target.id);
      hotspotRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <section
      ref={sectionRef}
      onPointerMove={(e) => {
        if (prefersReducedMotion || e.pointerType === 'touch') return;
        const rect = sectionRef.current?.getBoundingClientRect();
        if (!rect) return;
        setTilt({
          x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
          y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
        });
      }}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="bg-[#FAF9F6] text-[#242522] overflow-x-clip"
    >
      <div className="mx-auto max-w-[1360px] px-6 lg:px-10 pt-4 pb-10 md:pt-10 md:pb-14 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 md:gap-8 lg:gap-12 items-center">
          {/* Left column: Headline, copy, and primary CTAs — clean, balanced on tablet & desktop */}
          <motion.div
            initial={{ opacity: 0.01, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="md:col-span-6 space-y-5 lg:space-y-8"
          >
            <div className="space-y-4 lg:space-y-5">
              <p className="text-[12px] font-medium tracking-[0.06em] text-[#7A6142]">
                Facial proportion &amp; styling studio
              </p>

              <h1 className="font-serif text-[clamp(2.55rem,5vw,4.7rem)] leading-[1.03] tracking-[-0.02em] text-[#242522] max-w-[12ch] text-balance">
                Discover your <em className="italic text-[#B99A72]">natural</em> proportion.
              </h1>

              <p className="text-[15px] lg:text-[16px] leading-[1.68] text-[#565752] max-w-[40ch]">
                Clear hairstyle, eyewear, and grooming guidance from one front-facing photo—with face analysis performed privately on your device.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/detector"
                className="group btn-primary min-h-[46px] px-7 lg:px-8 py-3 text-[14px] lg:text-[14.5px] whitespace-nowrap"
              >
                Analyze Your Face
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                href="#explore-your-style"
                className="btn-secondary min-h-[46px] px-6 lg:px-7 py-3 text-[14px] whitespace-nowrap"
              >
                Explore Your Style
              </Link>
            </div>

            <p className="text-[12.5px] text-[#7A6142] tracking-[0.02em]">
              Select any bronze marker on the portrait to inspect facial proportions.
            </p>
          </motion.div>

          {/* Right column: Interactive sculptural portrait with directly attached hotspot popovers */}
          <div className="md:col-span-6">
            <motion.figure
              initial={{ opacity: 0.85, scale: 1.018 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: EASE_OUT }}
              className="relative aspect-[4/4.2] w-full max-w-[460px] lg:max-w-[490px] xl:max-w-[520px] mx-auto md:ml-auto lg:mx-auto"
            >
              {/* Clipped portrait layer */}
              <div className="absolute inset-0 overflow-hidden rounded-[22px] bg-[#E8E2D8]">
                {!imageFailed ? (
                  <motion.div
                    animate={
                      prefersReducedMotion
                        ? { x: 0, y: 0 }
                        : { x: tilt.x * -2.2, y: tilt.y * -1.6 }
                    }
                    transition={{ type: 'spring', stiffness: 120, damping: 26 }}
                    className="w-full h-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={EDITORIAL_PLATES.heroBust.src}
                      alt={EDITORIAL_PLATES.heroBust.alt}
                      referrerPolicy="no-referrer"
                      onError={() => setImageFailed(true)}
                      className="w-full h-full object-cover scale-[1.24] object-[58%_30%]"
                    />
                  </motion.div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center text-[#7A6142]">
                    <span className="font-serif text-[32px] text-[#242522]">Mirelle</span>
                    <span className="text-[13px] mt-2">Sculptural proportion study</span>
                  </div>
                )}
              </div>

              {/* Purposeful SVG overlay: active facial zone highlight + short ticks + desktop leader line to popover */}
              <svg
                viewBox="0 0 100 105"
                preserveAspectRatio="xMidYMid slice"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
              >
                <AnimatePresence initial={false}>
                  {activeId === 'forehead' && (
                    <motion.g
                      key="zone-forehead"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: EASE_OUT }}
                    >
                      <path
                        d="M 37.5 31.5 Q 49.5 19.5 62 31.5"
                        fill="none"
                        stroke="#B99A72"
                        strokeWidth="0.6"
                        strokeOpacity="0.92"
                      />
                      <line
                        x1="38.5"
                        y1="38"
                        x2="61.5"
                        y2="38"
                        stroke="#242522"
                        strokeWidth="0.32"
                        strokeOpacity="0.45"
                        strokeDasharray="1.4 1.3"
                      />
                    </motion.g>
                  )}

                  {activeId === 'cheekbones' && (
                    <motion.g
                      key="zone-cheekbones"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: EASE_OUT }}
                    >
                      <line
                        x1="35"
                        y1="52.3"
                        x2="65.5"
                        y2="52.3"
                        stroke="#B99A72"
                        strokeWidth="0.52"
                        strokeOpacity="0.88"
                        strokeDasharray="1.5 1.3"
                      />
                      <circle cx="35" cy="52.3" r="0.95" fill="#FAF9F6" stroke="#242522" strokeWidth="0.34" />
                      <circle cx="65.5" cy="52.3" r="0.95" fill="#B99A72" stroke="#242522" strokeWidth="0.34" />
                    </motion.g>
                  )}

                  {activeId === 'jawline' && (
                    <motion.g
                      key="zone-jawline"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: EASE_OUT }}
                    >
                      <path
                        d="M 35.8 59.5 Q 37.5 67 44 71"
                        fill="none"
                        stroke="#B99A72"
                        strokeWidth="0.65"
                        strokeOpacity="0.95"
                      />
                      <path
                        d="M 64.2 59.5 Q 62.5 67 56 71"
                        fill="none"
                        stroke="#B99A72"
                        strokeWidth="0.55"
                        strokeOpacity="0.72"
                        strokeDasharray="1.4 1.2"
                      />
                    </motion.g>
                  )}

                  {activeId === 'chin' && (
                    <motion.g
                      key="zone-chin"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: EASE_OUT }}
                    >
                      <path
                        d="M 44 70.2 Q 50.2 75 56.4 70.2"
                        fill="none"
                        stroke="#B99A72"
                        strokeWidth="0.65"
                        strokeOpacity="0.95"
                      />
                      <line
                        x1="46.5"
                        y1="74.5"
                        x2="53.9"
                        y2="74.5"
                        stroke="#242522"
                        strokeWidth="0.32"
                        strokeOpacity="0.48"
                      />
                    </motion.g>
                  )}
                </AnimatePresence>

                {/* Short delicate ticks tying each marker to its anatomical point */}
                {HERO_HOTSPOTS.map((spot) => {
                  const isActive = activeId === spot.id;
                  const dotSvgY = spot.y * 1.05;
                  return (
                    <line
                      key={spot.id}
                      x1={spot.x}
                      y1={dotSvgY}
                      x2={spot.tickX}
                      y2={spot.tickY}
                      stroke={isActive ? '#242522' : '#B99A72'}
                      strokeWidth={isActive ? '0.45' : '0.35'}
                      strokeOpacity={isActive ? '0.9' : '0.72'}
                    />
                  );
                })}

                {/* Active desktop leader line connecting the selected dot directly to its popover */}
                <motion.line
                  key={`leader-${activeHotspot.id}`}
                  x1={activeHotspot.x}
                  y1={activeHotspot.y * 1.05}
                  x2={activeHotspot.popoverLineEnd[0]}
                  y2={activeHotspot.popoverLineEnd[1]}
                  stroke="#242522"
                  strokeWidth="0.38"
                  strokeOpacity="0.72"
                  initial={{ pathLength: 0.25, opacity: 0.35 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: EASE_OUT }}
                  className="hidden lg:block"
                />
              </svg>

              {/* Four clickable champagne-bronze markers positioned directly on the sculptural face */}
              {HERO_HOTSPOTS.map((spot, idx) => {
                const isActive = activeId === spot.id;
                return (
                  <motion.button
                    key={spot.id}
                    ref={(el) => {
                      hotspotRefs.current[idx] = el;
                    }}
                    type="button"
                    aria-label={`${spot.label} — show explanation`}
                    aria-pressed={isActive}
                    aria-controls="hero-hotspot-popover"
                    onClick={() => setActiveId(spot.id)}
                    onKeyDown={(e) => handleHotspotKeyDown(e, idx)}
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.36, delay: 0.25 + idx * 0.06, ease: EASE_OUT }}
                    style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                    className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#242522]"
                  >
                    <span
                      aria-hidden="true"
                      className={`relative flex items-center justify-center w-5 h-5 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-125 ${
                        mounted && !isActive && prefersReducedMotion === false ? 'hotspot-pulse' : ''
                      }`}
                    >
                      <span
                        className={`block rounded-full transition-[width,height,background-color,box-shadow] duration-200 ${
                          isActive
                            ? 'w-3.5 h-3.5 bg-[#242522] ring-2 ring-[#B99A72] ring-offset-2 ring-offset-[#FAF9F6]'
                            : 'w-2.5 h-2.5 bg-[#B99A72] ring-[1.5px] ring-[#FAF9F6] shadow-[0_1px_5px_rgba(36,37,34,0.32)] group-hover:bg-[#242522]'
                        }`}
                      />
                    </span>
                  </motion.button>
                );
              })}

              {/* Single attached editorial popover — updates content & position immediately with no disappearing gap */}
              <div
                id="hero-hotspot-popover"
                role="region"
                aria-live="polite"
                aria-label={`${activeHotspot.label} proportion note`}
                className={`pointer-events-none absolute z-30 inset-x-3 bottom-3 lg:inset-auto lg:w-[196px] ${activeHotspot.desktopPopoverClass}`}
              >
                <motion.div
                  key={activeHotspot.id}
                  initial={mounted && !prefersReducedMotion ? { opacity: 0.72, y: 3, scale: 0.99 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_OUT }}
                  className="rounded-[14px] bg-[#FAF9F6]/96 backdrop-blur-sm border border-[#DDD5C8] px-3.5 py-2.5 shadow-[0_12px_28px_-12px_rgba(36,37,34,0.2)] space-y-1"
                >
                  <p className="text-[11px] font-medium tracking-[0.06em] text-[#7A6142] tabular-nums">
                    {activeHotspot.index} <span aria-hidden="true">·</span> {activeHotspot.label}
                  </p>
                  <p className="text-[12.5px] leading-[1.48] text-[#3B3C38]">
                    {activeHotspot.description}
                  </p>
                </motion.div>
              </div>

              <figcaption className="sr-only">
                Interactive sculptural face showing four selectable areas: Forehead / Hairline, Cheekbones, Jawline, and Chin.
              </figcaption>
            </motion.figure>
          </div>
        </div>
      </div>
    </section>
  );
}
