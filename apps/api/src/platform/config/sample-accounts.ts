/**
 * Sample accounts for development and staging (D-178). These numbers are reserved test numbers: no code is ever sent
 * to them (staging uses the fixed tester code, development prints codes to the log).
 *
 * The admin number is deliberately not here: it is used only by the seed, in-process, and can never sign in on
 * staging.
 */
export const SAMPLE_HOSTS = [
  { phone: '9000000000', name: 'Demo (sample account)', kind: 'INDIVIDUAL', hostName: 'Demo (sample)' },
  { phone: '9000000001', name: 'Meera (sample host)', kind: 'INDIVIDUAL', hostName: 'Meera' },
  { phone: '9000000002', name: 'Arjun (sample host)', kind: 'BUSINESS', hostName: 'Arjun Motors' },
  { phone: '9000000004', name: 'Kavya (sample host)', kind: 'INDIVIDUAL', hostName: 'Kavya (sample)' },
  { phone: '9000000005', name: 'Rahul (sample host)', kind: 'INDIVIDUAL', hostName: 'Rahul (sample)' },
  {
    phone: '9000000006',
    name: 'Green Plug (sample host)',
    kind: 'BUSINESS',
    hostName: 'Green Plug EV (sample)',
  },
  { phone: '9000000007', name: 'Lakshmi (sample host)', kind: 'INDIVIDUAL', hostName: 'Lakshmi (sample)' },
] as const;

export const SAMPLE_CUSTOMERS = [
  { phone: '9000000003', name: 'Priya (sample customer)', plate: 'KA 01 AB 1234', vehicleClass: 'SEDAN' },
  {
    phone: '9000000008',
    name: 'Sameer (sample customer)',
    plate: 'KA 05 MN 4821',
    vehicleClass: 'SUV',
    isEv: true,
    connectors: ['CCS2'],
  },
  {
    phone: '9000000010',
    name: 'Ananya (sample customer)',
    plate: 'KA 03 HT 7310',
    vehicleClass: 'HATCHBACK',
  },
] as const;

export const SAMPLE_ADMIN_PHONE = '9000000009';

/** Numbers that may sign in on staging in addition to STAGING_ALLOWED_PHONES. Never the admin. */
export const SAMPLE_SIGN_IN_PHONES: readonly string[] = [
  ...SAMPLE_HOSTS.map((h) => h.phone),
  ...SAMPLE_CUSTOMERS.map((c) => c.phone),
];
