import { deleteDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

// Early list for instant alerts. One document per user and search, in the
// `alert_requests` collection (rules in firestore.rules). Only the user id is
// stored, never the email: contact details stay in Firebase Auth.

const COLLECTION = 'alert_requests';

/** What the visitor was looking at when they asked for alerts. Prices are ILS per month. */
export interface AlertCriteria {
  city: string | null;
  area: string | null;
  type: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  startDate: string | null;
  endDate: string | null;
  minRooms: number | null;
  query: string | null;
}

const JOINED_KEY = 'subhub:alertsEarlyList';

/** Stable id so asking twice for the same search updates one document. */
function requestId(userId: string, c: AlertCriteria): string {
  const key = JSON.stringify(c);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return `${userId}_${(h >>> 0).toString(36)}`;
}

export const alertsService = {
  async requestAlert(userId: string, criteria: AlertCriteria, language: string): Promise<void> {
    if (!db) throw new Error('Firestore is not configured');
    await setDoc(doc(db, COLLECTION, requestId(userId, criteria)), {
      userId,
      ...criteria,
      language: language === 'he' ? 'he' : 'en',
      createdAt: serverTimestamp(),
    });
    try { window.localStorage.setItem(JOINED_KEY, '1'); } catch { /* storage unavailable */ }
  },

  /** Takes one request off the list again (the rules let people delete their own). */
  async removeRequest(userId: string, criteria: AlertCriteria): Promise<void> {
    if (!db) throw new Error('Firestore is not configured');
    await deleteDoc(doc(db, COLLECTION, requestId(userId, criteria)));
  },

  /** True once this browser has joined the early list, so the feed offer can step back. */
  hasJoined(): boolean {
    try { return window.localStorage.getItem(JOINED_KEY) === '1'; } catch { return false; }
  },
};
