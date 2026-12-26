/**
 * The private-fields migration with the real pipeline triggers running.
 *
 * Runs the deployed Cloud Functions code (webhook/lib) in the Functions emulator
 * next to the Firestore emulator, then runs lib/privateFields.ts against it, and
 * checks that no migrated listing makes any pipeline stage do work: no stage write
 * after the migration's own write, no Gemini or geocoding call logged.
 *
 *   npm run test:migration-triggers
 *
 * Controls prove the triggers are live: a plain write to a pending_extraction
 * listing does start extraction.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { migrateAll, migrateIds, restoreAll, PRIVATE_COLLECTION, STALE_REASON } from '../../lib/privateFields.ts';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_EMULATOR_HUB) {
  throw new Error('Run through `npm run test:migration-triggers` (Functions and Firestore emulators).');
}
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-subhub';
const HUB = `http://${process.env.FIREBASE_EMULATOR_HUB}`;
const db = getFirestore(initializeApp({ projectId: PROJECT }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const listing = (id) => db.collection('listings').doc(id);

async function triggers(on) {
  const res = await fetch(`${HUB}/functions/${on ? 'enable' : 'disable'}BackgroundTriggers`, { method: 'PUT' });
  assert.equal(res.status, 200, `could not ${on ? 'enable' : 'disable'} triggers`);
}
async function waitFor(fn, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(500); }
}
async function count(collection) {
  return (await db.collection(collection).count().get()).data().count;
}
const PRIVATE = { original_text: 'Room for rent, call 050-0000000', phone_numbers: ['+972500000000'], author_id: 'Poster Name' };

before(async () => {
  await triggers(false);
  const now = Date.now();
  await listing('stuck-with-fields').set({ status: 'pending', pipeline_stage: 'pending_extraction', createdAt: now, ...PRIVATE });
  await listing('stuck-no-fields').set({ status: 'pending', pipeline_stage: 'pending_extraction', createdAt: now });
  await listing('published').set({ status: 'active', pipeline_stage: 'published', createdAt: now, ai_summary: 'A room.', ...PRIVATE, originalText: 'legacy copy' });
  await listing('rejected').set({ status: 'pending', pipeline_stage: 'rejected', decision_reason: 'no_location: x', createdAt: now, ...PRIVATE });
  await listing('owned').set({ status: 'active', ownerId: 'user-1', originalText: 'My own description', authorName: 'Owner', createdAt: now });
  await listing('pilot-stuck').set({ status: 'pending', pipeline_stage: 'pending_extraction', createdAt: now, ...PRIVATE });
  await listing('pilot-published').set({ status: 'active', pipeline_stage: 'published', createdAt: now, ai_summary: 'A flat.', ...PRIVATE });
  await listing('pilot-owned').set({ status: 'active', ownerId: 'user-2', originalText: 'My flat', authorName: 'Owner 2', original_text: 'My flat', createdAt: now });
  await triggers(true);
});

test('control: with triggers live, a plain write to a stuck listing starts extraction', async () => {
  await listing('control-no-text').set({ status: 'pending', pipeline_stage: 'pending_extraction', createdAt: Date.now() });
  const reason = await waitFor(async () => (await listing('control-no-text').get()).get('decision_reason'));
  assert.equal(reason, 'no_text', 'extractStage ran and rejected the listing');
  await listing('control-no-text').delete();
});

test('pilot: --ids changes only the listed listings, and starts nothing', async () => {
  const others = ['stuck-with-fields', 'stuck-no-fields', 'published', 'rejected', 'owned'];
  const before = Object.fromEntries(await Promise.all(others.map(async (id) => [id, (await listing(id).get()).updateTime.toMillis()])));
  const dry = await migrateIds(db, ['pilot-stuck', 'pilot-published', 'pilot-owned', 'no-such-listing'], { execute: false });
  assert.equal(dry.would_move, 3);
  assert.equal(dry.missing, 1);
  const stats = await migrateIds(db, ['pilot-stuck', 'pilot-published', 'pilot-owned', 'no-such-listing'], { execute: true });
  assert.equal(stats.moved, 3);
  assert.equal(stats.stale, 1);
  assert.equal(stats.owned_changed, 1);
  assert.equal(stats.missing, 1);
  const owned = (await listing('pilot-owned').get()).data();
  assert.equal(owned.original_text, undefined, 'the pipeline copy moves');
  assert.equal(owned.originalText, 'My flat', "the owner's own description stays public");
  assert.equal((await listing('pilot-stuck').get()).get('decision_reason'), STALE_REASON);
  await sleep(8000);
  for (const id of others) assert.equal((await listing(id).get()).updateTime.toMillis(), before[id], `${id} must not change in a pilot`);
  assert.equal(await count('gemini_calls'), 0);
});

let afterMigration = {};
test('migration: one write per listing; stuck listings marked rejected, private fields moved', async () => {
  const stats = await migrateAll(db, { execute: true, pageSize: 2 });
  assert.equal(stats.moved, 4);
  assert.equal(stats.stale, 2);
  assert.equal(stats.stale_without_fields, 1);
  assert.deepEqual(stats.stale_by_stage, { pending_extraction: 2 });
  assert.equal(stats.clean, 4, 'the owned listing keeps its own description; the 3 pilot listings are already done');
  for (const id of ['stuck-with-fields', 'stuck-no-fields', 'published', 'rejected', 'owned']) {
    const s = await listing(id).get();
    afterMigration[id] = s.updateTime.toMillis();
  }
  const stuck = (await listing('stuck-with-fields').get()).data();
  assert.equal(stuck.pipeline_stage, 'rejected');
  assert.equal(stuck.decision_reason, STALE_REASON);
  for (const f of Object.keys(PRIVATE)) assert.equal(stuck[f], undefined, f);
  const priv = (await db.collection(PRIVATE_COLLECTION).doc('stuck-with-fields').get()).data();
  assert.equal(priv.original_text, PRIVATE.original_text);
  assert.deepEqual(priv.migrated_from, { pipeline_stage: 'pending_extraction', decision_reason: null });
  const rejected = (await listing('rejected').get()).data();
  assert.equal(rejected.decision_reason, 'no_location', 'already rejected listings keep their reason code (the detail is private)');
  assert.equal((await db.collection(PRIVATE_COLLECTION).doc('rejected').get()).get('public_before').decision_reason, 'no_location: x');
});

test('no migrated listing made any stage do work', async () => {
  await sleep(10000); // give every trigger time to run
  for (const [id, t] of Object.entries(afterMigration)) {
    const s = await listing(id).get();
    assert.equal(s.updateTime.toMillis(), t, `${id} was written again after the migration`);
  }
  assert.equal((await listing('stuck-with-fields').get()).get('decision_reason'), STALE_REASON);
  assert.equal(await count('gemini_calls'), 0, 'no Gemini call');
  assert.equal(await count('geocoding_calls'), 0, 'no geocoding call');
});

test('a second run changes nothing', async () => {
  const stats = await migrateAll(db, { execute: true });
  assert.equal(stats.moved + stats.would_move + stats.skipped_changed + stats.failed_verify, 0);
  await sleep(3000);
  for (const [id, t] of Object.entries(afterMigration)) assert.equal((await listing(id).get()).updateTime.toMillis(), t, id);
});

test('restore --keep-stage: fields come back, listings stay rejected, no stage runs', async () => {
  const dry = await restoreAll(db, { execute: false, keepStage: true });
  assert.equal(dry.stage_restored, 0);
  const r = await restoreAll(db, { execute: true, keepStage: true });
  assert.equal(r.restored, 6, 'every listing with moved fields gets them back (3 + the 3 pilot listings)');
  await sleep(6000);
  const stuck = (await listing('stuck-with-fields').get()).data();
  assert.equal(stuck.original_text, PRIVATE.original_text);
  assert.equal(stuck.pipeline_stage, 'rejected');
  assert.equal(await count('gemini_calls'), 0);
});

test('full restore: previous stage comes back, which restarts extraction as documented', async () => {
  // Keep this test away from Gemini: drop the text so restarted extraction stops at no_text.
  await triggers(false);
  const { FieldValue } = await import('firebase-admin/firestore');
  for (const id of ['stuck-with-fields', 'pilot-stuck']) {
    await listing(id).update({ original_text: FieldValue.delete() });
    await db.collection(PRIVATE_COLLECTION).doc(id).update({ original_text: FieldValue.delete() });
  }
  await triggers(true);

  const dry = await restoreAll(db, { execute: false });
  assert.equal(dry.stage_restored, 3);
  assert.deepEqual(dry.stage_restored_by_stage, { pending_extraction: 3 });
  const r = await restoreAll(db, { execute: true });
  assert.equal(r.stage_restored, 3);
  // Neither listing has text now: restarted extraction rejects both as no_text, without Gemini.
  for (const id of ['stuck-no-fields', 'stuck-with-fields', 'pilot-stuck']) {
    const reason = await waitFor(async () => {
      const r = (await listing(id).get()).get('decision_reason');
      return r && r !== STALE_REASON ? r : null;
    });
    assert.equal(reason, 'no_text', id);
  }
  assert.equal(await count('gemini_calls'), 0);
  const again = await restoreAll(db, { execute: false });
  assert.equal(again.stage_restored, 0, 'restoring twice changes nothing');
});
