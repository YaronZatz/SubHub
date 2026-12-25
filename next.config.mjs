/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Prevent webpack from bundling Node.js-only packages used in Server Components and API routes.
  serverExternalPackages: ['firebase-admin'],
  // Use default .next so Firebase App Hosting finds the build. For local builds, close other processes (OneDrive, dev server) if .next is locked.

  // Keep search engines out until launch (lib/indexing.ts): noindex on every response
  // unless ALLOW_INDEXING=true at build time. The hosted.app copy is never indexed.
  async headers() {
    const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
    const rules = [
      { source: '/:path*', has: [{ type: 'host', value: '.*\\.hosted\\.app' }], headers: noindex },
    ];
    if (process.env.ALLOW_INDEXING !== 'true') rules.push({ source: '/:path*', headers: noindex });
    return rules;
  },
};

export default nextConfig;
