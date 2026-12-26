'use client';

import { Moon, Sun } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

type Theme = 'dark' | 'light';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>('dark');
  const buttonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const stored = localStorage.getItem('mirelle-theme');
    const next: Theme = stored === 'light' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const apply = () => {
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('mirelle-theme', next);
      setTheme(next);
    };

    const doc = document as ViewTransitionDocument;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!reduceMotion && doc.startViewTransition && rect) {
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );
      document.documentElement.style.setProperty('--theme-x', `${x}px`);
      document.documentElement.style.setProperty('--theme-y', `${y}px`);
      document.documentElement.style.setProperty('--theme-radius', `${endRadius}px`);
      doc.startViewTransition(apply);
    } else {
      apply();
    }
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggleTheme}
      className={`theme-toggle inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-[background-color,color,transform] duration-200 hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-95 cursor-pointer ${className}`}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      {theme === 'dark' ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
    </button>
  );
}
