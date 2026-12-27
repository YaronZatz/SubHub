'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAuth } from 'firebase/auth';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import AuthModal from '@/components/shared/AuthModal';
import ConfirmModal from '@/components/shared/ConfirmModal';
import PlaceCard, { PhotoOrArea } from '@/components/ui/PlaceCard';
import Chip from '@/components/ui/Chip';
import { Field, TextArea } from '@/components/ui/Field';
import { Button, ButtonLink } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/ui/Spinner';
import { compressImage } from '@/components/post/PhotoUploader';
import { AMENITY_KEYS } from '@/components/post/AmenitiesGrid';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { extractListingPost, type ExtractedListingPost } from '@/actions/extractListingPost';
import { geocodeAddress } from '@/services/geocodingService';
import { persistenceService } from '@/services/persistenceService';
import { FEATURED_LISTING_IDS } from '@/lib/featuredHomes';
import { legacyPropertyType } from '@/lib/propertyType';
import { amenityArrayToParsedAmenities } from '@/utils/amenityHelpers';
import { listingName } from '@/lib/listingName';
import { cardDates, cardPlaceLine } from '@/lib/placeLines';
import { formatPrice } from '@/utils/formatters';
import { intlLocale } from '@/lib/languages';
import { accountCopy } from '@/lib/accountCopy';
import { seaCopy } from '@/lib/seaCopy';
import { stage5Copy } from '@/lib/stage5Copy';
import { useMountedNow } from '@/hooks/useNow';
import { ListingStatus, RentTerm, RentalDuration, SubletType, type CurrencyCode, type Sublet } from '@/types';

// List your place (design/pictures 09 and 10): paste the post, check what we
// found (a detail the post didn't give turns warm and says so), then it's on
// the map. Reading a post uses AI, so it needs an account first; filling in by
// hand asks for one only when the place goes up.

type Step = 'paste' | 'check' | 'done';
type Kind = SubletType;
const KINDS: Kind[] = [SubletType.ENTIRE, SubletType.ROOMMATE, SubletType.STUDIO];
const MAX_PHOTOS = 5;
const MAX_FILE = 5 * 1024 * 1024;

interface Form {
  from: string; to: string; kind: Kind | null; price: string; currency: 'ILS' | 'USD' | 'EUR';
  area: string; contact: string; about: string; amenities: string[]; photos: string[];
}
const EMPTY: Form = { from: '', to: '', kind: null, price: '', currency: 'ILS', area: '', contact: '', about: '', amenities: [], photos: [] };
type Missing = Partial<Record<'from' | 'to' | 'price' | 'area' | 'kind', true>>;
type Errors = Partial<Record<'price' | 'area' | 'kind' | 'to', string>>;

/** "Trumpeldor Beach, Tel Aviv" → neighbourhood and city; a single name is taken as the city. */
function splitArea(area: string, extracted: ExtractedListingPost | null) {
  const parts = area.split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length > 1) return { neighborhood: parts.slice(0, -1).join(', '), city: parts[parts.length - 1] };
  return { neighborhood: extracted?.neighborhood ?? undefined, city: extracted?.city ?? parts[0] ?? '' };
}

function rentTermOf(f: Form, extracted: ExtractedListingPost | null): RentTerm {
  if (extracted?.rentalDuration === RentalDuration.LONG_TERM) return RentTerm.LONG_TERM;
  if (extracted?.rentalDuration) return RentTerm.SHORT_TERM;
  return !f.to && f.from ? RentTerm.LONG_TERM : RentTerm.SHORT_TERM;
}

function toSublet(f: Form, extracted: ExtractedListingPost | null, owner: { id: string; name: string } | null, pasted: string): Sublet {
  const { city, neighborhood } = splitArea(f.area, extracted);
  const amenities = amenityArrayToParsedAmenities(f.amenities);
  return {
    id: 'preview',
    sourceUrl: f.contact.trim(),
    originalText: f.about.trim() || pasted.trim(),
    price: Number(f.price) || 0,
    currency: f.currency,
    startDate: f.from,
    endDate: f.to,
    location: f.area.trim(),
    city: city || undefined,
    neighborhood,
    lat: 0,
    lng: 0,
    type: (f.kind ?? SubletType.ENTIRE) as SubletType,
    property_type: f.kind ? legacyPropertyType(f.kind) : 'unknown',
    status: 'active' as unknown as ListingStatus,
    createdAt: Date.now(),
    ownerId: owner?.id ?? 'preview',
    authorName: owner?.name,
    parsedAmenities: amenities,
    amenities,
    images: f.photos,
    photoCount: f.photos.length,
    rentTerm: rentTermOf(f, extracted),
  } as Sublet;
}

/** The preview card: the same lines as a listing card, with photos that aren't uploaded yet. */
function Preview({ s, language, currency }: { s: Sublet; language: string; currency: string }) {
  const sc = seaCopy(language);
  const price = s.price > 0 ? formatPrice(s.price, currency as CurrencyCode, intlLocale(language), s.currency) : null;
  const place = cardPlaceLine(s, language);
  return (
    <div className="text-ink">
      <PhotoOrArea src={s.images?.[0] ?? null} area={s.location} alt="" className="h-[min(320px,64vw)]" />
      <p className="m-0 flex items-baseline justify-between gap-3 pt-2.5 text-[19px] leading-[1.4]">
        <span className="min-w-0 font-semibold">{listingName(s, language)}</span>
        <span className={`shrink-0 tabular-nums ${price ? 'font-bold' : 'text-base font-medium text-mute'}`}>{price ?? sc.noPrice}</span>
      </p>
      {place && <p className="m-0 text-[17px] leading-normal">{place}</p>}
      <p className="m-0 text-[15px] leading-[1.45] text-mute">{cardDates(s, language)}</p>
    </div>
  );
}

export default function PostPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { currency } = useCurrency();
  const c = stage5Copy(language);
  const sc = seaCopy(language);
  const pc = accountCopy(language).post;
  const now = useMountedNow();

  const [step, setStep] = useState<Step>('paste');
  const [pasted, setPasted] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedListingPost | null>(null);
  const [manual, setManual] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [missing, setMissing] = useState<Missing>({});
  const [errors, setErrors] = useState<Errors>({});
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [auth, setAuth] = useState<null | 'read' | 'post'>(null);
  const [pending, setPending] = useState<null | 'read' | 'post'>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [confirmTaken, setConfirmTaken] = useState(false);
  const [marking, setMarking] = useState(false);
  const [markedTaken, setMarkedTaken] = useState(false);
  const [example, setExample] = useState<Sublet | null | undefined>(undefined);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // "It ends up looking like this": a real place, the first one picked for the home page.
  useEffect(() => {
    const id = FEATURED_LISTING_IDS[0];
    if (!id) { setExample(null); return; }
    persistenceService.fetchListingById(id).then(r => setExample(r.ok ? r.listing : null)).catch(() => setExample(null));
  }, []);

  // Each step starts at its heading.
  const shownStep = useRef<Step>('paste');
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm(f => ({ ...f, [k]: v }));
    if (k in missing) setMissing(m => { const n = { ...m }; delete n[k as keyof Missing]; return n; });
    if (k in errors) setErrors(e => { const n = { ...e }; delete n[k as keyof Errors]; return n; });
  };

  // ── Step 1: read the post ──
  const read = useCallback(async () => {
    const text = pasted.trim();
    if (!text) { setPasteError(c.pasteFirst); requestAnimationFrame(() => document.getElementById('post-text')?.focus()); return; }
    const current = getAuth().currentUser;
    if (!current) { setAuth('read'); return; }
    setPasteError(null);
    setReading(true);
    try {
      const d = await extractListingPost(text, await current.getIdToken());
      const kind = (KINDS as string[]).includes(d.type ?? '') ? (d.type as Kind) : null;
      const area = [d.neighborhood, d.city].filter(Boolean).join(', ') || d.location || '';
      setExtracted(d);
      setManual(false);
      setForm(f => ({
        ...f,
        from: d.startDate ?? '',
        to: d.endDate ?? '',
        kind,
        price: d.price != null && d.price > 0 ? String(d.price) : '',
        currency: d.currency,
        area,
        about: text,
        amenities: d.amenities,
      }));
      const m: Missing = {};
      if (!d.startDate) m.from = true;
      if (!d.endDate) m.to = true;
      if (!(d.price && d.price > 0)) m.price = true;
      if (!area) m.area = true;
      if (!kind) m.kind = true;
      setMissing(m);
      setErrors({});
      setStep('check');
    } catch {
      setPasteError(c.readFailed);
    } finally {
      setReading(false);
    }
  }, [pasted, c]);

  const fillYourself = () => {
    setExtracted(null);
    setManual(true);
    setMissing({});
    setErrors({});
    setForm(f => ({ ...f, about: f.about || pasted.trim() }));
    setStep('check');
  };

  // ── Photos ──
  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setPhotoError(null);
    const room = MAX_PHOTOS - form.photos.length;
    if (room <= 0) { setPhotoError(pc.maxPhotos(MAX_PHOTOS)); return; }
    const list = [...files].filter(f => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (list.some(f => f.size > MAX_FILE)) setPhotoError(pc.photoTooLarge);
    const ok = list.filter(f => f.size <= MAX_FILE).slice(0, room);
    const urls = await Promise.all(ok.map(f => compressImage(f).catch(() => null)));
    setForm(f => ({ ...f, photos: [...f.photos, ...urls.filter((u): u is string => !!u)].slice(0, MAX_PHOTOS) }));
  };

  // ── Step 2: put it up ──
  const validate = (): boolean => {
    const e: Errors = {};
    if (!(Number(form.price) > 0)) e.price = c.needPrice;
    if (!form.area.trim()) e.area = c.needArea;
    if (!form.kind) e.kind = c.needKind;
    if (form.from && form.to && form.to < form.from) e.to = c.endBeforeStart;
    setErrors(e);
    if (Object.keys(e).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"] button')?.focus());
      return false;
    }
    return true;
  };

  const putItUp = useCallback(async () => {
    const current = getAuth().currentUser;
    if (!current || !user) { setAuth('post'); return; }
    setSaving(true);
    setSaveError(false);
    try {
      const listing = toSublet(form, extracted, { id: user.id, name: (user as { displayName?: string }).displayName ?? user.name }, pasted);
      // The area first; if the map service doesn't know it (a beach, a nickname), the city.
      for (const where of [form.area.trim(), listing.city ?? ''].filter((w, i, all) => w && all.indexOf(w) === i)) {
        const coords = await geocodeAddress(where).catch(() => null);
        if (coords) { listing.lat = coords.lat; listing.lng = coords.lng; break; }
      }
      const token = await current.getIdToken();
      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...listing, id: undefined }),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const { id } = await res.json() as { id: string };
      setNewId(id);
      setStep('done');
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }, [form, extracted, pasted, user]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    void putItUp();
  };

  // After signing in, carry on with what the visitor pressed.
  useEffect(() => {
    if (!pending || !user) return;
    const next = pending;
    setPending(null);
    if (next === 'read') void read();
    else void putItUp();
  }, [pending, user, read, putItUp]);

  // ── Step 3: done ──
  const link = newId && typeof window !== 'undefined' ? `${window.location.origin}/listing/${newId}` : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setStatus(c.copied); } catch { setStatus(link); }
  };
  const markTaken = async () => {
    const current = getAuth().currentUser;
    if (!current || !newId) return;
    setMarking(true);
    try {
      const res = await fetch(`/api/listings/${newId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await current.getIdToken()}` },
        body: JSON.stringify({ status: 'filled' }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setMarkedTaken(true);
      setStatus(c.markedTaken);
    } catch {
      setStatus(c.takenFailed);
    } finally {
      setMarking(false);
      setConfirmTaken(false);
    }
  };

  const preview = useMemo(() => toSublet(form, extracted, user ? { id: user.id, name: user.name } : null, pasted), [form, extracted, user, pasted]);
  const missingCount = Object.keys(missing).length;
  const kindLabel = (k: Kind) => (k === SubletType.ENTIRE ? sc.entirePlace : k === SubletType.ROOMMATE ? sc.room : sc.studio);
  const H1 = 'm-0 font-display text-[clamp(40px,5vw,64px)] leading-[1.04] text-ink';

  const side = step === 'paste' ? (example === null ? null :
    <aside aria-labelledby="post-example" className="flex flex-col gap-3">
      <h2 id="post-example" className="m-0 text-[17px] font-semibold">{c.looksLike}</h2>
      {example === undefined ? <LoadingBlock className="h-[380px]" />
        : example ? <PlaceCard sublet={example} language={language} currency={currency} now={now} photoClass="h-[min(340px,64vw)]" lastLine={cardDates(example, language)} />
        : null}
    </aside>
  ) : (
    <aside aria-labelledby="post-preview" className="flex flex-col gap-3">
      <h2 id="post-preview" className="m-0 text-[17px] font-semibold">{c.howPeopleSee}</h2>
      <Preview s={preview} language={language} currency={currency} />
    </aside>
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <WebNavbar showLocale={false} showMobileTabBar={false} />
      <main className="mx-auto grid w-full max-w-[1280px] flex-1 items-start gap-x-[clamp(32px,6vw,96px)] gap-y-12 px-[clamp(20px,4vw,56px)] py-[clamp(36px,5vw,64px)] lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        {step === 'paste' && (
          <div className="flex max-w-[600px] flex-col gap-6">
            <h1 ref={headingRef} tabIndex={-1} className={H1}>{c.postTitle[0]}<br />{c.postTitle[1]}</h1>
            <p className="m-0 text-lg">{c.postLead}</p>
            <TextArea
              id="post-text"
              label={c.yourPost}
              value={pasted}
              onChange={e => { setPasted(e.target.value); if (pasteError) setPasteError(null); }}
              error={pasteError ?? undefined}
              rows={7}
              maxLength={6000}
            />
            <div><Button onClick={read} loading={reading}>{reading ? c.reading : c.readPost}</Button></div>
            <div>
              <button type="button" onClick={fillYourself} className="min-h-11 text-[17px] font-semibold text-ink underline underline-offset-4 hover:text-action">
                {c.noPost}
              </button>
            </div>
          </div>
        )}

        {step === 'check' && (
          <form onSubmit={onSubmit} noValidate className="flex max-w-[600px] flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h1 ref={headingRef} tabIndex={-1} className={H1}>{c.checkTitle}</h1>
              <p className="m-0 text-lg">{manual ? c.checkLeadManual : c.checkLead(missingCount)}</p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-5">
              <Field label={c.freeFrom} type={form.from ? 'date' : 'text'} placeholder={c.flexible} value={form.from}
                onFocus={e => { e.currentTarget.type = 'date'; }} onBlur={e => { if (!e.currentTarget.value) e.currentTarget.type = 'text'; }}
                onChange={e => set('from', e.target.value)} missing={missing.from ? c.missingDate : undefined} className="min-w-0 flex-[1_1_200px]" />
              <Field label={c.until} type={form.to ? 'date' : 'text'} placeholder={c.flexible} value={form.to} min={form.from || undefined}
                onFocus={e => { e.currentTarget.type = 'date'; }} onBlur={e => { if (!e.currentTarget.value) e.currentTarget.type = 'text'; }}
                onChange={e => set('to', e.target.value)} missing={missing.to ? c.missingDate : undefined} error={errors.to} className="min-w-0 flex-[1_1_200px]" />
            </div>
            <div role="group" aria-labelledby="post-kind" aria-describedby={errors.kind || missing.kind ? 'post-kind-help' : undefined}
              data-invalid={errors.kind ? 'true' : undefined}
              className={`flex flex-col gap-2.5 ${missing.kind && !errors.kind ? 'rounded-control bg-warm p-3' : ''}`}>
              <p id="post-kind" className="m-0 text-base font-semibold">{c.kind}</p>
              <div className="flex flex-wrap gap-2.5">
                {KINDS.map(k => <Chip key={k} pressed={form.kind === k} onClick={() => set('kind', k)}>{kindLabel(k)}</Chip>)}
              </div>
              {(errors.kind || missing.kind) && (
                <p id="post-kind-help" className={`m-0 text-[15px] ${errors.kind ? 'font-medium text-[#9A3B2E]' : 'text-mute'}`}>{errors.kind ?? c.missingKind}</p>
              )}
            </div>
            <div className="flex flex-wrap items-start gap-x-5 gap-y-5">
              <div className="flex min-w-0 flex-[1_1_200px] gap-2.5">
                <Field label={c.price} inputMode="numeric" value={form.price} onChange={e => set('price', e.target.value.replace(/[^\d]/g, ''))}
                  missing={missing.price ? c.missingPrice : undefined} error={errors.price} className="min-w-0 flex-1" />
                <div className="flex w-[92px] shrink-0 flex-col gap-2">
                  <label htmlFor="post-currency" className="text-base font-semibold">{c.currency}</label>
                  <select id="post-currency" value={form.currency} onChange={e => set('currency', e.target.value as Form['currency'])}
                    className="h-[52px] cursor-pointer rounded-control border border-field bg-white px-3 text-[17px] text-ink hover:border-ink">
                    <option value="ILS">ILS</option><option value="USD">USD</option><option value="EUR">EUR</option>
                  </select>
                </div>
              </div>
              <Field label={c.area} placeholder={c.areaPlaceholder} value={form.area} onChange={e => set('area', e.target.value)}
                help={c.areaHelp} missing={missing.area ? c.missingArea : undefined} error={errors.area} className="min-w-0 flex-[1_1_200px]" />
            </div>
            <Field label={c.contact} type="url" inputMode="url" dir="ltr" placeholder="facebook.com/groups/…" value={form.contact}
              onChange={e => set('contact', e.target.value)} help={c.contactHelp} />
            <div className="flex flex-col gap-2.5">
              <p className="m-0 text-base font-semibold" id="post-photos">{c.photos}</p>
              <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0" aria-labelledby="post-photos">
                {form.photos.map((src, i) => (
                  <li key={i} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="h-[72px] w-[84px] rounded-control object-cover" />
                    <button type="button" onClick={() => set('photos', form.photos.filter((_, j) => j !== i))} aria-label={c.removePhoto(i + 1)}
                      className="absolute -end-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-ink shadow-pin hover:bg-soft">
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true"><path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" /></svg>
                    </button>
                  </li>
                ))}
                {form.photos.length < MAX_PHOTOS && (
                  <li>
                    <button type="button" onClick={() => fileRef.current?.click()}
                      className="flex h-[72px] min-w-[96px] items-center justify-center rounded-control border border-ink px-3 text-base font-semibold text-ink hover:bg-soft">
                      {c.addPhotos}
                    </button>
                  </li>
                )}
              </ul>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" tabIndex={-1} aria-hidden="true"
                onChange={e => { void addPhotos(e.target.files); e.target.value = ''; }} />
              <p className={`m-0 text-[15px] ${photoError ? 'font-medium text-[#9A3B2E]' : 'text-mute'}`} role={photoError ? 'alert' : undefined}>{photoError ?? c.photosHelp}</p>
            </div>
            <div role="group" aria-labelledby="post-amenities" className="flex flex-col gap-2.5">
              <p id="post-amenities" className="m-0 text-base font-semibold">{c.inTheHome}</p>
              <div className="flex flex-wrap gap-2.5">
                {AMENITY_KEYS.map(k => (
                  <Chip key={k} pressed={form.amenities.includes(k)}
                    onClick={() => set('amenities', form.amenities.includes(k) ? form.amenities.filter(a => a !== k) : [...form.amenities, k])}>
                    {c.amenity[k]}
                  </Chip>
                ))}
              </div>
            </div>
            <TextArea label={c.about} help={c.aboutHelp} value={form.about} onChange={e => set('about', e.target.value)} rows={5} maxLength={6000} />
            {saveError && <p role="alert" className="m-0 rounded-control bg-warm px-4 py-3 text-base">{c.saveFailed}</p>}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" loading={saving}>{saving ? c.putting : c.putItUp}</Button>
              <Button variant="outlined" size="lg" onClick={() => setStep('paste')} disabled={saving}>{c.back}</Button>
            </div>
            {!user && <p className="m-0 text-[15px] leading-[1.45] text-mute">{c.signInNext}</p>}
          </form>
        )}

        {step === 'done' && newId && (
          <div className="flex max-w-[600px] flex-col gap-6">
            <h1 ref={headingRef} tabIndex={-1} className={H1}>{c.doneTitlePost}</h1>
            <p className="m-0 text-lg">{c.doneBodyPost}</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={`/listing/${newId}`}>{c.seeYourPlace}</ButtonLink>
              <Button variant="outlined" size="lg" onClick={copy}>{c.copyLink}</Button>
              {!markedTaken && <Button variant="outlined" size="lg" onClick={() => setConfirmTaken(true)}>{c.markTaken}</Button>}
            </div>
            <p className="m-0 min-h-6 text-[17px]" role="status">{status}</p>
          </div>
        )}

        {side}
      </main>
      <SiteFooter />

      {auth && (
        <AuthModal reason={auth} onSuccess={() => setPending(auth)} onClose={() => setAuth(null)} />
      )}
      {confirmTaken && (
        <ConfirmModal
          title={c.confirmTakenTitle}
          body={c.confirmTakenBody}
          confirmLabel={c.markTaken}
          cancelLabel={c.cancel}
          onConfirm={markTaken}
          onCancel={() => setConfirmTaken(false)}
          isLoading={marking}
        />
      )}
    </div>
  );
}
