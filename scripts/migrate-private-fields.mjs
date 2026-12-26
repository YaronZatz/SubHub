// Moves the full post text, phone numbers and poster identifiers of existing
// listings out of the public `listings` documents into `listing_private`
// (server only). Logic and tests: lib/privateFields.ts, tests/firestore-rules.
//
// Dry run is the default: it only reads and prints what would move.
//
//   npm run migrate-private-fields -- --project <id>                    (dry run)
//   npm run migrate-private-fields -- --project <id> --execute          (moves)
//   npm run migrate-private-fields -- --project <id> --ids a,b,c [--execute]  (only these listings)
//   npm run migrate-private-fields -- --project <id> --restore [--keep-stage] [--execute]
//   npm run migrate-private-fields -- --project <id> --restore --allowlist-only [--execute]
//
// What is private: every field not on the public allowlist (lib/listingFields.ts).
// The first run moved post text, phone numbers and poster identifiers; running it
// again after the allowlist was added moves the remaining internal fields and
// shortens `type` / `decision_reason`, drops profile-picture images and removes
// copied text inside maps, keeping the old values in listing_private.
//
// Credentials: --project <id> uses your gcloud login (short-lived tokens from
// `gcloud auth print-access-token`, refreshed as needed; nothing is stored), so no
// key file is needed. A service account key also works: --key <path> or
// GOOGLE_APPLICATION_CREDENTIALS; keep it outside the repository.
//
// Listings at a stage a Cloud Function watches (pending_extraction ... titled) would
// restart that stage on any write, e.g. a Gemini extraction. The same single write
// that removes their private fields marks them pipeline_stage 'rejected',
// decision_reason 'stale_unprocessed'; the previous values go to
// listing_private.migrated_from.
//
// --restore --allowlist-only undoes only the allowlist step: it copies back what that
// step moved and changed, never post text, phone numbers or poster identifiers,
// and leaves every pipeline stage as it is.
//
// --restore copies the private fields back onto the public listings and puts back
// the stage of listings marked 'stale_unprocessed' (rollback; the private records
// stay). Restoring 'pending_extraction' restarts extraction (a Gemini call per
// listing); --keep-stage restores the fields only. Dry run unless --execute.
//
// For each listing it copies the fields to listing_private/{id}, reads the copy
// back and compares, and only then deletes the public fields, guarded by the
// listing's update time. A listing changed mid-run is skipped and reported; run
// the script again. Running it again on migrated listings changes nothing.
//
// Run it after the new functions are deployed (they write listing_private and
// read it for older listings), so no listing is created the old way afterwards.

import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { execSync } from 'node:child_process';
import { getFirestore } from 'firebase-admin/firestore';
import { migrateAll, migrateIds, restoreAll } from '../lib/privateFields.ts';

const args = process.argv.slice(2);
const sorted = o => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const execute = args.includes('--execute');

const keyPath = opt('key') ?? process.env.GOOGLE_APPLICATION_CREDENTIALS;
const projectArg = opt('project');
let db, projectId;
if (projectArg) {
  projectId = projectArg;
  // Tokens from the gcloud login of whoever runs the script, never printed.
  // firebase-admin's Firestore only takes a key or ADC, so use the underlying client.
  const { Firestore } = await import('@google-cloud/firestore');
  const { OAuth2Client } = await import('google-auth-library');
  const token = () => ({
    access_token: execSync('gcloud auth print-access-token', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(),
    expiry_date: Date.now() + 30 * 60_000,
  });
  const authClient = new OAuth2Client();
  authClient.setCredentials(token());
  authClient.refreshHandler = async () => token();
  db = new Firestore({ projectId, authClient });
} else if (keyPath) {
  const key = JSON.parse(readFileSync(keyPath, 'utf8'));
  projectId = key.project_id;
  db = getFirestore(initializeApp({ credential: cert(key) }));
} else {
  console.error('Give --project <id> (your gcloud login) or --key <path>.');
  process.exit(2);
}
console.log(`Project: ${projectId}. ${execute ? 'EXECUTE: listings will change.' : 'Dry run: nothing will change.'}`);

if (args.includes('--restore')) {
  const keepStage = args.includes('--keep-stage');
  const allowlistOnly = args.includes('--allowlist-only');
  const r = await restoreAll(db, { execute, keepStage, allowlistOnly });
  console.log(`Private records: ${r.private_records}`);
  console.log(`${execute ? 'Restored' : 'Would restore'} to public listings: ${r.restored}`);
  console.log(`  of which stage ${execute ? 'restored' : 'would be restored'}: ${r.stage_restored} ${JSON.stringify(r.stage_restored_by_stage)}${keepStage ? ' (--keep-stage: stages left as they are)' : ''}`);
  if (r.stage_restored_by_stage.pending_extraction) console.log('  Note: listings put back at pending_extraction restart extraction (a Gemini call each).');
  console.log(`Already public: ${r.already_public}. Listing no longer exists: ${r.missing_listing}`);
  console.log('Fields:', JSON.stringify(sorted(r.fields)));
  if (allowlistOnly) console.log('(--allowlist-only: post text, phone numbers and poster identifiers stay private; stages untouched)');
  if (!execute) console.log('\nAdd --execute to copy them back.');
  process.exit(0);
}

const attention = [];
const onListing = (id, outcome, fields) => {
  if (outcome === 'skipped_changed' || outcome === 'failed_verify') attention.push(`${id}: ${outcome} (${fields.join(', ')})`);
};
const idsArg = opt('ids');
if (idsArg !== undefined && !idsArg.trim()) { console.error('--ids needs a comma-separated list of listing IDs.'); process.exit(2); }
const stats = idsArg
  ? await migrateIds(db, idsArg.split(','), { execute, onListing })
  : await migrateAll(db, { execute, onListing });
if (idsArg) console.log(`Only the listed IDs: ${idsArg.split(',').filter(Boolean).length} given, ${stats.missing} not found.`);

console.log(`\nListings checked: ${stats.listings}`);
console.log(`Already clean: ${stats.clean}`);
console.log(execute ? `Moved: ${stats.moved}` : `Would change: ${stats.would_move}`);
console.log(`  of which at a watched stage, ${execute ? 'marked' : 'to be marked'} rejected (stale_unprocessed): ${stats.stale} ${JSON.stringify(stats.stale_by_stage)}`);
console.log(`  of those, with no private fields to move: ${stats.stale_without_fields}`);
console.log(`  owners' own listings that change: ${stats.owned_changed}`);
console.log('Fields (moved, or changed in place):', JSON.stringify(sorted(stats.fields)));
if (attention.length) {
  console.log(`\nNeeds another run (${attention.length}):`);
  for (const line of attention) console.log(`   ${line}`);
}
if (!execute) console.log('\nAdd --execute to move them.');
process.exit(stats.failed_verify ? 1 : 0);
