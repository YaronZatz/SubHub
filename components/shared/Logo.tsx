import React from 'react';

/** SubHub wordmark in Gilda Display. The brand stays in English in every language. */
export default function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span
      className={`font-display leading-none text-ink ${size === 'sm' ? 'text-[22px]' : 'text-[28px]'}`}
      dir="ltr"
      lang="en"
    >
      SubHub
    </span>
  );
}
