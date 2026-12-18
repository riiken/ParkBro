// Which build this web service runs, so a deploy can be confirmed from outside (the API reports its own at
// /api/health/live). Render sets RENDER_GIT_COMMIT; GIT_COMMIT overrides it elsewhere. Only a short commit id.
export const dynamic = 'force-dynamic';

const commit =
  (process.env.GIT_COMMIT ?? process.env.RENDER_GIT_COMMIT ?? 'unknown')
    .replace(/[^0-9a-f]/gi, '')
    .slice(0, 12) || 'unknown';
const startedAt = new Date().toISOString();

export function GET() {
  return Response.json(
    { status: 'ok', service: 'web', version: { commit, startedAt } },
    { headers: { 'cache-control': 'no-store' } },
  );
}
