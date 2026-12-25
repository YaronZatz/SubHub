/**
 * Search-engine indexing switch. Off unless ALLOW_INDEXING is exactly "true", so the
 * site stays out of search results until launch. Read at build time by
 * next.config.mjs (X-Robots-Tag header) and at request time by app/layout.tsx
 * (robots meta), so set it for both BUILD and RUNTIME in apphosting.yaml.
 * The hosted.app copy of the site is never indexed (next.config.mjs).
 */
export const allowIndexing = process.env.ALLOW_INDEXING === 'true';
