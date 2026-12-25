/**
 * Normalizes Apify scraper items and writes them to `raw_posts` (pipeline Stage 1).
 * Shared by the Apify webhook (/api/webhook/apify) and the admin ingest route.
 * Only server code that has already authenticated the caller may call writeRawPosts.
 */
import { adminDb } from '@/lib/firebase-admin';
import crypto from 'crypto';
import { contentHash } from '@/utils/contentHash';

// ─── Apify payload types ───────────────────────────────────────────────────────

export interface ApifyPayload {
  url?: string;
  postUrl?: string;
  text?: string;
  postText?: string;
  topText?: string;
  message?: string;
  content?: string;
  body?: string;
  description?: string;
  images?: string[];
  attachments?: string[];
  scrapedAt?: string;
  time?: string;
  posterName?: string;
  authorName?: string;
  author?: string;
  postID?: string | number;
  id?: string | number;
  postId?: string | number;
  groupName?: string;
  group_name?: string;
  group?: { name?: string };
  likesCount?: number;
  reactionLikeCount?: number;
  commentsCount?: number;
  postedAt?: string | null;
  [key: string]: unknown;
}

interface NormalizedPost {
  postID: string;
  url: string;
  text: string;
  images: string[];
  scrapedAt: string;
  posterName?: string;
  groupName?: string;
  /** True when text is very short — may lack enough context for Gemini */
  partialData?: boolean;
}

/** Writes each normalizable item to raw_posts/{postID} (idempotent merge). */
export async function writeRawPosts(items: ApifyPayload[], logPrefix: string): Promise<{ ingested: number; skipped: number }> {
  let ingested = 0;
  let skipped = 0;

  for (const item of items) {
    const post = normalizePayload(item);
    if (!post) { skipped++; continue; }

    const docId = post.postID;
    const textHashVal = contentHash(post.text);
    const phoneNumbers = extractPhoneNumbers(post.text);

    const rawPostDoc = {
      apify_id: docId,
      scraped_at: post.scrapedAt,
      author_id: post.posterName ?? '',
      group_url: post.url,
      group_name: post.groupName ?? null,
      text: post.text,
      photo_urls: post.images,
      phone_numbers: phoneNumbers,
      text_hash: textHashVal,
      image_phashes: [],     // populated in v1.1
      pipeline_stage: 'ingested',
      source_url: post.url,
      partialData: post.partialData ?? false,
    };

    try {
      await adminDb.collection('raw_posts').doc(docId).set(rawPostDoc, { merge: true });
      ingested++;
      console.log(`${logPrefix} raw_post saved: ${docId} (${post.images.length} photos, textLen=${post.text.length})`);
    } catch (err) {
      console.error(`${logPrefix} Failed to save raw_post ${docId}:`, err);
      skipped++;
    }
  }

  console.log(`${logPrefix} Done: ${ingested} ingested, ${skipped} skipped`);
  return { ingested, skipped };
}

// ─── Payload normalization ────────────────────────────────────────────────────

function normalizePayload(raw: ApifyPayload): NormalizedPost | null {
  const url = normalizeFbUrl((raw.postUrl || raw.url || '').toString().trim());

  const textParts = [raw.topText, raw.postText, raw.text, raw.message, raw.content, raw.body, raw.description]
    .filter(Boolean)
    .map(String)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const text = [...new Set(textParts)].join('\n\n');

  const images = extractImages(raw);
  const scrapedAt = (raw.scrapedAt || raw.time || new Date().toISOString()).toString();
  const posterName = (typeof raw.posterName === 'string' ? raw.posterName
    : typeof raw.authorName === 'string' ? raw.authorName
    : typeof raw.author === 'string' ? raw.author
    : undefined);
  const groupName = (typeof raw.groupName === 'string' ? raw.groupName
    : typeof raw.group_name === 'string' ? raw.group_name
    : typeof raw.group === 'object' && raw.group !== null ? (raw.group as Record<string, unknown>).name as string | undefined
    : undefined);

  const postID = raw.postID != null ? String(raw.postID).trim()
    : raw.id != null ? String(raw.id).trim()
    : raw.postId != null ? String(raw.postId).trim()
    : '';

  if (!url && !postID) return null;
  if (text.length < 3) return null;

  const docId = postID || crypto.createHash('md5').update(url || text).digest('hex');
  return {
    postID: docId,
    url: url || `https://facebook.com/post/${docId}`,
    text,
    images,
    scrapedAt,
    posterName,
    groupName,
    partialData: text.length < 50,
  };
}

export function mapDatasetItemToPayload(item: unknown): ApifyPayload {
  if (item && typeof item === 'object') {
    const r = item as Record<string, unknown>;
    const attachments = ensureStringArray(r.attachments ?? r.images);
    const textParts = [r.topText, r.postText, r.text, r.message, r.content, r.body, r.description]
      .filter(Boolean)
      .map(String)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const combinedText = [...new Set(textParts)].join('\n\n');
    return {
      ...r,
      postID: r.postID ?? r.id ?? r.postId,
      postUrl: r.postUrl ?? r.url,
      postText: combinedText,
      posterName: r.posterName ?? r.authorName ?? r.author,
      groupName: r.groupName ?? r.group_name ?? (r.group as Record<string, unknown> | undefined)?.name,
      attachments,
      images: attachments,
      scrapedAt: r.scrapedAt ?? r.time ?? r.createdAt,
      likesCount: (r.likesCount ?? r.reactionLikeCount ?? 0) as number,
      commentsCount: (r.commentsCount ?? 0) as number,
      postedAt: (r.time ?? null) as string | null,
    } as ApifyPayload;
  }
  return {} as ApifyPayload;
}

// ─── Image extraction ─────────────────────────────────────────────────────────

function extractImages(raw: ApifyPayload): string[] {
  const rawArr = Array.isArray(raw.attachments) ? raw.attachments : Array.isArray(raw.images) ? raw.images : [];
  return ensureStringArray(rawArr).filter((s) => {
    const lower = s.toLowerCase();
    return !lower.includes('facebook.com') && !lower.includes('fb.com/');
  });
}

function ensureStringArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => {
      if (typeof x === 'string') return x;
      if (x && typeof x === 'object') {
        const obj = x as Record<string, unknown>;
        const media = obj.media as Record<string, unknown> | undefined;
        const mediaImageUri = (media?.image as Record<string, unknown> | undefined)?.uri;
        if (typeof mediaImageUri === 'string') return mediaImageUri;
        const image = obj.image as Record<string, unknown> | undefined;
        if (typeof image?.uri === 'string') return image.uri;
        if (typeof obj.source === 'string') return obj.source;
        if (typeof obj.photo === 'string') return obj.photo;
        if (typeof obj.thumbnail === 'string') return obj.thumbnail;
        if (typeof obj.url === 'string') return obj.url;
      }
      return null;
    })
    .filter((s): s is string => typeof s === 'string' && s.startsWith('http'));
}

// ─── Phone number extraction ──────────────────────────────────────────────────

/**
 * Extract and normalize phone numbers from post text.
 * Returns digits-only strings (7–15 digits), deduped.
 * Full E.164 normalization requires a library like libphonenumber-js;
 * this is a lightweight approximation sufficient for dedup signal matching.
 */
function extractPhoneNumbers(text: string): string[] {
  // Match sequences that look like phone numbers (7–20 chars with digits and separators)
  const raw = text.match(/(?:\+|00)?[\d\s\-().]{7,20}/g) ?? [];
  const normalized = raw
    .map((m) => m.replace(/[\s\-().]/g, ''))
    .filter((m) => /^\+?\d{7,15}$/.test(m));
  return [...new Set(normalized)];
}

// ─── URL normalization ────────────────────────────────────────────────────────

function normalizeFbUrl(url: string): string {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (u.hostname.endsWith('facebook.com') || u.hostname.endsWith('fb.com')) {
      return `${u.protocol}//${u.hostname}${u.pathname}`.replace(/\/+$/, '');
    }
  } catch {
    // unparseable — return as-is
  }
  return url;
}
