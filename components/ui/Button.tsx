import React from 'react';
import Link from 'next/link';
import Spinner from './Spinner';

// Buttons (design/DESIGN.md): one filled button per area; everything next to
// it is outlined or a text link. Every state: hover, focus (global ring),
// pressed, disabled, loading.

export type ButtonVariant = 'filled' | 'outlined' | 'text';
export type ButtonSize = 'lg' | 'md';

const BASE =
  'inline-flex items-center justify-center gap-2 text-center transition-colors duration-150 motion-reduce:transition-none ' +
  'disabled:cursor-not-allowed aria-disabled:cursor-not-allowed';

const VARIANTS: Record<ButtonVariant, string> = {
  filled:
    'rounded-control bg-action font-bold text-white hover:bg-action-hover active:bg-action-press ' +
    'disabled:bg-line disabled:text-mute aria-disabled:bg-line aria-disabled:text-mute',
  outlined:
    'rounded-control border border-ink bg-transparent font-semibold text-ink hover:bg-soft active:bg-line ' +
    'disabled:border-line disabled:bg-transparent disabled:text-mute aria-disabled:border-line aria-disabled:text-mute',
  text:
    'min-h-11 font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2 ' +
    'disabled:text-mute disabled:no-underline',
};

const SIZES: Record<Exclude<ButtonVariant, 'text'>, Record<ButtonSize, string>> = {
  filled: { lg: 'min-h-[60px] px-4 text-[19px] sm:px-7', md: 'min-h-14 px-6 text-[17px]' },
  outlined: { lg: 'min-h-[52px] px-5 text-[17px]', md: 'min-h-11 px-4 text-base' },
};

export function buttonClass(variant: ButtonVariant = 'filled', size: ButtonSize = 'md', extra = ''): string {
  const sized = variant === 'text' ? 'text-[17px]' : SIZES[variant][size];
  return `${BASE} ${VARIANTS[variant]} ${sized} ${extra}`.trim();
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, keeps the label for screen readers and blocks clicks. */
  loading?: boolean;
};

export function Button({ variant = 'filled', size = 'md', loading = false, className = '', disabled, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner className="h-5 w-5" />}
      {children}
    </button>
  );
}

type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Use a plain <a>: for links that leave the site. */
  external?: boolean;
};

export function ButtonLink({ href, variant = 'filled', size = 'md', external = false, className = '', children, ...rest }: LinkProps) {
  const cls = buttonClass(variant, size, className);
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={cls} {...rest}>
      {children}
    </Link>
  );
}
