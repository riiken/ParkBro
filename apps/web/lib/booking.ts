/** Booking display helpers (ux-architecture C-06 … C-09). Times show in the pilot city's zone (D-097). */
export const PILOT_TIMEZONE = 'Asia/Kolkata';
const PILOT_OFFSET = '+05:30';

export interface BookingView {
  id: string;
  status: string;
  listing: {
    id: string;
    title: string;
    type: 'PARKING' | 'EV_CHARGING';
    photo: { url: string; width: number; height: number } | null;
  };
  mode: string;
  start: string;
  end: string;
  vehicle: { plate: string; vehicleClass: string } | null;
  price: {
    lines: { kind: string; label: string; quantity: number; unitPricePaise: number; amountPaise: number }[];
    totalPaise: number;
  };
  holdExpiresAt: string | null;
  approvalExpiresAt: string | null;
  cancellation: {
    policy: { code: string };
    cancellable: boolean;
    refundIfCancelledNowPaise: number | null;
    cancelledBy: 'CUSTOMER' | 'HOST' | 'PLATFORM' | null;
    reason: string | null;
    refundPaise: number | null;
  };
  access: { address: string | null; unitLabel: string | null; instructions: string | null } | null;
  series: { id: string; periodIndex: number } | null;
  issue: {
    id: string;
    kind: string;
    status: 'OPEN' | 'RESOLVED_ON_SITE' | 'REFUNDED' | 'ESCALATED' | 'WITHDRAWN';
    deadlineAt: string;
    note: string | null;
  } | null;
  createdAt: string;
}

export interface PlanView {
  id: string;
  status: 'REQUESTED' | 'ACTIVE' | 'PAST_DUE' | 'NOTICE_GIVEN' | 'ENDED';
  endedReason: string | null;
  listing: { id: string; title: string };
  vehicle: { plate: string; vehicleClass: string } | null;
  customer?: { name: string };
  unitLabel?: string | null;
  anchorStart: string;
  periodPricePaise: number;
  noticeDays: number;
  graceDays: number;
  noticeBy: 'CUSTOMER' | 'HOST' | 'PLATFORM' | null;
  endsAt: string | null;
  nextRenewal: { periodIndex: number; start: string; amountPaise: number } | null;
  periods: {
    bookingId: string;
    index: number;
    status: string;
    start: string;
    end: string;
    amountPaise: number;
    payBy: string | null;
  }[];
  createdAt: string;
}

/** ux-architecture §7.4. */
export const PLAN_STATUS_LABEL: Record<PlanView['status'], string> = {
  REQUESTED: 'Requested',
  ACTIVE: 'Active',
  PAST_DUE: 'Renewal payment due',
  NOTICE_GIVEN: 'Ending',
  ENDED: 'Ended',
};

export const PLAN_END_LABEL: Record<string, string> = {
  NOT_CONFIRMED: "The first month wasn't confirmed.",
  NOTICE: 'Ended after notice.',
  RENEWAL_UNPAID: "The renewal wasn't paid in time.",
  UNIT_UNAVAILABLE: 'The space is no longer available.',
  HOST_CANCELLED: 'The host ended the plan. Any paid month is refunded in full.',
  CUSTOMER_CANCELLED: 'You withdrew the request.',
  PLATFORM: 'Ended by ParkBro.',
};

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: PILOT_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));

export const STATUS_LABEL: Record<string, string> = {
  AWAITING_HOST_APPROVAL: 'Waiting for host',
  PENDING_PAYMENT: 'Held for payment',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: "You're parked",
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  DECLINED: 'Declined',
  NO_SHOW: 'No-show',
};

/** "2026-10-23" + "09:30" in the pilot zone → ISO instant. */
export function localToIso(date: string, time: string): string {
  return `${date}T${time}:00${PILOT_OFFSET}`;
}

const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: PILOT_TIMEZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
const timeOnly = new Intl.DateTimeFormat('en-IN', {
  timeZone: PILOT_TIMEZONE,
  hour: 'numeric',
  minute: '2-digit',
});

export function formatWhen(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  const sameDay =
    s.toLocaleDateString('en-IN', { timeZone: PILOT_TIMEZONE }) ===
    e.toLocaleDateString('en-IN', { timeZone: PILOT_TIMEZONE });
  return `${dateTime.format(s)} – ${sameDay ? timeOnly.format(e) : dateTime.format(e)}`;
}

export function formatTime(iso: string): string {
  return timeOnly.format(new Date(iso));
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
export const formatRupees = (paise: number) => rupees.format(paise / 100);

/** YYYY-MM-DD plus n calendar days. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** YYYY-MM-DD plus n months, clamped to the month's last day (31 Jan + 1 → 28/29 Feb; BR-13). */
export function addMonthsClamped(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

/** Today's date in the pilot zone, YYYY-MM-DD. */
export function todayLocal(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: PILOT_TIMEZONE }).format(new Date());
}

const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: PILOT_TIMEZONE });
const weekdayShort = new Intl.DateTimeFormat('en-IN', { timeZone: PILOT_TIMEZONE, weekday: 'short' });
const monthShort = new Intl.DateTimeFormat('en-IN', { timeZone: PILOT_TIMEZONE, month: 'short' });
const dayNum = new Intl.DateTimeFormat('en-IN', { timeZone: PILOT_TIMEZONE, day: 'numeric' });

/** Parts for a calendar date tile ("TUE / 22 / DEC") in the pilot zone. */
export function dateParts(iso: string): { weekday: string; day: string; month: string } {
  const d = new Date(iso);
  return { weekday: weekdayShort.format(d), day: dayNum.format(d), month: monthShort.format(d) };
}

/** Whole calendar days from today to the given instant, in the pilot zone (0 = today, 1 = tomorrow, -1 = yesterday). */
export function daysFromToday(iso: string, now = Date.now()): number {
  const a = Date.parse(dayKey.format(new Date(iso)));
  const b = Date.parse(dayKey.format(new Date(now)));
  return Math.round((a - b) / 86_400_000);
}

/** "Today", "Tomorrow", "In 3 days", "Yesterday"…, or the date. */
export function relativeDay(iso: string, now = Date.now()): string {
  const n = daysFromToday(iso, now);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return `In ${n} days`;
  if (n < -1 && n > -7) return `${-n} days ago`;
  return formatDate(iso);
}

/** "Just now", "5 min ago", "3 h ago", "Yesterday", then the date: for message timestamps. */
export function timeAgo(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const days = daysFromToday(iso, now);
  if (days === 0) return `${Math.floor(min / 60)} h ago`;
  if (days === -1) return 'Yesterday';
  if (days > -7) return `${-days} days ago`;
  return formatDate(iso);
}

/** "9:00 am – 6:00 pm", or with dates when the window spans days. */
export function formatTimeRange(start: string, end: string): string {
  return daysFromToday(end, new Date(start).getTime()) === 0
    ? `${formatTime(start)} – ${formatTime(end)}`
    : formatWhen(start, end);
}
