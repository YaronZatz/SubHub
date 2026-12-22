// Firestore rules for alert_requests, a full save through services/alertsService.ts,
// and account deletion through lib/accountDeletion.ts.
// Run with `npm run test:rules` (Firestore emulator, demo project, never touches real data).
// Needs the Firebase CLI and Java 11+ on PATH.
import { initializeApp } from 'firebase/app';
import {
  getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, deleteDoc,
  collection, serverTimestamp,
} from 'firebase/firestore';

const PROJECT = 'demo-subhub';
const HOST = '127.0.0.1';
const PORT = 8080;
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

let n = 0;
function client(uid) {
  const db = getFirestore(initializeApp({ projectId: PROJECT, apiKey: 'demo' }, `client-${uid ?? 'anon'}-${n++}`));
  connectFirestoreEmulator(db, HOST, PORT, uid ? { mockUserToken: { user_id: uid, sub: uid } } : undefined);
  return db;
}
async function allowed(name, p) {
  try { await p; check(name, true); } catch (e) { check(name, false, e.code || e.message); }
}
async function denied(name, p) {
  try { await p; check(name, false, 'was allowed'); } catch (e) { check(name, e.code === 'permission-denied', e.code); }
}
const request = (uid, extra = {}) => ({
  userId: uid, city: 'tel-aviv', area: null, type: null, minPrice: null, maxPrice: 6000,
  startDate: '2027-01-10', endDate: null, minRooms: null, query: null, language: 'en',
  createdAt: serverTimestamp(), ...extra,
});

const alice = client('alice');
const bob = client('bob');
const anon = client(null);
const aliceDoc = doc(alice, 'alert_requests', 'alice_abc123');

console.log('-- Rules --');
await allowed('own create', setDoc(aliceDoc, request('alice')));
await allowed('own read', getDoc(aliceDoc));
await allowed('own update (same id again)', setDoc(aliceDoc, request('alice', { maxPrice: 5000 })));
await denied("read another user's doc", getDoc(doc(bob, 'alert_requests', 'alice_abc123')));
await denied("overwrite another user's doc", setDoc(doc(bob, 'alert_requests', 'alice_abc123'), request('bob')));
await denied('write a doc claiming another userId', setDoc(doc(bob, 'alert_requests', 'bob_x1'), request('alice')));
await denied("write under another user's id prefix", setDoc(doc(bob, 'alert_requests', 'alice_zz9'), request('bob')));
await denied("delete another user's doc", deleteDoc(doc(bob, 'alert_requests', 'alice_abc123')));
await denied('signed-out create', setDoc(doc(anon, 'alert_requests', 'anon_x1'), request('anon')));
await denied('signed-out read', getDoc(doc(anon, 'alert_requests', 'alice_abc123')));
await denied('extra field', setDoc(doc(alice, 'alert_requests', 'alice_ext1'), request('alice', { email: 'x@example.com' })));
await denied('query over 200 characters', setDoc(doc(alice, 'alert_requests', 'alice_long1'), request('alice', { query: 'a'.repeat(201) })));
await allowed('query of exactly 200 characters', setDoc(doc(alice, 'alert_requests', 'alice_long2'), request('alice', { query: 'a'.repeat(200) })));
await denied('client-chosen createdAt', setDoc(doc(alice, 'alert_requests', 'alice_ts1'), request('alice', { createdAt: 123 })));
await denied('listing the whole collection', getDocs(collection(alice, 'alert_requests')));
await allowed('own delete', deleteDoc(doc(alice, 'alert_requests', 'alice_long2')));

console.log('-- Full signed-in save through services/alertsService.ts --');
globalThis.__TEST_UID = 'carol';
const { alertsService } = await import('../../services/alertsService.ts');
const { db: carolDb } = await import('./firebase-mock.mjs');
const criteria = {
  city: 'tel-aviv', area: 'florentin', type: 'Entire Place', minPrice: null, maxPrice: 7000,
  startDate: '2027-02-01', endDate: '2027-03-01', minRooms: 2, query: 'balcony',
};
await allowed('first save', alertsService.requestAlert('carol', criteria, 'en'));
await allowed('same search again (different language)', alertsService.requestAlert('carol', criteria, 'he'));
await allowed('a different search', alertsService.requestAlert('carol', { ...criteria, maxPrice: 9000 }, 'en'));

// Count with the emulator's admin bypass ("Bearer owner"), since users cannot list.
const res = await fetch(
  `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/alert_requests?pageSize=100`,
  { headers: { Authorization: 'Bearer owner' } },
);
const docs = (await res.json()).documents ?? [];
const carol = docs.filter(d => d.name.includes('/carol_'));
check('two docs after three saves (asking twice updates one doc)', carol.length === 2, `count=${carol.length}`);
const first = carol.find(d => d.fields.maxPrice?.integerValue === '7000');
check('repeat save updated the first doc (language now he)', first?.fields.language?.stringValue === 'he');
check('stored fields match the search', first?.fields.area?.stringValue === 'florentin'
  && first?.fields.query?.stringValue === 'balcony' && first?.fields.userId?.stringValue === 'carol');
check('no email stored on any doc', docs.every(d => !('email' in d.fields)));
const own = await getDoc(doc(carolDb, 'alert_requests', first?.name.split('/').pop() ?? 'missing'));
check('carol can read her saved search', own.exists());

console.log('-- Account deletion through lib/accountDeletion.ts (admin SDK) --');
const { initializeApp: initAdmin } = await import('firebase-admin/app');
const { getFirestore: adminFirestore } = await import('firebase-admin/firestore');
const { deleteAccountData } = await import('../../lib/accountDeletion.ts');
const admin = adminFirestore(initAdmin({ projectId: PROJECT }, 'admin'));
for (const uid of ['dave', 'erin']) {
  await admin.doc(`listings/${uid}_post`).set({ ownerId: uid, title: 'x' });
  await admin.doc(`saved_listings/${uid}_l1`).set({ userId: uid, listingId: 'l1' });
  await admin.doc(`alert_requests/${uid}_a1`).set({ userId: uid, city: 'tel-aviv' });
  await admin.doc(`alert_requests/${uid}_a2`).set({ userId: uid, city: 'haifa' });
}
const counts = await deleteAccountData(admin, 'dave');
check('deletes the user\'s listings, saved listings and alert requests',
  counts.listings === 1 && counts.saved_listings === 1 && counts.alert_requests === 2, JSON.stringify(counts));
const left = async (col, field, uid) => (await admin.collection(col).where(field, '==', uid).get()).size;
check('nothing of the deleted user remains',
  (await left('listings', 'ownerId', 'dave')) + (await left('saved_listings', 'userId', 'dave')) + (await left('alert_requests', 'userId', 'dave')) === 0);
check('other users keep their data',
  (await left('listings', 'ownerId', 'erin')) === 1 && (await left('saved_listings', 'userId', 'erin')) === 1 && (await left('alert_requests', 'userId', 'erin')) === 2);

const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
