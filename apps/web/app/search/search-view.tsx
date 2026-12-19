'use client';

import { ApiError, apiRequest } from '@parkbro/web-kit';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FormError } from '../../components/field';
import {
  BoltIcon,
  CarIcon,
  ChevronRightIcon,
  KeyIcon,
  LocateIcon,
  PinIcon,
  SearchIcon,
  ShieldIcon,
  SlidersIcon,
  SparkIcon,
} from '../../components/icons';
import { Thumb } from '../../components/thumb';
import { MapView } from '../../components/map-view';
import { CONNECTOR_LABEL, MODE_LABEL, VEHICLE_LABEL, formatDistance, formatPrice } from '../../lib/format';
import { todayLocal } from '../../lib/booking';
import { DateInput, TimeInput } from '../../components/date-time-input';
import { Select } from '../../components/select';

interface Place {
  name: string;
  latitude: number;
  longitude: number;
}
interface Prediction {
  placeId: string;
  primaryText: string;
  secondaryText: string;
}
interface Result {
  id: string;
  type: 'PARKING' | 'EV_CHARGING';
  title: string;
  areaLabel: string;
  distanceM: number;
  location: { latitude: number; longitude: number; precision: 'AREA' | 'PIN'; radiusM: number };
  price: { mode: string; unit: string; pricePaise: number };
  photo: { url: string; width: number; height: number } | null;
  covered: boolean;
  security: string[];
  evReady: boolean;
  maxVehicleClass: string;
  approvalRequired: boolean;
  charger: { connectors: string[]; currentType: string; powerKw: number } | null;
}
interface SearchResponse {
  results: Result[];
  nextCursor: string | null;
}

interface AiAnswer {
  id: string;
  filters: {
    type: 'PARKING' | 'EV_CHARGING';
    place: Place | null;
    useMyLocation: boolean;
    mode: string | null;
    date: string | null;
    from: string | null;
    to: string | null;
    maxPricePaise: number | null;
    covered: boolean;
    security: ('CCTV' | 'GUARD' | 'GATED')[];
    evReady: boolean;
    vehicleClass: string | null;
    connector: string | null;
    currentType: 'AC' | 'DC' | null;
    minPowerKw: number | null;
  };
  chips: string[];
  notes: string[];
}

/**
 * Quick starts for the Bengaluru pilot (D-004): well-known areas with their public centre points. A tap runs a real
 * search there; nothing here claims there are spots.
 */
const POPULAR_AREAS: Place[] = [
  { name: 'Koramangala', latitude: 12.9352, longitude: 77.6245 },
  { name: 'Indiranagar', latitude: 12.9784, longitude: 77.6408 },
  { name: 'HSR Layout', latitude: 12.9116, longitude: 77.6474 },
  { name: 'Whitefield', latitude: 12.9698, longitude: 77.75 },
  { name: 'Jayanagar', latitude: 12.925, longitude: 77.5938 },
  { name: 'Electronic City', latitude: 12.8452, longitude: 77.6602 },
  { name: 'MG Road', latitude: 12.9756, longitude: 77.6066 },
  { name: 'Malleshwaram', latitude: 13.0035, longitude: 77.571 },
];

const PARKING_MODES = ['HOURLY', 'DAILY', 'OVERNIGHT', 'MONTHLY'] as const;
const MODE_UNIT: Record<string, string> = {
  HOURLY: 'hour',
  DAILY: 'day',
  OVERNIGHT: 'night',
  MONTHLY: 'month',
};

/** Customer search (ux-architecture C-01–C-03). Times are entered in IST for the Bengaluru pilot (D-004). */
export function SearchView() {
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [type, setType] = useState<'PARKING' | 'EV_CHARGING'>('PARKING');
  const [mode, setMode] = useState('');
  const [date, setDate] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filters, setFilters] = useState({
    covered: false,
    cctv: false,
    guard: false,
    gated: false,
    evReady: false,
    vehicleClass: '',
    connector: '',
    minPowerKw: '',
  });
  const [maxPrice, setMaxPrice] = useState('');
  const [currentType, setCurrentType] = useState('');
  const [sort, setSort] = useState<'distance' | 'price'>('distance');
  const [radiusM, setRadiusM] = useState(3000);
  const [results, setResults] = useState<Result[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [ai, setAi] = useState<AiAnswer | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [pendingRun, setPendingRun] = useState(false);

  useEffect(() => {
    clearTimeout(debounce.current);
    if (query.trim().length < 2 || place?.name === query) {
      setPredictions([]);
      return;
    }
    debounce.current = setTimeout(() => {
      apiRequest<Prediction[]>(`/api/v1/places/autocomplete?q=${encodeURIComponent(query.trim())}`)
        .then(setPredictions)
        .catch(() => setPredictions([]));
    }, 250);
    return () => clearTimeout(debounce.current);
  }, [query, place?.name]);

  const [fitsVehicle, setFitsVehicle] = useState<string | null>(null);
  /** ux §4.4 / BR-12: for a signed-in driver with an EV, start from chargers that fit their car. */
  async function preferMyConnector() {
    try {
      const vehicles =
        await apiRequest<{ plate: string; isEv: boolean; connectors: string[] }[]>('/api/v1/me/vehicles');
      const evCar = vehicles.find((v) => v.isEv && v.connectors.length > 0);
      if (evCar) {
        setFilters((f) => (f.connector ? f : { ...f, connector: evCar.connectors[0] ?? '' }));
        setFitsVehicle(evCar.plate);
      }
    } catch {
      // Signed out or offline: search works without it.
    }
  }

  async function choose(prediction: Prediction) {
    const details = await apiRequest<Place & { placeId: string }>(
      `/api/v1/places/${encodeURIComponent(prediction.placeId)}`,
    );
    setPlace({ name: prediction.primaryText, latitude: details.latitude, longitude: details.longitude });
    setQuery(prediction.primaryText);
    setPredictions([]);
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setError('Location is not available in this browser. Search for a place instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPlace({ name: 'Your location', latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setQuery('Your location');
      },
      () => setError("We couldn't get your location. Search for a place instead."),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  function buildParams(cursor?: string, radius = radiusM): URLSearchParams | null {
    if (!place) return null;
    const p = new URLSearchParams({
      lat: String(place.latitude),
      lng: String(place.longitude),
      type,
      radiusM: String(radius),
      sort,
    });
    const price = Number(maxPrice);
    const pricedMode = mode || (price > 0 ? (type === 'PARKING' ? 'HOURLY' : 'CHARGING_SESSION') : '');
    if (pricedMode) p.set('mode', pricedMode);
    if (price > 0) p.set('maxPricePaise', String(Math.round(price * 100)));
    if (date && from && to) {
      // Pilot: IST (+05:30). A window ending at or before its start time ends the next day.
      const start = new Date(`${date}T${from}:00+05:30`);
      const end = new Date(`${date}T${to}:00+05:30`);
      if (end <= start) end.setDate(end.getDate() + 1);
      p.set('start', start.toISOString());
      p.set('end', end.toISOString());
    }
    if (type === 'PARKING') {
      if (filters.covered) p.set('covered', 'true');
      const security = [filters.cctv && 'CCTV', filters.guard && 'GUARD', filters.gated && 'GATED'].filter(
        Boolean,
      );
      if (security.length) p.set('security', security.join(','));
      if (filters.evReady) p.set('evReady', 'true');
      if (filters.vehicleClass) p.set('vehicleClass', filters.vehicleClass);
    } else {
      if (filters.connector) p.set('connectors', filters.connector);
      if (filters.minPowerKw) p.set('minPowerKw', filters.minPowerKw);
      if (currentType) p.set('currentType', currentType);
    }
    if (cursor) p.set('cursor', cursor);
    return p;
  }

  async function run(options: { append?: boolean; radius?: number } = {}) {
    const params = buildParams(options.append ? (nextCursor ?? undefined) : undefined, options.radius);
    if (!params) {
      setError('Choose a place or use your location first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<SearchResponse>(`/api/v1/listings/search?${params}`);
      setResults((prev) => (options.append && prev ? [...prev, ...res.results] : res.results));
      if (place && !options.append) {
        // Keep the URL shareable and the back button meaningful (deep linking).
        const url = new URLSearchParams({
          lat: String(place.latitude),
          lng: String(place.longitude),
          place: place.name,
          type,
        });
        window.history.replaceState(null, '', `/search?${url}`);
      }
      setNextCursor(res.nextCursor);
    } catch (e) {
      setError(e instanceof ApiError ? e.userMessage : 'Search failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Deep links (/search?lat=&lng=&place=&type=): open with that search already run.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const lat = Number(q.get('lat'));
    const lng = Number(q.get('lng'));
    if (
      !q.get('lat') ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    )
      return;
    const name = (q.get('place') ?? 'Chosen place').slice(0, 80);
    if (q.get('type') === 'EV_CHARGING') setType('EV_CHARGING');
    setPlace({ name, latitude: lat, longitude: lng });
    setQuery(name);
    setPendingRun(true);
  }, []);

  function searchArea(area: Place) {
    setPlace(area);
    setQuery(area.name);
    setPredictions([]);
    setPendingRun(true);
  }

  // Natural-language search (Phase 22): the AI only fills in this form; the regular search decides what's available.
  async function describeSearch(event: FormEvent) {
    event.preventDefault();
    if (aiText.trim().length < 3) return;
    setAiBusy(true);
    setAiError(null);
    setFeedbackSent(false);
    try {
      const answer = await apiRequest<AiAnswer>('/api/v1/ai/search-intent', {
        method: 'POST',
        body: { text: aiText.trim() },
      });
      const f = answer.filters;
      setAi(answer);
      setType(f.type);
      setMode(f.mode && (f.type === 'PARKING' ? f.mode !== 'CHARGING_SESSION' : false) ? f.mode : '');
      setDate(f.date ?? '');
      setFrom(f.from ?? '');
      setTo(f.to ?? '');
      setMaxPrice(f.maxPricePaise != null ? String(f.maxPricePaise / 100) : '');
      setCurrentType(f.currentType ?? '');
      setFilters({
        covered: f.covered,
        cctv: f.security.includes('CCTV'),
        guard: f.security.includes('GUARD'),
        gated: f.security.includes('GATED'),
        evReady: f.evReady,
        vehicleClass: f.vehicleClass ?? '',
        connector: f.connector ?? '',
        minPowerKw: f.minPowerKw != null ? String(f.minPowerKw) : '',
      });
      setResults(null);
      if (f.place) {
        setPlace(f.place);
        setQuery(f.place.name);
        setPredictions([]);
      } else if (f.useMyLocation) {
        locateMe();
      }
      if (f.place || f.useMyLocation) setPendingRun(true);
    } catch (e) {
      setAiError(
        e instanceof ApiError ? e.userMessage : "We couldn't read that. Use the filters below instead.",
      );
    } finally {
      setAiBusy(false);
    }
  }

  // Search once the form reflects the interpreted request (and the device location, if asked for, has arrived);
  // run() reads the state this effect waits for.
  useEffect(() => {
    if (!pendingRun || !place) return;
    setPendingRun(false);
    void run();
  }, [pendingRun, place]);

  async function sendFeedback(helpful: boolean) {
    if (!ai) return;
    setFeedbackSent(true);
    await apiRequest(`/api/v1/ai/search-intent/${ai.id}/feedback`, {
      method: 'POST',
      body: { helpful },
    }).catch(() => undefined);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void run();
  }

  // Carry the chosen window to the listing so its booking box starts there (C-04 → C-05).
  const listingHref = (id: string) => {
    const q = new URLSearchParams();
    if (place) {
      q.set('lat', String(place.latitude));
      q.set('lng', String(place.longitude));
    }
    if (mode) q.set('mode', mode);
    if (date) q.set('date', date);
    if (from && to) {
      q.set('from', from);
      q.set('to', to);
    }
    const qs = q.toString();
    return qs ? `/listings/${id}?${qs}` : `/listings/${id}`;
  };

  const featureTags = (r: Result): string[] =>
    r.charger
      ? [
          ...r.charger.connectors.map((c) => CONNECTOR_LABEL[c] ?? c),
          `${r.charger.currentType} ${r.charger.powerKw} kW`,
        ]
      : [
          r.covered ? 'Covered' : 'Open air',
          ...r.security.map((s) => (s === 'CCTV' ? 'CCTV' : s[0] + s.slice(1).toLowerCase())),
          `Fits ${VEHICLE_LABEL[r.maxVehicleClass] ?? r.maxVehicleClass}`,
          ...(r.evReady ? ['EV-ready'] : []),
        ];

  return (
    <div className="search-page">
      <header className="search-hero">
        <h1>Find {type === 'PARKING' ? 'parking' : 'EV charging'} near you</h1>
        <p className="muted">
          Real availability from hosts nearby. Exact addresses are shared after you book.
        </p>

        <form onSubmit={onSubmit} className="search-bar" noValidate aria-label="Search">
          <fieldset className="type-switch">
            <legend className="visually-hidden">What do you need?</legend>
            {(['PARKING', 'EV_CHARGING'] as const).map((t) => (
              <label key={t} className={type === t ? 'active' : undefined}>
                <input
                  type="radio"
                  name="type"
                  value={t}
                  checked={type === t}
                  onChange={() => {
                    setType(t);
                    if (t === 'EV_CHARGING') void preferMyConnector();
                    setMode('');
                    setSort('distance');
                    setResults(null);
                  }}
                />
                {t === 'PARKING' ? <CarIcon size={18} /> : <BoltIcon size={18} />}
                {t === 'PARKING' ? 'Parking' : 'EV charging'}
              </label>
            ))}
          </fieldset>

          <div className="search-fields">
            <div className="field combobox search-where">
              <label htmlFor="where">Where?</label>
              <div className="input-with-icon">
                <PinIcon size={18} className="input-icon" />
                <input
                  id="where"
                  role="combobox"
                  aria-expanded={predictions.length > 0}
                  aria-controls="where-options"
                  aria-autocomplete="list"
                  autoComplete="off"
                  placeholder="Area or landmark, e.g. Koramangala"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPlace(null);
                  }}
                />
              </div>
              {predictions.length > 0 ? (
                <ul id="where-options" role="listbox" className="options">
                  {predictions.map((p) => (
                    <li key={p.placeId} role="option" aria-selected="false">
                      <button type="button" className="option" onClick={() => void choose(p)}>
                        <strong>{p.primaryText}</strong>{' '}
                        <span className="muted small">{p.secondaryText}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <button type="button" className="link locate" onClick={locateMe}>
                <LocateIcon size={16} /> Use my location
              </button>
            </div>
            {type === 'PARKING' ? (
              <div className="field">
                <label htmlFor="mode">Booking type</label>
                <Select id="mode" value={mode} onValueChange={(value) => setMode(value)}>
                  <option value="">Any</option>
                  {PARKING_MODES.map((m) => (
                    <option key={m} value={m}>
                      {MODE_LABEL[m]}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            <div className="field">
              <label htmlFor="date">Date (optional)</label>
              <DateInput id="date" value={date} onValueChange={setDate} min={todayLocal()} />
            </div>
            <div className="field">
              <label htmlFor="from">From</label>
              <TimeInput id="from" value={from} onValueChange={setFrom} />
            </div>
            <div className="field">
              <label htmlFor="to">Until</label>
              <TimeInput id="to" value={to} onValueChange={setTo} />
            </div>
            <button type="submit" className="search-submit" disabled={busy}>
              <SearchIcon size={18} />
              {busy && !results ? 'Searching…' : 'Search'}
            </button>
          </div>

          <details className="filters">
            <summary>
              <span>
                <SlidersIcon size={18} /> Filters
              </span>
            </summary>
            {type === 'PARKING' ? (
              <div className="checks">
                {(
                  [
                    ['covered', 'Covered'],
                    ['cctv', 'CCTV'],
                    ['guard', 'Guard'],
                    ['gated', 'Gated'],
                    ['evReady', 'EV-ready socket'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="check">
                    <input
                      type="checkbox"
                      checked={filters[key]}
                      onChange={(e) => setFilters({ ...filters, [key]: e.target.checked })}
                    />
                    {label}
                  </label>
                ))}
                <div className="field">
                  <label htmlFor="vehicle">My vehicle</label>
                  <Select
                    id="vehicle"
                    value={filters.vehicleClass}
                    onValueChange={(value) => setFilters({ ...filters, vehicleClass: value })}
                  >
                    <option value="">Any size</option>
                    {Object.entries(VEHICLE_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            ) : (
              <div className="grid">
                <div className="field">
                  <label htmlFor="connector">Connector</label>
                  {fitsVehicle && filters.connector ? (
                    <p className="hint">Showing chargers that fit {fitsVehicle}.</p>
                  ) : null}
                  <Select
                    id="connector"
                    value={filters.connector}
                    onValueChange={(value) => setFilters({ ...filters, connector: value })}
                  >
                    <option value="">Any</option>
                    {Object.entries(CONNECTOR_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="field">
                  <label htmlFor="current">Charging</label>
                  <Select id="current" value={currentType} onValueChange={(value) => setCurrentType(value)}>
                    <option value="">AC or DC</option>
                    <option value="AC">AC (slower)</option>
                    <option value="DC">DC (fast)</option>
                  </Select>
                </div>
                <div className="field">
                  <label htmlFor="power">Minimum power (kW)</label>
                  <input
                    id="power"
                    inputMode="decimal"
                    value={filters.minPowerKw}
                    onChange={(e) => setFilters({ ...filters, minPowerKw: e.target.value })}
                  />
                </div>
              </div>
            )}
            <div className="field">
              <label htmlFor="max-price">
                Max price (₹ per {type === 'EV_CHARGING' ? 'session hour' : (MODE_UNIT[mode] ?? 'hour')})
              </label>
              <input
                id="max-price"
                inputMode="numeric"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <div className="field">
              <label htmlFor="sort">Sort by</label>
              <Select
                id="sort"
                value={sort}
                onValueChange={(value) => setSort(value as 'distance' | 'price')}
              >
                <option value="distance">Nearest</option>
                <option value="price" disabled={type === 'PARKING' && !mode}>
                  Lowest price{type === 'PARKING' && !mode ? ' (choose a booking type)' : ''}
                </option>
              </Select>
            </div>
          </details>
          <FormError message={error} />
        </form>

        <form onSubmit={describeSearch} className="describe" aria-label="Search by description">
          <div className="field">
            <label htmlFor="describe">
              <SparkIcon size={16} /> Describe what you need
            </label>
            <div className="describe-row">
              <input
                id="describe"
                maxLength={300}
                placeholder="e.g. covered parking near Indiranagar tomorrow 9am to 6pm under ₹60"
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
              />
              <button type="submit" className="secondary" disabled={aiBusy || aiText.trim().length < 3}>
                {aiBusy ? 'Reading…' : 'Fill in the search'}
              </button>
            </div>
            <p className="hint">
              We fill in the search for you. Don&apos;t include phone numbers or other personal details.
            </p>
          </div>
          <FormError message={aiError} />
          {ai ? (
            <div className="understood" aria-live="polite">
              <p className="small muted">We understood:</p>
              <ul className="chips">
                {ai.chips.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              {ai.notes.map((n) => (
                <p key={n} className="small muted">
                  {n}
                </p>
              ))}
              <p className="small">
                {feedbackSent ? (
                  'Thanks for the feedback.'
                ) : (
                  <>
                    Did we get it right?{' '}
                    <button type="button" className="link" onClick={() => void sendFeedback(true)}>
                      Yes
                    </button>{' '}
                    <button type="button" className="link" onClick={() => void sendFeedback(false)}>
                      No
                    </button>
                  </>
                )}
              </p>
            </div>
          ) : null}
        </form>
      </header>

      <section aria-live="polite" aria-busy={busy} className="results" aria-label="Results">
        {results === null ? (
          busy ? (
            <div className="results-layout">
              <ul className="result-list" aria-label="Loading results">
                {[0, 1, 2].map((n) => (
                  <li key={n} className="result-card skeleton" />
                ))}
              </ul>
            </div>
          ) : (
            <div className="start-panel">
              <div className="start-areas">
                <h2>Popular areas</h2>
                <p className="muted small">Tap an area to see what&apos;s nearby.</p>
                <ul className="area-chips">
                  {POPULAR_AREAS.map((a) => (
                    <li key={a.name}>
                      <button type="button" className="area-chip" onClick={() => searchArea(a)}>
                        <PinIcon size={16} />
                        {a.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <ul className="trust-list" aria-label="How booking works">
                <li>
                  <span className="trust-icon" aria-hidden="true">
                    <SearchIcon size={20} />
                  </span>
                  <span>
                    <strong>Real availability</strong>
                    <span className="muted small">
                      Times come from each host&apos;s calendar, not guesses.
                    </span>
                  </span>
                </li>
                <li>
                  <span className="trust-icon" aria-hidden="true">
                    <ShieldIcon size={20} />
                  </span>
                  <span>
                    <strong>Private until you book</strong>
                    <span className="muted small">
                      You see the area first; the exact address comes after booking.
                    </span>
                  </span>
                </li>
                <li>
                  <span className="trust-icon" aria-hidden="true">
                    <KeyIcon size={20} />
                  </span>
                  <span>
                    <strong>Clear access</strong>
                    <span className="muted small">
                      Directions and entry instructions sit in your booking.
                    </span>
                  </span>
                </li>
              </ul>
            </div>
          )
        ) : results.length === 0 ? (
          <div className="empty empty-rich">
            <span className="empty-icon" aria-hidden="true">
              <PinIcon size={28} />
            </span>
            <h2>No spots found near {place?.name ?? 'there'}</h2>
            <p className="muted">Try a wider area{date ? ', a different time' : ''} or fewer filters.</p>
            {radiusM < 10_000 ? (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setRadiusM(10_000);
                  void run({ radius: 10_000 });
                }}
              >
                Search within 10 km
              </button>
            ) : null}
            <p className="small muted empty-areas-label">Or try a popular area:</p>
            <ul className="area-chips centered">
              {POPULAR_AREAS.filter((a) => a.name !== place?.name)
                .slice(0, 4)
                .map((a) => (
                  <li key={a.name}>
                    <button type="button" className="area-chip" onClick={() => searchArea(a)}>
                      <PinIcon size={16} />
                      {a.name}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ) : (
          <div className="results-layout">
            <div className="results-main">
              <h2 className="visually-hidden">Results</h2>
              <p className="results-count">
                <strong>
                  {results.length}
                  {nextCursor ? '+' : ''} {results.length === 1 ? 'spot' : 'spots'}
                </strong>{' '}
                <span className="muted">near {place?.name ?? 'you'}</span>
                <span className="results-sort muted small">
                  {sort === 'price' ? 'Lowest price first' : 'Nearest first'}
                </span>
              </p>
              <ul className="result-list">
                {results.map((r) => (
                  <li key={r.id} className="result-card">
                    <Link href={listingHref(r.id)} className="result-link">
                      <span className="result-media">
                        <Thumb photo={r.photo} type={r.type} className="result-photo" />
                        {r.type === 'EV_CHARGING' ? (
                          <span className="photo-badge is-ev">
                            <BoltIcon size={14} /> EV charging
                          </span>
                        ) : null}
                      </span>
                      <span className="result-body">
                        <span className="result-top">
                          <h3>{r.title}</h3>
                          <span className="result-price">
                            {formatPrice(r.price.pricePaise, r.price.unit)}
                          </span>
                        </span>
                        <span className="result-place">
                          <PinIcon size={15} /> {r.areaLabel} · {formatDistance(r.distanceM)}
                        </span>
                        <span className="tag-row">
                          {featureTags(r).map((t) => (
                            <span key={t} className="tag">
                              {t}
                            </span>
                          ))}
                        </span>
                        <span className="result-foot">
                          <span className="small muted">
                            {r.approvalRequired ? 'Host approves requests' : 'Book instantly'}
                          </span>
                          <span className="result-cta">
                            View <ChevronRightIcon size={16} />
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {nextCursor ? (
                <button
                  type="button"
                  className="secondary show-more"
                  disabled={busy}
                  onClick={() => void run({ append: true })}
                >
                  {busy ? 'Loading…' : 'Show more'}
                </button>
              ) : null}
            </div>
            {place ? (
              <div className="results-aside">
                <MapView
                  label="Map of results"
                  center={{ latitude: place.latitude, longitude: place.longitude }}
                  points={results.map((r) => ({
                    id: r.id,
                    latitude: r.location.latitude,
                    longitude: r.location.longitude,
                    label: formatPrice(r.price.pricePaise, r.price.unit),
                    href: listingHref(r.id),
                  }))}
                  className="results-map"
                />
                <p className="small muted map-caption">Pins show the area, not the exact spot.</p>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
