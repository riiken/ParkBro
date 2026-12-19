import { expect, test, type Page } from '@playwright/test';
import { signUpInUi } from './helpers.ts';

/** Custom dropdown and confirmation dialog (D-180): keyboard, phone sheet, focus handling, no CSP errors. */

function watchProblems(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) problems.push(m.text());
  });
  return problems;
}

test('dropdown: mouse, keyboard and type-to-jump', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/search');
  const mode = page.getByLabel('Booking type');
  await expect(mode).toHaveAttribute('role', 'combobox');
  await expect(mode).toHaveAttribute('aria-expanded', 'false');

  // Mouse: opens a list, the current choice is marked, clicking chooses and closes.
  await mode.click();
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  await expect(list.getByRole('option', { name: 'Any' })).toHaveAttribute('aria-selected', 'true');
  await list.getByRole('option', { name: 'Daily' }).click();
  await expect(list).toHaveCount(0);
  await expect(mode).toHaveAttribute('data-value', 'DAILY');
  await expect(mode).toContainText('Daily');
  await expect(mode).toBeFocused();

  // Keyboard: arrow down opens on the current choice; End and Enter pick the last; Escape closes unchanged.
  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  const active = await mode.getAttribute('aria-activedescendant');
  await expect(page.locator(`[id="${active}"]`)).toHaveText('Daily');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(mode).toHaveAttribute('data-value', 'MONTHLY');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Home');
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(mode).toHaveAttribute('data-value', 'MONTHLY');

  // Type to jump while closed, like the native control.
  await page.keyboard.type('h');
  await expect(mode).toHaveAttribute('data-value', 'HOURLY');

  // A press outside closes it.
  await mode.click();
  await page.mouse.click(4, 300); // outside the list (the dimmed page on phones)
  await expect(list).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('dropdown: bottom sheet on phones, no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/search');
  await page.getByLabel('Booking type').click();
  const sheet = page.locator('.picker-pop.options');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.sheet-title')).toHaveText('Booking type');
  // Pinned to the bottom, full width (polled: it slides in).
  await expect
    .poll(async () => {
      const b = await sheet.boundingBox();
      return b ? [Math.round(b.x), Math.round(b.width), Math.round(b.y + b.height)] : null;
    })
    .toEqual([0, 360, 740]);
  for (const option of await page.getByRole('option').all()) {
    expect((await option.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('option', { name: 'Overnight' }).click();
  await expect(page.getByLabel('Booking type')).toHaveAttribute('data-value', 'OVERNIGHT');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('confirmation dialog: safe choice focused, Tab stays inside, Escape keeps things', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/sign-in?next=/account');
  await signUpInUi(page, 'Dialog Tester');
  await expect(page).toHaveURL(/\/account/);
  const section = page.getByRole('region', { name: 'Your vehicles' });
  await section.getByRole('button', { name: 'Add a vehicle' }).click();
  const plate = `KA 01 DL ${1000 + Math.floor(Math.random() * 9000)}`;
  await section.getByLabel('Registration number').fill(plate);
  await section.getByRole('button', { name: 'Save vehicle' }).click();
  await expect(section.getByText(plate)).toBeVisible();

  const remove = section.getByRole('button', { name: `Remove ${plate}` });
  await remove.click();
  const dialog = page.getByRole('alertdialog', { name: `Remove ${plate}?` });
  await expect(dialog).toBeVisible();
  const keep = dialog.getByRole('button', { name: 'Keep' });
  await expect(keep).toBeFocused();
  // Tab cycles between the two buttons only.
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Remove vehicle' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(keep).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Remove vehicle' })).toBeFocused();

  // Escape: nothing removed, focus back on the button that opened it.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await expect(section.getByText(plate)).toBeVisible();

  // Phone: a bottom sheet with full-width buttons; confirming removes.
  await page.setViewportSize({ width: 390, height: 780 });
  await remove.click();
  await expect
    .poll(async () => {
      const b = await dialog.boundingBox();
      return b ? [Math.round(b.width), Math.round(b.y + b.height)] : null;
    })
    .toEqual([390, 780]);
  await dialog.getByRole('button', { name: 'Remove vehicle' }).click();
  await expect(section.getByText(plate)).toHaveCount(0);
  expect(problems).toEqual([]);
});
