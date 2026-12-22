/**
 * Server-only data about the people whose Facebook posts we list.
 *
 * Public `listings/{id}` documents are readable by anyone (firestore.rules), so
 * the full post text, phone numbers and poster identifiers live in
 * `listing_private/{id}` (same document ID), which no client can read.
 * Keep the field list in step with lib/privateFields.ts in the Next.js app.
 */

import type { Firestore, DocumentData } from 'firebase-admin/firestore';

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
