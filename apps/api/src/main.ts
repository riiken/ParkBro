import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.ts';
import { resolveMediaDir } from './platform/providers/media-dir.ts';
import { createModules } from './composition.ts';
import { databaseReadiness } from './modules/system/index.ts';
import { describeEnv, loadEnv } from './platform/config/env.ts';
import { MIGRATIONS_DIR } from './platform/db/cli-paths.ts';
import { createDb, createPool } from './platform/db/database.ts';
import { loadMigrations } from './platform/db/migrator.ts';
import { startJobRunner, type JobRunner } from './platform/jobs/job-runner.ts';

const env = loadEnv();
const pool = createPool(env);
const db = createDb(pool);
const modules = createModules(env, db);
const migrations = await loadMigrations(MIGRATIONS_DIR);
const app = await buildApp({
  env,
  readiness: databaseReadiness(pool, migrations),
  modules,
});

pool.on('error', (error) => app.log.error({ err: error }, 'idle database client error'));
app.log.info({ config: describeEnv(env) }, 'starting api');
if (process.env.TRUST_PROXY?.trim().toLowerCase() === 'true') {
  app.log.warn(
    "TRUST_PROXY=true is read as 'uniquelocal' (never trust every proxy); set it to uniquelocal (D-175)",
  );
}

if (resolveMediaDir(env).fallback) {
  app.log.warn(
    'MEDIA_STORAGE_DIR is not writable; staging keeps photos in a temporary folder until restart (D-178)',
  );
}

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'shutting down');
  await jobs?.stop();
  await app.close();
  await pool.end();
}
process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));

await app.listen({ host: env.HOST, port: env.PORT });

// After listen: the schedule needs the pgboss schema, which pg-boss creates on first start.
const jobs: JobRunner | undefined = env.JOBS_ENABLED
  ? await startJobRunner({ connectionString: env.DATABASE_URL, jobs: modules.jobs, logger: app.log })
  : undefined;

// Sample data (D-178): a separate process after listen, so a slow or failing seed never blocks the API or health checks.
if (env.SAMPLE_DATA_ON_START) {
  const seed = spawn(process.execPath, [fileURLToPath(new URL('./cli/dev-seed.ts', import.meta.url))], {
    env: process.env,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  seed.on('exit', (code) => {
    if (code === 0) app.log.info('sample data ready');
    else app.log.error({ code }, 'sample data seed failed');
  });
}
