'use client';

import { useRef, type KeyboardEvent } from 'react';
import type { StyleCategory } from '@/types/styling';

export const STYLE_CATEGORY_OPTIONS: Array<{ value: StyleCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'men', label: 'Men' },
  { value: 'women', label: 'Women' },
];

interface StyleCategoryFilterProps {
  value: StyleCategory;
  onChange: (value: StyleCategory) => void;
  ariaLabel?: string;
  showLabel?: boolean;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function StyleCategoryFilter({
  value,
  onChange,
  ariaLabel = 'Filter styles by Men, Women, or All',
  showLabel = false,
  label = 'Category',
  compact = false,
  className = '',
}: StyleCategoryFilterProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % STYLE_CATEGORY_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx =
        (idx - 1 + STYLE_CATEGORY_OPTIONS.length) % STYLE_CATEGORY_OPTIONS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = STYLE_CATEGORY_OPTIONS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      onChange(STYLE_CATEGORY_OPTIONS[nextIdx].value);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className={`inline-flex flex-wrap items-center gap-2.5 ${className}`}>
      {showLabel && (
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
          {label}
        </span>
      )}
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
      >
        {STYLE_CATEGORY_OPTIONS.map((option, idx) => {
          const active = value === option.value;
          return (
            <button
              key={option.value}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`rounded-full font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                compact
                  ? 'min-h-[36px] px-3.5 py-1.5 text-[12px]'
                  : 'min-h-[40px] px-4 sm:px-5 py-2 text-[13px]'
              } ${
                active
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-strong)]'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
