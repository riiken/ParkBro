/**
 * Sample listings (D-178). Every one is made up: the addresses are invented, the photos are plain cards that say
 * "Sample photo", and each description opens with SAMPLE_NOTE so nobody mistakes them for real places.
 */
export const SAMPLE_NOTE = 'Sample listing for testing, not a real place.';

export interface SampleRate {
  mode: 'HOURLY' | 'DAILY' | 'OVERNIGHT' | 'MONTHLY' | 'CHARGING_SESSION';
  unit: 'PER_HOUR' | 'PER_DAY' | 'PER_NIGHT' | 'PER_MONTH' | 'PER_SESSION';
  pricePaise: number;
  overnightStart?: string;
  overnightEnd?: string;
}

export interface SampleListing {
  /** Index into SAMPLE_HOSTS. */
  host: number;
  title: string;
  address: string;
  area: string;
  lat: number;
  lng: number;
  kind?: 'INDEPENDENT_HOUSE' | 'COMMERCIAL' | 'OFFICE';
  type?: 'PARKING' | 'EV_CHARGING';
  level?: 'BASEMENT' | 'STILT' | 'GROUND' | 'OPEN_LOT' | 'MULTI_LEVEL';
  covered?: boolean;
  maxVehicleClass?: 'HATCHBACK' | 'SEDAN' | 'SUV' | 'MUV';
  security?: ('CCTV' | 'GUARD' | 'GATED')[];
  units?: string[];
  charger?: {
    connectors: ('TYPE2' | 'CCS2' | 'BHARAT_AC001' | 'BHARAT_DC001' | 'IEC_15A')[];
    currentType: 'AC' | 'DC';
    powerKw: number;
    connectionType: 'DOMESTIC' | 'EV_METERED' | 'COMMERCIAL';
  };
  rates: SampleRate[];
  description: string;
  /** Photo card colour, 0–359. */
  hue: number;
}

const hourly = (rupees: number): SampleRate => ({
  mode: 'HOURLY',
  unit: 'PER_HOUR',
  pricePaise: rupees * 100,
});
const daily = (rupees: number): SampleRate => ({ mode: 'DAILY', unit: 'PER_DAY', pricePaise: rupees * 100 });
const monthly = (rupees: number): SampleRate => ({
  mode: 'MONTHLY',
  unit: 'PER_MONTH',
  pricePaise: rupees * 100,
});
const overnight = (rupees: number): SampleRate => ({
  mode: 'OVERNIGHT',
  unit: 'PER_NIGHT',
  pricePaise: rupees * 100,
  overnightStart: '20:00',
  overnightEnd: '08:00',
});
const chargeHour = (rupees: number): SampleRate => ({
  mode: 'CHARGING_SESSION',
  unit: 'PER_HOUR',
  pricePaise: rupees * 100,
});
const chargeSession = (rupees: number): SampleRate => ({
  mode: 'CHARGING_SESSION',
  unit: 'PER_SESSION',
  pricePaise: rupees * 100,
});

export const SAMPLE_LISTINGS: SampleListing[] = [
  // Demo (sample account): host and customer in one, so one number shows both sides.
  {
    host: 0,
    title: 'Gated driveway near Sony World junction',
    address: 'Sample address, 3rd Cross, Koramangala 1st Block, Bengaluru',
    area: 'Koramangala',
    lat: 12.9334,
    lng: 77.6268,
    description: 'Gated driveway for one car. Easy in and out, lit at night.',
    rates: [hourly(40), daily(240), overnight(150)],
    hue: 32,
  },
  {
    host: 0,
    title: 'Home AC charger with covered bay, BTM',
    address: 'Sample address, 16th Main, BTM 2nd Stage, Bengaluru',
    area: 'BTM Layout',
    lat: 12.9166,
    lng: 77.6101,
    type: 'EV_CHARGING',
    charger: { connectors: ['TYPE2'], currentType: 'AC', powerKw: 7.4, connectionType: 'EV_METERED' },
    description: '7.4 kW wallbox on its own meter, with a covered bay while you charge. Cable provided.',
    rates: [chargeHour(110)],
    hue: 152,
  },
  // Meera: the original sample host.
  {
    host: 1,
    title: 'Covered driveway near Forum Mall',
    address: 'Sample address, 5th Cross, Koramangala 4th Block, Bengaluru',
    area: 'Koramangala',
    lat: 12.9352,
    lng: 77.6245,
    description: 'Covered, gated driveway in a quiet lane. Five minutes walk to Forum Mall.',
    rates: [hourly(40), daily(250), overnight(150), monthly(3000)],
    hue: 210,
  },
  {
    host: 1,
    title: 'Open stilt parking off 100 Feet Road',
    address: 'Sample address, 12th Main, Indiranagar, Bengaluru',
    area: 'Indiranagar',
    lat: 12.9719,
    lng: 77.6412,
    level: 'STILT',
    covered: false,
    description: 'Stilt-level bay in an independent house, suits sedans and SUVs.',
    rates: [hourly(30), daily(200)],
    hue: 30,
  },
  {
    host: 1,
    title: 'Monthly bay near Indiranagar metro',
    address: 'Sample address, 1st Stage, Indiranagar, Bengaluru',
    area: 'Indiranagar',
    lat: 12.9784,
    lng: 77.6386,
    level: 'GROUND',
    description: 'For regular commuters: a reserved bay three minutes from the metro station.',
    rates: [monthly(3500), daily(220)],
    hue: 12,
  },
  // Arjun Motors: a business with several bays.
  {
    host: 2,
    title: 'Shop lot with guard, HSR Sector 2',
    address: 'Sample address, 27th Main, HSR Layout Sector 2, Bengaluru',
    area: 'HSR Layout',
    lat: 12.9116,
    lng: 77.6474,
    kind: 'COMMERCIAL',
    level: 'OPEN_LOT',
    covered: false,
    security: ['CCTV', 'GUARD'],
    units: ['A1', 'A2', 'A3'],
    description: 'Three bays in front of our showroom. Security guard on duty 8 am to 10 pm.',
    rates: [hourly(25), daily(150)],
    hue: 140,
  },
  {
    host: 2,
    title: 'Type 2 / CCS2 home charger, Koramangala',
    address: 'Sample address, 1st Cross, Koramangala 6th Block, Bengaluru',
    area: 'Koramangala',
    lat: 12.9385,
    lng: 77.6199,
    type: 'EV_CHARGING',
    charger: { connectors: ['TYPE2', 'CCS2'], currentType: 'AC', powerKw: 7.4, connectionType: 'EV_METERED' },
    description: '7.4 kW AC wallbox with parking bay. Cable provided.',
    rates: [chargeHour(120)],
    hue: 280,
  },
  {
    host: 2,
    title: 'Workshop forecourt, Bellandur',
    address: 'Sample address, Outer Ring Road service lane, Bellandur, Bengaluru',
    area: 'Bellandur',
    lat: 12.926,
    lng: 77.6762,
    kind: 'COMMERCIAL',
    level: 'OPEN_LOT',
    covered: false,
    security: ['CCTV'],
    units: ['F1', 'F2'],
    maxVehicleClass: 'MUV',
    description: 'Two wide bays in front of our workshop, close to the tech parks.',
    rates: [hourly(30), daily(180), monthly(2800)],
    hue: 96,
  },
  // Kavya: south Bengaluru homes.
  {
    host: 3,
    title: 'Quiet house parking, Jayanagar 4th Block',
    address: 'Sample address, 32nd Cross, Jayanagar 4th Block, Bengaluru',
    area: 'Jayanagar',
    lat: 12.925,
    lng: 77.5938,
    description: 'Inside our compound gate, near the shopping complex. Hatchbacks and sedans.',
    maxVehicleClass: 'SEDAN',
    rates: [hourly(30), daily(180), overnight(120)],
    hue: 48,
  },
  {
    host: 3,
    title: 'Basement bay, JP Nagar 2nd Phase',
    address: 'Sample address, 9th Cross, JP Nagar 2nd Phase, Bengaluru',
    area: 'JP Nagar',
    lat: 12.9063,
    lng: 77.5857,
    level: 'BASEMENT',
    description: 'Covered basement bay, dry in the monsoon. Gate opened by the owner.',
    rates: [hourly(35), daily(220), monthly(3200)],
    hue: 200,
  },
  {
    host: 3,
    title: 'Overnight parking near Jayanagar metro',
    address: 'Sample address, 11th Main, Jayanagar 3rd Block, Bengaluru',
    area: 'Jayanagar',
    lat: 12.9302,
    lng: 77.5843,
    covered: false,
    description: 'For residents of nearby flats who need a safe spot overnight.',
    rates: [overnight(100), monthly(2500)],
    hue: 18,
  },
  // Rahul: east Bengaluru.
  {
    host: 4,
    title: 'Covered bay off ITPL Main Road, Whitefield',
    address: 'Sample address, Hoodi Main Road, Whitefield, Bengaluru',
    area: 'Whitefield',
    lat: 12.9698,
    lng: 77.75,
    security: ['CCTV', 'GATED'],
    description: 'Covered bay ten minutes from ITPL. Good for day-long office visits.',
    rates: [hourly(30), daily(200), monthly(3000)],
    hue: 222,
  },
  {
    host: 4,
    title: 'Stilt parking, Marathahalli bridge',
    address: 'Sample address, Munnekollal, Marathahalli, Bengaluru',
    area: 'Marathahalli',
    lat: 12.9569,
    lng: 77.7011,
    level: 'STILT',
    description: 'Stilt bay in a new house, two minutes from the bridge.',
    rates: [hourly(25), daily(160)],
    hue: 260,
  },
  {
    host: 4,
    title: 'SUV-friendly driveway, Whitefield',
    address: 'Sample address, Varthur Road, Whitefield, Bengaluru',
    area: 'Whitefield',
    lat: 12.9591,
    lng: 77.7472,
    maxVehicleClass: 'MUV',
    covered: false,
    description: 'Wide driveway that fits an SUV or MUV. No tight turns.',
    rates: [hourly(30), daily(190), overnight(130)],
    hue: 70,
  },
  // Green Plug EV: a small charging business.
  {
    host: 5,
    title: '30 kW DC fast charger, Electronic City',
    address: 'Sample address, Phase 1, Electronic City, Bengaluru',
    area: 'Electronic City',
    lat: 12.8456,
    lng: 77.6603,
    kind: 'COMMERCIAL',
    type: 'EV_CHARGING',
    level: 'OPEN_LOT',
    covered: false,
    security: ['CCTV', 'GUARD'],
    charger: { connectors: ['CCS2'], currentType: 'DC', powerKw: 30, connectionType: 'COMMERCIAL' },
    description: '30 kW DC charger in our office car park. Most cars get to 80% in about an hour.',
    rates: [chargeSession(450)],
    hue: 120,
  },
  {
    host: 5,
    title: 'AC charging bay, MG Road',
    address: 'Sample address, Brigade Road junction, MG Road, Bengaluru',
    area: 'MG Road',
    lat: 12.9756,
    lng: 77.6066,
    kind: 'OFFICE',
    type: 'EV_CHARGING',
    level: 'BASEMENT',
    security: ['CCTV', 'GUARD'],
    charger: { connectors: ['TYPE2'], currentType: 'AC', powerKw: 11, connectionType: 'COMMERCIAL' },
    description: '11 kW AC charger in an office basement, close to the shops and the metro.',
    rates: [chargeHour(150)],
    hue: 170,
  },
  {
    host: 5,
    title: 'Bharat DC charger, Hebbal',
    address: 'Sample address, Bellary Road, Hebbal, Bengaluru',
    area: 'Hebbal',
    lat: 13.0358,
    lng: 77.597,
    kind: 'COMMERCIAL',
    type: 'EV_CHARGING',
    level: 'OPEN_LOT',
    covered: false,
    security: ['CCTV'],
    charger: { connectors: ['BHARAT_DC001'], currentType: 'DC', powerKw: 15, connectionType: 'COMMERCIAL' },
    description: '15 kW Bharat DC-001 charger, suits older Indian EVs. On the way to the airport.',
    rates: [chargeSession(300)],
    hue: 104,
  },
  // Lakshmi: north and west Bengaluru.
  {
    host: 6,
    title: 'Old-house compound parking, Malleshwaram',
    address: 'Sample address, 8th Cross, Malleshwaram, Bengaluru',
    area: 'Malleshwaram',
    lat: 13.0035,
    lng: 77.571,
    covered: false,
    security: ['GATED'],
    description: 'Shaded compound under a mango tree, near the 8th Cross market.',
    rates: [hourly(25), daily(150), overnight(100)],
    hue: 60,
  },
  {
    host: 6,
    title: 'Home charger, 15A socket, Malleshwaram',
    address: 'Sample address, 15th Cross, Malleshwaram, Bengaluru',
    area: 'Malleshwaram',
    lat: 13.0068,
    lng: 77.5689,
    type: 'EV_CHARGING',
    charger: { connectors: ['IEC_15A'], currentType: 'AC', powerKw: 3.3, connectionType: 'DOMESTIC' },
    description: 'A 15A socket for scooters and small cars that carry their own charger. Slow but steady.',
    rates: [chargeHour(60)],
    hue: 136,
  },
  {
    host: 6,
    title: 'Covered bay near Hebbal flyover',
    address: 'Sample address, Kempapura, Hebbal, Bengaluru',
    area: 'Hebbal',
    lat: 13.0402,
    lng: 77.5921,
    description: 'Covered bay for airport runs: leave the car for a day or two.',
    rates: [daily(200), overnight(140), monthly(2800)],
    hue: 236,
  },
  {
    host: 6,
    title: 'Electronic City Phase 2 driveway',
    address: 'Sample address, Neeladri Road, Electronic City Phase 2, Bengaluru',
    area: 'Electronic City',
    lat: 12.8399,
    lng: 77.6772,
    covered: false,
    description: 'Driveway close to the Phase 2 offices. Monthly bookings welcome.',
    rates: [hourly(20), daily(140), monthly(2200)],
    hue: 84,
  },
];
