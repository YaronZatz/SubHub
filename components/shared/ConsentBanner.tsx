'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeCopy } from '@/lib/homeCopy';
import { closeConsentSettings, setConsent, useConsent } from '@/lib/consent';
import { watchConsentForAnalytics } from '@/lib/analytics';

/**
 * Small, non-blocking analytics consent banner. Accept and Decline carry equal
 * weight. Shown until the visitor chooses; "Cookie settings" reopens it.
 * On phones it sits above the tab bar and the listing contact bar.
 */
export default function ConsentBanner() {
  const { language } = useLanguage();
  const copy = homeCopy(language);
  const { choice, showBanner } = useConsent();
  const firstButton = useRef<HTMLButtonElement>(null);
  const reopened = showBanner && choice !== null;

  // Keep analytics cleanup (cookies, last-visit time) in step with the choice on every page.
  useEffect(() => { watchConsentForAnalytics(); }, []);

  // When reopened from a settings link, move focus here so keyboard users land on the choice.
  useEffect(() => { if (reopened) firstButton.current?.focus(); }, [reopened]);

  if (!showBanner) return null;

  const button = 'flex min-h-11 flex-1 items-center justify-center rounded-xl border border-brand-900 bg-white px-4 text-[15px] font-semibold text-brand-900 transition-colors hover:bg-brand-900 hover:text-white';

  return (
    <section
      role="region"
      aria-label={copy.consentLabel}
      className="fixed inset-x-3 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[55] rounded-2xl border border-line bg-white p-4 shadow-[0_8px_30px_rgba(17,26,36,0.18)] md:inset-x-auto md:bottom-4 md:start-4 md:w-[400px]"
    >
      {reopened && (
        <button
          type="button"
          onClick={closeConsentSettings}
          aria-label={copy.close}
          className="absolute end-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-ink-soft hover:bg-brand-50"
        >
          <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
      <p className={`text-sm leading-relaxed text-ink ${reopened ? 'pe-9' : ''}`}>
        {copy.consentText}{' '}
        <Link href="/privacy" className="font-semibold text-brand-700 underline underline-offset-2">{copy.consentPrivacyLink}</Link>
      </p>
      {reopened && <p className="mt-1 text-sm text-ink-soft">{copy.consentCurrent(choice === 'granted')}</p>}
      <div className="mt-3 flex gap-2">
        <button ref={firstButton} type="button" onClick={() => setConsent('granted')} className={button}>
          {copy.consentAccept}
        </button>
        <button type="button" onClick={() => setConsent('denied')} className={button}>
          {copy.consentDecline}
        </button>
      </div>
    </section>
  );
}
