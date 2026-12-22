'use client';

import React, {
  useState, useMemo, useEffect, useRef, useCallback,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import WebNavbar from '@/components/web/WebNavbar';
import PlatformWrapper from '@/components/shared/PlatformWrapper';
import MapScreen from '@/components/mobile/MapScreen';
import ListingCard from '@/components/listing/ListingCard';
import FeedStatus from '@/components/listing/FeedStatus';
import FeedError from '@/components/listing/FeedError';
import SearchAutocomplete from '@/components/SearchAutocomplete';
import AuthModal from '@/components/shared/AuthModal';
import Toast from '@/components/shared/Toast';
import { persistenceService } from '@/services/persistenceService';
import { useAuth } from '@/contexts/AuthContext';
import { useSaved } from '@/contexts/SavedContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/translations';
import { Sublet, Filters, SubletType } from '@/types';
import { CITY_CENTERS } from '@/constants';
import { matchesFreeText } from '@/lib/searchMatch';
import { useCityScope } from '@/hooks/useCityScope';
import { homeCopy } from '@/lib/homeCopy';
import { postTime, groupByFreshness, type FreshGroup } from '@/lib/freshness';
import { INITIAL_FILTERS, matchesFilters, countActiveFilters } from '@/lib/listingFilters';
import FiltersPanel from '@/components/filters/FiltersPanel';
import AlertsSheet from '@/components/alerts/AlertsSheet';
import AlertsOffer from '@/components/alerts/AlertsOffer';
import { alertCriteriaFrom, alertCriteriaChips } from '@/lib/alertCriteria';
import { alertsService } from '@/services/alertsService';
import { useNow } from '@/hooks/useNow';
import { trackVisit } from '@/lib/analytics';
import { Bell } from 'lucide-react';

const MapVisualizer = dynamic(
  () => import('@/components/MapVisualizer'),
  { ssr: false },
);

// ─── Listing Card ─────────────────────────────────────────────────────────────

let _pendingWebMapState: WebMapSavedState | null = null;

/** Call before router.push('/map') to pre-seed search + map position for a city. */
export function setInitialMapCity(city: string, center: { lat: number; lng: number; zoom?: number }) {
  _pendingWebMapState = {
    filters: { ...INITIAL_FILTERS, city },
    searchQuery: city,
    selectedSubletId: undefined,
    cityFlyTo: center,
  };
}

/** Call before router.push('/map') to pre-seed a free-text search with optional dates / budget. */
export function setInitialMapSearch(
  query: string,
  extra: Partial<Pick<Filters, 'startDate' | 'endDate' | 'maxPrice'>> = {},
  center: { lat: number; lng: number; zoom?: number } | null = null,
) {
  _pendingWebMapState = {
    filters: { ...INITIAL_FILTERS, ...extra },
    searchQuery: query,
    selectedSubletId: undefined,
    cityFlyTo: center,
  };
}

interface WebMapSavedState {
  filters: Filters;
  searchQuery: string;
  selectedSubletId: string | undefined;
  cityFlyTo: { lat: number; lng: number; zoom?: number } | null;
}

// ─── Skeleton Card ────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="animate-pulse overflow-hidden rounded-[14px] border border-line bg-white" aria-hidden="true">
      <div className="aspect-[4/3] bg-brand-50" />
      <div className="space-y-2 p-3.5">
        <div className="h-4 w-3/4 rounded bg-brand-50" />
        <div className="h-3 w-1/2 rounded bg-brand-50" />
      </div>
    </div>
  );
}

// ─── Map Page ─────────────────────────────────────────────────────────────────

function WebMapPage() {
  const { user } = useAuth();
  const { currency } = useCurrency();
  const { language } = useLanguage();
  const t = translations[language];
  const copy = homeCopy(language);

  const [sublets, setSublets] = useState<Sublet[]>([]);
  const [sortBy, setSortBy] = useState<'newest' | 'priceAsc' | 'priceDesc'>('newest');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [filters, setFilters] = useState<Filters>(() => _pendingWebMapState?.filters ?? INITIAL_FILTERS);
  const [searchQuery, setSearchQuery] = useState(() => _pendingWebMapState?.searchQuery ?? '');
  const [selectedSubletId, setSelectedSubletId] = useState<string | undefined>(() => _pendingWebMapState?.selectedSubletId);
  const [cityFlyTo, setCityFlyTo] = useState<{ lat: number; lng: number; zoom?: number } | null>(() => _pendingWebMapState?.cityFlyTo ?? null);
  const { savedIds: savedListingIds, toggle: toggleSavedById, showSignInModal: savedAuthModal, closeSignInModal: closeSavedAuthModal } = useSaved();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [alertsSurface, setAlertsSurface] = useState<'empty_state' | 'feed' | null>(null);
  const [joinedAlerts, setJoinedAlerts] = useState(true);
  useEffect(() => { setJoinedAlerts(alertsService.hasJoined()); }, []);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const panelRef = useRef<HTMLDivElement>(null);

  // Clear pending state after mount — timeout survives Strict Mode's unmount/remount
  useEffect(() => {
    const t = setTimeout(() => { _pendingWebMapState = null; }, 200);
    return () => clearTimeout(t);
  }, []);

  // Live listings: the feed updates the moment a new post is ingested.
  useEffect(() => {
    const unsubscribe = persistenceService.onListingsChanged(
      data => { setSublets(data); setLoadError(false); setIsLoading(false); },
      () => { setSublets([]); setLoadError(true); setIsLoading(false); },
    );
    return unsubscribe;
  }, [loadAttempt]);
  useEffect(() => { trackVisit(); }, []);
  const retryLoad = useCallback(() => {
    setIsLoading(true);
    setLoadError(false);
    setLoadAttempt(n => n + 1);
  }, []);

  const now = useNow();

  // ?city=…&area=…&type=… (shareable links from the city page)
  const scope = useCityScope(filters, setFilters, setCityFlyTo);

  // Filter listings (same rules as the mobile map: lib/listingFilters)
  const filteredSublets = useMemo(
    () => sublets.filter(s => matchesFreeText(s, searchQuery) && matchesFilters(s, filters, now) && scope.matches(s)),
    [sublets, filters, searchQuery, scope.matches, now],
  );

  const sortedSublets = useMemo(() => {
    const ts = (s: Sublet) => postTime(s).ts;
    const list = [...filteredSublets];
    if (sortBy === 'newest') list.sort((a, b) => ts(b) - ts(a));
    else list.sort((a, b) => (sortBy === 'priceAsc' ? 1 : -1) * ((a.price || Infinity) - (b.price || Infinity)));
    return list;
  }, [filteredSublets, sortBy]);

  // Newest-first reads as a live feed, split into "Last hour", "Today", "This week", "Earlier".
  const feedGroups = useMemo(
    () => (sortBy === 'newest' ? groupByFreshness(sortedSublets, now) : [{ group: null as FreshGroup | null, items: sortedSublets }]),
    [sortBy, sortedSublets, now],
  );
  const groupLabel: Record<FreshGroup, string> = {
    lastHour: copy.groupLastHour, today: copy.groupToday, thisWeek: copy.groupThisWeek, earlier: copy.groupEarlier,
  };

  const quickFilters = [
    { key: 'entire', label: t.subletTypes[SubletType.ENTIRE], active: filters.type === SubletType.ENTIRE,
      toggle: () => setFilters(f => ({ ...f, type: f.type === SubletType.ENTIRE ? undefined : SubletType.ENTIRE })) },
    { key: 'room', label: t.subletTypes[SubletType.ROOMMATE], active: filters.type === SubletType.ROOMMATE,
      toggle: () => setFilters(f => ({ ...f, type: f.type === SubletType.ROOMMATE ? undefined : SubletType.ROOMMATE })) },
    { key: 'studio', label: t.subletTypes[SubletType.STUDIO], active: filters.type === SubletType.STUDIO,
      toggle: () => setFilters(f => ({ ...f, type: f.type === SubletType.STUDIO ? undefined : SubletType.STUDIO })) },
    { key: 'pets', label: copy.quickPets, active: !!filters.amenities?.petFriendly,
      toggle: () => setFilters(f => ({ ...f, amenities: { ...f.amenities, petFriendly: !f.amenities?.petFriendly } })) },
    { key: 'today', label: copy.quickToday, active: filters.postedWithin === '24h',
      toggle: () => setFilters(f => ({ ...f, postedWithin: f.postedWithin === '24h' ? 'all' : '24h' })) },
  ];

  const activeFilterCount = countActiveFilters(filters) + scope.activeCount;

  const alertCriteria = useMemo(
    () => alertCriteriaFrom(filters, scope.city ?? null, searchQuery),
    [filters, scope.city, searchQuery],
  );

  const handleMarkerClick = useCallback((sublet: Sublet) => {
    setSelectedSubletId(sublet.id);
    const card = cardRefs.current[sublet.id];
    if (card && panelRef.current) {
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const handleSave = useCallback((_e: React.MouseEvent, id: string) => {
    const wasSaved = savedListingIds.has(id);
    toggleSavedById(id);
    if (!wasSaved && user) setToastMessage(copy.savedToast);
  }, [user, savedListingIds, toggleSavedById]);

  const handleClearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setSearchQuery('');
    scope.clearScope();
  }, [scope.clearScope]);

  const handleNavigateToListing = useCallback(() => {
    _pendingWebMapState = { filters, searchQuery, selectedSubletId, cityFlyTo };
  }, [filters, searchQuery, selectedSubletId, cityFlyTo]);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-white">

      {/* ── Navbar ── */}
      <div className="shrink-0">
        <WebNavbar />
      </div>

      {/* ── Search + quick filters ── */}
      <div className="shrink-0 z-40 flex flex-wrap items-center gap-2 border-b border-line bg-white px-4 py-3">
        <SearchAutocomplete
          value={searchQuery}
          onChange={setSearchQuery}
          sublets={sublets}
          placeholder={copy.searchPlaceholder}
          className="w-full max-w-md flex-1"
          inputClassName="h-11 w-full rounded-xl border border-line-strong bg-white text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-600"
          onCitySelect={city => {
            const center = CITY_CENTERS[city];
            if (center) setCityFlyTo(center);
          }}
        />

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-haspopup="dialog"
          aria-label={activeFilterCount > 0 ? `${t.filters} (${activeFilterCount})` : t.filters}
          className={`flex h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-[15px] font-semibold transition-colors ${
            activeFilterCount > 0 ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line-strong bg-white text-ink hover:border-brand-600'
          }`}
        >
          <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          {t.filters}
          {activeFilterCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        <div className="scrollbar-hide flex min-w-0 items-center gap-2 overflow-x-auto">
          {scope.city && (
            <button
              type="button"
              onClick={scope.clearScope}
              aria-label={`${copy.clearFilter}: ${scope.area ? (language === 'he' ? scope.area.he : scope.area.en) : (language === 'he' ? scope.city.he : scope.city.en)}`}
              className="flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-900 bg-brand-900 ps-4 pe-3 text-sm font-semibold text-white"
            >
              {scope.area ? (language === 'he' ? scope.area.he : scope.area.en) : (language === 'he' ? scope.city.he : scope.city.en)}
              <span aria-hidden="true" className="text-white/80">✕</span>
            </button>
          )}
          {quickFilters.map(q => (
            <button
              key={q.key}
              type="button"
              aria-pressed={q.active}
              onClick={q.toggle}
              className={`h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors ${
                q.active ? 'border-brand-900 bg-brand-900 text-white' : 'border-line-strong bg-white text-ink hover:border-brand-600'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Content Area ── */}
      <div className="flex flex-1 overflow-hidden flex-col md:flex-row">

        {/* Listings Panel */}
        <div
          ref={panelRef}
          className="flex-1 md:flex-none md:w-1/2 overflow-y-auto bg-white border-e border-line"
        >
          <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2">
            {isLoading || !scope.ready ? (
              <div className="h-5 w-32 animate-pulse rounded bg-brand-50" />
            ) : loadError ? (
              <span />
            ) : (
              <div className="flex min-w-0 flex-col">
                <h1 className="text-lg font-semibold text-ink">
                  {copy.resultsCount(filteredSublets.length)}
                </h1>
                <FeedStatus sublets={sublets} language={language} now={now} />
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-muted">
              <span className="sr-only sm:not-sr-only">{copy.sortLabel}</span>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as typeof sortBy)}
                className="h-11 rounded-xl border border-line-strong bg-white px-3 text-sm font-medium text-ink outline-none focus:border-brand-600"
              >
                <option value="newest">{copy.sortNewest}</option>
                <option value="priceAsc">{copy.sortPriceLow}</option>
                <option value="priceDesc">{copy.sortPriceHigh}</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2" aria-label={sortBy === 'newest' ? copy.feedGroupsLabel : undefined}>
            {loadError && !isLoading ? (
              <FeedError language={language} onRetry={retryLoad} className="col-span-full py-12" />
            ) : isLoading || !scope.ready ? (
              Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
            ) : sortedSublets.length === 0 ? (
              <div className="col-span-full py-16 text-center">
                <p className="font-display text-lg font-bold text-ink">{copy.noResultsTitle}</p>
                <p className="mt-1 text-sm text-ink-soft">{copy.noResultsBody}</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAlertsSurface('empty_state')}
                    aria-haspopup="dialog"
                    className="flex h-11 items-center gap-2 rounded-xl bg-brand-900 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                  >
                    <Bell className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    {copy.alertMeEmpty}
                  </button>
                  {(activeFilterCount > 0 || searchQuery) && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="h-11 rounded-xl border border-line-strong px-4 text-sm font-semibold text-brand-700 hover:border-brand-600"
                    >
                      {copy.clearFilters}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              feedGroups.map(({ group, items }, gi) => (
                <React.Fragment key={group ?? 'all'}>
                  {group && (
                    <h2 className="col-span-full pt-2 text-xs font-semibold text-muted first:pt-0">{groupLabel[group]}</h2>
                  )}
                  {items.map(s => (
                    <div key={s.id} ref={el => { cardRefs.current[s.id] = el; }}>
                      <ListingCard
                        sublet={s}
                        variant="grid"
                        surface="map_grid"
                        language={language}
                        currency={currency}
                        now={now}
                        isSelected={selectedSubletId === s.id}
                        isSaved={savedListingIds.has(s.id)}
                        onToggleSave={handleSave}
                        onNavigate={handleNavigateToListing}
                      />
                    </div>
                  ))}
                  {gi === 0 && !joinedAlerts && (
                    <AlertsOffer language={language} onOpen={() => setAlertsSurface('feed')} className="col-span-full" />
                  )}
                </React.Fragment>
              ))
            )}
          </div>
        </div>

        {/* Map */}
        <div className="h-[42vh] md:h-auto md:w-1/2 shrink-0 relative">
          <MapVisualizer
            sublets={filteredSublets}
            onMarkerClick={handleMarkerClick}
            onDeselect={() => setSelectedSubletId(undefined)}
            selectedSubletId={selectedSubletId}
            language={language}
            flyToCity={cityFlyTo}
          />
        </div>
      </div>

      {drawerOpen && (
        <FiltersPanel
          filters={filters}
          onChange={setFilters}
          onClear={handleClearFilters}
          onClose={() => setDrawerOpen(false)}
          resultCount={filteredSublets.length}
          language={language}
          currency={currency}
        />
      )}

      {alertsSurface && (
        <AlertsSheet
          criteria={alertCriteria}
          chips={alertCriteriaChips(alertCriteria, scope.city ?? null, language, currency)}
          surface={alertsSurface}
          language={language}
          currency={currency}
          onClose={() => { setAlertsSurface(null); setJoinedAlerts(alertsService.hasJoined()); }}
        />
      )}

      {/* ── Auth Modal (triggered by SavedContext when guest tries to save) ── */}
      {savedAuthModal && (
        <AuthModal
          reason="save"
          initialMode="signup"
          onSuccess={closeSavedAuthModal}
          onClose={closeSavedAuthModal}
        />
      )}

      {/* ── Toast ── */}
      {toastMessage && (
        <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
      )}
    </div>
  );
}

export default function MapPage() {
  return <PlatformWrapper web={<WebMapPage />} mobile={<MapScreen />} />;
}
