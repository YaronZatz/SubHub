'use client';

import React from 'react';
import WebNavbar from '@/components/web/WebNavbar';
import HowItWorksPage from '@/components/web/HowItWorksPage';

export default function HowItWorksRoute() {
  return (
    <>
      <WebNavbar showLocale={false} />
      <HowItWorksPage />
    </>
  );
}
