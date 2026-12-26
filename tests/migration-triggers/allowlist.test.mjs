/**
 * The public-field allowlist (lib/listingFields.ts) with the real pipeline triggers.
 *
 * Runs after triggers.test.mjs in the same Functions + Firestore emulators
 * (npm run test:migration-triggers). Starts from an empty database.
 *
 * 1. The pipeline itself writes through the allowlist: a listing run from geocode to
 *    publish, and a new post through dedupe, end up with only allowlisted public
 *    fields; the rest is in listing_private. (The functions call Google with fake
 *    keys, which fail; that path is what runs here: no pin, fallback titles.)
 * 2. The migration (second step) moves every other field, shortens type and
 *    decision_reason, removes copied text inside maps and profile-picture images,
 *    and starts no stage: no later writes, no Gemini or geocoding call.
 * 3. --restore --allowlist-only undoes that step only: never post text or phones.
 * 4. scripts/check-public-fields.mjs passes on the result and fails before.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { migrateIds, restoreAll, PRIVATE_COLLECTION } from '../../lib/privateFields.ts';
import { isPublicField, PRIVATE_NESTED } from '../../lib/listingFields.ts';

const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-subhub';
const HUB = `http://${process.env.FIREBASE_EMULATOR_HUB}`;
const db = getFirestore(initializeApp({ projectId: PROJECT }, 'allowlist'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const listing = (id) => db.collection('listings').doc(id);
const priv = async (id) => (await db.collection(PRIVATE_COLLECTION).doc(id).get()).data() ?? {};
const count = async (c) => (await db.collection(c).count().get()).data().count;

async function triggers(on) {
  const res = await fetch(`${HUB}/functions/${on ? 'enable' : 'disable'}BackgroundTriggers`, { method: 'PUT' });
  assert.equal(res.status, 200);
}
async function waitFor(fn, ms = 30000) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(500); }
}
function assertOnlyPublic(id, data) {
  const owned = typeof data.ownerId === 'string' && data.ownerId.length > 0;
  for (const k of Object.keys(data)) assert.ok(isPublicField(k, owned), `${id}: ${k} is public but not on the allowlist`);
  for (const [map, sub] of PRIVATE_NESTED) assert.equal(data[map]?.[sub], undefined, `${id}: ${map}.${sub}`);
}
function runCheck() {
  try {
    execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings=ExperimentalWarning', 'scripts/check-public-fields.mjs', '--project', PROJECT], { stdio: 'pipe' });
    return 0;
  } catch (e) { return e.status; }
}

const FB_IMG = 'https://scontent.xx.fbcdn.net/v/photo.jpg';
const WA_IMG = 'https://pps.whatsapp.net/v/profile.jpg';
const now = Date.now();

before(async () => {
  await triggers(false);
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });

  // Older listings, as they are in production after the first migration.
  await listing('al-published').set({
    status: 'active', pipeline_stage: 'published', createdAt: now, ai_summary: 'A sunny flat.', city: 'Tel Aviv', price: 5000,
    type: 'Entire place, call me at 050-1234567 📍', property_type: 'entire',
    decision_reason: 'street: extraction_confidence=street, location_type=GEOMETRIC_CENTER',
    extraction_notes: 'Mentions street; contact dana.example@example.com', group_name: 'Sublets TLV', canonical_post_id: 'raw-1',
    landmarks: ['the big park'], language_detected: 'he', street_number: '12', geocode_city: 'Tel Aviv', published_at: now,
    parsedRooms: { bedrooms: 2, rawRoomText: '2 rooms near the park' },
    parsedDates: { startDate: '2027-01-01', rawDateText: 'from January, call Dana' },
    parsedAmenities: { wifi: true, other: ['sea view from my balcony'] },
    images: [FB_IMG], images_cdn: [FB_IMG, WA_IMG],
  });
  await db.collection(PRIVATE_COLLECTION).doc('al-published').set({ original_text: 'Full post, call 050-1234567', phone_numbers: ['+972501234567'], migratedAt: now });
  await listing('al-owned').set({
    status: 'active', ownerId: 'user-1', originalText: 'My own description', authorName: 'Owner', createdAt: now, price: 4000,
    amenities: { wifi: true }, photoCount: 0, extraction_notes: 'internal', deleted_at: now,
  });
  await listing('al-rejected').set({ status: 'pending', pipeline_stage: 'rejected', createdAt: now, decision_reason: 'no_location: the post says near the beach' });
  await listing('al-clean').set({ status: 'active', pipeline_stage: 'published', createdAt: now, ai_summary: 'Clean.', type: 'Studio' });

  // A listing the pipeline is about to geocode: its internal fields are already private.
  await listing('al-pipeline').set({ status: 'pending', pipeline_stage: 'geocode_soon', createdAt: now, city: 'Tel Aviv', street: 'Dizengoff', images_cdn: [] });
  await db.collection(PRIVATE_COLLECTION).doc('al-pipeline').set({ original_text: 'Room on Dizengoff', extraction_confidence: 'street', language_detected: 'he', street_number: '5' });
  await triggers(true);
});

test('the pipeline writes through the allowlist: geocode → score → title → publish', async () => {
  await listing('al-pipeline').update({ pipeline_stage: 'extracted' });
  const stage = await waitFor(async () => ((await listing('al-pipeline').get()).get('pipeline_stage') === 'published') && 'published', 60000);
  assert.equal(stage, 'published', 'the listing went all the way through');
  const pub = (await listing('al-pipeline').get()).data();
  assertOnlyPublic('al-pipeline', pub);
  assert.equal(pub.decision_reason, 'geocoding failed', 'a code only');
  assert.ok(pub.titles_by_lang?.en, 'fallback title written');
  const p = await priv('al-pipeline');
  assert.equal(p.decision_detail, 'geocoding failed: no coordinates available');
  assert.ok(typeof p.published_at === 'number', 'published_at is private');
  assert.ok('geocode_location_type' in p, 'geocode results are private');
  assert.equal(p.language_detected, 'he', 'private fields written earlier are kept');
});

test('the pipeline writes through the allowlist: a new post through dedupe', async () => {
  await db.collection('raw_posts').doc('al-raw').set({
    pipeline_stage: 'filtered', text: 'A room for rent in Florentin, 3000 a month, call 052-0000000', text_hash: 'hash-al-raw',
    author_id: '', phone_numbers: ['+972520000000'], photo_urls: [FB_IMG], source_url: 'https://www.facebook.com/groups/1/permalink/2/', group_name: 'Sublets TLV',
  });
  const id = await waitFor(async () => (await db.collection('raw_posts').doc('al-raw').get()).get('created_listing_id'));
  assert.ok(id, 'dedupe created a listing');
  // Extraction runs next and fails on the fake key, which rejects the listing.
  const reason = await waitFor(async () => (await listing(id).get()).get('decision_reason'));
  assert.equal(reason, 'gemini_error');
  const pub = (await listing(id).get()).data();
  assertOnlyPublic(id, pub);
  const p = await priv(id);
  assert.equal(p.group_name, 'Sublets TLV');
  assert.equal(p.canonical_post_id, 'al-raw');
  assert.equal(typeof p.original_text, 'string');
});

let afterMigration = {};
test('check script fails before the migration', () => {
  assert.equal(runCheck(), 1);
});

test('migration pilot: allowlist only, safer values, old values kept, nothing starts', async () => {
  const ids = ['al-published', 'al-owned', 'al-rejected', 'al-clean'];
  const gem = await count('gemini_calls'), geo = await count('geocoding_calls');
  const outcomes = {};
  const dry = await migrateIds(db, ids, { execute: false, onListing: (id, o, f) => { outcomes[id] = `${o} ${f.join(',')}`; } });
  assert.equal(dry.would_move, 3, JSON.stringify(outcomes));
  assert.equal(dry.clean, 1);
  const stats = await migrateIds(db, ids, { execute: true });
  assert.equal(stats.moved, 3);
  assert.equal(stats.failed_verify + stats.skipped_changed, 0);
  for (const id of ids) {
    const s = await listing(id).get();
    afterMigration[id] = s.updateTime.toMillis();
    assertOnlyPublic(id, s.data());
  }
  const pub = (await listing('al-published').get()).data();
  assert.equal(pub.type, 'Entire Place');
  assert.equal(pub.decision_reason, 'street');
  assert.deepEqual(pub.parsedRooms, { bedrooms: 2 });
  assert.deepEqual(pub.parsedAmenities, { wifi: true });
  assert.deepEqual(pub.images_cdn, [FB_IMG]);
  assert.equal(pub.ai_summary, 'A sunny flat.');
  const p = await priv('al-published');
  assert.equal(p.extraction_notes, 'Mentions street; contact dana.example@example.com');
  assert.equal(p.public_before.type, 'Entire place, call me at 050-1234567 📍');
  assert.deepEqual(p.public_before.images_cdn, [FB_IMG, WA_IMG]);
  assert.equal(p.public_before.parsedDates.rawDateText, 'from January, call Dana');
  assert.ok(p.moved_fields.includes('group_name'));
  assert.equal(p.original_text, 'Full post, call 050-1234567', 'the first migration\'s copy is untouched');
  const owned = (await listing('al-owned').get()).data();
  assert.equal(owned.originalText, 'My own description');
  assert.equal(owned.authorName, 'Owner');
  assert.equal(owned.extraction_notes, undefined);
  assert.equal((await listing('al-rejected').get()).get('decision_reason'), 'no_location');

  await sleep(10000);
  for (const [id, t] of Object.entries(afterMigration)) assert.equal((await listing(id).get()).updateTime.toMillis(), t, `${id} written again`);
  assert.equal(await count('gemini_calls'), gem, 'no Gemini call');
  assert.equal(await count('geocoding_calls'), geo, 'no geocoding call');
});

test('check script passes after the migration', () => {
  assert.equal(runCheck(), 0);
});

test('a second run changes nothing', async () => {
  const stats = await migrateIds(db, Object.keys(afterMigration), { execute: true });
  assert.equal(stats.moved + stats.skipped_changed + stats.failed_verify, 0);
});

test('restore --allowlist-only: undoes this step only, never post text or phones', async () => {
  const r = await restoreAll(db, { execute: true, allowlistOnly: true });
  assert.ok(r.restored >= 3);
  const pub = (await listing('al-published').get()).data();
  assert.equal(pub.type, 'Entire place, call me at 050-1234567 📍');
  assert.equal(pub.extraction_notes, 'Mentions street; contact dana.example@example.com');
  assert.deepEqual(pub.images_cdn, [FB_IMG, WA_IMG]);
  assert.equal(pub.original_text, undefined, 'post text stays private');
  assert.equal(pub.phone_numbers, undefined, 'phone numbers stay private');
  assert.equal(pub.pipeline_stage, 'published');
  assert.equal((await listing('al-rejected').get()).get('decision_reason'), 'no_location: the post says near the beach');
  // Pipeline-written private data is not a migration's to restore.
  assert.equal((await listing('al-pipeline').get()).get('published_at'), undefined);
  const again = await restoreAll(db, { execute: false, allowlistOnly: true });
  assert.equal(again.restored, 0, 'restoring twice changes nothing');
  // And the migration can be applied again.
  const re = await migrateIds(db, ['al-published', 'al-owned', 'al-rejected'], { execute: true });
  assert.equal(re.moved, 3);
  assert.equal(runCheck(), 0);
});
