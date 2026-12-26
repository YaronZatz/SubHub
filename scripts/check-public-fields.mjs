// Read-only check of what anyone on the internet can read from Firestore.
// Uses no credentials at all: every request is anonymous, exactly as a visitor's.
//
//   node scripts/check-public-fields.mjs --project <id> [--expect <listing count>]
//
// 1. Reads every listing anonymously (paged) and lists every field name, nested
//    ones too (titles_by_lang.he, images[]), with how many listings have it,
//    separately for collected listings and listings their owners posted.
// 2. For each field, counts listings whose text looks like a phone number, an
//    email address or a Facebook profile link. Counts only.
// 3. Tries to read each server-only collection anonymously; each must be refused.
//
// Never prints a value: only field names, counts and HTTP status codes.

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const projectId = opt('project');
const expect = opt('expect') ? Number(opt('expect')) : undefined;
if (!projectId) { console.error('Give --project <id>.'); process.exit(2); }

// FIRESTORE_EMULATOR_HOST points it at a local emulator, for testing the script itself.
const HOST = process.env.FIRESTORE_EMULATOR_HOST ? `http://${process.env.FIRESTORE_EMULATOR_HOST}` : 'https://firestore.googleapis.com';
const BASE = `${HOST}/v1/projects/${projectId}/databases/(default)/documents`;
const PRIVATE_ON_COLLECTED = ['original_text', 'originalText', 'phone_numbers', 'author_id', 'posterName', 'authorName'];
const PRIVATE_ON_OWNED = ['original_text', 'phone_numbers', 'author_id', 'posterName'];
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

/** Yields [fieldPath, value] for every leaf; arrays become name[], maps name.key. */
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

const fieldCounts = { collected: new Map(), owned: new Map() };
const hits = new Map(); // `${kind} ${pattern} ${path}` -> listings
const privateSeen = { collected: new Map(), owned: new Map() };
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
    const kind = typeof fields.ownerId?.stringValue === 'string' && fields.ownerId.stringValue ? 'owned' : 'collected';
    kind === 'owned' ? owned++ : collected++;
    for (const name of kind === 'owned' ? PRIVATE_ON_OWNED : PRIVATE_ON_COLLECTED) {
      if (name in fields) privateSeen[kind].set(name, (privateSeen[kind].get(name) ?? 0) + 1);
    }
    const paths = new Set(), hitKeys = new Set();
    for (const [name, v] of Object.entries(fields)) {
      for (const [path, str] of leaves(v, name)) {
        paths.add(path);
        if (typeof str !== 'string') continue;
        for (const [p, re] of Object.entries(PATTERNS)) if (re.test(str)) hitKeys.add(`${kind} ${p} ${path}`);
      }
    }
    for (const p of paths) fieldCounts[kind].set(p, (fieldCounts[kind].get(p) ?? 0) + 1);
    for (const h of hitKeys) hits.set(h, (hits.get(h) ?? 0) + 1);
  }
  last = docs[docs.length - 1].name;
}

console.log(`Listings read anonymously: ${total} (collected ${collected}, posted by owners ${owned})${expect !== undefined ? `; expected ${expect}: ${total === expect ? 'match' : 'MISMATCH'}` : ''}`);

for (const kind of ['collected', 'owned']) {
  const rows = [...fieldCounts[kind]].sort((a, b) => a[0].localeCompare(b[0]));
  console.log(`\nPublic fields on ${kind} listings (${rows.length} field paths):`);
  for (const [p, n] of rows) console.log(`  ${p}: ${n}`);
}

console.log('\nKnown private fields still public:');
for (const kind of ['collected', 'owned']) {
  const rows = [...privateSeen[kind]];
  console.log(`  ${kind}: ${rows.length ? rows.map(([k, n]) => `${k} ${n}`).join(', ') : 'none'}`);
}

console.log('\nText that looks like contact details (listings per field; no values):');
if (!hits.size) console.log('  none');
for (const [k, n] of [...hits].sort()) console.log(`  ${k}: ${n}`);

console.log('\nAnonymous reads of server-only collections (each must be refused):');
let leaks = 0;
for (const c of SERVER_ONLY) {
  const list = await anon(`${BASE}:runQuery`, { structuredQuery: { from: [{ collectionId: c }], limit: 1 } });
  const get = await anon(`${BASE}/${c}/any-id`);
  // 404 would mean the rules let the read through and the document just does not exist.
  const ok = list.status === 403 && get.status === 403;
  if (!ok) leaks++;
  console.log(`  ${c}: list ${list.status}, get ${get.status}${ok ? '' : '  <-- NOT REFUSED'}`);
}
console.log(leaks ? `\n${leaks} collection(s) not refused.` : '\nAll server-only collections refused.');
