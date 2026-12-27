'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import WebNavbar from '@/components/web/WebNavbar';
import PlaceCard from '@/components/ui/PlaceCard';
import { LoadingBlock } from '@/components/ui/Spinner';
import { buttonClass } from '@/components/ui/Button';
import Link from 'next/link';
import AuthModal from '@/components/shared/AuthModal';
import { persistenceService } from '@/services/persistenceService';
import { useSaved } from '@/contexts/SavedContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { CurrencyCode, SubletType, type Filters, type Sublet } from '@/types';
import { CITY_CENTERS } from '@/constants';
import { matchesFreeText } from '@/lib/searchMatch';
import { useCityScope } from '@/hooks/useCityScope';
import { CITIES, isInCity } from '@/lib/areas/cities';
import { postTime } from '@/lib/freshness';
import { INITIAL_FILTERS, PRICE_MAX_ILS, matchesFilters } from '@/lib/listingFilters';
import { useMountedNow } from '@/hooks/useNow';
import { track, trackVisit } from '@/lib/analytics';
import { formatPrice } from '@/utils/formatters';
import { intlLocale } from '@/lib/languages';
import { isDirectImageUrl } from '@/utils/imageUtils';
import { isoDate, shortDay } from '@/lib/placeLines';
import { listingName } from '@/lib/listingName';
import { priceDisplay } from '@/lib/listingDisplay';
import { convertAmount } from '@/lib/currencyService';
import { seaCopy } from '@/lib/seaCopy';
import { seaPagesCopy } from '@/lib/seaPagesCopy';

const MapVisualizer = dynamic(() => import('@/components/MapVisualizer'), { ssr: false });

// The map page (design/screens/Map.html, pictures 04 to 06): one responsive
// page. A search bar (Where, Dates, Monthly budget, More filters), an inline
// filters panel, the places as cards and the map beside them. On phones the map
// comes first. The URL carries the search, so the home search and shared links
// open the same view: ?q=Florentin&from=2027-01-01&to=2027-02-01&max=5000.

type Stay = 'weeks' | 'months' | 'year';
type Sort = 'complete' | 'newest' | 'priceAsc' | 'priceDesc';

/** Monthly budget choices, in shekels (shown in the visitor's currency). */
const BUDGETS = [3000, 4000, 5000, 6000, 8000, 10000, 15000];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;

function stayOf(s: Sublet): Stay | null {
  const a = isoDate(s.startDate);
  const b = isoDate(s.endDate);
  if (!a || !b || b <= a) return null;
  const days = (b.getTime() - a.getTime()) / DAY;
  return days < 35 ? 'weeks' : days < 330 ? 'months' : 'year';
}

const hasPhoto = (s: Sublet) => (s.images ?? []).some(isDirectImageUrl);
const hasExactDates = (s: Sublet) => !!isoDate(s.startDate) && !!isoDate(s.endDate);
/** "Most complete first": three or more photos, a price and at least one date. */
const isComplete = (s: Sublet) =>
  (s.images ?? []).filter(isDirectImageUrl).length >= 3 && priceDisplay(s) === 'ok' && (!!isoDate(s.startDate) || !!isoDate(s.endDate));

interface Extra { stay: Stay | null; photos: boolean; exactDates: boolean }
const INITIAL_EXTRA: Extra = { stay: null, photos: true, exactDates: false };

function ToggleChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-12 rounded-control border px-5 text-[17px] font-semibold transition-colors duration-150 motion-reduce:transition-none ${
        on ? 'border-action bg-action text-white hover:bg-action-hover' : 'border-ink bg-transparent text-ink hover:bg-white'
      }`}
    >
      {children}
    </button>
  );
}

function BarField({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 flex-[1_1_140px] px-4 py-2.5 field-cell rounded-control focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[-3px] focus-within:outline-action">
      <label htmlFor={htmlFor} className="block text-sm text-mute">{label}</label>
      {children}
    </div>
  );
}

const BAR_INPUT = 'block w-full min-h-7 border-0 bg-transparent p-0 py-0.5 text-[17px] font-semibold text-ink placeholder:font-semibold placeholder:text-ink focus:outline-none focus-visible:outline-none';

export default function SeaMapPage() {
  const { language } = useLanguage();
  const { currency } = useCurrency();
  const c = seaPagesCopy(language);
  const sc = seaCopy(language);
  const locale = intlLocale(language);
  const now = useMountedNow();
  const { showSignInModal: savedAuthModal, closeSignInModal: closeSavedAuthModal } = useSaved();

  const [sublets, setSublets] = useState<Sublet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [extra, setExtra] = useState<Extra>(INITIAL_EXTRA);
  const [where, setWhere] = useState('');
  const [sort, setSort] = useState<Sort>('complete');
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [cityFlyTo, setCityFlyTo] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [urlRead, setUrlRead] = useState(false);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const moveInRef = useRef<HTMLInputElement>(null);
  const pendingListing = useRef<string | null>(null);

  useEffect(() => {
    const off = persistenceService.onListingsChanged(
      data => { setSublets(data); setLoadError(false); setIsLoading(false); },
      () => { setSublets([]); setLoadError(true); setIsLoading(false); },
    );
    return off;
  }, [attempt]);
  useEffect(() => { trackVisit(); }, []);

  // ?city=…&area=…&type=… from the city page and shared links.
  const scope = useCityScope(filters, setFilters, setCityFlyTo);
  // With nothing asked for, open on the city with the most places (today Tel Aviv).
  const defaultCityDone = useRef(false);
  const [byDefault, setByDefault] = useState(false);

  // ?q=…&from=…&to=…&max=…&listing=… from the home search and the listing page.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const q = p.get('q') ?? '';
    const from = p.get('from') ?? '';
    const to = p.get('to') ?? '';
    const max = Number(p.get('max'));
    if (q) {
      setWhere(q);
      const city = Object.keys(CITY_CENTERS).find(k => k.toLowerCase() === q.trim().toLowerCase());
      if (city) setCityFlyTo(CITY_CENTERS[city]);
    }
    setFilters(f => ({
      ...f,
      startDate: ISO.test(from) ? from : '',
      endDate: ISO.test(to) ? to : '',
      maxPrice: max > 0 && max < PRICE_MAX_ILS ? max : PRICE_MAX_ILS,
    }));
    pendingListing.current = p.get('listing');
    setUrlRead(true);
  }, []);

  // Keep the search in the URL, next to the city scope's own parameters.
  useEffect(() => {
    if (!urlRead) return;
    const p = new URLSearchParams(window.location.search);
    const set = (k: string, v: string | undefined) => (v ? p.set(k, v) : p.delete(k));
    set('q', where.trim() || undefined);
    set('from', filters.startDate || undefined);
    set('to', filters.endDate || undefined);
    set('max', filters.maxPrice < PRICE_MAX_ILS ? String(filters.maxPrice) : undefined);
    p.delete('listing');
    const qs = p.toString();
    window.history.replaceState(window.history.state, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [urlRead, where, filters.startDate, filters.endDate, filters.maxPrice]);

  useEffect(() => {
    if (defaultCityDone.current || isLoading || !urlRead || !scope.urlRead || sublets.length === 0) return;
    defaultCityDone.current = true;
    const p = new URLSearchParams(window.location.search);
    if (scope.city || p.get('q') || p.get('listing') || p.get('area')) return;
    const best = Object.values(CITIES)
      .map(city => ({ city, n: sublets.filter(s => isInCity(s.city, city)).length }))
      .sort((a, b) => b.n - a.n)[0];
    if (best && best.n > 0) { scope.chooseCity(best.city); setByDefault(true); }
  }, [isLoading, urlRead, scope, sublets]);
  const seeAllCities = () => { scope.clearScope(); setByDefault(false); };

  // "On the map" from a listing page: pick its pin once the places are in.
  useEffect(() => {
    const id = pendingListing.current;
    if (!id || isLoading) return;
    const s = sublets.find(x => x.id === id);
    pendingListing.current = null;
    if (s?.lat && s?.lng) {
      setSelectedId(id);
      setCityFlyTo({ lat: s.lat, lng: s.lng, zoom: 15 });
    }
  }, [isLoading, sublets]);

  const nowTs = now ?? Date.now();
  const matchesExtra = useCallback((s: Sublet, e: Extra) =>
    (!e.photos || hasPhoto(s)) && (!e.exactDates || hasExactDates(s)) && (!e.stay || stayOf(s) === null || stayOf(s) === e.stay), []);
  const run = useCallback((f: Filters, e: Extra, q: string) =>
    sublets.filter(s => matchesFreeText(s, q) && scope.matches(s) && matchesFilters(s, f, nowTs) && matchesExtra(s, e)),
  [sublets, scope.matches, nowTs, matchesExtra]);

  const results = useMemo(() => run(filters, extra, where), [run, filters, extra, where]);
  const sorted = useMemo(() => {
    const list = [...results];
    if (sort === 'complete') list.sort((a, b) => Number(isComplete(b)) - Number(isComplete(a)) || postTime(b).ts - postTime(a).ts);
    else if (sort === 'newest') list.sort((a, b) => postTime(b).ts - postTime(a).ts);
    else {
      const ils = (s: Sublet) => (priceDisplay(s) === 'ok' ? convertAmount(s.price, s.currency || 'ILS', 'ILS') : Infinity);
      list.sort((a, b) => (sort === 'priceAsc' ? ils(a) - ils(b) : (ils(b) === Infinity ? -1 : ils(b)) - (ils(a) === Infinity ? -1 : ils(a))));
    }
    return list;
  }, [results, sort]);

  // ─── Search bar values ────────────────────────────────────────────────────
  const money = (ils: number) => formatPrice(ils, currency as CurrencyCode, locale, 'ILS');
  const from = isoDate(filters.startDate);
  const to = isoDate(filters.endDate);
  const datesText = from && to ? c.dateRange(shortDay(from, language), shortDay(to, language))
    : from ? c.dateFrom(shortDay(from, language))
    : to ? c.dateUntil(shortDay(to, language))
    : c.anyDates;
  const cityNames = useMemo(() => {
    const counts = new Map<string, number>();
    sublets.forEach(s => { if (s.city) counts.set(s.city, (counts.get(s.city) ?? 0) + 1); });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n]) => n);
  }, [sublets]);
  // "Around Tel Aviv": the everyday name, without "-Yafo".
  const scopeName = scope.area ? (language === 'he' ? scope.area.he : scope.area.en)
    : scope.city ? (language === 'he' ? scope.city.he : scope.city.en).replace(/-(Yafo|יפו)$/, '') : null;
  const heading = where.trim() ? c.around(where.trim()) : scopeName ? c.around(scopeName) : c.allPlaces;

  const openDates = () => {
    setFiltersOpen(true);
    requestAnimationFrame(() => moveInRef.current?.focus());
  };
  const typeChip = (t: SubletType) => ({
    on: filters.type === t,
    toggle: () => setFilters(f => ({ ...f, type: f.type === t ? undefined : t })),
  });
  const clearFilters = () => {
    setFilters(f => ({ ...INITIAL_FILTERS, maxPrice: f.maxPrice }));
    setExtra(INITIAL_EXTRA);
  };
  const clearEverything = () => {
    setFilters(INITIAL_FILTERS);
    setExtra(INITIAL_EXTRA);
    setWhere('');
    scope.clearScope();
  };

  // ─── No results: only suggestions that really bring places back ──────────
  const suggestions = useMemo(() => {
    if (results.length > 0 || isLoading) return [];
    const out: { title: string; note: string; apply: () => void }[] = [];
    if (filters.maxPrice < PRICE_MAX_ILS) {
      const over = run({ ...filters, maxPrice: PRICE_MAX_ILS }, extra, where)
        .filter(s => priceDisplay(s) === 'ok')
        .map(s => ({ s, ils: convertAmount(s.price, s.currency || 'ILS', 'ILS') }))
        .sort((a, b) => a.ils - b.ils)[0];
      if (over) {
        const up = Math.ceil(over.ils / 500) * 500;
        out.push({ title: c.goUpTo(money(up)), note: c.fits(listingName(over.s, language)), apply: () => setFilters(f => ({ ...f, maxPrice: up })) });
      }
    }
    if (filters.startDate || filters.endDate) {
      const n = run({ ...filters, startDate: '', endDate: '' }, extra, where).length;
      if (n) out.push({ title: c.clearDates, note: c.placesFit(n), apply: () => setFilters(f => ({ ...f, startDate: '', endDate: '' })) });
    }
    if (filters.type) {
      const n = run({ ...filters, type: undefined }, extra, where).length;
      if (n) out.push({ title: c.clearKind, note: c.placesFit(n), apply: () => setFilters(f => ({ ...f, type: undefined })) });
    }
    if (extra.stay) {
      const n = run(filters, { ...extra, stay: null }, where).length;
      if (n) out.push({ title: c.clearLength, note: c.placesFit(n), apply: () => setExtra(e => ({ ...e, stay: null })) });
    }
    if (extra.photos) {
      const n = run(filters, { ...extra, photos: false }, where).length;
      if (n) out.push({ title: c.showWithoutPhotos, note: c.placesFit(n), apply: () => setExtra(e => ({ ...e, photos: false })) });
    }
    const all = run(INITIAL_FILTERS, INITIAL_EXTRA, '').length;
    if (all) out.push({ title: c.clearEverything, note: c.seeAll(all), apply: clearEverything });
    return out.slice(0, 3);
  }, [results.length, isLoading, filters, extra, where, run, language, currency]); // eslint-disable-line react-hooks/exhaustive-deps

  const onPin = useCallback((s: Sublet) => {
    setSelectedId(s.id);
    if (window.matchMedia('(min-width: 1024px)').matches) {
      cardRefs.current[s.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  // The map's search, carried over to the alerts page.
  const alertsHref = useMemo(() => {
    const p = new URLSearchParams();
    const q = where.trim() || (scope.city ? scopeName ?? '' : '');
    if (q) p.set('q', q);
    if (filters.maxPrice < PRICE_MAX_ILS) p.set('max', String(filters.maxPrice));
    if (filters.startDate) p.set('from', filters.startDate);
    if (filters.endDate) p.set('to', filters.endDate);
    if (filters.type) p.set('kind', filters.type);
    return p.toString() ? `/alerts?${p}` : '/alerts';
  }, [where, scope.city, scopeName, filters.maxPrice, filters.startDate, filters.endDate, filters.type]);
  const ready = !isLoading && scope.ready && urlRead;

  const alertsCard = (title: string, surface: 'feed' | 'empty_state') => (
    <div className="flex flex-col justify-center gap-3 rounded-photo bg-warm p-[22px]">
      <p className="font-display text-[26px] leading-[1.15]">{title}</p>
      <p>{c.notHereBody}</p>
      <Link href={alertsHref} className={buttonClass('filled', 'md', 'self-start min-h-12 text-base')}>
        {c.getAlerts}
      </Link>
    </div>
  );

  return (
    <div className="min-h-full bg-bg text-ink">
      <WebNavbar showLocale={false} showMobileTabBar={false} />

      {/* ── Search bar ── */}
      <div className="border-b border-line">
        <form
          aria-label={c.searchBar}
          onSubmit={e => e.preventDefault()}
          className="mx-auto flex max-w-[1280px] flex-wrap px-[calc(clamp(20px,4vw,56px)_-_16px)]"
        >
          <BarField label={c.where} htmlFor="map-where">
            <input
              id="map-where"
              type="search"
              list="map-cities"
              value={where}
              onChange={e => { setWhere(e.target.value); if (byDefault) seeAllCities(); }}
              placeholder={c.anyCity}
              autoComplete="off"
              className={BAR_INPUT}
            />
            <datalist id="map-cities">{cityNames.map(n => <option key={n} value={n} />)}</datalist>
          </BarField>
          <div className="min-w-0 flex-[1_1_140px] px-4 py-2.5 field-cell rounded-control focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[-3px] focus-within:outline-action">
            <span className="block text-sm text-mute" id="map-dates-label" aria-hidden="true">{c.dates}</span>
            <button type="button" onClick={openDates} aria-label={`${c.dates}: ${datesText}`} aria-expanded={filtersOpen} aria-controls="map-filters"
              className="block min-h-7 w-full py-0.5 text-start text-[17px] font-semibold text-ink focus-visible:outline-none">
              {datesText}
            </button>
          </div>
          <BarField label={c.budget} htmlFor="map-budget">
            <select
              id="map-budget"
              value={filters.maxPrice < PRICE_MAX_ILS ? String(filters.maxPrice) : ''}
              onChange={e => setFilters(f => ({ ...f, maxPrice: e.target.value ? Number(e.target.value) : PRICE_MAX_ILS }))}
              className={`${BAR_INPUT} cursor-pointer appearance-none`}
            >
              <option value="">{c.any}</option>
              {BUDGETS.map(b => <option key={b} value={b}>{c.upTo(money(b))}</option>)}
              {filters.maxPrice < PRICE_MAX_ILS && !BUDGETS.includes(filters.maxPrice) && (
                <option value={filters.maxPrice}>{c.upTo(money(filters.maxPrice))}</option>
              )}
            </select>
          </BarField>
          <div className="flex min-w-0 flex-[1_1_140px] items-center px-4 py-2.5">
            <button
              type="button"
              onClick={() => setFiltersOpen(o => !o)}
              aria-expanded={filtersOpen}
              aria-controls="map-filters"
              className="min-h-11 rounded-control border border-ink px-[18px] text-base font-semibold text-ink transition-colors hover:bg-white"
            >
              {filtersOpen ? c.hideFilters : c.moreFilters}
            </button>
          </div>
        </form>
      </div>

      {/* ── Filters ── */}
      {filtersOpen && (
        <section id="map-filters" aria-label={c.filtersLabel} className="bg-soft">
          <div className="mx-auto flex max-w-[1280px] flex-wrap gap-x-10 gap-y-6 px-[clamp(20px,4vw,56px)] py-6">
            <div role="group" aria-label={c.dates} className="min-w-0 flex-[1_1_240px]">
              <p className="mb-2 font-semibold">{c.dates}</p>
              <div className="flex flex-wrap gap-2.5">
                <label className="flex min-w-0 flex-[1_1_140px] flex-col text-sm text-mute">
                  {c.moveIn}
                  <input ref={moveInRef} type="date" value={filters.startDate ?? ''} onChange={e => setFilters(f => ({ ...f, startDate: e.target.value }))}
                    className="mt-1 h-12 rounded-control border border-field bg-white px-3 text-[17px] text-ink hover:border-ink" />
                </label>
                <label className="flex min-w-0 flex-[1_1_140px] flex-col text-sm text-mute">
                  {c.moveOut}
                  <input type="date" value={filters.endDate ?? ''} min={filters.startDate || undefined} onChange={e => setFilters(f => ({ ...f, endDate: e.target.value }))}
                    className="mt-1 h-12 rounded-control border border-field bg-white px-3 text-[17px] text-ink hover:border-ink" />
                </label>
              </div>
            </div>
            <div role="group" aria-label={c.kindOfPlace} className="min-w-0 flex-[1_1_240px]">
              <p className="mb-2 font-semibold">{c.kindOfPlace}</p>
              <div className="flex flex-wrap gap-2.5">
                {([[SubletType.ENTIRE, sc.entirePlace], [SubletType.ROOMMATE, sc.room], [SubletType.STUDIO, sc.studio]] as const).map(([t, label]) => {
                  const chip = typeChip(t);
                  return <ToggleChip key={t} on={chip.on} onClick={chip.toggle}>{label}</ToggleChip>;
                })}
              </div>
            </div>
            <div role="group" aria-label={c.howLong} className="min-w-0 flex-[1_1_240px]">
              <p className="mb-2 font-semibold">{c.howLong}</p>
              <div className="flex flex-wrap gap-2.5">
                {([['weeks', c.weeks], ['months', c.months], ['year', c.yearOrMore]] as const).map(([k, label]) => (
                  <ToggleChip key={k} on={extra.stay === k} onClick={() => setExtra(e => ({ ...e, stay: e.stay === k ? null : k }))}>{label}</ToggleChip>
                ))}
              </div>
            </div>
            <div role="group" aria-label={c.onlyWith} className="min-w-0 flex-[1_1_240px]">
              <p className="mb-2 font-semibold">{c.onlyWith}</p>
              <div className="flex flex-wrap gap-2.5">
                <ToggleChip on={extra.photos} onClick={() => setExtra(e => ({ ...e, photos: !e.photos }))}>{c.photos}</ToggleChip>
                <ToggleChip on={filters.onlyWithPrice} onClick={() => setFilters(f => ({ ...f, onlyWithPrice: !f.onlyWithPrice }))}>{c.aPrice}</ToggleChip>
                <ToggleChip on={extra.exactDates} onClick={() => setExtra(e => ({ ...e, exactDates: !e.exactDates }))}>{c.exactDates}</ToggleChip>
              </div>
            </div>
            <div className="flex basis-full flex-wrap gap-3">
              <button type="button" onClick={() => setFiltersOpen(false)} className={buttonClass('filled', 'md', 'min-h-12 px-[22px]')}>{c.showPlaces}</button>
              <button type="button" onClick={clearFilters} className="min-h-12 px-3 text-[17px] font-semibold text-ink underline underline-offset-4">{c.clear}</button>
            </div>
          </div>
        </section>
      )}

      {/* ── Places and map: map first on phones and tablets, beside the list from 1024px ── */}
      <div className="flex flex-col-reverse lg:flex-row lg:items-start">
        <main
          className="min-w-0 pb-10 pt-[26px] lg:w-[max(46.5%,calc((100%_-_1280px)/2_+_595px))] lg:shrink-0"
          style={{
            paddingInlineStart: 'calc((100% - min(100%, 1280px)) / 2 + clamp(20px, 4vw, 56px))',
            paddingInlineEnd: 'clamp(20px, 3vw, 40px)',
          }}
        >
          <div>
            <p className="sr-only" aria-live="polite">{ready ? c.placesCount(results.length) : ''}</p>
            {loadError && !isLoading ? (
              <div className="flex max-w-[520px] flex-col items-start gap-4">
                <p className="text-[19px]">{c.loadError}</p>
                <button type="button" onClick={() => { setIsLoading(true); setAttempt(n => n + 1); }} className={buttonClass('filled', 'md')}>{c.tryAgain}</button>
              </div>
            ) : !ready ? (
              <div className="grid gap-x-6 gap-y-7 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]" aria-hidden="true">
                {Array.from({ length: 4 }).map((_, i) => <LoadingBlock key={i} className="h-[260px]" />)}
              </div>
            ) : results.length === 0 ? (
              <div className="flex max-w-[520px] flex-col gap-5">
                <h1 className="font-display text-[42px] leading-[1.08]">{c.noneTitle}</h1>
                {suggestions.length > 0 && (
                  <>
                    <p className="text-[19px]">{c.noneBody}</p>
                    <div>
                      {suggestions.map(sg => (
                        <button key={sg.title} type="button" onClick={sg.apply}
                          className="block min-h-16 w-full border-t border-line py-3 text-start text-[17px] leading-[1.4] text-ink">
                          <span className="block text-[19px] font-semibold underline underline-offset-4">{sg.title}</span>
                          <span className="text-mute">{sg.note}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {alertsCard(c.keepLookingTitle, 'empty_state')}
              </div>
            ) : (
              <>
                <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
                  <div>
                    <h1 className="font-display text-[36px] leading-[1.1]">{heading}</h1>
                    {scope.city && !where.trim() && (
                      <button type="button" onClick={seeAllCities} className="min-h-11 text-base font-semibold text-ink underline underline-offset-4 hover:text-action">
                        {c.seeAllCities}
                      </button>
                    )}
                  </div>
                  <label className="text-mute">
                    <span className="sr-only">{c.orderLabel}</span>
                    <select value={sort} onChange={e => setSort(e.target.value as Sort)}
                      className="min-h-11 cursor-pointer appearance-none border-0 bg-transparent text-end text-mute hover:text-ink">
                      <option value="complete">{c.mostComplete}</option>
                      <option value="newest">{c.newestFirst}</option>
                      <option value="priceAsc">{c.lowestFirst}</option>
                      <option value="priceDesc">{c.highestFirst}</option>
                    </select>
                  </label>
                </div>
                <div className="grid gap-x-6 gap-y-7 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
                  {sorted.map(s => (
                    <div key={s.id} ref={el => { cardRefs.current[s.id] = el; }} className="min-w-0">
                      <PlaceCard
                        sublet={s}
                        language={language}
                        currency={currency}
                        now={now}
                        selected={selectedId === s.id}
                        onSelect={id => { if (id) setSelectedId(id); }}
                        onOpen={() => track('listing_open', { surface: 'map_grid' })}
                      />
                    </div>
                  ))}
                  {alertsCard(c.notHereTitle, 'feed')}
                </div>
              </>
            )}
          </div>
        </main>

        <section
          aria-label={c.mapLabel}
          className="relative h-[min(62vh,460px)] min-w-0 bg-sea lg:sticky lg:top-0 lg:h-[100dvh] lg:flex-1"
        >
          <MapVisualizer
            sublets={results}
            onMarkerClick={onPin}
            onDeselect={() => setSelectedId(undefined)}
            selectedSubletId={selectedId}
            language={language}
            flyToCity={cityFlyTo}
          />
        </section>
      </div>

      {savedAuthModal && (
        <AuthModal reason="save" initialMode="signup" onSuccess={closeSavedAuthModal} onClose={closeSavedAuthModal} />
      )}
    </div>
  );
}
