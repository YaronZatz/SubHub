// Runs triggers.test.mjs, then allowlist.test.mjs, in the Functions + Firestore emulators with the real
// pipeline code (webhook/lib). The functions need their secrets defined: a dummy
// webhook/.secret.local is created for the run (never real keys) and removed after.
import { existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { execSync } from 'node:child_process';

const secretFile = 'webhook/.secret.local';
if (existsSync(secretFile)) {
  console.error(`${secretFile} exists; move it away first so the test cannot use real keys.`);
  process.exit(2);
}
writeFileSync(secretFile, 'GEMINI_API_KEY=not-a-real-key\nAPIFY_TOKEN=not-a-real-token\nWEBHOOK_SECRET=not-a-real-secret\nGOOGLE_MAPS_API_KEY=not-a-real-key\n');
let code = 0;
try {
  execSync('npm --prefix webhook run build', { stdio: 'inherit' });
  // One file after the other (allowlist.test.mjs starts by emptying the database).
  const node = 'node --experimental-strip-types --no-warnings=ExperimentalWarning --test';
  execSync(`firebase emulators:exec --only functions,firestore --project demo-subhub "${node} tests/migration-triggers/triggers.test.mjs && ${node} tests/migration-triggers/allowlist.test.mjs"`, { stdio: 'inherit' });
} catch { code = 1; } finally { unlinkSync(secretFile); }
process.exit(code);
