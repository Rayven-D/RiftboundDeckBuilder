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

for (const size of [DESKTOP, PHONE])
  test(`COLL-142 (b) / H-2133 (${size.width}): the price slider doesn't move while a handle is dragged, nor when it is let go and the note goes`, async ({ page }) => {
    await openBinder(page, seed, size, '/collection');
    await page.locator(size === PHONE ? '.filters-button' : '.price-button').click();
    const filter = page.locator('app-price-filter');
    const strip = filter.locator('.strip');
    await strip.scrollIntoViewIfNeeded();
    const note = filter.getByText('Cards with no price info show until you set a range.');
    await note.scrollIntoViewIfNeeded(); // the end of the phone sheet, where a lost line pulls everything down
    await expect(note).toBeVisible();
    await page.waitForTimeout(400);
    const at = async () => (await strip.boundingBox())!;
    const before = await at();
    const [x, y] = [before.x + 35, before.y + before.height / 2]; // the lowest price's handle
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + before.width / 3, y, { steps: 6 });
    await expect(filter.locator('.strip--dragging')).toBeVisible();
    await expect(note).toBeVisible(); // the range counts once the handle is let go
    expect(await at()).toEqual(before);
    await page.mouse.up();
    await expect(note).toBeHidden();
    await expect(page).toHaveURL(size === PHONE ? /\/collection$/ : /priceMin=/);
    expect(await at()).toEqual(before);
  });

for (const size of [PHONE, { width: 1366, height: 650 }])
  test(`COPY-072 / H-2134 (${size.width}): "Remove from folder" with 2 copies: "Remove how many?" opens in view, its Remove button too`, async ({ page }) => {
    await openBinder(page, seed, size, `/collection?in=${BINDER}&q=wielder`);
    await tile(page).click();
    await expect(card(page)).toContainText('In this folder: 2 copies');
    await page.waitForTimeout(500);
    await card(page).getByRole('button', { name: 'Remove from folder' }).click();
    const panel = card(page).getByRole('group', { name: 'Remove how many?' });
    await expect(panel).toBeVisible();
    const box = async () => (await panel.boundingBox())!;
    const [head, end] = [
      (await card(page).locator('.head').boundingBox())!,
      size === PHONE ? (await card(page).locator('.step-bar').boundingBox())!.y : size.height,
    ];
    await expect.poll(async () => (await box()).y + (await box()).height, { message: 'its lower edge' }).toBeLessThanOrEqual(end);
    expect((await box()).y).toBeGreaterThanOrEqual(size === PHONE ? head.y + head.height : 0);
    await expect(panel.getByRole('button', { name: 'Remove', exact: true })).toBeInViewport({ ratio: 1 });
  });
