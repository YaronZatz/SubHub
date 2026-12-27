'use client';

// Product events (listing opens, contact and source-post clicks, alert signups,
// return visits). Uses firebase/analytics, which ships inside the existing
// `firebase` package. Events are sent only from production builds that have both
// NEXT_PUBLIC_FIREBASE_APP_ID and NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID (set in
// apphosting.yaml), and only after the visitor accepts the consent banner
// (lib/consent.ts). Before that, no analytics script loads, no cookie is set and
// no event or last-visit time is recorded. Declining later turns collection off
// and clears the Google Analytics cookies.
// Never pass personal data (names, emails, free text) as params.

import { firebaseConfig } from '@/lib/firebase';
import { getConsent, subscribeConsent } from '@/lib/consent';

export type AnalyticsEvent =
  | 'listing_open'
  | 'contact_click'
  | 'source_post_click'
  | 'alert_sheet_open'
  | 'alert_sign_in_start'
  | 'alert_signup'
  | 'alert_signup_error'
  | 'return_visit'
  | 'report_taken'
  | 'pass_sheet_open'
  | 'pass_select'
  | 'pass_checkout_stub';

type Params = Record<string, string | number | boolean | undefined>;

const APP_ID = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
const MEASUREMENT_ID = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
/** Only production builds with both ids send events; `next dev` never does. */
const ENABLED = process.env.NODE_ENV === 'production' && !!APP_ID && !!MEASUREMENT_ID;

let loader: Promise<((name: string, params?: Params) => void) | null> | null = null;
/** Set once Google Analytics has loaded, so a later Decline can switch it off. */
let setCollection: ((on: boolean) => void) | null = null;

function getLogger() {
  if (!loader) {
    loader = (async () => {
      if (typeof window === 'undefined' || !ENABLED) return null;
      const [{ initializeApp, getApps }, { getAnalytics, isSupported, logEvent, setAnalyticsCollectionEnabled }] = await Promise.all([
        import('firebase/app'),
        import('firebase/analytics'),
      ]);
      if (!(await isSupported())) return null;
      const name = 'subhub-analytics';
      const app = getApps().find(a => a.name === name)
        ?? initializeApp({ ...firebaseConfig, appId: APP_ID, measurementId: MEASUREMENT_ID }, name);
      const analytics = getAnalytics(app);
      setCollection = on => setAnalyticsCollectionEnabled(analytics, on);
      return (event: string, params?: Params) => {
        if (getConsent() === 'granted') logEvent(analytics, event, params);
      };
    })().catch(() => null);
  }
  return loader;
}

export function track(event: AnalyticsEvent, params?: Params): void {
  // Development only: see each event in the console, so funnels can be checked without an analytics ID.
  const consented = typeof window !== 'undefined' && getConsent() === 'granted';
  if (process.env.NODE_ENV === 'development') {
    console.debug('[analytics]', event, params ?? {}, consented ? '' : '(not sent: no consent)');
  }
  if (!ENABLED || !consented) return;
  void getLogger().then(log => log?.(event, params));
}

const LAST_VISIT_KEY = 'subhub:lastVisit';
const RETURN_GAP_MS = 30 * 60_000;

/**
 * Records a return visit when the last one was more than 30 minutes ago. Call once per page mount.
 * The last-visit time exists only for this event, so it is kept only with consent.
 */
export function trackVisit(): void {
  if (typeof window === 'undefined' || getConsent() !== 'granted') return;
  try {
    const now = Date.now();
    const last = Number(window.localStorage.getItem(LAST_VISIT_KEY)) || 0;
    if (last && now - last > RETURN_GAP_MS) {
      track('return_visit', { days_since: Math.floor((now - last) / 86_400_000) });
    }
    window.localStorage.setItem(LAST_VISIT_KEY, String(now));
  } catch {
    // Storage can be unavailable (private mode); analytics must never break the page.
  }
}

/** Expires Google Analytics cookies (_ga, _ga_<id>, _gid) on this host and its parent domains. */
function clearAnalyticsCookies(): void {
  const names = document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^_ga(_|$)|^_gid$/.test(n));
  if (!names.length) return;
  const parts = window.location.hostname.split('.');
  const domains = [''];
  for (let i = 0; i < parts.length - 1; i++) domains.push(`; domain=.${parts.slice(i).join('.')}`);
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}

// React to a changed choice: Decline switches collection off, clears the cookies
// and forgets the last-visit time; Accept switches collection back on.
// Registered by ConsentBanner, which is mounted on every page, so the cleanup
// runs even on pages that never track an event (such as /privacy).
let watching = false;
export function watchConsentForAnalytics(): void {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  subscribeConsent(() => {
    const choice = getConsent();
    if (choice === 'denied') {
      setCollection?.(false);
      clearAnalyticsCookies();
      try { window.localStorage.removeItem(LAST_VISIT_KEY); } catch { /* storage unavailable */ }
    } else if (choice === 'granted') {
      setCollection?.(true);
    }
  });
}
