'use client';

import React, { useId, useRef } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useModalDialog } from '@/hooks/useModalDialog';
import { translations } from '@/translations';
import { Button } from '@/components/ui/Button';

// Asks before something happens, in plain words ("Delete this place for good?
// ... This can't be undone."). Cancel takes focus first, so Enter never deletes.

interface ConfirmModalProps {
  title: string;
  body: string;
  confirmLabel: string;
  /** Defaults to "Cancel" in the active UI language. */
  cancelLabel?: string;
  /** For something that can't be undone: the confirm button turns dark red. */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function ConfirmModal({ title, body, confirmLabel, cancelLabel, danger = false, onConfirm, onCancel, isLoading = false }: ConfirmModalProps) {
  const { language } = useLanguage();
  const cancelText = cancelLabel ?? translations[language].cancel;
  const titleId = useId();
  const bodyId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useModalDialog(ref, () => { if (!isLoading) onCancel(); }, cancelRef);

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-ink/40" onClick={() => { if (!isLoading) onCancel(); }} aria-hidden="true" />
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="relative flex w-full max-w-[440px] flex-col gap-4 rounded-panel bg-bg p-7 text-ink"
      >
        <h2 id={titleId} className="m-0 font-display text-[30px] leading-[1.1]">{title}</h2>
        <p id={bodyId} className="m-0 text-[17px] leading-normal">{body}</p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Button
            onClick={onConfirm}
            loading={isLoading}
            className={danger ? 'bg-[#9A3B2E]! hover:bg-[#82301F]! active:bg-[#6E2819]!' : ''}
          >
            {confirmLabel}
          </Button>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="inline-flex min-h-14 items-center justify-center rounded-control border border-ink px-6 text-[17px] font-semibold text-ink transition-colors hover:bg-soft disabled:border-line disabled:text-mute"
          >
            {cancelText}
          </button>
        </div>
      </div>
    </div>
  );
}
