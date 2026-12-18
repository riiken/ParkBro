import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ReadinessProbe } from '../readiness.ts';

const check = z.enum(['ok', 'unavailable', 'pending', 'error']);
/** Which build is running, so a deploy can be confirmed from outside: the commit and when this process started. */
const version = z.object({ commit: z.string(), startedAt: z.string() });
const readinessBody = z.object({
  status: z.enum(['ok', 'unavailable']),
  checks: z.object({ database: check, migrations: check }),
  version,
});

export const systemRoutes: FastifyPluginAsync<{ readiness: ReadinessProbe; commit: string }> = async (
  app,
  { readiness, commit },
) => {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const running = { commit, startedAt: new Date().toISOString() };

  r.get(
    '/health/live',
    { schema: { tags: ['system'], response: { 200: z.object({ status: z.literal('ok'), version }) } } },
    async () => ({ status: 'ok' as const, version: running }),
  );

  r.get(
    '/health/ready',
    { schema: { tags: ['system'], response: { 200: readinessBody, 503: readinessBody } } },
    async (_request, reply) => {
      const report = await readiness.check();
      return reply
        .status(report.ready ? 200 : 503)
        .send({ status: report.ready ? 'ok' : 'unavailable', checks: report.checks, version: running });
    },
  );
};
