'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import { useRef, useState, type KeyboardEvent } from 'react';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

type PrivacyStepId = 'on-device' | 'control' | 'try-on';

interface PrivacyStep {
  id: PrivacyStepId;
  index: string;
  title: string;
  summary: string;
  detail: string;
}

const PRIVACY_STEPS: readonly PrivacyStep[] = [
  {
    id: 'on-device',
    index: '01',
    title: 'On-device Analysis',
    summary: 'Analysis happens privately on your device.',
    detail:
      'Your face analysis runs privately on your device, and your photo is not uploaded for face analysis.',
  },
  {
    id: 'control',
    index: '02',
    title: 'Your Control',
    summary: 'Replace or remove your photo anytime.',
    detail:
      'You can replace or remove your photo whenever you like. It stays only while you use this page and clears automatically when you close or refresh—no saved profile or photo library is created.',
  },
  {
    id: 'try-on',
    index: '03',
    title: 'Optional Virtual Try-On',
    summary: 'Explicit consent before any external preview.',
    detail:
      'Virtual Try-On is completely optional. Only after you give explicit consent inside the Try-On studio does Mirelle send your selected photo to Google Gemini to create a preview.',
  },
] as const;

const BEFORE_SRC = '/images/detector_framing_example_1797877640807.jpg';
const AFTER_SRC = '/editorial/privacy_tryon_after_eyewear_1798109398304.jpg';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function HomePrivacyInteractive() {
  const [activeId, setActiveId] = useState<PrivacyStepId>('on-device');
  const [hasSwitched, setHasSwitched] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prefersReducedMotion = useReducedMotion();

  const activeStep = PRIVACY_STEPS.find((s) => s.id === activeId) ?? PRIVACY_STEPS[0];

  const scrollPanelIntoViewIfNeeded = () => {
    // Only assist scrolling in the stacked layout (< lg) where tabs sit beneath the visual
    if (typeof window === 'undefined' || !window.matchMedia('(max-width: 1023px)').matches) {
      return;
    }
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const headerOffset = 88; // 72px sticky header + 16px breathing room
    if (rect.top < headerOffset || rect.bottom > window.innerHeight) {
      const targetY = Math.max(0, window.scrollY + rect.top - headerOffset);
      window.scrollTo({
        top: targetY,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    }
  };

  const selectStep = (nextId: PrivacyStepId) => {
    setHasSwitched(true);
    setActiveId(nextId);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        scrollPanelIntoViewIfNeeded();
      });
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = PRIVACY_STEPS.length;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % count;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + count) % count;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = count - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      selectStep(PRIVACY_STEPS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus({ preventScroll: true });
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-3 max-w-xl">
          <p className="text-[12px] font-medium tracking-[0.06em] text-[#7A6142]">
            Privacy &amp; trust
          </p>
          <h2 className="font-serif text-[clamp(2.2rem,3.6vw,3.1rem)] leading-[1.06] text-[#242522] text-balance">
            Built for quiet trust, with clear boundaries.
          </h2>
        </div>
        <p className="text-[14.5px] leading-[1.65] text-[#565752] max-w-sm">
          Choose each principle to understand how your photo is handled at every stage.
        </p>
      </div>

      {/* Balanced two-column composition: distinct editorial visual stage + 3 selectable steps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Main visual stage — genuinely distinct artwork & presentation per step, zero fake controls */}
        <div className="lg:col-span-6">
          <div
            ref={panelRef}
            id="privacy-step-panel"
            role="tabpanel"
            aria-labelledby={`privacy-tab-${activeStep.id}`}
            className="scroll-mt-[88px] overflow-hidden rounded-[22px] bg-[#FAF9F6] border border-[#E2DBD0]"
          >
            {/* STEP 01: Front-facing editorial portrait with delicate bronze facial landmark lines */}
            {activeStep.id === 'on-device' && (
              <motion.div
                key="stage-on-device"
                initial={hasSwitched && !prefersReducedMotion ? { opacity: 0.78, y: 4 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_OUT }}
                className="flex flex-col"
              >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E2D8] bg-[#F7F4EE]">
                    <span className="text-[11.5px] font-medium text-[#242522] tracking-[0.01em]">
                      Private on-device analysis
                    </span>
                    <span className="text-[11.5px] text-[#7A6142]">
                      No photo upload
                    </span>
                  </div>

                  <div className="relative aspect-[4/3] bg-[#E9E4DC] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={EDITORIAL_PLATES.privacyStill.src}
                      alt={EDITORIAL_PLATES.privacyStill.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      style={{ objectPosition: EDITORIAL_PLATES.privacyStill.objectPosition }}
                    />
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#E8E2D8] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#565752]">
                    <span className="font-medium text-[#242522]">Face analysis stays on your device</span>
                    <span className="text-[#7A6142]">Photo is not uploaded for analysis</span>
                  </div>
                </motion.div>
              )}

            {/* STEP 02: Editorial portrait review illustrating personal photo control & privacy */}
            {activeStep.id === 'control' && (
              <motion.div
                key="stage-control"
                initial={hasSwitched && !prefersReducedMotion ? { opacity: 0.78, y: 4 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_OUT }}
                className="flex flex-col"
              >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E2D8] bg-[#F7F4EE]">
                    <span className="text-[11.5px] font-medium text-[#242522] tracking-[0.01em]">
                      Your photo, your choice
                    </span>
                    <span className="text-[11.5px] text-[#7A6142]">
                      Replace or remove anytime
                    </span>
                  </div>

                  <div className="relative aspect-[4/3] bg-[#EAE5DC] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={EDITORIAL_PLATES.privacyMemory.src}
                      alt={EDITORIAL_PLATES.privacyMemory.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      style={{ objectPosition: EDITORIAL_PLATES.privacyMemory.objectPosition }}
                    />
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#E8E2D8] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#565752]">
                    <span className="font-medium text-[#242522]">No saved profile or photo library</span>
                    <span className="text-[#7A6142]">Cleared on close or refresh</span>
                  </div>
                </motion.div>
              )}

            {/* STEP 03: Pixel-aligned Before/After eyewear preview with clear consent-gate explanation */}
            {activeStep.id === 'try-on' && (
              <motion.div
                key="stage-try-on"
                initial={hasSwitched && !prefersReducedMotion ? { opacity: 0.78, y: 4 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_OUT }}
                className="flex flex-col"
              >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E2D8] bg-[#F7F4EE]">
                    <span className="text-[11.5px] font-medium text-[#242522] tracking-[0.01em]">
                      Before / After styling preview
                    </span>
                    <span className="text-[11.5px] text-[#7A6142]">
                      Optional · Google Gemini
                    </span>
                  </div>

                  <div className="relative aspect-[4/3] bg-[#E6DFD5] overflow-hidden select-none">
                    {/* Original portrait */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={BEFORE_SRC}
                      alt="Original portrait before optional Virtual Try-On preview"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />

                    {/* Styled eyewear preview */}
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={AFTER_SRC}
                        alt="Sample Virtual Try-On preview showing slim tortoiseshell-bronze optical frames on the same portrait"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Crisp vertical divider handle lowered to neck level so eyes and frames stay clear */}
                    <div
                      aria-hidden="true"
                      style={{ left: `${splitPct}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 w-[1.5px] bg-[#FAF9F6]"
                    >
                      <span className="absolute top-[74%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#242522] text-[#FAF9F6] border border-[#FAF9F6]/85 flex items-center justify-center shadow-sm">
                        <SlidersHorizontal className="w-4 h-4" />
                      </span>
                    </div>

                    {/* Accessible keyboard & touch comparison slider */}
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={splitPct}
                      aria-label="Compare original portrait and sample eyewear preview"
                      onChange={(e) => setSplitPct(Number(e.target.value))}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                    />

                    <span className="pointer-events-none absolute bottom-3 left-3 text-[11px] font-medium text-[#242522] bg-[#FAF9F6]/90 px-2.5 py-1 rounded-sm">
                      Before
                    </span>
                    <span className="pointer-events-none absolute bottom-3 right-3 text-[11px] font-medium text-[#FAF9F6] bg-[#242522]/85 px-2.5 py-1 rounded-sm">
                      After preview
                    </span>
                  </div>

                  {/* Calm factual consent-gate explanation (no fake interactive checkbox) */}
                  <div className="px-5 py-3.5 border-t border-[#E8E2D8] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#565752]">
                    <span className="font-medium text-[#242522]">Only sent after explicit consent</span>
                    <span className="text-[#7A6142]">One selected photo per request</span>
                  </div>
                </motion.div>
              )}
          </div>
        </div>

        {/* Right column: Three selectable editorial steps */}
        <div
          role="tablist"
          aria-label="Privacy and data control steps"
          className="lg:col-span-6 flex flex-col divide-y divide-[#DFD8CD] border-t border-b border-[#DFD8CD]"
        >
          {PRIVACY_STEPS.map((step, idx) => {
            const isActive = step.id === activeId;
            return (
              <button
                key={step.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`privacy-tab-${step.id}`}
                aria-selected={isActive}
                aria-controls="privacy-step-panel"
                onClick={() => selectStep(step.id)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={`group w-full text-left py-6 px-3 sm:px-4 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#242522] ${
                  isActive ? 'bg-[#EAE5DC]/65' : 'hover:bg-[#EAE5DC]/30'
                }`}
              >
                <div className="flex items-start gap-4">
                  <span
                    className={`w-8 h-8 shrink-0 rounded-full border text-[11.5px] font-semibold tabular-nums flex items-center justify-center transition-colors duration-200 ${
                      isActive
                        ? 'bg-[#242522] border-[#242522] text-[#FAF9F6]'
                        : 'bg-[#FAF9F6] border-[#D6CEC1] text-[#6C6D67] group-hover:border-[#B99A72] group-hover:text-[#242522]'
                    }`}
                  >
                    {step.index}
                  </span>

                  <div className="space-y-1.5 flex-1">
                    <h3
                      className={`font-serif text-[25px] leading-tight transition-colors duration-200 ${
                        isActive ? 'text-[#242522]' : 'text-[#565752] group-hover:text-[#242522]'
                      }`}
                    >
                      {step.title}
                    </h3>
                    <p className="text-[13.5px] font-medium text-[#7A6142]">
                      {step.summary}
                    </p>
                    {isActive && (
                      <motion.p
                        initial={hasSwitched && !prefersReducedMotion ? { opacity: 0, y: 4 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_OUT }}
                        className="text-[14px] leading-[1.64] text-[#565752] pt-1"
                      >
                        {step.detail}
                      </motion.p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
