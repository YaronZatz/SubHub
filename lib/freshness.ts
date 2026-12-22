import type { Sublet } from '@/types';
import { homeCopy } from '@/lib/homeCopy';

// One source of truth for "how fresh is this listing". The badge, the
// "posted within" filter, the newest-first sort, the feed's time groups and the
// map pins all read from here, so they can never disagree.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type FreshTier = 'new' | 'week' | 'older' | 'stale';
export type FreshGroup = 'lastHour' | 'today' | 'thisWeek' | 'earlier';

export interface PostTime {
  ts: number;
  /** posted: the Facebook post date. found: when SubHub picked it up (post date unknown). */
  source: 'posted' | 'found';
}

export interface Freshness extends PostTime {
  tier: FreshTier;
  label: string;
}

/** The time a listing went up, falling back to ingestion time when the post date is missing or unreadable. */
export function postTime(s: Sublet, now = Date.now()): PostTime {
  if (s.postedAt) {
    const t = new Date(s.postedAt).getTime();
    // A post date in the future is a parsing error; don't let it make a listing look fresh.
    if (Number.isFinite(t) && t > 0 && t <= now + HOUR) return { ts: t, source: 'posted' };
  }
  return { ts: s.createdAt, source: 'found' };
}

function copyLocale(lang: string): string {
  // homeCopy only has English and Hebrew; format dates in the same language as the words around them.
  return lang === 'he' ? 'he' : 'en';
}

/** "12 minutes ago", "yesterday", "just now", in the copy's language. */
export function relativeAge(ts: number, lang: string, now = Date.now()): string {
  const copy = homeCopy(lang);
  const age = Math.max(0, now - ts);
  if (age < MINUTE) return copy.justNow;
  const rtf = new Intl.RelativeTimeFormat(copyLocale(lang), { numeric: 'auto' });
  if (age < HOUR) return rtf.format(-Math.floor(age / MINUTE), 'minute');
  if (age < DAY) return rtf.format(-Math.floor(age / HOUR), 'hour');
  return rtf.format(-Math.floor(age / DAY), 'day');
}

function shortDate(ts: number, lang: string): string {
  return new Intl.DateTimeFormat(copyLocale(lang), { day: 'numeric', month: 'short' }).format(new Date(ts));
}

export function freshness(s: Sublet, lang: string, now = Date.now()): Freshness {
  const copy = homeCopy(lang);
  const pt = postTime(s, now);
  const age = Math.max(0, now - pt.ts);
  const verbRel = pt.source === 'posted' ? copy.postedRel : copy.foundRel;
  const verbOn = pt.source === 'posted' ? copy.postedOn : copy.foundOn;

  if (age < DAY) return { ...pt, tier: 'new', label: `${copy.freshNew} · ${verbRel(relativeAge(pt.ts, lang, now))}` };
  if (age < 7 * DAY) return { ...pt, tier: 'week', label: verbRel(relativeAge(pt.ts, lang, now)) };
  if (age < 14 * DAY) return { ...pt, tier: 'older', label: verbOn(shortDate(pt.ts, lang)) };
  return { ...pt, tier: 'stale', label: `${verbOn(shortDate(pt.ts, lang))} · ${copy.mayBeTaken}` };
}

/** Which time group of the newest-first feed a listing belongs to. */
export function freshGroup(ts: number, now = Date.now()): FreshGroup {
  const age = now - ts;
  if (age < HOUR) return 'lastHour';
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  if (ts >= startOfToday.getTime()) return 'today';
  if (age < 7 * DAY) return 'thisWeek';
  return 'earlier';
}

/** Splits a newest-first list into time groups, keeping order. */
export function groupByFreshness<T extends Sublet>(sorted: T[], now = Date.now()): { group: FreshGroup; items: T[] }[] {
  const out: { group: FreshGroup; items: T[] }[] = [];
  for (const s of sorted) {
    const g = freshGroup(postTime(s, now).ts, now);
    const last = out[out.length - 1];
    if (last && last.group === g) last.items.push(s);
    else out.push({ group: g, items: [s] });
  }
  return out;
}

export const POSTED_WITHIN_MS: Record<string, number> = {
  '1h': HOUR, '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY,
};

/** Status for the feed header: how many are new today and when the newest one went up. */
export function feedStatus(sublets: Sublet[], now = Date.now()) {
  let newest = 0;
  let newToday = 0;
  for (const s of sublets) {
    const { ts } = postTime(s, now);
    if (ts > newest) newest = ts;
    if (now - ts < DAY) newToday++;
  }
  return { newest: newest || null, newToday, isLive: newest > 0 && now - newest < DAY };
}
