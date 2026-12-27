/**
 * POST /api/translate — translate a listing's public text into the visitor's language.
 *
 * Body: { listingId: string, targetLanguage: string, field?: 'summary' | 'original' }
 *
 * The text always comes from the listing itself, never from the caller, so this route
 * cannot be used to translate (or plant) arbitrary text. Only public listing fields are
 * read: `ai_summary` for 'summary', `originalText` (or legacy `original_text`) for 'original'.
 *
 * - Summary translations are stored on the listing (summaryTranslations.<lang>) and
 *   reused, so each listing and language costs at most one Gemini call.
 * - Original-text translations are kept only in this instance's memory: storing them
 *   would put a copy of post text in a public field.
 * - Requests are rate limited per client and per instance.
 */
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { adminDb } from '@/lib/firebase-admin';
import { RateLimiter, clientKey } from '@/lib/rateLimit';


/**
 * Summary translations are saved on the listing only by the deployed site. A
 * local `next dev` (which talks to the same Firestore) keeps them in memory, so
 * running the site locally never writes to production data.
 */
const SAVE_TRANSLATIONS = process.env.NODE_ENV === 'production';
const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  he: 'Hebrew', es: 'Spanish', fr: 'French', it: 'Italian',
  ru: 'Russian', uk: 'Ukrainian', pt: 'Portuguese', de: 'German', zh: 'Chinese',
};

const LISTING_ID = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_SOURCE_CHARS = 4000;

// Per client: 30 requests per 10 minutes. Per instance: 300 Gemini calls per hour.
const perClient = new RateLimiter(30, 10 * 60_000);
const geminiBudget = new RateLimiter(300, 60 * 60_000);

const originalCache = new Map<string, string>();
const ORIGINAL_CACHE_MAX = 2000;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid input' }, 400);
  }
  const listingId = typeof body.listingId === 'string' ? body.listingId : '';
  const targetLanguage = typeof body.targetLanguage === 'string' ? body.targetLanguage : '';
  const field = body.field === 'original' ? 'original' : body.field === undefined || body.field === 'summary' ? 'summary' : null;

  if (!LISTING_ID.test(listingId) || !LANGUAGE_NAMES[targetLanguage] || !field) {
    return json({ error: 'Invalid input' }, 400);
  }
  if (!perClient.take(clientKey(req))) {
    return json({ error: 'Too many requests' }, 429);
  }

  let snap;
  try {
    snap = await adminDb.collection('listings').doc(listingId).get();
  } catch (err) {
    console.error('[/api/translate] listing read failed:', err);
    return json({ error: 'Translation unavailable' }, 503);
  }
  if (!snap.exists) return json({ error: 'Not found' }, 404);
  const data = snap.data() ?? {};

  const source = field === 'summary' ? data.ai_summary : (data.originalText ?? data.original_text);
  if (typeof source !== 'string' || !source.trim()) return json({ error: 'Not found' }, 404);

  const cacheKey = `${listingId}:${targetLanguage}`;
  if (field === 'summary') {
    const cached = data.summaryTranslations?.[targetLanguage] ?? (SAVE_TRANSLATIONS ? null : originalCache.get(`summary:${cacheKey}`));
    if (typeof cached === 'string' && cached) return json({ translation: cached });
  } else {
    const cached = originalCache.get(cacheKey);
    if (cached) return json({ translation: cached });
  }

  if (!geminiBudget.take('global')) {
    return json({ error: 'Translation unavailable' }, 429);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json({ error: 'Translation unavailable' }, 503);

  const langName = LANGUAGE_NAMES[targetLanguage];
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Translate the following text to ${langName}. Return ONLY the translated text, nothing else. If the text is already in ${langName}, return it unchanged.\n\n${source.slice(0, MAX_SOURCE_CHARS)}`,
    });
    const translation = response.text?.trim() || null;
    if (!translation) return json({ error: 'Translation unavailable' }, 502);

    if (field === 'summary' && SAVE_TRANSLATIONS) {
      adminDb.collection('listings').doc(listingId).update({
        [`summaryTranslations.${targetLanguage}`]: translation,
      }).catch(err => console.warn('[/api/translate] cache write failed:', err));
    } else {
      if (originalCache.size >= ORIGINAL_CACHE_MAX) originalCache.clear();
      originalCache.set(field === 'summary' ? `summary:${cacheKey}` : cacheKey, translation);
    }
    return json({ translation });
  } catch (err) {
    console.error('[/api/translate] Gemini error:', err);
    return json({ error: 'Translation unavailable' }, 502);
  }
}
