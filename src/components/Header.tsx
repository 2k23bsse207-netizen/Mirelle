'use client';

import { ArrowRight, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { label: 'Detector', href: '/detector' },
  { label: 'Face Shapes', href: '/guides' },
  { label: 'Hairstyles', href: '/hairstyles' },
  { label: 'Glasses', href: '/glasses' },
  { label: 'Try-On', href: '/try-on' },
] as const;

export function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 w-full bg-[#FAF9F6]/92 backdrop-blur-md transition-shadow duration-300 ${
        scrolled ? 'shadow-[0_6px_30px_-16px_rgba(36,37,34,0.14)]' : ''
      }`}
    >
      <div className="mx-auto max-w-[1360px] px-4 md:px-6 lg:px-10 h-[72px] flex items-center justify-between gap-4 lg:gap-8">
        {/* Wordmark */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="font-serif text-[28px] lg:text-[30px] tracking-[0.01em] text-[#242522] whitespace-nowrap shrink-0 leading-none"
        >
          Mirelle
        </Link>

        {/* Single-line luxury editorial navigation */}
        <nav
          className="hidden md:flex items-center gap-4 lg:gap-8"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative py-1.5 text-[13px] lg:text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors duration-200 ${
                  active
                    ? 'text-[#242522]'
                    : 'text-[#565752] hover:text-[#242522]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#B99A72] transition-transform duration-250 origin-left ${
                    active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Primary pill action */}
        <div className="flex items-center gap-2.5 lg:gap-3 shrink-0">
          <Link
            href="/detector"
            onClick={() => setMobileOpen(false)}
            className="hidden sm:inline-flex group btn-primary px-4 lg:px-5 py-2.5 text-[12.5px] lg:text-[13px] whitespace-nowrap shrink-0"
          >
            Analyze Photo
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#F3F0EA] text-[#242522] hover:bg-[#EAE5DC] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="md:hidden bg-[#FAF9F6] shadow-[0_18px_36px_-18px_rgba(36,37,34,0.16)] px-6 py-6 space-y-2 animate-fade-up"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-4 py-3 rounded-2xl font-serif text-[24px] leading-tight transition-colors ${
                  active
                    ? 'bg-[#242522] text-[#FAF9F6]'
                    : 'text-[#242522] hover:bg-[#F3F0EA]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/results"
            onClick={() => setMobileOpen(false)}
            className={`block px-4 py-3 rounded-2xl font-serif text-[24px] leading-tight transition-colors ${
              pathname === '/results'
                ? 'bg-[#242522] text-[#FAF9F6]'
                : 'text-[#242522] hover:bg-[#F3F0EA]'
            }`}
          >
            My Results
          </Link>
          <div className="pt-4">
            <Link
              href="/detector"
              onClick={() => setMobileOpen(false)}
              className="btn-primary w-full py-3.5 px-6 text-[13.5px]"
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
