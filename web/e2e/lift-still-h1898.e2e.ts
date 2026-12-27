/**
 * H-1898 (as H-1897 for buttons): the floating Add button (1 px) and the cards that rise 2 px on hover (`.lift`) stay
 * still while the pointer rests on their lowest rows. The friend and trade tiles: lift-still-h1898.emu.ts.
 */
import { devices, expect, test } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { OPEN_DECK_ID, blockFirebase, buildSeed, dismissNotice, seedStorage, type Seed } from './fixtures';
import { expectStill } from './lift-still';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

test.beforeEach(async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, seed);
});

test('H-1898: a Home step stays still under a pointer on its lowest rows', async ({ page }) => {
  await page.goto('/');
  const step = page.locator('a.step').first();
  await expectStill(page, 'Home step', step, step, 2);
});

test('H-1898: a Collection tile and the floating Add button stay still under a pointer on their lowest rows', async ({ page }) => {
  await page.goto('/collection');
  const box = page.locator('app-collection-tile .box').first();
  await expect(box).toBeVisible();
  await dismissNotice(page);
  await expectStill(page, 'Collection tile', box, box.locator('button.tile'), 2);
  const fab = page.locator('button.page-fab');
  await expectStill(page, 'Add button', fab, fab, 1);
});

test('H-1898: a deck tile and a card tile in a deck stay still under a pointer on their lowest rows', async ({ page }) => {
  await page.goto('/decks');
  const deck = page.locator('a.deck-tile').first();
  await expect(deck).toBeVisible();
  await dismissNotice(page);
  await expectStill(page, 'deck tile', deck, deck, 2);
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  const card = page.locator('app-deck-card-tile button.tile').first();
  await expect(card).toBeVisible();
  await dismissNotice(page);
  await expectStill(page, 'card in a deck', card, card, 2);
});

test('H-1898: on a touch screen nothing rises or reaches past its edge, so a tap never lands on a neighbour', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'], baseURL });
  await blockFirebase(context);
  await standInPictures(context);
  const page = await context.newPage();
  await seedStorage(page, seed);
  for (const [path, target] of [['/', 'a.step'], ['/collection', 'app-collection-tile .box'], ['/collection', 'button.page-fab'], ['/decks', 'a.deck-tile']] as const) {
    await page.goto(path);
    const el = page.locator(target).first();
    await expect(el).toBeVisible();
    await dismissNotice(page);
    await el.scrollIntoViewIfNeeded();
    const box = (await el.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    expect.soft(await el.evaluate((e) => e.matches(':hover')), target).toBe(true);
    const own = await el.evaluate((e) => [e, ...e.children].map((c) => getComputedStyle(c, '::after').bottom).filter((b) => parseFloat(b) < 0));
    expect.soft(own, target).toEqual([]);
  }
  await context.close();
});
