/**
 * H-1733 (SPEC-007 COLL-141, COLL-142, ACs 98 to 102; SPEC-021 PRICE-130, PRICE-131, ACs 11, 31, 37): the Collection
 * price sorts, price range filter and the price on tiles in a real browser on the real card snapshot, at 1440 and 390.
 * The price document is INVENTED test data (made-up prices and product ids 9000xx; the repo is public) injected as this
 * browser's cached read, so no Firestore read happens. Firebase is blocked and tcgplayer.com is answered locally.
 * Data, the spec's example on real cards: Jinx OGN-030/298 ×5 (1 foil-marked; n 0.40, f 1.10) and its alt art
 * OGN-030a/298 ×1 (f 2.50), OGN-055/298 ×2 (n 5.57), token UNL-T01 ×4 (no price). 12 copies of 3 cards, 5 tiles.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, blockFirebase, dismissNotice, seedStorage, type Seed } from './fixtures';

const T = '2026-12-14T12:00:00.000Z';
const PRICE_KEY = 'riftPrices.tcgplayer';
const [J, ALT, RUSH, TOKEN] = ['OGN-030/298', 'OGN-030a/298', 'OGN-055/298', 'UNL-T01'];
const [T_BASE, T_FOIL, T_ALT, T_RUSH, T_TOKEN] = [`p:${J}`, `p:${J}~f`, `p:${ALT}`, `p:${RUSH}`, `p:${TOKEN}`];
const SET_ORDER = [T_BASE, T_FOIL, T_ALT, T_RUSH, T_TOKEN];

const priceCache = (enabled = true) =>
  JSON.stringify({
    readAt: Date.now() - 60 * 60 * 1000,
    doc: {
      schemaVersion: 1,
      enabled,
      source: 'tcgcsv',
      categoryId: 89,
      currency: 'USD',
      buildAt: '2026-12-14T20:06:31+0000',
      syncedAt: '2026-12-14T21:00:00.000Z',
      p: { [J]: { id: 900030, n: 0.4, f: 1.1 }, [ALT]: { id: 900031, f: 2.5 }, [RUSH]: { id: 900055, n: 5.57 } },
      stats: { linked: 3, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
    },
  });

async function priceSeed(): Promise<Seed> {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as {
    catalogVersion: string;
    printings: { printingId: string; cardKey: string }[];
  };
  const keyOf = (id: string) => snap.printings.find((p) => p.printingId === id)!.cardKey;
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = {
    schemaVersion: 1 as const,
    updatedAt: T,
    catalogVersion: snap.catalogVersion,
    cards: {
      [keyOf(J)]: { quantity: 6, byPrinting: { [J]: 5, [ALT]: 1 }, marks: { [J]: { f: 1 } } },
      [keyOf(RUSH)]: { quantity: 2, byPrinting: { [RUSH]: 2 } },
      [keyOf(TOKEN)]: { quantity: 4, byPrinting: { [TOKEN]: 4 } },
    },
  };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: T, folders: [{ id: 'f_main01', name: 'Main binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T }], placements: {}, copiesMigratedAt: T });
  return { entries: Object.fromEntries(backend.data), collection, decks: [] };
}

let seed: Seed;
test.beforeAll(async () => {
  seed = await priceSeed();
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
const real = (errors: string[]) => errors.filter((e) => !/ERR_FAILED|net::|blocked|Failed to load resource/i.test(e));

async function start(page: Page, context: BrowserContext, cache = priceCache()): Promise<void> {
  await blockFirebase(context);
  await context.route(/tcgplayer\.com/, (r) => r.fulfill({ contentType: 'text/html', body: '<title>product</title>' }));
  await seedStorage(page, seed);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PRICE_KEY, cache] as const);
}

const tile = (page: Page, id: string) => page.locator(`button.tile[data-entry="${id}"]`);
const chip = (page: Page, id: string) =>
  page.locator('app-collection-tile', { has: tile(page, id) }).locator('app-price-chip .chip');
const order = (page: Page) =>
  page.locator('button.tile').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['entry']!));
/**
 * For a list that must not change: the order now, and again after a short settle, so a wrong change that is drawn late
 * is seen too. (A change that is expected is polled: the grid is drawn one render after the sort or range is set.)
 */
async function orderStays(page: Page, ids: string[]): Promise<void> {
  await expect.poll(() => order(page)).toEqual(ids);
  await page.waitForTimeout(300);
  expect(await order(page)).toEqual(ids);
}
const ready = (page: Page) => expect(tile(page, T_BASE)).toBeVisible({ timeout: 20_000 });

async function sortBy(page: Page, label: string, phone: boolean): Promise<void> {
  if (phone) {
    await page.getByRole('button', { name: 'Sort by' }).click();
    await page.getByRole('menuitemradio', { name: label }).click();
  } else {
    await page.locator('mat-select.sort-select').click();
    await page.getByRole('option', { name: label }).click();
  }
}

type Box = { x: number; y: number; width: number; height: number };
const meet = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The viewport x of stop `i` (0 to 13) on a slider strip (price-slider.ts: 35 px in from each end). */
const stopX = (strip: Box, i: number) => strip.x + 35 + ((strip.width - 70) * i) / 13;

test.use({ hasTouch: true });

for (const [label, size, scheme] of [
  ['1440 dark', { width: 1440, height: 900 }, 'dark'],
  ['390 light', { width: 390, height: 844 }, 'light'],
] as const) {
  const phone = size.width < 640;

  test.describe(`H-1733 (${label})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    });

    test(`COLL-141 PRICE-130 PRICE-131 SPEC-007 AC 98, SPEC-021 AC 11, 31, 37 (${label}): the price sorts and the chips on tiles`, async ({ page, context }) => {
      await start(page, context);
      const errors = watchErrors(page);
      const firestore: string[] = [];
      page.on('request', (r) => /firestore\.googleapis\.com|:8080\//.test(r.url()) && firestore.push(r.url()));
      await page.goto('/collection');
      await ready(page);
      // AC 31: no price and no TCGplayer link on tiles outside the price sorts.
      await orderStays(page, SET_ORDER);
      await expect(page.locator('app-collection-tile app-price-chip')).toHaveCount(0);
      await expect(page.locator('app-collection-tile', { hasText: '$' })).toHaveCount(0);
      const plainTile = await tile(page, T_BASE).boundingBox();

      await sortBy(page, 'Price: high to low', phone);
      await expect(page).toHaveURL(/\?sort=price-desc$/);
      await expect.poll(() => order(page)).toEqual([T_RUSH, T_ALT, T_FOIL, T_BASE, T_TOKEN]);
      await sortBy(page, 'Price: low to high', phone);
      await expect(page).toHaveURL(/\?sort=price-asc$/);
      await expect.poll(() => order(page)).toEqual([T_BASE, T_FOIL, T_ALT, T_RUSH, T_TOKEN]);
      await expect(chip(page, T_BASE)).toContainText('$0.40');
      await expect(chip(page, T_FOIL)).toContainText('$1.10');
      await expect(chip(page, T_ALT)).toContainText('$2.50');
      await expect(chip(page, T_RUSH)).toContainText('$5.57');
      await expect(chip(page, T_TOKEN)).toContainText('No Price Info');
      expect((await tile(page, T_BASE).boundingBox())!.height).toBe(plainTile!.height); // the chip takes no layout space

      // AC 11 / AC 37: a sibling link of the button, with PRICE-052's attributes.
      const link = chip(page, T_FOIL);
      await expect(link).toHaveAttribute('href', 'https://www.tcgplayer.com/product/900030');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener.*noreferrer|noreferrer.*noopener/);
      await expect(link).toHaveAttribute('aria-label', /: \$1\.10 on TCGplayer, opens in a new tab$/);
      await expect(page.locator('button a, button app-price-chip')).toHaveCount(0);
      await expect(chip(page, T_TOKEN)).not.toHaveAttribute('href', /.*/);
      await expect(tile(page, T_TOKEN)).toHaveAttribute('aria-label', /, no price info$/);

      // The chip stays inside its art, meets no count badge, and its text fits.
      for (const id of SET_ORDER) {
        const c = (await chip(page, id).boundingBox())!;
        const art = (await tile(page, id).locator('.frame').boundingBox())!;
        expect(c.x).toBeGreaterThanOrEqual(art.x);
        expect(c.x + c.width).toBeLessThanOrEqual(art.x + art.width + 0.5);
        const badge = tile(page, id).locator('app-count-badge .badge');
        if (await badge.count()) expect(meet(c, (await badge.boundingBox())!), id).toBe(false);
        for (const ribbon of await tile(page, id).locator('.ribbon').all())
          expect(meet(c, (await ribbon.boundingBox())!), id).toBe(false);
        // Measured on the content: `scrollWidth` also counts the larger touch area (PRICE-055), which is meant to stick out.
        const fits = await chip(page, id).evaluate((e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          const [content, box] = [range.getBoundingClientRect(), e.getBoundingClientRect()];
          return content.width > 0 && content.left >= box.left && content.right <= box.right;
        });
        expect(fits, `${id}: the text fits its chip`).toBe(true);
      }
      await page.screenshot({ path: test.info().outputPath('tiles-price-asc.png') });

      if (phone) {
        // PRICE-055: 44 × 44 px to touch, inside its own tile.
        const c = (await chip(page, T_BASE).boundingBox())!;
        const hits = await page.evaluate(
          ([cx, bottom, left]) =>
            [
              [cx, bottom - 39],
              [cx, bottom + 3],
              [left - 3, bottom - 10],
              [left + 39, bottom - 10],
            ].map(([x, y]) => !!document.elementFromPoint(x, y)?.closest('app-price-chip a')),
          [c.x + c.width / 2, c.y + c.height, c.x] as const,
        );
        expect(hits).toEqual([true, true, true, true]);
      }

      // Pressing the chip opens the product page in a new tab and no dialog; the rest of the tile opens the dialog.
      const popup = context.waitForEvent('page');
      await link.click();
      const product = await popup;
      expect(product.url()).toBe('https://www.tcgplayer.com/product/900030');
      await product.close();
      await page.bringToFront();
      await expect(page.locator('mat-dialog-container')).toHaveCount(0);
      await tile(page, T_FOIL).click({ position: { x: 20, y: 20 } });
      await expect(page.locator('mat-dialog-container app-card-price a')).toHaveText(/\$1\.10/);
      await page.keyboard.press('Escape');
      await expect(page.locator('mat-dialog-container')).toHaveCount(0);
      await expect(tile(page, T_FOIL)).toBeFocused();

      // One extra Tab stop: the current tile, its chip, then out of the grid.
      await page.keyboard.press('Tab');
      await expect(chip(page, T_FOIL)).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(tile(page, T_ALT)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(chip(page, T_ALT)).toBeFocused();
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('app-collection-tile'))).toBe(false);

      // Blocked Firebase always raises "Couldn't sync."; on phones that notice lies over the Select button.
      await expect(page.locator('mat-snack-bar-container')).toBeVisible();
      await dismissNotice(page);
      // Select mode: no chip is a link; a press on one toggles its tile.
      await page.locator('.select-button').first().click();
      await expect(page.locator('app-collection-tile a')).toHaveCount(0);
      await expect(tile(page, T_BASE)).toHaveAttribute('aria-label', /, price \$0\.40$/);
      const plain = (await chip(page, T_BASE).boundingBox())!;
      await page.mouse.click(plain.x + plain.width / 2, plain.y + plain.height / 2);
      await expect(tile(page, T_BASE)).toHaveAttribute('aria-checked', 'true');
      await page.locator('.select-button').first().click();

      await sortBy(page, 'Name', phone);
      await expect(page.locator('app-collection-tile app-price-chip')).toHaveCount(0);
      await expect(page.locator('a[href*="tcgplayer.com"]')).toHaveCount(0);
      expect(firestore).toEqual([]); // PRICE-112: sorting reads nothing
      expect(real(errors)).toEqual([]);
    });

    test(`COLL-142 SPEC-007 AC 100 (${label}): the price keys of the address are applied, remembered and checked`, async ({ page, context }) => {
      await start(page, context);
      await page.goto('/collection?sort=price-desc&priceMin=1');
      await expect(tile(page, T_FOIL)).toBeVisible({ timeout: 20_000 });
      await expect.poll(() => order(page)).toEqual([T_RUSH, T_ALT, T_FOIL]);
      await expect(page.getByRole('button', { name: 'Remove filter: Price: $1.00 or more' })).toBeVisible();
      await page.goto('/collection');
      await expect(page).toHaveURL(/sort=price-desc&priceMin=1$/);
      await expect(tile(page, T_FOIL)).toBeVisible({ timeout: 20_000 });
      await expect.poll(() => order(page)).toEqual([T_RUSH, T_ALT, T_FOIL]);
      await page.goto('/collection?priceMin=3');
      await expect(page.getByText('Some link filters were ignored.')).toBeVisible({ timeout: 20_000 });
      await ready(page);
      await orderStays(page, SET_ORDER);
    });

    test(`COLL-142 SPEC-007 AC 101 (${label}): with no price document to show, the sorts, filter and chips are absent`, async ({ page, context }) => {
      await start(page, context, priceCache(false));
      await page.goto('/collection?sort=price-asc&priceMin=1');
      await ready(page);
      await orderStays(page, SET_ORDER);
      await expect(page.locator('.price-button, app-collection-tile app-price-chip')).toHaveCount(0);
      await expect(page.getByText('Some link filters were ignored.')).toHaveCount(0);
      if (phone) {
        await page.locator('.filters-button').click();
        await expect(page.locator('app-card-filters-sheet')).toBeVisible();
        await expect(page.locator('app-card-filters-sheet app-price-filter')).toHaveCount(0);
      }
    });

    if (!phone) {
      test('COLL-142 SPEC-007 AC 99, 102 (1440): the Price panel by mouse and keyboard', async ({ page, context }) => {
        await start(page, context);
        const errors = watchErrors(page);
        await page.goto('/collection');
        await ready(page);
        const button = page.locator('.price-button');
        const rail = page.locator('app-place-rail');
        await expect(rail.locator('.row-total').first()).toContainText('$');
        const totals = await rail.locator('.row-total').allTextContents();
        await button.click();
        const panel = page.locator('.price-panel');
        const low = panel.getByRole('slider', { name: 'Lowest price' });
        const high = panel.getByRole('slider', { name: 'Highest price' });
        await expect(panel).toBeFocused();
        await expect(low).toBeVisible();
        await expect(panel.locator('.text')).toHaveText('Any price');
        await page.keyboard.press('Tab');
        await expect(low).toBeFocused();
        await expect(low).toHaveAttribute('aria-valuetext', 'No lower limit');
        for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
        await expect(low).toHaveAttribute('aria-valuetext', '$1.00');
        await expect(low).toBeFocused();
        await expect(tile(page, T_BASE)).toHaveCount(0); // the list has updated
        await page.keyboard.press('End');
        await expect(low).toHaveAttribute('aria-valuetext', '$500.00');
        await page.keyboard.press('Home');
        await expect(low).toHaveAttribute('aria-valuetext', 'No lower limit');

        // A drag updates the text at once and the list on release.
        const strip = (await panel.locator('.strip').boundingBox())!;
        const y = strip.y + 22;
        await page.mouse.move(stopX(strip, 0), y);
        await page.mouse.down();
        await page.mouse.move(stopX(strip, 4), y, { steps: 6 });
        await expect(panel.locator('.text')).toHaveText('$1.00 or more');
        await expect(tile(page, T_BASE)).toBeVisible();
        await page.mouse.up();
        await expect(tile(page, T_BASE)).toHaveCount(0);
        // A press on the bare track moves the nearest handle; then the high handle is dragged to $5.00.
        await page.mouse.click(stopX(strip, 9), y);
        await expect(high).toHaveAttribute('aria-valuetext', '$50.00');
        await page.mouse.move(stopX(strip, 9), y);
        await page.mouse.down();
        await page.mouse.move(stopX(strip, 6), y, { steps: 6 });
        await page.mouse.up();
        await expect(high).toHaveAttribute('aria-valuetext', '$5.00');
        await expect(panel.locator('.text')).toHaveText('$1.00 to $5.00');
        await expect.poll(() => order(page)).toEqual([T_FOIL, T_ALT]);
        await expect(page).toHaveURL(/\?priceMin=1&priceMax=5$/);
        await expect(page.locator('#count-line')).toContainText('Showing 1 of 3 cards');
        await expect(page.locator('app-collection-tile app-price-chip')).toHaveCount(0);
        expect(await rail.locator('.row-total').allTextContents()).toEqual(totals); // the filter leaves place totals
        await panel.getByRole('checkbox', { name: 'Include cards with no price info' }).click();
        await expect(page.locator('#count-line')).toContainText('Showing 2 of 3 cards');
        await expect(page).toHaveURL(/\?priceMin=1&priceMax=5&noPrice=1$/);
        await page.screenshot({ path: test.info().outputPath('price-panel.png') });

        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);
        await expect(button).toBeFocused();
        await button.click();
        await expect(panel).toBeVisible();
        // The CDK's transparent backdrop is `visibility: hidden` for its first frame; a press then reaches the page.
        await expect(page.locator('.cdk-overlay-backdrop-showing')).toHaveCount(1);
        // Brief H-1733: an outside press only closes the panel. (5, 5) is over the sidebar's link to Home.
        await page.mouse.click(5, 5);
        await expect(panel).toHaveCount(0);
        await expect(button).toBeFocused();
        await expect(page).toHaveURL(/\/collection\?priceMin=1&priceMax=5&noPrice=1$/);
        expect(real(errors)).toEqual([]);
      });
    } else {
      test('COLL-142 SPEC-007 AC 102 (390): the Price section of the Filters sheet by touch', async ({ page, context }) => {
        await start(page, context);
        const errors = watchErrors(page);
        const cdp = await context.newCDPSession(page);
        const touch = async (from: [number, number], to: [number, number]) => {
          const point = ([x, y]: [number, number]) => [{ x, y }];
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) });
          for (let i = 1; i <= 8; i++)
            await cdp.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: point([from[0] + ((to[0] - from[0]) * i) / 8, from[1] + ((to[1] - from[1]) * i) / 8]),
            });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        };
        const tap = async (x: number, y: number) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        };
        await page.goto('/collection');
        await ready(page);
        const sheet = page.locator('app-card-filters-sheet');
        const section = sheet.locator('app-price-filter');
        const low = section.getByRole('slider', { name: 'Lowest price' });
        const high = section.getByRole('slider', { name: 'Highest price' });
        const stripBox = async () => {
          await section.scrollIntoViewIfNeeded();
          await page.waitForTimeout(100);
          return (await section.locator('.strip').boundingBox())!;
        };
        const openSheet = async () => {
          await page.locator('.filters-button').click();
          await expect(low).toBeVisible();
          await page.waitForTimeout(400); // the sheet's entrance
        };
        const choose = async () => {
          const strip = await stripBox();
          const y = strip.y + 22;
          await touch([stopX(strip, 0), y], [stopX(strip, 4), y]); // a drag
          await expect(low).toHaveAttribute('aria-valuetext', '$1.00');
          // A tap on the bare track soon after the drag, by the same finger source: Chromium sends no click for it.
          await tap(stopX(strip, 9), y);
          await expect(high).toHaveAttribute('aria-valuetext', '$50.00');
          await touch([stopX(strip, 9), y], [stopX(strip, 6), y]);
          await expect(high).toHaveAttribute('aria-valuetext', '$5.00');
          expect((await stripBox()).y).toBe(strip.y); // neither scrolled nor closed the sheet
        };

        await openSheet();
        await choose();
        for (const target of await section.locator('.hit, .toggle').all()) {
          const b = (await target.boundingBox())!;
          expect(b.width).toBeGreaterThanOrEqual(44);
          expect(b.height).toBeGreaterThanOrEqual(44);
        }
        await page.screenshot({ path: test.info().outputPath('price-sheet.png') });
        await sheet.getByRole('button', { name: 'Close' }).click();
        await expect(sheet).toHaveCount(0);
        await expect(page.locator('.filters-button')).toBeFocused(); // given back after the render that follows the close
        await orderStays(page, SET_ORDER);

        await openSheet();
        await expect(low).toHaveAttribute('aria-valuetext', 'No lower limit');
        // A swipe from the bare track scrolls the sheet and changes no value.
        const strip = await stripBox();
        const body = sheet.locator('.sheet-body');
        const before = await body.evaluate((e) => e.scrollTop);
        expect(before).toBeGreaterThan(0);
        await touch([stopX(strip, 7), strip.y + 22], [stopX(strip, 7), strip.y + 142]);
        await expect.poll(() => body.evaluate((e) => e.scrollTop)).not.toBe(before);
        await expect(low).toHaveAttribute('aria-valuetext', 'No lower limit');
        await expect(high).toHaveAttribute('aria-valuetext', 'No upper limit');
        await expect(sheet).toHaveCount(1);

        await choose();
        await sheet.getByRole('button', { name: 'Show 1 card' }).click();
        await expect(sheet).toHaveCount(0);
        await expect.poll(() => order(page)).toEqual([T_FOIL, T_ALT]);
        await expect(page.getByRole('button', { name: 'Remove filter: Price: $1.00 to $5.00' })).toBeVisible();
        expect(real(errors)).toEqual([]);
      });
    }
  });
}
