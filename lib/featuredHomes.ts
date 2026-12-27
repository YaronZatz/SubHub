import { ListingStatus, type Sublet } from '@/types';
import { isDirectImageUrl } from '@/utils/imageUtils';
import { isoDate } from '@/lib/placeLines';
import { priceDisplay } from '@/lib/listingDisplay';
import { postTime } from '@/lib/freshness';

/**
 * Home page, "Homes to settle into": hand-picked listings, in this order.
 * The first one takes the large place. Edit this list to change what the home
 * page shows. A listing that is no longer live (taken, over, or hidden) is
 * skipped, and the rule below fills the empty places.
 */
export const FEATURED_LISTING_IDS: readonly string[] = [
  'FzldPG9qBrL7JHjz8M0c',
];

/**
 * The fallback, from public data only. A sign, an ad or a poster is almost
 * always a single image, while a real home is photographed from several
 * angles, so a featured place needs at least four photos. It also needs a real
 * monthly price and at least one date, and it can't be marked taken. Newest
 * first. Listings hidden as not a sublet (lib/listingQuality.ts) never get here.
 */
function fitsRule(s: Sublet): boolean {
  return s.status !== ListingStatus.TAKEN &&
    priceDisplay(s) === 'ok' &&
    (s.images ?? []).filter(isDirectImageUrl).length >= 4 &&
    (!!isoDate(s.startDate) || !!isoDate(s.endDate));
}

/** `list` is what the site shows today (persistenceService.fetchListings). */
export function featuredHomes(list: Sublet[], count = 3): Sublet[] {
  const byId = new Map(list.map(s => [s.id, s]));
  const picked = FEATURED_LISTING_IDS
    .map(id => byId.get(id))
    .filter((s): s is Sublet => !!s && s.status !== ListingStatus.TAKEN && (s.images ?? []).some(isDirectImageUrl));
  const chosen = new Set(picked.map(s => s.id));
  const rest = list
    .filter(s => !chosen.has(s.id) && fitsRule(s))
    .sort((a, b) => postTime(b).ts - postTime(a).ts);
  return [...picked, ...rest].slice(0, count);
}
