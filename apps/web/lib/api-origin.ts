/**
 * Where the web server reaches the API: the /api rewrite (next.config.ts) and server-side fetches use this one value.
 * Render injects the API's private host:port (render.yaml) as API_INTERNAL_HOSTPORT. Staging goes to the API's public
 * address for now: a free-plan Render service can't receive private-network traffic, so the private route returned
 * 500 for every call (D-178). Back to the private route once the API is on a paid plan.
 */
const STAGING_API_PUBLIC_URL = 'https://parkbro-api.onrender.com';

export const API_ORIGIN =
  process.env.API_INTERNAL_URL ??
  (process.env.PARKBRO_STAGING === 'true'
    ? STAGING_API_PUBLIC_URL
    : process.env.API_INTERNAL_HOSTPORT
      ? `http://${process.env.API_INTERNAL_HOSTPORT}`
      : 'http://127.0.0.1:4101');
