'use client';

import React from 'react';
import { Roboto } from 'next/font/google';

// Google's own sign-in button, drawn to Google's branding guidelines
// (developers.google.com/identity/branding-guidelines): light theme, white
// fill, #747775 outline, #1F1F1F text in Roboto Medium, the standard "G" mark,
// "Continue with Google". It keeps the site's Firebase sign-in behind it.
// Google's rendered button (Google Identity Services) would need an OAuth client
// ID set up for this site; this follows the same specification without it.

const roboto = Roboto({ weight: '500', subsets: ['latin', 'cyrillic'], display: 'swap' });

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function GoogleButton({ label, onClick, busy = false }: { label: string; onClick: () => void; busy?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-busy={busy || undefined}
      style={{ fontFamily: `${roboto.style.fontFamily}, var(--font-sans), sans-serif` }}
      className="relative flex h-11 w-full items-center justify-center gap-2.5 overflow-hidden rounded-[4px] border border-[#747775] bg-white px-3 text-[15px] font-medium leading-5 text-[#1F1F1F] transition-colors duration-150 before:absolute before:inset-0 before:bg-[#303030] before:opacity-0 before:transition-opacity hover:before:opacity-[.08] active:before:opacity-[.12] disabled:cursor-wait disabled:border-[#1F1F1F1F] disabled:text-[#1F1F1F61] motion-reduce:transition-none"
    >
      <GoogleMark />
      <span className="relative">{label}</span>
    </button>
  );
}
