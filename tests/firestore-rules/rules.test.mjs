// Firestore rules for alert_requests, a full save through services/alertsService.ts,
// and account deletion through lib/accountDeletion.ts.
// Run with `npm run test:rules` (Firestore emulator, demo project, never touches real data).
// Needs the Firebase CLI and Java 11+ on PATH.
import { initializeApp } from 'firebase/app';
import {
  getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, deleteDoc,
  collection, serverTimestamp, query, where,
} from 'firebase/firestore';

const PROJECT = 'demo-subhub';
const HOST = '127.0.0.1';
const PORT = 8080;
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

let n = 0;
function client(uid) {
  const db = getFirestore(initializeApp({ projectId: PROJECT, apiKey: 'demo' }, `client-${uid ?? 'anon'}-${n++}`));
  connectFirestoreEmulator(db, HOST, PORT, uid ? { mockUserToken: { user_id: uid, sub: uid } } : undefined);
  return db;
}
async function allowed(name, p) {
  try { await p; check(name, true); } catch (e) { check(name, false, e.code || e.message); }
}
async function denied(name, p) {
  try { await p; check(name, false, 'was allowed'); } catch (e) { check(name, e.code === 'permission-denied', e.code); }
}
const request = (uid, extra = {}) => ({
  userId: uid, city: 'tel-aviv', area: null, type: null, minPrice: null, maxPrice: 6000,
  startDate: '2027-01-10', endDate: null, minRooms: null, query: null, language: 'en',
  createdAt: serverTimestamp(), ...extra,
});

const alice = client('alice');
const bob = client('bob');
const anon = client(null);
const aliceDoc = doc(alice, 'alert_requests', 'alice_abc123');

console.log('-- Rules --');
await allowed('own create', setDoc(aliceDoc, request('alice')));
await allowed('own read', getDoc(aliceDoc));
await allowed('own update (same id again)', setDoc(aliceDoc, request('alice', { maxPrice: 5000 })));
await denied("read another user's doc", getDoc(doc(bob, 'alert_requests', 'alice_abc123')));
await denied("overwrite another user's doc", setDoc(doc(bob, 'alert_requests', 'alice_abc123'), request('bob')));
await denied('write a doc claiming another userId', setDoc(doc(bob, 'alert_requests', 'bob_x1'), request('alice')));
await denied("write under another user's id prefix", setDoc(doc(bob, 'alert_requests', 'alice_zz9'), request('bob')));
await denied("delete another user's doc", deleteDoc(doc(bob, 'alert_requests', 'alice_abc123')));
await denied('signed-out create', setDoc(doc(anon, 'alert_requests', 'anon_x1'), request('anon')));
await denied('signed-out read', getDoc(doc(anon, 'alert_requests', 'alice_abc123')));
await denied('extra field', setDoc(doc(alice, 'alert_requests', 'alice_ext1'), request('alice', { email: 'x@example.com' })));
await denied('query over 200 characters', setDoc(doc(alice, 'alert_requests', 'alice_long1'), request('alice', { query: 'a'.repeat(201) })));
await allowed('query of exactly 200 characters', setDoc(doc(alice, 'alert_requests', 'alice_long2'), request('alice', { query: 'a'.repeat(200) })));
await denied('client-chosen createdAt', setDoc(doc(alice, 'alert_requests', 'alice_ts1'), request('alice', { createdAt: 123 })));
await denied('listing the whole collection', getDocs(collection(alice, 'alert_requests')));
await allowed('own delete', deleteDoc(doc(alice, 'alert_requests', 'alice_long2')));

console.log('-- Full signed-in save through services/alertsService.ts --');
globalThis.__TEST_UID = 'carol';
const { alertsService } = await import('../../services/alertsService.ts');
const { db: carolDb } = await import('./firebase-mock.mjs');
const criteria = {
  city: 'tel-aviv', area: 'florentin', type: 'Entire Place', minPrice: null, maxPrice: 7000,
  startDate: '2027-02-01', endDate: '2027-03-01', minRooms: 2, query: 'balcony',
};
await allowed('first save', alertsService.requestAlert('carol', criteria, 'en'));
await allowed('same search again (different language)', alertsService.requestAlert('carol', criteria, 'he'));
await allowed('a different search', alertsService.requestAlert('carol', { ...criteria, maxPrice: 9000 }, 'en'));

// Count with the emulator's admin bypass ("Bearer owner"), since users cannot list.
const res = await fetch(
  `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/alert_requests?pageSize=100`,
  { headers: { Authorization: 'Bearer owner' } },
);
const docs = (await res.json()).documents ?? [];
const carol = docs.filter(d => d.name.includes('/carol_'));
check('two docs after three saves (asking twice updates one doc)', carol.length === 2, `count=${carol.length}`);
const first = carol.find(d => d.fields.maxPrice?.integerValue === '7000');
check('repeat save updated the first doc (language now he)', first?.fields.language?.stringValue === 'he');
check('stored fields match the search', first?.fields.area?.stringValue === 'florentin'
  && first?.fields.query?.stringValue === 'balcony' && first?.fields.userId?.stringValue === 'carol');
check('no email stored on any doc', docs.every(d => !('email' in d.fields)));
const own = await getDoc(doc(carolDb, 'alert_requests', first?.name.split('/').pop() ?? 'missing'));
check('carol can read her saved search', own.exists());

console.log('-- Saved listings --');
await allowed('own saved listing create', setDoc(doc(alice, 'saved_listings', 'alice_l9'), { userId: 'alice', listingId: 'l9', savedAt: serverTimestamp() }));
await allowed('list own saved listings', getDocs(query(collection(alice, 'saved_listings'), where('userId', '==', 'alice'))));
await denied("list everyone's saved listings", getDocs(collection(bob, 'saved_listings')));
await denied("list another user's saved listings", getDocs(query(collection(bob, 'saved_listings'), where('userId', '==', 'alice'))));
await denied('signed-out list of saved listings', getDocs(collection(anon, 'saved_listings')));

console.log('-- Account deletion through lib/accountDeletion.ts (admin SDK) --');
const { initializeApp: initAdmin } = await import('firebase-admin/app');
const { getFirestore: adminFirestore } = await import('firebase-admin/firestore');
const { deleteAccountData } = await import('../../lib/accountDeletion.ts');
const admin = adminFirestore(initAdmin({ projectId: PROJECT }, 'admin'));
for (const uid of ['dave', 'erin']) {
  await admin.doc(`listings/${uid}_post`).set({ ownerId: uid, title: 'x' });
  await admin.doc(`saved_listings/${uid}_l1`).set({ userId: uid, listingId: 'l1' });
  await admin.doc(`alert_requests/${uid}_a1`).set({ userId: uid, city: 'tel-aviv' });
  await admin.doc(`alert_requests/${uid}_a2`).set({ userId: uid, city: 'haifa' });
}
const { countAccountData } = await import('../../lib/accountDeletion.ts');
// Stand-in for the Storage bucket: records which photo folders are listed and deleted.
const photoFolders = { 'listings/dave_post/': 3, 'listings/erin_post/': 2 };
const deletedPrefixes = [];
const bucket = {
  getFiles: async ({ prefix }) => [Array(photoFolders[prefix] ?? 0).fill({})],
  deleteFiles: async ({ prefix }) => { deletedPrefixes.push(prefix); },
};
const dry = await countAccountData(admin, 'dave', bucket);
check('dry run counts without deleting',
  dry.listings === 1 && dry.saved_listings === 1 && dry.alert_requests === 2 && dry.listing_photos === 3
  && deletedPrefixes.length === 0 && (await admin.doc('listings/dave_post').get()).exists, JSON.stringify(dry));
const counts = await deleteAccountData(admin, 'dave', bucket);
check('deletes the user\'s listings, saved listings and alert requests',
  counts.listings === 1 && counts.saved_listings === 1 && counts.alert_requests === 2, JSON.stringify(counts));
check('deletes only the user\'s listing photos',
  deletedPrefixes.length === 1 && deletedPrefixes[0] === 'listings/dave_post/', JSON.stringify(deletedPrefixes));
const left = async (col, field, uid) => (await admin.collection(col).where(field, '==', uid).get()).size;
check('nothing of the deleted user remains',
  (await left('listings', 'ownerId', 'dave')) + (await left('saved_listings', 'userId', 'dave')) + (await left('alert_requests', 'userId', 'dave')) === 0);
check('other users keep their data',
  (await left('listings', 'ownerId', 'erin')) === 1 && (await left('saved_listings', 'userId', 'erin')) === 1 && (await left('alert_requests', 'userId', 'erin')) === 2);

console.log('-- Removing a listed Facebook post through lib/postRemoval.ts (admin SDK) --');
const { findPostRecords, deletePostRecords } = await import('../../lib/postRemoval.ts');
const URL_A = 'https://www.facebook.com/groups/1/posts/111';
const URL_B = 'https://www.facebook.com/groups/1/posts/222';
for (const [id, url] of [['LA', URL_A], ['LB', URL_B]]) {
  await admin.doc(`listings/${id}`).set({ source_url: url, canonical_post_id: `raw_${id}` });
  await admin.doc(`listing_private/${id}`).set({ original_text: 'text', phone_numbers: ['+972500000000'], author_id: '' });
  await admin.doc(`raw_posts/raw_${id}`).set({ apify_id: `raw_${id}`, source_url: url, created_listing_id: id });
  await admin.doc(`listing_sources/src_${id}`).set({ listing_id: id, raw_post_id: `raw_${id}` });
  await admin.doc(`gemini_calls/gem_${id}`).set({ listing_id: id, input: 'text' });
  await admin.doc(`geocoding_calls/geo_${id}`).set({ listing_id: id, query: 'street' });
}
// A repost of A in another group, merged into listing LA by the dedupe stage.
await admin.doc('raw_posts/raw_LA_dup').set({ source_url: 'https://www.facebook.com/groups/2/posts/333', canonical_listing_id: 'LA' });
const postPhotos = { 'listings/LA/': 4, 'listings/LB/': 1 };
const postDeleted = [];
const postBucket = {
  getFiles: async ({ prefix }) => [Array(postPhotos[prefix] ?? 0).fill({})],
  deleteFiles: async ({ prefix }) => { postDeleted.push(prefix); },
};
const found = await findPostRecords(admin, { sourceUrl: URL_A }, postBucket);
check('finds every record of the post, including reposts merged into it',
  found.listings.join() === 'LA' && found.raw_posts.sort().join() === 'raw_LA,raw_LA_dup'
  && found.listing_sources.join() === 'src_LA' && found.gemini_calls.join() === 'gem_LA'
  && found.geocoding_calls.join() === 'geo_LA' && found.listing_private.join() === 'LA'
  && found.listing_photos === 4 && found.block_keys.length === 4 && postDeleted.length === 0,
  JSON.stringify(found));
check('lookup by listing ID finds the same records',
  JSON.stringify(await findPostRecords(admin, { listingId: 'LA' }, postBucket)) === JSON.stringify(found));
await deletePostRecords(admin, found, postBucket);
const gone = await Promise.all(['listings/LA', 'listing_private/LA', 'raw_posts/raw_LA', 'raw_posts/raw_LA_dup', 'listing_sources/src_LA', 'gemini_calls/gem_LA', 'geocoding_calls/geo_LA'].map(p => admin.doc(p).get()));
check('removes the post, its stored copies, processing records and photos',
  gone.every(d => !d.exists) && postDeleted.join() === 'listings/LA/', JSON.stringify(postDeleted));
const kept = await Promise.all(['listings/LB', 'listing_private/LB', 'raw_posts/raw_LB', 'gemini_calls/gem_LB'].map(p => admin.doc(p).get()));
check('other posts are untouched', kept.every(d => d.exists));

console.log('-- Removed posts stay removed (blocklist, checked by the filter stage) --');
const { isBlockedPost } = await import('../../webhook/src/blocklist.ts');
const appKeys = await import('../../lib/blocklist.ts');
const fnKeys = await import('../../webhook/src/blocklist.ts');
const sample = { postId: '987654321', url: 'https://m.facebook.com/groups/1/posts/111/?ref=share#x' };
check('app and pipeline compute the same blocklist keys',
  JSON.stringify(appKeys.blockKeys(sample)) === JSON.stringify(fnKeys.blockKeys(sample)));
const blockDocs = await admin.collection('removed_posts').get();
check('the blocklist holds only hashes and a time, no link, text or name',
  blockDocs.size === 4 && blockDocs.docs.every(d => /^[0-9a-f]{64}$/.test(d.id) && JSON.stringify(Object.keys(d.data())) === '["addedAt"]'));
check('a re-scrape of the removed post is blocked (same Apify ID)',
  await isBlockedPost(admin, 'raw_LA', { apify_id: 'raw_LA', source_url: 'https://example.com/other' }));
check('a re-scrape of the removed post is blocked (same link, written differently)',
  await isBlockedPost(admin, 'new_id', { apify_id: 'new_id', source_url: 'https://m.facebook.com/groups/1/posts/111/?ref=feed' }));
check('the merged repost is blocked too',
  await isBlockedPost(admin, 'x', { apify_id: 'x', source_url: 'https://www.facebook.com/groups/2/posts/333' }));
check('other posts are not blocked',
  !(await isBlockedPost(admin, 'raw_LB', { apify_id: 'raw_LB', source_url: URL_B })));
await denied('visitors cannot read the blocklist', getDocs(collection(anon, 'removed_posts')));
await denied('signed-in users cannot read the blocklist', getDocs(collection(alice, 'removed_posts')));

console.log('-- Private post data is server only --');
await admin.doc('listings/PUB1').set({ source_url: 'https://www.facebook.com/groups/9/posts/1', ai_summary: 'Two rooms', status: 'active' });
await admin.doc('listing_private/PUB1').set({ original_text: 'Call 050-000-0000', phone_numbers: ['+972500000000'], author_id: 'Dana' });
await admin.doc('raw_posts/RAW1').set({ text: 'Call 050-000-0000', phone_numbers: ['+972500000000'] });
await allowed('visitors can read a public listing', getDoc(doc(anon, 'listings', 'PUB1')));
await denied('visitors cannot read private post data', getDoc(doc(anon, 'listing_private', 'PUB1')));
await denied('visitors cannot list private post data', getDocs(collection(anon, 'listing_private')));
await denied('signed-in users cannot read private post data', getDoc(doc(alice, 'listing_private', 'PUB1')));
await denied('signed-in users cannot write private post data', setDoc(doc(alice, 'listing_private', 'PUB1'), { original_text: 'x' }));
await denied('visitors cannot read stored raw posts', getDoc(doc(anon, 'raw_posts', 'RAW1')));
await denied('signed-in users cannot list stored raw posts', getDocs(collection(alice, 'raw_posts')));
const { postTextFor } = await import('../../webhook/src/privateFields.ts');
check('the pipeline reads post text from the private record',
  (await postTextFor(admin, 'PUB1', { original_text: 'old public copy' })) === 'Call 050-000-0000');
check('...and from the public record of listings created before the migration',
  (await postTextFor(admin, 'NOPRIV', { original_text: 'legacy text' })) === 'legacy text');

console.log('-- Migration of existing listings (lib/privateFields.ts) --');
const { migrateAll, migrateListing } = await import('../../lib/privateFields.ts');
// Start from a clean listings collection so the counts below are exact.
for (const d of (await admin.collection('listings').get()).docs) await d.ref.delete();
for (const d of (await admin.collection('listing_private').get()).docs) await d.ref.delete();
await admin.doc('listings/M1').set({ source_url: 'u1', original_text: 'Call 050-111-1111', phone_numbers: ['+972501111111'], author_id: 'Dana', ai_summary: 's', createdAt: 1700000000000 });
await admin.doc('listings/M2').set({ sourceUrl: 'u2', originalText: 'Legacy text, Yossi 052-222-2222', authorName: 'Yossi', postID: 'p2' });
await admin.doc('listings/M3').set({ ownerId: 'owner1', originalText: 'My own description', authorName: 'Owner Name', original_text: 'pipeline copy' });
await admin.doc('listings/M4').set({ source_url: 'u4', ai_summary: 'already clean' });
const before = JSON.stringify((await admin.collection('listings').get()).docs.map(d => d.data()));
const dryStats = await migrateAll(admin, { execute: false, pageSize: 2 });
check('dry run counts what would move and changes nothing',
  dryStats.listings === 4 && dryStats.would_move === 3 && dryStats.clean === 1
  && JSON.stringify((await admin.collection('listings').get()).docs.map(d => d.data())) === before
  && (await admin.collection('listing_private').get()).empty, JSON.stringify(dryStats));
const runStats = await migrateAll(admin, { execute: true, pageSize: 2 });
check('migration moves the private fields of 3 listings', runStats.moved === 3 && runStats.clean === 1, JSON.stringify(runStats));
const m1 = (await admin.doc('listings/M1').get()).data();
const p1 = (await admin.doc('listing_private/M1').get()).data();
check('collected post: text, phones and author now private, public fields gone',
  !('original_text' in m1) && !('phone_numbers' in m1) && !('author_id' in m1) && m1.ai_summary === 's'
  && p1.original_text === 'Call 050-111-1111' && p1.phone_numbers[0] === '+972501111111' && p1.author_id === 'Dana' && p1.createdAt === 1700000000000);
const m2 = (await admin.doc('listings/M2').get()).data();
// Public fields are an allowlist (lib/listingFields.ts), so the Facebook post ID moves too.
const p2 = (await admin.doc('listing_private/M2').get()).data();
check('older collected post: legacy text, poster name and post ID now private',
  !('originalText' in m2) && !('authorName' in m2) && !('postID' in m2)
  && p2.authorName === 'Yossi' && p2.postID === 'p2');
const m3 = (await admin.doc('listings/M3').get()).data();
check("posted listing: the owner's own description and display name stay public, the pipeline copy moves",
  m3.originalText === 'My own description' && m3.authorName === 'Owner Name' && !('original_text' in m3));
const visitorView = (await getDoc(doc(anon, 'listings', 'M1'))).data();
check('a visitor reading the migrated listing gets no private field',
  !['original_text', 'phone_numbers', 'author_id', 'originalText', 'authorName'].some(f => f in visitorView), JSON.stringify(Object.keys(visitorView)));
const again = await migrateAll(admin, { execute: true });
check('running it twice changes nothing', again.moved === 0 && again.clean === 4, JSON.stringify(again));
// A listing that changes between read and delete keeps its public fields until the next run.
await admin.doc('listings/M5').set({ source_url: 'u5', original_text: 'text five', phone_numbers: [] });
const stale = await admin.doc('listings/M5').get();
await admin.doc('listings/M5').update({ pipeline_stage: 'extracted' });
const raced = await migrateListing(admin, stale, true);
check('a listing changed during migration is not modified, and is reported',
  raced.outcome === 'skipped_changed' && (await admin.doc('listings/M5').get()).data().original_text === 'text five');
const retried = await migrateListing(admin, await admin.doc('listings/M5').get(), true);
check('...and moves on the next run', retried.outcome === 'moved' && !('original_text' in (await admin.doc('listings/M5').get()).data()));

console.log('-- Migration rollback (--restore) --');
const { restoreAll } = await import('../../lib/privateFields.ts');
const dryRestore = await restoreAll(admin, { execute: false });
check('restore dry run changes nothing', dryRestore.restored === 4 && !('original_text' in (await admin.doc('listings/M1').get()).data()), JSON.stringify(dryRestore));
const restored = await restoreAll(admin, { execute: true });
const r1 = (await admin.doc('listings/M1').get()).data();
const r3 = (await admin.doc('listings/M3').get()).data();
check('restore puts the fields back on the public listings as they were',
  restored.restored === 4 && r1.original_text === 'Call 050-111-1111' && r1.phone_numbers[0] === '+972501111111' && r1.author_id === 'Dana'
  && (await admin.doc('listings/M2').get()).data().authorName === 'Yossi'
  && r3.original_text === 'pipeline copy' && r3.originalText === 'My own description' && !('migratedAt' in r1), JSON.stringify(restored));
check('restore twice changes nothing', (await restoreAll(admin, { execute: true })).restored === 0);

const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
