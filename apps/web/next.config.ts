import type { NextConfig } from 'next';
import { securityHeaders } from '@parkbro/config/security-headers';
import { API_ORIGIN } from './lib/api-origin';

const isDev = process.env.NODE_ENV !== 'production';
// Same-origin API (D-033): /api/* on this origin reaches the API service, so session cookies stay first-party.
// In deployed environments the edge does this routing; the rewrite keeps local development identical.
const apiOrigin = API_ORIGIN; // lib/api-origin.ts (D-178)

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The dev-only indicator can't load its styles under our nonce CSP and shows as an empty box.
  devIndicators: false,
  transpilePackages: ['@parkbro/contracts', '@parkbro/config', '@parkbro/web-kit'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiOrigin}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders({ isDev, noIndex: process.env.PARKBRO_STAGING === 'true' }),
      },
    ];
  },
};

export default config;
