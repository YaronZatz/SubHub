// Moves the full post text, phone numbers and poster identifiers of existing
// listings out of the public `listings` documents into `listing_private`
// (server only). Logic and tests: lib/privateFields.ts, tests/firestore-rules.
//
// Dry run is the default: it only reads and prints what would move.
//
//   npm run migrate-private-fields -- --project <id>                    (dry run)
//   npm run migrate-private-fields -- --project <id> --execute          (moves)
//   npm run migrate-private-fields -- --project <id> --restore [--keep-stage] [--execute]
//
// Credentials: --project <id> uses Application Default Credentials
// (gcloud auth application-default login), so no key file is needed. A service
// account key also works: --key <path> or GOOGLE_APPLICATION_CREDENTIALS; keep it
// outside the repository.
//
// Listings at a stage a Cloud Function watches (pending_extraction ... titled) would
// restart that stage on any write, e.g. a Gemini extraction. The same single write
// that removes their private fields marks them pipeline_stage 'rejected',
// decision_reason 'stale_unprocessed'; the previous values go to
// listing_private.migrated_from.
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
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { migrateAll, restoreAll } from '../lib/privateFields.ts';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const execute = args.includes('--execute');

const keyPath = opt('key') ?? process.env.GOOGLE_APPLICATION_CREDENTIALS;
const projectArg = opt('project');
let db, projectId;
if (projectArg) {
  projectId = projectArg;
  db = getFirestore(initializeApp({ credential: applicationDefault(), projectId }));
} else if (keyPath) {
  const key = JSON.parse(readFileSync(keyPath, 'utf8'));
  projectId = key.project_id;
  db = getFirestore(initializeApp({ credential: cert(key) }));
} else {
  console.error('Give --project <id> (Application Default Credentials) or --key <path>.');
  process.exit(2);
}
console.log(`Project: ${projectId}. ${execute ? 'EXECUTE: listings will change.' : 'Dry run: nothing will change.'}`);

if (args.includes('--restore')) {
  const keepStage = args.includes('--keep-stage');
  const r = await restoreAll(db, { execute, keepStage });
  console.log(`Private records: ${r.private_records}`);
  console.log(`${execute ? 'Restored' : 'Would restore'} to public listings: ${r.restored}`);
  console.log(`  of which stage ${execute ? 'restored' : 'would be restored'}: ${r.stage_restored} ${JSON.stringify(r.stage_restored_by_stage)}${keepStage ? ' (--keep-stage: stages left as they are)' : ''}`);
  if (r.stage_restored_by_stage.pending_extraction) console.log('  Note: listings put back at pending_extraction restart extraction (a Gemini call each).');
  console.log(`Already public: ${r.already_public}. Listing no longer exists: ${r.missing_listing}`);
  if (!execute) console.log('\nAdd --execute to copy them back.');
  process.exit(0);
}

const attention = [];
const stats = await migrateAll(db, {
  execute,
  onListing: (id, outcome, fields) => {
    if (outcome === 'skipped_changed' || outcome === 'failed_verify') attention.push(`${id}: ${outcome} (${fields.join(', ')})`);
  },
});

console.log(`\nListings checked: ${stats.listings}`);
console.log(`Already clean: ${stats.clean}`);
console.log(execute ? `Moved: ${stats.moved}` : `Would change: ${stats.would_move}`);
console.log(`  of which at a watched stage, ${execute ? 'marked' : 'to be marked'} rejected (stale_unprocessed): ${stats.stale} ${JSON.stringify(stats.stale_by_stage)}`);
console.log(`  of those, with no private fields to move: ${stats.stale_without_fields}`);
console.log('Fields:', JSON.stringify(stats.fields));
if (attention.length) {
  console.log(`\nNeeds another run (${attention.length}):`);
  for (const line of attention) console.log(`   ${line}`);
}
if (!execute) console.log('\nAdd --execute to move them.');
process.exit(stats.failed_verify ? 1 : 0);
