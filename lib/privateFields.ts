import { FieldValue, type DocumentReference, type DocumentSnapshot, type Firestore } from 'firebase-admin/firestore';

// Server-only data about the people whose Facebook posts we list.
//
// Public `listings/{id}` documents are readable by anyone (firestore.rules), so
// the full post text, phone numbers and poster identifiers live in
// `listing_private/{id}` (same document ID), which no client can read.
// The pipeline writes there directly (webhook/src/privateFields.ts, keep the two
// lists in step); scripts/migrate-private-fields.mjs moves older records.

export const PRIVATE_COLLECTION = 'listing_private';

/** Pipeline fields that are private on every listing. */
const ALWAYS_PRIVATE = ['original_text', 'phone_numbers', 'author_id', 'posterName'] as const;
/**
 * Older collected posts kept the scraped text and poster name in these fields.
 * On listings people post themselves (with an ownerId) they are the poster's own
 * description and display name, which they publish on purpose, so they stay public.
 */
const PRIVATE_ON_COLLECTED = ['originalText', 'authorName'] as const;

/** The private fields this listing still carries publicly, with their values. */
export function privatePart(listing: Record<string, unknown>): Record<string, unknown> {
  const collected = !listing.ownerId;
  const names: readonly string[] = collected ? [...ALWAYS_PRIVATE, ...PRIVATE_ON_COLLECTED] : ALWAYS_PRIVATE;
  const part: Record<string, unknown> = {};
  for (const name of names) if (listing[name] !== undefined) part[name] = listing[name];
  return part;
}

export type MigrationOutcome = 'clean' | 'would_move' | 'moved' | 'skipped_changed' | 'failed_verify';

/**
 * Moves one listing's private fields: copy to listing_private (merge), read the
 * copy back and compare, and only then delete the public fields, guarded by the
 * listing's update time so a concurrent pipeline write is never lost.
 * Running it again on a migrated listing finds nothing and returns 'clean'.
 */
export async function migrateListing(db: Firestore, snap: DocumentSnapshot, execute: boolean): Promise<{ outcome: MigrationOutcome; fields: string[] }> {
  const data = snap.data() ?? {};
  const part = privatePart(data);
  const fields = Object.keys(part);
  if (!fields.length) return { outcome: 'clean', fields };
  if (!execute) return { outcome: 'would_move', fields };

  const privateRef = db.collection(PRIVATE_COLLECTION).doc(snap.id);
  const copy: Record<string, unknown> = { ...part, migratedAt: Date.now() };
  if (typeof data.createdAt === 'number') copy.createdAt = data.createdAt;
  await privateRef.set(copy, { merge: true });

  const stored = (await privateRef.get()).data() ?? {};
  const same = fields.every(f => JSON.stringify(stored[f]) === JSON.stringify(part[f]));
  if (!same) return { outcome: 'failed_verify', fields };

  const deletes = Object.fromEntries(fields.map(f => [f, FieldValue.delete()]));
  try {
    await (snap.ref as DocumentReference).update(deletes, { lastUpdateTime: snap.updateTime! });
  } catch {
    // The listing changed after we read it (for example the pipeline wrote to it).
    // The private copy is in place; the next run moves the fields.
    return { outcome: 'skipped_changed', fields };
  }
  return { outcome: 'moved', fields };
}

/** Walks every listing in pages of `pageSize`, in document ID order. */
export async function migrateAll(
  db: Firestore,
  { execute, pageSize = 300, onListing }: { execute: boolean; pageSize?: number; onListing?: (id: string, outcome: MigrationOutcome, fields: string[]) => void },
): Promise<Record<MigrationOutcome, number> & { listings: number; fields: Record<string, number> }> {
  const stats = { listings: 0, clean: 0, would_move: 0, moved: 0, skipped_changed: 0, failed_verify: 0, fields: {} as Record<string, number> };
  let last: DocumentSnapshot | undefined;
  for (;;) {
    let q = db.collection('listings').orderBy('__name__').limit(pageSize);
    if (last) q = q.startAfter(last);
    const page = await q.get();
    if (page.empty) break;
    for (const snap of page.docs) {
      const { outcome, fields } = await migrateListing(db, snap, execute);
      stats.listings++;
      stats[outcome]++;
      if (outcome !== 'clean') for (const f of fields) stats.fields[f] = (stats.fields[f] ?? 0) + 1;
      onListing?.(snap.id, outcome, fields);
    }
    last = page.docs[page.docs.length - 1];
  }
  return stats;
}

/**
 * Rollback of the migration: copies the fields kept in listing_private back onto
 * the public listings (only fields the listing does not already have). The
 * private records stay. Dry run unless `execute`. Running it twice changes nothing.
 */
export async function restoreAll(
  db: Firestore,
  { execute }: { execute: boolean },
): Promise<{ private_records: number; restored: number; already_public: number; missing_listing: number }> {
  const stats = { private_records: 0, restored: 0, already_public: 0, missing_listing: 0 };
  const privates = await db.collection(PRIVATE_COLLECTION).get();
  for (const priv of privates.docs) {
    stats.private_records++;
    const listingRef = db.collection('listings').doc(priv.id);
    const listing = await listingRef.get();
    if (!listing.exists) { stats.missing_listing++; continue; }
    const data = listing.data() ?? {};
    const back: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(priv.data())) {
      if (field === 'migratedAt' || field === 'createdAt') continue;
      if (data[field] === undefined) back[field] = value;
    }
    if (!Object.keys(back).length) { stats.already_public++; continue; }
    if (execute) await listingRef.update(back);
    stats.restored++;
  }
  return stats;
}
