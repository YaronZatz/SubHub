'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { preload } from 'react-dom';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import PlaceCard from '@/components/ui/PlaceCard';
import { LoadingBlock } from '@/components/ui/Spinner';
import { buttonClass } from '@/components/ui/Button';
import { persistenceService } from '@/services/persistenceService';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { ListingStatus, type CurrencyCode, type Sublet } from '@/types';
import { useMountedNow } from '@/hooks/useNow';
import { track, trackVisit } from '@/lib/analytics';
import { formatPrice } from '@/utils/formatters';
import { intlLocale } from '@/lib/languages';
import { isDirectImageUrl } from '@/utils/imageUtils';
import { isoDate } from '@/lib/placeLines';
import { priceDisplay } from '@/lib/listingDisplay';
import { postTime } from '@/lib/freshness';
import { seaPagesCopy } from '@/lib/seaPagesCopy';

// The home page (design/screens/Home.html, pictures 01 and 03): the city photo
// edge to edge with the headline and the search on it, then three homes, then
// a warm band about where the places come from.

const SLIDES = [
  { key: 'sunset', src: '/home/beach-sunset.jpg', small: '/home/beach-sunset-1100.jpg', by: 'Eddy Shor', pos: '58% 60%' },
  { key: 'lifeguard', src: '/home/lifeguard.jpg', small: '/home/lifeguard-1100.jpg', by: 'Guy Tsror', pos: '60% 40%' },
] as const;
const SLIDE_MS = 6000;

/** Monthly budget choices, in shekels (shown in the visitor's currency). */
const BUDGETS = [3000, 4000, 5000, 6000, 8000, 10000, 15000];

/**
 * Featured homes, from public data only. A sign, an ad or a poster is almost
 * always a single image, while a real home is photographed from several angles,
 * so a featured place needs at least four photos. It also needs a real monthly
 * price and at least one date, and it can't be marked taken. Newest first.
 * Listings hidden as not a sublet (lib/listingQuality.ts) never get here.
 */
export function featuredHomes(list: Sublet[], count = 3): Sublet[] {
  return list
    .filter(s =>
      s.status !== ListingStatus.TAKEN &&
      priceDisplay(s) === 'ok' &&
      (s.images ?? []).filter(isDirectImageUrl).length >= 4 &&
      (!!isoDate(s.startDate) || !!isoDate(s.endDate)))
    .sort((a, b) => postTime(b).ts - postTime(a).ts)
    .slice(0, count);
}

const FIELD_INPUT = 'block w-full min-h-7 border-0 bg-transparent p-0 py-0.5 text-[17px] sm:text-lg font-semibold text-ink placeholder:font-semibold placeholder:text-ink focus:outline-none focus-visible:outline-none';

/** A date field that reads "Flexible" until it's used (an empty date input shows a format mask instead). */
function DateField({ id, label, value, onChange, placeholder, min }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; min?: string;
}) {
  const [asDate, setAsDate] = useState(false);
  return (
    <div className="min-w-0 flex-[1_1_150px] px-4 py-3 sm:px-5 rounded-control focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[-3px] focus-within:outline-action">
      <label htmlFor={id} className="block text-sm text-mute">{label}</label>
      <input
        id={id}
        type={asDate || value ? 'date' : 'text'}
        value={value}
        min={min}
        placeholder={placeholder}
        onFocus={() => setAsDate(true)}
        onBlur={() => setAsDate(false)}
        onChange={e => onChange(e.target.value)}
        className={FIELD_INPUT}
      />
    </div>
  );
}

export default function SeaHomePage() {
  const router = useRouter();
  const { language } = useLanguage();
  const { currency } = useCurrency();
  const c = seaPagesCopy(language);
  const locale = intlLocale(language);
  const now = useMountedNow();

  // ── Photos: rotate every 6 seconds, never with reduced motion, and the visitor can pause.
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => { if (mq.matches) setPlaying(false); };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setSlide(i => (i + 1) % SLIDES.length), SLIDE_MS);
    return () => window.clearInterval(id);
  }, [playing]);
  preload(SLIDES[0].src, {
    as: 'image',
    fetchPriority: 'high',
    imageSrcSet: `${SLIDES[0].small} 1100w, ${SLIDES[0].src} 2200w`,
    imageSizes: '100vw',
  });
  const current = SLIDES[slide];
  const alt = (k: (typeof SLIDES)[number]['key']) => (k === 'sunset' ? c.photoSunset : c.photoLifeguard);

  // ── Search: opens the map with the same search applied.
  const [moveIn, setMoveIn] = useState('');
  const [moveOut, setMoveOut] = useState('');
  const [where, setWhere] = useState('');
  const [budget, setBudget] = useState('');
  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (where.trim()) p.set('q', where.trim());
    if (moveIn) p.set('from', moveIn);
    if (moveOut) p.set('to', moveOut);
    if (budget) p.set('max', budget);
    router.push(p.toString() ? `/map?${p}` : '/map');
  };

  // ── Featured homes
  const [listings, setListings] = useState<Sublet[] | null>(null);
  const [cities, setCities] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    persistenceService.fetchListings()
      .then(list => {
        if (!alive) return;
        setListings(list);
        const counts = new Map<string, number>();
        list.forEach(s => { if (s.city) counts.set(s.city, (counts.get(s.city) ?? 0) + 1); });
        setCities([...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n]) => n));
      })
      .catch(() => { if (alive) setListings([]); });
    trackVisit();
    return () => { alive = false; };
  }, []);
  const featured = useMemo(() => (listings ? featuredHomes(listings) : []), [listings]);
  const heroRef = useRef<HTMLElement>(null);

  return (
    <div className="bg-bg text-ink">
      {/* ── The city, edge to edge ── */}
      <section ref={heroRef} className="relative flex min-h-[820px] flex-col overflow-hidden bg-soft">
        {SLIDES.map((s, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={s.key}
            src={s.src}
            srcSet={`${s.small} 1100w, ${s.src} 2200w`}
            sizes="100vw"
            alt={i === slide ? alt(s.key) : ''}
            aria-hidden={i === slide ? undefined : true}
            fetchPriority={i === 0 ? 'high' : 'low'}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-[1400ms] ease-in-out motion-reduce:transition-none [filter:saturate(.84)_contrast(.97)]"
            style={{ objectPosition: s.pos, opacity: i === slide ? 1 : 0 }}
          />
        ))}
        <div aria-hidden="true" className="hero-top-mist absolute inset-x-0 top-0 h-[200px]" />

        <WebNavbar overPhoto showLocale={false} showMobileTabBar={false} />

        <div className="relative mt-auto w-full">
          <div aria-hidden="true" className="hero-side-mist pointer-events-none absolute inset-x-0 bottom-0 top-[-190px]" />
          <div className="mx-auto flex max-w-[1280px] flex-col gap-[22px] px-[clamp(20px,4vw,56px)] pb-[clamp(20px,3vw,40px)]">
            <h1 className="relative font-display text-[clamp(44px,7.8vw,104px)] leading-none tracking-[-0.02em]">
              {c.heroLine1}<br />{c.heroLine2}
            </h1>
            <p className="relative max-w-[520px] text-[clamp(18px,1.7vw,22px)]">{c.heroLead}</p>

            <form
              aria-label={c.searchLabel}
              onSubmit={onSearch}
              className="relative mt-1.5 flex flex-wrap rounded-search bg-white p-1.5 text-ink shadow-[0_10px_34px_rgba(80,84,70,.14)]"
            >
              <DateField id="home-in" label={c.moveIn} value={moveIn} onChange={setMoveIn} placeholder={c.flexible} />
              <DateField id="home-out" label={c.moveOut} value={moveOut} onChange={setMoveOut} placeholder={c.flexible} min={moveIn || undefined} />
              <div className="min-w-0 flex-[1_1_150px] px-4 py-3 sm:px-5 rounded-control focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[-3px] focus-within:outline-action">
                <label htmlFor="home-where" className="block text-sm text-mute">{c.where}</label>
                <input
                  id="home-where"
                  type="search"
                  list="home-cities"
                  value={where}
                  onChange={e => setWhere(e.target.value)}
                  placeholder={c.anyCity}
                  autoComplete="off"
                  className={FIELD_INPUT}
                />
                <datalist id="home-cities">{cities.map(n => <option key={n} value={n} />)}</datalist>
              </div>
              <div className="min-w-0 flex-[1_1_150px] px-4 py-3 sm:px-5 rounded-control focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[-3px] focus-within:outline-action">
                <label htmlFor="home-budget" className="block text-sm text-mute">{c.budget}</label>
                <select id="home-budget" value={budget} onChange={e => setBudget(e.target.value)} className={`${FIELD_INPUT} cursor-pointer appearance-none`}>
                  <option value="">{c.any}</option>
                  {BUDGETS.map(b => (
                    <option key={b} value={b}>{c.upTo(formatPrice(b, currency as CurrencyCode, locale, 'ILS'))}</option>
                  ))}
                </select>
              </div>
              <button type="submit" className={buttonClass('filled', 'lg', 'flex-[1_1_200px] text-lg')}>
                {c.find}
              </button>
            </form>

            <div className="relative flex items-center gap-4 text-[15px]">
              <button
                type="button"
                onClick={() => setPlaying(p => !p)}
                aria-label={playing ? c.pausePhotos : c.playPhotos}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink bg-transparent text-ink hover:bg-white/60"
              >
                {playing ? (
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 1h3v12H2zM9 1h3v12H9z" fill="currentColor" /></svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="rtl:-scale-x-100"><path d="M2 1l11 6-11 6z" fill="currentColor" /></svg>
                )}
              </button>
              <span>{alt(current.key)}. {c.photoBy(current.by)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Homes to settle into ── */}
      <section className="mx-auto max-w-[1280px] px-[clamp(20px,4vw,56px)] py-[clamp(44px,6vw,80px)]">
        <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="font-display text-[clamp(36px,4vw,54px)] leading-[1.05]">{c.homesTitle}</h2>
          <Link href="/map" className="py-2.5 font-semibold text-ink underline underline-offset-4 hover:text-action">{c.seeAllOnMap}</Link>
        </div>
        {listings === null ? (
          <div className="flex flex-wrap gap-7" aria-hidden="true">
            <LoadingBlock className="h-[480px] min-w-0 flex-[1.5_1_340px]" />
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-7">
              <LoadingBlock className="h-[190px]" />
              <LoadingBlock className="h-[190px]" />
            </div>
          </div>
        ) : featured.length > 0 && (
          <div className="flex flex-wrap gap-7">
            <div className="min-w-0 flex-[1.5_1_340px]">
              <PlaceCard sublet={featured[0]} language={language} currency={currency} now={now} variant="homeLarge"
                photoClass="h-[min(480px,110vw)]" onOpen={() => track('listing_open', { surface: 'home_featured' })} />
            </div>
            {featured.length > 1 && (
              <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-7">
                {featured.slice(1).map(s => (
                  <PlaceCard key={s.id} sublet={s} language={language} currency={currency} now={now} variant="homeSmall"
                    photoClass="h-[190px]" onOpen={() => track('listing_open', { surface: 'home_featured' })} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Where the places come from ── */}
      <section className="mx-auto max-w-[1280px]">
        <div className="flex flex-wrap items-center justify-between gap-x-16 gap-y-7 bg-warm px-[clamp(20px,4vw,56px)] py-[clamp(40px,5vw,64px)]">
          <p className="max-w-[680px] flex-[1_1_420px] text-[21px]">{c.bandText}</p>
          <Link href="/post" className={buttonClass('filled', 'md', 'px-7 text-lg')}>{c.bandCta}</Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
