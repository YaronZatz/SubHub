import type { Firestore } from 'firebase-admin/firestore';

/** Collections holding a user's data, and the field that names the user. */
export const USER_DATA = [
  { collection: 'listings', field: 'ownerId' },        // listings the user posted
  { collection: 'saved_listings', field: 'userId' },   // saved listings
  { collection: 'alert_requests', field: 'userId' },   // alerts early list (saved searches)
] as const;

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

/**
 * Deletes everything SubHub stores for a user in Firestore (not the Auth account).
 * Returns the number of documents removed per collection.
 */
export async function deleteAccountData(db: Firestore, uid: string): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const { collection, field } of USER_DATA) {
    counts[collection] = await deleteWhere(db, collection, field, uid);
  }
  return counts;
}
