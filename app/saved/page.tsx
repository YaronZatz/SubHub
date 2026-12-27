'use client';

import React, { useEffect, useState } from 'react';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import AuthGuard from '@/components/shared/AuthGuard';
import PlaceCard from '@/components/ui/PlaceCard';
import ProblemView, { lifeguardPhoto } from '@/components/shared/ProblemView';
import { Button, ButtonLink } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/ui/Spinner';
import Link from 'next/link';
import { useSaved } from '@/contexts/SavedContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { persistenceService } from '@/services/persistenceService';
import { useMountedNow } from '@/hooks/useNow';
import { normalizeCurrencyCode } from '@/utils/formatters';
import { isDirectImageUrl, enhanceImageUrl } from '@/utils/imageUtils';
import { cardDates, mayBeTaken } from '@/lib/placeLines';
import { listingName } from '@/lib/listingName';
import { FEATURED_LISTING_IDS } from '@/lib/featuredHomes';
import { seaCopy } from '@/lib/seaCopy';
import { seaPagesCopy } from '@/lib/seaPagesCopy';
import { stage5Copy } from '@/lib/stage5Copy';
import { ListingStatus, type Sublet } from '@/types';

// Saved (design/pictures 14 and 05): the places someone liked, with Remove under
// each, a gentle flag on old or taken ones, and an empty state with a home photo.

/**
 * Normalise a Sublet coming from the listings collection before rendering on
 * the saved page.  Handles field renames introduced by the new pipeline and
 * guards against non-string dates that can leak through the Firestore mapping
 * layer (e.g. Timestamp objects stored by older ingest scripts).
 *
 * Returns null when the document is unsalvageable (missing id).
 */
function normalizeSavedListing(raw: Sublet): Sublet | null {
  if (!raw.id) return null;

  const d = raw as unknown as Record<string, unknown>;

  // Coerce a date field to string-or-empty, guarding against Timestamp objects.
  function safeDate(v: unknown): string {
    if (typeof v === 'string') return v;
    if (v == null) return '';
    // Firestore Timestamp has toDate(); convert to ISO string.
    if (typeof (v as Record<string, unknown>).toDate === 'function') {
      try { return ((v as { toDate(): Date }).toDate()).toISOString().slice(0, 10); } catch { return ''; }
    }
    return '';
  }

  const startDate = safeDate(raw.startDate);
  const endDate   = safeDate(raw.endDate);

  // parsedDates may carry Timestamp objects too — normalise in place.
  const parsedDates = raw.parsedDates
    ? { ...raw.parsedDates, startDate: safeDate(raw.parsedDates.startDate) || null, endDate: safeDate(raw.parsedDates.endDate) || null }
    : raw.parsedDates;

  return {
    ...raw,
    // New pipeline uses snake_case; listingMap may not have had the fallback deployed yet.
    sourceUrl: raw.sourceUrl || (d['source_url'] as string) || '',
    originalText: raw.originalText || (d['original_text'] as string) || '',
    // images_cdn is the pre-publish fallback if images array is absent.
    images: Array.isArray(raw.images) ? raw.images
      : Array.isArray(d['images_cdn']) ? (d['images_cdn'] as string[])
      : undefined,
    // Gemini sometimes writes the display symbol (€/$) instead of the ISO code.
    currency: normalizeCurrencyCode(raw.currency),
    startDate,
    endDate,
    parsedDates,
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function SavedContent() {
  const { language } = useLanguage();
  const { currency } = useCurrency();
  const c = stage5Copy(language);
  const sc = seaCopy(language);
  const pp = seaPagesCopy(language);
  const now = useMountedNow();
  const { savedIds, toggle, isLoading: savedLoading } = useSaved();
  const [items, setItems] = useState<Sublet[] | null>(null);
  const [gone, setGone] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [emptyPhoto, setEmptyPhoto] = useState<{ src: string; alt: string } | 'none' | null>(null);

  useEffect(() => {
    if (savedLoading) return;
    if (savedIds.size === 0) { setItems([]); setGone(0); return; }
    let live = true;
    setFailed(false);
    Promise.all([...savedIds].map(id => persistenceService.fetchListingById(id)))
      .then(rows => {
        if (!live) return;
        // A read error is a problem on our side; "missing" means the place is gone.
        if (rows.some(r => r.ok === false && r.reason !== 'missing')) { setFailed(true); return; }
        const found = rows.map(r => (r.ok ? normalizeSavedListing(r.listing) : null)).filter((s): s is Sublet => !!s);
        setItems(found);
        setGone(rows.length - found.length);
      })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [savedIds, savedLoading, attempt]);

  // The empty state shows a real home: the first hand-picked one on the home page.
  useEffect(() => {
    if (items === null || items.length > 0 || emptyPhoto) return;
    const id = FEATURED_LISTING_IDS[0];
    if (!id) { setEmptyPhoto('none'); return; }
    persistenceService.fetchListingById(id).then(r => {
      const img = r.ok ? r.listing.images?.find(isDirectImageUrl) : undefined;
      setEmptyPhoto(r.ok && img ? { src: enhanceImageUrl(img), alt: listingName(r.listing, language) } : 'none');
    }).catch(() => setEmptyPhoto('none'));
  }, [items, emptyPhoto, language]);

  if (failed) {
    return (
      <ProblemView title={sc.loadErrorTitle} body={<p className="m-0">{sc.loadErrorBody}</p>}>
        <Button onClick={() => setAttempt(n => n + 1)}>{sc.tryAgain}</Button>
        <ButtonLink href="/" variant="outlined" size="lg">{sc.goHome}</ButtonLink>
      </ProblemView>
    );
  }

  if (items === null) {
    return (
      <div className="mx-auto max-w-[1280px] px-[clamp(20px,4vw,56px)] py-[clamp(36px,5vw,64px)]" aria-hidden="true">
        <LoadingBlock className="mb-8 h-14 w-[min(420px,80%)]" />
        <div className="grid gap-7 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          {[0, 1, 2].map(i => <LoadingBlock key={i} className="h-[300px]" />)}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <ProblemView
        title={c.emptyTitle}
        body={<p className="m-0">{c.emptyBody}</p>}
        photo={emptyPhoto === 'none'
          ? lifeguardPhoto(pp.photoLifeguard, pp.photoBy('Guy Tsror'))
          : emptyPhoto ? { src: emptyPhoto.src, alt: emptyPhoto.alt, external: true } : null}
      >
        <ButtonLink href="/map">{c.lookAround}</ButtonLink>
      </ProblemView>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-[clamp(20px,4vw,56px)] pb-[clamp(44px,6vw,80px)] pt-[clamp(36px,5vw,64px)]">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 className="m-0 font-display text-[clamp(40px,5vw,64px)] leading-[1.04]">{c.savedTitle}</h1>
        <Link href="/alerts" className="py-2.5 text-[17px] font-semibold text-ink underline underline-offset-4 hover:text-action">{c.alertsForMore}</Link>
      </div>
      <ul className="m-0 grid list-none gap-x-7 gap-y-10 p-0 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
        {items.map(s => {
          const taken = s.status === ListingStatus.TAKEN || s.status === ListingStatus.FILLED;
          const old = !taken && mayBeTaken(s, language, now);
          return (
            <li key={s.id} className="min-w-0">
              <PlaceCard
                sublet={s}
                language={language}
                currency={currency}
                now={now}
                photoClass="h-[230px]"
                lastLine={old || taken ? cardDates(s, language) : undefined}
                note={taken ? c.isTaken : old ? c.mayBeTaken : undefined}
              />
              <button
                type="button"
                onClick={() => toggle(s.id)}
                aria-label={c.removeLabel(listingName(s, language))}
                className="mt-1 min-h-11 text-base font-semibold text-ink underline underline-offset-4 hover:text-action"
              >
                {c.remove}
              </button>
            </li>
          );
        })}
      </ul>
      {gone > 0 && <p className="mt-10 text-[17px] text-mute">{c.gone(gone)}</p>}
    </div>
  );
}

export default function SavedPage() {
  return (
    <AuthGuard reason="save">
      <div className="flex min-h-screen flex-col bg-bg text-ink">
        <WebNavbar showLocale={false} showMobileTabBar={false} />
        <main className="flex-1"><SavedContent /></main>
        <SiteFooter />
      </div>
    </AuthGuard>
  );
}
