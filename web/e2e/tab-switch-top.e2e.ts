/**
 * H-1055 (ui-sweep 2026-12-09): a new page opens at its top. At 390 a bottom tab tapped from a scrolled page used to
 * open the next page at the old scroll position. Back to a list still restores its place (SPEC-005 OWN-084, SPEC-007
 * COLL-093 e).
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, scrollSettled, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ extraDecks: 24, wishlist: 80 });
});
test.beforeEach(async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, seed);
});

const TABS = ['decks', 'collection', 'wishlist', 'tournaments'];
const tab = (page: Page, name: string) => page.locator(`nav.tab-bar a[href="/${name}"]`);
const scrollTo = async (page: Page, y: number) => {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
  return scrollSettled(page);
};
/** Scrolls as far down as the page goes, up to 900; fails if the page can't scroll (the test would prove nothing). */
async function scrollDown(page: Page): Promise<number> {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(300);
  const y = await scrollTo(page, 900);
  expect(y).toBeGreaterThan(300);
  return y;
}

test('H-1055 every bottom tab tapped from a scrolled page opens at the top', async ({ page }) => {
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await expect(page.locator('[data-card]').first()).toBeVisible();
  await scrollDown(page);
  await tab(page, 'wishlist').click();
  await page.waitForURL(/\/wishlist/);
  expect(await scrollSettled(page)).toBe(0);
  for (const from of ['decks', 'collection', 'wishlist']) {
    for (const to of TABS.filter((t) => t !== from)) {
      await tab(page, from).click();
      await page.waitForURL(new RegExp(`/${from}([?].*)?$`));
      await scrollDown(page);
      await tab(page, to).click();
      await page.waitForURL(new RegExp(`/${to}([?].*)?$`));
      expect(await scrollSettled(page), `${from} -> ${to}`).toBe(0);
    }
  }
});

test('H-1055 / OWN-084 Back to /decks after a tab switch still restores the list position', async ({ page }) => {
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile')).toHaveCount(seed.decks.length);
  const before = await scrollDown(page);
  await tab(page, 'wishlist').click();
  await page.waitForURL(/\/wishlist/);
  expect(await scrollSettled(page)).toBe(0);
  await page.goBack();
  await page.waitForURL(/\/decks(\?.*)?$/);
  await expect(page.locator('app-deck-tile')).toHaveCount(seed.decks.length);
  expect(Math.abs((await scrollSettled(page)) - before)).toBeLessThan(400);
});

test('H-1055 a link followed from an open card dialog opens the new page at the top', async ({ page }) => {
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await expect(page.locator('[data-card]').first()).toBeVisible();
  await page.waitForTimeout(500); // the art settles
  await scrollDown(page);
  // A card fully in view, clicked where it is, so the click scrolls nothing.
  const at = await page.evaluate(() => {
    for (let y = 200; y < innerHeight - 120; y += 20)
      for (let x = 40; x < innerWidth - 40; x += 40) if (document.elementFromPoint(x, y)?.closest('[data-card]')) return { x, y };
    return null;
  });
  await page.mouse.click(at!.x, at!.y);
  await page.locator('app-deck-card-dialog a[href^="/collection"]').first().click();
  await page.waitForURL(/\/collection\?q=/);
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
