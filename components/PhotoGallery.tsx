"use client";

import { useState } from "react";
import { ImageOff, LayoutGrid } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/translations';
import { homeCopy } from '@/lib/homeCopy';
import { track } from '@/lib/analytics';

interface PhotoGalleryProps {
  images: string[];
  alt?: string;
  sourceUrl?: string;
  onShowAll?: () => void;
  onImageClick?: (index: number) => void;
}

/** Desktop grid shape for 1 to 5 photos: no empty placeholder tiles. */
const DESKTOP_GRID: Record<number, { grid: string; tile: (i: number) => string }> = {
  1: { grid: 'grid-cols-1', tile: () => '' },
  2: { grid: 'grid-cols-2', tile: () => '' },
  3: { grid: 'grid-cols-3 grid-rows-2', tile: i => (i === 0 ? 'col-span-2 row-span-2' : '') },
  4: { grid: 'grid-cols-3 grid-rows-3', tile: i => (i === 0 ? 'col-span-2 row-span-3' : '') },
  5: { grid: 'grid-cols-4 grid-rows-2', tile: i => (i === 0 ? 'col-span-2 row-span-2' : '') },
};

export default function PhotoGallery({ images, alt: altProp, sourceUrl, onShowAll, onImageClick }: PhotoGalleryProps) {
  const { language } = useLanguage();
  const t = translations[language];
  const copy = homeCopy(language);
  const alt = altProp ?? copy.photoGallery;
  const [failed, setFailed] = useState<Set<string>>(new Set());

  const working = images.map((src, index) => ({ src, index })).filter(p => !failed.has(p.src));
  const total = working.length;
  const open = (index: number) => (onImageClick ? onImageClick(index) : onShowAll?.());
  const markFailed = (src: string) => setFailed(prev => new Set(prev).add(src));

  if (total === 0) {
    return (
      <div className="flex h-60 flex-col items-center justify-center gap-3 rounded-2xl bg-brand-50 text-brand-700 md:h-[400px]">
        <ImageOff className="h-10 w-10" strokeWidth={1.5} aria-hidden="true" />
        {sourceUrl ? (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('source_post_click', { surface: 'detail_gallery' })}
            className="flex min-h-11 items-center rounded-full border border-line-strong bg-white px-4 text-sm font-semibold text-ink"
          >
            {copy.viewOnFacebook}
          </a>
        ) : (
          <span className="text-sm font-medium text-ink-soft">{copy.photosUnavailable}</span>
        )}
      </div>
    );
  }

  const shown = working.slice(0, 5);
  const layout = DESKTOP_GRID[shown.length];
  const tileBtn = 'relative block overflow-hidden rounded-xl bg-brand-50';
  const img = (src: string, n: number, cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`${alt}, ${copy.photoAlt(n)}`}
      className={cls}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => markFailed(src)}
    />
  );
  const showAll = total > 1 && onShowAll && (
    <button
      type="button"
      onClick={onShowAll}
      className="absolute bottom-3 end-3 z-10 flex min-h-11 items-center gap-1.5 rounded-[10px] bg-white px-3 text-sm font-semibold text-ink shadow-[0_2px_8px_rgba(0,0,0,0.15)]"
    >
      <LayoutGrid className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      {t.showAllPhotos}
    </button>
  );

  return (
    <div className="relative">
      {/* Desktop: grid sized to the photos we actually have */}
      <div className={`hidden h-[400px] gap-2 md:grid ${layout.grid}`}>
        {shown.map((p, i) => (
          <button
            key={p.src}
            type="button"
            onClick={() => open(p.index)}
            aria-label={copy.showPhoto(i + 1, total)}
            className={`${tileBtn} ${layout.tile(i)}`}
          >
            {img(p.src, i + 1, 'absolute inset-0 h-full w-full object-cover transition-opacity duration-200 hover:opacity-90')}
          </button>
        ))}
      </div>

      {/* Mobile: swipe strip; one photo fills the width */}
      <div className="scrollbar-hide -mx-4 flex scroll-px-4 snap-x snap-mandatory gap-2 overflow-x-auto px-4 md:hidden">
        {working.map((p, i) => (
          <button
            key={p.src}
            type="button"
            onClick={() => open(p.index)}
            aria-label={copy.showPhoto(i + 1, total)}
            className={`${tileBtn} h-60 shrink-0 snap-start ${total === 1 ? 'w-full' : 'w-[85%]'}`}
          >
            {img(p.src, i + 1, 'absolute inset-0 h-full w-full object-cover')}
          </button>
        ))}
      </div>

      {showAll}
    </div>
  );
}
