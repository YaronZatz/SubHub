// Short-lived access token from your gcloud login, with its real expiry, for the
// --project mode of the maintenance scripts. gcloud returns its cached token, which
// can be close to expiring, so the expiry comes from gcloud and the client refreshes
// five minutes before it. Nothing is stored.
import { execSync } from 'node:child_process';

export function gcloudToken() {
  const out = execSync('gcloud config config-helper --format=json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const { access_token, token_expiry } = JSON.parse(out).credential ?? {};
  if (typeof access_token !== 'string' || !access_token) throw new Error('gcloud returned no access token; run `gcloud auth login`.');
  const expiry = Date.parse(token_expiry);
  return { access_token, expiry_date: (Number.isFinite(expiry) ? expiry : Date.now() + 10 * 60_000) - 5 * 60_000 };
}
