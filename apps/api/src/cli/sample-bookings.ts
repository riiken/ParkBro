/**
 * Sample bookings (D-181): upcoming, finished with two-sided reviews, and one cancelled, so the bookings, inbox,
 * reviews and earnings screens have something to show on staging. Every review says "Sample review".
 * `who` is a sample customer's phone, or 'demo' for the Demo account (9000000000) acting as a customer.
 */
export interface SampleBooking {
  key: string;
  who: string;
  listing: string;
  mode: 'HOURLY' | 'DAILY' | 'CHARGING_SESSION';
  /** Days from today (IST) and local times. Finished bookings are made in the future, then moved back. */
  day: number;
  from: string;
  to: string;
  /** Moves the booking this many days back and completes it (test-style time travel, sample data only). */
  finishedDaysAgo?: number;
  cancel?: boolean;
  review?: { customer: [number, string]; host: [number, string] };
}

export const SAMPLE_BOOKINGS: SampleBooking[] = [
  {
    key: 'sample-b01',
    who: '9000000003',
    listing: 'Covered driveway near Forum Mall',
    mode: 'HOURLY',
    day: 1,
    from: '10:00',
    to: '13:00',
  },
  {
    key: 'sample-b02',
    who: '9000000008',
    listing: '30 kW DC fast charger, Electronic City',
    mode: 'CHARGING_SESSION',
    day: 1,
    from: '15:00',
    to: '16:00',
  },
  {
    key: 'sample-b03',
    who: '9000000010',
    listing: 'Quiet house parking, Jayanagar 4th Block',
    mode: 'HOURLY',
    day: 2,
    from: '09:00',
    to: '18:00',
  },
  {
    key: 'sample-b04',
    who: 'demo',
    listing: 'Open stilt parking off 100 Feet Road',
    mode: 'HOURLY',
    day: 2,
    from: '18:00',
    to: '20:00',
  },
  {
    key: 'sample-b05',
    who: '9000000003',
    listing: 'Gated driveway near Sony World junction',
    mode: 'HOURLY',
    day: 3,
    from: '09:00',
    to: '12:00',
  },
  {
    key: 'sample-b06',
    who: '9000000008',
    listing: '30 kW DC fast charger, Electronic City',
    mode: 'CHARGING_SESSION',
    day: 4,
    from: '19:00',
    to: '22:00',
  },
  {
    key: 'sample-b07',
    who: '9000000003',
    listing: 'Shop lot with guard, HSR Sector 2',
    mode: 'HOURLY',
    day: 20,
    from: '10:00',
    to: '12:00',
    finishedDaysAgo: 3,
    review: {
      customer: [5, 'Sample review: easy to find, the guard waved me in and the bay was wide.'],
      host: [5, 'Sample review: on time and left the bay clean.'],
    },
  },
  {
    key: 'sample-b08',
    who: '9000000008',
    listing: 'Type 2 / CCS2 home charger, Koramangala',
    mode: 'CHARGING_SESSION',
    day: 21,
    from: '11:00',
    to: '13:00',
    finishedDaysAgo: 5,
    review: {
      customer: [4, 'Sample review: charger worked well; the lane is narrow, so reverse in.'],
      host: [5, 'Sample review: polite and unplugged on time.'],
    },
  },
  {
    key: 'sample-b09',
    who: '9000000010',
    listing: 'Gated driveway near Sony World junction',
    mode: 'HOURLY',
    day: 22,
    from: '17:00',
    to: '19:00',
    finishedDaysAgo: 6,
    review: {
      customer: [5, 'Sample review: quiet lane, the host shared clear directions.'],
      host: [4, 'Sample review: no issues, arrived a few minutes early.'],
    },
  },
  {
    key: 'sample-b10',
    who: 'demo',
    listing: 'Basement bay, JP Nagar 2nd Phase',
    mode: 'HOURLY',
    day: 23,
    from: '10:00',
    to: '14:00',
    finishedDaysAgo: 8,
    review: {
      customer: [5, 'Sample review: dry, covered and close to the metro.'],
      host: [5, 'Sample review: a careful driver, welcome back any time.'],
    },
  },
  {
    key: 'sample-b11',
    who: '9000000003',
    listing: 'Covered bay off ITPL Main Road, Whitefield',
    mode: 'HOURLY',
    day: 24,
    from: '12:00',
    to: '15:00',
    finishedDaysAgo: 12,
    review: {
      customer: [4, 'Sample review: good for a day of meetings; the gate opens slowly.'],
      host: [5, 'Sample review: friendly and easy to deal with.'],
    },
  },
  {
    key: 'sample-b12',
    who: '9000000010',
    listing: 'Stilt parking, Marathahalli bridge',
    mode: 'HOURLY',
    day: 5,
    from: '10:00',
    to: '12:00',
    cancel: true,
  },
];
