import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveMediaDir } from '../../src/platform/providers/media-dir.ts';

describe('resolveMediaDir (D-178)', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'pb-media-'));
  // A path under a regular file can never be created.
  const blocker = path.join(root, 'file');
  writeFileSync(blocker, '');
  const unwritable = path.join(blocker, 'media');

  it('uses the configured folder when it can be written', () => {
    const dir = path.join(root, 'ok');
    expect(resolveMediaDir({ MEDIA_STORAGE_DIR: dir, STAGING: false })).toEqual({ dir, fallback: false });
  });

  it('falls back to a temporary folder on staging only', () => {
    const staging = resolveMediaDir({ MEDIA_STORAGE_DIR: unwritable, STAGING: true });
    expect(staging.fallback).toBe(true);
    expect(staging.dir.startsWith(tmpdir())).toBe(true);
    expect(() => resolveMediaDir({ MEDIA_STORAGE_DIR: unwritable, STAGING: false })).toThrow();
  });
});
