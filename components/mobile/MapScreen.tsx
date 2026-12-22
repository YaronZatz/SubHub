'use client';

import React, {
  useState, useMemo, useEffect, useRef, useCallback,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import ListingCard from '@/components/listing/ListingCard';
import FeedStatus from '@/components/listing/FeedStatus';
import FeedError from '@/components/listing/FeedError';
import SearchAutocomplete from '@/components/SearchAutocomplete';
import AuthModal from '@/components/shared/AuthModal';
import MobileTabBar from '@/components/shared/MobileTabBar';
import { useSaved } from '@/contexts/SavedContext';
import Toast from '@/components/shared/Toast';
import { persistenceService } from '@/services/persistenceService';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/translations';
import { Sublet, Filters, SubletType, Language, CurrencyCode } from '@/types';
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
import { Bell } from 'lucide-react';
import { isVisibleLanguage } from '@/lib/languages';
import { useNow } from '@/hooks/useNow';
import { trackVisit } from '@/lib/analytics';
import Logo from '@/components/shared/Logo';

const MapVisualizer = dynamic(
  () => import('@/components/MapVisualizer'),
  { ssr: false },
);

// ─── Constants ────────────────────────────────────────────────────────────────

const SNAP_HANDLE = 32;
const SNAP_CARD   = 270;
const SNAP_LIST_RATIO = 0.55;

// ─── Mini Picker (currency / language) ───────────────────────────────────────

function MiniPicker({ value, options, onChange }: {
  value: string;
  options: { value: string; label: string; display?: React.ReactNode }[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.value === value);

  return (
    <div className="relative">
      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
      )}
      <button
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        className="relative z-50 flex h-11 items-center gap-1.5 rounded-xl border border-line-strong bg-white px-2.5 text-[13px] font-medium text-ink transition-colors">
        {selected?.display ?? selected?.label ?? value}
        <svg aria-hidden="true" className={`w-2.5 h-2.5 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full end-0 mt-1.5 bg-white border border-line rounded-xl shadow-[0_12px_32px_rgba(17,26,36,0.14)] py-1.5 z-50 min-w-[90px] overflow-hidden">
          {options.map(opt => (
            <button key={opt.value}
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`w-full text-start px-3.5 min-h-11 text-[13px] font-semibold transition-colors flex items-center gap-2 ${
                opt.value === value
                  ? 'text-brand-700 bg-brand-50'
                  : 'text-ink hover:bg-brand-50'
              }`}>
              {opt.display ?? opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Selected Listing Card ────────────────────────────────────────────────────

let _pendingMobileMapState: MobileMapSavedState | null = null;

/** Call before router.push('/map') to pre-seed search + map position for a city. */
export function setInitialMobileMapCity(city: string, center: { lat: number; lng: number; zoom?: number }) {
  _pendingMobileMapState = {
    filters: { ...INITIAL_FILTERS, city },
    searchQuery: city,
    selectedId: undefined,
    cityFlyTo: center,
    sheetHeight: SNAP_HANDLE,
  };
}

/** Call before router.push('/map') to pre-seed a free-text search with optional dates / budget. */
export function setInitialMobileMapSearch(
  query: string,
  extra: Partial<Pick<Filters, 'startDate' | 'endDate' | 'maxPrice'>> = {},
  center: { lat: number; lng: number; zoom?: number } | null = null,
) {
  _pendingMobileMapState = {
    filters: { ...INITIAL_FILTERS, ...extra },
    searchQuery: query,
    selectedId: undefined,
    cityFlyTo: center,
    sheetHeight: SNAP_HANDLE,
  };
}

interface MobileMapSavedState {
  filters: Filters;
  searchQuery: string;
  selectedId: string | undefined;
  cityFlyTo: { lat: number; lng: number; zoom?: number } | null;
  sheetHeight: number;
}

// ─── MapScreen ────────────────────────────────────────────────────────────────

export default function MapScreen() {
  const { user, logout }       = useAuth();
  const { currency, setCurrency } = useCurrency();
  const { language, setLanguage } = useLanguage();
  const copy = homeCopy(language);

  const firebaseUser  = user as (typeof user & { photoURL?: string; displayName?: string }) | null;
  const displayName   = firebaseUser?.displayName || (user as any)?.name || copy.userFallback;
  const initials      = displayName.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();

  // ── Data state ──────────────────────────────────────────────────────────────
  const [sublets,        setSublets]        = useState<Sublet[]>([]);
  const [isLoading,      setIsLoading]      = useState(true);
  const [loadError,      setLoadError]      = useState(false);
  const [loadAttempt,    setLoadAttempt]    = useState(0);
  const [filters,        setFilters]        = useState<Filters>(() => _pendingMobileMapState?.filters ?? INITIAL_FILTERS);
  const [searchQuery,    setSearchQuery]    = useState(() => _pendingMobileMapState?.searchQuery ?? '');
  const [selectedId,     setSelectedId]     = useState<string | undefined>(() => _pendingMobileMapState?.selectedId);
  const [cityFlyTo,      setCityFlyTo]      = useState<{ lat: number; lng: number; zoom?: number } | null>(() => _pendingMobileMapState?.cityFlyTo ?? null);
  const { savedIds, toggle: toggleSavedById, showSignInModal, closeSignInModal } = useSaved();
  const [authModalOpen,  setAuthModalOpen]  = useState(false);
  const [toastMessage,   setToastMessage]   = useState<string | null>(null);
  const [drawerOpen,     setDrawerOpen]     = useState(false);
  const [alertsSurface,  setAlertsSurface]  = useState<'empty_state' | 'feed' | null>(null);
  const [joinedAlerts,   setJoinedAlerts]   = useState(true);
  useEffect(() => { setJoinedAlerts(alertsService.hasJoined()); }, []);
  const [profileOpen,    setProfileOpen]    = useState(false);
  const [headerAuthOpen, setHeaderAuthOpen] = useState(false);

  // ── Sheet drag state ────────────────────────────────────────────────────────
  const [sheetHeight,  setSheetHeight]  = useState(() => _pendingMobileMapState?.sheetHeight ?? SNAP_CARD);
  const [snapListH,    setSnapListH]    = useState(380);
  const [isDragging,   setIsDragging]   = useState(false);

  const containerRef    = useRef<HTMLDivElement>(null);
  const handleRef       = useRef<HTMLDivElement>(null);
  const cardListRef     = useRef<HTMLDivElement>(null);
  const mapInstanceRef  = useRef<google.maps.Map | null>(null);
  const cardRefs      = useRef<Record<string, HTMLDivElement | null>>({});
  const sheetHRef     = useRef(_pendingMobileMapState?.sheetHeight ?? SNAP_CARD);
  const snapListHRef  = useRef(380);
  const dragStartY    = useRef(0);
  const dragStartH    = useRef(0);

  const t = translations[language];

  const LANG_CURRENCY: Partial<Record<Language, CurrencyCode>> = {
    [Language.HE]: CurrencyCode.ILS,
    [Language.EN]: CurrencyCode.USD,
    [Language.FR]: CurrencyCode.EUR,
    [Language.DE]: CurrencyCode.EUR,
    [Language.IT]: CurrencyCode.EUR,
    [Language.PT]: CurrencyCode.EUR,
    [Language.ES]: CurrencyCode.USD,
    [Language.RU]: CurrencyCode.USD,
    [Language.UK]: CurrencyCode.GBP,
    [Language.ZH]: CurrencyCode.USD,
  };
  const handleLanguageChange = (lang: string) => {
    setLanguage(lang as Language);
    const matched = LANG_CURRENCY[lang as Language];
    if (matched) setCurrency(matched);
  };

  // Clear pending state after mount — timeout survives Strict Mode's unmount/remount
  useEffect(() => {
    const t = setTimeout(() => { _pendingMobileMapState = null; }, 200);
    return () => clearTimeout(t);
  }, []);

  // Keep refs in sync
  useEffect(() => { sheetHRef.current = sheetHeight; }, [sheetHeight]);
  useEffect(() => { snapListHRef.current = snapListH; }, [snapListH]);

  // Measure snap list height after mount + on resize
  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const raw = Math.round(containerRef.current.clientHeight * SNAP_LIST_RATIO);
        const h = Math.max(raw, SNAP_CARD + 80);
        setSnapListH(h);
        snapListHRef.current = h;
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // ── Native drag listeners (passive:false so we own the gesture) ──────────────
  useEffect(() => {
    const el = handleRef.current;
    if (!el) return;

    // Zoom state captured at drag start
    let startZoom  = 12;
    let startMapH  = 1;

    const containerH = () => containerRef.current?.clientHeight ?? 600;

    const applyZoom = () => {
      const map = mapInstanceRef.current;
      if (!map || startMapH <= 0) return;
      const newMapH    = Math.max(1, containerH() - sheetHRef.current);
      const zoomDelta  = Math.log2(newMapH / startMapH);
      const newZoom    = Math.max(2, Math.min(20, startZoom + zoomDelta));
      map.setZoom(newZoom);
    };

    const snap = () => {
      const current = sheetHRef.current;
      const snaps   = [SNAP_HANDLE, SNAP_CARD, snapListHRef.current];
      const nearest = snaps.reduce((prev, s) =>
        Math.abs(s - current) < Math.abs(prev - current) ? s : prev
      );
      setSheetHeight(nearest);
      sheetHRef.current = nearest;
      // After the CSS transition settles, trigger a map resize
      setTimeout(() => {
        const map = mapInstanceRef.current;
        if (map && window.google?.maps) {
          window.google.maps.event.trigger(map, 'resize');
        }
      }, 350);
    };

    const captureZoomStart = () => {
      const map = mapInstanceRef.current;
      if (map) {
        startZoom = map.getZoom() ?? 12;
        startMapH = Math.max(1, containerH() - sheetHRef.current);
      }
    };

    // ── Touch ──
    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      setIsDragging(true);
      dragStartY.current = e.touches[0].clientY;
      dragStartH.current = sheetHRef.current;
      captureZoomStart();
    };
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      const dy   = dragStartY.current - e.touches[0].clientY;
      const maxH = containerH() * 0.92;
      const newH = Math.max(SNAP_HANDLE, Math.min(maxH, dragStartH.current + dy));
      setSheetHeight(newH);
      sheetHRef.current = newH;
      applyZoom();
    };
    const onTouchEnd = () => { setIsDragging(false); snap(); };

    // ── Mouse (desktop / dev-tools testing) ──
    const onMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      setIsDragging(true);
      dragStartY.current = e.clientY;
      dragStartH.current = sheetHRef.current;
      captureZoomStart();

      const onMouseMove = (e: MouseEvent) => {
        const dy   = dragStartY.current - e.clientY;
        const maxH = containerH() * 0.92;
        const newH = Math.max(SNAP_HANDLE, Math.min(maxH, dragStartH.current + dy));
        setSheetHeight(newH);
        sheetHRef.current = newH;
        applyZoom();
      };
      const onMouseUp = () => {
        setIsDragging(false);
        snap();
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      };
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    };

    el.addEventListener('touchstart',  onTouchStart, { passive: false });
    el.addEventListener('touchmove',   onTouchMove,  { passive: false });
    el.addEventListener('touchend',    onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    el.addEventListener('mousedown',   onMouseDown);

    return () => {
      el.removeEventListener('touchstart',  onTouchStart);
      el.removeEventListener('touchmove',   onTouchMove);
      el.removeEventListener('touchend',    onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('mousedown',   onMouseDown);
    };
  }, []); // all logic uses refs — no deps needed

  // ── Data loading: live, so new posts appear without a refresh ───────────────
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

  // ── Filtering (same rules as the web map: lib/listingFilters) ───────────────
  const filteredSublets = useMemo(
    () => sublets.filter(s => matchesFreeText(s, searchQuery) && matchesFilters(s, filters, now) && scope.matches(s)),
    [sublets, filters, searchQuery, scope.matches, now],
  );

  const activeFilterCount = countActiveFilters(filters) + scope.activeCount;

  const alertCriteria = useMemo(
    () => alertCriteriaFrom(filters, scope.city ?? null, searchQuery),
    [filters, scope.city, searchQuery],
  );

  // Newest first, grouped by when each post went up.
  const feedGroups = useMemo(() => {
    const sorted = [...filteredSublets].sort((a, b) => postTime(b).ts - postTime(a).ts);
    return groupByFreshness(sorted, now);
  }, [filteredSublets, now]);
  const groupLabel: Record<FreshGroup, string> = {
    lastHour: copy.groupLastHour, today: copy.groupToday, thisWeek: copy.groupThisWeek, earlier: copy.groupEarlier,
  };

  const selectedSublet = useMemo(
    () => selectedId ? filteredSublets.find(s => s.id === selectedId) : undefined,
    [selectedId, filteredSublets],
  );

  // Scroll selected card into view when in list mode
  useEffect(() => {
    if (!selectedId) return;
    const card = cardRefs.current[selectedId];
    if (card && cardListRef.current)
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedId]);

  // ── Callbacks ───────────────────────────────────────────────────────────────
  const handleMarkerClick = useCallback((sublet: Sublet) => {
    setSelectedId(sublet.id);
    setSheetHeight(SNAP_CARD);
    sheetHRef.current = SNAP_CARD;
  }, []);

  const handleSave = useCallback((_e: React.MouseEvent, id: string) => {
    const willSave = !savedIds.has(id);
    toggleSavedById(id);
    if (willSave && user) setToastMessage(copy.savedToast);
  }, [savedIds, toggleSavedById, user]);

  const handleClearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setSearchQuery('');
    scope.clearScope();
  }, [scope.clearScope]);

  const handleNavigateToListing = useCallback(() => {
    _pendingMobileMapState = {
      filters, searchQuery, selectedId, cityFlyTo,
      sheetHeight: sheetHRef.current,
    };
  }, [filters, searchQuery, selectedId, cityFlyTo]);

  // ── Derived sheet zones ──────────────────────────────────────────────────────
  const midHandleCard = (SNAP_HANDLE + SNAP_CARD) / 2;
  const midCardList   = (SNAP_CARD + snapListH)   / 2;
  const showCard = sheetHeight >= midHandleCard && sheetHeight < midCardList;
  const showList = sheetHeight >= midCardList;
  // Defer strip in card band until drag ends — mounting listings during touchmove janks the sheet.
  const showListingStrip = showList || (showCard && !selectedSublet && !isDragging);

  // ── Filter chip active states ────────────────────────────────────────────────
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

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="h-full flex flex-col overflow-hidden bg-white">

      {/* ── Header ── */}
      <div className="bg-white shrink-0 px-4 pt-2 pb-2 space-y-2 border-b border-line">

        {/* Row 1: Logo + Pickers + Avatar */}
        <div className="flex items-center gap-2">
          <Link href="/" className="flex h-11 items-center shrink-0" aria-label={copy.homeLink}>
            <Logo size="sm" />
          </Link>

          <div className="flex-1" />

          <MiniPicker
            value={currency}
            options={[
              { value: CurrencyCode.ILS, label: '₪ ILS', display: <span className="font-semibold text-brand-600">₪</span> },
              { value: CurrencyCode.USD, label: '$ USD', display: <span className="font-semibold text-brand-600">$</span> },
              { value: CurrencyCode.EUR, label: '€ EUR', display: <span className="font-semibold text-brand-600">€</span> },
              { value: CurrencyCode.GBP, label: '£ GBP', display: <span className="font-semibold text-brand-600">£</span> },
            ]}
            onChange={v => setCurrency(v as CurrencyCode)}
          />
          <MiniPicker
            value={language}
            options={[
              { value: Language.EN, label: 'EN', display: <><img src="https://flagcdn.com/w20/us.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> EN</> },
              { value: Language.HE, label: 'HE', display: <><img src="https://flagcdn.com/w20/il.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> HE</> },
              { value: Language.FR, label: 'FR', display: <><img src="https://flagcdn.com/w20/fr.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> FR</> },
              { value: Language.RU, label: 'RU', display: <><img src="https://flagcdn.com/w20/ru.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> RU</> },
              { value: Language.ES, label: 'ES', display: <><img src="https://flagcdn.com/w20/es.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> ES</> },
              { value: Language.DE, label: 'DE', display: <><img src="https://flagcdn.com/w20/de.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> DE</> },
              { value: Language.PT, label: 'PT', display: <><img src="https://flagcdn.com/w20/pt.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> PT</> },
              { value: Language.UK, label: 'UK', display: <><img src="https://flagcdn.com/w20/ua.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> UK</> },
              { value: Language.IT, label: 'IT', display: <><img src="https://flagcdn.com/w20/it.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> IT</> },
              { value: Language.ZH, label: 'ZH', display: <><img src="https://flagcdn.com/w20/cn.png" alt="" className="w-4 h-3 rounded-sm object-cover" /> ZH</> },
            ].filter(o => isVisibleLanguage(o.value))}
            onChange={handleLanguageChange}
          />

          {user ? (
            <div className="relative">
              <button onClick={() => setProfileOpen(v => !v)}
                className="w-11 h-11 rounded-full overflow-hidden border border-line-strong" aria-label={copy.accountMenu} aria-expanded={profileOpen}>
                {firebaseUser?.photoURL ? (
                  <img src={firebaseUser.photoURL} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-brand-600 flex items-center justify-center text-white text-xs font-black">
                    {initials}
                  </div>
                )}
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute end-0 mt-2 w-44 bg-white border border-slate-200 rounded-2xl shadow-xl py-1.5 z-50 overflow-hidden">
                    <Link href="/profile" onClick={() => setProfileOpen(false)}
                      className="block px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                      {t.profile}
                    </Link>
                    <Link href="/messages" onClick={() => setProfileOpen(false)}
                      className="block px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                      {t.messages}
                    </Link>
                    <div className="border-t border-slate-100 mt-1">
                      <button onClick={() => { logout(); setProfileOpen(false); }}
                        className="w-full text-start px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50">
                        {t.signOut}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button onClick={() => setHeaderAuthOpen(true)}
              className="w-11 h-11 rounded-full border border-line-strong bg-white flex items-center justify-center text-ink" aria-label={t.signIn}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </button>
          )}
        </div>

        {/* Row 2: Search + filters */}
        <div className="flex gap-2">
          <SearchAutocomplete
            value={searchQuery}
            onChange={setSearchQuery}
            sublets={sublets}
            placeholder={copy.searchPlaceholderShort}
            className="min-w-0 flex-1"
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
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              activeFilterCount > 0 ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line-strong bg-white text-ink'
            }`}
            aria-label={activeFilterCount > 0 ? `${t.filters} (${activeFilterCount})` : t.filters}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            {activeFilterCount > 0 && (
              <span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-900 px-1 text-xs font-semibold text-white" aria-hidden="true">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Row 3: Quick filters */}
        <div className="flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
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
                q.active ? 'border-brand-900 bg-brand-900 text-white' : 'border-line-strong bg-white text-ink'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Map + Bottom Sheet ── */}
      <div ref={containerRef} className="flex-1 relative overflow-hidden">

        {/* Map — shrinks as sheet rises */}
        <div
          className="absolute inset-x-0 top-0"
          style={{
            bottom: sheetHeight,
            transition: isDragging ? 'none' : 'bottom 0.3s cubic-bezier(0.4,0,0.2,1)',
          }}>
          <MapVisualizer
            sublets={filteredSublets}
            onMarkerClick={handleMarkerClick}
            onDeselect={() => {
              setSelectedId(undefined);
              setSheetHeight(SNAP_HANDLE);
              sheetHRef.current = SNAP_HANDLE;
            }}
            selectedSubletId={selectedId}
            language={language}
            flyToCity={cityFlyTo}
            mapInstanceRef={mapInstanceRef}
          />
        </div>

        {/* Bottom Sheet */}
        <div
          className="absolute left-0 right-0 bottom-0 bg-white rounded-t-[20px] z-10 flex flex-col overflow-hidden"
          style={{
            height: sheetHeight,
            boxShadow: '0 -8px 24px rgba(0,0,0,0.08)',
            transition: isDragging
              ? 'none'
              : 'height 0.3s cubic-bezier(0.4,0,0.2,1), box-shadow 0.3s',
          }}>

          {/* Drag handle */}
          <div
            ref={handleRef}
            className="flex justify-center py-3 shrink-0 touch-none cursor-grab active:cursor-grabbing select-none"
            aria-hidden="true">
            <div className="w-10 h-1 bg-line-strong rounded-full" />
          </div>

          {/* Card zone */}
          {showCard && selectedSublet && (
            <div className="flex-1 overflow-hidden px-4 pb-2">
              <ListingCard
                sublet={selectedSublet}
                variant="row"
                surface="map_selected"
                language={language}
                currency={currency}
                now={now}
                isSelected
                isSaved={savedIds.has(selectedSublet.id)}
                onToggleSave={handleSave}
                onNavigate={handleNavigateToListing}
              />
            </div>
          )}

          {/* List zone: one listing per row, newest first, grouped by time */}
          {showListingStrip && (
            <>
              <div className="px-4 pb-2 shrink-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-ink">
                    {isLoading || !scope.ready
                      ? <span className="inline-block w-24 h-4 bg-brand-50 rounded animate-pulse" />
                      : loadError ? null
                      : <>{copy.resultsCount(filteredSublets.length)} <span className="font-normal text-ink-soft">· {copy.newestFirst}</span></>}
                  </p>
                  {!isLoading && !loadError && <FeedStatus sublets={sublets} language={language} now={now} />}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = showList ? SNAP_HANDLE : snapListH;
                    setSheetHeight(target);
                    sheetHRef.current = target;
                  }}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-white px-3.5 text-sm font-semibold text-ink"
                >
                  {showList ? (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" /></svg>
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>
                  )}
                  {showList ? copy.showMap : copy.showList}
                </button>
              </div>

              <div
                ref={cardListRef}
                className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
                {loadError && !isLoading
                  ? <FeedError language={language} onRetry={retryLoad} className="pb-4 [&>svg]:hidden [&>p:first-of-type]:mt-0" />
                  : isLoading || !scope.ready
                  ? (
                      <div className="flex flex-col gap-3" aria-hidden="true">
                        {Array.from({ length: 3 }).map((_, i) => (
                          <div key={i} className="flex gap-3 rounded-[14px] border border-line p-3 animate-pulse">
                            <div className="h-[88px] w-[88px] rounded-[10px] bg-brand-50" />
                            <div className="flex-1 space-y-2 pt-1">
                              <div className="h-3 bg-brand-50 rounded w-1/2" />
                              <div className="h-4 bg-brand-50 rounded w-1/3" />
                              <div className="h-3 bg-brand-50 rounded w-3/4" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  : filteredSublets.length === 0
                  ? (
                      <div className="py-8 text-center">
                        <p className="font-display text-base font-bold text-ink">{copy.noResultsTitle}</p>
                        <p className="mt-1 text-sm text-ink-soft">{copy.noResultsBody}</p>
                        <div className="mt-4 flex flex-col items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAlertsSurface('empty_state')}
                            aria-haspopup="dialog"
                            className="flex h-11 items-center gap-2 rounded-xl bg-brand-900 px-4 text-sm font-semibold text-white"
                          >
                            <Bell className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                            {copy.alertMeEmpty}
                          </button>
                          {(activeFilterCount > 0 || searchQuery) && (
                            <button type="button" onClick={handleClearFilters}
                              className="h-11 rounded-xl border border-line-strong px-4 text-sm font-semibold text-brand-700">
                              {copy.clearFilters}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  : (
                      <div className="flex flex-col gap-3" aria-label={copy.feedGroupsLabel}>
                        {feedGroups.map(({ group, items }, gi) => (
                          <React.Fragment key={group}>
                            <h2 className="pt-2 text-xs font-semibold text-muted first:pt-0">{groupLabel[group]}</h2>
                            {items.map(s => (
                              <div key={s.id} ref={el => { cardRefs.current[s.id] = el; }}>
                                <ListingCard
                                  sublet={s}
                                  variant="row"
                                  surface="map_list"
                                  language={language}
                                  currency={currency}
                                  now={now}
                                  isSelected={selectedId === s.id}
                                  isSaved={savedIds.has(s.id)}
                                  onToggleSave={handleSave}
                                  onNavigate={handleNavigateToListing}
                                />
                              </div>
                            ))}
                            {gi === 0 && !joinedAlerts && (
                              <AlertsOffer language={language} onOpen={() => setAlertsSurface('feed')} />
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    )
                }
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Tab Bar ── */}
      <MobileTabBar variant="embedded" />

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

      {/* Auth modal — save flow */}
      {showSignInModal && (
        <AuthModal
          reason="save"
          initialMode="signup"
          onSuccess={() => setToastMessage(copy.savedToast)}
          onClose={closeSignInModal}
        />
      )}

      {/* Auth modal — header sign in */}
      {headerAuthOpen && (
        <AuthModal reason="general" initialMode="signup" onClose={() => setHeaderAuthOpen(false)} />
      )}

      {toastMessage && (
        <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
      )}
    </div>
  );
}
