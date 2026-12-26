// Read-only check of what anyone on the internet can read from Firestore. Run it
// after every scrape:  npm run check:public-fields
// (or: node --experimental-strip-types scripts/check-public-fields.mjs --project <id> [--expect <listings>])
//
// Uses no credentials at all: every request is anonymous, exactly as a visitor's.
// 1. Reads every listing anonymously (paged) and lists every field name, nested ones
//    too (titles_by_lang.he, images[]), with how many listings have it, separately
//    for collected listings and listings their owners posted.
// 2. Fails on any field that is not on the public allowlist (lib/listingFields.ts),
//    on private keys inside public maps, on a `type` that is not a short label, on a
//    `decision_reason` with more than a code, and on profile-picture image links.
// 3. Fails when text on a collected listing looks like a phone number, an email
//    address or a Facebook profile link (counted per field).
// 4. Fails when a server-only collection can be read anonymously.
//
// Never prints a value: only field names, counts and HTTP status codes.
// Exit code 0 when clean, 1 when something needs a look, 2 on bad arguments.
import { PUBLIC_FIELDS, OWNER_PUBLIC_FIELDS, PRIVATE_NESTED, BLOCKED_IMAGE_HOSTS, publicType, decisionCode } from '../lib/listingFields.ts';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const projectId = opt('project');
const expect = opt('expect') ? Number(opt('expect')) : undefined;
if (!projectId) { console.error('Give --project <id>.'); process.exit(2); }

// FIRESTORE_EMULATOR_HOST points it at a local emulator, for testing the script itself.
const HOST = process.env.FIRESTORE_EMULATOR_HOST ? `http://${process.env.FIRESTORE_EMULATOR_HOST}` : 'https://firestore.googleapis.com';
const BASE = `${HOST}/v1/projects/${projectId}/databases/(default)/documents`;
const SERVER_ONLY = ['listing_private', 'removed_posts', 'raw_posts', 'gemini_calls', 'geocoding_calls',
  'listing_sources', 'data_deletion_requests', 'banned_authors', 'saved_listings', 'alert_requests'];

const PATTERNS = {
  // Israeli mobile and landline numbers, local or +972, with or without - or spaces.
  phone_il: /(?:\+972[\s-]?|\b0)(?:5\d|[2-489]|7\d)[\s-]?\d{3}[\s-]?\d{4}\b/,
  // Any other number written internationally: + then 8 to 14 digits.
  phone_intl: /\+\d(?:[\s-]?\d){7,13}\b/,
  email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/,
  // Profile links, not group post links.
  fb_profile: /facebook\.com\/(?:profile\.php\?id=|people\/|groups\/[^/\s]+\/user\/)|fb\.com\/profile/i,
};

async function anon(url, body) {
  const res = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  return { status: res.status, json: res.ok ? await res.json() : null };
}

/** Yields [fieldPath, string value or null] for every leaf; arrays become name[], maps name.key. */
function* leaves(value, path) {
  if (value.mapValue) {
    const fields = value.mapValue.fields ?? {};
    if (!Object.keys(fields).length) yield [path, null];
    for (const [k, v] of Object.entries(fields)) yield* leaves(v, `${path}.${k}`);
  } else if (value.arrayValue) {
    const vals = value.arrayValue.values ?? [];
    if (!vals.length) yield [`${path}[]`, null];
    for (const v of vals) yield* leaves(v, `${path}[]`);
  } else {
    yield [path, value.stringValue ?? null];
  }
}

const bump = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
const fieldCounts = { collected: new Map(), owned: new Map() };
const problems = new Map(); // description -> listings
const hits = new Map();     // `${pattern} in ${path}` -> listings (collected only)
let total = 0, collected = 0, owned = 0, last = null;

for (;;) {
  const structuredQuery = { from: [{ collectionId: 'listings' }], orderBy: [{ field: { fieldPath: '__name__' } }], limit: 300 };
  if (last) structuredQuery.startAt = { values: [{ referenceValue: last }], before: false };
  const { status, json } = await anon(`${BASE}:runQuery`, { structuredQuery });
  if (status !== 200) { console.error(`Anonymous listing query refused: HTTP ${status}`); process.exit(1); }
  const docs = json.filter(r => r.document).map(r => r.document);
  if (!docs.length) break;
  for (const doc of docs) {
    total++;
    const fields = doc.fields ?? {};
    const isOwned = typeof fields.ownerId?.stringValue === 'string' && fields.ownerId.stringValue.length > 0;
    const kind = isOwned ? 'owned' : 'collected';
    isOwned ? owned++ : collected++;
    const found = new Set();
    const paths = new Set();

    for (const [name, v] of Object.entries(fields)) {
      if (!PUBLIC_FIELDS.includes(name) && !(isOwned && OWNER_PUBLIC_FIELDS.includes(name))) found.add(`field not on the allowlist: ${name} (${kind})`);
      for (const [path, str] of leaves(v, name)) {
        paths.add(path);
        if (!isOwned && typeof str === 'string') for (const [p, re] of Object.entries(PATTERNS)) if (re.test(str)) found.add(`text like ${p} in ${path}`);
      }
    }
    for (const [map, sub] of PRIVATE_NESTED) if (fields[map]?.mapValue?.fields?.[sub] !== undefined) found.add(`private key inside a public map: ${map}.${sub}`);
    const type = fields.type?.stringValue;
    if (typeof type === 'string' && publicType(type, fields.property_type?.stringValue) !== type) found.add('type is not a short label');
    const reason = fields.decision_reason?.stringValue;
    if (typeof reason === 'string' && decisionCode(reason) !== reason) found.add('decision_reason has more than a code');
    for (const key of ['images', 'images_cdn']) {
      for (const v of fields[key]?.arrayValue?.values ?? []) {
        try { if (BLOCKED_IMAGE_HOSTS.includes(new URL(v.stringValue ?? '').hostname)) found.add(`profile-picture link in ${key}`); } catch { /* not a link */ }
      }
    }
    for (const p of paths) bump(fieldCounts[kind], p);
    for (const f of found) f.startsWith('text like ') ? bump(hits, f.slice('text like '.length)) : bump(problems, f);
  }
  last = docs[docs.length - 1].name;
}

let failed = false;
const countLine = `Listings read anonymously: ${total} (collected ${collected}, posted by owners ${owned})`;
if (expect !== undefined && total !== expect) failed = true;
console.log(expect !== undefined ? `${countLine}; expected ${expect}: ${total === expect ? 'match' : 'MISMATCH'}` : countLine);

for (const kind of ['collected', 'owned']) {
  const rows = [...fieldCounts[kind]].sort((a, b) => a[0].localeCompare(b[0]));
  console.log(`\nPublic fields on ${kind} listings (${rows.length} field paths):`);
  for (const [p, n] of rows) console.log(`  ${p}: ${n}`);
}

console.log('\nAllowlist problems (listings each):');
if (!problems.size) console.log('  none');
for (const [k, n] of [...problems].sort()) { console.log(`  ${k}: ${n}`); failed = true; }

console.log('\nText on collected listings that looks like contact details (listings per field; no values):');
if (!hits.size) console.log('  none');
for (const [k, n] of [...hits].sort()) { console.log(`  ${k}: ${n}`); failed = true; }

console.log('\nAnonymous reads of server-only collections (each must be refused):');
for (const c of SERVER_ONLY) {
  const list = await anon(`${BASE}:runQuery`, { structuredQuery: { from: [{ collectionId: c }], limit: 1 } });
  const get = await anon(`${BASE}/${c}/any-id`);
  // 404 would mean the rules let the read through and the document just does not exist.
  const ok = list.status === 403 && get.status === 403;
  if (!ok) failed = true;
  console.log(`  ${c}: list ${list.status}, get ${get.status}${ok ? '' : '  <-- NOT REFUSED'}`);
}

console.log(failed ? '\nRESULT: needs a look (see above).' : '\nRESULT: clean.');
process.exit(failed ? 1 : 0);
