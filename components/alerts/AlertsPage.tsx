'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import AuthModal from '@/components/shared/AuthModal';
import AlertsSheet from '@/components/alerts/AlertsSheet';
import PlaceCard from '@/components/ui/PlaceCard';
import Chip from '@/components/ui/Chip';
import { Field } from '@/components/ui/Field';
import { Button, ButtonLink } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/ui/Spinner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { persistenceService } from '@/services/persistenceService';
import { alertsService, type AlertCriteria } from '@/services/alertsService';
import { useMountedNow } from '@/hooks/useNow';
import { matchesSubletType } from '@/hooks/useCityScope';
import { CITIES } from '@/lib/areas/cities';
import { matchesFreeText } from '@/lib/searchMatch';
import { priceDisplay } from '@/lib/listingDisplay';
import { convertAmount } from '@/lib/currencyService';
import { postTime } from '@/lib/freshness';
import { isoDate, shortDay } from '@/lib/placeLines';
import { isDirectImageUrl } from '@/utils/imageUtils';
import { formatPrice } from '@/utils/formatters';
import { intlLocale } from '@/lib/languages';
import { track } from '@/lib/analytics';
import { FLAGS } from '@/lib/flags';
import { seaCopy } from '@/lib/seaCopy';
import { stage5Copy } from '@/lib/stage5Copy';
import { FEATURED_LISTING_IDS } from '@/lib/featuredHomes';
import { SubletType, type CurrencyCode, type Sublet } from '@/types';

// Alerts (design/pictures 12 and 13). No alert is sent yet, so the page doesn't
// promise one: people leave a request (the alert_requests early list) and are
// told plainly that alerts are coming. Beside the form, the closest real place today.

const BUDGETS = [3000, 4000, 5000, 6000, 7500, 10000, 15000];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = [SubletType.ENTIRE, SubletType.ROOMMATE, SubletType.STUDIO] as const;

interface Form { where: string; max: string; from: string; to: string; kind: SubletType | null }
const EMPTY: Form = { where: '', max: '', from: '', to: '', kind: null };

function criteriaOf(f: Form): AlertCriteria {
  const q = f.where.trim().slice(0, 200);
  const city = q ? Object.values(CITIES).find(c => c.cityAliases.includes(q.toLowerCase()) || c.en.toLowerCase() === q.toLowerCase()) : undefined;
  return {
    city: city?.slug ?? null,
    area: null,
    type: f.kind,
    minPrice: null,
    maxPrice: f.max ? Number(f.max) : null,
    startDate: ISO.test(f.from) ? f.from : null,
    endDate: ISO.test(f.to) ? f.to : null,
    minRooms: null,
    query: q || null,
  };
}

/** The closest live place to the request: everything that fits, most complete and newest first. */
function closest(list: Sublet[], f: Form): Sublet | null {
  const fits = (s: Sublet, strict: boolean) => {
    if (!(s.images ?? []).some(isDirectImageUrl)) return false;
    if (f.where.trim() && !matchesFreeText(s, f.where.trim())) return false;
    if (!matchesSubletType(s, f.kind ?? undefined)) return false;
    if (f.max && priceDisplay(s) === 'ok' && convertAmount(s.price, s.currency || 'ILS', 'ILS') > Number(f.max)) return false;
    if (strict && f.max && priceDisplay(s) !== 'ok') return false;
    if (strict && ISO.test(f.from) && isoDate(s.startDate) && s.startDate > f.from) return false;
    return true;
  };
  const rank = (s: Sublet) => ((s.images ?? []).filter(isDirectImageUrl).length >= 3 ? 1 : 0) + (priceDisplay(s) === 'ok' ? 1 : 0)
    + (FEATURED_LISTING_IDS.includes(s.id) ? 1 : 0) // hand-picked homes have the clearest photos
    // Close to the budget, not far under it: a 3,000 studio isn't close to a 7,500 request.
    + (f.max && priceDisplay(s) === 'ok' && convertAmount(s.price, s.currency || 'ILS', 'ILS') >= Number(f.max) / 2 ? 1 : 0);
  const pick = (strict: boolean) => list.filter(s => fits(s, strict)).sort((a, b) => rank(b) - rank(a) || postTime(b).ts - postTime(a).ts)[0];
  return pick(true) ?? pick(false) ?? null;
}

/** A date field that reads "Flexible" until it's used. */
function DateInput({ label, value, onChange, min }: { label: string; value: string; onChange: (v: string) => void; min?: string }) {
  const { language } = useLanguage();
  const [asDate, setAsDate] = useState(false);
  return (
    <Field
      label={label}
      type={asDate || value ? 'date' : 'text'}
      placeholder={stage5Copy(language).flexible}
      value={value}
      min={min}
      onFocus={() => setAsDate(true)}
      onBlur={() => setAsDate(false)}
      onChange={e => onChange(e.target.value)}
      className="min-w-0 flex-[1_1_200px]"
    />
  );
}

export default function AlertsPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { currency } = useCurrency();
  const c = stage5Copy(language);
  const sc = seaCopy(language);
  const now = useMountedNow();
  const locale = intlLocale(language);
  const money = (ils: number) => formatPrice(ils, currency as CurrencyCode, locale, 'ILS');

  const [form, setForm] = useState<Form>(EMPTY);
  const [stage, setStage] = useState<'form' | 'saving' | 'done' | 'removed' | 'error'>('form');
  const [authOpen, setAuthOpen] = useState(false);
  const [passesOpen, setPassesOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [listings, setListings] = useState<Sublet[] | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  /** The request saved last, so an edit replaces it instead of adding a second one. */
  const savedRef = useRef<AlertCriteria | null>(null);
  const formRef = useRef<HTMLHeadingElement>(null);

  // Prefill from the map: /alerts?q=&max=&from=&to=&kind=
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const kind = p.get('kind');
    const max = Number(p.get('max'));
    setForm({
      where: p.get('q') ?? '',
      max: max > 0 ? String(max) : '',
      from: ISO.test(p.get('from') ?? '') ? p.get('from')! : '',
      to: ISO.test(p.get('to') ?? '') ? p.get('to')! : '',
      kind: (KINDS as readonly string[]).includes(kind ?? '') ? (kind as SubletType) : null,
    });
  }, []);

  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    track('alert_sheet_open', { surface: 'alerts_page', signed_in: !!user });
  }, [user]);

  useEffect(() => {
    let live = true;
    persistenceService.fetchListings().then(l => { if (live) setListings(l); }).catch(() => { if (live) setListings([]); });
    return () => { live = false; };
  }, []);
  const cities = useMemo(() => {
    const counts = new Map<string, number>();
    (listings ?? []).forEach(s => { if (s.city) counts.set(s.city, (counts.get(s.city) ?? 0) + 1); });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n]) => n);
  }, [listings]);
  const match = useMemo(() => (listings ? closest(listings, form) : null), [listings, form]);

  const criteria = useMemo(() => criteriaOf(form), [form]);

  const save = useCallback(async (userId: string, afterSignIn: boolean) => {
    setStage('saving');
    try {
      await alertsService.requestAlert(userId, criteria, language);
      const before = savedRef.current;
      if (before && JSON.stringify(before) !== JSON.stringify(criteria)) {
        await alertsService.removeRequest(userId, before).catch(() => {});
      }
      savedRef.current = criteria;
      track('alert_signup', { surface: 'alerts_page', after_sign_in: afterSignIn, criteria_count: Object.values(criteria).filter(v => v !== null).length });
      setStage('done');
    } catch (err) {
      console.error('[AlertsPage] Could not save the request:', err);
      track('alert_signup_error', { surface: 'alerts_page', after_sign_in: afterSignIn });
      setStage('error');
    }
  }, [criteria, language]);

  useEffect(() => {
    if (pending && user) { setPending(false); void save(user.id, true); }
  }, [pending, user, save]);

  useEffect(() => {
    if (stage === 'done' || stage === 'removed') doneRef.current?.focus();
  }, [stage]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (FLAGS.passes) { setPassesOpen(true); return; }
    if (!user) { track('alert_sign_in_start', { surface: 'alerts_page' }); setAuthOpen(true); return; }
    void save(user.id, false);
  };

  const remove = async () => {
    if (!user) return;
    try {
      await alertsService.removeRequest(user.id, criteria);
      savedRef.current = null;
      setStage('removed');
    } catch {
      setStage('error');
    }
  };

  // "Tel Aviv, up to ₪7,500" / "From Jan 1, flexible end. Entire place."
  const kindLabel = (k: SubletType) => (k === SubletType.ENTIRE ? sc.entirePlace : k === SubletType.ROOMMATE ? sc.room : sc.studio);
  const day = (iso: string) => shortDay(new Date(`${iso}T12:00:00`), language);
  const line1 = form.max ? c.upToPrice(form.where.trim() || c.anywhere, money(Number(form.max))) : (form.where.trim() || c.anywhere);
  const line2 = [
    `${form.from ? c.fromDay(day(form.from)) : c.flexibleStart}, ${form.to ? c.untilDay(day(form.to)) : c.flexibleEnd}.`,
    form.kind ? `${kindLabel(form.kind)}.` : '',
  ].filter(Boolean).join(' ');

  const panel = (
    <aside className="flex flex-col gap-4 self-start rounded-panel bg-soft p-[clamp(16px,2vw,22px)]" aria-labelledby="alerts-close">
      <h2 id="alerts-close" className="m-0 text-[17px] font-semibold text-ink">{c.closeToday}</h2>
      {listings === null ? (
        <LoadingBlock className="h-[300px] bg-bg" />
      ) : match ? (
        <PlaceCard sublet={match} language={language} currency={currency} now={now} photoClass="h-[min(230px,56vw)]" />
      ) : (
        <p className="m-0 text-[17px] text-ink">{c.noneClose}</p>
      )}
    </aside>
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <WebNavbar showLocale={false} showMobileTabBar={false} />
      <main className="mx-auto grid w-full max-w-[1280px] flex-1 items-start gap-x-[clamp(32px,6vw,96px)] gap-y-12 px-[clamp(20px,4vw,56px)] py-[clamp(36px,5vw,64px)] lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        {stage === 'done' || stage === 'removed' ? (
          <div className="flex flex-col gap-5">
            <h1 ref={doneRef} tabIndex={-1} className="m-0 font-display text-[clamp(40px,5vw,64px)] leading-[1.04] focus:outline-none">
              {stage === 'done' ? c.doneTitle : c.removed}
            </h1>
            {stage === 'done' && (
              <>
                <p className="m-0 max-w-[36rem] text-lg">{c.doneLead}</p>
                <div className="flex flex-wrap items-center justify-between gap-4 border-y border-line py-5">
                  <p className="m-0">
                    <span className="block text-[19px] font-semibold">{line1}</span>
                    <span className="block text-[17px] text-mute">{line2}</span>
                  </p>
                  <div className="flex gap-2.5">
                    <Button variant="outlined" onClick={() => { setStage('form'); requestAnimationFrame(() => formRef.current?.focus()); }}>{c.edit}</Button>
                    <Button variant="outlined" onClick={remove}>{c.removeRequest}</Button>
                  </div>
                </div>
              </>
            )}
            <div><ButtonLink href="/map">{c.backToMap}</ButtonLink></div>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex max-w-[600px] flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h1 ref={formRef} tabIndex={-1} className="m-0 font-display text-[clamp(40px,5vw,64px)] leading-[1.04] focus:outline-none">{c.alertsTitle}</h1>
              <p className="m-0 text-lg">{c.alertsLead}</p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-5">
              <Field label={c.where} list="alerts-cities" placeholder={c.anyCity} autoComplete="off" value={form.where}
                onChange={e => setForm(f => ({ ...f, where: e.target.value }))} className="min-w-0 flex-[1_1_200px]" />
              <datalist id="alerts-cities">{cities.map(n => <option key={n} value={n} />)}</datalist>
              <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-2">
                <label htmlFor="alerts-max" className="text-base font-semibold">{c.upTo}</label>
                <select id="alerts-max" value={form.max} onChange={e => setForm(f => ({ ...f, max: e.target.value }))}
                  className="h-[52px] w-full cursor-pointer rounded-control border border-field bg-white px-4 text-[17px] text-ink hover:border-ink">
                  <option value="">{c.anyPrice}</option>
                  {BUDGETS.map(b => <option key={b} value={b}>{money(b)}</option>)}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-5">
              <DateInput label={c.from} value={form.from} onChange={v => setForm(f => ({ ...f, from: v }))} />
              <DateInput label={c.until} value={form.to} min={form.from || undefined} onChange={v => setForm(f => ({ ...f, to: v }))} />
            </div>
            <div role="group" aria-labelledby="alerts-kind" className="flex flex-col gap-2.5">
              <p id="alerts-kind" className="m-0 text-base font-semibold">{c.kind}</p>
              <div className="flex flex-wrap gap-2.5">
                {KINDS.map(k => (
                  <Chip key={k} pressed={form.kind === k} onClick={() => setForm(f => ({ ...f, kind: f.kind === k ? null : k }))}>{kindLabel(k)}</Chip>
                ))}
              </div>
            </div>
            {stage === 'error' && <p role="alert" className="m-0 rounded-control bg-warm px-4 py-3 text-base">{c.saveError}</p>}
            <div className="flex flex-col items-start gap-3">
              <Button type="submit" loading={stage === 'saving'}>{stage === 'saving' ? c.saving : c.saveRequest}</Button>
              <p className="m-0 text-[15px] leading-[1.45] text-mute">{c.alertsNote}</p>
            </div>
          </form>
        )}
        {panel}
      </main>
      <SiteFooter />

      {authOpen && (
        <AuthModal reason="alerts" onSuccess={() => setPending(true)} onClose={() => setAuthOpen(false)} />
      )}
      {passesOpen && (
        <AlertsSheet criteria={criteria} chips={[line1, line2]} onClose={() => setPassesOpen(false)} language={language} currency={currency} surface="alerts_page" />
      )}
    </div>
  );
}

