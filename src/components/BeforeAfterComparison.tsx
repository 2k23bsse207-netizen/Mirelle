'use client';

import { Columns2, MoveHorizontal, SplitSquareHorizontal } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

interface BeforeAfterComparisonProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  altBefore?: string;
  altAfter?: string;
  aspectClassName?: string;
  sideBySideAspectClassName?: string;
}

type ViewMode = 'slider' | 'side-by-side';

export function BeforeAfterComparison({
  beforeUrl,
  afterUrl,
  beforeLabel = 'Original',
  afterLabel = 'Preview',
  altBefore = 'Original portrait before virtual try-on',
  altAfter = 'Generated virtual try-on preview portrait',
  aspectClassName = 'aspect-[4/5] sm:aspect-[4/4.6]',
  sideBySideAspectClassName = 'aspect-[4/5]',
}: BeforeAfterComparisonProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('slider');
  const [splitPct, setSplitPct] = useState(50);
  const draggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.min(96, Math.max(4, Math.round(raw * 10) / 10)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSplitPct((prev) => Math.max(4, prev - 5));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSplitPct((prev) => Math.min(96, prev + 5));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSplitPct(4);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSplitPct(96);
    }
  };

  return (
    <div className="space-y-3">
      {/* Mode toggle bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] p-1"
          role="group"
          aria-label="Comparison view mode"
        >
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            aria-pressed={viewMode === 'slider'}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
              viewMode === 'slider'
                ? 'bg-[var(--text)] text-[var(--background)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            }`}
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" />
            Slider
          </button>
          <button
            type="button"
            onClick={() => setViewMode('side-by-side')}
            aria-pressed={viewMode === 'side-by-side'}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
              viewMode === 'side-by-side'
                ? 'bg-[var(--text)] text-[var(--background)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            Side by side
          </button>
        </div>

        {viewMode === 'slider' && (
          <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-muted)]">
            <button
              type="button"
              onClick={() => setSplitPct(4)}
              className="hover:text-[var(--text)] underline-offset-2 hover:underline cursor-pointer"
            >
              Show preview
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setSplitPct(50)}
              className="hover:text-[var(--text)] underline-offset-2 hover:underline cursor-pointer"
            >
              50/50
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setSplitPct(96)}
              className="hover:text-[var(--text)] underline-offset-2 hover:underline cursor-pointer"
            >
              Show original
            </button>
          </div>
        )}
      </div>

      {viewMode === 'slider' ? (
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative w-full ${aspectClassName} rounded-[24px] overflow-hidden bg-[var(--surface)] select-none touch-none cursor-ew-resize shadow-[var(--plate-shadow)]`}
        >
          {/* After (full base layer) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={afterUrl}
            alt={altAfter}
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />

          {/* Before (clipped overlay) */}
          <div
            className="absolute inset-0 overflow-hidden pointer-events-none"
            style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={beforeUrl}
              alt={altBefore}
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
          </div>

          {/* Labels */}
          <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[var(--photo-scrim)] backdrop-blur-sm text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--photo-overlay-ink)] pointer-events-none">
            {beforeLabel}
          </span>
          <span className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[var(--background)]/88 backdrop-blur-sm text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text)] pointer-events-none">
            {afterLabel}
          </span>

          {/* Divider line & draggable handle */}
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-[var(--background)] shadow-[0_0_12px_rgba(0,0,0,0.48)] pointer-events-none"
            style={{ left: `${splitPct}%` }}
          />
          <div
            role="slider"
            tabIndex={0}
            aria-label="Drag to compare original portrait and virtual try-on preview"
            aria-valuemin={4}
            aria-valuemax={96}
            aria-valuenow={Math.round(splitPct)}
            onKeyDown={handleKeyDown}
            style={{ left: `${splitPct}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[var(--background)] text-[var(--text)] shadow-[0_8px_24px_rgba(0,0,0,0.35)] border border-[var(--accent)]/60 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <figure className={`relative rounded-[24px] overflow-hidden bg-[var(--surface)] ${sideBySideAspectClassName}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={beforeUrl} alt={altBefore} className="w-full h-full object-cover" />
            <figcaption className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[var(--photo-scrim)] backdrop-blur-sm text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--photo-overlay-ink)]">
              {beforeLabel}
            </figcaption>
          </figure>
          <figure className={`relative rounded-[24px] overflow-hidden bg-[var(--surface)] ${sideBySideAspectClassName}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={afterUrl} alt={altAfter} className="w-full h-full object-cover" />
            <figcaption className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[var(--background)]/90 backdrop-blur-sm text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text)]">
              {afterLabel}
            </figcaption>
          </figure>
        </div>
      )}
    </div>
  );
}
