// Deletion requests that arrive by email: SubHub accounts, and Facebook posts we
// list (from people without an account). Also an audit of past account requests.
// Accounts use the same code as the Facebook deletion callback (lib/accountDeletion.ts);
// posts use lib/postRemoval.ts.
//
// Dry run is the default: it only reads and prints counts. Nothing is deleted
// unless you add --execute.
//
//   npm run delete-user-data -- --email person@example.com            (dry run)
//   npm run delete-user-data -- --uid <firebase uid>                   (dry run)
//   npm run delete-user-data -- --email person@example.com --execute   (deletes)
//   npm run delete-user-data -- --post <facebook post link>            (dry run)
//   npm run delete-user-data -- --listing <listing id>                 (dry run)
//   npm run delete-user-data -- --audit                                (read only)
//
// --execute deletes the user's posted listings and their photos, saved listings,
// alert requests, then the sign-in account, and records the request in
// data_deletion_requests (source "email", no email address stored).
//
// --post / --listing with --execute first adds the post's IDs and links (hashed)
// to the removed_posts blocklist, then deletes the listing and its private record,
// the stored raw posts (including reposts merged into it), source links, Gemini
// and geocoding call records and the photos. The filter stage rejects a blocked
// post if a later scrape finds it again.
//
// --audit lists earlier deletion requests whose user still has data, and user
// IDs that still own data but no longer have a sign-in account. Before the
// 2026-12-22 fix the Facebook callback deleted only the sign-in account.
//
// Credentials: a service account key for the project, given with --key <path>
// or GOOGLE_APPLICATION_CREDENTIALS. Never commit the key.

import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';
import { USER_DATA, countAccountData, deleteAccountData } from '../lib/accountDeletion.ts';
import { findPostRecords, deletePostRecords } from '../lib/postRemoval.ts';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const flag = name => args.includes(`--${name}`);

const keyPath = opt('key') ?? process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath) {
  console.error('Give a service account key with --key <path> or GOOGLE_APPLICATION_CREDENTIALS.');
  process.exit(2);
}
const key = JSON.parse(readFileSync(keyPath, 'utf8'));
const app = initializeApp({ credential: cert(key), storageBucket: `${key.project_id}.firebasestorage.app` });
const db = getFirestore(app);
const auth = getAuth(app);
const bucket = getStorage(app).bucket();
console.log(`Project: ${key.project_id}`);

const show = counts => Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(', ');
const hasData = counts => USER_DATA.some(({ collection }) => counts[collection] > 0);

async function userExists(uid) {
  try { await auth.getUser(uid); return true; } catch (e) { if (e.code === 'auth/user-not-found') return false; throw e; }
}

async function audit() {
  console.log('Read only. Nothing is changed.\n');
  console.log('1. Earlier deletion requests whose user still has data');
  const requests = await db.collection('data_deletion_requests').get();
  let flagged = 0;
  for (const doc of requests.docs) {
    const r = doc.data();
    const when = r.requestedAt?.toDate?.().toISOString().slice(0, 10) ?? '?';
    if (r.kind === 'facebook_post') continue;
    if (!r.firebaseUid || r.firebaseUid === 'not_found') {
      if (r.status !== 'completed') console.log(`   ${doc.id} (${when}): status ${r.status}, no user ID recorded; check by hand`);
      continue;
    }
    const counts = await countAccountData(db, r.firebaseUid, bucket);
    if (hasData(counts) || r.status !== 'completed') {
      flagged++;
      console.log(`   ${doc.id} (${when}) status ${r.status}, user ${r.firebaseUid}: ${show(counts)}`);
    }
  }
  console.log(`   ${requests.size} requests checked, ${flagged} need follow-up.\n`);

  console.log('2. User IDs that own data but have no sign-in account');
  const owners = new Map();
  for (const { collection, field } of USER_DATA) {
    const snap = await db.collection(collection).select(field).get();
    for (const d of snap.docs) {
      const uid = d.get(field);
      if (typeof uid === 'string' && uid) owners.set(uid, (owners.get(uid) ?? 0) + 1);
    }
  }
  let orphans = 0;
  for (const uid of owners.keys()) {
    if (!(await userExists(uid))) {
      orphans++;
      console.log(`   ${uid}: ${show(await countAccountData(db, uid, bucket))}`);
    }
  }
  console.log(`   ${owners.size} user IDs checked, ${orphans} without an account.`);
  console.log('\nTo remove what is listed, run this script with --uid <id>, check the dry run, then add --execute.');
}

async function removePost() {
  const sourceUrl = opt('post');
  const listingId = opt('listing');
  const found = await findPostRecords(db, { sourceUrl, listingId }, bucket);
  console.log(`Records for ${sourceUrl ?? `listing ${listingId}`}:`);
  for (const [k, v] of Object.entries(found)) console.log(`   ${k}: ${Array.isArray(v) ? `${v.length}${v.length ? ` (${v.join(', ')})` : ''}` : v}`);
  if (!found.listings.length && !found.raw_posts.length) {
    console.log('Nothing found. Links are stored as Apify gives them; try the listing ID from the SubHub page (/listing/<id>).');
    return;
  }
  if (!flag('execute')) {
    console.log('\nDry run: nothing was deleted. Add --execute to delete all of the above.');
    return;
  }
  await deletePostRecords(db, found, bucket);
  await db.collection('data_deletion_requests').doc(randomUUID()).set({
    source: 'email',
    kind: 'facebook_post',
    listingIds: found.listings,
    status: 'completed',
    requestedAt: FieldValue.serverTimestamp(),
    completedAt: FieldValue.serverTimestamp(),
  });
  console.log(`Deleted, and ${found.block_keys.length} blocklist keys added so later scrapes skip this post.`);
}

async function deleteOne() {
  const email = opt('email');
  let uid = opt('uid');
  if (!email && !uid) {
    console.error('Give --email <address> or --uid <firebase uid>, or --audit.');
    process.exit(2);
  }
  let accountExists = false;
  if (email) {
    try { uid = (await auth.getUserByEmail(email)).uid; accountExists = true; }
    catch (e) { if (e.code !== 'auth/user-not-found') throw e; console.log('No sign-in account uses that email address.'); return; }
  } else {
    accountExists = await userExists(uid);
  }

  const counts = await countAccountData(db, uid, bucket);
  console.log(`User ${uid}: sign-in account ${accountExists ? 'exists' : 'not found'}; ${show(counts)}`);
  if (!flag('execute')) {
    console.log('\nDry run: nothing was deleted. Add --execute to delete all of the above.');
    return;
  }

  const deleted = await deleteAccountData(db, uid, bucket);
  if (accountExists) await auth.deleteUser(uid);
  await db.collection('data_deletion_requests').doc(randomUUID()).set({
    source: 'email',
    firebaseUid: uid,
    status: 'completed',
    deleted,
    authDeleted: accountExists,
    requestedAt: FieldValue.serverTimestamp(),
    completedAt: FieldValue.serverTimestamp(),
  });
  console.log(`Deleted: ${show(deleted)}${accountExists ? ', sign-in account' : ''}.`);
}

await (flag('audit') ? audit() : opt('post') || opt('listing') ? removePost() : deleteOne());
process.exit(0);
