'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import WebNavbar from '@/components/web/WebNavbar';
import ListingCarousel from '@/components/ListingCarousel';
import PhotoGallery from '@/components/PhotoGallery';
import { isDirectImageUrl, enhanceImageUrl } from '@/utils/imageUtils';
import AuthModal from '@/components/shared/AuthModal';
import Toast from '@/components/shared/Toast';
import PartnerSlot from '@/components/shared/PartnerSlot';
import FreshnessPill from '@/components/listing/FreshnessPill';
import SourceBox from '@/components/listing/SourceBox';
import { persistenceService, type FetchListingByIdResult } from '@/services/persistenceService';
import { useAuth } from '@/contexts/AuthContext';
import { useSaved } from '@/contexts/SavedContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/translations';
import { useRouter } from 'next/navigation';
import { locationInLanguage } from '@/lib/locationUtils';
import { inLanguage } from '@/lib/placeNames';
import EditListingModal from '@/components/EditListingModal';
import ListingActionMenu from '@/components/ListingActionMenu';
import { TranslatedText } from '@/components/TranslatedText';
import { translateListing } from '@/lib/translationService';
import { formatPrice } from '@/utils/formatters';
import { getActiveAmenities } from '@/utils/amenityHelpers';
import { Sublet, ListingStatus, CurrencyCode } from '@/types';
import { homeCopy } from '@/lib/homeCopy';
import { timelineWindow } from '@/lib/dateWindow';
import { freshness } from '@/lib/freshness';
import { displayBedrooms, displayDateRange, displayTitle, priceDisplay } from '@/lib/listingDisplay';
import { track } from '@/lib/analytics';
import { useMountedNow } from '@/hooks/useNow';
import AmenityIcon from '@/components/shared/AmenityIcon';
import { Bath, BedDouble, Calendar, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Heart, House, MapPin, Ruler, Share2, SearchX, TriangleAlert, X } from 'lucide-react';
import { intlLocale } from '@/lib/languages';

export type ListingDetailServerResult = 'found' | 'missing' | 'error';

export interface ListingDetailClientProps {
  listingId: string;
  initialListing: Sublet | null;
  serverResult: ListingDetailServerResult;
  serverErrorMessage?: string | null;
}

// Google Maps mini-map (client-only, uses window)
const MiniMap = dynamic(() => import('@/components/listing/MiniMap'), { ssr: false });

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Direction for user-generated text so Hebrew posts read RTL while the UI stays English/LTR. */
function contentTextDir(text: string | undefined | null): 'rtl' | 'ltr' {
  if (!text?.trim()) return 'ltr';
  const he = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const lat = (text.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  if (he === 0 && lat === 0) return 'ltr';
  return he > lat ? 'rtl' : 'ltr';
}

function heLang(dir: 'rtl' | 'ltr') {
  return dir === 'rtl' ? { lang: 'he' as const } : {};
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="mb-3 h-5 w-32 rounded bg-brand-50" />
      <div className="mb-6 h-10 w-2/3 rounded bg-brand-50" />
      <div className="grid gap-10 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="h-60 rounded-2xl bg-brand-50 md:h-[400px]" />
          <div className="h-24 rounded-2xl bg-brand-50" />
        </div>
        <div className="hidden h-72 rounded-2xl bg-brand-50 lg:block" />
      </div>
    </div>
  );
}

// ─── Not Found ────────────────────────────────────────────────────────────────

function NotFound() {
  const { language } = useLanguage();
  const t = translations[language];
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center px-4">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <SearchX className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <h1 className="mb-2 font-display text-2xl font-extrabold text-ink">
        {t.listingNotFound}
      </h1>
      <p className="mb-8 text-muted">{homeCopy(language).notFoundBody}</p>
      <Link
        href="/map"
        className="flex h-12 items-center rounded-xl bg-brand-900 px-6 font-semibold text-white transition-colors hover:bg-brand-800"
      >
        {t.browse}
      </Link>
    </div>
  );
}

function FetchErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { language } = useLanguage();
  const t = translations[language];
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center px-4">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-100 text-accent-700">
        <TriangleAlert className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <h1 className="mb-2 font-display text-2xl font-extrabold text-ink">{t.listingLoadError}</h1>
      <p className="mb-2 max-w-md text-muted">{message}</p>
      <p className="mb-8 text-sm text-muted">{homeCopy(language).errorHint}</p>
      <button
        type="button"
        onClick={onRetry}
        className="flex h-12 items-center rounded-xl bg-brand-900 px-6 font-semibold text-white transition-colors hover:bg-brand-800"
      >
        {t.tryAgain}
      </button>
      <Link href="/map" className="mt-4 flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">
        {t.browse}
      </Link>
    </div>
  );
}

// ─── Lightbox ─────────────────────────────────────────────────────────────────

function Lightbox({ images, index, onIndex, onClose, language }: {
  images: string[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  language: string;
}) {
  const copy = homeCopy(language);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const n = images.length;
  const prev = useCallback(() => onIndex((index - 1 + n) % n), [index, n, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % n), [index, n, onIndex]);
  const rtl = language === 'he';

  // Focus in on open, restore on close, lock page scroll.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (n > 1 && e.key === 'ArrowRight') { e.preventDefault(); (rtl ? prev : next)(); return; }
    if (n > 1 && e.key === 'ArrowLeft') { e.preventDefault(); (rtl ? next : prev)(); return; }
    if (e.key === 'Tab') {
      const nodes = dialogRef.current?.querySelectorAll<HTMLElement>('button');
      if (!nodes?.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  const navBtn = 'absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/30';

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={copy.photoGallery}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[200] flex flex-col bg-black/95"
    >
      <div className="flex shrink-0 items-center justify-between px-4 py-3">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={copy.closeGallery}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/30"
        >
          <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </button>
        <span className="text-sm font-medium tabular-nums text-white" aria-live="polite">{copy.photoPosition(index + 1, n)}</span>
        <div className="w-11" />
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-14">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[index]}
          alt={copy.photoAlt(index + 1)}
          className="max-h-full max-w-full select-none object-contain"
          referrerPolicy="no-referrer"
          draggable={false}
        />
        {n > 1 && (
          <>
            <button type="button" onClick={prev} aria-label={copy.previousPhoto} className={`${navBtn} start-2`}>
              <ChevronLeft className="h-6 w-6 rtl:rotate-180" strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" onClick={next} aria-label={copy.nextPhoto} className={`${navBtn} end-2`}>
              <ChevronRight className="h-6 w-6 rtl:rotate-180" strokeWidth={2} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="flex shrink-0 snap-x gap-2 overflow-x-auto px-4 py-3">
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              onClick={() => onIndex(i)}
              aria-label={copy.showPhoto(i + 1, n)}
              aria-current={index === i ? 'true' : undefined}
              className={`relative h-12 w-16 shrink-0 snap-start overflow-hidden rounded-lg border-2 transition-opacity ${index === i ? 'border-white' : 'border-transparent opacity-60 hover:opacity-90'}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} className="h-full w-full object-cover" alt="" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ListingDetailClient({
  listingId,
  initialListing,
  serverResult,
}: ListingDetailClientProps) {
  const { user } = useAuth();
  const { currency } = useCurrency();

  const { savedIds, toggle: toggleSavedById, showSignInModal: savedAuthModal, closeSignInModal: closeSavedAuthModal } = useSaved();

  const [sublet, setSublet] = useState<Sublet | null>(() =>
    serverResult === 'found' ? initialListing : null,
  );
  const [isLoading, setIsLoading] = useState(() => serverResult === 'error');
  const [notFound, setNotFound] = useState(
    () => serverResult === 'missing' || listingId === '',
  );
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const router = useRouter();
  // Null until mount: relative times are rendered with the browser's clock only.
  const now = useMountedNow();

  const isSaved = listingId ? savedIds.has(listingId) : false;
  const { language: lang } = useLanguage();
  const t = translations[lang];
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [translatedSummary, setTranslatedSummary] = useState<string | null>(
    () => initialListing?.summaryTranslations?.[lang] ?? null
  );
  const [summaryTranslating, setSummaryTranslating] = useState(false);

  useEffect(() => {
    const summary = sublet?.ai_summary;
    if (!summary) { setTranslatedSummary(null); return; }
    // Use cached translation from Firestore if available (including 'en' for old listings with non-English summaries)
    const cached = sublet.summaryTranslations?.[lang];
    if (cached) { setTranslatedSummary(cached); return; }
    // For English, fall back to raw ai_summary (which is always English for new listings)
    if (lang === 'en') { setTranslatedSummary(null); return; }
    setSummaryTranslating(true);
    translateListing(sublet.id, lang, 'summary')
      .then(result => setTranslatedSummary(result && result.trim() !== summary.trim() ? result : null))
      .catch(() => setTranslatedSummary(null))
      .finally(() => setSummaryTranslating(false));
  }, [sublet?.ai_summary, sublet?.summaryTranslations, lang]);

  const loadFromClient = useCallback(async () => {
    if (!listingId) return;
    setIsLoading(true);
    setFetchError(null);
    const result: FetchListingByIdResult = await persistenceService.fetchListingById(listingId);
    switch (result.ok) {
      case true:
        setSublet(result.listing);
        setNotFound(false);
        setFetchError(null);
        break;
      case false:
        if (result.reason === 'missing') {
          setSublet(null);
          setNotFound(true);
          setFetchError(null);
        } else {
          setSublet(null);
          setNotFound(false);
          // Technical detail goes to the console; users get one message in their language.
          setFetchError('load_failed');
          if (process.env.NODE_ENV === 'development') {
            console.warn('[ListingDetail] fetchListingById failed', listingId, result);
          }
        }
        break;
    }
    setIsLoading(false);
  }, [listingId]);

  useEffect(() => {
    if (!listingId) return;
    if (serverResult === 'found' || serverResult === 'missing') return;
    void loadFromClient();
  }, [listingId, serverResult, loadFromClient]);

  const handleSave = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (!listingId) return;
    const wasSaved = savedIds.has(listingId);
    toggleSavedById(listingId);
    if (!wasSaved && user) setToastMessage(homeCopy(lang).savedToast);
  }, [listingId, user, savedIds, toggleSavedById, lang]);

  const handleShare = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: sublet ? displayTitle(sublet, lang) : homeCopy(lang).shareTitle, url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2000);
      }
    } catch {
      // cancelled by user
    }
  }, [sublet, lang]);

  const isTaken = sublet?.status === ListingStatus.TAKEN;
  // Owners manage their listing here (this used to live only on the old /listings overlay).
  const isOwner = !!user && !!sublet?.ownerId && sublet.ownerId === user.id;
  const canEdit = isOwner && !!sublet && ![
    ListingStatus.FILLED, ListingStatus.DELETED, ListingStatus.TAKEN, ListingStatus.EXPIRED,
  ].includes(sublet.status);
  const amenities = sublet ? getActiveAmenities(sublet) : [];
  const beds = sublet ? displayBedrooms(sublet) : null;
  const dateRange = sublet ? displayDateRange(sublet, lang) : null;
  const pageTitleText = sublet ? displayTitle(sublet, lang) : '';
  const pageTitleDir = contentTextDir(sublet ? pageTitleText : null);
  // Addresses are free text from the post; show one only when it is already in the UI language.
  const addressLine = sublet ? ((inLanguage(sublet.fullAddress, lang) ? sublet.fullAddress : undefined) || locationInLanguage(sublet, lang) || '') : '';
  // Hide the address line when it just repeats the title.
  const showAddress = !!addressLine && addressLine.trim().toLowerCase() !== pageTitleText.trim().toLowerCase();
  const addressDir = contentTextDir(addressLine || null);
  const summaryText = translatedSummary ?? (inLanguage(sublet?.ai_summary, lang) ? sublet?.ai_summary : null);
  const summaryDir = contentTextDir(summaryText ?? null);
  const isUiRTL = lang === 'he';
  const priceLocale = intlLocale(lang);

  const copy = homeCopy(lang);
  const timeline = sublet ? timelineWindow(sublet.startDate, sublet.endDate, lang) : null;
  const fresh = sublet && now !== null ? freshness(sublet, lang, now) : null;
  const priceState = sublet ? priceDisplay(sublet) : 'none';
  const priceText = sublet && priceState === 'ok'
    ? formatPrice(sublet.price, currency as CurrencyCode, priceLocale, sublet.currency)
    : null;
  const priceFallback = priceState === 'unclear' ? copy.priceUnclear : copy.priceOnRequest;
  const galleryImages = (sublet?.images ?? []).filter(isDirectImageUrl).map(enhanceImageUrl);
  const contactUrl = sublet?.sourceUrl;

  const facts = sublet ? [
    beds !== null ? { key: 'beds', icon: BedDouble, label: copy.factBedrooms, value: String(beds) } : null,
    sublet.parsedRooms?.bathrooms ? { key: 'baths', icon: Bath, label: copy.factBathrooms, value: String(sublet.parsedRooms.bathrooms) } : null,
    sublet.parsedRooms?.floorArea ? { key: 'size', icon: Ruler, label: copy.factSize, value: `${sublet.parsedRooms.floorArea} ${/ft/i.test(sublet.parsedRooms.floorAreaUnit ?? '') ? copy.sqft : t.sqm}` } : null,
    { key: 'type', icon: House, label: copy.factType, value: t.subletTypes[sublet.type] },
  ].filter(Boolean) as { key: string; icon: typeof Calendar; label: string; value: string }[] : [];

  const sectionTitle = 'font-display text-[22px] font-extrabold tracking-tight text-ink';
  const iconBtn = 'flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-[10px] border border-line-strong bg-white px-3 text-sm font-semibold text-ink transition-colors hover:border-brand-600';
  const contactCls = 'flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-900 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-800';
  const onContact = () => track('contact_click', { surface: 'detail' });

  const contactCta = (extra: string) => isTaken ? (
    <p className={`${contactCls} ${extra} cursor-default bg-line text-ink-soft hover:bg-line`}>{t.noLongerAvailable}</p>
  ) : contactUrl ? (
    <a href={contactUrl} target="_blank" rel="noopener noreferrer" onClick={onContact} className={`${contactCls} ${extra}`}>
      {copy.contactPoster}
      <ExternalLink className="hidden h-4 w-4 shrink-0 min-[420px]:block lg:block rtl:-scale-x-100" strokeWidth={2.2} aria-hidden="true" />
    </a>
  ) : null;

  const ownerTools = sublet && (
    <div className="flex items-center gap-2">
      {canEdit && (
        <button type="button" onClick={() => setEditOpen(true)} className={`${contactCls} flex-1`}>
          {t.edit}
        </button>
      )}
      <ListingActionMenu
        listing={sublet}
        language={lang}
        onStatusChange={updated => setSublet(updated)}
        onDelete={() => router.push('/profile')}
        onToast={msg => setToastMessage(msg)}
      />
    </div>
  );

  const showContent = sublet && !isLoading && !notFound && !fetchError;

  return (
    <div
      className="min-h-screen bg-white font-sans text-ink"
      dir={isUiRTL ? 'rtl' : 'ltr'}
      lang={lang}
    >
      {/* The contact bar replaces the tab bar on this page, so they never stack. */}
      <WebNavbar showMobileTabBar={false} />

      {/* ── Action bar (sits under the sticky navbar) ── */}
      <div className="sticky top-16 z-30 border-b border-line bg-white md:top-[72px]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-1.5 md:px-6">
          <Link href="/map" className="flex h-11 items-center gap-1 rounded-[10px] pe-3 ps-2 text-sm font-semibold text-ink hover:bg-brand-50">
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" strokeWidth={2.4} aria-hidden="true" />
            {t.backToMap}
          </Link>
          {sublet && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                aria-pressed={isSaved}
                aria-label={isSaved ? t.saved : t.saveListing}
                className={`${iconBtn} ${isSaved ? 'text-accent-700' : ''}`}
              >
                <Heart className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} strokeWidth={2} aria-hidden="true" />
                <span className="hidden sm:inline" aria-hidden="true">{isSaved ? t.saved : t.saveListing}</span>
              </button>
              <button type="button" onClick={handleShare} aria-label={shareCopied ? t.copied : copy.share} className={iconBtn}>
                <Share2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span className="hidden sm:inline" aria-hidden="true">{shareCopied ? t.copied : copy.share}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Content ── */}
      <main className="mx-auto max-w-[1200px] px-4 pb-32 pt-4 md:px-6 md:pt-6 lg:pb-16">
        {isLoading ? (
          <DetailSkeleton />
        ) : fetchError ? (
          <FetchErrorState message={copy.listingLoadError} onRetry={loadFromClient} />
        ) : notFound || !sublet ? (
          <NotFound />
        ) : (
          // Mobile reads photo, title, price, source. Desktop puts the title on top
          // and the price + contact panel beside the photos, above the fold.
          <div className="grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-3">
            {/* Photos */}
            <div className="lg:col-span-2 lg:row-start-2">
              {galleryImages.length > 0 ? (
                <PhotoGallery
                  images={galleryImages}
                  alt={pageTitleText}
                  sourceUrl={sublet.sourceUrl}
                  onShowAll={() => setLightboxIndex(0)}
                  onImageClick={i => setLightboxIndex(i)}
                />
              ) : (
                <div className="overflow-hidden rounded-2xl">
                  <ListingCarousel
                    id={sublet.id}
                    images={sublet.images}
                    sourceUrl={sublet.sourceUrl}
                    photoCount={sublet.photoCount}
                    aspectRatio="aspect-[4/3] md:aspect-[16/8]"
                  />
                </div>
              )}
            </div>

            {/* Title */}
            <header className="flex flex-col gap-2.5 lg:col-span-3 lg:row-start-1">
              <div className="flex min-h-6 flex-wrap items-center gap-2">
                {isTaken ? (
                  <span className="rounded-[12px] bg-ink px-2.5 py-0.5 text-xs font-semibold text-white">{t.taken}</span>
                ) : fresh ? (
                  <FreshnessPill freshness={fresh} />
                ) : null}
              </div>
              <h1
                className="font-display text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-balance md:text-[36px]"
                dir={pageTitleDir}
                {...heLang(pageTitleDir)}
              >
                {pageTitleText}
              </h1>
              {showAddress && (
                <p className="flex items-center gap-1.5 self-start text-[15px] text-ink-soft" dir={addressDir} {...heLang(addressDir)}>
                  <MapPin className="h-4 w-4 shrink-0 text-brand-600" strokeWidth={2} aria-hidden="true" />
                  {addressLine}
                </p>
              )}
            </header>

            {/* Main column */}
            <div className="flex min-w-0 flex-col gap-8 lg:col-span-2 lg:row-start-3">
              {/* Price + dates (mobile: the panel is a sticky bar, so show them here too) */}
              <section className="flex flex-col gap-3 lg:hidden">
                {priceText ? (
                  <p className="flex items-baseline gap-1">
                    <span className="text-[28px] font-bold tabular-nums tracking-tight text-ink">{priceText}</span>
                    <span className="text-ink-soft">{copy.perMonth}</span>
                  </p>
                ) : (
                  <p className="text-lg font-semibold text-ink-soft">{priceFallback}</p>
                )}
                <DateBlock dateRange={dateRange} timeline={timeline} />
              </section>

              {facts.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {facts.map(f => (
                    <li key={f.key} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-[15px] text-ink">
                      <f.icon className="h-4 w-4 shrink-0 text-brand-600" strokeWidth={2} aria-hidden="true" />
                      <span className="text-ink-soft">{f.label}</span>
                      <span className="font-semibold">{f.value}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-6 lg:hidden">
                <SourceBox sublet={sublet} language={lang} now={now} />
                <PartnerSlot city={sublet.city} language={lang} />
              </div>

              {/* About */}
              {(summaryTranslating || summaryText || sublet.originalText?.trim()) && (
                <section className="flex flex-col gap-4">
                  <h2 className={sectionTitle}>{t.aboutThisPlace}</h2>
                  {summaryTranslating ? (
                    <div className="space-y-2" aria-busy="true">
                      <div className="h-4 w-full animate-pulse rounded bg-brand-50" />
                      <div className="h-4 w-4/5 animate-pulse rounded bg-brand-50" />
                    </div>
                  ) : summaryText ? (
                    <p className="max-w-[68ch] whitespace-pre-line text-base leading-relaxed text-ink" dir={summaryDir} {...heLang(summaryDir)}>
                      {summaryText}
                    </p>
                  ) : null}

                  {sublet.originalText?.trim() ? (
                    <details className="group rounded-2xl border border-line" open={!summaryText}>
                      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 [&::-webkit-details-marker]:hidden">
                        <span className="flex-1 text-sm font-semibold text-ink">
                          <span className="group-open:hidden">{copy.showOriginal}</span>
                          <span className="hidden group-open:inline">{copy.hideOriginal}</span>
                        </span>
                        <ChevronDown className="h-4 w-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" strokeWidth={2.2} aria-hidden="true" />
                      </summary>
                      <div className="border-t border-line px-4 py-4">
                        <TranslatedText listingId={sublet.id} text={sublet.originalText} language={lang} />
                      </div>
                    </details>
                  ) : null}
                </section>
              )}

              {/* Amenities */}
              {amenities.length > 0 && (
                <section className="flex flex-col gap-4">
                  <h2 className={sectionTitle}>{t.whatThisPlaceOffers}</h2>
                  <ul className="grid grid-cols-2 gap-x-6 gap-y-3.5 md:grid-cols-3">
                    {amenities.map(item => (
                      <li key={item.key} className="flex items-center gap-3 text-[15px] text-ink">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                          <AmenityIcon amenity={item.key} className="h-[18px] w-[18px]" />
                        </span>
                        {(t as unknown as Record<string, string>)[item.tKey] || item.labelEn}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Location */}
              <section className="flex flex-col gap-3">
                <h2 className={sectionTitle}>{t.locationHeading}</h2>
                <div className="flex flex-wrap items-center gap-2 text-[15px] text-ink-soft">
                  <span>{pageTitleText}</span>
                  {sublet.pin_status === 'approximate' && (
                    <span className="rounded-[12px] bg-accent-100 px-2.5 py-0.5 text-xs font-semibold text-accent-700">{copy.approxLocation}</span>
                  )}
                </div>
                {sublet.lat && sublet.lng ? (
                  <div className="overflow-hidden rounded-2xl border border-line">
                    <MiniMap lat={sublet.lat} lng={sublet.lng} price={sublet.price} currency={sublet.currency} />
                    <a
                      href={`https://www.google.com/maps?q=${sublet.lat},${sublet.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 items-center justify-end gap-1 border-t border-line px-4 text-sm font-semibold text-brand-700 hover:underline"
                    >
                      {t.openInGoogleMaps}
                      <ExternalLink className="h-3.5 w-3.5 rtl:-scale-x-100" strokeWidth={2.2} aria-hidden="true" />
                    </a>
                  </div>
                ) : null}
              </section>
            </div>

            {/* ── Contact panel (desktop) ── */}
            <aside className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-2 lg:block">
              <div className="sticky top-[136px] flex flex-col gap-5">
                <div className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-6 shadow-[0_12px_32px_rgba(17,26,36,0.08)]">
                  {priceText ? (
                    <p className="flex items-baseline gap-1">
                      <span className="text-[32px] font-bold tabular-nums tracking-tight text-ink">{priceText}</span>
                      <span className="text-ink-soft">{copy.perMonth}</span>
                    </p>
                  ) : (
                    <p className="text-lg font-semibold text-ink-soft">{priceFallback}</p>
                  )}
                  <DateBlock dateRange={dateRange} timeline={timeline} />
                  {isOwner ? (
                    <div className="flex flex-col gap-2">
                      <span className="self-start rounded-[12px] bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">{copy.yourListing}</span>
                      {ownerTools}
                    </div>
                  ) : contactCta('w-full')}
                  <p className="text-center text-xs leading-relaxed text-ink-soft">{copy.noFeesNote}</p>
                </div>
                <SourceBox sublet={sublet} language={lang} now={now} />
                <PartnerSlot city={sublet.city} language={lang} />
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* ── Mobile contact bar ── */}
      {showContent && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <div className="min-w-[96px] flex-1">
            {priceText ? (
              <p className="whitespace-nowrap text-lg font-bold tabular-nums text-ink">
                {priceText}<span className="text-sm font-normal text-ink-soft"> {copy.perMonth}</span>
              </p>
            ) : (
              <p className="text-sm font-semibold text-ink-soft">{priceFallback}</p>
            )}
            {dateRange && <p className="truncate text-xs text-ink-soft">{dateRange}</p>}
          </div>
          {isOwner ? <div className="shrink-0">{ownerTools}</div> : contactCta('min-w-0 shrink px-4 text-center text-sm')}
        </div>
      )}

      {lightboxIndex !== null && galleryImages.length > 0 && (
        <Lightbox
          images={galleryImages}
          index={Math.min(lightboxIndex, galleryImages.length - 1)}
          onIndex={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
          language={lang}
        />
      )}

      {/* ── Auth Modal (save flow, triggered by SavedContext) ── */}
      {savedAuthModal && (
        <AuthModal
          reason="save"
          initialMode="signup"
          onSuccess={closeSavedAuthModal}
          onClose={closeSavedAuthModal}
        />
      )}

      {/* ── Edit (owner) ── */}
      {editOpen && sublet && (
        <EditListingModal
          listing={sublet}
          language={lang}
          onClose={() => setEditOpen(false)}
          onUpdate={updated => setSublet(updated)}
          onSuccess={(msg, updated) => {
            setEditOpen(false);
            setSublet(updated);
            setToastMessage(msg);
          }}
        />
      )}

      {toastMessage && (
        <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
      )}
    </div>
  );
}

function DateBlock({ dateRange, timeline }: { dateRange: string | null; timeline: ReturnType<typeof timelineWindow> }) {
  if (!dateRange) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
        <Calendar className="h-4 w-4 shrink-0 text-brand-600" strokeWidth={2} aria-hidden="true" />
        {dateRange}
      </p>
      {timeline && (
        <div className="flex flex-col gap-1.5" aria-hidden="true">
          <div className="relative h-2 rounded-full bg-brand-100">
            <div className="absolute inset-y-0 rounded-full bg-brand-600" style={{ insetInlineStart: `${timeline.left}%`, width: `${timeline.width}%` }} />
          </div>
          <div className="flex justify-between text-[11px] uppercase text-ink-soft">
            {timeline.months.map(m => <span key={m}>{m}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}
