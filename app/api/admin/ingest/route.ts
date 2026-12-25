/**
 * POST /api/admin/ingest (admin secret required: Authorization: Bearer <ADMIN_API_SECRET>)
 *
 * Manual test/admin endpoint to push one or more posts through the full
 * ingestion pipeline (Gemini parse → Nominatim geocode → Firestore write)
 * without waiting for a real Apify webhook call.
 *
 * Body (JSON):
 *   { items: [{ text: string, url?: string, posterName?: string }] }
 *   OR a single item:
 *   { text: string, url?: string, posterName?: string }
 *
 * Also accepts Apify dataset fetch:
 *   { datasetId: string }   → fetches the Apify dataset directly and processes all items
 *   { runId: string }       → fetches the dataset from an actor run ID
 *
 * Returns: { processed: number, results: [...] }
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/serverSecrets';

import { writeRawPosts, mapDatasetItemToPayload, type ApifyPayload } from '@/lib/rawPostIngest';

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();

    let items: { postText: string; postUrl?: string; posterName?: string }[] = [];

    if (body.datasetId || body.runId) {
      // Fetch items from Apify and forward to the webhook handler
      const { fetchDatasetItemsByDatasetId, fetchDatasetItems } = await import('@/services/apifyService');
      const raw = body.datasetId
        ? await fetchDatasetItemsByDatasetId(body.datasetId)
        : await fetchDatasetItems(body.runId);
      const result = await writeRawPosts(raw.map(mapDatasetItemToPayload), '[admin/ingest]');
      return NextResponse.json({ processed: raw.length, ...result });
    }

    // Accept { items: [...] } or a single item at the top level
    if (Array.isArray(body.items)) {
      items = body.items;
    } else if (body.text) {
      items = [{ postText: body.text, postUrl: body.url, posterName: body.posterName }];
    } else {
      return NextResponse.json({ error: 'Provide { text } or { items: [{text}] } or { datasetId } or { runId }' }, { status: 400 });
    }

    const payloads: ApifyPayload[] = items.map((item, i) => ({
      postID: `manual_${Date.now()}_${i}`,
      postUrl: item.postUrl || `https://facebook.com/manual/${Date.now()}_${i}`,
      postText: item.postText,
      posterName: item.posterName,
    }));
    const result = await writeRawPosts(payloads, '[admin/ingest]');
    return NextResponse.json({ processed: payloads.length, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
