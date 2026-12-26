// Removes for good the listings that their owners deleted before deleting really
// deleted (an older version only set status 'deleted', so they stayed public).
// For each one it deletes the photos, the server-only copy, other users' saved
// entries for it and the listing (lib/accountDeletion.ts deleteListing).
//
// Dry run is the default: it only reads and prints counts.
//
//   npm run cleanup-deleted-listings -- --project <id>             (dry run)
//   npm run cleanup-deleted-listings -- --project <id> --execute   (deletes)
//
// Credentials: --project <id> uses your gcloud login (short-lived tokens from
// `gcloud auth print-access-token`; nothing is stored). A service account key also
// works: --key <path>; keep it outside the repository.
//
// Prints listing IDs, ages and counts only: no owner IDs, no listing text.
// Only listings with an owner are touched; a collected listing marked deleted
// (none are expected) is reported and left alone.
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { deleteListing, isValidUid, listingPhotoPrefix } from '../lib/accountDeletion.ts';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const execute = args.includes('--execute');
const projectArg = opt('project');
const keyPath = opt('key');

let db, bucket, projectId;
if (projectArg) {
  projectId = projectArg;
  const { Firestore } = await import('@google-cloud/firestore');
  const { Storage } = await import('@google-cloud/storage');
  const { OAuth2Client } = await import('google-auth-library');
  const token = () => ({
    access_token: execSync('gcloud auth print-access-token', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(),
    expiry_date: Date.now() + 30 * 60_000,
  });
  const authClient = new OAuth2Client();
  authClient.setCredentials(token());
  authClient.refreshHandler = async () => token();
  db = new Firestore({ projectId, authClient });
  bucket = new Storage({ projectId, authClient }).bucket(`${projectId}.firebasestorage.app`);
} else if (keyPath) {
  const { initializeApp, cert } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const { getStorage } = await import('firebase-admin/storage');
  const key = JSON.parse(readFileSync(keyPath, 'utf8'));
  projectId = key.project_id;
  const app = initializeApp({ credential: cert(key), storageBucket: `${projectId}.firebasestorage.app` });
  db = getFirestore(app);
  bucket = getStorage(app).bucket();
} else {
  console.error('Give --project <id> (your gcloud login) or --key <path>.');
  process.exit(2);
}
console.log(`Project: ${projectId}. ${execute ? 'EXECUTE: listings will be deleted.' : 'Dry run: nothing will change.'}`);

const snap = await db.collection('listings').where('status', '==', 'deleted').get();
console.log(`Listings marked deleted: ${snap.size}`);
let done = 0, skipped = 0;
for (const doc of snap.docs) {
  const data = doc.data();
  const owned = isValidUid(data.ownerId);
  const ageDays = typeof data.deleted_at === 'number' ? Math.floor((Date.now() - data.deleted_at) / 86_400_000) : null;
  const [files] = await bucket.getFiles({ prefix: listingPhotoPrefix(doc.id) });
  const priv = (await db.collection('listing_private').doc(doc.id).get()).exists;
  const saved = (await db.collection('saved_listings').where('listingId', '==', doc.id).count().get()).data().count;
  console.log(`  ${doc.id}: ${owned ? 'owner listing' : 'NO OWNER, left alone'}, deleted ${ageDays ?? '?'} days ago, photos ${files.length}, private copy ${priv ? 'yes' : 'no'}, saved by others ${saved}`);
  if (!owned) { skipped++; continue; }
  if (execute) { await deleteListing(db, doc.id, bucket); done++; }
}
console.log(execute ? `Deleted: ${done}. Left alone: ${skipped}.` : `Would delete: ${snap.size - skipped}. Would leave alone: ${skipped}. Add --execute to delete.`);
