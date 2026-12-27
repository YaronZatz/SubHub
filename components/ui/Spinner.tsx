import React from 'react';

/** Small loading circle in the current text colour. Still under reduced motion (a pulse instead). */
export default function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      className={`${className} shrink-0 animate-spin motion-reduce:animate-pulse`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** A quiet block that stands in for content while it loads. */
export function LoadingBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-photo bg-soft motion-reduce:animate-none ${className}`} aria-hidden="true" />;
}
