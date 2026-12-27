'use client';

import { useState } from 'react';
import type { CatalogMediaEntry } from '@/data/catalogMedia';

interface CatalogPhotoProps {
  media: CatalogMediaEntry;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  sizes?: string;
}

export function CatalogPhoto({
  media,
  className = '',
  imgClassName = '',
  priority = false,
}: CatalogPhotoProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[var(--surface-strong)] ${className}`}>
      {!failed ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={media.src}
          alt={media.alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ objectPosition: media.objectPosition ?? '50% 25%' }}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center p-4 text-center text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]"
          role="img"
          aria-label={media.alt}
        >
          Studio Plate
        </div>
      )}
    </div>
  );
}
