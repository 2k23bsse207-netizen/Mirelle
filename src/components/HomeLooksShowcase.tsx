'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BeforeAfterComparison } from '@/components/BeforeAfterComparison';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { BEARD_MEDIA, HAIRSTYLE_MEDIA } from '@/data/catalogMedia';

type LookCategory = 'glasses' | 'hairstyles' | 'grooming';

const LOOK_TABS: readonly { id: LookCategory; label: string }[] = [
  { id: 'glasses', label: 'Glasses' },
  { id: 'hairstyles', label: 'Hairstyles' },
  { id: 'grooming', label: 'Beard & Grooming' },
] as const;

const HAIR_EXAMPLES = [
  {
    id: 'textured-side-crop',
    title: 'Textured Side Crop',
    note: 'Short tapered sides with subtle front lift for clean vertical structure.',
    media: HAIRSTYLE_MEDIA['textured-side-crop'],
  },
  {
    id: 'french-textured-crop',
    title: 'French Textured Crop',
    note: 'Tapered temples paired with a choppy blunt fringe to balance forehead height.',
    media: HAIRSTYLE_MEDIA['french-textured-crop'],
  },
  {
    id: 'modern-quiff-part',
    title: 'Modern Quiff Part',
    note: 'Soft upward crown volume that adds poise and length to structured jawlines.',
    media: HAIRSTYLE_MEDIA['modern-quiff-part'],
  },
] as const;

const BEARD_EXAMPLES = [
  {
    id: 'short-boxed-stubble',
    title: 'Short Boxed Stubble',
    note: 'Light uniform trim that traces natural bone structure without extra bulk.',
    media: BEARD_MEDIA['short-boxed-stubble'],
  },
  {
    id: 'angular-tailored-beard',
    title: 'Angular Tailored Beard',
    note: 'Slimmer cheeks and modest chin length add clean vertical definition.',
    media: BEARD_MEDIA['angular-tailored-beard'],
  },
  {
    id: 'side-balanced-trim',
    title: 'Side-Balanced Trim',
    note: 'Even cheeks and a squared base soften taller vertical proportions.',
    media: BEARD_MEDIA['side-balanced-trim'],
  },
] as const;

export function HomeLooksShowcase() {
  const [activeTab, setActiveTab] = useState<LookCategory>('glasses');

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-2.5 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
            Preview &amp; Compare
          </p>
          <h2 className="font-serif text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.08] text-[var(--text)]">
            One face, multiple looks.
          </h2>
        </div>

        <div
          className="inline-flex self-start md:self-auto items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
          role="tablist"
          aria-label="Explore styling preview categories"
        >
          {LOOK_TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-look-tab={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] rounded-full px-4 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'glasses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <BeforeAfterComparison
              beforeUrl="/images/male_hero_frontal.jpg"
              afterUrl="/images/male_hero_with_glasses.jpg"
              beforeLabel="Before"
              afterLabel="With Glasses"
              altBefore="Front-facing male studio portrait without glasses"
              altAfter="Exact same male studio portrait wearing slim tortoiseshell optical frames"
              aspectClassName="aspect-[4/3]"
              sideBySideAspectClassName="aspect-[4/3]"
            />
          </div>

          <div className="lg:col-span-6 space-y-5 max-w-[460px]">
            <h3 className="font-serif text-[clamp(1.65rem,2.6vw,2.2rem)] leading-[1.15] text-[var(--text)]">
              Compare frames side by side before you commit.
            </h3>
            <p className="text-[14.5px] leading-[1.65] text-[var(--text-secondary)]">
              Drag the divider to see how slim tortoiseshell frames shift eye focus and balance midface width on the exact same studio portrait.
            </p>
            <p className="text-[12.5px] leading-[1.55] text-[var(--text-muted)]">
              Virtual Try-On is optional and only runs in the studio after your explicit consent.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/try-on?category=eyewear"
                className="group btn-primary min-h-[46px] whitespace-nowrap px-6 py-2.5 text-[13.5px]"
              >
                Open Try-On Studio
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/glasses?tab=eyewear"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap text-[13.5px] font-medium text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-[6px] hover:text-[var(--accent-deep)] hover:decoration-[var(--accent)] transition-colors"
              >
                Browse eyewear catalogue
              </Link>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'hairstyles' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7">
            {HAIR_EXAMPLES.map((item) => (
              <article
                key={item.id}
                className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-card)]"
              >
                <div className="aspect-[4/5] overflow-hidden bg-[var(--surface-strong)]">
                  <CatalogPhoto media={item.media} className="h-full w-full" />
                </div>
                <div className="p-5 space-y-1.5">
                  <h3 className="font-serif text-[21px] leading-snug text-[var(--text)]">
                    {item.title}
                  </h3>
                  <p className="text-[13.5px] leading-[1.6] text-[var(--text-secondary)]">
                    {item.note}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <p className="text-[12.5px] text-[var(--text-muted)]">
              Curated catalogue examples — open Virtual Try-On to preview styles on your own portrait.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/hairstyles"
                className="group inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] transition-colors"
              >
                Browse all hairstyles
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/try-on?category=hairstyle"
                className="btn-secondary min-h-[42px] px-5 py-2 text-[13px] whitespace-nowrap"
              >
                Try hairstyles
              </Link>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'grooming' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7">
            {BEARD_EXAMPLES.map((item) => (
              <article
                key={item.id}
                className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-card)]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[var(--surface-strong)]">
                  <CatalogPhoto media={item.media} className="h-full w-full" />
                </div>
                <div className="p-5 space-y-1.5">
                  <h3 className="font-serif text-[21px] leading-snug text-[var(--text)]">
                    {item.title}
                  </h3>
                  <p className="text-[13.5px] leading-[1.6] text-[var(--text-secondary)]">
                    {item.note}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <p className="text-[12.5px] text-[var(--text-muted)]">
              Curated grooming examples — open Virtual Try-On to explore beard styles on your own photo.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/glasses?tab=beards"
                className="group inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] transition-colors"
              >
                Browse grooming guide
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/try-on?category=beard"
                className="btn-secondary min-h-[42px] px-5 py-2 text-[13px] whitespace-nowrap"
              >
                Try beard styles
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
