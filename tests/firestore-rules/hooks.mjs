// Loaded with `node --import`: when services/alertsService.ts imports ../lib/firebase,
// hand it the emulator client from firebase-mock.mjs instead of the production config.
import { registerHooks } from 'node:module';

const MOCK = new URL('./firebase-mock.mjs', import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../lib/firebase' && context.parentURL?.includes('/services/alertsService.ts')) {
      return { url: MOCK, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
