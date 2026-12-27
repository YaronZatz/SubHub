/**
 * Endpoint protection: unit tests for the shared-secret guard and the rate limiter,
 * plus source checks over every route under app/api.
 *
 * Run: npm run test:security   (or node --experimental-strip-types tests/security/unit.test.mjs)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSecret, requireAdmin, requireWebhookSecret, MIN_SECRET_LENGTH } from '../../lib/serverSecrets.ts';
import { RateLimiter, clientKey } from '../../lib/rateLimit.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const GOOD = 'a'.repeat(MIN_SECRET_LENGTH) + '-test-secret';
const quiet = () => { const w = console.warn; console.warn = () => {}; return () => { console.warn = w; }; };

function withEnv(vars, fn) {
  const saved = {};
  for (const k of Object.keys(vars)) { saved[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  const restore = quiet();
  try { return fn(); } finally {
    restore();
    for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  }
}
const req = (headers = {}) => new Request('https://example.test/api/admin/x', { method: 'POST', headers });

// ─── checkSecret ────────────────────────────────────────────────────────────

test('secret not configured: every request is refused, even one that sends a value', () => {
  assert.deepEqual(checkSecret(GOOD, undefined), { ok: false, reason: 'not_configured' });
  assert.deepEqual(checkSecret('', ''), { ok: false, reason: 'not_configured' });
  assert.deepEqual(checkSecret('short', 'short'), { ok: false, reason: 'not_configured' }, 'a too-short secret counts as not configured');
});

test('no secret sent, or the wrong one: refused; the right one: allowed', () => {
  assert.deepEqual(checkSecret(null, GOOD), { ok: false, reason: 'missing' });
  assert.deepEqual(checkSecret('', GOOD), { ok: false, reason: 'missing' });
  assert.deepEqual(checkSecret(GOOD + 'x', GOOD), { ok: false, reason: 'wrong' });
  assert.deepEqual(checkSecret(GOOD.slice(1), GOOD), { ok: false, reason: 'wrong' });
  assert.deepEqual(checkSecret(GOOD, GOOD), { ok: true });
});

// ─── requireAdmin / requireWebhookSecret ───────────────────────────────────

test('requireAdmin: not configured, missing, wrong, wrong scheme are 401; right Bearer passes', async () => {
  for (const [env, headers] of [
    [{ ADMIN_API_SECRET: undefined }, { authorization: `Bearer ${GOOD}` }],
    [{ ADMIN_API_SECRET: GOOD }, {}],
    [{ ADMIN_API_SECRET: GOOD }, { authorization: 'Bearer nope' }],
    [{ ADMIN_API_SECRET: GOOD }, { authorization: GOOD }],
    [{ ADMIN_API_SECRET: GOOD }, { 'x-webhook-secret': GOOD }],
  ]) {
    const res = withEnv(env, () => requireAdmin(req(headers)));
    assert.ok(res instanceof Response, JSON.stringify(headers));
    assert.equal(res.status, 401);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await res.json(), { error: 'Unauthorized' });
  }
  assert.equal(withEnv({ ADMIN_API_SECRET: GOOD }, () => requireAdmin(req({ authorization: `Bearer ${GOOD}` }))), null);
});

test('requireWebhookSecret: not configured, missing, wrong are 401; the admin secret does not open it', () => {
  const cases = [
    [{ APIFY_WEBHOOK_SECRET: undefined, ADMIN_API_SECRET: GOOD }, { 'x-webhook-secret': GOOD }],
    [{ APIFY_WEBHOOK_SECRET: GOOD }, {}],
    [{ APIFY_WEBHOOK_SECRET: GOOD }, { 'x-webhook-secret': 'nope' }],
    [{ APIFY_WEBHOOK_SECRET: GOOD + 'w', ADMIN_API_SECRET: GOOD }, { authorization: `Bearer ${GOOD}` }],
  ];
  for (const [env, headers] of cases) {
    assert.equal(withEnv(env, () => requireWebhookSecret(req(headers)))?.status, 401, JSON.stringify(headers));
  }
  assert.equal(withEnv({ APIFY_WEBHOOK_SECRET: GOOD }, () => requireWebhookSecret(req({ 'x-webhook-secret': GOOD }))), null);
});

test('denials never log the value that was sent', () => {
  const logged = [];
  const w = console.warn; console.warn = (...a) => logged.push(a.join(' '));
  try {
    process.env.ADMIN_API_SECRET = GOOD;
    requireAdmin(req({ authorization: 'Bearer THIS-VALUE-MUST-NOT-APPEAR' }));
  } finally { console.warn = w; delete process.env.ADMIN_API_SECRET; }
  assert.equal(logged.length, 1);
  assert.ok(!logged[0].includes('THIS-VALUE-MUST-NOT-APPEAR'));
  assert.ok(!logged[0].includes(GOOD));
});

// ─── RateLimiter ────────────────────────────────────────────────────────────

test('rate limiter: allows the limit, refuses the next, resets after the window', () => {
  const rl = new RateLimiter(3, 1000);
  assert.deepEqual([0, 1, 2, 3].map(() => rl.take('ip', 0)), [true, true, true, false]);
  assert.equal(rl.take('other', 0), true, 'keys are independent');
  assert.equal(rl.take('ip', 1000), true, 'new window');
});

test('client key: forged headers do not change it', () => {
  const r = (host, headers) => new Request(`https://${host}/api/translate`, { headers: { host, ...headers } });
  // Through App Hosting: the platform header wins, X-Forwarded-For is ignored.
  assert.equal(clientKey(r('thesubhub.net', { 'x-fah-client-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1, 203.0.113.7, 35.191.0.1' })), '203.0.113.7');
  assert.equal(clientKey(r('thesubhub.net', { 'x-fah-client-ip': '203.0.113.7', 'x-forwarded-for': '9.9.9.9' })), '203.0.113.7');
  // Straight to run.app: a forged x-fah-client-ip is ignored, the last X-Forwarded-For hop is used.
  assert.equal(clientKey(r('web-1.us-east4.run.app', { 'x-fah-client-ip': '6.6.6.6', 'x-forwarded-for': '6.6.6.6, 198.51.100.4' })), '198.51.100.4');
  assert.equal(clientKey(r('web-1.us-east4.run.app', { 'x-forwarded-for': '1.2.3.4, 5.6.7.8, 198.51.100.4' })), '198.51.100.4');
  assert.equal(clientKey(r('web-1.us-east4.run.app', {})), 'unknown');
});

// ─── Source checks over every route ─────────────────────────────────────────

function routes(dir = join(ROOT, 'app', 'api')) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return routes(p);
    return name === 'route.ts' ? [relative(ROOT, p).replaceAll('\\', '/')] : [];
  });
}
const src = (f) => readFileSync(join(ROOT, f), 'utf8');
const HANDLER = /export async function (GET|POST|PUT|PATCH|DELETE)\(([\s\S]*?)\)[^{]*\{\s*([^\n]*)\n\s*([^\n]*)/g;

test('/api/admin/debug is gone', () => {
  assert.equal(existsSync(join(ROOT, 'app/api/admin/debug/route.ts')), false);
});

test('every handler under /api/admin and /api/apify checks the admin secret first', () => {
  const guarded = routes().filter((f) => f.startsWith('app/api/admin/') || f.startsWith('app/api/apify/'));
  assert.ok(guarded.length >= 9, `found ${guarded.length} routes`);
  for (const f of guarded) {
    const handlers = [...src(f).matchAll(HANDLER)];
    assert.ok(handlers.length > 0, `${f}: no handler found`);
    for (const [, method, params, first, second] of handlers) {
      const reqName = params.trim().split(/[:,]/)[0].trim();
      assert.equal(first.trim(), `const denied = requireAdmin(${reqName});`, `${f} ${method}: first statement`);
      assert.equal(second.trim(), 'if (denied) return denied;', `${f} ${method}: second statement`);
    }
  }
});

test('no GET handler under /api/admin or /api/apify writes data', () => {
  for (const f of routes().filter((f) => f.startsWith('app/api/admin/') || f.startsWith('app/api/apify/'))) {
    const s = src(f);
    if (!/export async function GET\(/.test(s)) continue;
    // A route that exports GET must not write anywhere in the file, except dedup,
    // whose writes are in POST only (checked below).
    if (f === 'app/api/admin/dedup/route.ts') {
      const get = s.slice(s.indexOf('export async function GET('), s.indexOf('export async function POST('));
      assert.doesNotMatch(get, /\.(set|update|delete|add)\(|batch\(/, `${f} GET writes`);
      assert.match(get, /findDuplicateGroups\(\)/);
      continue;
    }
    assert.doesNotMatch(s, /\.(set|update|delete|add)\(|batch\(|writeRawPosts/, `${f} has a GET and writes`);
  }
  assert.doesNotMatch(src('app/api/admin/fix-city/route.ts'), /export async function GET/);
});

test('Apify webhook: secret checked before the body is read, raw items refused', () => {
  const s = src('app/api/webhook/apify/route.ts');
  const guard = s.indexOf('const denied = requireWebhookSecret(req);');
  assert.ok(guard > 0, 'guard present');
  assert.ok(guard < s.indexOf('await req.text()'), 'guard before reading the body');
  assert.doesNotMatch(s, /Array\.isArray\(parsed\)/, 'no direct raw-items path');
  assert.match(s, /Unsupported payload/);
});

test('raw_posts are written only by the webhook and admin ingest', () => {
  const writers = routes().filter((f) => /writeRawPosts|collection\('raw_posts'\)\.doc\([^)]*\)\.set/.test(src(f)));
  assert.deepEqual(writers.sort(), ['app/api/admin/ingest/route.ts', 'app/api/webhook/apify/route.ts']);
});

test('translate takes a listing ID, never caller text, and is rate limited', () => {
  const s = src('app/api/translate/route.ts');
  assert.doesNotMatch(s, /body\.text|\{ text[,}]/, 'must not read text from the request');
  assert.match(s, /LISTING_ID\.test\(listingId\)/);
  assert.match(s, /perClient\.take\(/);
  assert.match(s, /geminiBudget\.take\(/);
  const read = s.indexOf(".doc(listingId).get()");
  assert.ok(read > 0 && read < s.indexOf('generateContent'), 'listing read before any Gemini call');
  // Only summary translations are stored; original-text translations stay in memory.
  assert.equal((s.match(/\.update\(/g) ?? []).length, 1);
  assert.match(s, /summaryTranslations\.\$\{targetLanguage\}/);
});

test('paste extraction server action verifies the ID token before calling Gemini', () => {
  const s = src('actions/extractListingPost.ts');
  const verify = s.indexOf('adminAuth.verifyIdToken(idToken)');
  assert.ok(verify > 0 && verify < s.indexOf('generateContent'));
  assert.match(s, /perUser\.take\(uid\)/);
  assert.match(s, /MAX_POST_CHARS/);
});

test('apphosting.yaml does not reference the new secrets (deploying before they exist is safe)', () => {
  const y = src('apphosting.yaml');
  assert.doesNotMatch(y, /ADMIN_API_SECRET|APIFY_WEBHOOK_SECRET/);
});

// ─── Pre-launch: indexing switch, search, deletion, instance cap ────────────

test('noindex header on every response unless ALLOW_INDEXING=true; hosted.app always noindex', async () => {
  const config = (await import('../../next.config.mjs')).default;
  const saved = process.env.ALLOW_INDEXING;
  try {
    delete process.env.ALLOW_INDEXING;
    let rules = await config.headers();
    assert.ok(rules.some(r => r.source === '/:path*' && !r.has && r.headers.some(h => h.key === 'X-Robots-Tag' && /noindex/.test(h.value))), 'site-wide noindex by default');
    process.env.ALLOW_INDEXING = 'yes';
    rules = await config.headers();
    assert.ok(rules.some(r => !r.has), 'anything but "true" keeps noindex');
    process.env.ALLOW_INDEXING = 'true';
    rules = await config.headers();
    assert.equal(rules.length, 1, 'with indexing allowed only the hosted.app rule remains');
    assert.equal(rules[0].has[0].type, 'host');
    assert.ok(new RegExp(`^${rules[0].has[0].value}$`).test('web--gen-lang-client-0322888127.us-east4.hosted.app'));
    assert.ok(!new RegExp(`^${rules[0].has[0].value}$`).test('thesubhub.net'));
  } finally {
    if (saved === undefined) delete process.env.ALLOW_INDEXING; else process.env.ALLOW_INDEXING = saved;
  }
  assert.match(src('app/layout.tsx'), /robots: allowIndexing \? \{ index: true, follow: true \} : \{ index: false, follow: false \}/);
  assert.match(src('app/robots.ts'), /allow: '\/'/);
  assert.doesNotMatch(src('app/robots.ts'), /disallow/i, 'crawling stays allowed so the noindex is seen');
});

test('search also matches the summary and titles', () => {
  assert.match(src('lib/searchMatch.ts'), /s\.ai_summary, \.\.\.titles/);
  assert.match(src('lib/searchMatch.ts'), /Object\.values\(s\.titles_by_lang \?\? \{\}\)/);
});

// Account deletion (lib/accountDeletion.ts) against an in-memory stand-in for Firestore
// that records every query and delete.
function fakeDb(seed) {
  const store = new Map(Object.entries(seed).map(([c, docs]) => [c, new Map(Object.entries(docs))]));
  const log = { where: [], deleted: [], reads: 0 };
  const coll = name => store.get(name) ?? store.set(name, new Map()).get(name);
  const ref = (c, id) => ({ c, id, async get() { log.reads++; const d = coll(c).get(id); return { exists: !!d, get: f => d?.[f], data: () => d }; }, async delete() { log.deleted.push(`${c}/${id}`); coll(c).delete(id); } });
  const query = (c, field, value, n = Infinity) => ({
    select() { return this; },
    limit(k) { return query(c, field, value, k); },
    async get() {
      log.reads++;
      const docs = [...coll(c)].filter(([, d]) => d[field] === value).slice(0, n).map(([id, d]) => ({ id, ref: ref(c, id), get: f => d[f] }));
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  });
  const db = {
    collection: c => ({ where(field, op, value) { log.where.push({ c, field, op, value }); return query(c, field, value); }, doc: id => ref(c, id) }),
    batch() { const refs = []; return { delete: r => refs.push(r), async commit() { for (const r of refs) await r.delete(); } }; },
  };
  return { db, log, store };
}
const fakeBucket = () => { const calls = []; return { calls, async getFiles(o) { calls.push(['get', o.prefix]); return [[]]; }, async deleteFiles(o) { calls.push(['delete', o.prefix]); } }; };
const seed = () => ({
  listings: {
    mine: { ownerId: 'owner-1', author_id: '' },
    theirs: { ownerId: 'owner-2', author_id: '' },
    collected: { author_id: '' },
    blankOwner: { ownerId: '', author_id: '' },
  },
  listing_private: { mine: {}, theirs: {}, collected: {}, blankOwner: {} },
  saved_listings: { s1: { userId: 'owner-1' }, s2: { userId: 'owner-2' }, s3: { userId: '' } },
  alert_requests: { a1: { userId: 'owner-1' }, a2: { userId: '' } },
});

test('account deletion with an empty, missing or malformed user ID deletes nothing and reads nothing', async () => {
  const { deleteAccountData, countAccountData, isValidUid } = await import('../../lib/accountDeletion.ts');
  for (const bad of ['', ' ', ' owner-1', 'owner-1 ', 'a/b', 'x'.repeat(129), null, undefined, 0, 123, {}, ['owner-1']]) {
    assert.equal(isValidUid(bad), false, JSON.stringify(bad));
    const { db, log } = fakeDb(seed());
    const bucket = fakeBucket();
    await assert.rejects(deleteAccountData(db, bad, bucket), /invalid user ID/, JSON.stringify(bad));
    await assert.rejects(countAccountData(db, bad, bucket), /invalid user ID/);
    assert.deepEqual([log.where.length, log.reads, log.deleted.length, bucket.calls.length], [0, 0, 0, 0], JSON.stringify(bad));
  }
  assert.equal(isValidUid('owner-1'), true);
  assert.equal(isValidUid('x'.repeat(128)), true);
});

test('account deletion selects by the owner user ID only, never by author_id', async () => {
  const { deleteAccountData } = await import('../../lib/accountDeletion.ts');
  const { db, log, store } = fakeDb(seed());
  const bucket = fakeBucket();
  await deleteAccountData(db, 'owner-1', bucket);
  assert.deepEqual(log.deleted.sort(), ['alert_requests/a1', 'listing_private/mine', 'listings/mine', 'saved_listings/s1']);
  assert.deepEqual(bucket.calls, [['delete', 'listings/mine/']]);
  assert.ok(log.where.every(w => w.op === '==' && w.value === 'owner-1'), 'every query matches the owner ID exactly');
  assert.deepEqual([...new Set(log.where.map(w => `${w.c}.${w.field}`))].sort(), ['alert_requests.userId', 'listings.ownerId', 'saved_listings.userId']);
  assert.deepEqual([...store.get('listings').keys()].sort(), ['blankOwner', 'collected', 'theirs']);
  assert.deepEqual([...store.get('listing_private').keys()].sort(), ['blankOwner', 'collected', 'theirs']);
  const src2 = src('lib/accountDeletion.ts') + src('app/api/facebook/data-deletion/route.ts');
  assert.doesNotMatch(src2, /where\(\s*'author_id'|field: 'author_id'/);
  assert.doesNotMatch(src('app/api/facebook/data-deletion/route.ts'), /collection\('sublets'\)/);
  assert.match(src('app/api/facebook/data-deletion/route.ts'), /deleteAccountData\(adminDb, firebaseUid/);
});

test('an owner deleting a listing deletes its photos, private copy, saved entries and the listing, in that order', async () => {
  const { deleteListing } = await import('../../lib/accountDeletion.ts');
  const seedL = () => ({
    listings: { mine: { ownerId: 'owner-1', status: 'active' }, other: { ownerId: 'owner-1' } },
    listing_private: { mine: {}, other: {} },
    saved_listings: { 'u2_mine': { userId: 'u2', listingId: 'mine' }, 'u3_mine': { userId: 'u3', listingId: 'mine' }, 'u2_other': { userId: 'u2', listingId: 'other' } },
  });
  const { db, log, store } = fakeDb(seedL());
  const order = [];
  const bucket = { async getFiles() { return [[]]; }, async deleteFiles(o) { order.push(`photos ${o.prefix}`); } };
  const origDelete = log.deleted.push.bind(log.deleted);
  log.deleted.push = x => { order.push(x); return origDelete(x); };
  await deleteListing(db, 'mine', bucket);
  assert.deepEqual(order, ['photos listings/mine/', 'listing_private/mine', 'saved_listings/u2_mine', 'saved_listings/u3_mine', 'listings/mine']);
  assert.deepEqual([...store.get('listings').keys()], ['other']);
  assert.deepEqual([...store.get('listing_private').keys()], ['other']);
  assert.deepEqual([...store.get('saved_listings').keys()], ['u2_other']);

  for (const bad of ['', '.', '..', 'a/b', '__x__', null, undefined, 7, {}]) {
    const f = fakeDb(seedL()); const calls = [];
    await assert.rejects(deleteListing(f.db, bad, { async deleteFiles() { calls.push(1); } }), /invalid listing ID/, JSON.stringify(bad));
    assert.deepEqual([f.log.where.length, f.log.reads, f.log.deleted.length, calls.length], [0, 0, 0, 0]);
  }
});

test('the status route deletes for good instead of marking deleted, and keeps no record', () => {
  const r = src('app/api/listings/[id]/status/route.ts');
  assert.match(r, /if \(newStatus === 'deleted'\) \{\s*await deleteListing\(adminDb, id, adminStorage\.bucket\(\)\);/);
  assert.doesNotMatch(r, /deleted_at/);
  assert.ok(r.indexOf("data.ownerId !== uid") < r.indexOf('await deleteListing('), 'ownership is checked before deleting');
  assert.doesNotMatch(src('lib/accountDeletion.ts'), /deleted_listings|tombstone/);
});

test('Facebook deletion callback accepts only digit user IDs from the signed request', async () => {
  const { isFacebookUserId } = await import('../../lib/accountDeletion.ts');
  for (const ok of ['1', '10223344556677889']) assert.equal(isFacebookUserId(ok), true);
  for (const bad of ['', ' ', '12 3', '12a', '-1', '1'.repeat(33), 123, null, undefined, {}]) assert.equal(isFacebookUserId(bad), false, JSON.stringify(bad));
  assert.match(src('app/api/facebook/data-deletion/route.ts'), /if \(!isFacebookUserId\(facebookUserId\)\)/);
});

test('App Hosting is capped at 3 instances before launch', () => {
  assert.match(src('apphosting.yaml'), /^\s+maxInstances: 3$/m);
});

// ─── Public-field allowlist (lib/listingFields.ts) ──────────────────────────

test('the Cloud Functions copy of the allowlist is identical to the app copy', () => {
  assert.equal(src('webhook/src/listingFields.ts'), src('lib/listingFields.ts'));
});

test('splitListing keeps only allowlisted fields public and makes everything else private', async () => {
  const { splitListing } = await import('../../lib/listingFields.ts');
  const marker = new (class FieldValueLike {})();
  const { pub, priv } = splitListing({
    ai_summary: 'A flat', city: 'Tel Aviv', pipeline_stage: 'extracted', some_new_field: 'x', group_name: 'G',
    extraction_notes: 'n', originalText: 'post text', authorName: 'Dana', dup_count: marker,
    type: 'Entire place, call 050-1234567', property_type: 'studio', decision_reason: 'no_location: near the sea',
    parsedRooms: { bedrooms: 2, rawRoomText: '2 rooms' }, parsedDates: { startDate: 'a', rawDateText: 'b' },
    parsedAmenities: { wifi: true, other: ['x'] },
    images: ['https://scontent.xx.fbcdn.net/a.jpg', 'https://pps.whatsapp.net/b.jpg'],
  }, { owned: false });
  assert.deepEqual(Object.keys(pub).sort(), ['ai_summary', 'city', 'decision_reason', 'images', 'parsedAmenities', 'parsedDates', 'parsedRooms', 'pipeline_stage', 'property_type', 'type']);
  assert.equal(pub.type, 'Studio');
  assert.equal(pub.decision_reason, 'no_location');
  assert.deepEqual(pub.parsedRooms, { bedrooms: 2 });
  assert.deepEqual(pub.parsedAmenities, { wifi: true });
  assert.deepEqual(pub.images, ['https://scontent.xx.fbcdn.net/a.jpg']);
  assert.equal(priv.some_new_field, 'x', 'a field nobody listed is private by default');
  assert.equal(priv.originalText, 'post text', 'post text on a collected listing is private');
  assert.equal(priv.dup_count, marker, 'FieldValues pass through by key');
  assert.equal(priv.type_original, 'Entire place, call 050-1234567');
  assert.equal(priv.decision_detail, 'no_location: near the sea');
  assert.equal(priv.rawRoomText, '2 rooms');
  assert.equal(priv.rawDateText, 'b');
  assert.deepEqual(priv.amenities_other, ['x']);
  assert.deepEqual(priv.images_blocked, ['https://pps.whatsapp.net/b.jpg']);

  const owned = splitListing({ originalText: 'mine', authorName: 'Me', ownerId: 'u1', extraction_notes: 'n', type: 'Roommate' }, { owned: true });
  assert.deepEqual(Object.keys(owned.pub).sort(), ['authorName', 'originalText', 'ownerId', 'type']);
  assert.deepEqual(Object.keys(owned.priv), ['extraction_notes']);
});

test('every field the site reads from a listing is public, or deliberately not', () => {
  const lib = src('lib/listingFields.ts');
  const allow = new Set([...lib.matchAll(/'([A-Za-z_]+)'/g)].map(m => m[1]));
  const read = new Set([...src('lib/listingMap.ts').matchAll(/data\.([A-Za-z_]+)/g)].map(m => m[1]));
  // Read for older documents only; private or never written today.
  const notPublic = ['original_text', 'posterName', 'displayAddress', 'rooms', 'sourceGroupName', 'deleted_at'];
  const missing = [...read].filter(f => !allow.has(f) && !notPublic.includes(f)).sort();
  assert.deepEqual(missing, [], 'add these to lib/listingFields.ts or to notPublic here, on purpose');
  for (const f of ['images_cdn', 'source_url']) assert.ok(allow.has(f), `app/saved reads ${f}`);
  for (const f of ['status', 'createdAt', 'city', 'ownerId', 'postedAt']) assert.ok(allow.has(f), `queries use ${f}`);
});

test('owners can set only owner-editable fields, all public on owned listings', async () => {
  const { OWNER_EDITABLE, ownerFields } = await import('../../lib/ownerListing.ts');
  const { isPublicField } = await import('../../lib/listingFields.ts');
  for (const f of OWNER_EDITABLE) assert.ok(isPublicField(f, true), f);
  const picked = ownerFields({ price: 1, originalText: 'x', ownerId: 'someone-else', status: 'active', pipeline_stage: 'pending_extraction', phone_numbers: ['1'], images: [] });
  assert.deepEqual(Object.keys(picked).sort(), ['originalText', 'price']);
  for (const r of ['app/api/listings/route.ts', 'app/api/listings/[id]/route.ts']) {
    assert.match(src(r), /\.\.\.ownerFields\(/, r);
    assert.doesNotMatch(src(r), /\.\.\.data,/, `${r} must not spread the request body`);
  }
  assert.doesNotMatch(src('app/api/listings/route.ts'), /user_\$\{uid\}/, 'photo folders must not carry the user ID');
});

test('pipeline stages write listings only through the allowlist', () => {
  for (const f of ['extract', 'geocode', 'score', 'title', 'publish']) {
    const s = src(`webhook/src/stages/${f}.ts`);
    assert.doesNotMatch(s, /listingRef\.update\(|\bref\.update\(/, `${f} writes a listing directly`);
    assert.match(s, /writeListing\(db, /, f);
  }
  const d = src('webhook/src/stages/dedupe.ts');
  assert.match(d, /splitListing\(newListing, \{ owned: false \}\)/);
  assert.doesNotMatch(d, /batch\.update\(db\.collection\('listings'\)/, 'dup bumps go to the private record');
  assert.match(src('app/api/admin/reparse/route.ts'), /writeListingFields\(adminDb, ref, data, safeUpdates\)/);
  assert.match(src('webhook/src/stages/extract.ts'), /enum: \['Entire Place', 'Room in Shared', 'Studio'\]/);
});

test('photo folders: the listing folder plus older posted-listing folders in our bucket only', async () => {
  const { photoFolders } = await import('../../lib/accountDeletion.ts');
  const B = 'proj.firebasestorage.app';
  assert.deepEqual(photoFolders('L1', undefined, B), ['listings/L1/']);
  assert.deepEqual(photoFolders('L1', [
    `https://storage.googleapis.com/${B}/listings/user_u1_123/image_0.jpg`,
    `https://firebasestorage.googleapis.com/v0/b/${B}/o/listings%2FL1%2Fimage_1.jpg?alt=media`,
    `https://storage.googleapis.com/other-bucket/listings/x/image.jpg`,
    `https://storage.googleapis.com/${B}/listings/a/b/deep.jpg`,
    `https://storage.googleapis.com/${B}/elsewhere/image.jpg`,
    'https://scontent.xx.fbcdn.net/x.jpg', 42,
  ], B).sort(), ['listings/L1/', 'listings/user_u1_123/']);
});

test('migration plan: moved, changed in place, old values kept', async () => {
  const { migrationPlan, stableJson } = await import('../../lib/privateFields.ts');
  const p = migrationPlan({ city: 'TLV', group_name: 'G', decision_reason: 'street: detail', parsedDates: { startDate: 'a', rawDateText: 'b' } });
  assert.deepEqual(p.moved, ['group_name']);
  assert.deepEqual(p.changed.sort(), ['decision_reason', 'parsedDates']);
  assert.equal(p.after.decision_reason, 'street');
  assert.deepEqual(p.before.parsedDates, { startDate: 'a', rawDateText: 'b' });
  assert.equal(stableJson({ b: 1, a: { d: 1, c: 2 } }), stableJson({ a: { c: 2, d: 1 }, b: 1 }), 'key order does not matter');
  assert.deepEqual(migrationPlan({ city: 'TLV', type: 'Studio', status: 'active' }).moved, []);
});
