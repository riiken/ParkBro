/**
 * Calendar-date and wall-clock-time helpers for the date and time pickers. Dates are ISO calendar dates
 * (YYYY-MM-DD) and times are 24-hour HH:MM, exactly what the API and the booking forms use; no time zones are
 * involved (the pilot zone is applied where a booking window is built). Parsing is forgiving about what people
 * type; display is friendly ("Fri, 18 Dec 2026", "9:30 pm").
 */

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo - 1);
}

export function isTime(value: string): boolean {
  return HHMM.test(value);
}

/** month is 0-based. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** { year, month (0-based), day } of an ISO date. */
export function dateParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return { year: y, month: m - 1, day: d };
}

export function addDaysIso(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Same day n months later, clamped to the month's last day (31 Jan + 1 → 28/29 Feb). */
export function addMonthsIso(iso: string, n: number): string {
  const { year, month, day } = dateParts(iso);
  const target = new Date(Date.UTC(year, month + n, 1));
  const y = target.getUTCFullYear();
  const m = target.getUTCMonth();
  return toIsoDate(y, m, Math.min(day, daysInMonth(y, m)));
}

export function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/** "Fri, 18 Dec 2026". */
export function formatDateDisplay(iso: string): string {
  if (!isIsoDate(iso)) return '';
  const { year, month, day } = dateParts(iso);
  return `${(WEEKDAYS[weekdayOf(iso)] ?? '').slice(0, 3)}, ${day} ${(MONTHS[month] ?? '').slice(0, 3)} ${year}`;
}

/** "Friday, 18 December 2026" (screen-reader label for a calendar day). */
export function formatDateLong(iso: string): string {
  const { year, month, day } = dateParts(iso);
  return `${WEEKDAYS[weekdayOf(iso)]}, ${day} ${MONTHS[month]} ${year}`;
}

export function monthTitle(year: number, month: number): string {
  return `${MONTHS[month]} ${year}`;
}

/** Weekday headers, Sunday first: [{ short: 'Su', long: 'Sunday' }, …]. */
export const WEEKDAY_HEADERS = WEEKDAYS.map((long) => ({ short: long.slice(0, 2), long }));

/** The month as weeks (Sunday first) of ISO dates, with null for padding days. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = toIsoDate(year, month, 1);
  const cells: (string | null)[] = Array.from({ length: weekdayOf(first) }, () => null);
  for (let d = 1; d <= daysInMonth(year, month); d += 1) cells.push(toIsoDate(year, month, d));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function monthIndex(word: string): number {
  const w = word.toLowerCase().replace(/\.$/, '');
  if (w.length < 3) return -1;
  return MONTHS.findIndex((m) => m.toLowerCase().startsWith(w));
}

/**
 * What someone typed → ISO date, or null. Accepts 2026-12-18, 18/12/2026, 18-12-26, 18.12.2026, 18/12 (this
 * year), "18 Dec", "18 December 2026", "Dec 18, 2026", "Fri, 18 Dec 2026", "today" and "tomorrow". Day-first, as
 * in India.
 */
export function parseDateInput(text: string, today: string): string | null {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  if (t === 'today') return today;
  if (t === 'tomorrow') return addDaysIso(today, 1);
  if (ISO_DATE.test(t)) return isIsoDate(t) ? t : null;
  const thisYear = dateParts(today).year;
  const build = (y: number, m: number, d: number) => {
    const year = y < 100 ? 2000 + y : y;
    if (m < 0 || m > 11 || year < 1900 || year > 2200) return null;
    const iso = toIsoDate(year, m, d);
    return isIsoDate(iso) ? iso : null;
  };
  const numeric = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(t);
  if (numeric) {
    return build(numeric[3] ? Number(numeric[3]) : thisYear, Number(numeric[2]) - 1, Number(numeric[1]));
  }
  // Words: drop a leading weekday and commas, then "18 dec [2026]" or "dec 18 [2026]".
  const words = t
    .replace(/,/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter((w, i) => !(i === 0 && WEEKDAYS.some((d) => d.toLowerCase().startsWith(w.replace(/\.$/, '')))));
  if (words.length < 2 || words.length > 3) return null;
  const [a = '', b = '', c] = words;
  const year = c === undefined ? thisYear : /^\d{2,4}$/.test(c) ? Number(c) : NaN;
  if (Number.isNaN(year)) return null;
  if (/^\d{1,2}$/.test(a) && monthIndex(b) >= 0) return build(year, monthIndex(b), Number(a));
  if (monthIndex(a) >= 0 && /^\d{1,2}$/.test(b)) return build(year, monthIndex(a), Number(b));
  return null;
}

/** "21:00" → "9:00 pm"; "00:15" → "12:15 am". */
export function formatTimeDisplay(hhmm: string): string {
  if (!isTime(hhmm)) return '';
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  const suffix = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * What someone typed → HH:MM, or null. Accepts 21:00, 9:30, 9.30, 0930, 930, 9, "9 pm", "9:30pm", "12 am",
 * "noon" and "midnight".
 */
export function parseTimeInput(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!t) return null;
  if (t === 'noon' || t === 'midday') return '12:00';
  if (t === 'midnight') return '00:00';
  const m = /^(\d{1,2})(?:[:.]?(\d{2}))? ?([ap])?\.?(?:m\.?)?$/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  if (min > 59) return null;
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    if (m[3] === 'a') h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
  } else if (h > 23) {
    return null;
  }
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/** Every slot of the day at the given step: ["00:00", "00:15", …, "23:45"]. */
export function timeSlots(stepMinutes = 15): string[] {
  const out: string[] = [];
  for (let t = 0; t < 24 * 60; t += stepMinutes) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return out;
}

/** The slot at or just after a time (wrapping to the first slot), to highlight when a list opens. */
export function nearestSlot(slots: string[], hhmm: string): string | undefined {
  return slots.find((s) => s >= hhmm) ?? slots[0];
}
