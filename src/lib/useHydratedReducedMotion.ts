'use client';

import { useEffect, useState } from 'react';

/**
 * Hydration-safe reduced-motion hook.
 * Always returns `false` on SSR and the initial client hydration pass so React
 * never emits hydration mismatches on devices with `prefers-reduced-motion: reduce`,
 * then syncs immediately and listens for live OS preference changes.
 */
export function useHydratedReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return reduced;
}
