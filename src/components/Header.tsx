'use client';

import { ArrowRight, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ThemeToggle } from '@/components/ThemeToggle';

const NAV_ITEMS = [
  { label: 'Detector', href: '/detector' },
  { label: 'Hairstyles', href: '/hairstyles' },
  { label: 'Glasses', href: '/glasses' },
  { label: 'Guides', href: '/guides' },
  { label: 'Try-On', href: '/try-on' },
] as const;

export function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={`sticky top-0 z-40 w-full backdrop-blur-md transition-[background-color,box-shadow] duration-300 ${
        scrolled
          ? 'bg-[var(--header-bg)] shadow-[var(--header-shadow)]'
          : 'bg-[var(--background)]/80 border-b border-[var(--border)]/60'
      }`}
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10 h-[72px] flex items-center justify-between gap-3 lg:gap-8">
        {/* M Monogram + Mirelle Wordmark */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="inline-flex items-baseline gap-2.5 whitespace-nowrap shrink-0 leading-none group"
        >
          <span
            aria-hidden="true"
            className="font-serif text-[30px] leading-none tracking-[-0.04em] text-[var(--accent)] transition-opacity group-hover:opacity-85"
          >
            M
          </span>
          <span className="font-serif text-[23px] tracking-[0.01em] text-[var(--text)]">
            Mirelle
          </span>
        </Link>

        {/* Centered editorial navigation */}
        <nav
          className="hidden md:flex items-center gap-6 lg:gap-8"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-200 ${
                  active
                    ? 'text-[var(--text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[var(--accent)] transition-transform duration-250 origin-left ${
                    active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Right: pill CTA + theme toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/detector"
            onClick={() => setMobileOpen(false)}
            className="hidden sm:inline-flex group btn-primary btn-header-pill px-4 lg:px-5 py-2 text-[12.5px] whitespace-nowrap shrink-0"
          >
            Analyze Photo
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <ThemeToggle className="!h-10 !w-10" />

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="md:hidden bg-[var(--background)] border-t border-[var(--border)] px-4 sm:px-6 py-5 space-y-1.5 animate-fade-up"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-4 py-2.5 rounded-xl font-serif text-[22px] leading-tight transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                    : 'text-[var(--text)] hover:bg-[var(--surface)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/results"
            onClick={() => setMobileOpen(false)}
            className={`block px-4 py-2.5 rounded-xl font-serif text-[22px] leading-tight transition-colors ${
              pathname === '/results'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                : 'text-[var(--text)] hover:bg-[var(--surface)]'
            }`}
          >
            My Results
          </Link>
          <div className="pt-3">
            <Link
              href="/detector"
              onClick={() => setMobileOpen(false)}
              className="btn-primary btn-header-pill w-full py-3 px-6 text-[13.5px]"
            >
              Analyze Photo
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
