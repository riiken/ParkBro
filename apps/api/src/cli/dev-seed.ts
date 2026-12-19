import type { LightMyRequestResponse } from 'fastify';
import sharp from 'sharp';
import { buildApp } from '../app.ts';
import { createModules } from '../composition.ts';
import { base32Decode, CURRENT_NOTICE_VERSION, hotp, totpStep } from '../modules/identity/index.ts';
import { databaseReadiness } from '../modules/system/index.ts';
import { loadEnv } from '../platform/config/env.ts';
import { MIGRATIONS_DIR } from '../platform/db/cli-paths.ts';
import { createDb, createPool } from '../platform/db/database.ts';
import { loadMigrations } from '../platform/db/migrator.ts';
import { memoryOtpSender } from '../platform/providers/otp.ts';
import { resolveMediaDir } from '../platform/providers/media-dir.ts';
import { localDiskStorage } from '../platform/providers/object-storage.ts';
import { processListingPhoto } from '../modules/assets/index.ts';
import { fakeProvider } from '../modules/payments/index.ts';
import { SAMPLE_ADMIN_PHONE, SAMPLE_CUSTOMERS, SAMPLE_HOSTS } from '../platform/config/sample-accounts.ts';
import { SAMPLE_BOOKINGS } from './sample-bookings.ts';
import { SAMPLE_LISTINGS, SAMPLE_NOTE, type SampleListing } from './sample-listings.ts';

/**
 * Sample data seed (D-178): sample hosts, approved listings and customers, created through the real API in-process
 * (the same validation, review and privacy rules as the UI). Runs only in development or staging; staging runs it on
 * every API start. Idempotent per item: existing accounts and listings (matched by title) are kept, and listing
 * photos missing from disk (staging has no persistent disk yet) are restored. Usage: pnpm --filter @parkbro/api db:seed
 */
const env = loadEnv();
if (env.NODE_ENV !== 'development' && !env.STAGING) {
  console.error('db:seed runs only in development or staging (STAGING=true)');
  process.exit(2);
}

const CSRF = { 'x-requested-with': 'fetch' };

const pool = createPool(env);
const db = createDb(pool);
const otp = memoryOtpSender();
// In-process only: the seed signs in its own accounts (the admin included), so the staging allowlist doesn't apply.
const { STAGING_ALLOWED_PHONES: _allowlist, ...seedEnv } = env;
// Sample bookings are paid with the payment simulator, in this process only: staging runs a production build, where
// the simulated-checkout route is never registered (composition.ts). With a real provider configured, no sample
// bookings are made.
const simulator = env.PAYMENT_PROVIDER === 'fake' ? fakeProvider() : null;
const modules = createModules(seedEnv, db, {
  otpSender: otp,
  ...(simulator ? { paymentProvider: simulator } : {}),
});
const app = await buildApp({
  env: { ...seedEnv, LOG_LEVEL: 'warn' },
  readiness: databaseReadiness(pool, await loadMigrations(MIGRATIONS_DIR)),
  modules,
});
await app.ready();
const storage = localDiskStorage(resolveMediaDir(env).dir);

let ip = 1;
const request = async (
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  url: string,
  payload: unknown,
  cookie?: string,
  contentType?: string,
) =>
  app.inject({
    method,
    url,
    ...(payload === undefined ? {} : { payload: payload as object }),
    headers: {
      ...CSRF,
      ...(cookie ? { cookie } : {}),
      ...(contentType ? { 'content-type': contentType } : {}),
    },
    remoteAddress: `10.9.0.${(ip++ % 250) + 1}`,
  });
const send = async (
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  url: string,
  payload: unknown,
  cookie?: string,
  contentType?: string,
) => {
  const res = await request(method, url, payload, cookie, contentType);
  if (res.statusCode >= 300) throw new Error(`${method} ${url} → ${res.statusCode} ${res.body}`);
  return res;
};
const cookieOf = (res: LightMyRequestResponse, name: string) => {
  const c = res.cookies.find((x) => x.name === name);
  if (!c) throw new Error(`no ${name} cookie`);
  return `${c.name}=${c.value}`;
};
const clearResend = () => pool.query(`DELETE FROM platform.rate_limit_counters WHERE key LIKE 'otp-send:%'`);

async function signIn(phone: string, name: string) {
  await clearResend();
  const req = await send('POST', '/api/v1/auth/otp/request', { phone });
  const verify = await send('POST', '/api/v1/auth/otp/verify', {
    challengeId: req.json().challengeId,
    code: otp.lastCode(`+91${phone}`) ?? '',
  });
  if (verify.json().status === 'AUTHENTICATED') return cookieOf(verify, '__Host-pb_session');
  const reg = await send('POST', '/api/v1/auth/register', {
    ticket: verify.json().ticket,
    displayName: name,
    ageAttested: true,
    acceptedNoticeVersion: CURRENT_NOTICE_VERSION,
  });
  return cookieOf(reg, '__Host-pb_session');
}

let adminCookie: string | undefined;
/** Signed in only when a listing needs approving. A fresh authenticator secret each time; nobody else holds it. */
async function admin() {
  if (adminCookie) return adminCookie;
  await signIn(SAMPLE_ADMIN_PHONE, 'Sample Admin');
  const grant = await modules.identity.grantPlatformAdmin({
    phone: SAMPLE_ADMIN_PHONE,
    permissions: ['SUPER_ADMIN'],
    grantedBy: null,
    resetAuthenticator: true,
  });
  await clearResend();
  const areq = await send('POST', '/api/admin/auth/otp/request', { phone: SAMPLE_ADMIN_PHONE });
  const aver = await send('POST', '/api/admin/auth/otp/verify', {
    challengeId: areq.json().challengeId,
    code: otp.lastCode(`+91${SAMPLE_ADMIN_PHONE}`) ?? '',
  });
  const secret = new URL(grant.enrollmentUri ?? '').searchParams.get('secret') ?? '';
  const atotp = await send('POST', '/api/admin/auth/totp', {
    ticket: aver.json().ticket,
    code: hotp(base32Decode(secret), totpStep(Math.floor(Date.now() / 1000))),
  });
  adminCookie = cookieOf(atotp, '__Host-pb_admin');
  return adminCookie;
}

/** A plain card, clearly a placeholder: flat colour, a big P (or a plug for chargers) and "Sample photo". */
async function photo(hue: number, label: 'P' | 'EV') {
  const w = 1200;
  const h = 800;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="hsl(${hue % 360},38%,42%)"/><rect x="40" y="40" width="${w - 80}" height="${h - 80}" rx="28" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="6"/><text x="600" y="430" font-size="220" font-weight="700" text-anchor="middle" fill="white" font-family="sans-serif">${label}</text><text x="600" y="600" font-size="56" text-anchor="middle" fill="white" font-family="sans-serif">Sample photo</text></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** A finished sample listing with this title. Drafts a failed run left behind are archived so they are redone. */
async function existingAssetId(title: string, hostCookie: string) {
  const rows = await pool.query<{ id: string; status: string }>(
    `SELECT id, status FROM assets.assets WHERE title = $1 AND status <> 'ARCHIVED' ORDER BY created_at`,
    [title],
  );
  for (const row of rows.rows)
    if (row.status === 'DRAFT') await send('POST', `/api/v1/host/assets/${row.id}/archive`, {}, hostCookie);
  return rows.rows.find((row) => row.status !== 'DRAFT')?.id;
}

async function listing(hostCookie: string, s: SampleListing) {
  const prop = (
    await send(
      'POST',
      '/api/v1/host/properties',
      {
        kind: s.kind ?? 'INDEPENDENT_HOUSE',
        address: s.address,
        latitude: s.lat,
        longitude: s.lng,
        areaLabel: s.area,
      },
      hostCookie,
    )
  ).json();
  const type = s.type ?? 'PARKING';
  const asset = (
    await send(
      'POST',
      '/api/v1/host/assets',
      {
        propertyId: prop.id,
        type,
        title: s.title,
        description: `${SAMPLE_NOTE} ${s.description}`,
        rulesText: 'Please park within the marked bay.',
        accessInstructions: 'Sample instructions: ring the bell at the gate; the bay is on the left.',
      },
      hostCookie,
    )
  ).json();
  const base = `/api/v1/host/assets/${asset.id}`;
  await send(
    'PUT',
    `${base}/parking-details`,
    {
      covered: s.covered ?? true,
      level: s.level ?? 'GROUND',
      maxVehicleClass: s.maxVehicleClass ?? 'SUV',
      security: s.security ?? ['CCTV', 'GATED'],
      lighting: true,
    },
    hostCookie,
  );
  if (type === 'EV_CHARGING') {
    await send(
      'PUT',
      `${base}/charger-details`,
      {
        ...(s.charger ?? {
          connectors: ['TYPE2'],
          currentType: 'AC',
          powerKw: 7.4,
          connectionType: 'EV_METERED',
        }),
        cableProvided: true,
      },
      hostCookie,
    );
    await send('POST', `${base}/attestations`, { kind: 'CHARGER_SAFETY', accepted: true }, hostCookie);
  }
  if (s.units) await send('PUT', `${base}/units`, { labels: s.units }, hostCookie);
  await send(
    'PUT',
    `${base}/rates`,
    { rates: s.rates.map((r) => ({ overnightStart: null, overnightEnd: null, ...r })) },
    hostCookie,
  );
  await send(
    'PUT',
    `${base}/availability-rules`,
    { rules: [{ weekdays: [1, 2, 3, 4, 5, 6, 7], startLocal: '00:00', endLocal: '00:00' }] },
    hostCookie,
  );
  await send('POST', `${base}/attestations`, { kind: 'RIGHT_TO_RENT', accepted: true }, hostCookie);
  await send('POST', `${base}/media?kind=SLOT`, await photo(s.hue, 'P'), hostCookie, 'image/png');
  if (type === 'EV_CHARGING')
    await send('POST', `${base}/media?kind=CHARGER`, await photo(s.hue + 40, 'EV'), hostCookie, 'image/png');
  await send('POST', `${base}/submit`, {}, hostCookie);
  await send('POST', `/api/admin/assets/${asset.id}/approve`, {}, await admin());
}

/** Staging keeps photos on an ephemeral disk for now: put back any sample photo a restart wiped (same key). */
async function restorePhotos(s: SampleListing, assetId: string) {
  const media = await pool.query<{ storage_key: string; kind: string }>(
    `SELECT storage_key, kind FROM assets.asset_media WHERE asset_id = $1 AND removed_at IS NULL`,
    [assetId],
  );
  let restored = 0;
  for (const m of media.rows) {
    if (await storage.get(m.storage_key)) continue;
    const image = await processListingPhoto(
      m.kind === 'CHARGER' ? await photo(s.hue + 40, 'EV') : await photo(s.hue, 'P'),
    );
    await storage.put(m.storage_key, image.data, 'image/webp');
    restored++;
  }
  return restored;
}

/** ISO instant for an IST date `day` days from today, at local `hhmm`. */
function istAt(day: number, hhmm: string) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + day);
  return `${d.toISOString().slice(0, 10)}T${hhmm}:00+05:30`;
}

/** Sample bookings through the real API (quote, book, simulated payment); finished ones are moved back and completed. */
async function sampleBookings(
  cookies: Map<string, string>,
  hostCookieOf: (title: string) => string | undefined,
) {
  let made = 0;
  if (!simulator) {
    console.log('Sample bookings skipped: they need the payment simulator (PAYMENT_PROVIDER=fake).');
    return made;
  }
  for (const b of SAMPLE_BOOKINGS) {
    const cookie = cookies.get(b.who);
    const assetId = await existingAssetId(b.listing, hostCookieOf(b.listing) ?? '');
    if (!cookie || !assetId) continue;
    const existing = await pool.query<{ id: string; status: string }>(
      `SELECT id, status FROM booking.bookings WHERE idempotency_key = $1`,
      [b.key],
    );
    let bookingId = existing.rows[0]?.id;
    if (bookingId && ['PENDING_PAYMENT', 'EXPIRED'].includes(existing.rows[0]?.status ?? '')) {
      // Left unpaid by an earlier run (the checkout step failed on staging before): release it and book again.
      await request('POST', `/api/v1/bookings/${bookingId}/cancel`, {}, cookie);
      await pool.query(`UPDATE booking.bookings SET idempotency_key = $2 WHERE id = $1`, [
        bookingId,
        `${b.key}-unpaid-${bookingId}`.slice(0, 120),
      ]);
      bookingId = undefined;
    }
    if (!bookingId) {
      const vehicles = (await send('GET', '/api/v1/me/vehicles', undefined, cookie)).json() as {
        id: string;
      }[];
      const quote = (
        await send(
          'POST',
          '/api/v1/quotes',
          { assetId, mode: b.mode, start: istAt(b.day, b.from), end: istAt(b.day, b.to) },
          cookie,
        )
      ).json();
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/bookings',
        payload: { quoteId: quote.quoteId, vehicleId: vehicles[0]?.id },
        headers: { ...CSRF, cookie, 'idempotency-key': b.key },
        remoteAddress: '10.9.1.1',
      });
      if (res.statusCode >= 300) throw new Error(`booking ${b.key} → ${res.statusCode} ${res.body}`);
      bookingId = res.json().id as string;
      const payRes = await app.inject({
        method: 'POST',
        url: `/api/v1/bookings/${bookingId}/payments`,
        headers: { ...CSRF, cookie, 'idempotency-key': `pay-${bookingId}` },
        remoteAddress: '10.9.1.1',
      });
      if (payRes.statusCode >= 300) throw new Error(`payment ${b.key} → ${payRes.statusCode} ${payRes.body}`);
      // What the provider's checkout and webhook would do, through the same signature-checked webhook path.
      const orderId = String((payRes.json() as { checkout?: { orderId?: string } }).checkout?.orderId ?? '');
      const hook = simulator.simulate(orderId, 'captured');
      await modules.payments.handleWebhook(hook.rawBody, hook.headers, `seed-${b.key}`);
      if (b.cancel) await send('POST', `/api/v1/bookings/${bookingId}/cancel`, {}, cookie);
      if (b.finishedDaysAgo) {
        await pool.query(
          `UPDATE booking.bookings SET period = tstzrange(lower(period) - make_interval(days => $2), upper(period) - make_interval(days => $2), '[)') WHERE id = $1`,
          [bookingId, b.day + b.finishedDaysAgo],
        );
        await modules.booking.completeFinished();
        // Its messages were written with the original (future) dates; a moved sample booking keeps none of them.
        await pool.query(`DELETE FROM notifications.notifications WHERE link LIKE '%/' || $1`, [bookingId]);
      }
      made++;
    }
    if (b.review) {
      const host = hostCookieOf(b.listing);
      for (const [side, c] of [
        ['customer', cookie],
        ['host', host],
      ] as const) {
        if (!c) continue;
        const state = (await send('GET', `/api/v1/bookings/${bookingId}/review`, undefined, c)).json();
        if (!state.canReview || state.mine) continue;
        const [rating, body] = b.review[side];
        await send('POST', `/api/v1/bookings/${bookingId}/review`, { rating, body }, c);
      }
    }
  }
  return made;
}

try {
  let created = 0;
  let restored = 0;
  const hostCookies: string[] = [];
  for (const h of SAMPLE_HOSTS) {
    const cookie = await signIn(h.phone, h.name);
    const account = await request(
      'POST',
      '/api/v1/host/account',
      { kind: h.kind, displayName: h.hostName },
      cookie,
    );
    if (account.statusCode >= 300 && account.statusCode !== 409)
      throw new Error(`host account ${h.phone} → ${account.statusCode} ${account.body}`);
    hostCookies.push(cookie);
  }
  for (const s of SAMPLE_LISTINGS) {
    const cookie = hostCookies[s.host];
    if (!cookie) throw new Error(`no sample host ${s.host}`);
    const existing = await existingAssetId(s.title, cookie);
    if (existing) {
      restored += await restorePhotos(s, existing);
      continue;
    }
    await listing(cookie, s);
    created++;
  }
  const addVehicle = async (cookie: string, vehicle: object) => {
    const owned = (await send('GET', '/api/v1/me/vehicles', undefined, cookie)).json() as unknown[];
    if (owned.length === 0) await send('POST', '/api/v1/me/vehicles', vehicle, cookie);
  };
  for (const c of SAMPLE_CUSTOMERS) {
    const { phone, name, ...vehicle } = c;
    await addVehicle(await signIn(phone, name), vehicle);
  }
  // The Demo account is a customer too, so one number shows both sides.
  if (hostCookies[0])
    await addVehicle(hostCookies[0], {
      plate: 'KA 51 DM 2026',
      vehicleClass: 'SEDAN',
      isEv: true,
      connectors: ['TYPE2'],
      nickname: 'Demo EV',
    });
  const customerCookies = new Map<string, string>();
  for (const c of SAMPLE_CUSTOMERS) customerCookies.set(c.phone, await signIn(c.phone, c.name));
  if (hostCookies[0]) customerCookies.set('demo', hostCookies[0]);
  const hostCookieOf = (title: string) => {
    const l = SAMPLE_LISTINGS.find((x) => x.title === title);
    return l ? hostCookies[l.host] : undefined;
  };
  const bookingsMade = await sampleBookings(customerCookies, hostCookieOf);
  console.log(
    `Sample data: ${bookingsMade} bookings created, ${created} listings created, ${SAMPLE_LISTINGS.length - created} already present, ${restored} photos restored.`,
  );
  if (env.NODE_ENV === 'development') {
    const fixed = env.OTP_PROVIDER === 'dev-fixed' ? env.OTP_DEV_FIXED_CODE : '(printed in the API log)';
    console.log(`\nSign in at http://localhost:4100 with any of these numbers; code ${fixed}:`);
    for (const h of SAMPLE_HOSTS) console.log(`  Host      ${h.phone}  ${h.name}`);
    for (const c of SAMPLE_CUSTOMERS) console.log(`  Customer  ${c.phone}  ${c.name}`);
  }
} finally {
  await app.close();
  await pool.end();
}
