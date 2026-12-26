/**
 * The fields an owner may set on a listing they post or edit
 * (components/PostListingModal.tsx, components/EditListingModal.tsx). The API
 * routes take only these from the request body; ownerId, status, dates, photos and
 * every pipeline field are set by the server. All of them are public for owned
 * listings (lib/listingFields.ts), which a test checks.
 */
export const OWNER_EDITABLE = [
  'originalText', 'sourceUrl', 'price', 'currency', 'startDate', 'endDate', 'rentTerm',
  'location', 'city', 'neighborhood', 'lat', 'lng', 'type', 'property_type', 'parsedAmenities', 'amenities',
] as const;

/** The owner-editable fields present in `body`, without undefined values. */
export function ownerFields(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null) return {};
  const src = body as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of OWNER_EDITABLE) if (src[key] !== undefined) out[key] = src[key];
  return out;
}
