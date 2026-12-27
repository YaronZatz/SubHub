import { createHash } from 'crypto';
import type { DocumentData, Firestore } from 'firebase-admin/firestore';

// Posts removed at the poster's request must not come back on the next scrape.
// `removed_posts/{key}` (server only) holds one document per key, with no link,
// text or name: the key is a SHA-256 hash of the post ID or of the normalized post link.
// The deletion script adds keys (lib/blocklist.ts in the app, identical logic);
// the filter stage rejects matching posts.

export const BLOCKLIST_COLLECTION = 'removed_posts';

/** Same post, same link: drop protocol, www/m/web prefixes, query, fragment and trailing slash. */
export function normalizePostUrl(url: string): string {
  return url.trim().toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^(www|m|web|mbasic)\./, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Blocklist keys for a post: one per non-empty post ID and link. */
export function blockKeys({ postId, url }: { postId?: string | null; url?: string | null }): string[] {
  const keys: string[] = [];
  if (postId) keys.push(sha256(`id:${postId.trim()}`));
  if (url && normalizePostUrl(url)) keys.push(sha256(`url:${normalizePostUrl(url)}`));
  return keys;
}

/** True when a raw post (by document ID, Apify ID or link) is on the removed_posts blocklist. */
export async function isBlockedPost(db: Firestore, postId: string, rawPost: DocumentData): Promise<boolean> {
  const ids = new Set([postId, rawPost['apify_id']].filter((v): v is string => typeof v === 'string' && v !== ''));
  const keys = [
    ...[...ids].flatMap(id => blockKeys({ postId: id })),
    ...blockKeys({ url: typeof rawPost['source_url'] === 'string' ? rawPost['source_url'] : null }),
  ];
  if (!keys.length) return false;
  const docs = await db.getAll(...keys.map(k => db.collection(BLOCKLIST_COLLECTION).doc(k)));
  return docs.some(d => d.exists);
}
