import { Instagram, Youtube } from 'lucide-react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-[var(--background)] border-t border-[var(--border)] text-[var(--text)]">
      <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10 pt-12 sm:pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-9 lg:gap-12 items-start">
          {/* Brand monogram + wordmark */}
          <div className="md:col-span-4 flex items-center gap-4">
            <Link
              href="/"
              aria-label="Mirelle home"
              className="font-serif text-[48px] sm:text-[52px] leading-none tracking-[-0.04em] text-[var(--accent)] opacity-90"
            >
              M
            </Link>
            <div>
              <Link
                href="/"
                className="font-serif text-[22px] leading-tight tracking-[0.01em] text-[var(--text)] block"
              >
                Mirelle
              </Link>
              <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                Understand. Style. Be You.
              </p>
            </div>
          </div>

          {/* Three link columns compactly arranged on mobile */}
          <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-7 sm:gap-6">
            <div className="space-y-3">
              <h4 className="text-[12.5px] font-semibold text-[var(--text)]">
                Quick Links
              </h4>
              <ul className="space-y-2 text-[12.5px] text-[var(--text-secondary)]">
                <li>
                  <Link href="/detector" className="hover:text-[var(--text)] transition-colors">
                    Detector
                  </Link>
                </li>
                <li>
                  <Link href="/hairstyles" className="hover:text-[var(--text)] transition-colors">
                    Hairstyles
                  </Link>
                </li>
                <li>
                  <Link href="/glasses" className="hover:text-[var(--text)] transition-colors">
                    Glasses
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-[12.5px] font-semibold text-[var(--text)]">
                Resources
              </h4>
              <ul className="space-y-2 text-[12.5px] text-[var(--text-secondary)]">
                <li>
                  <Link href="/guides" className="hover:text-[var(--text)] transition-colors">
                    Guides
                  </Link>
                </li>
                <li>
                  <Link href="/try-on" className="hover:text-[var(--text)] transition-colors">
                    Try-On
                  </Link>
                </li>
                <li>
                  <Link href="/results" className="hover:text-[var(--text)] transition-colors">
                    My Results
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 col-span-2 sm:col-span-1">
              <h4 className="text-[12.5px] font-semibold text-[var(--text)]">
                Support
              </h4>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 sm:block sm:space-y-2 text-[12.5px] text-[var(--text-secondary)]">
                <li>
                  <Link href="/guides" className="hover:text-[var(--text)] transition-colors">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/#privacy-and-trust" className="hover:text-[var(--text)] transition-colors">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link href="/detector" className="hover:text-[var(--text)] transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Social circles */}
          <div className="md:col-span-2 flex md:justify-end items-center gap-3 sm:gap-2.5">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[var(--accent)]/20 text-[var(--accent-deep)] hover:bg-[var(--accent)] hover:text-[var(--cta-fg)] transition-colors"
            >
              <Instagram className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </a>
            <a
              href="https://youtube.com"
              target="_blank"
              rel="noreferrer"
              aria-label="YouTube"
              className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[var(--accent)]/20 text-[var(--accent-deep)] hover:bg-[var(--accent)] hover:text-[var(--cta-fg)] transition-colors"
            >
              <Youtube className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              aria-label="X"
              className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[var(--accent)]/20 text-[var(--accent-deep)] hover:bg-[var(--accent)] hover:text-[var(--cta-fg)] transition-colors text-[12px] font-semibold"
            >
              𝕏
            </a>
          </div>
        </div>

        <div className="mt-10 pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <p>© {new Date().getFullYear()} Mirelle. All rights reserved.</p>
          <p>Beauty through understanding.</p>
        </div>
      </div>
    </footer>
  );
}
