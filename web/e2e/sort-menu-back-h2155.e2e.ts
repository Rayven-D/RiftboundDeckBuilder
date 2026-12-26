/**
 * H-2155 (SPEC-014 SEARCH-053, SEARCH-070): on phones the system Back closes the open Sort menu of the search row and stays on
 * the page; over Add cards the first Back closes the menu and the second the sheet. A chosen sort, also a second one, stays in
 * the address and leaves no extra Back step. The Large test set at 390 (signed in locally, Firebase blocked); the page before
 * is /decks, loaded on its own, so one Back from the list must land there.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, pressInPlace, pressPauseOver, scrollSettled, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 40 });
});

const at = (page: Page) => {
  const url = new URL(page.url());
  return `${url.pathname}?sort=${url.searchParams.get('sort') ?? ''}`;
};
const items = (page: Page) => page.getByRole('menuitemradio');
const sortButton = (scope: Page | Locator) => scope.getByRole('button', { name: 'Sort by' });

async function open(page: Page, path: string, tile: string): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, seed);
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.goto(path);
  await expect(page.locator(tile).first()).toBeVisible({ timeout: 30_000 });
  // The blocked sync's notice comes at any time and can lie over the buttons.
  await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
}

async function openMenu(page: Page, scope: Page | Locator = page): Promise<void> {
  await pressPauseOver(page);
  await pressInPlace(page, sortButton(scope));
  await expect(items(page).first()).toBeVisible();
}

async function choose(page: Page, label: string, scope: Page | Locator = page): Promise<void> {
  await openMenu(page, scope);
  await items(page).filter({ hasText: label }).click();
  await expect(items(page)).toHaveCount(0);
}

/** The address now, and still after a late history step would have put the old one back. */
async function staysAt(page: Page, address: string): Promise<void> {
  await expect.poll(() => at(page)).toBe(address);
  await page.waitForTimeout(500);
  expect(at(page)).toBe(address);
}

for (const [name, path, tile] of [
  ['Collection', '/collection', 'app-collection-tile'],
  ['Wishlist', '/wishlist', 'app-wishlist-tile'],
] as const)
  test(`SEARCH-053, SEARCH-070 / H-2155 (390) ${name}: Back closes the Sort menu, the address and the scroll position stay; two sorts in a row and then the filters hold, and one more Back leaves the page`, async ({ page }) => {
    await open(page, path, tile);

    // Back with the menu open, before anything was sorted.
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
    const y = await scrollSettled(page);
    expect(y).toBeGreaterThan(300);
    await openMenu(page);
    await page.goBack();
    await expect(items(page)).toHaveCount(0);
    await staysAt(page, `${path}?sort=`);
    expect(await scrollSettled(page)).toBe(y);

    // The second sort is the hard one: the router has yet to catch up with the address of the first.
    await choose(page, 'Name');
    await staysAt(page, `${path}?sort=name`);
    await choose(page, 'Set & number');
    await expect.poll(() => at(page)).not.toBe(`${path}?sort=name`);
    const second = at(page);
    await staysAt(page, second);

    // Back with the menu open again: the sort stays.
    await openMenu(page);
    await expect(items(page).filter({ hasText: 'Set & number' })).toHaveAttribute('aria-checked', 'true');
    await page.goBack();
    await expect(items(page)).toHaveCount(0);
    await staysAt(page, second);

    // The Filters sheet beside it, after a sort: both are in the address.
    await choose(page, 'Name');
    await staysAt(page, `${path}?sort=name`);
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const sheet = page.locator('app-card-filters-sheet');
    await sheet.getByRole('group', { name: 'Type', exact: true }).getByRole('checkbox', { name: 'Unit' }).click();
    await sheet.locator('.footer .show').click();
    await expect(sheet).toHaveCount(0);
    await expect.poll(() => new URL(page.url()).searchParams.get('cat')).toBe('unit');
    await staysAt(page, `${path}?sort=name`);
    expect(new URL(page.url()).searchParams.get('cat')).toBe('unit');

    await page.goBack();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/decks');
  });

test('SEARCH-053 / H-2155 (390): Escape and a press beside the Sort menu leave no Back step', async ({ page }) => {
  await open(page, '/wishlist', 'app-wishlist-tile');
  await openMenu(page);
  await page.keyboard.press('Escape');
  await expect(items(page)).toHaveCount(0);
  await expect(sortButton(page)).toBeFocused();
  await openMenu(page);
  await page.mouse.click(20, 800);
  await expect(items(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(at(page)).toBe('/wishlist?sort=');
  await page.goBack();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/decks');
});

test('SEARCH-053, SEARCH-068 / H-2155 (390) Add cards over a sorted Wishlist: a chosen sort holds; the first Back closes the menu, the second the sheet, the third leaves the page', async ({ page }) => {
  await open(page, '/wishlist', 'app-wishlist-tile');
  await choose(page, 'Name');
  await staysAt(page, '/wishlist?sort=name'); // the router has not seen this address yet
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Add cards' });
  await expect(sheet.locator('li.result').first()).toBeVisible();
  await page.waitForTimeout(600); // the sheet has slid in

  await choose(page, 'Set & number', sheet);
  await page.waitForTimeout(500);
  await expect(sheet).toBeVisible();
  await openMenu(page, sheet);
  await expect(items(page).filter({ hasText: 'Set & number' })).toHaveAttribute('aria-checked', 'true');
  await page.goBack();
  await expect(items(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await staysAt(page, '/wishlist?sort=name');
  await page.goBack();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/decks');
});

test('SEARCH-053, SEARCH-068 / H-2155 (390): Add cards closed by its own button after its Sort menu was used leaves no Back step', async ({ page }) => {
  await open(page, '/wishlist', 'app-wishlist-tile');
  await choose(page, 'Name');
  await staysAt(page, '/wishlist?sort=name');
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Add cards' });
  await expect(sheet.locator('li.result').first()).toBeVisible();
  await page.waitForTimeout(600);
  await choose(page, 'Set & number', sheet);
  await page.waitForTimeout(500);
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toHaveCount(0);
  await staysAt(page, '/wishlist?sort=name');
  await page.goBack();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/decks');
});
