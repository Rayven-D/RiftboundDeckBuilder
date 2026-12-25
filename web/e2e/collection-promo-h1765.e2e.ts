/**
 * H-1765 (SPEC-007 0.49 COLL-143, COLL-144, AC 106): the Promo copies row in the Collection card dialog in a real browser,
 * on the real card snapshot, at 1440 and 390, dark and light. Data (invented counts): Wielder of Water OGN-055/298 (base)
 * ×3 with one promo copy, or unmarked and on the list of printings with a promo version (a cached `prices/standins`,
 * SPEC-021 PRICE-145, PRICE-146), all in Card Inbox. Firebase blocked. Also a battlefield (landscape art), Altar to Unity
 * OGN-275/298 ×4: the list naming it is this test's own.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, COLLECTION_KEY, blockFirebase, seedStorage, type Seed } from './fixtures';

const WATER = 'wielder of water';
const W = 'OGN-055/298';
const FIELD = 'altar to unity';
const F = 'OGN-275/298';
const T = '2026-12-14T12:00:00.000Z';

async function promoSeed(marked: boolean, cardKey = WATER, id = W, n = 3): Promise<Seed> {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { catalogVersion: string };
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = {
    schemaVersion: 1 as const,
    updatedAt: T,
    catalogVersion: snap.catalogVersion,
    cards: { [cardKey]: { quantity: n, byPrinting: { [id]: n }, ...(marked ? { marks: { [id]: { p: 1 } } } : {}) } },
  };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: T, folders: [], placements: {}, copiesMigratedAt: T });
  // The cached list: the printing is on it only when no copy is marked, so each test sees one reason for the row.
  const list = { readAt: now, doc: { schemaVersion: 1, enabled: true, s: {}, was: {}, promo: marked ? [] : [id] } };
  return { entries: { ...Object.fromEntries(backend.data), 'riftPrices.standins': JSON.stringify(list) }, collection, decks: [] };
}

let seed: Seed;
let listedSeed: Seed;
let fieldSeed: Seed;
test.beforeAll(async () => {
  seed = await promoSeed(true);
  listedSeed = await promoSeed(false);
  fieldSeed = await promoSeed(false, FIELD, F, 4);
});

const marks = (page: Page, cardKey = WATER) => page.evaluate(([k, c]) => JSON.parse(localStorage.getItem(k) ?? 'null').cards[c].marks ?? null, [COLLECTION_KEY, cardKey] as const);
/** Something in `el`, or `el` itself, scrolls sideways. */
const scrollsSideways = (el: Locator) =>
  el.evaluate((e) => [e, ...e.querySelectorAll('*')].some((x) => /auto|scroll/.test(getComputedStyle(x).overflowX) && x.scrollWidth > x.clientWidth + 1));

test('SPEC-007 COLL-143 (b), AC 105 / SPEC-021 PRICE-145 (1440): a printing on the cached list has the row with no promo copy; + marks one', async ({ page, context }) => {
  test.setTimeout(120_000);
  await blockFirebase(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedStorage(page, listedSeed);
  await page.goto('/collection');
  await page.locator(`button.tile[data-entry="p:${W}"]`).click({ timeout: 20_000 });
  const promo = page.locator('mat-dialog-container').getByRole('group', { name: `Promo copies of ${W}` });
  await expect(promo.getByRole('textbox')).toHaveValue('0');
  await promo.getByRole('button', { name: 'More promo copies' }).click();
  await expect.poll(() => marks(page)).toEqual({ [W]: { p: 1 } });
});

for (const [label, size] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]] as const) {
  test(`SPEC-007 COLL-143, COLL-135 (f) (${label}): a listed battlefield (landscape art): the Promo row clear of the art, and the PROMO chip on its tile above the count`, async ({ page, context }) => {
    test.setTimeout(120_000);
    await blockFirebase(context);
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedStorage(page, fieldSeed);
    await page.goto('/collection');
    await page.locator(`button.tile[data-entry="p:${F}"]`).click({ timeout: 20_000 });
    const card = page.locator('mat-dialog-container, .cdk-overlay-pane.card-sheet-panel').first();
    const foil = card.getByRole('group', { name: `Foil copies of ${F}` });
    const promo = card.getByRole('group', { name: `Promo copies of ${F}` });
    await expect(promo.getByRole('textbox')).toHaveValue('0');
    await expect(card.locator('.art-frame .art')).toHaveClass(/art--landscape/);

    // The dialog: Promo directly under Foil, the same size, both beside the art (1440) or below it (390).
    const [a, f, p] = [(await card.locator('.art-frame').boundingBox())!, (await foil.boundingBox())!, (await promo.boundingBox())!];
    expect(p.y).toBeGreaterThanOrEqual(f.y + f.height);
    expect([p.x, p.width, p.height]).toEqual([f.x, f.width, f.height]);
    if (label === '1440') expect(f.x).toBeGreaterThanOrEqual(a.x + a.width);
    else expect(f.y).toBeGreaterThanOrEqual(a.y + a.height);
    expect(await scrollsSideways(card)).toBe(false);
    await page.screenshot({ path: test.info().outputPath(`battlefield-dialog-${label}.png`) });

    for (const n of ['1', '2']) {
      await promo.getByRole('button', { name: 'More promo copies' }).click();
      await expect(promo.getByRole('textbox')).toHaveValue(n);
    }
    await expect.poll(() => marks(page, FIELD)).toEqual({ [F]: { p: 2 } });
    await page.keyboard.press('Escape');
    await expect(page.locator('mat-dialog-container')).toHaveCount(0);
    await page.mouse.move(0, 0);

    // The tiles: the same 63:88 frame, the chip 4 px in from its right edge and 4 px above the ×2.
    const tile = page.locator(`button.tile[data-entry="p:${F}~p"]`);
    const chip = tile.locator('.ribbon');
    await expect(chip).toHaveText('PROMO');
    await expect(tile.locator('.art')).toHaveClass(/art--landscape/);
    await expect(page.locator(`button.tile[data-entry="p:${F}"] .ribbon`)).toHaveCount(0);
    const [t, c, b] = [(await tile.locator('.art').boundingBox())!, (await chip.boundingBox())!, (await tile.locator('app-count-badge .badge').boundingBox())!];
    expect(t.width / t.height).toBeCloseTo(63 / 88, 1);
    expect(c.x).toBeGreaterThanOrEqual(t.x);
    expect(c.y).toBeGreaterThanOrEqual(t.y);
    expect(Math.abs(t.x + t.width - (c.x + c.width) - 4)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.y - (c.y + c.height) - 4)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await tile.screenshot({ path: test.info().outputPath(`battlefield-tile-${label}.png`) });
  });

  for (const colorScheme of ['dark', 'light'] as const) {
    test(`SPEC-007 COLL-143, COLL-144 / AC 106 (${label}, ${colorScheme}): Promo copies under Foil copies: same look, names, 44 px targets, keyboard, both marks`, async ({ page, context }) => {
      test.setTimeout(120_000);
      await blockFirebase(context);
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await seedStorage(page, seed);
      await page.goto('/collection');
      await page.locator(`button.tile[data-entry="p:${W}"]`).click({ timeout: 20_000 });
      const card = page.locator('mat-dialog-container, .cdk-overlay-pane.card-sheet-panel').first();
      const foil = card.getByRole('group', { name: `Foil copies of ${W}` });
      const promo = card.getByRole('group', { name: `Promo copies of ${W}` });
      const box = promo.getByRole('textbox', { name: 'Promo copies' });
      await expect(box).toHaveValue('1');
      await expect(box).toHaveAccessibleDescription('of 3');

      // COLL-143 (a), (c): directly under the Foil row, the same size, nothing cut off sideways.
      const [f, p] = [(await foil.boundingBox())!, (await promo.boundingBox())!];
      expect(p.y).toBeGreaterThanOrEqual(f.y + f.height);
      expect([p.x, p.width, p.height]).toEqual([f.x, f.width, f.height]);
      expect(await scrollsSideways(card)).toBe(false);
      for (const row of [foil, promo])
        for (const b of await row.getByRole('button').all()) {
          const r = await b.evaluate((el) => (el.querySelector('.mat-mdc-button-touch-target') ?? el).getBoundingClientRect().toJSON());
          expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44);
        }
      await promo.scrollIntoViewIfNeeded();
      await page.screenshot({ path: test.info().outputPath(`promo-row-${label}-${colorScheme}.png`) });

      // COLL-143 (e): the Tab order runs through the Foil row, then the Promo row.
      await foil.getByRole('button', { name: 'Fewer foil copies' }).focus();
      for (const name of ['Foil copies', 'More foil copies', 'Fewer promo copies', 'Promo copies', 'More promo copies']) {
        await page.keyboard.press('Tab');
        await expect(card.locator(':focus')).toHaveAccessibleName(name);
      }

      // COLL-144 (e): two presses on two controls straight after each other both count; focus stays.
      await page.keyboard.press('Enter');
      await foil.getByRole('button', { name: 'More foil copies' }).click();
      await expect.poll(() => marks(page)).toEqual({ [W]: { p: 2, f: 1 } });
      // The unmarked tile is empty now: its last copy went to foil, so the dialog shows the FOIL tile, in place.
      await expect(card).toContainText(`${W} Foil`);
      await expect(foil.getByRole('textbox')).toHaveValue('1');
      await expect(box).toHaveValue('2');

      // AC 106: "7" and Enter reads 3 of 3; a typed number and Escape saves nothing.
      await box.fill('7');
      await box.press('Enter');
      await expect(box).toHaveValue('3');
      await expect.poll(() => marks(page)).toEqual({ [W]: { p: 2, fp: 1 } });
      await expect(card).toContainText(`${W} Promo foil`);
      await box.fill('0');
      await box.press('Escape');
      await expect(page.locator('mat-dialog-container')).toHaveCount(0);
      expect(await marks(page)).toEqual({ [W]: { p: 2, fp: 1 } });
    });
  }
}
