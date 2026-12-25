/**
 * Stage 1 — Ingest
 *
 * Entry point for the 8-stage SubHub pipeline. Receives Apify webhook events,
 * fetches post items from the Apify dataset, normalizes them, and writes each
 * post to the `raw_posts` Firestore collection with pipeline_stage: 'ingested'.
 *
 * Returns 200 immediately. All downstream processing (filter → dedupe → extract
 * → geocode → score → title → publish) happens asynchronously in Cloud Functions
 * triggered by Firestore document changes.
 *
 * Access: every request must carry the X-Webhook-Secret header matching
 * APIFY_WEBHOOK_SECRET (lib/serverSecrets.ts); without it, or when the secret is not
 * configured, the request is refused. Posts are read only from an Apify dataset
 * fetched with our own token; raw items in the request body are refused.
 *
 * What this stage does:
 *   - Normalize Apify payload fields (handles multiple scraper output formats)
 *   - Extract phone numbers (regex, E.164-normalized)
 *   - Compute text_hash (SHA-256 of normalized text, for dedup in Stage 3)
 *   - Write to raw_posts/{postId} — idempotent via set({merge:true})
 *
 * What this stage does NOT do:
 *   - Call Gemini
 *   - Call any geocoding API
 *   - Upload images (happens at Stage 8, Publish)
 *   - Make any filtering or dedup decisions (Stage 2 and 3)
 */

export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { fetchDatasetItems, fetchDatasetItemsWithClient, fetchDatasetItemsByDatasetId } from '@/services/apifyService';
import { requireWebhookSecret } from '@/lib/serverSecrets';
import { writeRawPosts, mapDatasetItemToPayload, type ApifyPayload } from '@/lib/rawPostIngest';

// ─── Main handler ──────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const logPrefix = '[Apify Webhook / Stage 1]';
  console.log(`${logPrefix} Webhook hit`);

  const denied = requireWebhookSecret(req);
  if (denied) return denied;

  let rawBody: string | null = null;
  try {
    rawBody = await req.text();
    if (!rawBody || rawBody.trim() === '') {
      return NextResponse.json({ received: true, error: 'Empty request body', processed: 0 }, { status: 200 });
    }
  } catch (err) {
    return NextResponse.json({ received: true, error: 'Could not read body', processed: 0 }, { status: 200 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ received: true, error: 'Invalid JSON', processed: 0 }, { status: 200 });
  }

  const p = parsed as Record<string, unknown> | null;
  console.log(`${logPrefix} Payload keys: ${Object.keys(p || {}).join(', ')}`);

  // Determine dataset items — handle multiple Apify event formats
  let items: ApifyPayload[] = [];

  const explicitDatasetId = typeof p?.datasetId === 'string' ? p.datasetId.trim() : null;
  const explicitEventType = typeof p?.eventType === 'string' ? p.eventType : null;
  const resourceId = p?.resourceId != null ? String(p.resourceId).trim()
    : p?.resource_id != null ? String(p.resource_id).trim()
    : null;

  if (explicitDatasetId) {
    if (explicitEventType && explicitEventType !== 'ACTOR.RUN.SUCCEEDED') {
      console.log(`${logPrefix} Ignoring non-success event: ${explicitEventType}`);
      return NextResponse.json({ received: true, processed: 0, reason: 'event_not_succeeded' }, { status: 200 });
    }
    const datasetItems = await fetchDatasetItemsByDatasetId(explicitDatasetId);
    items = datasetItems.map(mapDatasetItemToPayload);
  } else if (resourceId && !isApifyRunEvent(parsed)) {
    const datasetItems = await fetchDatasetItemsWithClient(resourceId);
    items = datasetItems.map(mapDatasetItemToPayload);
  } else if (isApifyRunEvent(parsed)) {
    const actorRunId = getActorRunIdFromEvent(parsed);
    if (!actorRunId) {
      return NextResponse.json({ received: true, error: 'Missing actorRunId', processed: 0 }, { status: 200 });
    }
    const eventType = (parsed as Record<string, unknown>).eventType ?? (parsed as Record<string, unknown>).event_type;
    if (eventType !== 'ACTOR.RUN.SUCCEEDED') {
      console.log(`${logPrefix} Ignoring non-success event: ${eventType}`);
      return NextResponse.json({ received: true, processed: 0, reason: 'event_not_succeeded' }, { status: 200 });
    }
    const datasetItems = await fetchDatasetItems(actorRunId as string);
    items = datasetItems.map(mapDatasetItemToPayload);
  } else {
    // Raw post items in the request body are not accepted: posts come only from an
    // Apify dataset fetched with our own token.
    return NextResponse.json({ received: true, error: 'Unsupported payload', processed: 0 }, { status: 400 });
  }

  console.log(`${logPrefix} Fetched ${items.length} items`);

  // Return 200 immediately; write raw_posts in background
  // (Cloud Run keeps container alive via minInstances=1)
  void writeRawPosts(items, logPrefix).catch((err) => console.error(`${logPrefix} write failed:`, err));

  return NextResponse.json({ received: true, processed: items.length }, { status: 200 });
}
// ─── Apify event detection ────────────────────────────────────────────────────

function isApifyRunEvent(parsed: unknown): boolean {
  if (!parsed || typeof parsed !== 'object') return false;
  const p = parsed as Record<string, unknown>;
  const eventType = p.eventType ?? p.event_type;
  if (typeof eventType !== 'string') return false;
  return eventType.startsWith('ACTOR.RUN.');
}

function getActorRunIdFromEvent(parsed: unknown): string | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const p = parsed as Record<string, unknown>;
  const eventData = (p.eventData ?? p.event_data) as Record<string, unknown> | undefined;
  if (typeof eventData?.actorRunId === 'string') return eventData.actorRunId;
  if (typeof eventData?.actor_run_id === 'string') return eventData.actor_run_id;
  if (typeof p.resourceId === 'string') return p.resourceId;
  if (typeof p.resource_id === 'string') return p.resource_id;
  const resource = p.resource as Record<string, unknown> | undefined;
  if (typeof resource?.id === 'string') return resource.id;
  return null;
}
