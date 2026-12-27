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
  name?: string;
  getFiles(options: { prefix: string }): Promise<[unknown[], ...unknown[]]>;
  deleteFiles(options: { prefix: string }): Promise<unknown>;
}

export type AccountDataCounts = Record<string, number>;

/** The object path of a link into `bucketName`, for both public and Firebase download links. */
function storagePath(url: unknown, bucketName: string): string | null {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    if (u.hostname === 'storage.googleapis.com') {
      const [b, ...rest] = u.pathname.slice(1).split('/');
      return b === bucketName ? decodeURIComponent(rest.join('/')) : null;
    }
    if (u.hostname === 'firebasestorage.googleapis.com') {
      const m = u.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      return m && decodeURIComponent(m[1]) === bucketName ? decodeURIComponent(m[2]) : null;
    }
  } catch { /* not a link */ }
  return null;
}

/**
 * Storage folders holding a listing's photos: listings/{id}/, plus the folder its
 * image links point to in our bucket. Older posted listings stored photos under
 * listings/user_<uid>_<time>/ rather than their ID. Only one-level folders under
 * listings/ are ever returned.
 */
export function photoFolders(listingId: string, images: unknown, bucketName?: string): string[] {
  const folders = new Set([listingPhotoPrefix(listingId)]);
  if (bucketName && Array.isArray(images)) {
    for (const url of images) {
      const path = storagePath(url, bucketName);
      if (!path?.startsWith('listings/')) continue;
      const dir = path.slice(0, path.lastIndexOf('/') + 1);
      if (dir.split('/').length === 3 && dir !== 'listings//') folders.add(dir);
    }
  }
  return [...folders];
}

/**
 * A user ID as Firebase Auth issues it: a string of 1 to 128 characters with no
 * slash and no surrounding spaces. Every query here matches on equality with the ID,
 * so an empty or blank ID would match records whose owner field is empty. Collected
 * listings have an empty author_id, which is why deletion never selects by it.
 */
export function isValidUid(uid: unknown): uid is string {
  return typeof uid === 'string' && uid.length > 0 && uid.length <= 128 && uid.trim() === uid && !uid.includes('/');
}

/** Facebook user IDs in a verified signed_request are strings of digits. */
export function isFacebookUserId(id: unknown): id is string {
  return typeof id === 'string' && /^[0-9]{1,32}$/.test(id);
}

function assertUid(uid: unknown): asserts uid is string {
  if (!isValidUid(uid)) throw new Error('Refusing to touch account data: invalid user ID');
}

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

/** A Firestore document ID: a non-empty string of at most 1,500 bytes with no slash, not "." or "..". */
export function isValidDocId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && Buffer.byteLength(id) <= 1500
    && !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id);
}

/**
 * Deletes one posted listing for good: its photos in Storage, its server-only copy
 * (listing_private/{id}), other users' saved entries for it (so their saved count
 * stays right) and the listing itself. The listing goes last, so a failure part way
 * leaves it in place and the delete can be retried. Keeps no record.
 */
export async function deleteListing(db: Firestore, listingId: string, bucket?: PhotoBucket): Promise<void> {
  if (!isValidDocId(listingId)) throw new Error('Refusing to delete: invalid listing ID');
  if (bucket) {
    const images = (await db.collection('listings').doc(listingId).get()).get('images');
    for (const prefix of photoFolders(listingId, images, bucket.name)) await bucket.deleteFiles({ prefix });
  }
  await db.collection('listing_private').doc(listingId).delete();
  await deleteWhere(db, 'saved_listings', 'listingId', listingId);
  await db.collection('listings').doc(listingId).delete();
}

/** Read only: how much SubHub holds for a user, per collection, plus listing photos when a bucket is given. */
export async function countAccountData(db: Firestore, uid: string, bucket?: PhotoBucket): Promise<AccountDataCounts> {
  assertUid(uid);
  const counts: AccountDataCounts = {};
  for (const { collection, field } of USER_DATA) {
    const ids = await idsWhere(db, collection, field, uid);
    counts[collection] = ids.length;
    if (collection === 'listings' && bucket) {
      let photos = 0;
      for (const id of ids) {
        const images = (await db.collection('listings').doc(id).get()).get('images');
        for (const prefix of photoFolders(id, images, bucket.name)) photos += (await bucket.getFiles({ prefix }))[0].length;
      }
      counts.listing_photos = photos;
    }
  }
  return counts;
}

/**
 * Deletes everything SubHub stores for a user (not the Auth account): posted
 * listings and, when a bucket is given, their photos; saved listings; alert requests.
 * Photos go first, so a failure leaves the listing in place and the request can be retried.
 * Returns what was removed per collection. Throws before any read or write if the
 * ID is not a valid user ID (see isValidUid), so nothing is deleted.
 */
export async function deleteAccountData(db: Firestore, uid: string, bucket?: PhotoBucket): Promise<AccountDataCounts> {
  assertUid(uid);
  const counts: AccountDataCounts = {};
  const owned = await db.collection('listings').where('ownerId', '==', uid).select('images').get();
  const listingIds = owned.docs.map(d => d.id);
  if (bucket) {
    let folders = 0;
    for (const d of owned.docs) {
      for (const prefix of photoFolders(d.id, d.get('images'), bucket.name)) { await bucket.deleteFiles({ prefix }); folders++; }
    }
    counts.listing_photo_folders = folders;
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
