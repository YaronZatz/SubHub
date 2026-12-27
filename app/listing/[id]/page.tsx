import { cache } from 'react';
import type { Metadata } from 'next';
import ListingDetailClient from './ListingDetailClient';
import { normalizeListingIdParam } from '@/lib/listingRouteParams';
import { getListingByIdForServer, type ServerListingFetchResult } from '@/lib/getListingServer';
import { displayDateRange, priceDisplay } from '@/lib/listingDisplay';
import { listingName } from '@/lib/listingName';
import { isDirectImageUrl, enhanceImageUrl } from '@/utils/imageUtils';
import type { Sublet } from '@/types';

type PageProps = { params: Promise<{ id: string }> };

// One Firestore read per request, shared by generateMetadata and the page.
const loadListing = cache(getListingByIdForServer);

/**
 * What the browser may receive. Collected listings show a summary, never the
 * post (design/DESIGN.md, "Words"): even if an old document still carries the
 * post text or the poster's name, they don't go into the page or its payload.
 */
function forBrowser(s: Sublet): Sublet {
  if (s.ownerId) return s;
  const { authorName: _a, sourceGroupName: _g, ...rest } = s;
  return { ...rest, originalText: '' };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const listingId = normalizeListingIdParam((await params).id);
  if (!listingId) return {};
  const result = await loadListing(listingId);
  if (!result.ok) return { title: 'Listing not found · SubHub', robots: { index: false } };
  const s = result.listing;
  const title = `${listingName(s, 'en')} · SubHub`;
  let price: string | null = null;
  if (priceDisplay(s) === 'ok') {
    try {
      price = new Intl.NumberFormat('en-US', { style: 'currency', currency: s.currency || 'ILS', maximumFractionDigits: 0 }).format(s.price) + '/mo';
    } catch {
      price = null; // unknown currency code in the parsed data
    }
  }
  const description = [price, displayDateRange(s, 'en'), 'Sublet found in a Facebook group, with a link to the original post.']
    .filter(Boolean).join(' · ');
  const image = (s.images ?? []).find(isDirectImageUrl);
  return {
    title,
    description,
    alternates: { canonical: `/listing/${listingId}` },
    openGraph: { title, description, type: 'website', ...(image ? { images: [enhanceImageUrl(image)] } : {}) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description },
  };
}

export default async function ListingPage({ params }: PageProps) {
  const { id: rawId } = await params;
  const listingId = normalizeListingIdParam(rawId);

  if (!listingId) {
    return (
      <ListingDetailClient
        key="__empty__"
        listingId=""
        initialListing={null}
        serverResult="missing"
      />
    );
  }

  const result = await loadListing(listingId);

  if (result.ok) {
    // pin_status is authoritative — no on-demand re-geocoding.
    // Coordinates are set permanently by the pipeline's Stage 5 & 6.
    return (
      <ListingDetailClient
        key={listingId}
        listingId={listingId}
        initialListing={forBrowser(result.listing)}
        serverResult="found"
      />
    );
  } else {
    const err = result as Extract<ServerListingFetchResult, { ok: false }>;
    if (err.reason === 'missing') {
      return (
        <ListingDetailClient
          key={listingId}
          listingId={listingId}
          initialListing={null}
          serverResult="missing"
        />
      );
    }

    const serverErrorMessage =
      err.error instanceof Error ? err.error.message : 'Server could not load this listing.';

    return (
      <ListingDetailClient
        key={listingId}
        listingId={listingId}
        initialListing={null}
        serverResult="error"
        serverErrorMessage={serverErrorMessage}
      />
    );
  }
}
