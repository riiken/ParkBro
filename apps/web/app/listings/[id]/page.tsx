import type { Metadata } from 'next';
import Link from 'next/link';
import { MapView } from '../../../components/map-view';
import { API_ORIGIN } from '../../../lib/api-origin';
import { notFound } from 'next/navigation';
import {
  BoltIcon,
  CalendarIcon,
  CarIcon,
  ChevronLeftIcon,
  ClockIcon,
  KeyIcon,
  PinIcon,
  ShieldIcon,
  StarIcon,
  SunIcon,
  UmbrellaIcon,
} from '../../../components/icons';
import {
  CONNECTOR_LABEL,
  chargingSpeed,
  LEVEL_LABEL,
  MODE_LABEL,
  VEHICLE_LABEL,
  formatDistance,
  formatPrice,
  formatWeekdays,
  formatWindow,
  priceParts,
} from '../../../lib/format';
import { BookBar } from './book-bar';
import { BookingPanel } from './booking-panel';
import { ListingGallery } from './listing-gallery';

interface PublicListing {
  id: string;
  type: 'PARKING' | 'EV_CHARGING';
  title: string;
  description: string;
  rulesText: string;
  areaLabel: string;
  societyName: string | null;
  location: { latitude: number; longitude: number; precision: 'AREA' | 'PIN'; radiusM: number };
  distanceM: number | null;
  host: { name: string; since: string };
  spaces: number | null;
  parking: {
    covered: boolean;
    level: string;
    maxVehicleClass: string;
    heightCm: number | null;
    lengthCm: number | null;
    security: string[];
    lighting: boolean;
    evReadySocket: boolean;
    tandem: boolean;
  };
  charger: { connectors: string[]; currentType: string; powerKw: number; cableProvided: boolean } | null;
  rates: {
    mode: string;
    unit: string;
    pricePaise: number;
    overnightStart: string | null;
    overnightEnd: string | null;
  }[];
  photos: { url: string; kind: string; width: number; height: number }[];
  schedule: { weekdays: number[]; startLocal: string; endLocal: string }[];
  booking: {
    approvalRequired: boolean;
    minMinutes: number;
    maxMinutes: number;
    leadMinutes: number;
    cancellationPolicy: string;
  };
}

const API = API_ORIGIN;

async function loadListing(
  id: string,
  search: { lat?: string; lng?: string },
): Promise<PublicListing | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const qs =
    search.lat && search.lng
      ? `?lat=${encodeURIComponent(search.lat)}&lng=${encodeURIComponent(search.lng)}`
      : '';
  const res = await fetch(`${API}/api/v1/listings/${id}${qs}`, {
    cache: 'no-store',
    headers: { accept: 'application/json' },
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`listing request failed: ${res.status}`);
  return (await res.json()) as PublicListing;
}

interface PublicReviews {
  count: number;
  average: number | null;
  items: { rating: number; body: string | null; author: string; month: string }[];
}

async function loadReviews(id: string): Promise<PublicReviews | null> {
  const res = await fetch(`${API}/api/v1/listings/${id}/reviews`, {
    cache: 'no-store',
    headers: { accept: 'application/json' },
  });
  return res.ok ? ((await res.json()) as PublicReviews) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const listing = await loadListing((await params).id, {});
  return { title: listing ? `${listing.title} · ${listing.areaLabel}` : 'Listing not found' };
}

const CANCELLATION: Record<string, string> = {
  FLEXIBLE: 'Flexible',
  MODERATE: 'Moderate',
  STRICT: 'Strict',
};
const MODE_ORDER = ['HOURLY', 'CHARGING_SESSION', 'DAILY', 'OVERNIGHT', 'MONTHLY'];
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const WEEK_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function Stars({ rating, size = 15 }: { rating: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} size={size} className={n <= Math.round(rating) ? 'star on' : 'star'} />
      ))}
    </span>
  );
}

const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

/**
 * Public listing (ux-architecture C-04, D-182). Exact location and access details are shown only after booking
 * (L-6): before that, the map shows the area and the page says so.
 */
export default async function ListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    lat?: string;
    lng?: string;
    mode?: string;
    date?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const query = await searchParams;
  const listing = await loadListing((await params).id, query);
  if (!listing) notFound();
  const reviews = await loadReviews(listing.id);
  const p = listing.parking;
  const isEv = listing.type === 'EV_CHARGING';
  const since = new Date(listing.host.since).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const lead = [...listing.rates].sort((a, b) => MODE_ORDER.indexOf(a.mode) - MODE_ORDER.indexOf(b.mode))[0];
  const leadPrice = lead ? priceParts(lead.pricePaise, lead.unit) : null;
  const openDays = new Set(listing.schedule.flatMap((s) => s.weekdays));
  const security = p.security
    .map((s) => (s === 'CCTV' ? 'CCTV' : s[0] + s.slice(1).toLowerCase()))
    .join(', ');
  const average = reviews && reviews.count > 0 ? reviews.average : null;
  const reviewCount = reviews?.count ?? 0;
  const privateLocation = listing.location.precision === 'AREA';

  return (
    <main className="page wide listing-page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/search">
          <ChevronLeftIcon size={16} /> Search
        </Link>
        <span aria-hidden="true">/</span>
        <span>{listing.areaLabel}</span>
      </nav>

      <header className="listing-head">
        <p className="listing-kicker">
          <span className={isEv ? 'kind-pill is-ev' : 'kind-pill'}>
            {isEv ? <BoltIcon size={15} /> : <CarIcon size={15} />}
            {isEv ? 'EV charging' : 'Parking'}
          </span>
          <span className="kind-pill plain">
            {listing.booking.approvalRequired ? 'Request to book' : 'Book instantly'}
          </span>
        </p>
        <h1>{listing.title}</h1>
        <p className="listing-meta">
          <span>
            <PinIcon size={16} />
            {listing.societyName ? `${listing.societyName}, ` : ''}
            {listing.areaLabel}
            {listing.distanceM !== null ? ` · ${formatDistance(listing.distanceM)}` : ''}
          </span>
          {average !== null ? (
            <a href="#reviews">
              <StarIcon size={16} className="star on" />
              <strong>{average}</strong> · {reviewCount} reviews
            </a>
          ) : reviewCount > 0 ? (
            <a href="#reviews">
              {reviewCount} review{reviewCount === 1 ? '' : 's'}
            </a>
          ) : (
            <span>New listing</span>
          )}
        </p>
      </header>

      <ListingGallery photos={listing.photos} title={listing.title} type={listing.type} />

      <div className="listing-layout">
        <div className="listing-main">
          <ul className="highlights" aria-label="At a glance">
            {isEv && listing.charger ? (
              <li>
                <span className="highlight-icon is-ev" aria-hidden="true">
                  <BoltIcon />
                </span>
                <span>
                  <strong>
                    {listing.charger.powerKw} kW {listing.charger.currentType}
                  </strong>
                  <span>{listing.charger.connectors.map((c) => CONNECTOR_LABEL[c] ?? c).join(' · ')}</span>
                </span>
              </li>
            ) : null}
            <li>
              <span className="highlight-icon" aria-hidden="true">
                {p.covered ? <UmbrellaIcon /> : <SunIcon />}
              </span>
              <span>
                <strong>{p.covered ? 'Covered parking' : 'Open-air parking'}</strong>
                <span>{LEVEL_LABEL[p.level] ?? p.level}</span>
              </span>
            </li>
            <li>
              <span className="highlight-icon" aria-hidden="true">
                <CarIcon />
              </span>
              <span>
                <strong>{VEHICLE_LABEL[p.maxVehicleClass] ?? p.maxVehicleClass}</strong>
                <span>Largest vehicle that fits</span>
              </span>
            </li>
            {!isEv || !listing.charger ? (
              <li>
                <span className="highlight-icon" aria-hidden="true">
                  <ShieldIcon />
                </span>
                <span>
                  <strong>{security || 'No security listed'}</strong>
                  <span>{security ? 'On site' : 'Ask the host after booking'}</span>
                </span>
              </li>
            ) : null}
          </ul>

          {listing.description ? <p className="listing-lede">{listing.description}</p> : null}

          <section className="listing-section">
            <h2>The space</h2>
            <ul className="facts">
              <li>
                {p.covered ? 'Covered' : 'Open'} · {LEVEL_LABEL[p.level] ?? p.level}
              </li>
              <li>Fits up to {VEHICLE_LABEL[p.maxVehicleClass] ?? p.maxVehicleClass}</li>
              {p.heightCm ? <li>Height limit {(p.heightCm / 100).toFixed(2)} m</li> : null}
              {p.lengthCm ? <li>Length {(p.lengthCm / 100).toFixed(1)} m</li> : null}
              {security ? <li>Security: {security}</li> : null}
              {p.lighting ? <li>Well lit</li> : null}
              {p.evReadySocket ? <li>EV-ready socket</li> : null}
              {p.tandem ? <li>Tandem space (may need to coordinate with another car)</li> : null}
              {listing.spaces !== null ? <li>{listing.spaces} spaces</li> : null}
            </ul>
          </section>

          {listing.charger ? (
            <section className="listing-section">
              <h2>The charger</h2>
              <ul className="facts">
                <li>
                  {listing.charger.connectors.map((c) => CONNECTOR_LABEL[c] ?? c).join(', ')} ·{' '}
                  {listing.charger.currentType} {listing.charger.powerKw} kW
                </li>
                <li>{chargingSpeed(listing.charger.currentType, listing.charger.powerKw)}</li>
                <li>{listing.charger.cableProvided ? 'Cable provided' : 'Bring your own cable'}</li>
                <li>Parking included while you charge</li>
              </ul>
            </section>
          ) : null}

          <section className="listing-section">
            <h2>When it&apos;s available</h2>
            <ol className="week" aria-hidden="true">
              {WEEK.map((d, i) => (
                <li key={i} className={openDays.has(i + 1) ? 'on' : undefined} title={WEEK_NAMES[i]}>
                  {d}
                </li>
              ))}
            </ol>
            <ul className="schedule">
              {listing.schedule.map((s, i) => (
                <li key={i}>
                  <ClockIcon size={17} />
                  <span>
                    {formatWeekdays(s.weekdays)}, {formatWindow(s.startLocal, s.endLocal)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="small muted">
              These are the host&apos;s open hours. Checking the price for your time also checks it isn&apos;t
              already booked.
            </p>
          </section>

          <section className="listing-section">
            <h2>Where it is</h2>
            <MapView
              label={`Map: ${listing.areaLabel}`}
              center={{ latitude: listing.location.latitude, longitude: listing.location.longitude }}
              zoom={privateLocation ? 14 : 16}
              {...(privateLocation ? { area: { radiusM: listing.location.radiusM } } : {})}
            />
            <p className="map-note">
              <ShieldIcon size={17} />
              <span>
                {privateLocation
                  ? `Somewhere in the shaded area in ${listing.areaLabel}. You get the exact address and directions once you book.`
                  : `${listing.areaLabel}. Exact entry details after you book.`}
              </span>
            </p>
          </section>

          {listing.rulesText ? (
            <section className="listing-section">
              <h2>House rules</h2>
              <p className="rules">{listing.rulesText}</p>
            </section>
          ) : null}

          <section className="listing-section" id="reviews">
            <h2>Reviews</h2>
            {reviews && reviews.count > 0 ? (
              <>
                <div className="review-summary">
                  {reviews.average !== null ? (
                    <>
                      <span className="review-score">{reviews.average}</span>
                      <span>
                        <Stars rating={reviews.average} size={17} />
                        <span className="small muted">{reviews.count} reviews from completed bookings</span>
                      </span>
                    </>
                  ) : (
                    <span className="small muted">
                      {reviews.count} review{reviews.count === 1 ? '' : 's'} from completed bookings. An
                      average rating shows from 3 reviews.
                    </span>
                  )}
                </div>
                <ul className="review-list">
                  {reviews.items.slice(0, 6).map((r, i) => (
                    <li key={i} className="review-card">
                      <div className="review-by">
                        <span className="avatar" aria-hidden="true">
                          {initial(r.author)}
                        </span>
                        <span>
                          <strong>{r.author}</strong>
                          <span className="small muted">{r.month}</span>
                        </span>
                      </div>
                      <Stars rating={r.rating} />
                      {r.body ? <p>{r.body}</p> : null}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="panel-empty">
                <span className="panel-empty-icon" aria-hidden="true">
                  <StarIcon size={18} />
                </span>
                No reviews yet. Reviews come only from people who completed a booking here.
              </p>
            )}
          </section>

          <section className="listing-section host-card">
            <span className="avatar large" aria-hidden="true">
              {initial(listing.host.name)}
            </span>
            <span>
              <strong>Hosted by {listing.host.name}</strong>
              <span className="small muted">On ParkBro since {since}</span>
            </span>
          </section>
        </div>

        <aside className="book-card" id="book" aria-label="Prices and booking">
          {leadPrice ? (
            <p className="book-price">
              {listing.rates.length > 1 ? <span className="muted">From </span> : null}
              <strong>{leadPrice.amount}</strong> <span className="muted">{leadPrice.per}</span>
            </p>
          ) : null}
          <h2 className="book-label">Prices</h2>
          <table className="prices">
            <tbody>
              {listing.rates.map((r) => (
                <tr key={r.mode}>
                  <th scope="row">
                    {MODE_LABEL[r.mode] ?? r.mode}
                    {r.overnightStart && r.overnightEnd ? (
                      <span className="muted small">
                        {' '}
                        ({r.overnightStart}–{r.overnightEnd})
                      </span>
                    ) : null}
                  </th>
                  <td>{formatPrice(r.pricePaise, r.unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="book-policies">
            <li>
              <CalendarIcon size={17} />
              <span>
                Cancellation:{' '}
                {CANCELLATION[listing.booking.cancellationPolicy] ?? listing.booking.cancellationPolicy}
              </span>
            </li>
            <li>
              <KeyIcon size={17} />
              <span>
                {listing.booking.approvalRequired
                  ? 'The host approves each request.'
                  : 'Book instantly, no host approval needed.'}
              </span>
            </li>
            <li>
              <ShieldIcon size={17} />
              <span>
                {privateLocation
                  ? 'The exact address and entry details are shared after you book.'
                  : 'Entry details are shared after you book.'}
              </span>
            </li>
          </ul>
          <div className="book-form">
            <BookingPanel
              assetId={listing.id}
              rates={listing.rates}
              isCharger={isEv}
              fits={{
                maxVehicleClass: listing.parking.maxVehicleClass,
                connectors: listing.charger?.connectors ?? null,
              }}
              defaults={{ mode: query.mode, date: query.date, from: query.from, to: query.to }}
              searchHref="/search"
            />
          </div>
        </aside>
      </div>

      {leadPrice ? (
        <BookBar from={listing.rates.length > 1} amount={leadPrice.amount} per={leadPrice.per} />
      ) : null}
    </main>
  );
}
