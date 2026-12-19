'use client';

import { ApiError, apiRequest } from '@parkbro/web-kit';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FormError } from '../../../components/field';
import { HostGate } from '../../../components/host-gate';
import { BoltIcon, CalendarIcon, CarIcon, ListIcon, PlusIcon } from '../../../components/icons';
import { Thumb } from '../../../components/thumb';
import { ASSET_STATUS_LABEL, CHECKLIST_LABEL, type HostAssetSummary } from '../../../lib/host';

/** H-03 Listings: status badges and the way into the editor and calendar. */
export function HostListings() {
  return <HostGate>{() => <List />}</HostGate>;
}

function List() {
  const [listings, setListings] = useState<HostAssetSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    apiRequest<HostAssetSummary[]>('/api/v1/host/assets')
      .then(setListings)
      .catch((e: unknown) =>
        setError(e instanceof ApiError ? e.userMessage : 'Could not load your listings.'),
      );
  }, []);
  useEffect(load, [load]);

  return (
    <div>
      <header className="page-head">
        <div>
          <h1>Your listings</h1>
          <p className="muted">
            {listings
              ? `${listings.filter((l) => l.status === 'PUBLISHED').length} live of ${listings.length}`
              : 'Your parking spaces and chargers.'}
          </p>
        </div>
        <Link className="button page-head-action" href="/host/listings/new">
          <PlusIcon size={18} /> New listing
        </Link>
      </header>
      {error ? (
        <div className="state-card" role="alert">
          <FormError message={error} />
          <button type="button" className="secondary" onClick={load}>
            Try again
          </button>
        </div>
      ) : !listings ? (
        <ul className="listing-grid" aria-busy="true" aria-label="Loading listings">
          {[0, 1, 2].map((i) => (
            <li key={i} className="listing-card skeleton" />
          ))}
        </ul>
      ) : listings.length === 0 ? (
        <div className="empty empty-rich">
          <span className="empty-icon" aria-hidden="true">
            <ListIcon size={28} />
          </span>
          <h2>No listings yet</h2>
          <p className="muted">Most hosts publish in about 10 minutes.</p>
        </div>
      ) : (
        <ul className="listing-grid">
          {listings.map((l) => (
            <li key={l.id} className="listing-card">
              <Link href={`/host/listings/${l.id}`} className="listing-card-main">
                <span className="listing-card-photo">
                  <Thumb photo={l.photo} type={l.type} />
                  <span className={`photo-badge${l.type === 'EV_CHARGING' ? ' is-ev' : ''}`}>
                    {l.type === 'PARKING' ? <CarIcon size={14} /> : <BoltIcon size={14} />}
                    {l.type === 'PARKING' ? 'Parking' : 'EV charging'}
                  </span>
                </span>
                <span className="listing-card-body">
                  <span className="booking-card-title">{l.title}</span>
                  <span className="muted small">
                    {l.status === 'DRAFT' && l.missing.length
                      ? `${l.missing.length} step${l.missing.length === 1 ? '' : 's'} left${l.missing[0] ? `: ${CHECKLIST_LABEL[l.missing[0]] ?? ''}` : ''}`
                      : l.needsReview && l.status !== 'DRAFT'
                        ? 'Changes need review'
                        : 'Edit details, photos and prices'}
                  </span>
                </span>
              </Link>
              <span className="listing-card-foot">
                <span className={`status status-${l.status.toLowerCase()}`}>
                  {ASSET_STATUS_LABEL[l.status] ?? l.status}
                </span>
                {l.status !== 'ARCHIVED' ? (
                  <Link href={`/host/listings/${l.id}/calendar`} className="panel-link">
                    <CalendarIcon size={16} /> Calendar
                  </Link>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
