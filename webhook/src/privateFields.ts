/**
 * Server-only data about the people whose Facebook posts we list.
 *
 * Public `listings/{id}` documents are readable by anyone (firestore.rules), so
 * the full post text, phone numbers and poster identifiers live in
 * `listing_private/{id}` (same document ID), which no client can read, together
 * with every other field not on the public allowlist (listingFields.ts).
 */

import type { Firestore, DocumentData, DocumentReference } from 'firebase-admin/firestore';
import { splitListing, isOwned } from './listingFields.js';

export const PRIVATE_COLLECTION = 'listing_private';

export interface ListingPrivate {
  /** Full post text as scraped. */
  original_text: string;
  /** Phone numbers found in the text, normalized. Used by dedupe. */
  phone_numbers: string[];
  /** Poster name or ID from the scraper (may be empty). Used by dedupe. */
  author_id: string;
  /** Copied from the listing so dedupe can prefer recent matches. */
  createdAt: number;
}

/**
 * The post text for a listing: from listing_private, falling back to the
 * public document for listings created before the migration.
 */
export async function postTextFor(db: Firestore, listingId: string, listing: DocumentData): Promise<string> {
  const priv = await db.collection(PRIVATE_COLLECTION).doc(listingId).get();
  const fromPrivate = priv.get('original_text') ?? priv.get('originalText');
  if (typeof fromPrivate === 'string' && fromPrivate) return fromPrivate;
  const legacy = listing['original_text'] ?? listing['originalText'];
  return typeof legacy === 'string' ? legacy : '';
}

/**
 * Everything the stages know about a listing: the public document with its private
 * fields (listing_private, same ID) laid over it. Stages read internal fields such
 * as language_detected or extraction_confidence from here, since only the public
 * allowlist stays on listings/{id} (listingFields.ts).
 */
export async function listingView(db: Firestore, listingId: string, publicData: DocumentData): Promise<DocumentData> {
  const priv = await db.collection(PRIVATE_COLLECTION).doc(listingId).get();
  return { ...publicData, ...(priv.data() ?? {}) };
}

/**
 * Writes to an existing listing through the allowlist: fields that may not be
 * public go to listing_private/{id} first (merge), then the public part goes to
 * listings/{id}. The order matters: the public write triggers the next stage,
 * which reads the private part through listingView.
 */
export async function writeListing(
  db: Firestore,
  ref: DocumentReference,
  current: DocumentData,
  data: Record<string, unknown>,
): Promise<void> {
  const { pub, priv } = splitListing(data, { owned: isOwned(current) });
  if (Object.keys(priv).length) await db.collection(PRIVATE_COLLECTION).doc(ref.id).set(priv, { merge: true });
  if (Object.keys(pub).length) await ref.update(pub);
}
