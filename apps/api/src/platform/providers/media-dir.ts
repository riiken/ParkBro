import { accessSync, constants, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * The folder for listing photos. Staging only (D-178): if MEDIA_STORAGE_DIR can't be written (Render's free plan has
 * no disk at /var/data), photos go to a temporary folder instead of every upload failing; they are lost on restart
 * (the sample-data seed restores its own). Anywhere else an unwritable folder fails start-up.
 */
export function resolveMediaDir(env: { MEDIA_STORAGE_DIR: string; STAGING: boolean }): {
  dir: string;
  fallback: boolean;
} {
  try {
    mkdirSync(env.MEDIA_STORAGE_DIR, { recursive: true });
    accessSync(env.MEDIA_STORAGE_DIR, constants.W_OK);
    return { dir: env.MEDIA_STORAGE_DIR, fallback: false };
  } catch (error) {
    if (!env.STAGING) throw error;
    const dir = path.join(tmpdir(), 'parkbro-media');
    mkdirSync(dir, { recursive: true });
    return { dir, fallback: true };
  }
}
