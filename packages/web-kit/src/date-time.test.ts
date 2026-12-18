import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addMonthsIso,
  formatDateDisplay,
  formatTimeDisplay,
  monthGrid,
  nearestSlot,
  parseDateInput,
  parseTimeInput,
  timeSlots,
} from './date-time.ts';

const today = '2026-12-18';

describe('parseDateInput', () => {
  it('reads ISO, day-first numbers, words and relative days', () => {
    const cases: [string, string][] = [
      ['2026-12-18', '2026-12-18'],
      ['18/12/2026', '2026-12-18'],
      ['5-1-27', '2027-01-05'],
      ['18.12.2026', '2026-12-18'],
      ['25/12', '2026-12-25'],
      ['18 Dec', '2026-12-18'],
      ['1 january 2027', '2027-01-01'],
      ['Dec 31, 2026', '2026-12-31'],
      ['Fri, 18 Dec 2026', '2026-12-18'],
      ['today', today],
      ['Tomorrow', '2026-12-19'],
    ];
    for (const [text, iso] of cases) assert.equal(parseDateInput(text, today), iso, text);
  });
  it('rejects impossible or unclear dates', () => {
    for (const text of ['', '31/02/2026', '2026-13-01', '32 Dec', 'next week', '12', 'de 18']) {
      assert.equal(parseDateInput(text, today), null, text);
    }
  });
  it('round-trips its own display format', () => {
    for (const iso of ['2026-12-18', '2027-02-28', '2028-02-29']) {
      assert.equal(parseDateInput(formatDateDisplay(iso), today), iso);
    }
    assert.equal(formatDateDisplay('2026-12-18'), 'Fri, 18 Dec 2026');
  });
});

describe('parseTimeInput', () => {
  it('reads 24-hour, 12-hour and shorthand times', () => {
    const cases: [string, string][] = [
      ['21:00', '21:00'],
      ['09:30', '09:30'],
      ['9:30', '09:30'],
      ['9.30', '09:30'],
      ['0930', '09:30'],
      ['930', '09:30'],
      ['9', '09:00'],
      ['9 pm', '21:00'],
      ['9:30PM', '21:30'],
      ['12 am', '00:00'],
      ['12:15 pm', '12:15'],
      ['noon', '12:00'],
      ['midnight', '00:00'],
    ];
    for (const [text, hhmm] of cases) assert.equal(parseTimeInput(text), hhmm, text);
  });
  it('rejects invalid times', () => {
    for (const text of ['', '24:00', '9:60', '13 pm', '0 am', 'later'])
      assert.equal(parseTimeInput(text), null, text);
  });
  it('round-trips its own display format', () => {
    for (const slot of timeSlots(15)) assert.equal(parseTimeInput(formatTimeDisplay(slot)), slot);
    assert.equal(formatTimeDisplay('00:15'), '12:15 am');
    assert.equal(formatTimeDisplay('21:00'), '9:00 pm');
  });
});

describe('calendar helpers', () => {
  it('lays out a month in Sunday-first weeks', () => {
    const weeks = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    assert.deepEqual(weeks[0], [
      null,
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
    assert.equal(weeks.flat().filter(Boolean).length, 31);
    assert.ok(weeks.every((w) => w.length === 7));
  });
  it('adds months clamped to the last day', () => {
    assert.equal(addMonthsIso('2027-01-31', 1), '2027-02-28');
    assert.equal(addMonthsIso('2026-12-18', 1), '2027-01-18');
    assert.equal(addMonthsIso('2026-01-15', -1), '2025-12-15');
  });
  it('has 96 quarter-hour slots and finds the nearest', () => {
    const slots = timeSlots(15);
    assert.equal(slots.length, 96);
    assert.equal(nearestSlot(slots, '09:07'), '09:15');
    assert.equal(nearestSlot(slots, '23:50'), '00:00');
  });
});
