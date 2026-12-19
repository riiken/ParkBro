'use client';

import { ApiError, apiRequest } from '@parkbro/web-kit';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { FormError } from '../../components/field';
import { CalendarIcon, CarIcon, ChevronRightIcon, ClockIcon, SearchIcon } from '../../components/icons';
import { Thumb } from '../../components/thumb';
import {
  PLAN_STATUS_LABEL,
  STATUS_LABEL,
  dateParts,
  formatDate,
  formatRupees,
  formatTimeRange,
  relativeDay,
  type BookingView,
  type PlanView,
} from '../../lib/booking';
import { MODE_LABEL } from '../../lib/format';

const UPCOMING = new Set(['AWAITING_HOST_APPROVAL', 'PENDING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS']);

/** What the driver should do next, shown on the card (C-09). */
function nextStep(b: BookingView): string | null {
  switch (b.status) {
    case 'PENDING_PAYMENT':
      return 'Finish payment to keep this spot';
    case 'AWAITING_HOST_APPROVAL':
      return 'The host will reply soon';
    case 'IN_PROGRESS':
      return 'Access details inside';
    case 'CONFIRMED':
      return b.access ? 'Access details inside' : null;
    default:
      return null;
  }
}

/** Bookings (ux-architecture C-09): upcoming first, then past. */
export function BookingsList() {
  const router = useRouter();
  const [bookings, setBookings] = useState<BookingView[] | null>(null);
  const [plans, setPlans] = useState<PlanView[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [list, series] = await Promise.all([
        apiRequest<BookingView[]>('/api/v1/bookings'),
        apiRequest<PlanView[]>('/api/v1/series'),
      ]);
      setBookings(list);
      setPlans(series);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return router.replace('/sign-in?next=/bookings');
      setError(e instanceof ApiError ? e.userMessage : 'Could not load your bookings.');
    }
  }, [router]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <div className="state-card" role="alert">
        <FormError message={error} />
        <button type="button" className="secondary" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  }
  if (!bookings) {
    return (
      <div aria-busy="true" aria-label="Loading your bookings" className="booking-cards">
        {[0, 1, 2].map((i) => (
          <div key={i} className="booking-card skeleton" />
        ))}
      </div>
    );
  }
  if (bookings.length === 0 && plans.length === 0) {
    return (
      <div className="empty empty-rich">
        <span className="empty-icon" aria-hidden="true">
          <CalendarIcon size={28} />
        </span>
        <h2>No bookings yet</h2>
        <p className="muted">
          When you book a parking spot or a charger, it shows up here with directions and access details.
        </p>
        <Link className="button" href="/search">
          <SearchIcon size={18} /> Find parking
        </Link>
      </div>
    );
  }
  // Monthly periods live under their plan (C-15); the list shows the plan, not every month.
  const single = bookings.filter((b) => !b.series);
  const upcoming = single.filter((b) => UPCOMING.has(b.status)).reverse();
  const past = single.filter((b) => !UPCOMING.has(b.status));
  const spent = past.filter((b) => b.status === 'COMPLETED').reduce((sum, b) => sum + b.price.totalPaise, 0);

  return (
    <>
      <ul className="summary-strip" aria-label="Summary">
        <li>
          <strong>{upcoming.length}</strong>
          <span>upcoming</span>
        </li>
        <li>
          <strong>{past.filter((b) => b.status === 'COMPLETED').length}</strong>
          <span>completed</span>
        </li>
        <li>
          <strong>{formatRupees(spent)}</strong>
          <span>spent on completed</span>
        </li>
      </ul>

      {plans.length ? (
        <section aria-labelledby="plans-h" className="booking-section">
          <h2 id="plans-h">Monthly plans</h2>
          <ul className="booking-cards">
            {plans.map((p) => (
              <li key={p.id} className="booking-card">
                <Link href={`/bookings/plans/${p.id}`} className="booking-card-link">
                  <span className="date-tile is-plan" aria-hidden="true">
                    <span>Monthly</span>
                    <strong>{dateParts(p.anchorStart).day}</strong>
                    <span>{dateParts(p.anchorStart).month}</span>
                  </span>
                  <span className="booking-card-body">
                    <span className="booking-card-title">{p.listing.title}</span>
                    <span className="booking-card-meta">
                      From {formatDate(p.anchorStart)} · {formatRupees(p.periodPricePaise)}/month
                    </span>
                    {p.vehicle ? (
                      <span className="booking-card-meta">
                        <CarIcon size={15} /> {p.vehicle.plate}
                      </span>
                    ) : null}
                  </span>
                  <span className="booking-card-side">
                    <span className={`status status-${p.status.toLowerCase()}`}>
                      {PLAN_STATUS_LABEL[p.status]}
                    </span>
                    <ChevronRightIcon size={18} className="booking-card-chevron" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="upcoming-h" className="booking-section">
        <h2 id="upcoming-h">Upcoming</h2>
        {upcoming.length === 0 ? (
          <div className="inline-empty">
            <p>Nothing coming up.</p>
            <Link href="/search">Find a spot</Link>
          </div>
        ) : (
          <ul className="booking-cards">
            {upcoming.map((b) => (
              <BookingCard key={b.id} b={b} upcoming />
            ))}
          </ul>
        )}
      </section>

      {past.length ? (
        <section aria-labelledby="past-h" className="booking-section">
          <h2 id="past-h">Past</h2>
          <ul className="booking-cards">
            {past.map((b) => (
              <BookingCard key={b.id} b={b} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function BookingCard({ b, upcoming = false }: { b: BookingView; upcoming?: boolean }) {
  const parts = dateParts(b.start);
  const step = upcoming ? nextStep(b) : null;
  return (
    <li className={`booking-card${upcoming ? '' : ' is-past'}`}>
      <Link href={`/bookings/${b.id}`} className="booking-card-link">
        <span className="booking-media">
          <Thumb photo={b.listing.photo} type={b.listing.type} />
          <span className={`date-tile${upcoming ? '' : ' is-muted'}`} aria-hidden="true">
            <span>{parts.weekday}</span>
            <strong>{parts.day}</strong>
            <span>{parts.month}</span>
          </span>
        </span>
        <span className="booking-card-body">
          <span className="booking-card-eyebrow">
            {upcoming ? relativeDay(b.start) : formatDate(b.start)} ·{' '}
            {b.listing.type === 'EV_CHARGING' ? 'EV charging' : (MODE_LABEL[b.mode] ?? 'Parking')}
          </span>
          <span className="booking-card-title">{b.listing.title}</span>
          <span className="booking-card-meta">
            <ClockIcon size={15} /> {formatTimeRange(b.start, b.end)}
          </span>
          {b.vehicle ? (
            <span className="booking-card-meta">
              <CarIcon size={15} /> {b.vehicle.plate}
            </span>
          ) : null}
          {step ? <span className="booking-card-step">{step}</span> : null}
        </span>
        <span className="booking-card-side">
          <span className={`status status-${b.status.toLowerCase()}`}>
            {STATUS_LABEL[b.status] ?? b.status}
          </span>
          <span className="booking-card-price">{formatRupees(b.price.totalPaise)}</span>
          <ChevronRightIcon size={18} className="booking-card-chevron" />
        </span>
      </Link>
    </li>
  );
}
