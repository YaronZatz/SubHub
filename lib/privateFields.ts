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

/**
 * Pipeline stages that a Cloud Function acts on whenever the listing is written
 * (webhook/src/stages/*: each one re-runs on any write while the listing is at its
 * stage). A migration write to such a listing would restart that stage, e.g. a
 * Gemini extraction for 'pending_extraction'. These listings are stuck since the
 * pipeline stopped, so the same single write also marks them rejected.
 */
export const WATCHED_STAGES = ['pending_extraction', 'extracted', 'geocoded', 'scored', 'titled'] as const;
export const STALE_REASON = 'stale_unprocessed';

export type MigrationOutcome = 'clean' | 'would_move' | 'moved' | 'skipped_changed' | 'failed_verify';
export type MigrationResult = { outcome: MigrationOutcome; fields: string[]; stale: boolean };

/**
 * Moves one listing's private fields: copy to listing_private (merge), read the
 * copy back and compare, and only then change the public listing in ONE write,
 * guarded by the listing's update time so a concurrent pipeline write is never lost.
 *
 * A listing at a watched stage (see WATCHED_STAGES) is also marked
 * pipeline_stage 'rejected', decision_reason 'stale_unprocessed' in that same write,
 * so no stage function picks it up; its previous stage and reason are kept in
 * listing_private.migrated_from for --restore. This applies even when it carries no
 * private fields, so it can never be reprocessed by a later write.
 *
 * Running it again on a migrated listing finds nothing and returns 'clean'.
 */
export async function migrateListing(db: Firestore, snap: DocumentSnapshot, execute: boolean): Promise<MigrationResult> {
  const data = snap.data() ?? {};
  const part = privatePart(data);
  const fields = Object.keys(part);
  const stale = (WATCHED_STAGES as readonly string[]).includes(data.pipeline_stage as string);
  if (!fields.length && !stale) return { outcome: 'clean', fields, stale };
  if (!execute) return { outcome: 'would_move', fields, stale };

  const privateRef = db.collection(PRIVATE_COLLECTION).doc(snap.id);
  const copy: Record<string, unknown> = { ...part, migratedAt: Date.now() };
  if (typeof data.createdAt === 'number') copy.createdAt = data.createdAt;
  if (stale) {
    copy.migrated_from = {
      pipeline_stage: data.pipeline_stage,
      decision_reason: data.decision_reason ?? null,
    };
  }
  await privateRef.set(copy, { merge: true });

  const stored = (await privateRef.get()).data() ?? {};
  const same = fields.every(f => JSON.stringify(stored[f]) === JSON.stringify(part[f]))
    && (!stale || JSON.stringify(stored.migrated_from) === JSON.stringify(copy.migrated_from));
  if (!same) return { outcome: 'failed_verify', fields, stale };

  const change: Record<string, unknown> = Object.fromEntries(fields.map(f => [f, FieldValue.delete()]));
  if (stale) {
    change.pipeline_stage = 'rejected';
    change.decision_reason = STALE_REASON;
  }
  try {
    await (snap.ref as DocumentReference).update(change, { lastUpdateTime: snap.updateTime! });
  } catch {
    // The listing changed after we read it (for example the pipeline wrote to it).
    // The private copy is in place; the next run moves the fields.
    return { outcome: 'skipped_changed', fields, stale };
  }
  return { outcome: 'moved', fields, stale };
}

type MigrationStats = Record<MigrationOutcome, number> & {
  listings: number;
  /** Listings at a watched stage that were (or would be) marked rejected. */
  stale: number;
  /** Of those, how many carried no private fields. */
  stale_without_fields: number;
  stale_by_stage: Record<string, number>;
  /** Owners' own listings (with an ownerId) that change. */
  owned_changed: number;
  /** IDs given to migrateIds that do not exist. */
  missing: number;
  fields: Record<string, number>;
};
type MigrateOptions = { execute: boolean; onListing?: (id: string, outcome: MigrationOutcome, fields: string[]) => void };

function emptyStats(): MigrationStats {
  return {
    listings: 0, clean: 0, would_move: 0, moved: 0, skipped_changed: 0, failed_verify: 0,
    stale: 0, stale_without_fields: 0, stale_by_stage: {}, owned_changed: 0, missing: 0, fields: {},
  };
}

async function migrateOne(db: Firestore, snap: DocumentSnapshot, stats: MigrationStats, { execute, onListing }: MigrateOptions) {
  const stage = snap.get('pipeline_stage') as string;
  const owned = !!snap.get('ownerId');
  const { outcome, fields, stale } = await migrateListing(db, snap, execute);
  stats.listings++;
  stats[outcome]++;
  if (outcome !== 'clean') for (const f of fields) stats.fields[f] = (stats.fields[f] ?? 0) + 1;
  const changed = outcome === 'moved' || outcome === 'would_move';
  if (changed && owned) stats.owned_changed++;
  if (stale && changed) {
    stats.stale++;
    if (!fields.length) stats.stale_without_fields++;
    stats.stale_by_stage[stage] = (stats.stale_by_stage[stage] ?? 0) + 1;
  }
  onListing?.(snap.id, outcome, fields);
}

/** Walks every listing in pages of `pageSize`, in document ID order. */
export async function migrateAll(
  db: Firestore,
  { execute, pageSize = 300, onListing }: MigrateOptions & { pageSize?: number },
): Promise<MigrationStats> {
  const stats = emptyStats();
  let last: DocumentSnapshot | undefined;
  for (;;) {
    let q = db.collection('listings').orderBy('__name__').limit(pageSize);
    if (last) q = q.startAfter(last);
    const page = await q.get();
    if (page.empty) break;
    for (const snap of page.docs) await migrateOne(db, snap, stats, { execute, onListing });
    last = page.docs[page.docs.length - 1];
  }
  return stats;
}

/** Same as migrateAll, for the given listing IDs only (a pilot run). */
export async function migrateIds(db: Firestore, ids: string[], { execute, onListing }: MigrateOptions): Promise<MigrationStats> {
  const stats = emptyStats();
  const unique = [...new Set(ids.map(id => id.trim()).filter(Boolean))];
  if (!unique.length) return stats;
  const snaps = await db.getAll(...unique.map(id => db.collection('listings').doc(id)));
  for (const snap of snaps) {
    if (!snap.exists) { stats.missing++; continue; }
    await migrateOne(db, snap, stats, { execute, onListing });
  }
  return stats;
}

/**
 * Rollback of the migration: copies the fields kept in listing_private back onto
 * the public listings (only fields the listing does not already have), and puts
 * back the pipeline stage and reason of listings the migration marked
 * 'stale_unprocessed' (only if they are still in that state), in one write per
 * listing. The private records stay. Dry run unless `execute`. Running it twice
 * changes nothing.
 *
 * Restoring a stage such as 'pending_extraction' restarts that stage in the
 * pipeline (for extraction: a Gemini call). `keepStage` restores the fields only.
 */
export async function restoreAll(
  db: Firestore,
  { execute, keepStage = false }: { execute: boolean; keepStage?: boolean },
): Promise<{ private_records: number; restored: number; stage_restored: number; stage_restored_by_stage: Record<string, number>; already_public: number; missing_listing: number }> {
  const stats = { private_records: 0, restored: 0, stage_restored: 0, stage_restored_by_stage: {} as Record<string, number>, already_public: 0, missing_listing: 0 };
  const privates = await db.collection(PRIVATE_COLLECTION).get();
  for (const priv of privates.docs) {
    stats.private_records++;
    const listingRef = db.collection('listings').doc(priv.id);
    const listing = await listingRef.get();
    if (!listing.exists) { stats.missing_listing++; continue; }
    const data = listing.data() ?? {};
    const privData = priv.data();
    const back: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(privData)) {
      if (field === 'migratedAt' || field === 'createdAt' || field === 'migrated_from') continue;
      if (data[field] === undefined) back[field] = value;
    }
    const from = privData.migrated_from as { pipeline_stage?: string; decision_reason?: string | null } | undefined;
    const stageBack = !keepStage && from?.pipeline_stage
      && data.pipeline_stage === 'rejected' && data.decision_reason === STALE_REASON;
    if (stageBack) {
      back.pipeline_stage = from!.pipeline_stage;
      back.decision_reason = from!.decision_reason ?? FieldValue.delete();
    }
    if (!Object.keys(back).length) { stats.already_public++; continue; }
    if (execute) await listingRef.update(back);
    stats.restored++;
    if (stageBack) {
      stats.stage_restored++;
      stats.stage_restored_by_stage[from!.pipeline_stage!] = (stats.stage_restored_by_stage[from!.pipeline_stage!] ?? 0) + 1;
    }
  }
  return stats;
}
