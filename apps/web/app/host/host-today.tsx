'use client';

import { ApiError, apiRequest } from '@parkbro/web-kit';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FormError } from '../../components/field';
import { HostGate } from '../../components/host-gate';
import {
  AlertIcon,
  CalendarIcon,
  CarIcon,
  ChevronRightIcon,
  ClockIcon,
  ListIcon,
  PlusIcon,
} from '../../components/icons';
import { Thumb } from '../../components/thumb';
import {
  PILOT_TIMEZONE,
  dateParts,
  daysFromToday,
  formatRupees,
  formatTime,
  formatTimeRange,
  formatWhen,
  relativeDay,
} from '../../lib/booking';
import {
  ASSET_STATUS_LABEL,
  CHECKLIST_LABEL,
  type HostAccount,
  spaceLabel,
  type HostAssetSummary,
  type HostBooking,
} from '../../lib/host';

const ACTIVE = ['CONFIRMED', 'IN_PROGRESS', 'PENDING_PAYMENT'];
const UPCOMING_DAYS = 7;

const todayLabel = new Intl.DateTimeFormat('en-IN', {
  timeZone: PILOT_TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** H-01 Today: action cards in priority order (approvals with deadlines) → the week's arrivals → listings. */
export function HostToday() {
  return <HostGate>{(account) => <Today account={account} />}</HostGate>;
}

function Today({ account }: { account: HostAccount }) {
  const [bookings, setBookings] = useState<HostBooking[] | null>(null);
  const [listings, setListings] = useState<HostAssetSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [b, l] = await Promise.all([
        apiRequest<HostBooking[]>('/api/v1/host/bookings'),
        apiRequest<HostAssetSummary[]>('/api/v1/host/assets'),
      ]);
      setBookings(b);
      setListings(l);
    } catch (e) {
      setError(e instanceof ApiError ? e.userMessage : 'Could not load your hosting summary.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function respond(id: string, action: 'approve' | 'decline') {
    setBusyId(id);
    setError(null);
    try {
      await apiRequest(`/api/v1/host/bookings/${id}/${action}`, { method: 'POST', body: {} });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.userMessage : 'Could not update the request.');
    } finally {
      setBusyId(null);
    }
  }

  const greeting = (
    <header className="host-hero">
      <div>
        <p className="eyebrow">{todayLabel.format(new Date())}</p>
        <h1>Hi {account.displayName}</h1>
        <p className="muted">Here&apos;s what needs you and who&apos;s arriving.</p>
      </div>
      <div className="host-hero-actions">
        <Link className="button" href="/host/listings/new">
          <PlusIcon size={18} /> Add listing
        </Link>
        <Link className="button secondary" href="/host/bookings">
          <CalendarIcon size={18} /> All bookings
        </Link>
      </div>
    </header>
  );

  if (!bookings) {
    return (
      <div>
        {greeting}
        {error ? (
          <div className="state-card" role="alert">
            <FormError message={error} />
            <button type="button" className="secondary" onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : (
          <div aria-busy="true" aria-label="Loading your hosting summary" className="stat-grid">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="stat-card skeleton" />
            ))}
          </div>
        )}
      </div>
    );
  }

  const now = Date.now();
  const requests = bookings.filter((b) => b.status === 'AWAITING_HOST_APPROVAL');
  const problems = bookings.filter((b) => b.issue?.status === 'OPEN');
  const horizon = now + UPCOMING_DAYS * 86_400_000;
  const arrivals = bookings
    .filter((b) => ACTIVE.includes(b.status))
    .filter((b) => new Date(b.start).getTime() < horizon && new Date(b.end).getTime() > now)
    .sort((a, b) => a.start.localeCompare(b.start));
  const arrivingToday = arrivals.filter((b) => daysFromToday(b.start) <= 0).length;
  const live = listings.filter((l) => l.status === 'PUBLISHED');
  const thisMonth = bookings.filter(
    (b) =>
      ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED'].includes(b.status) &&
      new Date(b.start).getMonth() === new Date(now).getMonth() &&
      new Date(b.start).getFullYear() === new Date(now).getFullYear(),
  );

  return (
    <div>
      {greeting}
      {account.status !== 'ACTIVE' ? (
        <p className="notice" role="alert">
          Your host account is {account.status.toLowerCase()}. You can view your listings and bookings;
          contact support to make changes.
        </p>
      ) : null}
      <FormError message={error} />

      <ul className="stat-grid" aria-label="At a glance">
        <li className={`stat-card${requests.length ? ' attention' : ''}`}>
          <span className="stat-icon" aria-hidden="true">
            <ClockIcon size={20} />
          </span>
          <strong>{requests.length}</strong>
          <span>{requests.length === 1 ? 'request' : 'requests'} to answer</span>
        </li>
        <li className="stat-card">
          <span className="stat-icon" aria-hidden="true">
            <CarIcon size={20} />
          </span>
          <strong>{arrivals.length}</strong>
          <span>
            arrivals in {UPCOMING_DAYS} days
            {arrivingToday ? <em> · {arrivingToday} today</em> : null}
          </span>
        </li>
        <li className="stat-card">
          <span className="stat-icon" aria-hidden="true">
            <CalendarIcon size={20} />
          </span>
          <strong>{thisMonth.length}</strong>
          <span>bookings this month</span>
        </li>
        <li className="stat-card">
          <span className="stat-icon" aria-hidden="true">
            <ListIcon size={20} />
          </span>
          <strong>{live.length}</strong>
          <span>live {live.length === 1 ? 'listing' : 'listings'}</span>
        </li>
      </ul>

      {problems.length ? (
        <section aria-labelledby="problems-h" className="panel panel-danger">
          <h2 id="problems-h">
            <AlertIcon size={20} /> Customers who can&apos;t get in
          </h2>
          <ul className="row-list">
            {problems.map((b) => (
              <li key={b.id}>
                <Link href={`/host/bookings/${b.id}`} className="row-link">
                  <span className="row-main">
                    <strong>
                      {b.customer.name} · {b.listing.title}
                    </strong>
                    <span className="muted small">Reported a problem getting in</span>
                  </span>
                  <span className="row-side small">
                    Fix by {b.issue ? formatTime(b.issue.deadlineAt) : ''}
                    <ChevronRightIcon size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="host-columns">
        <div className="host-main">
          <section aria-labelledby="requests-h" className="panel">
            <div className="panel-head">
              <h2 id="requests-h">Requests to respond to</h2>
              {requests.length ? <span className="count-pill">{requests.length}</span> : null}
            </div>
            {requests.length === 0 ? (
              <p className="panel-empty">
                <span className="panel-empty-icon" aria-hidden="true">
                  <ClockIcon size={18} />
                </span>
                No requests waiting. Requests for listings that need your approval show up here.
              </p>
            ) : (
              <ul className="row-list">
                {requests.map((b) => (
                  <li key={b.id} className="request-row">
                    <span className="row-main">
                      <Link href={`/host/bookings/${b.id}`}>
                        {b.customer.name} · {b.listing.title}
                      </Link>
                      <span className="muted small">
                        {b.series ? 'Monthly · ' : ''}
                        {formatWhen(b.start, b.end)} · {formatRupees(b.totalPaise)}
                      </span>
                      {b.approvalExpiresAt ? (
                        <span className="deadline small">Respond by {formatTime(b.approvalExpiresAt)}</span>
                      ) : null}
                    </span>
                    <span className="request-actions">
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => void respond(b.id, 'approve')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        disabled={busyId === b.id}
                        onClick={() => void respond(b.id, 'decline')}
                      >
                        Decline
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="arrivals-h" className="panel">
            <div className="panel-head">
              <h2 id="arrivals-h">Coming up</h2>
              <Link href="/host/bookings" className="panel-link">
                See all <ChevronRightIcon size={16} />
              </Link>
            </div>
            {arrivals.length === 0 ? (
              <p className="panel-empty">
                <span className="panel-empty-icon" aria-hidden="true">
                  <CarIcon size={18} />
                </span>
                No arrivals in the next {UPCOMING_DAYS} days.
              </p>
            ) : (
              <ul className="row-list">
                {arrivals.map((b) => {
                  const parts = dateParts(b.start);
                  return (
                    <li key={b.id}>
                      <Link href={`/host/bookings/${b.id}`} className="row-link">
                        <span className="date-tile small" aria-hidden="true">
                          <span>{parts.weekday}</span>
                          <strong>{parts.day}</strong>
                          <span>{parts.month}</span>
                        </span>
                        <span className="row-main">
                          <strong>{b.listing.title}</strong>
                          <span className="muted small">
                            {relativeDay(b.start)} · {formatTimeRange(b.start, b.end)}
                          </span>
                          <span className="muted small">
                            {b.customer.name}
                            {b.vehicle ? ` · ${b.vehicle.plate}` : ''}
                            {b.unitLabel ? ` · ${spaceLabel(b.unitLabel)}` : ''}
                          </span>
                        </span>
                        <span className="row-side">
                          <span
                            className={`status status-${b.status === 'PENDING_PAYMENT' ? 'pending_payment' : 'confirmed'}`}
                          >
                            {b.status === 'PENDING_PAYMENT'
                              ? 'Awaiting payment'
                              : b.status === 'IN_PROGRESS'
                                ? 'Parked now'
                                : 'Confirmed'}
                          </span>
                          <span className="small strong">{formatRupees(b.totalPaise)}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="host-side">
          <section aria-labelledby="listings-h" className="panel">
            <div className="panel-head">
              <h2 id="listings-h">Your listings</h2>
              {listings.length ? (
                <Link href="/host/listings" className="panel-link">
                  Manage <ChevronRightIcon size={16} />
                </Link>
              ) : null}
            </div>
            {listings.length === 0 ? (
              <div className="panel-empty stacked">
                <p>You haven&apos;t listed a space yet. It takes about ten minutes.</p>
                <Link className="button" href="/host/listings/new">
                  List a parking space
                </Link>
              </div>
            ) : (
              <ul className="listing-tiles">
                {listings.slice(0, 6).map((l) => (
                  <li key={l.id}>
                    <Link href={`/host/listings/${l.id}`} className="listing-tile">
                      <Thumb photo={l.photo} type={l.type} className="listing-tile-photo" />
                      <span className="listing-tile-body">
                        <strong>{l.title}</strong>
                        <span className="listing-tile-meta">
                          <span className={`status status-${l.status.toLowerCase()}`}>
                            {ASSET_STATUS_LABEL[l.status] ?? l.status}
                          </span>
                          {l.status === 'DRAFT' && l.missing.length ? (
                            <span className="muted small">
                              {l.missing.length} step{l.missing.length === 1 ? '' : 's'} left
                              {l.missing[0] ? `: ${CHECKLIST_LABEL[l.missing[0]] ?? ''}` : ''}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {listings.length > 6 ? (
              <p className="small muted panel-foot">
                Showing 6 of {listings.length}. <Link href="/host/listings">See every listing</Link>
              </p>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
