'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { importLibrary } from '../lib/googleMapsLoader';
import { Sublet, ListingStatus, Language, type CurrencyCode } from '../types';
import { MAP_CENTER, MAP_ZOOM } from '../constants';
import { homeCopy } from '../lib/homeCopy';
import { useCurrency } from '../contexts/CurrencyContext';
import { getCurrencySymbol, formatPrice } from '../utils/formatters';
import { convertAmount } from '../lib/currencyService';
import { NavigationIcon } from './Icons';
import { isDirectImageUrl, enhanceImageUrl } from '../utils/imageUtils';
import { MAP_STYLES } from '../lib/mapStyles';
import { priceDisplay } from '../lib/listingDisplay';
import { listingName } from '../lib/listingName';
import { cardDates } from '../lib/placeLines';
import { seaCopy } from '../lib/seaCopy';
import { MAP_AREA_LABELS } from '../lib/areas/mapLabels';
import { track } from '../lib/analytics';
import { intlLocale } from '@/lib/languages';

interface MapVisualizerProps {
  sublets: Sublet[];
  onMarkerClick: (sublet: Sublet) => void;
  onDeselect?: () => void;
  selectedSubletId?: string;
  language: Language;
  flyToCity?: { lat: number; lng: number; zoom?: number } | null;
  /** Optional ref populated with the live map instance once ready. */
  mapInstanceRef?: React.MutableRefObject<google.maps.Map | null>;
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/** Builds the inline HTML for a price pill: a real button, so keyboards and screen readers can use the map. */
function markerHtml(priceText: string, label: string, taken: boolean, selected: boolean) {
  const cls =
    taken ? 'bg-white text-mute line-through'
    : selected ? 'selected bg-action text-white'
    : 'bg-white text-ink hover:bg-soft';
  return `<button type="button" dir="ltr" aria-label="${escapeHtml(label)}" aria-pressed="${selected}" class="price-marker relative after:absolute after:-inset-x-1 after:-inset-y-1.5 after:content-[''] flex min-h-[34px] items-center justify-center rounded-full px-3 text-[15px] font-bold tabular-nums whitespace-nowrap shadow-pin transition-colors ${cls}">${escapeHtml(priceText)}</button>`;
}

/** An area name drawn above the pins; it never takes clicks, so pins under it still work. */
function areaLabelHtml(name: string) {
  return `<span class="block whitespace-nowrap text-[15px] font-semibold text-mute" style="text-shadow:0 0 3px #F3F5F2,0 0 3px #F3F5F2,0 0 6px #F3F5F2">${escapeHtml(name)}</span>`;
}

/** Listings in the most common city, so one far-away geocode can't zoom the map out to the world. */
function primaryCluster(sublets: Sublet[]): Sublet[] {
  const valid = sublets.filter(s => s.lat && s.lng);
  const counts = new Map<string, number>();
  valid.forEach(s => {
    const c = (s.city || '').trim().toLowerCase();
    if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
  });
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const inTop = top ? valid.filter(s => (s.city || '').trim().toLowerCase() === top) : [];
  return inTop.length > 0 ? inTop : valid;
}

/** Creates an OverlayView-based price marker and adds it to the map. */
function createPriceOverlay(
  position: google.maps.LatLng,
  html: string,
  map: google.maps.Map,
  onClick: (() => void) | null,
  pane: 'overlayMouseTarget' | 'floatPane' = 'overlayMouseTarget',
) {
  type PriceOverlay = google.maps.OverlayView & {
    _pos: google.maps.LatLng;
    _price: number | null;
    _html: string;
    _div: HTMLDivElement | null;
    _visible: boolean;
    setHtml(h: string): void;
    setVisible(v: boolean): void;
  };

  const overlay = new google.maps.OverlayView() as PriceOverlay;
  overlay._pos = position;
  overlay._price = null;
  overlay._html = html;
  overlay._div = null;
  overlay._visible = true;

  overlay.setHtml = function (h) {
    this._html = h;
    if (this._div) this._div.innerHTML = h;
  };

  overlay.setVisible = function (v) {
    this._visible = v;
    if (this._div) this._div.style.display = v ? '' : 'none';
  };

  overlay.onAdd = function () {
    const div = document.createElement('div');
    div.style.cssText = onClick
      ? 'position:absolute;cursor:pointer;transform:translate(-50%,-50%)'
      : 'position:absolute;pointer-events:none;transform:translate(-50%,-50%);visibility:hidden';
    if (!this._visible) div.style.display = 'none';
    div.innerHTML = this._html;
    if (onClick) div.addEventListener('click', onClick);
    this._div = div;
    // Panes are missing when the map failed to load (for example a rejected API key).
    this.getPanes()?.[pane].appendChild(div);
  };

  overlay.draw = function () {
    const pos = this.getProjection()?.fromLatLngToDivPixel(this._pos);
    if (!pos) return;
    if (this._div) {
      this._div.style.left = `${pos.x}px`;
      this._div.style.top = `${pos.y}px`;
    }
  };

  overlay.onRemove = function () {
    this._div?.parentNode?.removeChild(this._div);
    this._div = null;
  };

  overlay.setMap(map);
  return overlay as PriceOverlay;
}


type PriceOverlay = ReturnType<typeof createPriceOverlay>;

/** Pins are grouped only when their pills would overlap (a group bubble is about 100px wide, one pill tall). */
const OVERLAP_X_PX = 100;
const OVERLAP_Y_PX = 38;
/** From this zoom level on, every pin is shown individually. */
const CLUSTER_MAX_ZOOM = 16;

function clusterHtml(count: number, range: string, label: string) {
  const text = range ? `${count} · ${range}` : String(count);
  return `<button type="button" dir="ltr" aria-label="${escapeHtml(label)}" class="price-marker relative after:absolute after:-inset-x-1 after:-inset-y-1.5 after:content-[''] flex min-h-[34px] items-center justify-center rounded-full border border-line bg-soft px-3 text-[15px] font-bold tabular-nums text-ink shadow-pin">${escapeHtml(text)}</button>`;
}

function compactNumber(n: number, lang: string) {
  return new Intl.NumberFormat(intlLocale(lang), { notation: 'compact', maximumFractionDigits: 0 }).format(n);
}

const MapVisualizer: React.FC<MapVisualizerProps> = ({
  sublets,
  onMarkerClick,
  onDeselect,
  selectedSubletId,
  language,
  flyToCity,
  mapInstanceRef,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Record<string, PriceOverlay>>({});
  const clustersRef = useRef<PriceOverlay[]>([]);
  const areaLabelsRef = useRef<PriceOverlay[]>([]);
  const projectionHelperRef = useRef<google.maps.OverlayView | null>(null);
  const selectedIdRef = useRef(selectedSubletId);
  selectedIdRef.current = selectedSubletId;
  const userOverlayRef = useRef<google.maps.OverlayView | null>(null);
  const initialFitDoneRef = useRef(false);
  // Keep a ref so the async sublets effect always sees the latest flyToCity value
  const flyToCityRef = useRef(flyToCity);
  flyToCityRef.current = flyToCity;
  const [isLocating, setIsLocating] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);

  const copy = homeCopy(language);
  const { currency } = useCurrency();
  const currencyRef = useRef(currency);
  currencyRef.current = currency;

  // Group overlapping pins into count bubbles; clicking a bubble zooms into its pins.
  const reclusterRef = useRef<() => void>(() => {});
  reclusterRef.current = () => {
    const map = mapRef.current;
    const projection = projectionHelperRef.current?.getProjection();
    clustersRef.current.forEach(c => c.setMap(null));
    clustersRef.current = [];
    const entries = Object.entries(markersRef.current);
    if (!map || !projection || (map.getZoom() ?? 0) >= CLUSTER_MAX_ZOOM) {
      entries.forEach(([, m]) => m.setVisible(true));
      return;
    }

    // Greedy radius grouping: each ungrouped pin absorbs every ungrouped pin within the radius.
    const points: { m: PriceOverlay; x: number; y: number }[] = [];
    entries.forEach(([id, m]) => {
      if (id === selectedIdRef.current) { m.setVisible(true); return; }
      const pt = projection.fromLatLngToDivPixel(m._pos);
      if (pt) points.push({ m, x: pt.x, y: pt.y });
    });
    const used = new Set<number>();
    const groups: PriceOverlay[][] = [];
    points.forEach((p, i) => {
      if (used.has(i)) return;
      used.add(i);
      const group = [p.m];
      points.forEach((q, j) => {
        if (used.has(j)) return;
        if (Math.abs(p.x - q.x) < OVERLAP_X_PX && Math.abs(p.y - q.y) < OVERLAP_Y_PX) { used.add(j); group.push(q.m); }
      });
      groups.push(group);
    });

    groups.forEach(group => {
      if (group.length === 1) { group[0].setVisible(true); return; }
      group.forEach(m => m.setVisible(false));
      const bounds = new google.maps.LatLngBounds();
      group.forEach(m => bounds.extend(m._pos));
      const center = bounds.getCenter();
      const prices = group.map(m => m._price).filter((p): p is number => p !== null);
      const symbol = getCurrencySymbol(currencyRef.current);
      const lo = prices.length ? Math.min(...prices) : 0;
      const hi = prices.length ? Math.max(...prices) : 0;
      // "3 · ₪6K+": the cheapest in the group, short enough that bubbles don't overlap each other.
      const range = !prices.length ? ''
        : compactNumber(lo, language) === compactNumber(hi, language) ? `${symbol}${compactNumber(lo, language)}`
        : `${symbol}${compactNumber(lo, language)}+`;
      const html = clusterHtml(group.length, range, copy.clusterLabel(group.length));
      clustersRef.current.push(createPriceOverlay(center, html, map, () => {
        // Always make progress: a big group's bounds can already match the view.
        map.panTo(center);
        map.setZoom(Math.min((map.getZoom() ?? 12) + 2, 18));
      }));
    });
  };

  // Area names are never covered: a name is drawn only where it is clear of every
  // pin and of the other names. The rest appear as the visitor zooms in.
  const placeLabelsRef = useRef<() => void>(() => {});
  placeLabelsRef.current = () => {
    const zoom = mapRef.current?.getZoom() ?? 0;
    const taken = [...Object.values(markersRef.current).filter(m => m._visible), ...clustersRef.current]
      .map(m => m._div?.getBoundingClientRect())
      .filter((r): r is DOMRect => !!r && r.width > 0);
    const pad = 4;
    areaLabelsRef.current.forEach(l => {
      const d = l._div;
      if (!d) return;
      if (zoom < 12 || zoom > 16) { d.style.visibility = 'hidden'; return; }
      d.style.display = '';
      const r = d.getBoundingClientRect();
      const clash = taken.some(p => p.right + pad > r.left && p.left - pad < r.right && p.bottom + pad > r.top && p.top - pad < r.bottom);
      d.style.visibility = clash ? 'hidden' : 'visible';
      if (!clash) taken.push(r);
    });
  };
  const schedulePlaceLabels = () => requestAnimationFrame(() => requestAnimationFrame(() => placeLabelsRef.current()));

  // Initialize Google Maps
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    let cancelled = false;

    (async () => {
      const { Map } = await importLibrary('maps') as google.maps.MapsLibrary;
      if (cancelled || !mapContainerRef.current) return;

      mapRef.current = new Map(mapContainerRef.current, {
        center: { lat: MAP_CENTER.lat, lng: MAP_CENTER.lng },
        zoom: MAP_ZOOM,
        mapTypeId: 'roadmap',
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        gestureHandling: 'greedy',
        clickableIcons: false,
        styles: MAP_STYLES,
      });

      // An empty overlay gives us the map projection for pixel-distance clustering.
      const helper = new google.maps.OverlayView();
      helper.onAdd = () => {};
      helper.draw = () => {};
      helper.onRemove = () => {};
      helper.setMap(mapRef.current);
      projectionHelperRef.current = helper;
      mapRef.current.addListener('idle', () => { reclusterRef.current(); schedulePlaceLabels(); });

      // Area names above the pins, readable at city and neighbourhood zoom.
      const map = mapRef.current;
      areaLabelsRef.current = MAP_AREA_LABELS.map(a =>
        createPriceOverlay(new google.maps.LatLng(a.lat, a.lng), areaLabelHtml(language === 'he' ? a.he : a.en), map, null, 'floatPane'),
      );
      // Hidden until placed (after the first idle), so names never flash over pins.
      areaLabelsRef.current.forEach(l => { if (l._div) l._div.style.visibility = 'hidden'; });

      if (!cancelled) {
        setIsMapReady(true);
        if (mapInstanceRef) mapInstanceRef.current = mapRef.current;
      }
    })();

    return () => {
      cancelled = true;
      Object.values(markersRef.current).forEach(m => m.setMap(null));
      markersRef.current = {};
      clustersRef.current.forEach(c => c.setMap(null));
      clustersRef.current = [];
      areaLabelsRef.current.forEach(l => l.setMap(null));
      areaLabelsRef.current = [];
      projectionHelperRef.current?.setMap(null);
      projectionHelperRef.current = null;
      userOverlayRef.current?.setMap(null);
      userOverlayRef.current = null;
      if (mapInstanceRef) mapInstanceRef.current = null;
      mapRef.current = null;
    };
  }, []);

  // Update price markers
  useEffect(() => {
    if (!mapRef.current || !isMapReady) return;

    const currentIds = new Set(sublets.map(s => s.id));

    // Remove stale markers
    Object.keys(markersRef.current).forEach(id => {
      if (!currentIds.has(id)) {
        markersRef.current[id].setMap(null);
        delete markersRef.current[id];
      }
    });

    sublets.forEach(sublet => {
      if (!sublet.lat && !sublet.lng) return;

      const isSelected = selectedSubletId === sublet.id;
      const symbol = getCurrencySymbol(currency);
      const listingCurrency = sublet.currency || 'ILS';
      const hasPrice = priceDisplay(sublet) === 'ok';
      const convertedPrice = hasPrice ? Math.round(convertAmount(sublet.price, listingCurrency, currency)) : null;
      // Full number (no "k") so the pin reads the same in every UI language.
      const priceText = convertedPrice !== null
        ? `${symbol}${convertedPrice.toLocaleString(intlLocale(language))}`
        : copy.pinNoPrice;
      const label = [priceText, listingName(sublet, language)].join(', ');
      const html = markerHtml(priceText, label, sublet.status === ListingStatus.TAKEN, isSelected);

      if (markersRef.current[sublet.id]) {
        markersRef.current[sublet.id].setHtml(html);
      } else {
        const position = new google.maps.LatLng(sublet.lat, sublet.lng);
        markersRef.current[sublet.id] = createPriceOverlay(position, html, mapRef.current!, () => onMarkerClick(sublet));
      }
      markersRef.current[sublet.id]._price = convertedPrice;
    });

    // Initial fit-to-bounds — skip when flyToCity is set (user navigated to a
    // specific city; one bad geocode must not blow out the view).
    if (!initialFitDoneRef.current) {
      if (flyToCityRef.current) {
        // The user picked a city; later data loads must not override that view.
        initialFitDoneRef.current = true;
      } else {
        const valid = primaryCluster(sublets);
        if (valid.length > 0) {
          const bounds = new google.maps.LatLngBounds();
          valid.forEach(s => bounds.extend({ lat: s.lat, lng: s.lng }));
          mapRef.current.fitBounds(bounds, 50);
          // Only done once listings have actually arrived — the first run happens with an empty list.
          initialFitDoneRef.current = true;
        }
      }
    }

    reclusterRef.current();
    schedulePlaceLabels();
  }, [sublets, selectedSubletId, onMarkerClick, currency, isMapReady]); // eslint-disable-line react-hooks/exhaustive-deps

  // Area names follow the page language.
  useEffect(() => {
    areaLabelsRef.current.forEach((l, i) => {
      const a = MAP_AREA_LABELS[i];
      l.setHtml(areaLabelHtml(language === 'he' ? a.he : a.en));
    });
  }, [language, isMapReady]);

  // Pan to selected sublet
  useEffect(() => {
    if (!mapRef.current || !selectedSubletId || !isMapReady) return;
    const selected = sublets.find(s => s.id === selectedSubletId);
    if (selected?.lat && selected?.lng) {
      // Only pan when the pin is off-screen; hovering a card shouldn't yank the zoom.
      const pos = new google.maps.LatLng(selected.lat, selected.lng);
      if (!mapRef.current.getBounds()?.contains(pos)) mapRef.current.panTo(pos);
    }
  }, [selectedSubletId, sublets, isMapReady]);

  // Fly to city
  useEffect(() => {
    if (!mapRef.current || !flyToCity || !isMapReady) return;
    mapRef.current.panTo({ lat: flyToCity.lat, lng: flyToCity.lng });
    mapRef.current.setZoom(flyToCity.zoom ?? 12);
  }, [flyToCity, isMapReady]);

  const handleLocate = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => {
        setIsLocating(false);
        mapRef.current!.panTo({ lat: latitude, lng: longitude });
        mapRef.current!.setZoom(16);

        if (userOverlayRef.current) {
          (userOverlayRef.current as any)._pos = new google.maps.LatLng(latitude, longitude);
          userOverlayRef.current.draw();
        } else {
          // Pulsing user-location dot overlay
          const dot = new google.maps.OverlayView() as google.maps.OverlayView & {
            _pos: google.maps.LatLng; _div: HTMLDivElement | null;
          };
          dot._pos = new google.maps.LatLng(latitude, longitude);
          dot._div = null;

          dot.onAdd = function () {
            const div = document.createElement('div');
            div.style.cssText = 'position:absolute;transform:translate(-50%,-50%);pointer-events:none';
            div.innerHTML = `
              <div class="relative flex items-center justify-center">
                <div class="absolute w-8 h-8 bg-brand-500 rounded-full animate-ping opacity-25"></div>
                <div class="relative w-4 h-4 bg-brand-600 border-2 border-white rounded-full shadow-lg"></div>
              </div>`;
            this._div = div;
            this.getPanes()?.floatPane.appendChild(div);
          };
          dot.draw = function () {
            const pos = this.getProjection()?.fromLatLngToDivPixel(this._pos);
            if (!pos) return;
            if (this._div) { this._div.style.left = `${pos.x}px`; this._div.style.top = `${pos.y}px`; }
          };
          dot.onRemove = function () { this._div?.parentNode?.removeChild(this._div); this._div = null; };

          dot.setMap(mapRef.current);
          userOverlayRef.current = dot;
        }
      },
      (error) => { console.error('Geolocation error:', error); setIsLocating(false); },
      { enableHighAccuracy: true }
    );
  };

  const selectedSublet = selectedSubletId ? sublets.find(s => s.id === selectedSubletId) : null;
  const popupImage = selectedSublet?.images?.filter(isDirectImageUrl).map(enhanceImageUrl)?.[0] ?? null;
  const popupName = selectedSublet ? listingName(selectedSublet, language) : '';
  const popupPrice = selectedSublet && priceDisplay(selectedSublet) === 'ok'
    ? formatPrice(selectedSublet.price, currency as CurrencyCode, language, selectedSublet.currency)
    : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-sea">
      <div ref={mapContainerRef} className="z-0 h-full w-full" />

      <div className={`absolute end-3 z-10 ${selectedSublet ? 'bottom-36 md:bottom-6' : 'bottom-6'}`}>
        <button
          type="button"
          onClick={handleLocate}
          disabled={isLocating}
          className="flex h-11 w-11 items-center justify-center rounded-control border border-line bg-white text-ink shadow-pin transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
          title={copy.findMyLocation}
          aria-label={copy.findMyLocation}
        >
          {isLocating ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-ink border-t-transparent" />
          ) : (
            <NavigationIcon className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Phone: the chosen pin's place, at the foot of the map. Wider screens highlight its card in the list. */}
      {selectedSublet && (
        <div className="absolute inset-x-3 bottom-3 z-20 md:hidden">
          <div className="relative flex overflow-hidden rounded-photo bg-white shadow-float">
            <Link
              href={`/listing/${selectedSublet.id}`}
              className="flex min-w-0 flex-1 text-ink no-underline"
              onClick={() => track('listing_open', { surface: 'map_popup' })}
            >
              <span className="block h-[112px] w-[112px] shrink-0 bg-soft">
                {popupImage && (
                  <img
                    src={popupImage}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    style={{ filter: 'saturate(.84) contrast(.97)' }}
                    onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-4 py-3 pe-12">
                <span className="text-[17px] font-semibold leading-snug">{popupName}</span>
                <span className="text-[17px] font-bold tabular-nums">{popupPrice ?? seaCopy(language).noPrice}</span>
                <span className="text-[15px] text-mute">{cardDates(selectedSublet, language)}</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={onDeselect}
              className="absolute end-0 top-0 flex h-11 w-11 items-center justify-center text-mute hover:text-ink"
              aria-label={copy.close}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MapVisualizer;
