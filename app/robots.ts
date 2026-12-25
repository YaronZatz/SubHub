import type { MetadataRoute } from 'next';

/**
 * Crawling is allowed on purpose: a page blocked in robots.txt is never fetched, so a
 * crawler would never see its noindex. Indexing is controlled by the noindex header
 * and meta tag instead (lib/indexing.ts, next.config.mjs).
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' } };
}
