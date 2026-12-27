import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import type { Auth } from "firebase/auth";
import { getStorage, type FirebaseStorage } from "firebase/storage";

/**
 * FIREBASE CLIENT CONFIG
 * ----------------------
 * These are PUBLIC client-side keys — safe to hardcode per Firebase docs.
 * They only identify your project; security is enforced by Firestore rules.
 *
 * Source: apphosting.yaml environment variables
 */
export const firebaseConfig = {
    apiKey: "AIzaSyBO1YsFaPoL30LxrW0nsMYR8h2BKzNKe0s",
    authDomain: "gen-lang-client-0322888127.firebaseapp.com",
    projectId: "gen-lang-client-0322888127",
    storageBucket: "gen-lang-client-0322888127.firebasestorage.app",
};

let app: FirebaseApp | undefined;
let db: Firestore | undefined;
let auth: Auth | undefined;
let storage: FirebaseStorage | undefined;

try {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    auth = getAuth(app);
    // Development only: localStorage "subhub_auth_emulator" = "1" sends sign-in to a local
    // Auth emulator (port 9099), so sign-in can be tried without real accounts. Its tokens
    // are not valid against the real project, so nothing can be written with them.
    if (process.env.NODE_ENV !== "production" && typeof window !== "undefined"
        && window.localStorage.getItem("subhub_auth_emulator") === "1") {
        connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    }
    storage = getStorage(app);
    console.log("✅ Firebase initialized successfully for project:", firebaseConfig.projectId);
} catch (error) {
    console.error("❌ Firebase Initialization Failed:", error);
    app = undefined;
    db = undefined;
    auth = undefined;
    storage = undefined;
}

export { db, auth, app, storage };
