/**
 * Which listing fields anyone may read.
 *
 * `listings/{id}` documents are public (firestore.rules), so this is an allowlist:
 * every field not named here is private by default. The pipeline writes such fields
 * to `listing_private/{id}` (webhook/src/listingFields.ts, same lists, compared by a
 * test), the migration moves them there (lib/privateFields.ts), and
 * scripts/check-public-fields.mjs fails when one shows up publicly.
 *
 * Add a field here only when the site reads it from the public document
 * (lib/listingMap.ts, client queries, app/saved) and it holds nothing copied from a
 * post or about a person.
 *
 * Pure module: no imports, so the Cloud Functions copy can be identical.
 */

/** Public on every listing. */
export const PUBLIC_FIELDS: readonly string[] = [
  // What the card, map and listing page show (lib/listingMap.ts)
  'ai_summary', 'titles_by_lang', 'summaryTranslations',
  'price', 'currency', 'startDate', 'endDate', 'datesFlexible', 'is_flexible', 'immediateAvailability', 'rentTerm',
  'type', 'property_type', 'apartment_details', 'parsedRooms', 'parsedAmenities', 'parsedDates',
  'country', 'countryCode', 'city', 'neighborhood', 'neighborhoodTranslations',
  'location', 'locationTranslations', 'locationConfidence', 'fullAddress', 'street', 'lat', 'lng', 'pin_status',
  'images', 'images_cdn', 'sourceUrl', 'source_url',
  'needs_review', 'partialData', 'parserVersion', 'lastParsedAt', 'contentHash',
  // Queries and freshness (services/persistenceService.ts, firestore.indexes.json)
  'status', 'createdAt', 'postedAt',
  // Stage functions are triggered by the public document and act on this field
  'pipeline_stage',
  // A short code only (see decisionCode); the detail is private
  'decision_reason',
];

/**
 * Also public on listings people post themselves (with an ownerId): their own
 * description and display name, which they publish on purpose, and the fields the
 * owner's dashboard uses. On collected listings these are private.
 */
export const OWNER_PUBLIC_FIELDS: readonly string[] = [
  'ownerId', 'originalText', 'authorName', 'amenities', 'photoCount', 'updatedAt', 'paused_at', 'filled_at',
];

/** Keys inside public maps that are private: [map, key, name in listing_private]. */
export const PRIVATE_NESTED: readonly (readonly [string, string, string])[] = [
  ['parsedRooms', 'rawRoomText', 'rawRoomText'],     // text copied from the post
  ['parsedDates', 'rawDateText', 'rawDateText'],     // text copied from the post
  ['parsedAmenities', 'other', 'amenities_other'],   // free text from the model
];

/** Image hosts that serve people's profile pictures, never listing photos. */
export const BLOCKED_IMAGE_HOSTS: readonly string[] = ['pps.whatsapp.net'];

/** A category label such as "Entire Place"; anything longer or odder is model output copied from the post. */
const SHORT_LABEL = /^[A-Za-z][A-Za-z /-]{0,29}$/;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;

export function isPublicField(name: string, owned: boolean): boolean {
  return PUBLIC_FIELDS.includes(name) || (owned && OWNER_PUBLIC_FIELDS.includes(name));
}

/** Public form of `type`: kept if it is a short label, otherwise derived from property_type. */
export function publicType(type: string, propertyType: unknown): string {
  const t = type.trim();
  if (SHORT_LABEL.test(t)) return t;
  if (propertyType === 'studio') return 'Studio';
  if (propertyType === 'private_room' || propertyType === 'shared_room') return 'Room in Shared';
  return 'Entire Place';
}

/** Public form of `decision_reason`: the code before any ':' (e.g. "no_location"), at most 40 characters. */
export function decisionCode(reason: string): string {
  return reason.split(':')[0].trim().slice(0, 40);
}

function blockedImage(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  try { return BLOCKED_IMAGE_HOSTS.includes(new URL(url).hostname.toLowerCase()); } catch { return false; }
}

/**
 * Splits listing data into the part that may be public and the part that must be
 * private. Works on whole documents (the migration) and on pipeline writes alike.
 * Values that are not plain data (FieldValue.delete(), increment) pass through by key.
 *
 * - fields not on the allowlist go to `priv` under the same name;
 * - private keys inside public maps (PRIVATE_NESTED) go to `priv` under their own name;
 * - `type` keeps a short label; the original goes to priv.type_original;
 * - `decision_reason` keeps its code; the full text goes to priv.decision_detail;
 * - images from BLOCKED_IMAGE_HOSTS are dropped; they go to priv.<field>_blocked.
 */
export function splitListing(
  data: Record<string, unknown>,
  { owned }: { owned: boolean },
): { pub: Record<string, unknown>; priv: Record<string, unknown> } {
  const pub: Record<string, unknown> = {};
  const priv: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (!isPublicField(key, owned)) { priv[key] = value; continue; }
    const nested = PRIVATE_NESTED.filter(([map]) => map === key);
    if (nested.length && isPlainObject(value)) {
      const kept = { ...value };
      for (const [, sub, privName] of nested) {
        if (sub in kept) { priv[privName] = kept[sub]; delete kept[sub]; }
      }
      pub[key] = kept;
    } else if (key === 'type' && typeof value === 'string') {
      pub.type = publicType(value, data.property_type);
      if (pub.type !== value) priv.type_original = value;
    } else if (key === 'decision_reason' && typeof value === 'string') {
      pub.decision_reason = decisionCode(value);
      if (pub.decision_reason !== value) priv.decision_detail = value;
    } else if ((key === 'images' || key === 'images_cdn') && Array.isArray(value)) {
      const blocked = value.filter(blockedImage);
      pub[key] = blocked.length ? value.filter(u => !blockedImage(u)) : value;
      if (blocked.length) priv[`${key}_blocked`] = blocked;
    } else {
      pub[key] = value;
    }
  }
  return { pub, priv };
}

/** True when an ownerId names a user (posted listings); collected listings have none. */
export function isOwned(data: Record<string, unknown>): boolean {
  return typeof data.ownerId === 'string' && data.ownerId.length > 0;
}
