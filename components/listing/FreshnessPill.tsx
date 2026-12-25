import React from 'react';
import type { Freshness } from '@/lib/freshness';

const TIER_CLASS: Record<Freshness['tier'], string> = {
  new: 'bg-accent-100 text-accent-700',
  week: 'bg-brand-100 text-brand-700',
  older: 'bg-line text-ink-soft',
  stale: 'border border-line-strong bg-white text-ink-soft',
};

/** The signature freshness pill: same four states on cards, the map popup and the detail page. */
export default function FreshnessPill({ freshness, className = '' }: { freshness: Freshness; className?: string }) {
  const { tier, label, ts } = freshness;
  return (
    <span
      className={`inline-flex min-h-6 max-w-full items-center gap-1.5 self-start rounded-[12px] px-2.5 py-0.5 text-xs font-semibold leading-snug ${TIER_CLASS[tier]} ${className}`}
    >
      {tier === 'new' && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-500" aria-hidden="true" />}
      {tier === 'stale' && (
        <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      )}
      <time dateTime={new Date(ts).toISOString()}>{label}</time>
    </span>
  );
}
