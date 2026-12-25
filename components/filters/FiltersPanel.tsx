'use client';

import React, { useId, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { DateMode, RentTerm, SubletType, type Filters } from '@/types';
import { translations } from '@/translations';
import { homeCopy } from '@/lib/homeCopy';
import { useModalDialog } from '@/hooks/useModalDialog';
import {
  AMENITY_FILTER_KEYS, PRICE_MAX_ILS, isPriceRangeActive, priceFromDisplay, priceScale, priceToDisplay,
  type AmenityKey,
} from '@/lib/listingFilters';
import { intlLocale } from '@/lib/languages';

interface FiltersPanelProps {
  filters: Filters;
  onChange: (f: Filters) => void;
  onClear: () => void;
  onClose: () => void;
  /** Live count with the current filters, shown on the close button. */
  resultCount: number;
  language: string;
  currency: string;
}

const AMENITY_LABEL: Record<AmenityKey, string> = {
  furnished: 'amenityFurnished', wifi: 'amenityWifi', ac: 'amenityAC', washer: 'amenityWasher',
  petFriendly: 'amenityPetFriendly', parking: 'amenityParking', kitchen: 'amenityKitchen', balcony: 'amenityBalcony',
} as Record<AmenityKey, string>;

const chip = (active: boolean) =>
  `min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
    active ? 'border-brand-900 bg-brand-900 text-white' : 'border-line-strong bg-white text-ink hover:border-brand-600'
  }`;

function ChipGroup<T>({ label, options, value, onSelect }: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onSelect: (v: T) => void;
}) {
  const id = useId();
  return (
    <section className="flex flex-col gap-3">
      <h3 id={id} className="text-[15px] font-semibold text-ink">{label}</h3>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {options.map(o => (
          <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onSelect(o.value)} className={chip(value === o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </section>
  );
}

function PriceRange({ filters, onChange, language, currency }: Pick<FiltersPanelProps, 'filters' | 'onChange' | 'language' | 'currency'>) {
  const copy = homeCopy(language);
  const id = useId();
  const { max, step } = priceScale(currency);
  const lo = priceToDisplay(filters.minPrice, currency);
  const hi = priceToDisplay(filters.maxPrice, currency);
  const fmt = (v: number) => new Intl.NumberFormat(intlLocale(language), {
    style: 'currency', currency, maximumFractionDigits: 0,
  }).format(v);

  const summary = !isPriceRangeActive(filters) ? copy.priceAny
    : filters.maxPrice >= PRICE_MAX_ILS ? copy.priceAndUp(fmt(lo))
    : lo === 0 ? copy.priceUpTo(fmt(hi))
    : copy.priceBetween(fmt(lo), fmt(hi));

  const thumb = [
    'pointer-events-none absolute inset-0 h-11 w-full appearance-none bg-transparent',
    '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none',
    '[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-brand-700 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow',
    '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:cursor-grab',
    '[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-brand-700 [&::-moz-range-thumb]:bg-white',
    '[&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:bg-transparent',
  ].join(' ');

  return (
    <section className="flex flex-col gap-1" aria-labelledby={id}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={id} className="text-[15px] font-semibold text-ink">{copy.filterPrice}</h3>
        <output className="text-sm font-semibold tabular-nums text-brand-700" aria-live="polite">{summary}</output>
      </div>
      <div className="relative h-11">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-brand-100">
          <div
            className="absolute inset-y-0 rounded-full bg-brand-600"
            style={{ insetInlineStart: `${(lo / max) * 100}%`, insetInlineEnd: `${100 - (hi / max) * 100}%` }}
          />
        </div>
        <input
          type="range" min={0} max={max} step={step} value={lo}
          aria-label={copy.priceMinLabel} aria-valuetext={fmt(lo)}
          onChange={e => {
            const v = Math.min(+e.target.value, hi - step);
            onChange({ ...filters, minPrice: v <= 0 ? 0 : priceFromDisplay(v, currency) });
          }}
          className={thumb}
        />
        <input
          type="range" min={0} max={max} step={step} value={hi}
          aria-label={copy.priceMaxLabel} aria-valuetext={hi >= max ? copy.priceAndUp(fmt(max)) : fmt(hi)}
          onChange={e => {
            const v = Math.max(+e.target.value, lo + step);
            onChange({ ...filters, maxPrice: priceFromDisplay(v, currency) });
          }}
          className={thumb}
        />
      </div>
    </section>
  );
}

/** The one filter panel: a bottom sheet on phones, a side drawer from 768px. Filters apply live. */
export default function FiltersPanel({ filters, onChange, onClear, onClose, resultCount, language, currency }: FiltersPanelProps) {
  const t = translations[language as keyof typeof translations] ?? translations.en;
  const copy = homeCopy(language);
  const titleId = useId();
  const dateHintId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalDialog(dialogRef, onClose, closeRef);

  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const moreActive = (filters.rentTerm ?? RentTerm.ALL) !== RentTerm.ALL
    || (filters.postedWithin ?? 'all') !== 'all'
    || !filters.onlyWithPrice
    || AMENITY_FILTER_KEYS.some(k => filters.amenities?.[k]);
  const [moreOpen, setMoreOpen] = useState(moreActive);
  const hasDates = !!(filters.startDate || filters.endDate);
  const flexible = filters.dateMode !== DateMode.EXACT;
  const today = new Date().toISOString().slice(0, 10);
  const dateInput = 'h-11 w-full rounded-xl border border-line-strong bg-white px-3 text-base text-ink focus:border-brand-600';
  const sectionTitle = 'text-[15px] font-semibold text-ink';

  return (
    <div className="fixed inset-0 z-[60]">
      <div className="filters-backdrop absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="filters-sheet absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-[20px] bg-white shadow-[0_-8px_40px_rgba(17,26,36,0.18)] md:inset-x-auto md:inset-y-0 md:end-0 md:max-h-none md:w-[440px] md:rounded-none"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-2 md:px-6 md:py-3">
          <h2 id={titleId} className="font-display text-xl font-extrabold tracking-tight text-ink">{copy.filtersTitle}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="-me-2 flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-brand-50"
          >
            <X className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-7 overflow-y-auto overscroll-contain px-5 py-5 md:px-6">
          {/* Dates */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className={sectionTitle}>{copy.filterDates}</h3>
              {hasDates && (
                <button type="button" onClick={() => set({ startDate: '', endDate: '' })} className="-me-2 min-h-11 px-2 text-sm font-semibold text-brand-700 underline underline-offset-2">
                  {copy.clearDates}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
                {copy.moveIn}
                <input
                  type="date"
                  min={today}
                  value={filters.startDate || ''}
                  onChange={e => set({ startDate: e.target.value, ...(filters.endDate && e.target.value > filters.endDate ? { endDate: '' } : {}) })}
                  className={dateInput}
                  aria-describedby={dateHintId}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
                {copy.moveOut}
                <input
                  type="date"
                  min={filters.startDate || today}
                  value={filters.endDate || ''}
                  onChange={e => set({ endDate: e.target.value })}
                  className={dateInput}
                  aria-describedby={dateHintId}
                />
              </label>
            </div>
            <div role="group" aria-label={copy.filterDates} className="grid grid-cols-2 rounded-xl border border-line-strong p-1">
              {[
                { mode: DateMode.FLEXIBLE, label: copy.dateMatchFlexible },
                { mode: DateMode.EXACT, label: copy.dateMatchExact },
              ].map(o => {
                const active = (o.mode === DateMode.FLEXIBLE) === flexible;
                return (
                  <button
                    key={o.mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => set({ dateMode: o.mode })}
                    className={`min-h-11 rounded-lg px-2 text-sm font-semibold transition-colors ${active ? 'bg-brand-900 text-white' : 'text-ink hover:bg-brand-50'}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            <p id={dateHintId} className="text-sm text-ink-soft">{flexible ? copy.dateMatchFlexibleHint : copy.dateMatchExactHint}</p>
          </section>

          <PriceRange filters={filters} onChange={onChange} language={language} currency={currency} />

          <ChipGroup
            label={copy.filterType}
            value={filters.type}
            onSelect={v => set({ type: v })}
            options={[
              { value: undefined, label: copy.anyOption },
              { value: SubletType.ENTIRE, label: t.subletTypes[SubletType.ENTIRE] },
              { value: SubletType.ROOMMATE, label: t.subletTypes[SubletType.ROOMMATE] },
              { value: SubletType.STUDIO, label: t.subletTypes[SubletType.STUDIO] },
            ]}
          />

          <ChipGroup
            label={copy.filterBedrooms}
            value={filters.minRooms}
            onSelect={v => set({ minRooms: v })}
            options={[
              { value: undefined, label: copy.anyOption },
              ...[1, 2, 3, 4].map(n => ({ value: n as number | undefined, label: `\u2066${n}+\u2069` })),
            ]}
          />

          {/* More filters */}
          <div className="flex flex-col gap-7 border-t border-line pt-2">
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(o => !o)}
              className="-mx-2 flex min-h-11 items-center justify-between rounded-lg px-2 text-[15px] font-semibold text-ink hover:bg-brand-50"
            >
              {copy.moreFilters}
              <ChevronDown className={`h-5 w-5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} strokeWidth={2} aria-hidden="true" />
            </button>
            {moreOpen && (
              <>
                <ChipGroup
                  label={copy.filterLength}
                  value={filters.rentTerm ?? RentTerm.ALL}
                  onSelect={v => set({ rentTerm: v })}
                  options={[
                    { value: RentTerm.ALL, label: copy.anyOption },
                    { value: RentTerm.SHORT_TERM, label: copy.lengthShort },
                    { value: RentTerm.LONG_TERM, label: copy.lengthLong },
                  ]}
                />
                <ChipGroup
                  label={copy.filterPosted}
                  value={filters.postedWithin ?? 'all'}
                  onSelect={v => set({ postedWithin: v })}
                  options={[
                    { value: 'all', label: copy.postedAnyTime },
                    { value: '1h', label: copy.postedLastHour },
                    { value: '24h', label: copy.postedLast24h },
                    { value: '7d', label: copy.postedLast7d },
                    { value: '30d', label: copy.postedLast30d },
                  ]}
                />
                <fieldset className="flex flex-col gap-1">
                  <legend className={`${sectionTitle} mb-2`}>{copy.filterAmenities}</legend>
                  <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                    {AMENITY_FILTER_KEYS.map(k => (
                      <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-ink">
                        <input
                          type="checkbox"
                          checked={!!filters.amenities?.[k]}
                          onChange={e => set({ amenities: { ...filters.amenities, [k]: e.target.checked } })}
                          className="h-5 w-5 shrink-0 accent-brand-700"
                        />
                        {(t as unknown as Record<string, string>)[AMENITY_LABEL[k]]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-ink">
                  <input
                    type="checkbox"
                    checked={filters.onlyWithPrice}
                    onChange={e => set({ onlyWithPrice: e.target.checked })}
                    className="h-5 w-5 shrink-0 accent-brand-700"
                  />
                  {copy.hideNoPrice}
                </label>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
          <button type="button" onClick={onClear} className="-ms-2 min-h-11 px-2 text-sm font-semibold text-ink underline underline-offset-2">
            {copy.clearAllFilters}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-12 items-center rounded-xl bg-brand-900 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-800"
          >
            {copy.showResultsN(resultCount)}
          </button>
        </div>
      </div>
    </div>
  );
}
