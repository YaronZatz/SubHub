import type { Sublet } from '@/types';
import { areaName, nameParts } from '@/lib/listingName';
import { localizedCity } from '@/lib/locationUtils';
import { displayBedrooms, displayTitle } from '@/lib/listingDisplay';
import { propertyTypeOf } from '@/lib/propertyType';
import { freshness, relativeAge, postTime } from '@/lib/freshness';
import { intlLocale } from '@/lib/languages';
import { seaCopy } from '@/lib/seaCopy';

// The short lines a listing is described by on cards and on its page
// (design/DESIGN.md, "Listing card"). Only facts the listing really has.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;

export function isoDate(value: string | null | undefined): Date | null {
  if (!value || !ISO_DATE.test(value)) return null;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "Nov 15" in the page language. */
export function shortDay(d: Date | number, lang: string): string {
  return new Intl.DateTimeFormat(intlLocale(lang), { day: 'numeric', month: 'short' }).format(d);
}

/** "Entire place", "Studio", "Room" or null when the kind is unknown. */
export function kindLabel(s: Sublet, lang: string): string | null {
  const c = seaCopy(lang);
  switch (propertyTypeOf(s)) {
    case 'entire': return c.entirePlace;
    case 'studio': return c.studio;
    case 'private_room': return c.room;
    case 'shared_room': return c.sharedRoom;
    default: return null;
  }
}

/** The listing's area (neighbourhood or city) in the page language: the photo stand-in and the map focus. */
export function cardName(s: Sublet, lang: string): string {
  return areaName(s, lang) ?? displayTitle(s, lang);
}

/**
 * The line under a card's title: only what the title doesn't already say.
 * "A studio in Florentin" gets "Tel Aviv"; "A balcony and a yard in
 * Givatayim" gets "2 bedrooms". Empty when the title says it all.
 */
export function cardPlaceLine(s: Sublet, lang: string): string {
  const said = nameParts(s, lang);
  const city = said.areaIsNeighbourhood ? localizedCity(s, lang)?.trim() || null : null;
  let what: string | null = null;
  if (!said.saysKind) {
    const beds = displayBedrooms(s);
    const type = propertyTypeOf(s);
    what = beds !== null && type === 'entire'
      ? seaCopy(lang).bedrooms(beds)
      : type === 'entire' ? null : kindLabel(s, lang)?.toLocaleLowerCase(intlLocale(lang)) ?? null;
  }
  const line = [city, what].filter(Boolean).join(', ');
  return line.charAt(0).toLocaleUpperCase(intlLocale(lang)) + line.slice(1);
}

/** "Entire place, 2 bedrooms." for under the page title, or null. */
export function kindLine(s: Sublet, lang: string): string | null {
  const kind = kindLabel(s, lang);
  const beds = displayBedrooms(s);
  const parts = [kind, beds !== null && propertyTypeOf(s) !== 'studio' ? seaCopy(lang).bedrooms(beds) : null].filter(Boolean);
  return parts.length ? `${parts.join(', ')}.` : null;
}

/** "Nov 15 to May 31", "Until Jul 31", "From Nov 30" or "Dates in the post". */
export function cardDates(s: Sublet, lang: string): string {
  const c = seaCopy(lang);
  const a = isoDate(s.startDate);
  const b = isoDate(s.endDate);
  if (a && b && b > a) return c.dateRange(shortDay(a, lang), shortDay(b, lang));
  if (a && !b) return c.from(shortDay(a, lang));
  if (b && !a) return c.until(shortDay(b, lang));
  if (a) return c.from(shortDay(a, lang));
  return c.datesInPost;
}

/**
 * The card's quiet last line. Older than two weeks: "Found Nov 5, may be taken"
 * (lib/freshness.ts decides). `now` is null before mount: dates only then.
 */
export function cardLastLine(s: Sublet, lang: string, now: number | null): string {
  if (now !== null && !s.ownerId && freshness(s, lang, now).tier === 'stale') {
    return seaCopy(lang).foundMayBeTaken(shortDay(postTime(s, now).ts, lang));
  }
  return cardDates(s, lang);
}

/** True when the listing is old enough that it may be taken (not for owners' own listings). */
export function mayBeTaken(s: Sublet, lang: string, now: number | null): boolean {
  return now !== null && !s.ownerId && freshness(s, lang, now).tier === 'stale';
}

/** "Where this came from", as one plain sentence. */
export function sourceSentence(s: Sublet, lang: string, now: number | null): string | null {
  const c = seaCopy(lang);
  if (s.ownerId) return c.sourceOwned;
  if (now === null) return null;
  const { ts } = postTime(s, now);
  const age = now - ts;
  if (age < 7 * DAY) return c.sourceFresh(relativeAge(ts, lang, now));
  if (age < 30 * DAY) return c.sourceWeeks(shortDay(ts, lang));
  return c.sourceOld;
}

export interface StripMonth {
  key: string;
  label: string;
  /** Which part of the month is free: none, all, or the second or first half. */
  fill: 'none' | 'full' | 'late' | 'early';
}

const MAX_MONTHS = 13;

/**
 * One block per month from the start month to the month after the end, half
 * filled when the stay starts or ends mid-month. Null without both dates.
 */
export function dateStrip(start: string | undefined, end: string | undefined, lang: string): StripMonth[] | null {
  const a = isoDate(start);
  const b = isoDate(end);
  if (!a || !b || b <= a) return null;
  const fmt = new Intl.DateTimeFormat(intlLocale(lang), { month: 'short' });
  const out: StripMonth[] = [];
  const cursor = new Date(a.getFullYear(), a.getMonth(), 1);
  const after = new Date(b.getFullYear(), b.getMonth() + 1, 1);
  while (cursor <= after && out.length < MAX_MONTHS) {
    const y = cursor.getFullYear(), m = cursor.getMonth();
    const last = new Date(y, m + 1, 0).getDate();
    const isStart = y === a.getFullYear() && m === a.getMonth();
    const isEnd = y === b.getFullYear() && m === b.getMonth();
    const startsLate = isStart && a.getDate() > 10;
    const endsEarly = isEnd && b.getDate() < last - 9;
    let fill: StripMonth['fill'];
    if (cursor.getTime() === after.getTime()) fill = 'none';
    else if (startsLate && endsEarly) fill = 'full';
    else if (startsLate) fill = 'late';
    else if (endsEarly) fill = 'early';
    else fill = 'full';
    out.push({ key: `${y}-${m}`, label: fmt.format(cursor), fill });
    cursor.setMonth(m + 1);
  }
  return out;
}
