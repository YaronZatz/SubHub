// Stands in for lib/firebase in the rules test: a Firestore client on the emulator,
// signed in as the user named in globalThis.__TEST_UID.
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

const uid = globalThis.__TEST_UID;
const app = initializeApp({ projectId: 'demo-subhub', apiKey: 'demo' }, `service-${uid}`);
export const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { user_id: uid, sub: uid } });
