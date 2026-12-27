'use client';

import React from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { homeCopy } from '@/lib/homeCopy';
import { seaCopy } from '@/lib/seaCopy';
import { openConsentSettings } from '@/lib/consent';
import { VISIBLE_LANGUAGES } from '@/lib/languages';
import { CurrencyCode, Language } from '@/types';

// Footer (design/DESIGN.md): what the site has today, as one quiet line of
// links on bg. Language and currency live here now, out of the header.

/** Picking a language also picks its usual currency, as the old header did. */
const LANG_CURRENCY: Record<string, CurrencyCode> = {
  he: CurrencyCode.ILS, en: CurrencyCode.USD, fr: CurrencyCode.EUR, ru: CurrencyCode.USD,
};

const CURRENCIES: CurrencyCode[] = [CurrencyCode.ILS, CurrencyCode.USD, CurrencyCode.EUR, CurrencyCode.GBP];

const link = 'inline-flex min-h-11 items-center text-ink underline decoration-line underline-offset-4 transition-colors duration-150 hover:decoration-ink motion-reduce:transition-none';
const select = 'min-h-11 cursor-pointer rounded-control border border-field bg-bg px-3 text-[15px] text-ink hover:border-ink';

/** Language and currency pickers. In the footer, and in the header of pages that have no footer yet. */
export function LocaleSelects({ className = '' }: { className?: string }) {
  const { language, setLanguage } = useLanguage();
  const { currency, setCurrency } = useCurrency();
  const c = seaCopy(language);
  const onLanguage = (value: string) => {
    setLanguage(value as Language);
    const matched = LANG_CURRENCY[value];
    if (matched) setCurrency(matched);
  };
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <select aria-label={c.languageLabel} value={language} onChange={e => onLanguage(e.target.value)} className={select}>
        {VISIBLE_LANGUAGES.map(l => (
          <option key={l} value={l}>{l.toUpperCase()}</option>
        ))}
      </select>
      <select aria-label={c.currencyLabel} value={currency} onChange={e => setCurrency(e.target.value as CurrencyCode)} className={select}>
        {CURRENCIES.map(code => <option key={code} value={code}>{code}</option>)}
      </select>
    </div>
  );
}

export default function SiteFooter() {
  const { language } = useLanguage();
  const home = homeCopy(language);
  const c = seaCopy(language);

  return (
    <footer className="bg-bg">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line px-[clamp(20px,4vw,56px)] py-6 text-[15px] text-mute">
        <span lang="en" dir="ltr">© {new Date().getFullYear()} SubHub</span>
        <nav aria-label={c.footerNav} className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link href="/how-it-works" className={link}>{home.howItWorksLink}</Link>
          <Link href="/privacy" className={link}>{home.privacy}</Link>
          <Link href="/data-deletion" className={link}>{home.dataDeletion}</Link>
          <button type="button" onClick={openConsentSettings} aria-haspopup="true" className={link}>{home.cookieSettings}</button>
        </nav>
        <LocaleSelects className="sm:ms-auto" />
      </div>
    </footer>
  );
}
