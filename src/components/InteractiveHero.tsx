'use client';

import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion';

const EASE_CALM = [0.22, 1, 0.36, 1] as const;
const POSTER_SRC = '/videos/mirelle-hero-poster.jpg';
const VIDEO_WEBM_SRC = '/videos/mirelle-hero-demo.webm';
const VIDEO_MP4_SRC = '/videos/mirelle-hero-demo.mp4';

const HERO_FACTS = [
  { value: '478', label: 'Facial landmarks' },
  { value: '6', label: 'Face silhouettes' },
  { value: '100%', label: 'On-device privacy' },
] as const;

const HERO_CHAPTERS = [
  { num: '01', label: 'Scan', start: 0, seek: 1.85 },
  { num: '02', label: 'Measure', start: 4.25, seek: 5.65 },
  { num: '03', label: 'Result', start: 6.78, seek: 7.85 },
  { num: '04', label: 'Style', start: 8.95, seek: 9.85 },
] as const;

function chapterIndexForTime(time: number): number {
  for (let i = HERO_CHAPTERS.length - 1; i >= 0; i--) {
    if (time >= HERO_CHAPTERS[i].start) return i;
  }
  return 0;
}

export function InteractiveHero() {
  const prefersReducedMotion = useHydratedReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [inView, setInView] = useState(false);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);
  const [hasFrame, setHasFrame] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [activeChapter, setActiveChapter] = useState(1);

  // Sync active chapter directly with live demo video playback;
  // when reduced motion or poster fallback is active, reflect the poster frame (02 Measure).
  useEffect(() => {
    if (prefersReducedMotion || videoFailed || !hasFrame) {
      setActiveChapter(1);
    }
  }, [hasFrame, prefersReducedMotion, videoFailed]);

  const handleJumpToChapter = (idx: number) => {
    const video = videoRef.current;
    if (!video || !shouldLoadVideo || videoFailed || prefersReducedMotion) return;
    setActiveChapter(idx);
    video.currentTime = HERO_CHAPTERS[idx].seek;
  };

  // Track visibility without delaying initial poster paint.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Lazy-attach video sources after idle when visible and motion is allowed.
  useEffect(() => {
    if (shouldLoadVideo || videoFailed || !inView || prefersReducedMotion) return;

    let cancelled = false;
    const activate = () => {
      if (!cancelled) setShouldLoadVideo(true);
    };

    const idleWindow = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof idleWindow.requestIdleCallback === 'function') {
      const idleId = idleWindow.requestIdleCallback(activate, { timeout: 500 });
      return () => {
        cancelled = true;
        idleWindow.cancelIdleCallback?.(idleId);
      };
    }

    const timer = globalThis.setTimeout(activate, 160);
    return () => {
      cancelled = true;
      globalThis.clearTimeout(timer);
    };
  }, [inView, prefersReducedMotion, shouldLoadVideo, videoFailed]);

  // Keep muted looping video synchronized with visibility and reduced-motion preference.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldLoadVideo || videoFailed) return;

    if (!prefersReducedMotion && inView) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If autoplay is blocked by browser policy, poster remains cleanly displayed.
        });
      }
    } else {
      video.pause();
    }
  }, [inView, prefersReducedMotion, shouldLoadVideo, videoFailed]);

  return (
    <section
      aria-labelledby="hero-title"
      className="bg-[var(--background)] text-[var(--text)] border-b border-[var(--border)]/70"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6 sm:py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-7 lg:gap-8 xl:gap-10 items-stretch">
          {/* Left Editorial Column — structured top-to-bottom to align flush with video frame */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0.9, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: EASE_CALM }}
            className="lg:col-span-5 flex flex-col justify-between gap-7 lg:gap-6"
          >
            {/* Desktop top-left live analysis chapter rail synced with the demo video */}
            <div
              role="group"
              aria-label="Demonstration stages"
              className="hidden lg:flex items-center gap-5 xl:gap-6 pt-0.5"
            >
              {HERO_CHAPTERS.map((chapter, idx) => {
                const isActive = idx === activeChapter;
                return (
                  <button
                    key={chapter.num}
                    type="button"
                    onClick={() => handleJumpToChapter(idx)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`relative pb-2 flex items-baseline gap-1.5 text-[11px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] ${
                      prefersReducedMotion || !hasFrame ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      isActive
                        ? 'text-[var(--text)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    <span
                      className={`tabular-nums text-[10px] ${
                        isActive ? 'text-[var(--accent-deep)]' : 'text-[var(--text-muted)]/75'
                      }`}
                    >
                      {chapter.num}
                    </span>
                    <span>{chapter.label}</span>
                    {isActive && (
                      <motion.span
                        layoutId="hero-chapter-indicator"
                        transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: EASE_CALM }}
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-[var(--accent-deep)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-4 sm:space-y-5 lg:my-auto">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                Face Analysis &amp; Personal Styling
              </p>

              <h1
                id="hero-title"
                className="font-serif text-[clamp(2.1rem,8.4vw,3.25rem)] lg:text-[clamp(2.55rem,3.35vw,3.45rem)] leading-[1.05] tracking-[-0.02em] text-[var(--text)]"
              >
                <span className="block lg:whitespace-nowrap">Understand your face.</span>
                <span className="block lg:whitespace-nowrap text-[var(--accent-deep)]">
                  Discover your style.
                </span>
              </h1>

              <p className="text-[15px] sm:text-[16px] leading-[1.6] text-[var(--text-secondary)] max-w-[44ch]">
                Mirelle maps your facial proportions privately in your browser to recommend
                hairstyles, glasses, and grooming tailored to your natural structure.
              </p>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-1">
                <Link
                  href="/detector"
                  className="group btn-primary min-h-[46px] sm:min-h-[48px] justify-center whitespace-nowrap px-6 sm:px-7 py-2.5 sm:py-3 text-[13.5px] sm:text-[14px]"
                >
                  Analyze My Face
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>

                <Link
                  href="#recommendations"
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap text-[13.5px] sm:text-[14px] font-medium text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-[6px] transition-colors hover:text-[var(--accent-deep)] hover:decoration-[var(--accent)]"
                >
                  Explore Styles
                </Link>
              </div>
            </div>

            {/* Quiet bottom structural grid anchored flush with video panel */}
            <div className="border-t border-[var(--border)] pt-4 sm:pt-5">
              <dl className="grid grid-cols-3 gap-3 sm:gap-4">
                {HERO_FACTS.map((fact) => (
                  <div key={fact.label} className="space-y-0.5">
                    <dt className="text-[11px] sm:text-[11.5px] text-[var(--text-muted)] leading-snug">
                      {fact.label}
                    </dt>
                    <dd className="font-serif text-[22px] sm:text-[26px] leading-none tracking-[-0.01em] text-[var(--text)] tabular-nums">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] sm:text-[12px] text-[var(--text-muted)]">
                <span className="whitespace-nowrap">No photo upload</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">No account required</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">Instant results</span>
              </p>
            </div>
          </motion.div>

          {/* Right Product-Demonstration Video Panel — uninterrupted, zero controls */}
          <motion.div
            ref={containerRef}
            initial={prefersReducedMotion ? false : { opacity: 0.94, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: EASE_CALM, delay: 0.04 }}
            className="lg:col-span-7 flex flex-col justify-between"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] sm:rounded-[20px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--plate-shadow)]">
              {/* Immediate eager poster paint — guarantees crisp LCP & clean reduced-motion state */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={POSTER_SRC}
                alt="Mirelle face analysis demonstration showing a male studio portrait mapped with 478 MediaPipe facial landmarks, measured facial proportions, Square and Oval shape estimate, and ranked eyewear and hairstyle recommendations"
                width={960}
                height={720}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="absolute inset-0 h-full w-full object-cover"
              />

              {/* Silent looping product demonstration (WebM VP9 primary, MP4 H.264 fallback) */}
              {shouldLoadVideo && !videoFailed && !prefersReducedMotion && (
                <video
                  ref={videoRef}
                  poster={POSTER_SRC}
                  muted
                  loop
                  playsInline
                  autoPlay
                  preload="metadata"
                  aria-label="Product demonstration video: front-facing male studio portrait mapped with 478 real MediaPipe landmarks, measured facial ratios, Square primary shape estimate with borderline 24/100 confidence, and matching eyewear and hairstyle recommendations"
                  onLoadedData={() => setHasFrame(true)}
                  onPlaying={(e) => {
                    setHasFrame(true);
                    const next = chapterIndexForTime(e.currentTarget.currentTime);
                    setActiveChapter((prev) => (prev === next ? prev : next));
                  }}
                  onTimeUpdate={(e) => {
                    const next = chapterIndexForTime(e.currentTarget.currentTime);
                    setActiveChapter((prev) => (prev === next ? prev : next));
                  }}
                  onError={() => {
                    setVideoFailed(true);
                    setHasFrame(false);
                  }}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                    hasFrame ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <source src={VIDEO_WEBM_SRC} type="video/webm" />
                  <source src={VIDEO_MP4_SRC} type="video/mp4" />
                </video>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
