// Moves the full post text, phone numbers and poster identifiers of existing
// listings out of the public `listings` documents into `listing_private`
// (server only). Logic and tests: lib/privateFields.ts, tests/firestore-rules.
//
// Dry run is the default: it only reads and prints what would move.
//
//   npm run migrate-private-fields -- --key <service account key>            (dry run)
//   npm run migrate-private-fields -- --key <service account key> --execute  (moves)
//   npm run migrate-private-fields -- --key <key> --restore [--execute]       (rollback)
//
// --restore copies the private fields back onto the public listings (rollback;
// the private records stay). Dry run unless --execute.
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
import { getFirestore } from 'firebase-admin/firestore';
import { migrateAll, restoreAll } from '../lib/privateFields.ts';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const execute = args.includes('--execute');

const keyPath = opt('key') ?? process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath) {
  console.error('Give a service account key with --key <path> or GOOGLE_APPLICATION_CREDENTIALS.');
  process.exit(2);
}
const key = JSON.parse(readFileSync(keyPath, 'utf8'));
const db = getFirestore(initializeApp({ credential: cert(key) }));
console.log(`Project: ${key.project_id}. ${execute ? 'EXECUTE: listings will change.' : 'Dry run: nothing will change.'}`);

if (args.includes('--restore')) {
  const r = await restoreAll(db, { execute });
  console.log(`Private records: ${r.private_records}`);
  console.log(`${execute ? 'Restored' : 'Would restore'} to public listings: ${r.restored}`);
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
console.log(execute ? `Moved: ${stats.moved}` : `Would move: ${stats.would_move}`);
console.log('Fields:', JSON.stringify(stats.fields));
if (attention.length) {
  console.log(`\nNeeds another run (${attention.length}):`);
  for (const line of attention) console.log(`   ${line}`);
}
if (!execute) console.log('\nAdd --execute to move them.');
process.exit(stats.failed_verify ? 1 : 0);
