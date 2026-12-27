/**
 * Endpoint protection over real HTTP, against a production build (`next start`).
 *
 * Runs only inside the Firestore emulator, with every production credential
 * blanked, so nothing here can reach production data, Gemini or Apify:
 *   npm run build && npm run test:security
 *
 * Three server configurations are started in turn:
 *   1. secrets not configured   -> every protected request is refused
 *   2. secrets configured       -> missing or wrong secret refused, right secret passes the guard
 * plus public pages and the translate route.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const EMU = process.env.FIRESTORE_EMULATOR_HOST;
if (!EMU) {
  throw new Error('Run through `npm run test:security` (needs the Firestore emulator).');
}
if (!existsSync(`${ROOT}.next/BUILD_ID`)) throw new Error('Run `npm run build` first.');

// The server's admin SDK uses the project ID baked into the build; seed the emulator under it.
const envLocal = existsSync(`${ROOT}.env.local`) ? readFileSync(`${ROOT}.env.local`, 'utf8') : '';
const PROJECT = envLocal.match(/^NEXT_PUBLIC_FIREBASE_PROJECT_ID\s*=\s*"?([^"\r\n]+)/m)?.[1] ?? 'demo-subhub';
const DOCS = `http://${EMU}/v1/projects/${PROJECT}/databases/(default)/documents`;
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

const ADMIN = 'admin-test-secret-'.padEnd(48, 'x');
const HOOK = 'webhook-test-secret-'.padEnd(48, 'y');
const PORT = 3210;
const BASE = `http://127.0.0.1:${PORT}`;

const SAFE_ENV = {
  // No production credentials: admin SDK falls back to ADC and talks to the emulators;
  // ADC itself points at a file that does not exist.
  FIREBASE_SERVICE_ACCOUNT_JSON: '',
  ADMIN_SDK_CONFIG: '',
  GOOGLE_APPLICATION_CREDENTIALS: `${ROOT}tests/security/no-such-credentials.json`,
  GEMINI_API_KEY: '',
  API_KEY: '',
  APIFY_API_TOKEN: 'invalid-test-token',
  APIFY_TOKEN: 'invalid-test-token',
  FACEBOOK_APP_SECRET: '',
  // Auth calls go to an address where nothing listens, never to production.
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9',
  NODE_ENV: 'production',
};

let server = null;
let serverLog = '';
async function startServer(extraEnv) {
  await stopServer();
  serverLog = '';
  server = spawn(process.execPath, [`${ROOT}node_modules/next/dist/bin/next`, 'start', '-p', String(PORT)], {
    cwd: ROOT,
    env: { ...process.env, ...SAFE_ENV, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });
  for (let i = 0; i < 120; i++) {
    try { await fetch(`${BASE}/api/cities/nowhere/browse`); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error(`server did not start:\n${serverLog}`);
}
async function stopServer() {
  if (!server) return;
  const s = server; server = null;
  await new Promise((resolve) => { s.once('exit', resolve); s.kill(); setTimeout(resolve, 5000); });
}

const call = (method, path, { headers = {}, body } = {}) =>
  fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    redirect: 'manual',
  });

async function seed(id, fields) {
  const toValue = (v) => typeof v === 'string' ? { stringValue: v }
    : typeof v === 'number' ? { integerValue: String(v) }
    : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } };
  const res = await fetch(`${DOCS}/listings/${id}`, {
    method: 'PATCH', headers: OWNER,
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, toValue(v)])) }),
  });
  assert.equal(res.status, 200, await res.text());
}
async function getDoc(path) {
  const res = await fetch(`${DOCS}/${path}`, { headers: OWNER });
  return res.status === 200 ? res.json() : null;
}
async function count(collection) {
  const res = await fetch(`${DOCS}/${collection}?pageSize=300`, { headers: OWNER });
  return ((await res.json()).documents ?? []).length;
}

// Every protected endpoint, with a body that would do real work if the guard let it through.
const PROTECTED = [
  ['GET', '/api/admin/dedup'],
  ['POST', '/api/admin/dedup'],
  ['POST', '/api/admin/fix-city'],
  ['POST', '/api/admin/ingest', { text: 'test post', url: 'https://facebook.com/groups/1/posts/2' }],
  ['POST', '/api/admin/migrate-status'],
  ['POST', '/api/admin/reparse', { docId: 'sec-test-1' }],
  ['POST', '/api/admin/trigger-apify', { groupUrls: ['https://www.facebook.com/groups/1'] }],
  ['POST', '/api/apify/run', { groupUrls: ['https://www.facebook.com/groups/1'] }],
  ['POST', '/api/apify/run-sync', { groupUrls: ['https://www.facebook.com/groups/1'] }],
  ['GET', '/api/apify/status/abc123'],
];
const RAW_ITEMS = [{ postID: 'planted-1', url: 'https://facebook.com/groups/1/posts/9', text: 'planted post 050-0000000' }];

before(async () => {
  await fetch(`http://${EMU}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await seed('sec-test-1', {
    status: 'active', city: 'Tel Aviv', createdAt: Date.now(), price: 5000,
    ai_summary: 'A sunny room near the beach.', summaryTranslations: { he: 'חדר שטוף שמש ליד הים.' },
    sourceUrl: 'https://www.facebook.com/groups/1/posts/1',
  });
  await seed('sec-test-2', { status: 'active', city: 'Tel Aviv', createdAt: Date.now(), ai_summary: 'Studio in Florentin.' });
});
after(stopServer);

// ─── 1. Secrets not configured ─────────────────────────────────────────────

test('secrets not configured: every protected endpoint refuses, even with a value sent', async () => {
  await startServer({ ADMIN_API_SECRET: '', APIFY_WEBHOOK_SECRET: '' });
  for (const [method, path, body] of PROTECTED) {
    for (const headers of [{}, { Authorization: `Bearer ${ADMIN}` }]) {
      const res = await call(method, path, { headers, body });
      assert.equal(res.status, 401, `${method} ${path} ${JSON.stringify(headers)}`);
    }
  }
  for (const body of [RAW_ITEMS, { datasetId: 'abc', eventType: 'ACTOR.RUN.SUCCEEDED' }]) {
    const res = await call('POST', '/api/webhook/apify', { headers: { 'X-Webhook-Secret': HOOK }, body });
    assert.equal(res.status, 401);
  }
});

test('the debug route is gone and fix-city no longer answers GET', async () => {
  assert.equal((await call('GET', '/api/admin/debug')).status, 404);
  assert.equal((await call('GET', '/api/admin/fix-city')).status, 405);
});

// ─── 2. Secrets configured ─────────────────────────────────────────────────

test('secrets configured: missing or wrong secret refused', async () => {
  await startServer({ ADMIN_API_SECRET: ADMIN, APIFY_WEBHOOK_SECRET: HOOK });
  for (const [method, path, body] of PROTECTED) {
    for (const headers of [{}, { Authorization: 'Bearer wrong-secret' }, { Authorization: `Bearer ${HOOK}` }, { 'X-Webhook-Secret': ADMIN }]) {
      const res = await call(method, path, { headers, body });
      assert.equal(res.status, 401, `${method} ${path} ${JSON.stringify(headers)}`);
    }
  }
  for (const headers of [{}, { 'X-Webhook-Secret': 'wrong' }, { 'X-Webhook-Secret': ADMIN }, { Authorization: `Bearer ${ADMIN}` }]) {
    const res = await call('POST', '/api/webhook/apify', { headers, body: RAW_ITEMS });
    assert.equal(res.status, 401, JSON.stringify(headers));
  }
});

test('right secret passes the guard: admin dry run reads, webhook refuses raw items', async () => {
  const res = await call('GET', '/api/admin/dedup', { headers: { Authorization: `Bearer ${ADMIN}` } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).totalDocs, 2);
  const hook = await call('POST', '/api/webhook/apify', { headers: { 'X-Webhook-Secret': HOOK }, body: RAW_ITEMS });
  assert.equal(hook.status, 400, 'raw post items are not accepted even with the secret');
  assert.equal((await hook.json()).error, 'Unsupported payload');
});

test('nothing was written by any refused request', async () => {
  await new Promise((r) => setTimeout(r, 1000));
  assert.equal(await count('raw_posts'), 0);
  assert.equal(await count('listings'), 2);
});

// ─── Public site and translate ─────────────────────────────────────────────

test('public pages and the public API still work', async () => {
  for (const path of ['/', '/city/tel-aviv', '/listing/sec-test-1', '/how-it-works', '/saved', '/post', '/api/cities/tel-aviv/browse']) {
    const res = await call('GET', path);
    assert.ok(res.status === 200, `${path} -> ${res.status}`);
  }
});

test('search engines are kept out: noindex header and meta, robots.txt allows crawling', async () => {
  for (const path of ['/', '/city/tel-aviv', '/listing/sec-test-1', '/api/cities/tel-aviv/browse']) {
    const res = await call('GET', path);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow', path);
    if (!path.startsWith('/api/')) assert.match(await res.text(), /<meta name="robots" content="noindex, nofollow"/, path);
  }
  const robots = await call('GET', '/robots.txt');
  assert.equal(robots.status, 200);
  const body = await robots.text();
  assert.match(body, /Allow: \//);
  assert.doesNotMatch(body, /Disallow/);
});

test('translate: bad input 400, unknown listing 404, stored translation reused', async () => {
  const ip = { 'X-Forwarded-For': '198.51.100.1' };
  assert.equal((await call('POST', '/api/translate', { headers: ip, body: 'not json' })).status, 400);
  assert.equal((await call('POST', '/api/translate', { headers: ip, body: { text: 'hello', targetLanguage: 'he' } })).status, 400);
  assert.equal((await call('POST', '/api/translate', { headers: ip, body: { listingId: '../x', targetLanguage: 'he' } })).status, 400);
  assert.equal((await call('POST', '/api/translate', { headers: ip, body: { listingId: 'sec-test-1', targetLanguage: 'xx' } })).status, 400);
  assert.equal((await call('POST', '/api/translate', { headers: ip, body: { listingId: 'sec-test-1', targetLanguage: 'he', field: 'other' } })).status, 400);
  assert.equal((await call('POST', '/api/translate', { headers: ip, body: { listingId: 'missing-id', targetLanguage: 'he' } })).status, 404);
  assert.equal((await call('POST', '/api/translate', { headers: ip, body: { listingId: 'sec-test-1', targetLanguage: 'he', field: 'original' } })).status, 404, 'no public original text');

  const cached = await call('POST', '/api/translate', { headers: ip, body: { listingId: 'sec-test-1', targetLanguage: 'he' } });
  assert.equal(cached.status, 200);
  assert.equal((await cached.json()).translation, 'חדר שטוף שמש ליד הים.');
});

test('translate: caller text is ignored and cannot be planted on a listing', async () => {
  const ip = { 'X-Forwarded-For': '198.51.100.2' };
  const res = await call('POST', '/api/translate', { headers: ip, body: { listingId: 'sec-test-2', targetLanguage: 'fr', text: 'PLANTED: call 050-0000000' } });
  // No Gemini key in this test server, so an uncached translation is unavailable (503), not planted.
  assert.equal(res.status, 503);
  const doc = await getDoc('listings/sec-test-2');
  assert.equal(doc.fields.summaryTranslations, undefined);
  assert.doesNotMatch(JSON.stringify(doc), /PLANTED/);
});

test('translate: rate limited per client, and a forged leading X-Forwarded-For does not reset it', async () => {
  const statuses = [];
  for (let i = 0; i < 31; i++) {
    // Only the last hop (added by Google) identifies the client when the platform
    // header is absent. Whether App Hosting overwrites a forged x-fah-client-ip can
    // only be checked on the live site (see docs/release-checks.md).
    const headers = { 'X-Forwarded-For': `10.0.${i}.1, 198.51.100.3` };
    statuses.push((await call('POST', '/api/translate', { headers, body: { listingId: 'missing-id', targetLanguage: 'he' } })).status);
  }
  assert.deepEqual([...new Set(statuses.slice(0, 30))], [404]);
  assert.equal(statuses[30], 429);
});

test('the test server never used production credentials', () => {
  assert.doesNotMatch(serverLog, /Initialized with ADMIN_SDK_CONFIG service account/);
});
