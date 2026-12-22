'use client';

// Product events (listing opens, contact and source-post clicks, alert signups,
// return visits). Uses firebase/analytics, which ships inside the existing
// `firebase` package. Events are sent only from production builds that have both
// NEXT_PUBLIC_FIREBASE_APP_ID and NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID (set in
// apphosting.yaml); everywhere else every call is a no-op.
// Never pass personal data (names, emails, free text) as params.

import { firebaseConfig } from '@/lib/firebase';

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

function getLogger() {
  if (!loader) {
    loader = (async () => {
      if (typeof window === 'undefined' || !ENABLED) return null;
      const [{ initializeApp, getApps }, { getAnalytics, isSupported, logEvent }] = await Promise.all([
        import('firebase/app'),
        import('firebase/analytics'),
      ]);
      if (!(await isSupported())) return null;
      const name = 'subhub-analytics';
      const app = getApps().find(a => a.name === name)
        ?? initializeApp({ ...firebaseConfig, appId: APP_ID, measurementId: MEASUREMENT_ID }, name);
      const analytics = getAnalytics(app);
      return (event: string, params?: Params) => logEvent(analytics, event, params);
    })().catch(() => null);
  }
  return loader;
}

export function track(event: AnalyticsEvent, params?: Params): void {
  // Development only: see each event in the console, so funnels can be checked without an analytics ID.
  if (process.env.NODE_ENV === 'development') console.debug('[analytics]', event, params ?? {});
  if (!ENABLED) return;
  void getLogger().then(log => log?.(event, params));
}

const LAST_VISIT_KEY = 'subhub:lastVisit';
const RETURN_GAP_MS = 30 * 60_000;

/** Records a return visit when the last one was more than 30 minutes ago. Call once per page mount. */
export function trackVisit(): void {
  if (typeof window === 'undefined') return;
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
