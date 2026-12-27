'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeCopy } from '@/lib/homeCopy';
import { closeConsentSettings, setConsent, useConsent } from '@/lib/consent';
import { watchConsentForAnalytics } from '@/lib/analytics';

/**
 * Small, non-blocking analytics consent message. Accept and Decline carry equal
 * weight. Shown until the visitor chooses; "Cookie settings" reopens it.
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
  useEffect(() => {
    if (!reopened) return;
    firstButton.current?.scrollIntoView({ block: 'nearest' });
    firstButton.current?.focus();
  }, [reopened]);

  if (!showBanner) return null;

  const button = 'min-h-11 rounded-control border border-ink bg-transparent px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-white';

  // A quiet strip at the top of the page, in the normal flow: it pushes the page
  // down instead of covering it, so the title, the price and the main button
  // always stay visible. Accept and Decline look the same and sit side by side.
  return (
    <section role="region" aria-label={copy.consentLabel} className="bg-soft text-ink">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-5 gap-y-1.5 px-[clamp(20px,4vw,56px)] py-2">
        <p className="min-w-0 flex-[1_1_320px] text-sm leading-snug">
          {copy.consentText}{' '}
          <Link href="/privacy" className="font-semibold text-ink underline underline-offset-2">{copy.consentPrivacyLink}</Link>
          {reopened && <span className="text-mute"> {copy.consentCurrent(choice === 'granted')}</span>}
        </p>
        <div className="flex items-center gap-2">
          <button ref={firstButton} type="button" onClick={() => setConsent('granted')} className={button}>
            {copy.consentAccept}
          </button>
          <button type="button" onClick={() => setConsent('denied')} className={button}>
            {copy.consentDecline}
          </button>
          {reopened && (
            <button
              type="button"
              onClick={closeConsentSettings}
              aria-label={copy.close}
              className="flex h-11 w-11 items-center justify-center rounded-full text-mute hover:bg-white hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
