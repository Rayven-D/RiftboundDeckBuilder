/**
 * H-710 (SPEC-014, Brief H-706 A9): the shared search on Collection in a real browser, on guest test data (its generated
 * catalog has Type and Set values only, so only those groups and More show, SEARCH-004). Desktop: a group menu applies
 * at once, stays open on toggle, Escape returns focus to its button; phone: the Filters sheet applies on Show and Back
 * keeps the old query. No console errors.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase } from './fixtures';

async function loadGuestCollection(page: Page): Promise<void> {
  await page.goto('/collection');
  await page.locator('app-sign-in-panel').getByRole('button', { name: 'Load test data' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Small/).check();
  await dialog.getByRole('button', { name: 'Load' }).click();
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('H-710 desktop: group buttons with data only, a menu applies at once, chips and Clear all', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await loadGuestCollection(page);

  const bar = page.locator('app-card-search');
  const groups = await bar.locator('.filter-button').evaluateAll((els) => els.map((e) => e.getAttribute('data-group')));
  expect(groups).toEqual(['cat', 'set', 'more']); // the generated catalog has no domains, stats, rarity or keywords

  await page.keyboard.press('/');
  await expect(bar.getByRole('searchbox', { name: 'Search by name' })).toBeFocused();

  const type = bar.locator('.filter-button[data-group="cat"]');
  await type.click();
  const menu = page.locator('.mat-mdc-menu-panel');
  await menu.getByRole('menuitemcheckbox', { name: /^Unit/ }).click();
  await expect(menu).toBeVisible(); // stays open on toggle
  await expect(bar.getByRole('button', { name: 'Remove filter: Unit' })).toBeVisible();
  await expect(page).toHaveURL(/\/collection\?cat=unit$/);
  await expect(page.locator('#count-line')).toContainText('Showing');
  await page.screenshot({ path: test.info().outputPath('desktop-menu.png') });
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(type).toBeFocused();
  await expect(type).toContainText('Type · 1');

  await bar.getByRole('button', { name: 'Clear all' }).click();
  await expect(bar.locator('.chip')).toHaveCount(0);
  await expect(page).toHaveURL(/\/collection$/);
  expect(errors).toEqual([]);
});

test('H-710 phone 390: the Filters sheet applies on Show, Back keeps the query', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await loadGuestCollection(page);

  const filters = page.getByRole('button', { name: 'Filters', exact: true });
  await filters.click();
  const sheet = page.locator('app-card-filters-sheet');
  await expect(sheet.getByRole('heading', { name: 'Filters' })).toBeVisible();
  const before = await page.locator('#count-line').textContent();
  await sheet.getByRole('checkbox', { name: 'Unit' }).click();
  await expect(page.locator('#count-line')).toHaveText(before ?? ''); // the grid behind doesn't move
  const show = sheet.locator('.footer .show');
  await expect(show).toHaveText(/^\s*Show \d+ cards?\s*$/);
  await page.screenshot({ path: test.info().outputPath('phone-sheet.png') });
  await show.click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Filters, 1 active' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove filter: Unit' })).toBeVisible();

  await page.getByRole('button', { name: 'Filters, 1 active' }).click();
  await sheet.getByRole('checkbox', { name: 'Legend' }).click();
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator('app-card-search .chip')).toHaveCount(1);
  await expect(page).toHaveURL(/\/collection\?cat=unit$/);
  await page.screenshot({ path: test.info().outputPath('phone-chips.png') });
  expect(errors).toEqual([]);
});
