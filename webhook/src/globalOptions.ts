/**
 * Options for every function in this codebase. Imported first by index.ts so it
 * runs before any function is defined.
 *
 * maxInstances: 20 caps how far each stage scales out (the April 2026 deploy had
 * this cap but it was never committed; without it Cloud Run allows up to 100).
 * Per-function options (region, secrets, memory) still apply on top.
 */
import { setGlobalOptions } from 'firebase-functions/v2';

setGlobalOptions({ maxInstances: 20 });
