// One filter model for the web and mobile map: defaults, matching and the
// active count. Prices are stored in ILS; the panel shows them in the visitor's currency.

import { DateMode, ListingStatus, RentTerm, type Filters, type Sublet } from '@/types';
import { convertAmount } from '@/lib/currencyService';
import { matchesSubletType } from '@/hooks/useCityScope';
import { postTime, POSTED_WITHIN_MS } from '@/lib/freshness';
import { priceDisplay } from '@/lib/listingDisplay';

/** Top of the price slider in ILS. At this value the range has no upper bound ("and up"). */
export const PRICE_MAX_ILS = 30000;
const SHORT_TERM_DAYS = 183;
const DAY = 24 * 60 * 60 * 1000;
/** "Within a week" date matching: a listing may start or end up to this many days off. */
export const FLEX_DAYS = 7;

export type AmenityKey = keyof NonNullable<Filters['amenities']>;
export const AMENITY_FILTER_KEYS: AmenityKey[] = [
  'furnished', 'wifi', 'ac', 'washer', 'petFriendly', 'parking', 'kitchen', 'balcony',
];

export const INITIAL_FILTERS: Filters = {
  minPrice: 0,
  maxPrice: PRICE_MAX_ILS,
  showTaken: false,
  type: undefined,
  city: '',
  neighborhood: '',
  startDate: '',
  endDate: '',
  dateMode: DateMode.FLEXIBLE,
  petsAllowed: false,
  onlyWithPrice: true,
  rentTerm: RentTerm.ALL,
  postedWithin: 'all',
  minRooms: undefined,
  maxRooms: undefined,
};

// ─── Price scale per display currency ────────────────────────────────────────

function niceStep(raw: number): number {
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
}

/** Slider max and step in the visitor's currency, so dollars move in round dollars. */
export function priceScale(currency: string): { max: number; step: number } {
  if (currency === 'ILS') return { max: PRICE_MAX_ILS, step: 500 };
  const raw = convertAmount(PRICE_MAX_ILS, 'ILS', currency);
  const step = niceStep(raw / 60);
  return { max: Math.ceil(raw / step) * step, step };
}

export function priceToDisplay(ils: number, currency: string): number {
  const { max, step } = priceScale(currency);
  if (ils >= PRICE_MAX_ILS) return max;
  return Math.min(max, Math.round(convertAmount(ils, 'ILS', currency) / step) * step);
}

export function priceFromDisplay(value: number, currency: string): number {
  const { max } = priceScale(currency);
  if (value >= max) return PRICE_MAX_ILS;
  return Math.round(convertAmount(value, currency, 'ILS'));
}

export function isPriceRangeActive(f: Filters): boolean {
  return f.minPrice > 0 || f.maxPrice < PRICE_MAX_ILS;
}

// ─── Matching ────────────────────────────────────────────────────────────────

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dayTs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function durationDays(s: Sublet): number | null {
  if (!ISO.test(s.startDate ?? '') || !ISO.test(s.endDate ?? '')) return null;
  const d = (dayTs(s.endDate) - dayTs(s.startDate)) / DAY;
  return d >= 0 ? Math.round(d) : null;
}

/**
 * Dates: one date or a range. "Covers my dates" keeps places free for the whole
 * stay; "Within a week" also keeps places that start or end up to 7 days off,
 * and places whose dates the post doesn't give.
 */
export function matchesDates(s: Sublet, f: Filters, now = Date.now()): boolean {
  const from = f.startDate || f.endDate;
  const to = f.endDate || f.startDate;
  if (!from || !to || !ISO.test(from) || !ISO.test(to)) return true;
  const flexible = f.dateMode !== DateMode.EXACT;

  const start = ISO.test(s.startDate ?? '') ? dayTs(s.startDate) : s.immediateAvailability ? now : null;
  const end = ISO.test(s.endDate ?? '') ? dayTs(s.endDate) : null; // no end date = open-ended
  if (start === null) return flexible;

  const wantFrom = dayTs(from) - (flexible ? FLEX_DAYS * DAY : 0);
  const wantTo = dayTs(to) + (flexible ? FLEX_DAYS * DAY : 0);
  return flexible
    ? start <= wantTo && (end === null || end >= wantFrom)
    : start <= wantFrom && (end === null || end >= wantTo);
}

function matchesPrice(s: Sublet, f: Filters): boolean {
  const state = priceDisplay(s);
  if (f.onlyWithPrice && state === 'none') return false;
  if (!isPriceRangeActive(f)) return true;
  if (state !== 'ok') return false; // unknown or implausible price can't be in a chosen range
  const ils = convertAmount(s.price, s.currency || 'ILS', 'ILS');
  return ils >= f.minPrice && (f.maxPrice >= PRICE_MAX_ILS || ils <= f.maxPrice);
}

/** Everything in the filter panel and the quick chips (search text and city scope are separate). */
export function matchesFilters(s: Sublet, f: Filters, now = Date.now()): boolean {
  if (!f.showTaken && s.status === ListingStatus.TAKEN) return false;
  if (!matchesSubletType(s, f.type)) return false;
  if (f.city.trim() && !s.city?.toLowerCase().includes(f.city.toLowerCase())) return false;
  if (f.neighborhood.trim() && !s.neighborhood?.toLowerCase().includes(f.neighborhood.toLowerCase())) return false;
  if (!matchesPrice(s, f)) return false;
  if (!matchesDates(s, f, now)) return false;

  const term = f.rentTerm ?? RentTerm.ALL;
  if (term !== RentTerm.ALL) {
    const days = durationDays(s);
    if (days !== null && (term === RentTerm.SHORT_TERM ? days > SHORT_TERM_DAYS : days <= SHORT_TERM_DAYS)) return false;
  }

  if (f.minRooms) {
    const beds = s.parsedRooms?.bedrooms ?? s.rooms?.bedrooms ?? null;
    if (beds === null || beds < f.minRooms) return false;
  }

  if (!AMENITY_FILTER_KEYS.every(k => !f.amenities?.[k] || s.parsedAmenities?.[k] === true)) return false;

  if (f.postedWithin && f.postedWithin !== 'all') {
    // Same timestamp as the freshness pill, so "Posted today" never shows a 5-day-old post.
    if (postTime(s, now).ts < now - (POSTED_WITHIN_MS[f.postedWithin] ?? 0)) return false;
  }
  return true;
}

/** How many filters differ from the defaults (a date range counts once, a price range once). */
export function countActiveFilters(f: Filters): number {
  return [
    isPriceRangeActive(f),
    !!f.type,
    !!f.city,
    !!f.neighborhood,
    !!(f.startDate || f.endDate),
    (f.rentTerm ?? RentTerm.ALL) !== RentTerm.ALL,
    !!f.minRooms,
    (f.postedWithin ?? 'all') !== 'all',
    !f.onlyWithPrice,
    ...AMENITY_FILTER_KEYS.map(k => !!f.amenities?.[k]),
  ].filter(Boolean).length;
}
