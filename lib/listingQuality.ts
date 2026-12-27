import type { Sublet } from '@/types';
import { convertAmount } from '@/lib/currencyService';

// Listings that are clearly not a sublet, judged on the display side only from
// public fields (price, summary, titles). They stay in the data and their own
// page still opens; they just don't appear in lists, on the map, on the home
// page or in suggestions. When in doubt a listing stays: missing a few is better
// than hiding a real sublet.

/** No monthly sublet costs this much: these are sale prices. */
const MAX_PLAUSIBLE_ILS = 60_000;

/**
 * Only currencies the site can convert. Others (forints, for example) have no
 * rate, so a normal Budapest rent of 200,000 HUF would look like a sale price.
 */
const CONVERTIBLE = new Set(['ILS', 'USD', 'EUR', 'GBP']);

/** Phrases that only appear when a home is for sale or pitched to investors. */
const SALE_TEXT = [
  /\b(apartment|apartments|home|house|flat|property|villa|unit|units)\s+for\s+sale\b/i,
  /\bopportunity\s+to\s+(purchase|buy)\b/i,
  /\binvestment\s+(opportunity|potential|property)\b/i,
  /\bfor\s+(families\s+or\s+)?investors\b/i,
  /\bapproved\s+plans\b/i,
  /(דירה|דירות|בית|נכס|וילה)\s+למכירה/,
];

export type HiddenReason = 'price' | 'sale';

export function hiddenReason(s: Pick<Sublet, 'price' | 'currency' | 'ai_summary' | 'titles_by_lang'>): HiddenReason | null {
  const currency = s.currency || 'ILS';
  if (s.price > 0 && CONVERTIBLE.has(currency) && convertAmount(s.price, currency, 'ILS') > MAX_PLAUSIBLE_ILS) return 'price';
  const text = [s.ai_summary, ...Object.values(s.titles_by_lang ?? {})].filter(Boolean).join(' \n ');
  if (text && SALE_TEXT.some(re => re.test(text))) return 'sale';
  return null;
}

export function isClearlyNotASublet(s: Pick<Sublet, 'price' | 'currency' | 'ai_summary' | 'titles_by_lang'>): boolean {
  return hiddenReason(s) !== null;
}
