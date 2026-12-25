'use client';

import React from 'react';
import { Bell } from 'lucide-react';
import { homeCopy } from '@/lib/homeCopy';

/**
 * Quiet inline offer in the feed, after the first time group. Full width and
 * tinted, so it never reads as a listing. Hidden once this browser joined.
 */
export default function AlertsOffer({ language, onOpen, className = '' }: {
  language: string;
  onOpen: () => void;
  className?: string;
}) {
  const copy = homeCopy(language);
  return (
    <aside className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[14px] border border-brand-100 bg-brand-50 p-4 ${className}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-accent-700" aria-hidden="true">
        <Bell className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-[15px] font-semibold text-ink">{copy.alertsBannerTitle}</p>
        <p className="text-sm text-ink-soft">{copy.alertsBannerBody}</p>
      </div>
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        className="flex min-h-11 shrink-0 items-center rounded-xl border border-brand-900 bg-white px-4 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-900 hover:text-white"
      >
        {copy.alertsBannerCta}
      </button>
    </aside>
  );
}
