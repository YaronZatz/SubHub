'use client';

import React from 'react';
import { CloudOff } from 'lucide-react';
import { homeCopy } from '@/lib/homeCopy';

/** Shown when the listings could not be loaded. Never the empty state: nothing was checked. */
export default function FeedError({ language, onRetry, className = 'py-12' }: {
  language: string;
  onRetry: () => void;
  className?: string;
}) {
  const copy = homeCopy(language);
  return (
    <div role="alert" className={`flex flex-col items-center px-4 text-center ${className}`}>
      <CloudOff className="h-8 w-8 text-muted" strokeWidth={1.8} aria-hidden="true" />
      <p className="mt-3 font-display text-lg font-bold text-ink">{copy.loadErrorTitle}</p>
      <p className="mt-1 text-sm text-ink-soft">{copy.loadErrorBody}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 h-11 rounded-xl bg-brand-900 px-5 text-sm font-semibold text-white hover:bg-brand-800"
      >
        {copy.loadErrorRetry}
      </button>
    </div>
  );
}
