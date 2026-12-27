'use client';

import React from 'react';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import ProblemView, { lifeguardPhoto } from '@/components/shared/ProblemView';
import { ButtonLink } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';
import { seaCopy } from '@/lib/seaCopy';
import { seaPagesCopy } from '@/lib/seaPagesCopy';
import { stage5Copy } from '@/lib/stage5Copy';

export default function NotFound() {
  const { language } = useLanguage();
  const s = stage5Copy(language);
  const p = seaPagesCopy(language);
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <WebNavbar showLocale={false} showMobileTabBar={false} />
      <main className="flex-1">
        <ProblemView title={s.notFoundTitle} body={<p className="m-0">{s.notFoundBody}</p>} photo={lifeguardPhoto(p.photoLifeguard, p.photoBy('Guy Tsror'))}>
          <ButtonLink href="/map">{s.seeTheMap}</ButtonLink>
          <ButtonLink href="/" variant="outlined" size="lg">{seaCopy(language).goHome}</ButtonLink>
        </ProblemView>
      </main>
      <SiteFooter />
    </div>
  );
}
