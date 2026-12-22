'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Bell, Check, CircleCheck, X } from 'lucide-react';
import AuthModal from '@/components/shared/AuthModal';
import PassSheet from '@/components/paywall/PassSheet';
import { useAuth } from '@/contexts/AuthContext';
import { useModalDialog } from '@/hooks/useModalDialog';
import { alertsService, type AlertCriteria } from '@/services/alertsService';
import { homeCopy } from '@/lib/homeCopy';
import { track } from '@/lib/analytics';
import { FLAGS } from '@/lib/flags';

type Stage = 'offer' | 'auth' | 'saving' | 'done' | 'error' | 'passes';

interface AlertsSheetProps {
  criteria: AlertCriteria;
  /** Labels for the search, already in the page language. */
  chips: string[];
  onClose: () => void;
  language: string;
  currency: string;
  /** Where the sheet was opened from, for analytics: empty_state, feed. */
  surface: string;
}

/**
 * Listing alerts offer. Blocks nothing: browsing and contact stay free.
 * Flag off (default): signed-in visitors join the early list with this search.
 * Flag on: the alerts pass step, ending on a checkout stub.
 */
export default function AlertsSheet({ criteria, chips, onClose, language, currency, surface }: AlertsSheetProps) {
  const { user } = useAuth();
  const [stage, setStage] = useState<Stage>('offer');
  const [pendingJoin, setPendingJoin] = useState(false);
  // The sheet closes for sign-in and opens again after, so keep the original opener for focus return.
  const [opener] = useState(() => (typeof document === 'undefined' ? null : document.activeElement as HTMLElement | null));

  // Funnel: alert_sheet_open -> alert_sign_in_start (signed-out only) -> alert_signup
  // (after_sign_in tells the two paths apart) or alert_signup_error.
  // Once per opening, also under Strict Mode's double effects in development.
  const openTracked = useRef(false);
  useEffect(() => {
    if (openTracked.current) return;
    openTracked.current = true;
    track('alert_sheet_open', { surface, signed_in: !!user });
  }, [surface]); // eslint-disable-line react-hooks/exhaustive-deps

  const join = useCallback(async (userId: string, afterSignIn: boolean) => {
    setStage('saving');
    try {
      await alertsService.requestAlert(userId, criteria, language);
      track('alert_signup', { surface, after_sign_in: afterSignIn, criteria_count: chips.length });
      setStage('done');
    } catch (err) {
      console.error('[AlertsSheet] Could not save alert request:', err);
      track('alert_signup_error', { surface, after_sign_in: afterSignIn });
      setStage('error');
    }
  }, [criteria, language, surface, chips.length]);

  // After signing in, the user object arrives a moment later; join then.
  useEffect(() => {
    if (pendingJoin && user) {
      setPendingJoin(false);
      void join(user.id, true);
    }
  }, [pendingJoin, user, join]);

  if (stage === 'auth') {
    return (
      <AuthModal
        reason="alerts"
        initialMode="signup"
        onSuccess={() => { setPendingJoin(true); setStage('saving'); }}
        onClose={() => setStage(s => (s === 'auth' ? 'offer' : s))}
      />
    );
  }

  const onPrimary = () => {
    if (FLAGS.passes) { setStage('passes'); return; }
    if (!user) {
      track('alert_sign_in_start', { surface });
      setStage('auth');
      return;
    }
    void join(user.id, false);
  };

  return (
    <AlertsDialog
      stage={stage}
      chips={chips}
      language={language}
      currency={currency}
      surface={surface}
      signedIn={!!user}
      opener={opener}
      onClose={onClose}
      onPrimary={onPrimary}
      onBack={() => setStage('offer')}
    />
  );
}

function AlertsDialog({ stage, chips, language, currency, surface, signedIn, opener, onClose, onPrimary, onBack }: {
  stage: Exclude<Stage, 'auth'>;
  chips: string[];
  language: string;
  currency: string;
  surface: string;
  signedIn: boolean;
  opener: HTMLElement | null;
  onClose: () => void;
  onPrimary: () => void;
  onBack: () => void;
}) {
  const copy = homeCopy(language);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const prevStage = useRef(stage);
  useModalDialog(dialogRef, onClose, closeRef, opener);

  // Keep focus on the new content when the step changes (the old button unmounts).
  useEffect(() => {
    const prev = prevStage.current;
    prevStage.current = stage;
    if (prev === stage) return;
    if (stage === 'done') doneRef.current?.focus();
    else if (stage === 'passes') dialogRef.current?.querySelector<HTMLElement>('input[type="radio"]:checked')?.focus();
    else if (stage === 'offer' && prev === 'passes') primaryRef.current?.focus();
  }, [stage]);

  const saving = stage === 'saving';
  const title = stage === 'passes' ? copy.passTitle : copy.alertsTitle;

  return (
    <div className="fixed inset-0 z-[60] flex items-end md:items-center md:justify-center md:p-6">
      <div className="filters-backdrop absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="alerts-dialog relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[20px] bg-white shadow-[0_-8px_40px_rgba(17,26,36,0.18)] md:max-w-[460px] md:rounded-[20px] md:shadow-[0_24px_60px_rgba(17,26,36,0.22)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-2 md:px-6 md:py-3">
          <h2 id={titleId} className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-ink">
            <Bell className="h-5 w-5 text-accent-700" strokeWidth={2.2} aria-hidden="true" />
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="-me-2 flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-brand-50"
          >
            <X className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {stage === 'passes' ? (
            <PassSheet language={language} currency={currency} surface={surface} onBack={onBack} />
          ) : stage === 'done' ? (
            <div className="flex flex-col items-center gap-3 px-5 py-8 text-center md:px-6">
              <CircleCheck className="h-10 w-10 text-brand-600" strokeWidth={1.8} aria-hidden="true" />
              <p className="font-display text-lg font-bold text-ink" role="status">{copy.alertsDoneTitle}</p>
              <p className="max-w-[34ch] text-[15px] text-ink-soft">{copy.alertsDoneBody}</p>
              <button
                ref={doneRef}
                type="button"
                onClick={onClose}
                className="mt-3 flex min-h-12 w-full items-center justify-center rounded-xl bg-brand-900 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-800"
              >
                {copy.alertsDone}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5 px-5 py-5 md:px-6">
              <p className="text-[17px] leading-snug text-ink">{copy.alertsLead}</p>

              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-muted">{copy.alertsYourSearch}</h3>
                <ul className="flex flex-wrap gap-2">
                  {(chips.length ? chips : [copy.alertsAllSublets]).map(c => (
                    <li key={c} className="rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-900">{c}</li>
                  ))}
                </ul>
              </section>

              {!FLAGS.passes && (
                <p className="rounded-[14px] border border-accent-200 bg-accent-50 p-4 text-[15px] leading-snug text-accent-ink">
                  {copy.alertsEarlyNote}
                </p>
              )}

              <p className="flex items-start gap-2 text-[15px] text-ink-soft">
                <Check className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-600" strokeWidth={2.4} aria-hidden="true" />
                {copy.alertsFreeNote}
              </p>

              {stage === 'error' && (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{copy.alertsError}</p>
              )}

              <div className="flex flex-col gap-2">
                <button
                  ref={primaryRef}
                  type="button"
                  onClick={onPrimary}
                  disabled={saving}
                  aria-busy={saving}
                  className="flex min-h-12 w-full items-center justify-center rounded-xl bg-brand-900 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-800 disabled:cursor-wait disabled:opacity-80"
                >
                  {saving ? copy.alertsSaving
                    : stage === 'error' ? copy.alertsTryAgain
                    : FLAGS.passes ? copy.alertsSeePasses
                    : signedIn ? copy.alertsJoin : copy.alertsSignInToJoin}
                </button>
                {!FLAGS.passes && <p className="text-center text-xs text-muted">{copy.alertsPrivacyNote}</p>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
