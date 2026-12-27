# Public listing fields

`listings/{id}` documents can be read by anyone. Since December 2026 that is an
allowlist: only the fields below are public, and **everything else is private by
default** (`listing_private/{id}`, server only). The list lives in
[lib/listingFields.ts](../lib/listingFields.ts) (the Cloud Functions copy in
`webhook/src/listingFields.ts` must stay identical; a test checks).

- The pipeline writes through it (`writeListing` in `webhook/src/privateFields.ts`).
- The migration moves older data (`npm run migrate-private-fields`).
- `npm run check:public-fields` reads every listing anonymously and fails on any field
  that is not listed here. Run it after every scrape.

To make a new field public, add it to both copies of `lib/listingFields.ts` only if
the site reads it from the public document and it holds nothing copied from a post
or about a person.

## Review of every field found in production (step G, Dec 26 2026)

### Public: the site reads them

| Field | Why it is public |
|---|---|
| `ai_summary`, `titles_by_lang`, `summaryTranslations` | Card and listing text, search, translations |
| `price`, `currency`, `startDate`, `endDate`, `datesFlexible`, `is_flexible`, `immediateAvailability`, `rentTerm` | Card, listing page, filters |
| `type` (short label only), `property_type` | Badge and filters. Longer values were copied from posts by the model; they become a label, the original is private |
| `apartment_details`, `parsedRooms`, `parsedAmenities`, `parsedDates` | Details and filters, without `rawRoomText`, `rawDateText` and `other` (text copied from the post), which are private |
| `country`, `countryCode`, `city`, `neighborhood`, `neighborhoodTranslations`, `location`, `locationTranslations`, `locationConfidence`, `fullAddress`, `street`, `lat`, `lng`, `pin_status` | Map and address |
| `images`, `images_cdn` | Photos (`images_cdn` is the saved page's fallback), without profile-picture links (`pps.whatsapp.net`) |
| `sourceUrl`, `source_url` | Link to the original public group post |
| `needs_review`, `partialData`, `parserVersion`, `lastParsedAt`, `contentHash` | Read by `lib/listingMap.ts` (quality flags, repost grouping); no post content |
| `status`, `createdAt`, `postedAt` | Queries and freshness |
| `pipeline_stage` | The stage functions are triggered by the public document and act on it |
| `decision_reason` (code only, e.g. `no_location`) | Pipeline bookkeeping; the detail is private |
| Owners' listings only: `ownerId`, `originalText`, `authorName`, `amenities`, `photoCount`, `updatedAt`, `paused_at`, `filled_at` | The owner's own description and name, published on purpose, and their dashboard |

### Private: internal, copied from a post, or unused

| Field | Kind |
|---|---|
| `original_text`, `originalText` (collected), `phone_numbers`, `author_id`, `posterName`, `authorName` (collected) | Post text and poster (first migration) |
| `extraction_notes`, `landmarks`, `language_detected`, `street_number`, `extraction_confidence`, `extractor_version`, `prompt_version` | Model output and versions; notes can quote the post |
| `geocode_city`, `geocode_location_type`, `geocode_partial_match`, `published_at`, `property_type_source` | Pipeline internals |
| `group_name` | Not shown today; could become public with a "source" row |
| `canonical_post_id`, `postID`, `id`, `attachmentUrls`, `likesCount`, `commentsCount`, `lastScrapedAt`, `lastSeenAt`, `dup_count` | Scrape metadata (removal requests read post IDs from the private record) |
| `deleted_at` | Gone with real deletes |
| `type_original`, `decision_detail`, `rawRoomText`, `rawDateText`, `amenities_other`, `images_blocked`, `images_cdn_blocked` | Where the private part of a changed value is kept |
