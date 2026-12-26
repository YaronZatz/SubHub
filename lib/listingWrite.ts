import type { DocumentData, DocumentReference, Firestore } from 'firebase-admin/firestore';
import { isOwned, splitListing } from './listingFields.ts';
import { PRIVATE_COLLECTION } from './privateFields.ts';

/**
 * Writes to an existing listing through the public allowlist (lib/listingFields.ts):
 * fields that may not be public go to listing_private/{id} first (merge), then the
 * public part goes to listings/{id}. Same as webhook/src/privateFields.ts writeListing.
 */
export async function writeListingFields(
  db: Firestore,
  ref: DocumentReference,
  current: DocumentData,
  data: Record<string, unknown>,
): Promise<void> {
  const { pub, priv } = splitListing(data, { owned: isOwned(current) });
  if (Object.keys(priv).length) await db.collection(PRIVATE_COLLECTION).doc(ref.id).set(priv, { merge: true });
  if (Object.keys(pub).length) await ref.update(pub);
}
