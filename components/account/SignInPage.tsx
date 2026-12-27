'use client';

import React from 'react';
import Link from 'next/link';
import Logo from '@/components/shared/Logo';
import { useLanguage } from '@/contexts/LanguageContext';
import { seaPagesCopy } from '@/lib/seaPagesCopy';
import type { SignInReason } from '@/lib/stage5Copy';
import SignInPanel from './SignInPanel';

// Sign in as a page (design/pictures 11 and 12): the form on one side, the city
// photo on the other; on a phone the photo comes first. The marina photo in the
// mockup is not cleared for use, so this is the sunset beach (with its credit).

export default function SignInPage({ reason = 'general', onSuccess }: { reason?: SignInReason; onSuccess?: () => void }) {
  const { language } = useLanguage();
  const p = seaPagesCopy(language);
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink lg:flex-row-reverse">
      <figure className="relative m-0 h-[260px] shrink-0 bg-soft lg:sticky lg:top-0 lg:h-screen lg:w-[53%]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/home/marina.jpg"
          srcSet="/home/marina-1100.jpg 1100w, /home/marina.jpg 2200w"
          sizes="(min-width: 1024px) 53vw, 100vw"
          alt={p.photoMarina}
          className="h-full w-full object-cover"
          style={{ objectPosition: '68% 45%', filter: 'saturate(.84) contrast(.97)' }}
        />
      </figure>
      <div className="flex min-w-0 flex-1 justify-center px-[clamp(20px,4vw,56px)] pb-12 pt-6 lg:justify-start lg:pt-8">
        <div className="flex w-full max-w-[460px] flex-col gap-8 lg:ms-[max(0px,calc((100vw-1280px)/2))]">
          <Link href="/" className="inline-flex min-h-11 items-center self-start no-underline" aria-label="SubHub"><Logo /></Link>
          <main>
            <SignInPanel reason={reason} onSuccess={onSuccess} />
          </main>
        </div>
      </div>
    </div>
  );
}
