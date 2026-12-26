/**
 * H-2177 (SPEC-014 SEARCH-053, SEARCH-070; SPEC-005 OWN-105; SPEC-007 COLL-142): a filter chosen in the phone's Filters sheet is
 * applied and stays after a search, a sort or an earlier filter, on your own Collection, Wishlist and Decks at 390; and a search
 * and then a filter at 768 and 1440. The Large test set, signed in locally, Firebase blocked, made-up prices in this browser's
 * price cache. Prints "WAIT <page> <ms>": the time from the sheet's leaving to the new count on the Filters button.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';
import { PHONE, PRICE_KEY, SCENARIOS, generatedPrices, listReady, type ListPage } from './phone-filters';

const COLLECTION: ListPage = { name: 'Collection', kind: 'cards', path: '/collection', from: '/decks', tile: 'app-collection-tile', count: '#count-line', drawsAll: false, price: true, typed: ['170', '167'] };
const WISHLIST: ListPage = { name: 'Wishlist', kind: 'cards', path: '/wishlist', from: '/decks', tile: 'app-wishlist-tile', count: '#wish-count', drawsAll: true, price: false, typed: ['10', '7'] };
const DECKS: ListPage = { name: 'Decks', kind: 'decks', path: '/decks', from: '/wishlist', tile: 'app-deck-tile', count: '#count-line', drawsAll: true, price: false, typed: ['1', '1'] };

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 50, extraDecks: 3 });
  seed.entries[PRICE_KEY] = generatedPrices();
});

/** The page before first, then the list by its tab, so Back between them loads nothing. */
async function open(page: Page, list: ListPage): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(PHONE);
  await seedStorage(page, seed);
  await page.goto(list.from);
  await listReady(page, list.from === '/decks' ? DECKS : WISHLIST);
  await page.locator(`.tab-bar a[href="${list.path}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${list.path}$`));
  await expect(page.locator(list.tile).first()).toBeVisible({ timeout: 30_000 });
  await listReady(page, list);
}

for (const list of [COLLECTION, WISHLIST, DECKS])
  for (const s of SCENARIOS)
    if (!s.prices || list.price)
      test(`H-2177 / SEARCH-053, SEARCH-070, OWN-105 (390) ${list.name}: ${s.title}`, async ({ page }) => {
        test.setTimeout(120_000);
        await open(page, list);
        await s.run(page, list);
      });

for (const size of [
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
])
  test(`H-2177 / SEARCH-070 (${size.width}) Collection: a search, then a filter in the Type menu, both stay`, async ({ page }) => {
    await blockFirebase(page.context());
    await page.setViewportSize(size);
    await seedStorage(page, seed);
    await page.goto('/collection');
    await listReady(page, COLLECTION);
    const held = async () => {
      await expect(page.locator('#count-line')).toHaveText(/^\s*Showing 167 of /); // 170 cards named Gambit, 3 of them Legends
      const url = new URL(page.url());
      expect([url.pathname, Object.fromEntries(url.searchParams)]).toEqual(['/collection', { q: 'Gambit', cat: 'unit' }]);
    };
    await page.locator('main input[type="search"]').first().fill('Gambit');
    await expect(page.locator('#count-line')).toHaveText(/^\s*Showing 170 of /);
    await page.locator('.filter-button[data-group="cat"]').click();
    const unit = page.getByRole('menuitemcheckbox', { name: 'Unit' });
    await unit.click();
    await expect(unit).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await held();
    await page.waitForTimeout(700);
    await held();
    await page.reload();
    await listReady(page, COLLECTION);
    await held();
  });
