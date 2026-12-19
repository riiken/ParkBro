import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import {
  DEV_ONLY_BLIND_INDEX_KEY,
  DEV_ONLY_FIELD_ENCRYPTION_KEYS,
  loadEnv,
} from '../../src/platform/config/env.ts';
import { SAMPLE_ADMIN_PHONE, SAMPLE_SIGN_IN_PHONES } from '../../src/platform/config/sample-accounts.ts';
import { createPlatformServices } from '../../src/platform/runtime.ts';
import { SAMPLE_LISTINGS, SAMPLE_NOTE } from '../../src/cli/sample-listings.ts';
import { findContactDetails } from '../../src/platform/text/contact-details.ts';

const base = {
  DATABASE_URL: 'postgres://app:pw@db.internal:5432/parkbro',
  FIELD_ENCRYPTION_KEYS: DEV_ONLY_FIELD_ENCRYPTION_KEYS,
  BLIND_INDEX_KEY: DEV_ONLY_BLIND_INDEX_KEY,
  STAGING_ALLOWED_PHONES: '9876543210',
};
const db = { withTables: () => ({}) } as unknown as Kysely<unknown>;

describe('sample accounts (D-178)', () => {
  it('may sign in on staging alongside the testers, but never the sample admin', () => {
    const env = { ...loadEnv(base), STAGING: true };
    const allowed = createPlatformServices(env, db).otpAllowedPhones;
    expect(allowed?.has('+919876543210')).toBe(true);
    for (const phone of SAMPLE_SIGN_IN_PHONES) expect(allowed?.has(`+91${phone}`)).toBe(true);
    expect(allowed?.has(`+91${SAMPLE_ADMIN_PHONE}`)).toBe(false);
  });

  it('are not added when not on staging', () => {
    const allowed = createPlatformServices(loadEnv(base), db).otpAllowedPhones;
    expect(allowed && [...allowed]).toEqual(['+919876543210']);
  });

  it('sample listings are labelled and pass the contact-details filter', () => {
    expect(SAMPLE_LISTINGS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(SAMPLE_LISTINGS.map((l) => l.title)).size).toBe(SAMPLE_LISTINGS.length);
    for (const l of SAMPLE_LISTINGS) {
      expect(l.address.startsWith('Sample address')).toBe(true);
      expect(findContactDetails(l.title)).toBeNull();
      expect(findContactDetails(`${SAMPLE_NOTE} ${l.description}`)).toBeNull();
    }
  });
});

describe('sample bookings (D-181)', () => {
  it('have unique keys, point at sample listings and sample customers, and label every review', async () => {
    const { SAMPLE_BOOKINGS } = await import('../../src/cli/sample-bookings.ts');
    const { SAMPLE_CUSTOMERS } = await import('../../src/platform/config/sample-accounts.ts');
    const keys = SAMPLE_BOOKINGS.map((b) => b.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key).toMatch(/^sample-b\d{2}$/);
    const titles = new Set(SAMPLE_LISTINGS.map((l) => l.title));
    const customers = new Set<string>(SAMPLE_CUSTOMERS.map((c) => c.phone));
    for (const b of SAMPLE_BOOKINGS) {
      expect(titles.has(b.listing), b.listing).toBe(true);
      expect(b.who === 'demo' || customers.has(b.who), b.who).toBe(true);
      if (b.review) {
        // Reviews only on finished bookings, and always marked as sample text.
        expect(b.finishedDaysAgo).toBeGreaterThan(0);
        for (const [rating, body] of [b.review.customer, b.review.host]) {
          expect(rating).toBeGreaterThanOrEqual(1);
          expect(rating).toBeLessThanOrEqual(5);
          expect(body.startsWith('Sample review:')).toBe(true);
          expect(findContactDetails(body)).toBeNull();
        }
      }
    }
  });
});
