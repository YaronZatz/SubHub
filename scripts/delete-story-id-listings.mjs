// Deletes the collected listings whose document ID is a Facebook story ID
// (base64 of "S:_I<poster id>:<post id>"). An early version of the pipeline used
// that as the listing ID, so the poster's Facebook ID can be read from the ID of
// a public document. The pipeline and owner posts now use auto-generated IDs.
//
// For each one it deletes the photos, the server-only copy, users' saved entries
// (lib/accountDeletion.ts deleteListing), the listing_sources rows that point to
// it, and with --with-raw-posts also the stored raw posts it came from.
// Owners' listings are never touched.
//
// Dry run is the default: it only reads and prints counts.
//
//   npm run delete-story-id-listings -- --project <id>                                (dry run)
//   npm run delete-story-id-listings -- --project <id> --execute                      (deletes)
//   npm run delete-story-id-listings -- --project <id> --execute --with-raw-posts     (also raw posts)
//
// Credentials: --project <id> uses your gcloud login (short-lived tokens from
// `gcloud auth print-access-token`; nothing is stored). A service account key also
// works: --key <path>; keep it outside the repository.
//
// Prints counts only: never listing IDs (they contain poster IDs), text or names.
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { deleteListing, photoFolders } from '../lib/accountDeletion.ts';
import { isOwned } from '../lib/listingFields.ts';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const execute = args.includes('--execute');
const withRaw = args.includes('--with-raw-posts');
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
console.log(`Project: ${projectId}. ${execute ? `EXECUTE: listings will be deleted${withRaw ? ', with their raw posts' : ''}.` : 'Dry run: nothing will change.'}`);

/** The poster and post IDs a story-ID listing ID encodes, or null for any other ID. */
export function storyIdParts(id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(id)) return null;
  const m = Buffer.from(id, 'base64').toString('utf8').match(/^S:_I(\d+):(?:VK:)?(\d+)$/);
  return m ? { poster: m[1], post: m[2] } : null;
}

const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const all = await db.collection('listings').get();
const story = all.docs.filter(d => storyIdParts(d.id));
const owned = story.filter(d => isOwned(d.data()));
const targets = story.filter(d => !isOwned(d.data()));
const ids = targets.map(d => d.id);
const cutoff = Date.now() - 60 * 86_400_000;
const shown = targets.filter(d => d.get('status') === 'active' && typeof d.get('createdAt') === 'number' && d.get('createdAt') > cutoff).length;
console.log(`Listings: ${all.size}. With a story ID: ${story.length} (owners' listings, left alone: ${owned.length}). To delete: ${targets.length}.`);
console.log(`Distinct poster IDs in them: ${new Set(targets.map(d => storyIdParts(d.id).poster)).size}. Shown in the site's lists and map today: ${shown}.`);

let photos = 0, priv = 0, saved = 0;
const savedUsers = new Set();
for (const d of targets) for (const prefix of photoFolders(d.id, d.get('images'), bucket.name)) photos += (await bucket.getFiles({ prefix }))[0].length;
for (const part of chunks(ids, 100)) for (const s of await db.getAll(...part.map(id => db.collection('listing_private').doc(id)))) if (s.exists) priv++;
for (const part of chunks(ids, 30)) for (const s of (await db.collection('saved_listings').where('listingId', 'in', part).get()).docs) { saved++; savedUsers.add(s.get('userId')); }
const sources = [];
for (const part of chunks(ids, 30)) sources.push(...(await db.collection('listing_sources').where('listing_id', 'in', part).select().get()).docs.map(d => d.ref));
const raw = new Map();
for (const part of chunks(ids, 30)) for (const s of (await db.collection('raw_posts').where('created_listing_id', 'in', part).select().get()).docs) raw.set(s.id, s.ref);
const postKeys = [...new Set(targets.flatMap(d => [d.id, storyIdParts(d.id).post]))];
for (const part of chunks(postKeys, 100)) for (const s of await db.getAll(...part.map(k => db.collection('raw_posts').doc(k)))) if (s.exists) raw.set(s.id, s.ref);
console.log(`Photos in Storage: ${photos}. Private copies: ${priv}. Saved entries: ${saved} (users: ${savedUsers.size}). listing_sources rows: ${sources.length}. Raw posts: ${raw.size}${withRaw ? '' : ' (kept; add --with-raw-posts to delete them too)'}.`);

if (!execute) { console.log('Add --execute to delete.'); process.exit(0); }
let done = 0, failed = 0;
for (const d of targets) {
  try { await deleteListing(db, d.id, bucket); done++; } catch (e) { failed++; console.error(`  a delete failed: ${e.message}`); if (failed >= 5) { console.error('Stopping after 5 failures.'); break; } }
  if (done % 100 === 0) console.log(`  deleted ${done}/${targets.length}`);
}
if (failed) { console.log(`Deleted listings: ${done}. Failed: ${failed}. Sources and raw posts left for a rerun.`); process.exit(1); }
for (const part of chunks(sources, 400)) { const b = db.batch(); part.forEach(r => b.delete(r)); await b.commit(); }
if (withRaw) for (const part of chunks([...raw.values()], 400)) { const b = db.batch(); part.forEach(r => b.delete(r)); await b.commit(); }
console.log(`Deleted listings: ${done}. listing_sources rows deleted: ${sources.length}. Raw posts deleted: ${withRaw ? raw.size : 0}.`);
process.exit(0);
