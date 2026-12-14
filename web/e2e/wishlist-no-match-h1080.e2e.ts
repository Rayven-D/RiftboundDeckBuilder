/**
 * H-1080 (SPEC-016 WISH-081, AC 33; SPEC-014 SEARCH-052, AC 24): the Wishlist page's no-match states in a real
 * browser at 1440 and 390. Text only: "No matches." with Clear search (no Clear all), which empties
 * the box, drops `q` and leaves focus on the search field. A filter on: "… match these filters." with Clear all, which
 * keeps the text. Include rules text alone counts as text only and stays on.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';

let three: Seed;
const cards = Object.values(generateLargeSample(5000).catalog.cards);

test.beforeAll(async () => {
  three = await buildSeed({ wishlist: 3 });
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const tiles = (page: Page) => page.locator('app-wishlist-tile button.tile');
const empty = (page: Page) => page.locator('app-empty-state');
const field = (page: Page) => page.locator('app-card-search input[type="search"]');
const params = (page: Page) => new URL(page.url()).searchParams;
const TEXT_MSG = 'No matches.'; // W4 (H-1423)
const FILTERS_MSG = 'No matches.';

for (const width of [1440, 390]) {
  test(`WISH-081 / Wishlist AC 33 / SEARCH-052 AC 24 at ${width}: text only → Clear search; text + filter → Clear all keeps the text; rules text alone is text only`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await seedStorage(page, three);

    // 33a: text only.
    await page.goto('/wishlist?q=zzzz');
    await expect(empty(page).getByRole('heading')).toHaveText(TEXT_MSG);
    await expect(empty(page).getByRole('button')).toHaveText(['Clear search']);
    await expect(page.getByRole('button', { name: 'Clear all' })).toHaveCount(0);
    await expect(page.locator('#wish-count')).toHaveText('No matches.'); // WISH-C1 (H-1423): screen-reader text only at 0
    await expect(page.locator('#wish-count .chip-row')).toHaveCount(0);
    await empty(page).getByRole('button', { name: 'Clear search' }).click();
    await expect(tiles(page)).toHaveCount(3);
    await expect(field(page)).toHaveValue('');
    await expect(field(page)).toBeFocused();
    await expect.poll(() => params(page).has('q')).toBe(false);

    // 33c: text + a Type filter the entries have → the filters state; Clear all keeps `zzzz` and shows 33a.
    await page.goto(`/wishlist?q=zzzz&type=${encodeURIComponent(cards[0].type)}`);
    await expect(empty(page).getByRole('heading')).toHaveText(FILTERS_MSG);
    await expect(empty(page).getByRole('button')).toHaveText(['Clear all']);
    await empty(page).getByRole('button', { name: 'Clear all' }).click();
    await expect(empty(page).getByRole('heading')).toHaveText(TEXT_MSG);
    await expect(field(page)).toHaveValue('zzzz');
    await expect(field(page)).toBeFocused();
    await expect.poll(() => params(page).has('type')).toBe(false);

    // 33d: Include rules text alone is text only; it stays on after Clear search.
    await page.goto('/wishlist?q=zzzz&rules=1');
    await expect(empty(page).getByRole('heading')).toHaveText(TEXT_MSG);
    await expect(empty(page).getByRole('button')).toHaveText(['Clear search']);
    await empty(page).getByRole('button', { name: 'Clear search' }).click();
    await expect(tiles(page)).toHaveCount(3);
    await expect(field(page)).toBeFocused();
    await expect.poll(() => params(page).get('rules')).toBe('1');
    expect(params(page).has('q')).toBe(false);

    expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
  });
}
