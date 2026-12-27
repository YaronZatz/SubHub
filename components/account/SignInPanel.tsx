'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { authErrorMessage } from '@/lib/accountCopy';
import { stage5Copy, type SignInReason } from '@/lib/stage5Copy';
import { validateAuthEmail, validateAuthName, validateAuthPassword } from '@/utils/listingValidation';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import GoogleButton from './GoogleButton';

// Sign in (design/pictures 11 and 12): Google first, then "or", then email.
// Email works as it always has on the site: email and password, to sign in or to
// create an account. The site has no password reset.

type Step = 'start' | 'password' | 'create';

export default function SignInPanel({ reason = 'general', onSuccess, headingId, as: Heading = 'h1' }: {
  reason?: SignInReason;
  onSuccess?: () => void;
  headingId?: string;
  as?: 'h1' | 'h2';
}) {
  const { login, signup, loginWithGoogle } = useAuth();
  const { language } = useLanguage();
  const c = stage5Copy(language);
  const copy = c.reasons[reason];

  const [step, setStep] = useState<Step>('start');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<{ field: 'email' | 'password' | 'name' | 'form'; text: string } | null>(null);
  const [busy, setBusy] = useState<null | 'google' | 'email'>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // Move focus to the field the new step asks for.
  useEffect(() => {
    if (step === 'password') passwordRef.current?.focus();
    if (step === 'create') nameRef.current?.focus();
  }, [step]);

  // A field that needs fixing takes focus, so its message is read out with it.
  useEffect(() => {
    if (error?.field === 'password') passwordRef.current?.focus();
    else if (error?.field === 'name') nameRef.current?.focus();
    else if (error?.field === 'email') emailRef.current?.focus();
  }, [error]);

  const google = async () => {
    setError(null);
    setBusy('google');
    try {
      const r = await loginWithGoogle();
      if (r.success) onSuccess?.();
      else setError({ field: 'form', text: authErrorMessage(r.errorCode ?? 'provider-failed', language) });
    } catch {
      setError({ field: 'form', text: authErrorMessage('unknown', language) });
    } finally {
      setBusy(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const emailErr = validateAuthEmail(email, language);
    if (emailErr) { setError({ field: 'email', text: emailErr }); return; }
    if (step === 'start') { setStep('password'); return; }
    if (step === 'create') {
      const nameErr = validateAuthName(name, language);
      if (nameErr) { setError({ field: 'name', text: nameErr }); return; }
    }
    const passErr = validateAuthPassword(password, language);
    if (passErr) { setError({ field: 'password', text: passErr }); return; }
    setBusy('email');
    try {
      const r = step === 'create' ? await signup(name.trim(), email.trim(), password) : await login(email.trim(), password);
      if (r.success) onSuccess?.();
      else setError({ field: 'form', text: authErrorMessage(r.errorCode, language) });
    } catch {
      setError({ field: 'form', text: authErrorMessage('unknown', language) });
    } finally {
      setBusy(null);
    }
  };

  const err = (f: 'email' | 'password' | 'name') => (error?.field === f ? error.text : undefined);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <Heading id={headingId} className="m-0 font-display text-[clamp(40px,5vw,56px)] leading-[1.04] text-ink">{copy.title}</Heading>
        <p className="m-0 text-lg leading-normal text-ink">{copy.lead}</p>
      </div>

      <GoogleButton label={c.google} onClick={google} busy={busy === 'google'} />

      <div className="flex items-center gap-4 text-base text-mute" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />{c.or}<span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          ref={emailRef}
          label={c.email}
          type="email"
          autoComplete="email"
          value={email}
          onChange={e => { setEmail(e.target.value); if (step !== 'start') setStep('start'); }}
          error={err('email')}
          readOnly={busy === 'email'}
        />
        {step === 'create' && (
          <Field ref={nameRef} label={c.name} help={c.nameHelp} autoComplete="name" value={name} onChange={e => setName(e.target.value)} error={err('name')} />
        )}
        {step !== 'start' && (
          <Field
            ref={passwordRef}
            label={c.password}
            type="password"
            autoComplete={step === 'create' ? 'new-password' : 'current-password'}
            help={step === 'create' ? c.passwordNewHelp : undefined}
            value={password}
            onChange={e => setPassword(e.target.value)}
            error={err('password')}
          />
        )}
        {error?.field === 'form' && (
          <p role="alert" className="m-0 rounded-control bg-warm px-4 py-3 text-base text-ink">{error.text}</p>
        )}
        {step === 'start' ? (
          <Button type="submit" variant="outlined" size="lg" className="w-full">{c.continueWithEmail}</Button>
        ) : (
          <Button type="submit" size="md" className="w-full" loading={busy === 'email'}>
            {step === 'create' ? c.createAccount : c.signIn}
          </Button>
        )}
        {step !== 'start' && (
          <p className="m-0 text-base text-ink">
            {step === 'password' ? c.newHere : c.haveAccount}{' '}
            <button
              type="button"
              onClick={() => { setError(null); setStep(step === 'password' ? 'create' : 'password'); }}
              className="min-h-11 font-semibold underline underline-offset-4 hover:text-action"
            >
              {step === 'password' ? c.createOne : c.signIn}
            </button>
          </p>
        )}
      </form>

      <p className="m-0 text-pretty text-[17px] leading-normal text-ink">
        {c.justLooking}{' '}
        <Link href="/map" className="font-semibold text-ink underline underline-offset-4 hover:text-action">{c.goToMap}</Link>
        . {c.noAccountNeeded}
      </p>
      <p className="m-0 text-[15px] leading-[1.45] text-mute">
        {c.agree}{language === 'he' ? '' : ' '}
        <Link href="/privacy" className="text-mute underline underline-offset-2 hover:text-ink">{c.privacy}</Link>.
      </p>
    </div>
  );
}
