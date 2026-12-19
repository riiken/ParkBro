import type { Metadata } from 'next';
import Link from 'next/link';
import { SearchIcon } from '../../components/icons';
import { BookingsList } from './bookings-list';

export const metadata: Metadata = { title: 'Your bookings' };

export default function BookingsPage() {
  return (
    <main className="page medium">
      <header className="page-head">
        <div>
          <h1>Your bookings</h1>
          <p className="muted">Access details unlock here once a booking is confirmed.</p>
        </div>
        <Link className="button secondary page-head-action" href="/search">
          <SearchIcon size={18} /> New booking
        </Link>
      </header>
      <BookingsList />
    </main>
  );
}
