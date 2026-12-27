/**
 * H-1733 (SPEC-007 COLL-141, COLL-142, ACs 98 to 102; SPEC-021 PRICE-130, PRICE-131, ACs 11, 31, 37): the Collection
 * price sorts, price range filter and the price on tiles in a real browser on the real card snapshot, at 1440 and 390.
 * The price document is INVENTED test data (made-up prices and product ids 9000xx; the repo is public) injected as this
 * browser's cached read, so no Firestore read happens. Firebase is blocked and tcgplayer.com is answered locally.
 * The card pictures are drawings, not Riot's. Set E2E_SHOTS to a folder to keep screenshots of the price-sorted Collection.
 * Data, the spec's example on real cards: Jinx OGN-030/298 ×5 (1 foil-marked; n 0.40, f 1.10) and its alt art
 * OGN-030a/298 ×1 (f 2.50), OGN-055/298 ×2 (n 5.57), token UNL-T01 ×4 (no price). 12 copies of 3 cards, 5 tiles.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { standInPictures } from './card-pictures';
import { SEEN_RELEASE, blockFirebase, dismissNotice, seedStorage, watchTcgplayer, type Seed } from './fixtures';
import { closeDialog } from './stand-in-label';

const SHOTS = process.env['E2E_SHOTS'];

const T = '2026-12-14T12:00:00.000Z';
const PRICE_KEY = 'riftPrices.tcgplayer';
const [J, ALT, RUSH, TOKEN] = ['OGN-030/298', 'OGN-030a/298', 'OGN-055/298', 'UNL-T01'];
const [T_BASE, T_FOIL, T_ALT, T_RUSH, T_TOKEN] = [`p:${J}`, `p:${J}~f`, `p:${ALT}`, `p:${RUSH}`, `p:${TOKEN}`];
const SET_ORDER = [T_BASE, T_FOIL, T_ALT, T_RUSH, T_TOKEN];

const priceCache = (enabled = true, altFoil = 2.5) =>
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
      p: { [J]: { id: 900030, n: 0.4, f: 1.1 }, [ALT]: { id: 900031, f: altFoil }, [RUSH]: { id: 900055, n: 5.57 } },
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
  await standInPictures(context);
  await context.route(/tcgplayer\.com/, (r) => r.fulfill({ contentType: 'text/html', body: '<title>product</title>' }));
  await seedStorage(page, seed);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PRICE_KEY, cache] as const);
}

const tile = (page: Page, id: string) => page.locator(`button.tile[data-entry="${id}"]`);
const chip = (page: Page, id: string) =>
  page.locator('app-collection-tile', { has: tile(page, id) }).locator('app-price-chip .chip');
/** The middle of the tile's price, where a press lands on the tile's own button. */
async function priceCentre(page: Page, id: string): Promise<[number, number]> {
  await chip(page, id).scrollIntoViewIfNeeded();
  const c = (await chip(page, id).boundingBox())!;
  const at: [number, number] = [c.x + c.width / 2, c.y + c.height / 2];
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest<HTMLElement>('button.tile')?.dataset['entry'], at)).toBe(id);
  return at;
}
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

interface Box { x: number; y: number; width: number; height: number }
const meet = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The viewport x of stop `i` (0 to 13) on a slider strip (price-slider.ts: 35 px in from each end). */
const stopX = (strip: Box, i: number) => strip.x + 35 + ((strip.width - 70) * i) / 13;

/** COLL-141 (d), (e): every chip stays inside its art, meets no count badge or ribbon, and its text fits. */
async function chipsFit(page: Page): Promise<void> {
  for (const id of SET_ORDER) {
    const c = (await chip(page, id).boundingBox())!;
    const art = (await tile(page, id).locator('.frame').boundingBox())!;
    expect(c.x).toBeGreaterThanOrEqual(art.x);
    expect(c.x + c.width).toBeLessThanOrEqual(art.x + art.width + 0.5);
    const badge = tile(page, id).locator('app-count-badge .badge');
    if (await badge.count()) expect(meet(c, (await badge.boundingBox())!), id).toBe(false);
    for (const ribbon of await tile(page, id).locator('.ribbon').all())
      expect(meet(c, (await ribbon.boundingBox())!), id).toBe(false);
    const fits = await chip(page, id).evaluate((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      const [content, box] = [range.getBoundingClientRect(), e.getBoundingClientRect()];
      return content.width > 0 && content.left >= box.left && content.right <= box.right;
    });
    expect(fits, `${id}: the text fits its chip`).toBe(true);
  }
}

/** One finger from `from` to `to` in 8 moves; `during` runs before the finger is lifted. */
async function touchDrag(page: Page, from: [number, number], to: [number, number], during?: () => Promise<void>): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const point = (x: number, y: number) => [{ x, y }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(...from) });
  for (let i = 1; i <= 8; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(from[0] + ((to[0] - from[0]) * i) / 8, from[1] + ((to[1] - from[1]) * i) / 8),
    });
  await during?.();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** Opens the price filter: the Filters sheet's section on phones, the Price panel otherwise. */
async function openPriceFilter(page: Page, phone: boolean) {
  await page.locator(phone ? '.filters-button' : '.price-button').click();
  const root = page.locator(phone ? 'app-card-filters-sheet app-price-filter' : '.price-panel app-price-filter');
  await expect(root.getByRole('slider', { name: 'Lowest price' })).toBeVisible();
  await page.waitForTimeout(400); // the entrance
  await root.scrollIntoViewIfNeeded();
  return root;
}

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

    test(`COLL-141 PRICE-130 PRICE-131 SPEC-007 AC 98, SPEC-021 AC 11, 31, 37 (${label}): the price sorts and the plain prices on tiles`, async ({ page, context }) => {
      await start(page, context);
      const errors = watchErrors(page);
      const firestore: string[] = [];
      page.on('request', (r) => /firestore\.googleapis\.com|:8080\//.test(r.url()) && firestore.push(r.url()));
      await page.goto('/collection');
      await ready(page);
      // AC 31: no price on tiles outside the price sorts.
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

      // COLL-141 (e), PRICE-131: plain text beside the button, not a link; the tile's own name says the price.
      await expect(page.locator('app-collection-tile a, button app-price-chip')).toHaveCount(0);
      await expect(page.locator('app-collection-tile app-price-chip[aria-hidden="true"]')).toHaveCount(5);
      await expect(page.locator('a[href*="tcgplayer.com"]')).toHaveCount(0);
      for (const [id, end] of [[T_BASE, /, price \$0\.40$/], [T_FOIL, /, price \$1\.10$/], [T_ALT, /, price \$2\.50$/], [T_RUSH, /, price \$5\.57$/], [T_TOKEN, /, no price info$/]] as const)
        await expect(tile(page, id)).toHaveAccessibleName(end);

      await chipsFit(page);
      await page.screenshot({ path: test.info().outputPath('tiles-price-asc.png') });

      // Blocked Firebase always raises "Couldn't sync."; dismiss it, so it covers no tile.
      await expect(page.locator('mat-snack-bar-container')).toBeVisible({ timeout: 20_000 });
      await dismissNotice(page);
      if (SHOTS) {
        await page.waitForTimeout(800); // the notice's exit, and the pictures in view
        await page.screenshot({ path: `${SHOTS}/H-2195-price-asc-${size.width}.png` });
      }

      // PRICE-131, COLL-141 (e): a press on the price, by mouse and by finger, opens the card details and nothing else.
      const left = watchTcgplayer(context);
      const dialog = page.locator('mat-dialog-container');
      const press = { mouse: (x: number, y: number) => page.mouse.click(x, y), finger: (x: number, y: number) => page.touchscreen.tap(x, y) };
      for (const [by, id, amount] of [['mouse', T_FOIL, '1.10'], ['finger', T_ALT, '2.50']] as const) {
        await press[by](...(await priceCentre(page, id)));
        const link = dialog.locator('app-card-price a');
        await expect(link, by).toContainText(`$${amount}`);
        // PRICE-052, PRICE-053 / AC 11: the price in the card details is still the link.
        await expect(link).toHaveAttribute('href', `https://www.tcgplayer.com/product/${id === T_FOIL ? 900030 : 900031}`);
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', /noopener.*noreferrer|noreferrer.*noopener/);
        await expect(link).toHaveAccessibleName(new RegExp(`: \\$${amount.replace('.', '\\.')} on TCGplayer, opens in a new tab$`));
        await closeDialog(page);
        await expect(tile(page, id)).toBeFocused();
      }
      expect(left).toEqual([]);
      expect(context.pages()).toHaveLength(1);

      // No extra Tab stop: the arrow keys move between tiles, and Tab leaves the grid.
      await page.keyboard.press('ArrowRight');
      await expect(tile(page, T_RUSH)).toBeFocused();
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('app-collection-tile'))).toBe(false);

      // Select mode (AC 98, AC 37): a press on the price ticks its tile, by mouse and by finger.
      await page.locator('.select-button').first().click();
      await expect(tile(page, T_BASE)).toHaveAttribute('role', 'checkbox');
      await expect(tile(page, T_BASE)).toHaveAccessibleName(/^Select .*, price \$0\.40$/);
      for (const [by, id] of [['mouse', T_BASE], ['finger', T_ALT]] as const) {
        await expect(tile(page, id)).toHaveAttribute('aria-checked', 'false');
        await press[by](...(await priceCentre(page, id)));
        await expect(tile(page, id), by).toHaveAttribute('aria-checked', 'true');
      }
      await expect(dialog).toHaveCount(0);
      expect(left).toEqual([]);
      expect(context.pages()).toHaveLength(1);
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
      test('COLL-142 (e), (f) / H-1747 (1440): browser Back with the Price panel open puts both handles back, and a key moves on from there', async ({ page, context }) => {
        await start(page, context);
        await page.goto('/collection?priceMin=0.1&priceMax=0.5');
        await ready(page);
        await page.locator('app-place-rail').getByRole('link', { name: /^Card Inbox/ }).click();
        await expect(page).toHaveURL(/in=none/);
        const panel = await openPriceFilter(page, false);
        const low = panel.getByRole('slider', { name: 'Lowest price' });
        const high = panel.getByRole('slider', { name: 'Highest price' });
        const strip = (await panel.locator('.strip').boundingBox())!;
        const y = strip.y + 22;
        await page.mouse.click(stopX(strip, 9), y); // the nearest handle: the high one
        await expect(high).toHaveValue('9');
        await page.mouse.move(stopX(strip, 1), y);
        await page.mouse.down();
        await page.mouse.move(stopX(strip, 7), y, { steps: 6 });
        await page.mouse.up();
        await expect(low).toHaveValue('7');
        await expect(page).toHaveURL(/priceMin=10&priceMax=50/);

        await page.goBack();
        await expect(page).toHaveURL(/\/collection\?priceMin=0\.1&priceMax=0\.5$/);
        await expect(low).toHaveValue('1');
        await expect(high).toHaveValue('3');
        await high.focus();
        await page.keyboard.press('ArrowRight');
        await expect(high).toHaveAttribute('aria-valuetext', '$1.00');
      });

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

/** Brief H-1733 §6: the checklist points the tests above don't measure. */
test.describe('H-1733 brief checklist', () => {
  test('§6.1 (1440 × 700): the Price button matches its neighbors and the panel stays inside the window', async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    await start(page, context);
    await page.goto('/collection');
    await ready(page);
    const look = (selector: string) =>
      page.locator(selector).first().evaluate((e) => {
        const s = getComputedStyle(e);
        return { height: e.getBoundingClientRect().height, border: s.border, radius: s.borderRadius };
      });
    expect(await look('.price-button')).toEqual(await look('app-card-search .filter-button:not(.price-button)'));
    await openPriceFilter(page, false);
    const box = (await page.locator('.price-panel').boundingBox())!;
    expect(box.width).toBe(320);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1440);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(700);
    await page.screenshot({ path: test.info().outputPath('panel-700.png') });
  });

  for (const width of [320, 390]) {
    test(`§6.2 (${width}): handles one stop apart have two full targets that don't overlap, and each can be dragged`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 844 });
      await start(page, context);
      await page.goto('/collection');
      await ready(page);
      const root = await openPriceFilter(page, true);
      const low = root.getByRole('slider', { name: 'Lowest price' });
      const high = root.getByRole('slider', { name: 'Highest price' });
      const at = async () => [Number(await low.inputValue()), Number(await high.inputValue())];
      const center = (b: Box): [number, number] => [b.x + b.width / 2, b.y + b.height / 2];
      /** Both handles by keyboard to `lo` and `lo + 1`. */
      const put = async (lo: number) => {
        await high.press('End');
        await low.press('Home');
        for (let i = 0; i < lo; i++) await low.press('ArrowRight');
        await high.press('Home'); // the stop next to the low handle
        expect(await at()).toEqual([lo, lo + 1]);
      };
      for (const lo of [0, 6, 12]) {
        await put(lo);
        const strip = (await root.locator('.strip').boundingBox())!;
        const a = (await root.locator('.hit--low').boundingBox())!;
        const b = (await root.locator('.hit--high').boundingBox())!;
        for (const box of [a, b]) {
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.x).toBeGreaterThanOrEqual(strip.x - 0.5);
          expect(box.x + box.width).toBeLessThanOrEqual(strip.x + strip.width + 0.5);
        }
        expect(a.x + a.width).toBeLessThanOrEqual(b.x + 0.5);
        const step = (strip.width - 70) / 13;
        if (lo > 0) {
          const [x, y] = center(a);
          await touchDrag(page, [x, y], [x - 2 * step, y]);
          await expect.poll(at).toEqual([lo - 2, lo + 1]);
          await put(lo);
        }
        if (lo + 1 < 13) {
          const [x, y] = center(b);
          await touchDrag(page, [x, y], [x + 2 * step, y]);
          await expect.poll(at).toEqual([lo, lo + 3]);
        }
      }
    });
  }

  for (const phone of [false, true]) {
    test(`COLL-142 (f) (${phone ? 390 : 1440}): keys pressed faster than a slow device draws are all kept`, async ({ page, context }) => {
      await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 });
      await start(page, context);
      await page.goto('/collection');
      await ready(page);
      const root = await openPriceFilter(page, phone);
      const low = root.getByRole('slider', { name: 'Lowest price' });
      const high = root.getByRole('slider', { name: 'Highest price' });
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
      await low.focus();
      for (let i = 0; i < 8; i++) await page.keyboard.down('ArrowRight'); // held: the key repeats
      await page.keyboard.up('ArrowRight');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Home');
      expect([await low.inputValue(), await high.inputValue()]).toEqual(['8', '9']);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await expect(root.locator('.text')).toHaveText('$20.00 to $50.00');
      expect([await low.inputValue(), await high.inputValue()]).toEqual(['8', '9']);
      if (!phone) await expect(page).toHaveURL(/\?priceMin=20&priceMax=50$/);
    });
  }

  test('§6.3 (phone, tall): dragging a handle down with the sheet at its top neither moves nor closes it', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 1800 }); // tall enough to show the Price section without scrolling
    await start(page, context);
    await page.goto('/collection');
    await ready(page);
    const root = await openPriceFilter(page, true);
    const sheet = page.locator('app-card-filters-sheet');
    expect(await sheet.locator('.sheet-body').evaluate((e) => e.scrollTop)).toBe(0);
    const before = (await sheet.boundingBox())!;
    const hit = (await root.locator('.hit--low').boundingBox())!;
    const [x, y] = [hit.x + 22, hit.y + 22];
    await touchDrag(page, [x, y], [x, y + 300], async () => {
      expect((await sheet.boundingBox())!.y).toBe(before.y);
    });
    await page.waitForTimeout(400);
    await expect(sheet).toHaveCount(1);
    expect((await sheet.boundingBox())!.y).toBe(before.y);
    // The same drag from the section's heading does close the sheet, so the check above can fail.
    const head = (await root.locator('h3').boundingBox())!;
    await touchDrag(page, [head.x + 10, head.y + 8], [head.x + 10, head.y + 308]);
    await expect(sheet).toHaveCount(0);
  });

  for (const [width, height, scheme] of [
    [1440, 900, 'light'],
    [1440, 900, 'dark'],
    [390, 844, 'light'],
    [390, 844, 'dark'],
    [320, 844, 'light'],
  ] as const) {
    test(`§6.5, §6.6 (${width} ${scheme}): "$1,234.50" and "No Price Info" fit, and the slider is visible, forced colors included`, async ({ page, context }) => {
      const phone = width < 600;
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await start(page, context, priceCache(true, 1234.5));
      await page.goto('/collection?sort=price-asc');
      await ready(page);
      await expect(chip(page, T_ALT)).toContainText('$1,234.50');
      await expect(chip(page, T_TOKEN)).toContainText('No Price Info');
      await chipsFit(page);
      await page.screenshot({ path: test.info().outputPath('tiles.png') });

      const root = await openPriceFilter(page, phone);
      const low = root.getByRole('slider', { name: 'Lowest price' });
      for (let i = 0; i < 4; i++) await low.press('ArrowRight'); // by keyboard, so the focus ring shows
      for (const forced of [false, true]) {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce', forcedColors: forced ? 'active' : 'none' });
        // A change of `forcedColors` is drawn with the site's 0.01 ms transition: wait for its end, then measure.
        await expect(root.locator('.track')).toHaveCSS('border-top-width', forced ? '1px' : '0px');
        await page.waitForTimeout(100);
        const drawn = await root.evaluate((e) => {
          const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
          const rgba = (color: string) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return [...ctx.getImageData(0, 0, 1, 1).data];
          };
          let back: Element | null = e;
          while (back && rgba(getComputedStyle(back).backgroundColor)[3] === 0) back = back.parentElement;
          const surface = rgba(getComputedStyle(back ?? document.body).backgroundColor);
          const luminance = (c: number[]) => {
            const [r, g, b] = c.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const contrast = (color: string) => {
            const [a, b] = [luminance(rgba(color)), luminance(surface)];
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          };
          const style = (s: string) => getComputedStyle(e.querySelector(s)!);
          return {
            range: contrast(style('.range').backgroundColor),
            handle: contrast(style('.dot--low').backgroundColor),
            track: contrast(style('.track').backgroundColor),
            trackBorder: style('.track').borderTopWidth,
            focus: contrast(style('.dot--low').outlineColor),
            focusStyle: style('.dot--low').outlineStyle,
            motion: style('.dot--low').transitionDuration,
          };
        });
        const where = `${forced ? 'forced colors' : 'normal'}: ${JSON.stringify(drawn)}`;
        test.info().annotations.push({ type: 'contrast', description: where });
        expect(drawn.range, where).toBeGreaterThanOrEqual(3);
        expect(drawn.handle, where).toBeGreaterThanOrEqual(3);
        expect(drawn.focus, where).toBeGreaterThanOrEqual(3);
        expect(drawn.focusStyle, where).toBe('solid');
        expect(parseFloat(drawn.motion), where).toBeLessThan(0.001); // styles.scss: 0.01 ms, not 0
        if (forced) expect(drawn.trackBorder, where).toBe('1px');
        else expect(drawn.track, where).toBeGreaterThanOrEqual(3);
        await page.screenshot({ path: test.info().outputPath(`filter${forced ? '-forced' : ''}.png`) });
      }
    });
  }

  // A touch screen has no hover, and `hasTouch` above makes the page one.
  test.describe('with a mouse', () => {
    test.use({ hasTouch: false });
    test('§6.8 (1440): moving the pointer from a tile to its chip neither moves the tile nor drops its raise', async ({ page, context }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await start(page, context);
      await page.goto('/collection?sort=price-asc');
      await ready(page);
      await page.mouse.move(700, 5);
      const rest = (await tile(page, T_FOIL).boundingBox())!;
      const box = (await chip(page, T_FOIL).boundingBox())!;
      const boxes = async () => [await tile(page, T_FOIL).boundingBox(), await chip(page, T_FOIL).boundingBox()] as [Box, Box];
      const from = [rest.x + rest.width / 2, rest.y + rest.height / 3];
      const to = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(from[0], from[1]);
      await page.waitForTimeout(500); // the hover's own motion
      const raised = await boxes();
      expect(raised[0].y).not.toBe(rest.y); // the tile does react to the pointer
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / 12, from[1] + ((to[1] - from[1]) * i) / 12);
        const now = await boxes();
        for (const n of [0, 1]) {
          expect(Math.abs(now[n].x - raised[n].x), `step ${i}`).toBeLessThan(0.5);
          expect(Math.abs(now[n].y - raised[n].y), `step ${i}`).toBeLessThan(0.5);
        }
      }
      await page.waitForTimeout(300);
      expect(Math.abs((await boxes())[0].y - raised[0].y)).toBeLessThan(0.5);
    });
  });
});
