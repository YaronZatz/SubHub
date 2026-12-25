'use client';

import React, { useId, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { Sublet } from '@/types';
import { homeCopy } from '@/lib/homeCopy';
import { postTime } from '@/lib/freshness';
import { inLanguage } from '@/lib/placeNames';
import { track } from '@/lib/analytics';
import { intlLocale } from '@/lib/languages';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function locale(lang: string) {
  return intlLocale(lang);
}

function dateTime(ts: number, lang: string) {
  return new Intl.DateTimeFormat(locale(lang), {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(ts));
}

function shortDate(ts: number, lang: string) {
  return new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'short' }).format(new Date(ts));
}

/**
 * "Where this came from": the Facebook group, when it was posted, how soon
 * SubHub picked it up, and a visible way back to the original post.
 * `now` is null until mount: dates depend on the browser's time zone, so they
 * are not rendered on the server.
 */
export default function SourceBox({ sublet: s, language, now }: { sublet: Sublet; language: string; now: number | null }) {
  const copy = homeCopy(language);
  const headingId = useId();
  const [reported, setReported] = useState(false);
  if (!s.sourceUrl) return null;

  const pt = postTime(s, now ?? Date.now());
  const group = s.sourceGroupName && inLanguage(s.sourceGroupName, language) ? s.sourceGroupName : null;

  let onSubHub: string | null = null;
  if (now !== null) {
    if (pt.source === 'posted' && s.createdAt >= pt.ts) {
      const lag = s.createdAt - pt.ts;
      onSubHub = lag < HOUR ? copy.foundAfter(Math.max(1, Math.round(lag / MINUTE)), 'minute')
        : lag < DAY ? copy.foundAfter(Math.round(lag / HOUR), 'hour')
        : copy.foundAfter(Math.round(lag / DAY), 'day');
    } else {
      onSubHub = copy.foundOnDate(shortDate(s.createdAt, language));
    }
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-[14px] border border-line p-4">
      <h2 id={headingId} className="text-base font-semibold text-ink">{copy.sourceHeading}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-ink-soft">{copy.sourceLabel}</dt>
        <dd className="text-ink">{copy.sourceFacebookGroup}{group ? `, ${group}` : ''}</dd>
        <dt className="text-ink-soft">{copy.postedLabel}</dt>
        <dd className="tabular-nums text-ink">
          {now === null ? '\u00a0' : pt.source === 'posted' ? dateTime(pt.ts, language) : copy.postDateMissing}
        </dd>
        <dt className="text-ink-soft">{copy.onSubHubLabel}</dt>
        <dd className="tabular-nums text-ink">{onSubHub ?? '\u00a0'}</dd>
      </dl>
      <a
        href={s.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track('source_post_click', { surface: 'detail_source_box' })}
        className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line-strong px-4 text-[15px] font-semibold text-ink transition-colors hover:border-brand-600"
      >
        {copy.openOriginalPost}
        <ExternalLink className="h-4 w-4 rtl:-scale-x-100" strokeWidth={2} aria-hidden="true" />
      </a>
      <p aria-live="polite" className="text-center text-sm">
        {reported ? (
          <span className="inline-flex min-h-11 items-center text-ink-soft">{copy.reportTakenThanks}</span>
        ) : (
          <button
            type="button"
            onClick={() => { track('report_taken', { surface: 'detail_source_box' }); setReported(true); }}
            className="min-h-11 px-2 font-semibold text-brand-700 underline underline-offset-2"
          >
            {copy.reportTaken}
          </button>
        )}
      </p>
    </section>
  );
}
