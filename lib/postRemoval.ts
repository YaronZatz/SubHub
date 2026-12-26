import type { Firestore } from 'firebase-admin/firestore';
import { listingPhotoPrefix, type PhotoBucket } from './accountDeletion.ts';
import { PRIVATE_COLLECTION } from './privateFields.ts';
import { BLOCKLIST_COLLECTION, blockKeys } from './blocklist.ts';

// Removal of a Facebook post we list, at the request of the person who posted it
// (no SubHub account needed). Covers everything the ingestion pipeline keeps about
// the post: the listing and its private record (post text, phone numbers, author),
// the stored raw posts, the source links, the Gemini and geocoding call records
// (which hold the post text and location) and the photos. Then the post's IDs and
// links go on the removed_posts blocklist so a later scrape cannot bring it back.
// Used by scripts/delete-user-data.mjs --post. Keep in step with the privacy policy.

export interface PostRecords {
  listings: string[];
  listing_private: string[];
  raw_posts: string[];
  listing_sources: string[];
  gemini_calls: string[];
  geocoding_calls: string[];
  listing_photos: number;
  /** Hashed post IDs and links to add to the blocklist. */
  block_keys: string[];
}

async function ids(db: Firestore, collection: string, field: string, value: string): Promise<string[]> {
  return (await db.collection(collection).where(field, '==', value).select().get()).docs.map(d => d.id);
}

const unique = (a: string[]) => [...new Set(a)];

/** Read only: finds every record kept for a post, by its Facebook link or by listing ID. */
export async function findPostRecords(
  db: Firestore,
  target: { sourceUrl?: string; listingId?: string },
  bucket?: PhotoBucket,
): Promise<PostRecords> {
  let listings: string[] = [];
  let rawPosts: string[] = [];
  const urls: string[] = [];
  const postIds: string[] = [];
  if (target.sourceUrl) {
    urls.push(target.sourceUrl);
    listings = await ids(db, 'listings', 'source_url', target.sourceUrl);
    rawPosts = await ids(db, 'raw_posts', 'source_url', target.sourceUrl);
  }
  if (target.listingId && (await db.doc(`listings/${target.listingId}`).get()).exists) {
    listings.push(target.listingId);
  }
  listings = unique(listings);

  const sources: string[] = [];
  const privates: string[] = [];
  const gemini: string[] = [];
  const geocoding: string[] = [];
  let photos = 0;
  for (const id of listings) {
    // Post IDs are private (lib/listingFields.ts): read the listing with its private record.
    const priv = await db.doc(`${PRIVATE_COLLECTION}/${id}`).get();
    const listing = { ...((await db.doc(`listings/${id}`).get()).data() ?? {}), ...(priv.data() ?? {}) };
    for (const f of ['source_url', 'sourceUrl']) if (typeof listing[f] === 'string') urls.push(listing[f]);
    for (const f of ['canonical_post_id', 'postID', 'id']) if (typeof listing[f] === 'string') postIds.push(listing[f]);
    if (priv.exists) privates.push(id);

    const linked = await db.collection('listing_sources').where('listing_id', '==', id).get();
    for (const d of linked.docs) {
      sources.push(d.id);
      const raw = d.get('raw_post_id');
      if (typeof raw === 'string' && raw) rawPosts.push(raw);
    }
    rawPosts.push(...await ids(db, 'raw_posts', 'created_listing_id', id));
    rawPosts.push(...await ids(db, 'raw_posts', 'canonical_listing_id', id));
    gemini.push(...await ids(db, 'gemini_calls', 'listing_id', id));
    geocoding.push(...await ids(db, 'geocoding_calls', 'listing_id', id));
    if (bucket) photos += (await bucket.getFiles({ prefix: listingPhotoPrefix(id) }))[0].length;
  }
  rawPosts = unique(rawPosts);
  for (const id of rawPosts) {
    postIds.push(id);
    const raw = (await db.doc(`raw_posts/${id}`).get()).data() ?? {};
    if (typeof raw.apify_id === 'string') postIds.push(raw.apify_id);
    if (typeof raw.source_url === 'string') urls.push(raw.source_url);
  }

  const keys = unique([
    ...unique(postIds).flatMap(postId => blockKeys({ postId })),
    ...unique(urls).flatMap(url => blockKeys({ url })),
  ]);
  return {
    listings,
    listing_private: privates,
    raw_posts: rawPosts,
    listing_sources: unique(sources),
    gemini_calls: unique(gemini),
    geocoding_calls: unique(geocoding),
    listing_photos: photos,
    block_keys: keys,
  };
}

/**
 * Blocks the post, then deletes what findPostRecords found. Blocking comes first
 * so a scrape running at the same time cannot re-add it; photos go before
 * documents so a failure can be retried.
 */
export async function deletePostRecords(db: Firestore, found: PostRecords, bucket?: PhotoBucket): Promise<void> {
  const now = Date.now();
  for (let i = 0; i < found.block_keys.length; i += 400) {
    const batch = db.batch();
    // Nothing but the time: the key is a hash, so the blocklist holds no link, text or name.
    found.block_keys.slice(i, i + 400).forEach(k => batch.set(db.doc(`${BLOCKLIST_COLLECTION}/${k}`), { addedAt: now }));
    await batch.commit();
  }
  if (bucket) for (const id of found.listings) await bucket.deleteFiles({ prefix: listingPhotoPrefix(id) });
  const refs = [
    ...found.gemini_calls.map(id => db.doc(`gemini_calls/${id}`)),
    ...found.geocoding_calls.map(id => db.doc(`geocoding_calls/${id}`)),
    ...found.listing_sources.map(id => db.doc(`listing_sources/${id}`)),
    ...found.raw_posts.map(id => db.doc(`raw_posts/${id}`)),
    ...found.listing_private.map(id => db.doc(`${PRIVATE_COLLECTION}/${id}`)),
    ...found.listings.map(id => db.doc(`listings/${id}`)),
  ];
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    refs.slice(i, i + 400).forEach(ref => batch.delete(ref));
    await batch.commit();
  }
}
