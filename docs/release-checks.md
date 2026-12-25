# Live checks after merging PR #8

## Rate limit: App Hosting must overwrite a forged x-fah-client-ip

`lib/rateLimit.ts` keys `/api/translate` on `x-fah-client-ip` for requests through
App Hosting. Confirm the platform replaces a value sent by the caller. These
requests ask for a listing that does not exist: no Gemini call, no write.

```bash
for i in $(seq 1 31); do
  curl -s -o /dev/null -w "%{http_code} " -X POST https://thesubhub.net/api/translate \
    -H 'Content-Type: application/json' -H "x-fah-client-ip: 10.9.$i.1" \
    -d '{"listingId":"no-such-listing-check","targetLanguage":"he"}'
done; echo
```

Pass: thirty `404` then `429`. Fail: 31 × `404` (the forged header was used); then
key on the last `X-Forwarded-For` hop instead and repeat.
