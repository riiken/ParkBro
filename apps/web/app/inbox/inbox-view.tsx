'use client';

import { ApiError, apiRequest } from '@parkbro/web-kit';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { FormError } from '../../components/field';
import {
  AlertIcon,
  BellIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  KeyIcon,
  StarIcon,
  WalletIcon,
  XCircleIcon,
} from '../../components/icons';
import { daysFromToday, timeAgo } from '../../lib/booking';

interface Item {
  id: string;
  title: string;
  body: string;
  link: string | null;
  category: 'CRITICAL' | 'TRANSACTIONAL' | 'REMINDER';
  read: boolean;
  createdAt: string;
}

/** An icon and tone for a message, from its category and title. Decorative: the title says what happened. */
function kindOf(item: Item): { icon: ReactNode; tone: string } {
  const t = item.title.toLowerCase();
  if (item.category === 'CRITICAL') return { icon: <AlertIcon size={20} />, tone: 'danger' };
  if (/cancel|declin|expired|no-show/.test(t)) return { icon: <XCircleIcon size={20} />, tone: 'muted' };
  if (/payment|refund|payout|paid|earn/.test(t)) return { icon: <WalletIcon size={20} />, tone: 'money' };
  if (/review|rate/.test(t)) return { icon: <StarIcon size={20} />, tone: 'accent' };
  if (/access|gate|arriv|check/.test(t)) return { icon: <KeyIcon size={20} />, tone: 'accent' };
  if (/confirm|approved/.test(t)) return { icon: <CheckIcon size={20} />, tone: 'success' };
  if (/new booking|booked/.test(t)) return { icon: <CalendarIcon size={20} />, tone: 'accent' };
  if (/request|waiting|respond/.test(t)) return { icon: <ClockIcon size={20} />, tone: 'accent' };
  if (item.category === 'REMINDER') return { icon: <CalendarIcon size={20} />, tone: 'accent' };
  return { icon: <BellIcon size={20} />, tone: 'muted' };
}

/** In-app notifications (Phase 18): every message also lands here, whatever the other channels did. */
export function InboxView() {
  const router = useRouter();
  const [data, setData] = useState<{ unread: number; items: Item[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiRequest<{ unread: number; items: Item[] }>('/api/v1/me/notifications'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return router.replace('/sign-in?next=/inbox');
      setError(e instanceof ApiError ? e.userMessage : 'Could not load notifications.');
    }
  }, [router]);
  useEffect(() => {
    void load();
  }, [load]);

  async function markAll() {
    try {
      await apiRequest('/api/v1/me/notifications/read', { method: 'POST', body: { all: true } });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.userMessage : 'Could not mark them read. Try again.');
    }
  }
  async function open(item: Item) {
    if (!item.read)
      await apiRequest('/api/v1/me/notifications/read', { method: 'POST', body: { ids: [item.id] } }).catch(
        () => undefined,
      );
    if (item.link) router.push(item.link);
    else await load();
  }

  const header = (
    <header className="page-head">
      <div>
        <h1>Notifications</h1>
        <p className="muted">
          {data
            ? data.unread > 0
              ? `${data.unread} unread`
              : 'You’re all caught up.'
            : 'Booking updates, payments and reminders.'}
        </p>
      </div>
      {data && data.unread > 0 ? (
        <button type="button" className="secondary page-head-action" onClick={() => void markAll()}>
          <CheckIcon size={18} /> Mark all read
        </button>
      ) : null}
    </header>
  );

  if (error && !data) {
    return (
      <div>
        {header}
        <div className="state-card" role="alert">
          <FormError message={error} />
          <button type="button" className="secondary" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!data) {
    return (
      <div>
        {header}
        <div className="inbox-card" aria-busy="true" aria-label="Loading notifications">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="inbox-skeleton" />
          ))}
        </div>
      </div>
    );
  }

  const shown = filter === 'unread' ? data.items.filter((i) => !i.read) : data.items;
  const groups: [string, Item[]][] = [
    ['Today', shown.filter((i) => daysFromToday(i.createdAt) === 0)],
    ['Earlier', shown.filter((i) => daysFromToday(i.createdAt) !== 0)],
  ];

  return (
    <div>
      {header}
      <FormError message={error} />
      {data.items.length === 0 ? (
        <div className="empty empty-rich">
          <span className="empty-icon" aria-hidden="true">
            <BellIcon size={28} />
          </span>
          <h2>Nothing here yet</h2>
          <p className="muted">Booking confirmations, reminders and payment updates will appear here.</p>
          <Link className="button" href="/search">
            Find parking
          </Link>
        </div>
      ) : (
        <>
          <div className="tabs" role="group" aria-label="Show">
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`tab${filter === f ? ' active' : ''}`}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All' : 'Unread'}
                <span className="tab-count">{f === 'all' ? data.items.length : data.unread}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="inline-empty">
              <p>No unread messages.</p>
            </div>
          ) : (
            groups.map(([label, items]) =>
              items.length ? (
                <section key={label} aria-labelledby={`inbox-${label}`} className="inbox-group">
                  <h2 id={`inbox-${label}`} className="group-label">
                    {label}
                  </h2>
                  <ul className="inbox-card">
                    {items.map((i) => {
                      const kind = kindOf(i);
                      return (
                        <li key={i.id} className={i.read ? 'inbox-row' : 'inbox-row unread'}>
                          <button type="button" className="inbox-item" onClick={() => void open(i)}>
                            <span className={`inbox-icon tone-${kind.tone}`} aria-hidden="true">
                              {kind.icon}
                            </span>
                            <span className="inbox-text">
                              <span className="inbox-title">
                                {i.title}
                                {i.read ? null : <span className="visually-hidden"> (unread)</span>}
                              </span>
                              <span className="inbox-body">{i.body}</span>
                            </span>
                            <span className="inbox-meta">
                              <time dateTime={i.createdAt}>{timeAgo(i.createdAt)}</time>
                              {i.read ? null : <span className="unread-dot" aria-hidden="true" />}
                              {i.link ? <ChevronRightIcon size={16} className="inbox-chevron" /> : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null,
            )
          )}
        </>
      )}
    </div>
  );
}
