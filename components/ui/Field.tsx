'use client';

import React, { useId } from 'react';

// Field (design/DESIGN.md): label above, input 52px high, help text below tied
// with aria-describedby. A detail missing from a post turns warm, with a
// sentence saying what is missing.

type Common = {
  label: string;
  help?: string;
  /** Sentence saying what is missing. Turns the input warm and replaces the help text. */
  missing?: string;
  /** Error message. Takes the place of help and missing. */
  error?: string;
  className?: string;
};

const INPUT =
  'w-full rounded-control border px-4 text-[17px] text-ink placeholder:text-mute transition-colors duration-150 motion-reduce:transition-none ' +
  'disabled:cursor-not-allowed disabled:border-line disabled:bg-bg disabled:text-mute';

function inputState(missing?: string, error?: string) {
  if (error) return 'border-2 border-[#9A3B2E] bg-white';
  if (missing) return 'border-field bg-warm';
  return 'border-field bg-white hover:border-ink';
}

function Help({ id, help, missing, error }: { id: string; help?: string; missing?: string; error?: string }) {
  const text = error ?? missing ?? help;
  if (!text) return null;
  return (
    <p id={id} className={`text-[15px] leading-[1.45] ${error ? 'font-medium text-[#9A3B2E]' : 'text-mute'}`}>
      {text}
    </p>
  );
}

export function Field({ label, help, missing, error, className = '', ...input }: Common & React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  const autoId = useId();
  const id = input.id ?? autoId;
  const helpId = `${id}-help`;
  const hasHelp = !!(help || missing || error);
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-base font-semibold text-ink">{label}</label>
      <input
        id={id}
        aria-describedby={hasHelp ? helpId : undefined}
        aria-invalid={error ? true : undefined}
        className={`${INPUT} h-[52px] ${inputState(missing, error)}`}
        {...input}
      />
      <Help id={helpId} help={help} missing={missing} error={error} />
    </div>
  );
}

export function TextArea({ label, help, missing, error, className = '', ...input }: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const id = input.id ?? autoId;
  const helpId = `${id}-help`;
  const hasHelp = !!(help || missing || error);
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-base font-semibold text-ink">{label}</label>
      <textarea
        id={id}
        aria-describedby={hasHelp ? helpId : undefined}
        aria-invalid={error ? true : undefined}
        className={`${INPUT} min-h-40 py-3 leading-normal ${inputState(missing, error)}`}
        {...input}
      />
      <Help id={helpId} help={help} missing={missing} error={error} />
    </div>
  );
}
