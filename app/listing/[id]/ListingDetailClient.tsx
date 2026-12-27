'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import ListingGallery from '@/components/listing/ListingGallery';
import SimilarPlaces from '@/components/listing/SimilarPlaces';
import ProblemView, { lifeguardPhoto } from '@/components/shared/ProblemView';
import { stage5Copy } from '@/lib/stage5Copy';
import { seaPagesCopy } from '@/lib/seaPagesCopy';
import DateStrip from '@/components/ui/DateStrip';
import { Button, ButtonLink, buttonClass } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/ui/Spinner';
import { isDirectImageUrl, enhanceImageUrl } from '@/utils/imageUtils';
import AuthModal from '@/components/shared/AuthModal';
import Toast from '@/components/shared/Toast';
import PartnerSlot from '@/components/shared/PartnerSlot';
import { persistenceService, type FetchListingByIdResult } from '@/services/persistenceService';
import { useAuth } from '@/contexts/AuthContext';
import { useSaved } from '@/contexts/SavedContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useRouter } from 'next/navigation';
import EditListingModal from '@/components/EditListingModal';
import ListingActionMenu from '@/components/ListingActionMenu';
import { translateListing } from '@/lib/translationService';
import { formatPrice } from '@/utils/formatters';
import { normalizeAmenities } from '@/utils/amenityHelpers';
import { Sublet, ListingStatus, CurrencyCode } from '@/types';
import { homeCopy } from '@/lib/homeCopy';
import { seaCopy } from '@/lib/seaCopy';
import { priceDisplay } from '@/lib/listingDisplay';
import { listingName } from '@/lib/listingName';
import { quietSummary } from '@/lib/summaryText';
import { amenityLine } from '@/lib/amenityWords';
import { cardName, dateStrip, isoDate, kindLine, mayBeTaken, shortDay, sourceSentence } from '@/lib/placeLines';
import { propertyTypeOf } from '@/lib/propertyType';
import { CITIES, isInCity } from '@/lib/areas/cities';
import { inLanguage } from '@/lib/placeNames';
import { track } from '@/lib/analytics';
import { useMountedNow } from '@/hooks/useNow';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { intlLocale } from '@/lib/languages';

export type ListingDetailServerResult = 'found' | 'missing' | 'error';

export interface ListingDetailClientProps {
  listingId: string;
  initialListing: Sublet | null;
  serverResult: ListingDetailServerResult;
  serverErrorMessage?: string | null;
}

// Listing page (design/DESIGN.md, design/screens/Listing.html). The page that
// has to create desire: photos first, a quiet title, the price panel with one
// filled button, then what we know and, plainly, what we don't.

const PAD = 'px-[clamp(20px,4vw,56px)]';

/** Direction for user-generated text so Hebrew posts read RTL while the UI stays English/LTR. */
function contentTextDir(text: string | undefined | null): 'rtl' | 'ltr' {
  if (!text?.trim()) return 'ltr';
  const he = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const lat = (text.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  if (he === 0 && lat === 0) return 'ltr';
  return he > lat ? 'rtl' : 'ltr';
}

// ─── Loading, missing, failed ────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div aria-busy="true">
      <LoadingBlock className="mx-[clamp(12px,4vw,56px)] h-[clamp(360px,46vw,600px)] !rounded-panel" />
      <div className={`${PAD} flex flex-col gap-4 pt-10`}>
        <LoadingBlock className="h-14 w-2/3 max-w-[560px]" />
        <LoadingBlock className="h-6 w-1/3 max-w-[300px]" />
      </div>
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

  const [sublet, setSublet] = useState<Sublet | null>(() => (serverResult === 'found' ? initialListing : null));
  const [isLoading, setIsLoading] = useState(() => serverResult === 'error');
  const [notFound, setNotFound] = useState(() => serverResult === 'missing' || listingId === '');
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [reported, setReported] = useState(false);
  const router = useRouter();
  // Null until mount: relative times are rendered with the browser's clock only.
  const now = useMountedNow();

  const isSaved = listingId ? savedIds.has(listingId) : false;
  const { language: lang } = useLanguage();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [translatedSummary, setTranslatedSummary] = useState<string | null>(
    () => initialListing?.summaryTranslations?.[lang] ?? null,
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
  }, [sublet?.ai_summary, sublet?.summaryTranslations, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadFromClient = useCallback(async () => {
    if (!listingId) return;
    setIsLoading(true);
    setFetchError(null);
    const result: FetchListingByIdResult = await persistenceService.fetchListingById(listingId);
    if (result.ok === true) {
      setSublet(result.listing);
      setNotFound(false);
    } else if ((result as Extract<FetchListingByIdResult, { ok: false }>).reason === 'missing') {
      setSublet(null);
      setNotFound(true);
    } else {
      setSublet(null);
      setNotFound(false);
      // Technical detail goes to the console; users get one message in their language.
      setFetchError('load_failed');
      if (process.env.NODE_ENV === 'development') {
        console.warn('[ListingDetail] fetchListingById failed', listingId, result);
      }
    }
    setIsLoading(false);
  }, [listingId]);

  useEffect(() => {
    if (!listingId) return;
    if (serverResult === 'found' || serverResult === 'missing') return;
    void loadFromClient();
  }, [listingId, serverResult, loadFromClient]);

  const handleSave = useCallback(() => {
    if (!listingId) return;
    const wasSaved = savedIds.has(listingId);
    toggleSavedById(listingId);
    if (!wasSaved && user) setToastMessage(homeCopy(lang).savedToast);
  }, [listingId, user, savedIds, toggleSavedById, lang]);

  const c = seaCopy(lang);
  const home = homeCopy(lang);
  const isUiRTL = lang === 'he';

  const isTaken = sublet?.status === ListingStatus.TAKEN;
  // Owners manage their listing here (this used to live only on the old /listings overlay).
  const isOwner = !!user && !!sublet?.ownerId && sublet.ownerId === user.id;
  const showTaken = !isOwner && (sublet?.status === ListingStatus.TAKEN || sublet?.status === ListingStatus.FILLED);
  const s5 = stage5Copy(lang);
  const pc = seaPagesCopy(lang);
  const canEdit = isOwner && !!sublet && ![
    ListingStatus.FILLED, ListingStatus.DELETED, ListingStatus.TAKEN, ListingStatus.EXPIRED,
  ].includes(sublet.status);

  // A calm name from the public facts (lib/listingName.ts), in the page language.
  const title = sublet ? listingName(sublet, lang) : '';
  const area = sublet ? cardName(sublet, lang) : '';
  const kind = sublet ? kindLine(sublet, lang) : null;

  // Collected listings show the summary, never the post. What owners write on
  // SubHub is theirs to show in full.
  const ownText = sublet?.ownerId ? sublet.originalText?.trim() || null : null;
  const rawSummary = translatedSummary ?? (inLanguage(sublet?.ai_summary, lang) ? sublet?.ai_summary ?? null : null);
  // Sales words ("Charming", "Stunning") are dropped at display time where the sentence still reads well.
  const summaryText = rawSummary ? quietSummary(rawSummary, lang) : null;
  const description = ownText ?? summaryText;
  const descriptionDir = contentTextDir(description);

  const priceState = sublet ? priceDisplay(sublet) : 'none';
  const priceText = sublet && priceState === 'ok'
    ? formatPrice(sublet.price, currency as CurrencyCode, intlLocale(lang), sublet.currency)
    : null;
  const galleryImages = (sublet?.images ?? []).filter(isDirectImageUrl).map(enhanceImageUrl);
  const contactUrl = sublet?.sourceUrl || '';
  const onFacebook = /(^|\.)facebook\.com|fb\.com/i.test((() => { try { return new URL(contactUrl).hostname; } catch { return ''; } })());
  const old = sublet ? mayBeTaken(sublet, lang, now) : false;

  // Dates in words, always above the strip.
  const start = isoDate(sublet?.startDate);
  const end = isoDate(sublet?.endDate);
  const strip = sublet ? dateStrip(sublet.startDate, sublet.endDate, lang) : null;
  const dateHeading = start && end && end > start
    ? c.yoursFromTo(shortDay(start, lang), shortDay(end, lang))
    : start ? c.freeFrom(shortDay(start, lang))
    : end ? c.freeUntil(shortDay(end, lang))
    : null;

  // Good to know: only what the data says. False often means "not mentioned", so only yes is shown.
  const amenities = sublet ? normalizeAmenities(sublet) : {};
  const kindOf = sublet ? propertyTypeOf(sublet) : 'unknown';
  const facts = sublet ? [
    amenities.furnished === true ? { label: c.furnished, value: c.yes } : null,
    amenities.petFriendly === true || sublet.apartment_details?.is_pet_friendly === true ? { label: c.pets, value: c.petsAllowed } : null,
    amenities.utilitiesIncluded === true ? { label: c.bills, value: c.billsIncluded } : null,
    // "Entire place" already says there are no roommates: the row is only for rooms.
    kindOf === 'private_room' || kindOf === 'shared_room' ? { label: c.roommates, value: c.roommatesShared } : null,
    amenityLine(amenities, lang),
  ].filter((f): f is { label: string; value: string } => f !== null) : [];

  const source = sublet ? sourceSentence(sublet, lang, now) : null;
  const mapCity = sublet ? Object.values(CITIES).find(city => isInCity(sublet.city, city)) : undefined;
  const mapHref = `/map?${new URLSearchParams({ ...(mapCity ? { city: mapCity.slug } : {}), listing: listingId }).toString()}`;

  const onContact = () => track('contact_click', { surface: 'detail' });

  // ── Price panel: soft, big price, one filled button, Save and On the map below it.
  const pricePanel = sublet && (
    <aside className="flex flex-col gap-3.5 self-start rounded-panel bg-soft p-7 text-ink">
      {priceText ? (
        <p className="m-0 flex flex-wrap items-baseline gap-x-2.5">
          <span className="font-display text-[50px] leading-none tabular-nums">{priceText}</span>
          <span className="text-[17px]">{c.aMonth}</span>
        </p>
      ) : (
        <p className="m-0 font-display text-[30px] leading-tight">{priceState === 'unclear' ? c.priceUnclear : c.priceMissing}</p>
      )}
      <p className="m-0 mb-1.5 text-[17px]">{c.dealDirect}</p>
      {isTaken ? (
        <p className="m-0 rounded-control bg-warm px-4 py-3 text-base">{c.takenNote}</p>
      ) : old ? (
        <p className="m-0 rounded-control bg-warm px-4 py-3 text-base">{c.mayBeTaken}</p>
      ) : null}

      {isOwner ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-base font-semibold">{c.yourListing}</p>
          <div className="flex items-center gap-2">
            {canEdit && (
              <Button size="md" className="flex-1" onClick={() => setEditOpen(true)}>{c.edit}</Button>
            )}
            <ListingActionMenu
              listing={sublet}
              language={lang}
              onStatusChange={updated => setSublet(updated)}
              onDelete={() => router.push('/profile')}
              onToast={msg => setToastMessage(msg)}
            />
          </div>
        </div>
      ) : isTaken ? (
        <span role="link" aria-disabled="true" className={buttonClass('filled', 'lg', 'w-full')}>{c.noLongerAvailable}</span>
      ) : contactUrl ? (
        <ButtonLink href={contactUrl} external variant="filled" size="lg" className="w-full" onClick={onContact}>
          {onFacebook ? c.messageOnFacebook : c.writeToThem}
        </ButtonLink>
      ) : null}

      <div className="flex flex-wrap gap-2.5">
        <Button variant="outlined" size="lg" className="flex-[1_1_110px]" aria-pressed={isSaved} onClick={handleSave}>
          {isSaved ? c.saved : c.save}
        </Button>
        <ButtonLink href={mapHref} variant="outlined" size="lg" className="flex-[1_1_130px]">{c.onTheMap}</ButtonLink>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg font-sans text-ink" dir={isUiRTL ? 'rtl' : 'ltr'} lang={lang}>
      <WebNavbar showMobileTabBar={false} showLocale={false} />

      <main className="flex-1">
        {isLoading ? (
          <DetailSkeleton />
        ) : fetchError ? (
          <ProblemView title={c.loadErrorTitle} body={<p className="m-0">{c.loadErrorBody}</p>} photo={lifeguardPhoto(pc.photoLifeguard, pc.photoBy('Guy Tsror'))}>
            <Button onClick={loadFromClient}>{c.tryAgain}</Button>
            <ButtonLink href="/" variant="outlined" size="lg">{c.goHome}</ButtonLink>
          </ProblemView>
        ) : notFound || !sublet ? (
          <ProblemView title={c.notFoundTitle} body={<p className="m-0">{c.notFoundBody}</p>} photo={lifeguardPhoto(pc.photoLifeguard, pc.photoBy('Guy Tsror'))}>
            <ButtonLink href="/map">{c.seeTheMap}</ButtonLink>
          </ProblemView>
        ) : showTaken ? (
          // "This one's taken." (design/pictures 15 and 16): three live places instead.
          <div className="mx-auto max-w-[1280px]">
            <div className={`${PAD} flex flex-col gap-5 pb-10 pt-[clamp(36px,5vw,64px)]`}>
              <h1 className="m-0 font-display text-[clamp(40px,5vw,64px)] leading-[1.04] text-ink">{s5.takenTitle}</h1>
              <p className="m-0 max-w-[34rem] text-lg text-ink">{s5.takenBody(title)}</p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/map">{s5.seeTheMap}</ButtonLink>
                <ButtonLink href={`/alerts?q=${encodeURIComponent(area)}`} variant="outlined" size="lg">{s5.getAlerts}</ButtonLink>
              </div>
            </div>
            <SimilarPlaces sublet={sublet} language={lang} currency={currency} now={now} bare />
          </div>
        ) : (
          <>
            <div className="mx-auto max-w-[1280px]">
            <ListingGallery
              images={galleryImages}
              title={title}
              area={area}
              language={lang}
              onOpen={i => setLightboxIndex(i)}
            />

            <div className={`${PAD} pt-[clamp(28px,4vw,52px)]`}>
              <h1
                className="m-0 mb-2 max-w-[22ch] font-display text-[clamp(40px,5vw,64px)] leading-[1.04] text-balance break-words text-ink"
              >
                {title}
              </h1>
              {kind && <p className="m-0 text-[clamp(19px,1.6vw,21px)]">{kind}</p>}
            </div>

            <div className={`${PAD} grid grid-cols-1 gap-x-[72px] gap-y-9 pb-[clamp(36px,4vw,56px)] pt-7 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]`}>
              {/* On a phone the price panel comes before the description. */}
              <div className="lg:col-start-2 lg:row-start-1">{pricePanel}</div>

              <div className="flex min-w-0 flex-col gap-7 lg:col-start-1 lg:row-start-1">
                {summaryTranslating && !ownText ? (
                  <div className="flex max-w-[620px] flex-col gap-2" aria-busy="true">
                    <LoadingBlock className="h-5 w-full !rounded-md" />
                    <LoadingBlock className="h-5 w-4/5 !rounded-md" />
                  </div>
                ) : description ? (
                  <p className="m-0 max-w-[620px] whitespace-pre-line text-lg" dir={descriptionDir}>{description}</p>
                ) : null}

                {facts.length > 0 && (
                  <section aria-labelledby="good-to-know" className="max-w-[620px]">
                    <h2 id="good-to-know" className="m-0 mb-2 text-xl font-bold">{c.goodToKnow}</h2>
                    <dl className="m-0 grid grid-cols-[minmax(7rem,max-content)_1fr]">
                      {facts.map(f => (
                        <div key={f.label} className="contents">
                          <dt className="border-t border-line py-3 pe-8 text-mute">{f.label}</dt>
                          <dd className="m-0 border-t border-line py-3">{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                {dateHeading ? (
                  <DateStrip months={strip} heading={dateHeading} />
                ) : (
                  <p className="m-0 max-w-[620px] rounded-control bg-warm px-4 py-3 text-base">{c.noDates}</p>
                )}

                <section aria-labelledby="where-from" className="max-w-[620px] border-t border-line pt-6">
                  <h2 id="where-from" className="m-0 mb-2 text-xl font-bold">{c.whereFrom}</h2>
                  <p className="m-0 min-h-[3em]">{source ?? '\u00a0'}</p>
                  {sublet.sourceUrl && !sublet.ownerId && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-6" aria-live="polite">
                      <a
                        href={sublet.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track('source_post_click', { surface: 'detail_source' })}
                        className={buttonClass('text')}
                      >
                        {c.readOriginal}
                      </a>
                      {reported ? (
                        <span className="inline-flex min-h-11 items-center text-mute">{home.reportTakenThanks}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { track('report_taken', { surface: 'detail_source' }); setReported(true); }}
                          className={buttonClass('text', 'md', 'font-medium')}
                        >
                          {home.reportTaken}
                        </button>
                      )}
                    </div>
                  )}
                </section>

                <PartnerSlot city={sublet.city} language={lang} />
              </div>
            </div>

            <SimilarPlaces sublet={sublet} language={lang} currency={currency} now={now} />
            </div>
          </>
        )}
      </main>

      <SiteFooter />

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
