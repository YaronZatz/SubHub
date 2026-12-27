import React from 'react';

type ChipProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> & {
  pressed: boolean;
};

/** Toggle chip: outlined when off, filled action when on, with aria-pressed. */
export default function Chip({ pressed, className = '', children, type = 'button', ...rest }: ChipProps) {
  const state = pressed
    ? 'border-action bg-action text-white hover:bg-action-hover active:bg-action-press'
    : 'border-ink bg-transparent text-ink hover:bg-soft active:bg-line';
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={`inline-flex min-h-11 items-center justify-center rounded-control border px-4 text-base font-medium transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-mute ${state} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
