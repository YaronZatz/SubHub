'use client';

import React, { useState } from 'react';
import { seaCopy } from '@/lib/seaCopy';

// Listing photos (design/Listing): one large photo, then up to three beside it.
// Phones stack them: one large, one wide, two side by side. Every photo opens
// the full-screen viewer. No usable photo: a plain soft panel with the area
// name, never a stock photo.

const PHOTO = 'block h-full w-full object-cover [filter:saturate(.84)_contrast(.97)]';

function Tile({ src, label, onOpen, className = '', position }: {
  src: string; label: string; onOpen: () => void; className?: string; position?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className={`group relative min-h-0 min-w-0 overflow-hidden bg-soft focus-visible:outline-offset-[-3px] ${className}`}
    >
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailed(true)}
          className={`${PHOTO} transition-opacity duration-200 group-hover:opacity-90 motion-reduce:transition-none`}
          style={position ? { objectPosition: position } : undefined}
        />
      )}
    </button>
  );
}

export default function ListingGallery({ images, title, area, language, onOpen }: {
  images: string[];
  title: string;
  area: string;
  language: string;
  onOpen: (index: number) => void;
}) {
  const c = seaCopy(language);
  const n = images.length;
  const label = (i: number) => c.photoOf(title, i + 1);

  if (n === 0) {
    return (
      <div className="mx-[clamp(12px,4vw,56px)] flex h-[clamp(220px,32vw,400px)] items-end rounded-panel bg-soft p-[clamp(20px,3vw,36px)]">
        <span className="font-display text-[clamp(30px,4vw,48px)] leading-tight text-ink">{area}</span>
      </div>
    );
  }

  const side = images.slice(1, 4);
  const more = n > 4 && (
    <button
      type="button"
      onClick={() => onOpen(0)}
      className="absolute bottom-4 end-4 inline-flex min-h-11 items-center rounded-control border border-ink bg-white px-4 text-base font-semibold text-ink transition-colors duration-150 hover:bg-soft motion-reduce:transition-none"
    >
      {c.allPhotos(n)}
    </button>
  );

  return (
    <div className="relative mx-[clamp(12px,4vw,56px)]">
      {/* Phone: stacked */}
      <div className="flex flex-col gap-2 overflow-hidden rounded-panel md:hidden">
        <Tile src={images[0]} label={label(0)} onOpen={() => onOpen(0)} className="h-[min(92vw,420px)]" />
        {side[0] && <Tile src={side[0]} label={label(1)} onOpen={() => onOpen(1)} className="h-[min(58vw,260px)]" />}
        {side.length > 1 && (
          <div className="grid h-[min(40vw,180px)] grid-cols-2 gap-2">
            {side.slice(1).map((src, i) => (
              <Tile key={src} src={src} label={label(i + 2)} onOpen={() => onOpen(i + 2)} />
            ))}
          </div>
        )}
      </div>

      {/* Tablet and up: one large, the rest beside it */}
      <div className="hidden h-[clamp(360px,46vw,600px)] gap-2 overflow-hidden rounded-panel md:flex">
        <Tile src={images[0]} label={label(0)} onOpen={() => onOpen(0)} className={side.length ? 'flex-[2.4_1_0%]' : 'flex-1'} />
        {side.length === 1 && (
          <Tile src={side[0]} label={label(1)} onOpen={() => onOpen(1)} className="flex-[1_1_0%]" />
        )}
        {side.length === 2 && (
          <div className="grid flex-[1_1_0%] grid-rows-2 gap-2">
            {side.map((src, i) => <Tile key={src} src={src} label={label(i + 1)} onOpen={() => onOpen(i + 1)} />)}
          </div>
        )}
        {side.length === 3 && (
          <div className="grid flex-[1_1_0%] grid-cols-2 grid-rows-[minmax(0,1.5fr)_minmax(0,1fr)] gap-1.5">
            <Tile src={side[0]} label={label(1)} onOpen={() => onOpen(1)} className="col-span-2" />
            <Tile src={side[1]} label={label(2)} onOpen={() => onOpen(2)} />
            <Tile src={side[2]} label={label(3)} onOpen={() => onOpen(3)} />
          </div>
        )}
      </div>
      {more}
    </div>
  );
}
