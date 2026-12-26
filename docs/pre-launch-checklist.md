# Pre-launch checklist

Each item needs the owner's approval when it changes production. Tick it with the
date when done.

## Before the next scrape

- [ ] **Redeploy the pipeline functions** from PR #8 (they write through the public
      allowlist, see [public-fields.md](public-fields.md)):
      `firebase deploy --only functions:webhook --project gen-lang-client-0322888127`
- [ ] **Run the allowlist migration** (pilot, then the rest), then
      `npm run check:public-fields` must print `RESULT: clean`.
- [ ] **Upgrade Next.js on main** to 16.5.3 or later if PR #8 is not merged first
      (main locks 16.4.0, which has published critical advisories).

## Launch

- [ ] **support@thesubhub.net works**: MX records exist and a test email arrives.
- [ ] **Merge PR #8** into main (the redesign, private data, real deletes, owner
      routes that accept only owner fields).
- [ ] **Test scrape (step E)**: Gemini returns 200, one small public group, expected
      cost agreed first. Then `npm run check:public-fields` must be clean.
- [ ] **Resume the Apify schedules**, only after the test scrape passes.
- [ ] **Hide paused listings from the public**: while paused, move the listing from
      `listings` to a server-only `paused_listings` collection that only its owner
      can read; resume moves it back with the same ID. (Firestore rules cannot filter
      query results, so moving is the reliable way.)
- [ ] **Turn on indexing**: `ALLOW_INDEXING=true` in `apphosting.yaml` with
      `availability: [BUILD, RUNTIME]`, then roll out. Check that `X-Robots-Tag` is gone
      on thesubhub.net and still present on the hosted.app copy.
- [ ] **Raise `maxInstances`** in `apphosting.yaml` (3 until launch).

## After launch, every scrape

- [ ] `npm run check:public-fields` prints `RESULT: clean`.

## Notes

- The `subhub-scrape` Cloud Scheduler job (us-east4) is **paused**; it called a removed
  route. Delete it or point it somewhere real before resuming it.
- The Firestore backup in `gs://gen-lang-client-0322888127-firestore-backup` deletes
  itself around Jan 8, 2027. If a removal request arrives before then, tell the owner
  before the backup is deleted.
- A missing listing page answers 200 (a "soft 404"); search engines may index it once
  indexing is on.
