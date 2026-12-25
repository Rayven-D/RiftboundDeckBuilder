/**
 * H-1825 (SPEC-014 SEARCH-053, SEARCH-070): Show in the phone Filters sheet puts the filters in the address and leaves no extra
 * Back step. Collection and Wishlist at 390 on the Large test set (signed in locally, Firebase blocked). The page before is
 * /decks, loaded on its own, so one Back from the filtered list must land there.
 */
import { expect, test } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 3 });
});

for (const [name, path, tile] of [
  ['Collection', '/collection', 'app-collection-tile'],
  ['Wishlist', '/wishlist', 'app-wishlist-tile'],
] as const)
  test(`H-1825 / SEARCH-053, SEARCH-070 (390) ${name}: a filter chosen in the Filters sheet, then Show: it is in the address and stays there, and one Back leaves the page`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await seedStorage(page, seed);
    await page.goto('/decks');
    await expect(page.locator('app-deck-tile').first()).toBeVisible({ timeout: 30_000 });
    await page.goto(path);
    await expect(page.locator(tile).first()).toBeVisible({ timeout: 30_000 });
    const at = () => {
      const url = new URL(page.url());
      return { path: url.pathname, filtered: url.searchParams.get('cat') === 'unit' };
    };
    expect(at()).toEqual({ path, filtered: false });

    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const sheet = page.locator('app-card-filters-sheet');
    await sheet.getByRole('group', { name: 'Type', exact: true }).getByRole('checkbox', { name: 'Unit' }).click();
    await sheet.locator('.footer .show').click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Filters, 1 active' })).toBeVisible();
    await expect.poll(at).toEqual({ path, filtered: true });
    await page.waitForTimeout(500); // a late history step would put the old address back
    expect(at()).toEqual({ path, filtered: true });
    await expect(page.getByRole('button', { name: 'Filters, 1 active' })).toBeVisible();

    await page.goBack();
    await expect.poll(() => at().path).toBe('/decks');
  });
