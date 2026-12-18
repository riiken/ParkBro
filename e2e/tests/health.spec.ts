import { expect, test } from '@playwright/test';
import { ADMIN_PORT } from '../playwright.config.ts';

// Each service reports which build it runs, so a deploy can be confirmed from outside (D-175).
test('web, admin and API report their version', async ({ request }) => {
  for (const [url, service] of [
    ['/healthz', 'web'],
    [`http://127.0.0.1:${ADMIN_PORT}/healthz`, 'admin'],
  ] as const) {
    const res = await request.get(url);
    expect(res.ok()).toBe(true);
    expect(res.headers()['cache-control']).toContain('no-store');
    expect(await res.json()).toMatchObject({
      status: 'ok',
      service,
      version: { commit: expect.any(String) },
    });
  }
  const api = await request.get('/api/health/live');
  expect(await api.json()).toMatchObject({ status: 'ok', version: { commit: expect.any(String) } });
});
