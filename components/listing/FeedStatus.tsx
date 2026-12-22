import React from 'react';
import type { Sublet } from '@/types';
import { homeCopy } from '@/lib/homeCopy';
import { feedStatus, relativeAge } from '@/lib/freshness';

/**
 * "Updated daily · 12 new today · last new post 8 min ago". Built only from the post
 * times we actually have, so it never claims more freshness than the data shows.
 */
export default function FeedStatus({ sublets, language, now, className = '' }: {
  sublets: Sublet[]; language: string; now: number; className?: string;
}) {
  const copy = homeCopy(language);
  const { newest, newToday, isLive } = feedStatus(sublets, now);
  if (!newest) return null;
  return (
    <p className={`flex min-w-0 items-center gap-2 text-[13px] text-ink-soft ${className}`} aria-live="polite">
      <span className={`h-2 w-2 shrink-0 rounded-full ${isLive ? 'bg-brand-600' : 'bg-line-strong'}`} aria-hidden="true" />
      <span className="truncate">
        {isLive && <b className="font-semibold text-ink">{copy.updatedDaily} · </b>}
        {copy.feedNewToday(newToday)} · {copy.feedLastPost(relativeAge(newest, language, now))}
      </span>
    </p>
  );
}
