'use client';

import { useSyncExternalStore } from 'react';

// Analytics consent. Nothing analytics-related (script, cookie, event, last-visit
// time) happens until the visitor accepts. The choice is kept in localStorage;
// the footer and the privacy page can reopen the banner to change it.

export type ConsentChoice = 'granted' | 'denied';

const KEY = 'subhub:consent';
const listeners = new Set<() => void>();
let settingsOpen = false;

function read(): ConsentChoice | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

function emit() { listeners.forEach(l => l()); }

export function getConsent(): ConsentChoice | null {
  return typeof window === 'undefined' ? null : read();
}

export function setConsent(choice: ConsentChoice): void {
  try { window.localStorage.setItem(KEY, choice); } catch { /* storage unavailable: choice lasts this page only */ }
  memory = choice;
  settingsOpen = false;
  emit();
}

/** Reopens the banner so the visitor can change an earlier choice. */
export function openConsentSettings(): void {
  settingsOpen = true;
  emit();
}

export function closeConsentSettings(): void {
  settingsOpen = false;
  emit();
}

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Fallback when localStorage throws, so Accept/Decline still close the banner.
let memory: ConsentChoice | null = null;

function snapshot(): string {
  return `${read() ?? memory ?? 'unset'}|${settingsOpen ? 'open' : 'closed'}`;
}

/** Current choice and whether the banner should show. Server render: nothing shows. */
export function useConsent(): { choice: ConsentChoice | null; showBanner: boolean; ready: boolean } {
  const snap = useSyncExternalStore(subscribeConsent, snapshot, () => 'server');
  if (snap === 'server') return { choice: null, showBanner: false, ready: false };
  const [c, open] = snap.split('|');
  const choice = c === 'unset' ? null : (c as ConsentChoice);
  return { choice, showBanner: choice === null || open === 'open', ready: true };
}
