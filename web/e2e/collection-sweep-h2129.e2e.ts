/**
 * H-2129, H-2130, H-2133, H-2134 (sweep 2026-12-26, Collection 4, 5, 8 and 9): Back after a reload with a card open, a search that
 * matches nothing in a folder or Card Inbox, the price slider under the finger and "Remove how many?" in view.
 * Real card snapshot, Firebase blocked.
 */
import { expect, test, type Page } from '@playwright/test';
import { BINDER, W, binderSeed, openBinder } from './binder-seed';
import type { Seed } from './fixtures';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

let seed: Seed;
test.beforeAll(async () => {
  seed = await binderSeed();
});

const card = (page: Page) => page.locator('app-card-dialog');
const tile = (page: Page) => page.locator(`button.tile[data-entry="p:${W}"]`);

for (const size of [DESKTOP, PHONE])
  test(`COLL-093, COLL-139 (d) / H-2129 (${size.width}): a card open, the page reloaded, a card opened again: one Back closes it, also with a dialog on top`, async ({ page }) => {
    await openBinder(page, seed, size, '/collection?q=wielder');
    await tile(page).click();
    await expect(card(page)).toBeVisible();
    await page.reload();
    await expect(tile(page)).toBeVisible({ timeout: 20_000 });
    await expect(card(page)).toHaveCount(0);
    await tile(page).click();
    await expect(card(page)).toBeVisible();
    await page.waitForTimeout(500);
    await card(page).getByRole('button', { name: 'Delete from collection…', exact: true }).click();
    const question = page.locator('app-delete-copies-dialog');
    await expect(question).toBeVisible();
    await page.goBack();
    await expect(question).toHaveCount(0);
    await expect(card(page)).toBeVisible();
    await page.goBack();
    await expect(card(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/collection\?q=wielder$/);
    await expect(tile(page)).toBeVisible();
  });

for (const [name, place] of [
  ['a folder', BINDER],
  ['Card Inbox', 'none'],
] as const)
  test(`SEARCH-052 (b), COPY-017 / H-2130 (390): in ${name} a text that matches nothing says so, and Clear search brings the cards back`, async ({ page }) => {
    await openBinder(page, seed, PHONE, `/collection?in=${place}`);
    const shown = await page.locator('#count-line').innerText();
    await page.getByRole('searchbox').first().fill('zzzz');
    const empty = page.locator('app-empty-state');
    await expect(empty.locator('h2')).toHaveText('No cards match “zzzz”.');
    await expect(empty.getByRole('button')).toHaveText(['Clear search', 'Search Master collection']);
    await empty.getByRole('button', { name: 'Clear search' }).click();
    await expect(empty).toHaveCount(0);
    await expect(page.locator('app-collection-tile').first()).toBeVisible();
    await expect(page.locator('#count-line')).toHaveText(shown, { useInnerText: true });
  });
