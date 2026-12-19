'use client';

import { ApiError, apiRequest } from '@parkbro/web-kit';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FormError } from '../../../components/field';
import { HostGate } from '../../../components/host-gate';
import { CalendarIcon, CarIcon, ChevronRightIcon, ClockIcon } from '../../../components/icons';
import { Thumb } from '../../../components/thumb';
import {
  STATUS_LABEL,
  dateParts,
  formatDate,
  formatRupees,
  formatTimeRange,
  relativeDay,
} from '../../../lib/booking';
import { MODE_LABEL } from '../../../lib/format';
import { spaceLabel, type HostBooking } from '../../../lib/host';

const GROUPS: { title: string; statuses: string[]; upcoming: boolean }[] = [
  { title: 'Requests', statuses: ['AWAITING_HOST_APPROVAL'], upcoming: true },
  {
    title: 'Upcoming and in progress',
    statuses: ['PENDING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS'],
    upcoming: true,
  },
  { title: 'Past', statuses: ['COMPLETED', 'CANCELLED', 'EXPIRED', 'DECLINED', 'NO_SHOW'], upcoming: false },
];

/** H-06/H-07 entry: every booking on the host's listings, grouped by what needs attention. */
export function HostBookings() {
  return <HostGate>{() => <List />}</HostGate>;
}

function List() {
  const [bookings, setBookings] = useState<HostBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    apiRequest<HostBooking[]>('/api/v1/host/bookings')
      .then(setBookings)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.userMessage : 'Could not load bookings.'));
  }, []);
  useEffect(load, [load]);

  const head = (
    <header className="page-head">
      <div>
        <h1>Bookings</h1>
        <p className="muted">Every booking on your listings, newest needs first.</p>
      </div>
    </header>
  );
  if (error)
    return (
      <div>
        {head}
        <div className="state-card" role="alert">
          <FormError message={error} />
          <button type="button" className="secondary" onClick={load}>
            Try again
          </button>
        </div>
      </div>
    );
  if (!bookings)
    return (
      <div>
        {head}
        <div className="booking-cards" aria-busy="true" aria-label="Loading bookings">
          {[0, 1, 2].map((i) => (
            <div key={i} className="booking-card skeleton" />
          ))}
        </div>
      </div>
    );
  if (bookings.length === 0)
    return (
      <div>
        {head}
        <div className="empty empty-rich">
          <span className="empty-icon" aria-hidden="true">
            <CalendarIcon size={28} />
          </span>
          <h2>No bookings yet</h2>
          <p className="muted">They appear here as soon as a customer books one of your listings.</p>
        </div>
      </div>
    );
  return (
    <div className="host-bookings">
      {head}
      {GROUPS.map((g) => {
        const rows = bookings.filter((b) => g.statuses.includes(b.status));
        if (g.upcoming) rows.reverse();
        return rows.length ? (
          <section key={g.title} className="booking-section" aria-labelledby={`hb-${g.title}`}>
            <h2 id={`hb-${g.title}`}>{g.title}</h2>
            <ul className="booking-cards">
              {rows.map((b) => {
                const parts = dateParts(b.start);
                return (
                  <li key={b.id} className={`booking-card${g.upcoming ? '' : ' is-past'}`}>
                    <Link href={`/host/bookings/${b.id}`} className="booking-card-link">
                      <span className="booking-media">
                        <Thumb photo={b.listing.photo} />
                        <span className={`date-tile${g.upcoming ? '' : ' is-muted'}`} aria-hidden="true">
                          <span>{parts.weekday}</span>
                          <strong>{parts.day}</strong>
                          <span>{parts.month}</span>
                        </span>
                      </span>
                      <span className="booking-card-body">
                        <span className="booking-card-eyebrow">
                          {g.upcoming ? relativeDay(b.start) : formatDate(b.start)} ·{' '}
                          {b.series
                            ? `Monthly, month ${b.series.periodIndex}`
                            : (MODE_LABEL[b.mode] ?? b.mode)}
                        </span>
                        <span className="booking-card-title">
                          {b.customer.name} · {b.listing.title}
                        </span>
                        <span className="booking-card-meta">
                          <ClockIcon size={15} /> {formatTimeRange(b.start, b.end)}
                        </span>
                        {b.vehicle ? (
                          <span className="booking-card-meta">
                            <CarIcon size={15} /> {b.vehicle.plate}
                            {b.unitLabel ? ` · ${spaceLabel(b.unitLabel)}` : ''}
                          </span>
                        ) : null}
                      </span>
                      <span className="booking-card-side">
                        <span className={`status status-${b.status.toLowerCase()}`}>
                          {STATUS_LABEL[b.status] ?? b.status}
                        </span>
                        <span className="booking-card-price">{formatRupees(b.totalPaise)}</span>
                        <ChevronRightIcon size={18} className="booking-card-chevron" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null;
      })}
    </div>
  );
}
