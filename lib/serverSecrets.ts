/**
 * Shared-secret checks for server endpoints that must never be public:
 * admin routes, Apify run routes and the Apify webhook.
 *
 * A request is allowed only when the secret is configured on the server AND the
 * request carries the same value. A missing or too-short secret denies every
 * request, so these routes can ship before the secrets exist.
 *
 * Secrets (read from the environment at request time, never logged):
 *   ADMIN_API_SECRET      sent as  Authorization: Bearer <secret>
 *   APIFY_WEBHOOK_SECRET  sent as  X-Webhook-Secret: <secret>
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export const MIN_SECRET_LENGTH = 32;
export const WEBHOOK_SECRET_HEADER = 'x-webhook-secret';

export type DenyReason = 'not_configured' | 'missing' | 'wrong';
export type SecretCheck = { ok: true } | { ok: false; reason: DenyReason };

/** Constant-time comparison of a provided secret against the configured one. */
export function checkSecret(provided: string | null | undefined, expected: string | undefined): SecretCheck {
  const configured = (expected ?? '').trim();
  if (configured.length < MIN_SECRET_LENGTH) return { ok: false, reason: 'not_configured' };
  if (!provided) return { ok: false, reason: 'missing' };
  const a = createHash('sha256').update(provided.trim()).digest();
  const b = createHash('sha256').update(configured).digest();
  return timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: 'wrong' };
}

function bearerToken(header: string | null): string | null {
  const m = header?.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

function deny(scope: string, reason: DenyReason, req: Request): Response {
  // Log the reason, never the provided value.
  console.warn(`[auth] ${scope} denied (${reason}): ${req.method} ${new URL(req.url).pathname}`);
  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

/** Returns a 401 response unless the request carries ADMIN_API_SECRET; null when allowed. */
export function requireAdmin(req: Request): Response | null {
  const r = checkSecret(bearerToken(req.headers.get('authorization')), process.env.ADMIN_API_SECRET);
  return 'reason' in r ? deny('admin', r.reason, req) : null;
}

/** Returns a 401 response unless the request carries APIFY_WEBHOOK_SECRET; null when allowed. */
export function requireWebhookSecret(req: Request): Response | null {
  const r = checkSecret(req.headers.get(WEBHOOK_SECRET_HEADER), process.env.APIFY_WEBHOOK_SECRET);
  return 'reason' in r ? deny('webhook', r.reason, req) : null;
}
