import React from 'react';
import { homeCopy } from '@/lib/homeCopy';
import { partnerFor } from '@/lib/partners';

/** Reserved space for one clearly labelled affiliate. Renders nothing until lib/partners.ts has a partner. */
export default function PartnerSlot({ city, language }: { city?: string; language: string }) {
  const partner = partnerFor(city, language);
  const text = partner?.copy[language];
  if (!partner || !text) return null;
  const copy = homeCopy(language);
  return (
    <aside className="flex flex-col gap-1.5 rounded-[14px] border border-line p-4" aria-label={copy.partnerLabel}>
      <span className="self-start rounded-md border border-line-strong px-2 text-xs font-semibold text-ink-soft">{copy.partnerLabel}</span>
      <p className="text-[15px] font-semibold text-ink">{text.title}</p>
      <p className="text-sm leading-relaxed text-ink-soft">{text.body}</p>
      <a href={partner.href} target="_blank" rel="sponsored noopener noreferrer" className="flex min-h-11 items-center self-start text-sm font-semibold text-brand-700 underline underline-offset-2">
        {text.cta}
      </a>
    </aside>
  );
}
