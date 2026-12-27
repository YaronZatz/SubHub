'use client';

import React, { useId, useRef } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useModalDialog } from '@/hooks/useModalDialog';
import { stage5Copy, type SignInReason } from '@/lib/stage5Copy';
import SignInPanel from '@/components/account/SignInPanel';

// Sign in over the current page (saving a place, keeping an alerts request,
// putting a place up): the same panel as /signin, in a dialog.

export type AuthModalReason = SignInReason;

interface AuthModalProps {
  onClose: () => void;
  /** Called right after signing in or creating an account, before onClose. */
  onSuccess?: () => void;
  reason?: AuthModalReason;
  /** Kept for callers; the panel always starts with Google, then email. */
  initialMode?: 'signup' | 'login';
}

export default function AuthModal({ onClose, onSuccess, reason = 'general' }: AuthModalProps) {
  const { language } = useLanguage();
  const c = stage5Copy(language);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalDialog(dialogRef, onClose);

  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-[20px] bg-bg px-[clamp(20px,5vw,40px)] pb-8 pt-4 text-ink sm:max-w-[500px] sm:rounded-[20px]"
      >
        <div className="flex justify-end">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={c.close}
            className="-me-3 flex h-11 w-11 items-center justify-center rounded-control text-ink hover:bg-soft"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <SignInPanel reason={reason} as="h2" headingId={titleId} onSuccess={() => { onSuccess?.(); onClose(); }} />
      </div>
    </div>
  );
}
