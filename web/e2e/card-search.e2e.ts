/**
 * H-710 (SPEC-014, Brief H-706 A9): the shared search on Collection in a real browser, on guest test data (its generated
 * catalog has Type and Set values only, so only those groups and More show, SEARCH-004). Desktop: a group menu applies
 * at once, stays open on toggle, Escape returns focus to its button; phone: the Filters sheet applies on Show and Back
 * keeps the old query. No console errors.
 */
import { expect, test, type Page } from '@playwright/test';
import { middleOf, pressEach } from './double-press';
import { blockFirebase, pressPauseOver } from './fixtures';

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

/**
 * H-1513 (SPEC-021 PRICE-112): Collection and the styleguide's card details ask for the price document, which loads the
 * Firebase code that `blockFirebase` aborts (a console error). A read from just now ("no document") means no request.
 */
test.beforeEach(({ page }) =>
  page.addInitScript(() => localStorage.setItem('riftPrices.tcgplayer', JSON.stringify({ readAt: Date.now(), doc: null }))),
);

test('H-710 desktop: group buttons with data only, a menu applies at once, chips and Clear all', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await loadGuestCollection(page);

  const bar = page.locator('app-card-search');
  const groups = await bar.locator('.filter-button').evaluateAll((els) => els.map((e) => e.getAttribute('data-group')));
  expect(groups).toEqual(['cat', 'set', 'more']); // the generated catalog has no domains, stats, rarity or keywords

  await page.keyboard.press('/');
  await expect(bar.getByRole('searchbox', { name: 'Search', exact: true })).toBeFocused();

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
  await expect(type).toContainText('Type1, 1 selected');
  await expect(type).toHaveAccessibleName('Type, 1 selected'); // SEARCH-053: no space before the comma in Chrome's name (H-1219)

  await bar.getByRole('button', { name: 'Clear all' }).click();
  await expect(bar.locator('.chip')).toHaveCount(0);
  await expect(page).toHaveURL(/\/collection$/);
  expect(errors).toEqual([]);
});

test('SEARCH-053 / H-2151 (1440): quick presses on one row of a filter menu all count, and the menu stays open', async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await loadGuestCollection(page);
  await page.locator('app-card-search .filter-button[data-group="cat"]').click();
  const menu = page.locator('.mat-mdc-menu-panel');
  const unit = menu.getByRole('menuitemcheckbox', { name: /^Unit/ });
  await expect(unit).toBeVisible();
  await page.waitForTimeout(400); // the menu's opening
  const at = await middleOf(unit);
  await pressEach(page, [at, at]);
  await pressPauseOver(page);
  await expect(unit).toHaveAttribute('aria-checked', 'false'); // on and off again
  await pressEach(page, [at, at, at]);
  await pressPauseOver(page);
  await expect(unit).toHaveAttribute('aria-checked', 'true');
  await expect(menu).toBeVisible();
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

/** WCAG relative luminance of an `rgb()` / `rgba()` string. */
function luminance(rgb: string): number {
  const [r, g, b] = (rgb.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('H-744 /styleguide preview, dark and reduced motion: keyboard reaches Filter keywords, Escape returns focus, contrast holds', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/styleguide');
  const bar = page.locator('app-styleguide-search app-card-search');
  await bar.scrollIntoViewIfNeeded();
  const groups = await bar.locator('.filter-button').evaluateAll((els) => els.map((e) => e.getAttribute('data-group')));
  expect(groups).toEqual(['domain', 'cat', 'rarity', 'cost', 'might', 'set', 'kw', 'more']);

  const kw = bar.locator('.filter-button[data-group="kw"]');
  await kw.focus();
  await page.keyboard.press('Enter');
  const menu = page.locator('.mat-mdc-menu-panel');
  await expect(menu.getByRole('textbox', { name: 'Filter keywords' })).toBeFocused();
  await page.keyboard.type('fury');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitemradio', { name: 'Has any' })).toBeFocused(); // the first row after the field
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitemcheckbox', { name: /Fury, Fire/ })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(bar.getByRole('button', { name: 'Remove filter: Fury, Fire' })).toBeVisible();
  await expect(page.locator('#sg-search-count')).toContainText('Showing 2 of 4');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(kw).toBeFocused();

  // Reduced motion: no transition on the controls. Dark: text on its own background keeps 4.5:1.
  const style = await kw.evaluate((e) => {
    const cs = getComputedStyle(e);
    return { color: cs.color, bg: cs.backgroundColor, t: cs.transitionDuration };
  });
  expect(style.t.split(',').every((d) => parseFloat(d) <= 0.01)).toBe(true);
  const page_bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const bg = style.bg === 'rgba(0, 0, 0, 0)' ? page_bg : style.bg;
  expect(contrast(style.color, bg)).toBeGreaterThanOrEqual(4.5);
  expect(errors).toEqual([]);
});
