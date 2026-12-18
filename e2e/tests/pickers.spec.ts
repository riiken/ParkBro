import { expect, test } from '@playwright/test';
import { addDaysIso, formatDateDisplay } from '../../packages/web-kit/src/date-time.ts';

/** IST calendar date (the pilot zone), so "today" matches what the app considers today. */
const todayIst = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

test('date picker: choose with the calendar, the keyboard, or by typing', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) problems.push(m.text());
  });
  await page.goto('/search');
  const date = page.getByLabel('Date (optional)');

  // Calendar: opens as a dialog, today is marked, past days can't be chosen.
  await page.getByRole('button', { name: 'Open calendar' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const today = todayIst();
  await expect(dialog.locator(`[data-day="${today}"]`)).toHaveAttribute('aria-current', 'date');
  const yesterday = addDaysIso(today, -1);
  if (yesterday.slice(0, 7) === today.slice(0, 7)) {
    await expect(dialog.locator(`[data-day="${yesterday}"]`)).toBeDisabled();
  }
  // Next month, then pick its 10th.
  await dialog.getByRole('button', { name: 'Next month' }).click();
  const next = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const tenth = `${next.toISOString().slice(0, 7)}-10`;
  await dialog.locator(`[data-day="${tenth}"]`).click();
  await expect(dialog).toBeHidden();
  await expect(date).toHaveValue(formatDateDisplay(tenth));

  // Keyboard: arrow down opens on the chosen day, arrow right moves a day, Enter picks, Escape closes.
  await date.focus();
  await page.keyboard.press('ArrowDown');
  await expect(dialog.locator(`[data-day="${tenth}"]`)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(date).toHaveValue(formatDateDisplay(addDaysIso(tenth, 1)));
  await date.focus();
  await page.keyboard.press('ArrowDown');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(date).toBeFocused();

  // Typing: a day-first date is understood and tidied when leaving the field.
  await date.fill('tomorrow');
  await date.blur();
  await expect(date).toHaveValue(formatDateDisplay(addDaysIso(today, 1)));
  expect(problems).toEqual([]);
});

test('time picker: choose from the list, with the keyboard, or by typing', async ({ page }) => {
  await page.goto('/search');
  const from = page.getByLabel('From');

  // List: pick a time.
  await page.getByRole('button', { name: 'Show times' }).first().click();
  const list = page.getByRole('listbox', { name: 'Times' });
  await expect(list).toBeVisible();
  await list.getByRole('option', { name: '9:30 am' }).click();
  await expect(list).toBeHidden();
  await expect(from).toHaveValue('9:30 am');

  // Keyboard: arrow down opens on the current time, again moves 15 minutes, Enter picks.
  await from.focus();
  await page.keyboard.press('ArrowDown');
  await expect(list.getByRole('option', { name: '9:30 am' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(from).toHaveValue('9:45 am');

  // Typing: 24-hour and shorthand both work.
  await from.fill('21:00');
  await from.blur();
  await expect(from).toHaveValue('9:00 pm');
  await from.fill('7pm');
  await from.blur();
  await expect(from).toHaveValue('7:00 pm');
});
