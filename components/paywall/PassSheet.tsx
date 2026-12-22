'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { CircleCheck } from 'lucide-react';
import { homeCopy } from '@/lib/homeCopy';
import { convertAmount } from '@/lib/currencyService';
import { track } from '@/lib/analytics';
import { intlLocale } from '@/lib/languages';

// Alerts passes: time-limited access to listing alerts. Only shown when
// FLAGS.passes is on (lib/flags.ts). Nothing here is gated and nothing is
// charged: "Continue to payment" ends on a stub until payments are connected.
// Passes never auto-renew: a pass simply ends, with no further charge.

/** True while the prices below are placeholders. Set real prices and flip this before turning the flag on. */
export const PASS_PRICES_ARE_PLACEHOLDERS = true;

export const PASSES = [
  { id: 'week', days: 7, priceIls: 29 /* PLACEHOLDER price */ },
  { id: 'month', days: 30, priceIls: 79 /* PLACEHOLDER price */ },
] as const;

type PassId = (typeof PASSES)[number]['id'];

interface PassSheetProps {
  language: string;
  currency: string;
  surface: string;
  onBack: () => void;
}

/** The pass step inside the alerts sheet: pick a pass, then a checkout stub. */
export default function PassSheet({ language, currency, surface, onBack }: PassSheetProps) {
  const copy = homeCopy(language);
  const groupId = useId();
  const [selected, setSelected] = useState<PassId>('month');
  const [stubbed, setStubbed] = useState(false);
  const openTracked = useRef(false);
  useEffect(() => {
    if (openTracked.current) return;
    openTracked.current = true;
    track('pass_sheet_open', { surface });
  }, [surface]);

  const fmt = (ils: number, digits = 0) => new Intl.NumberFormat(intlLocale(language), {
    style: 'currency', currency, maximumFractionDigits: digits, minimumFractionDigits: digits,
  }).format(convertAmount(ils, 'ILS', currency));

  if (stubbed) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center md:px-6" role="status">
        <CircleCheck className="h-10 w-10 text-brand-600" strokeWidth={1.8} aria-hidden="true" />
        <p className="font-display text-lg font-bold text-ink">{copy.passStubTitle}</p>
        <p className="max-w-[32ch] text-[15px] text-ink-soft">{copy.passStubBody}</p>
        <button type="button" onClick={() => setStubbed(false)} className="mt-2 min-h-11 px-3 text-sm font-semibold text-brand-700 underline underline-offset-2">
          {copy.passBack}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 px-5 py-5 md:px-6">
      <p className="text-[15px] text-ink-soft">{copy.passLead}</p>
      <fieldset className="flex flex-col gap-3">
        <legend id={groupId} className="sr-only">{copy.passOptionsLabel}</legend>
        {PASSES.map(p => {
          const active = selected === p.id;
          return (
            <label
              key={p.id}
              className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-[14px] border p-4 transition-colors ${
                active ? 'border-brand-700 bg-brand-50 ring-1 ring-brand-700' : 'border-line-strong bg-white hover:border-brand-600'
              }`}
            >
              <input
                type="radio"
                name={groupId}
                value={p.id}
                checked={active}
                onChange={() => { setSelected(p.id); track('pass_select', { pass: p.id, surface }); }}
                className="h-5 w-5 shrink-0 accent-brand-700"
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] font-semibold text-ink">{p.id === 'week' ? copy.passWeek : copy.passMonth}</span>
                <span className="text-sm text-ink-soft">{copy.passDays(p.days)}</span>
              </span>
              <span className="flex flex-col items-end text-end">
                <span className="font-display text-lg font-bold tabular-nums text-ink">{fmt(p.priceIls)}</span>
                <span className="text-xs tabular-nums text-muted">{copy.passPerDay(fmt(p.priceIls / p.days, 2))}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <ul className="flex flex-col gap-1.5 text-sm text-ink-soft">
        <li>{copy.passEndsNote}</li>
        <li>{copy.alertsFreeNote}</li>
      </ul>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="-ms-2 min-h-11 px-2 text-sm font-semibold text-ink underline underline-offset-2">
          {copy.passBack}
        </button>
        <button
          type="button"
          onClick={() => { track('pass_checkout_stub', { pass: selected, surface }); setStubbed(true); }}
          className="flex min-h-12 items-center rounded-xl bg-brand-900 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-800"
        >
          {copy.passContinue}
        </button>
      </div>
    </div>
  );
}
