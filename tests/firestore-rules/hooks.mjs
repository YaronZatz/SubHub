// Loaded with `node --import`:
// - when services/alertsService.ts imports ../lib/firebase, hand it the emulator
//   client from firebase-mock.mjs instead of the production config;
// - webhook/src is built with tsc, so its sources import each other as `./x.js`.
//   Run straight from source here, those files are `./x.ts`.
import { registerHooks } from 'node:module';

const MOCK = new URL('./firebase-mock.mjs', import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../lib/firebase' && context.parentURL?.includes('/services/alertsService.ts')) {
      return { url: MOCK, shortCircuit: true };
    }
    if (specifier.startsWith('.') && specifier.endsWith('.js') && context.parentURL?.includes('/webhook/src/')) {
      try {
        return next(specifier.replace(/\.js$/, '.ts'), context);
      } catch {
        // A real .js file: fall through.
      }
    }
    return next(specifier, context);
  },
});
