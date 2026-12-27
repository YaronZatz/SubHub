'use client';

import React from 'react';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import ProblemView, { lifeguardPhoto } from '@/components/shared/ProblemView';
import { Button, ButtonLink } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';
import { seaCopy } from '@/lib/seaCopy';
import { seaPagesCopy } from '@/lib/seaPagesCopy';

// "That didn't load." (design/pictures 15, right): any page that fails while it renders.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { language } = useLanguage();
  const c = seaCopy(language);
  const p = seaPagesCopy(language);
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <WebNavbar showLocale={false} showMobileTabBar={false} />
      <main className="flex-1">
        <ProblemView title={c.loadErrorTitle} body={<p className="m-0">{c.loadErrorBody}</p>} photo={lifeguardPhoto(p.photoLifeguard, p.photoBy('Guy Tsror'))}>
          <Button onClick={reset}>{c.tryAgain}</Button>
          <ButtonLink href="/" variant="outlined" size="lg">{c.goHome}</ButtonLink>
        </ProblemView>
      </main>
      <SiteFooter />
    </div>
  );
}
