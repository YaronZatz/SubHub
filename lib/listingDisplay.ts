import type { Sublet } from '@/types';
import { convertAmount } from '@/lib/currencyService';
import { formatDateRange } from '@/lib/dateWindow';
import { homeCopy } from '@/lib/homeCopy';
import { listingTitle } from '@/lib/locationUtils';
import { intlLocale } from '@/lib/languages';

// Display guards for values Gemini parsed out of free-text posts. They change
// only what we show, never the stored data: an implausible value is replaced by
// an honest "see the post" instead of being presented as fact.

/** Monthly rent range (in ILS) we are willing to show as a fact. */
const MIN_MONTHLY_ILS = 500;
const MAX_MONTHLY_ILS = 60_000;

export type PriceDisplay = 'ok' | 'none' | 'unclear';

export function priceDisplay(s: Sublet): PriceDisplay {
  if (!s.price || s.price <= 0) return 'none';
  const ils = convertAmount(s.price, s.currency || 'ILS', 'ILS');
  return ils >= MIN_MONTHLY_ILS && ils <= MAX_MONTHLY_ILS ? 'ok' : 'unclear';
}

/** Bedroom count worth showing: 0 is almost always a parse miss, so it is hidden. */
export function displayBedrooms(s: Sublet): number | null {
  const beds = s.parsedRooms?.bedrooms ?? s.rooms?.bedrooms ?? null;
  return typeof beds === 'number' && beds > 0 ? beds : null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** "Jan 5 → Feb 28", or "From Nov 9" when start and end are the same day. */
export function displayDateRange(s: Sublet, lang: string): string | null {
  const copy = homeCopy(lang);
  if (s.startDate && s.startDate === s.endDate && ISO_DATE.test(s.startDate)) {
    const d = new Date(`${s.startDate}T00:00:00`);
    const fmt = new Intl.DateTimeFormat(intlLocale(lang), { day: 'numeric', month: 'short' });
    return copy.fromDate(fmt.format(d));
  }
  return formatDateRange(s.startDate, s.endDate, lang) ?? (s.immediateAvailability ? copy.availableNow : null);
}

const EDGE_PUNCT = /^[\s.,;:·\-–]+|[\s.,;:·\-–]+$/g;

/** listingTitle without stray punctuation ("., Tel Aviv") and with a capital first letter. */
export function displayTitle(s: Sublet, lang: string, fallback?: string): string {
  const raw = listingTitle(s, lang, fallback);
  const parts = raw.split(',').map(p => p.replace(EDGE_PUNCT, '')).filter(Boolean);
  const joined = parts.length > 0 ? parts.join(', ') : (fallback ?? homeCopy(lang).listingFallback);
  return joined.charAt(0).toLocaleUpperCase(intlLocale(lang)) + joined.slice(1);
}
