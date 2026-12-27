'use client';

import React, { memo } from 'react';
import Link from 'next/link';
import ListingCarousel from '@/components/ListingCarousel';
import FreshnessPill from '@/components/listing/FreshnessPill';
import { HeartIcon } from '@/components/Icons';
import { CurrencyCode, ListingStatus, type Language, type Sublet } from '@/types';
import { translations } from '@/translations';
import { homeCopy } from '@/lib/homeCopy';
import { freshness } from '@/lib/freshness';
import { timelineWindow } from '@/lib/dateWindow';
import { displayBedrooms, displayDateRange, displayTitle, priceDisplay } from '@/lib/listingDisplay';
import { inLanguage } from '@/lib/placeNames';
import { formatPrice } from '@/utils/formatters';
import { enhanceImageUrl, isDirectImageUrl } from '@/utils/imageUtils';
import { track } from '@/lib/analytics';

export type ListingCardVariant =
  /** Desktop map grid: photo on top. */
  | 'grid'
  /** Mobile list: thumbnail on the side, one listing per row. */
  | 'row'
  /** Home and city carousels: fixed width, photo on top. */
  | 'carousel';

export interface ListingCardProps {
  sublet: Sublet;
  variant: ListingCardVariant;
  language: Language;
  currency: CurrencyCode | string;
  /** Shared clock from useNow, so every card's "Posted 3 minutes ago" updates together. */
  now: number;
  isSaved: boolean;
  onToggleSave: (e: React.MouseEvent, id: string) => void;
  isSelected?: boolean;
  /** Called before navigating to the listing (e.g. to remember map state). */
  onNavigate?: () => void;
  onHover?: (id: string | undefined) => void;
  /** Where the card is shown, for analytics. */
  surface?: string;
  /** carousel only: md for phones, lg for desktop. */
  size?: 'md' | 'lg';
}

function Thumbnail({ sublet, language }: { sublet: Sublet; language: string }) {
  const src = sublet.images?.find(isDirectImageUrl);
  const copy = homeCopy(language);
  const photos = Math.max(sublet.images?.length ?? 0, sublet.photoCount ?? 0);
  return (
    <div className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-[10px] bg-brand-50">
      {src ? (
        <img
          src={enhanceImageUrl(src)}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={e => { e.currentTarget.style.display = 'none'; }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-brand-700" aria-hidden="true">
          <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      )}
      {photos > 1 && (
        <span className="absolute bottom-1.5 start-1.5 rounded-md bg-white px-1.5 text-xs font-semibold tabular-nums text-ink">
          {copy.photoCount(photos)}
        </span>
      )}
    </div>
  );
}

function ListingCardImpl({
  sublet: s, variant, language, currency, now, isSaved, onToggleSave,
  isSelected = false, onNavigate, onHover, surface = variant, size = 'lg',
}: ListingCardProps) {
  const t = translations[language];
  const copy = homeCopy(language);
  const fresh = freshness(s, language, now);
  const isTaken = s.status === ListingStatus.TAKEN;
  const beds = displayBedrooms(s);
  const dateRange = displayDateRange(s, language);
  const timeline = timelineWindow(s.startDate, s.endDate, language);
  const title = displayTitle(s, language, t.unknownLocation);
  const price = priceDisplay(s);
  const typeLabel = t.subletTypes[s.type];
  const facts = [typeLabel, beds !== null ? copy.bedroomsShort(beds) : null].filter(Boolean).join(' · ');
  const group = s.sourceGroupName && inLanguage(s.sourceGroupName, language) ? s.sourceGroupName : null;
  const isScraped = !!s.sourceUrl && !s.ownerId;

  const row = variant === 'row';
  const carousel = variant === 'carousel';
  const lg = size === 'lg';

  const handleOpen = () => {
    onNavigate?.();
    track('listing_open', { surface, tier: fresh.tier });
  };

  const priceEl = price === 'ok' ? (
    <p className={`font-bold tabular-nums text-ink ${row ? 'text-lg' : 'text-xl'}`}>
      {formatPrice(s.price, currency as CurrencyCode, language, s.currency)}
      <span className="ms-1 text-[13px] font-medium text-muted">{copy.perMonth}</span>
    </p>
  ) : (
    <p className="text-sm font-semibold text-ink-soft">{price === 'none' ? copy.priceOnRequest : copy.priceUnclear}</p>
  );

  return (
    <article
      onMouseEnter={onHover ? () => onHover(s.id) : undefined}
      onMouseLeave={onHover ? () => onHover(undefined) : undefined}
      className={[
        'group relative bg-white transition-shadow',
        row ? 'flex gap-3 rounded-[14px] border p-3' : 'flex flex-col overflow-hidden rounded-[14px] border',
        carousel ? `${lg ? 'w-[272px]' : 'w-[232px]'} shrink-0 snap-start` : '',
        isSelected ? 'border-accent-500 ring-1 ring-accent-500' : 'border-line hover:shadow-[0_8px_24px_rgba(13,42,69,0.10)]',
      ].join(' ')}
    >
      {row ? (
        <Thumbnail sublet={s} language={language} />
      ) : (
        <div className={`relative overflow-hidden ${carousel && !lg ? 'h-[140px]' : 'aspect-[4/3]'}`}>
          <ListingCarousel
            id={s.id}
            images={s.images}
            sourceUrl={s.sourceUrl}
            photoCount={s.photoCount}
            aspectRatio=""
            className="h-full"
          />
        </div>
      )}

      <div className={`flex min-w-0 flex-1 flex-col gap-1.5 ${row ? 'pe-9' : 'px-3.5 pb-3.5 pt-3'}`}>
        {isTaken ? (
          <span className="inline-flex h-6 items-center self-start rounded-full bg-line px-2.5 text-xs font-semibold text-ink-soft">{copy.taken}</span>
        ) : (
          <FreshnessPill freshness={fresh} />
        )}
        {priceEl}
        <h3 className={`min-w-0 truncate font-semibold text-ink ${row ? 'text-[15px]' : 'text-base'}`}>
          <Link
            href={`/listing/${s.id}`}
            onClick={handleOpen}
            className="stretched-link after:absolute after:inset-0 after:z-[1] after:rounded-[14px] after:content-['']"
          >
            {title}
          </Link>
        </h3>
        {facts && <p className="truncate text-[13px] text-ink-soft">{facts}</p>}
        {dateRange && (
          <div className="flex items-center gap-2 text-[13px] text-ink-soft">
            <span className="shrink-0 font-medium text-ink">{dateRange}</span>
            {timeline && !row && (
              <span className="relative h-1 flex-1 rounded-full bg-brand-100" aria-hidden="true">
                <span
                  className="absolute inset-y-0 rounded-full bg-brand-600"
                  style={{ insetInlineStart: `${timeline.left}%`, width: `${timeline.width}%` }}
                />
              </span>
            )}
          </div>
        )}
        {isScraped && (
          <p className="truncate text-[13px] text-muted">
            {copy.viaFacebookGroup}{group ? ` · ${group}` : ''}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={e => { e.preventDefault(); e.stopPropagation(); onToggleSave(e, s.id); }}
        aria-label={isSaved ? copy.unsaveListing : copy.saveListing}
        aria-pressed={isSaved}
        className={`absolute z-20 flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
          row ? 'end-1 top-1' : 'end-2 top-2 bg-white shadow-[0_1px_4px_rgba(13,42,69,0.16)]'
        } ${isSaved ? 'text-accent-700' : 'text-ink hover:text-accent-700'}`}
      >
        <HeartIcon className="h-5 w-5" filled={isSaved} />
      </button>
    </article>
  );
}

const ListingCard = memo(ListingCardImpl);
export default ListingCard;
