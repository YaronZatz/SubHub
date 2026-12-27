/**
 * Small in-memory fixed-window rate limiter for public routes that cost money.
 * Limits are per server instance (App Hosting may run several), so they cap
 * abuse rather than count exactly.
 */
export class RateLimiter {
  private hits = new Map<string, { windowStart: number; count: number }>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(limit: number, windowMs: number) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  /** Records one request for `key`; returns false when the key is over its limit. */
  take(key: string, now = Date.now()): boolean {
    const entry = this.hits.get(key);
    if (!entry || now - entry.windowStart >= this.windowMs) {
      if (this.hits.size > 10_000) this.prune(now);
      this.hits.set(key, { windowStart: now, count: 1 });
      return true;
    }
    if (entry.count >= this.limit) return false;
    entry.count++;
    return true;
  }

  private prune(now: number) {
    for (const [k, v] of this.hits) if (now - v.windowStart >= this.windowMs) this.hits.delete(k);
  }
}

/**
 * The caller's address, as added by Google's infrastructure, never a value the
 * caller chose.
 *
 * - Through App Hosting (thesubhub.net, *.hosted.app) the platform sets
 *   x-fah-client-ip to the client address.
 * - Straight to the Cloud Run URL (*.run.app) that header is not set by the
 *   platform and could be forged, so it is ignored there; Google's front end
 *   appends the real client address as the LAST X-Forwarded-For entry, and anything
 *   before it may be forged.
 *
 * Callers cannot change the host: Google routes requests by it.
 */
export function clientKey(req: Request): string {
  const host = (req.headers.get('host') ?? '').toLowerCase().split(':')[0];
  const viaRunApp = host.endsWith('.run.app');
  const fah = req.headers.get('x-fah-client-ip')?.trim();
  if (fah && !viaRunApp) return fah;
  const hops = (req.headers.get('x-forwarded-for') ?? '').split(',').map(h => h.trim()).filter(Boolean);
  return hops[hops.length - 1] ?? 'unknown';
}
