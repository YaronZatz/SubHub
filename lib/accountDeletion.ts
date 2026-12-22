import type { Firestore } from 'firebase-admin/firestore';

// Everything SubHub stores for a signed-in user. Used by the Facebook deletion
// callback (app/api/facebook/data-deletion) and by scripts/delete-user-data.mjs
// for requests that arrive by email. Keep this list in step with the privacy policy.

/** Collections holding a user's data, and the field that names the user. */
export const USER_DATA = [
  { collection: 'listings', field: 'ownerId' },        // listings the user posted
  { collection: 'saved_listings', field: 'userId' },   // saved listings
  { collection: 'alert_requests', field: 'userId' },   // alerts early list (saved searches)
] as const;

/** Photos of a posted listing live under this Storage prefix (app/api/listings). */
export const listingPhotoPrefix = (listingId: string) => `listings/${listingId}/`;

/** The part of a Storage bucket this module uses (firebase-admin's Bucket satisfies it). */
export interface PhotoBucket {
  getFiles(options: { prefix: string }): Promise<[unknown[], ...unknown[]]>;
  deleteFiles(options: { prefix: string }): Promise<unknown>;
}

export type AccountDataCounts = Record<string, number>;

async function idsWhere(db: Firestore, collection: string, field: string, value: string): Promise<string[]> {
  const snap = await db.collection(collection).where(field, '==', value).select().get();
  return snap.docs.map(d => d.id);
}

/** Deletes every document in `collection` whose `field` equals `value`, 400 per batch. */
async function deleteWhere(db: Firestore, collection: string, field: string, value: string): Promise<number> {
  let deleted = 0;
  for (;;) {
    const snap = await db.collection(collection).where(field, '==', value).limit(400).get();
    if (snap.empty) return deleted;
    const batch = db.batch();
    snap.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    deleted += snap.size;
    if (snap.size < 400) return deleted;
  }
}

/** Read only: how much SubHub holds for a user, per collection, plus listing photos when a bucket is given. */
export async function countAccountData(db: Firestore, uid: string, bucket?: PhotoBucket): Promise<AccountDataCounts> {
  const counts: AccountDataCounts = {};
  for (const { collection, field } of USER_DATA) {
    const ids = await idsWhere(db, collection, field, uid);
    counts[collection] = ids.length;
    if (collection === 'listings' && bucket) {
      let photos = 0;
      for (const id of ids) photos += (await bucket.getFiles({ prefix: listingPhotoPrefix(id) }))[0].length;
      counts.listing_photos = photos;
    }
  }
  return counts;
}

/**
 * Deletes everything SubHub stores for a user (not the Auth account): posted
 * listings and, when a bucket is given, their photos; saved listings; alert requests.
 * Photos go first, so a failure leaves the listing in place and the request can be retried.
 * Returns what was removed per collection.
 */
export async function deleteAccountData(db: Firestore, uid: string, bucket?: PhotoBucket): Promise<AccountDataCounts> {
  const counts: AccountDataCounts = {};
  const listingIds = await idsWhere(db, 'listings', 'ownerId', uid);
  if (bucket) {
    for (const id of listingIds) await bucket.deleteFiles({ prefix: listingPhotoPrefix(id) });
    counts.listing_photo_folders = listingIds.length;
  }
  // Server-only records of those listings (see lib/privateFields.ts), if any.
  let privates = 0;
  for (const id of listingIds) {
    const ref = db.collection('listing_private').doc(id);
    if ((await ref.get()).exists) { await ref.delete(); privates++; }
  }
  counts.listing_private = privates;
  for (const { collection, field } of USER_DATA) {
    counts[collection] = await deleteWhere(db, collection, field, uid);
  }
  return counts;
}
