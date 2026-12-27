'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { Sublet, CurrencyCode } from '@/types';
import { formatPrice } from '@/utils/formatters';
import { priceDisplay } from '@/lib/listingDisplay';
import { intlLocale } from '@/lib/languages';
import { isDirectImageUrl, enhanceImageUrl } from '@/utils/imageUtils';
import { cardLastLine, cardName, cardPlaceLine } from '@/lib/placeLines';
import { seaCopy } from '@/lib/seaCopy';
import { listingName } from '@/lib/listingName';

// Listing card (design/DESIGN.md): no box, border or shadow. A photo, then the
// name and price on one line, the place, and the dates in mute. A listing
// without a usable photo gets a plain soft panel with its area name.

export interface PlaceCardProps {
  sublet: Sublet;
  language: string;
  currency: CurrencyCode | string;
  /** Null until mount (relative dates use the browser's clock). */
  now: number | null;
  /** Photo height, as a class. */
  photoClass?: string;
  selected?: boolean;
  /** Gentle flag under the text, on warm. */
  note?: string;
  /** Replaces the quiet last line (Saved shows the dates and says "may be taken" in the flag). */
  lastLine?: string;
  onSelect?: (id: string | null) => void;
  onOpen?: () => void;
  /** Home page: larger name, and the place and dates on one line ("Givatayim, 2 bedrooms. Until May 31"). */
  variant?: 'list' | 'homeLarge' | 'homeSmall';
}

export function PhotoOrArea({ src, area, alt, className }: { src: string | null; area: string; alt: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`flex items-end rounded-photo bg-soft p-5 ${className}`}>
        <span className="font-display text-[26px] leading-tight text-ink">{area}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`block w-full rounded-photo object-cover [filter:saturate(.84)_contrast(.97)] ${className}`}
    />
  );
}

export default function PlaceCard({ sublet: s, language, currency, now, photoClass = 'h-[190px]', selected = false, note, lastLine, onSelect, onOpen, variant = 'list' }: PlaceCardProps) {
  const c = seaCopy(language);
  const name = listingName(s, language);
  const area = cardName(s, language);
  const place = cardPlaceLine(s, language);
  const last = lastLine ?? cardLastLine(s, language, now);
  const price = priceDisplay(s) === 'ok'
    ? formatPrice(s.price, currency as CurrencyCode, intlLocale(language), s.currency)
    : null;
  const img = (s.images ?? []).find(isDirectImageUrl);

  return (
    <Link
      href={`/listing/${s.id}`}
      onClick={onOpen}
      onMouseEnter={onSelect ? () => onSelect(s.id) : undefined}
      onMouseLeave={onSelect ? () => onSelect(null) : undefined}
      onFocus={onSelect ? () => onSelect(s.id) : undefined}
      onBlur={onSelect ? () => onSelect(null) : undefined}
      className="group block rounded-photo text-ink no-underline"
    >
      <div className={`rounded-photo ${selected ? 'outline outline-3 outline-action outline-offset-2' : ''}`}>
        <PhotoOrArea src={img ? enhanceImageUrl(img) : null} area={area} alt="" className={photoClass} />
      </div>
      {variant === 'list' ? (
        <>
          <span className="flex items-baseline justify-between gap-3 pt-2.5 text-[19px] leading-[1.4]">
            <span className="min-w-0 font-semibold group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{name}</span>
            <span className={`shrink-0 tabular-nums ${price ? 'font-bold' : 'text-base font-medium text-mute'}`}>{price ?? c.noPrice}</span>
          </span>
          {place && <span className="block text-[17px] leading-normal text-ink">{place}</span>}
          <span className="block text-[15px] leading-[1.45] text-mute">{last}</span>
        </>
      ) : (
        <span className={`flex items-start justify-between gap-4 ${variant === 'homeLarge' ? 'pt-3.5 text-[21px]' : 'pt-3 text-[19px]'}`}>
          <span className="min-w-0">
            <span className="block font-semibold leading-[1.35] group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{name}</span>
            <span className="block text-[17px] leading-normal text-mute">{[place, last].filter(Boolean).join('. ')}</span>
          </span>
          <span className={`shrink-0 leading-[1.35] tabular-nums ${price ? 'font-bold' : 'text-base font-medium text-mute'}`}>{price ?? c.noPrice}</span>
        </span>
      )}
      {note && <span className="mt-2 inline-block rounded-lg bg-warm px-2.5 py-1 text-[15px] text-ink">{note}</span>}
    </Link>
  );
}
