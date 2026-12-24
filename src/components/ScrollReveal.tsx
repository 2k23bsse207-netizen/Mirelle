'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Progressive-enhancement scroll settle wrapper.
 * Animates only compositor properties (opacity, transform), stays visible on SSR
 * and initial paint so nothing can be stranded invisible, and honors
 * prefers-reduced-motion.
 */
export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'visible' | 'pending'>('visible');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setPhase('visible');
      return;
    }

    const reveal = () => setPhase('visible');

    const isNearOrAboveViewport = () => {
      const rect = el.getBoundingClientRect();
      const viewHeight = window.innerHeight || document.documentElement.clientHeight;
      return rect.top <= viewHeight + 60;
    };

    if (isNearOrAboveViewport()) {
      reveal();
      return;
    }

    setPhase('pending');

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            reveal();
            observer?.disconnect();
          }
        },
        { threshold: 0, rootMargin: '60px 0px -24px 0px' }
      );
      observer.observe(el);
    }

    const handleScrollOrResize = () => {
      if (isNearOrAboveViewport()) {
        reveal();
        observer?.disconnect();
      }
    };

    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    const safetyTimer = window.setTimeout(() => {
      reveal();
      observer?.disconnect();
    }, 1200);

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
      window.clearTimeout(safetyTimer);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: phase === 'visible' ? `${delayMs}ms` : '0ms' }}
      className={`transition-[opacity,transform] duration-600 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0 ${
        phase === 'visible'
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-5'
      } ${className}`}
    >
      {children}
    </div>
  );
}
