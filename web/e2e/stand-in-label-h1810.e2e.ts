/**
 * H-1810 (SPEC-001 CARD-086, AC 37; SPEC-007 COLL-145, ACs 110, 111; SPEC-014 SEARCH-073, AC 27; SPEC-016 WISH-086, AC 35):
 * the stand-in picture label in a real browser on the real card snapshot, at 1440 and 390, dark and light: where the
 * "Stand-in" chip sits, that it meets nothing else on the tile, that a press on it is a press on the tile, the sentence in
 * the details and the line in the add results. The stand-in list and the price document are INVENTED (product ids 900xxx,
 * made-up prices), held as this browser's cached reads. Firebase is blocked and the card pictures are drawn here, so nothing
 * leaves the machine; set E2E_REAL_ART=1 for Riot's real pictures (for looking at the screenshots only).
 * Owned: Fury Rune SFD-R01 ×2 (stand-in), OGN-007b/298 ×2 (promo stand-in), OGN-007/298 ×2, 1 with no printing, hidden from
 * friends; a deck with 3 Fury Rune. Wanted: SFD-R01 ×2, OGN-007b/298 ×1, any Fury Rune ×1.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { sampleDeckId } from '../src/app/shared/collection/sample-data';
import type { UserDeck } from '../src/app/shared/storage/records';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, blockFirebase, dismissNotice, seedStorage, type Seed } from './fixtures';
import { ART, SCHEMES, SENTENCE, SIZES, chipFits, chipIn, closeDialog, contrast, dialog, noSideScroll, sentenceUnder } from './stand-in-label';

const T = '2026-12-14T12:00:00.000Z';
const FURY = 'fury rune';
const [R01, PROMO, RUNE] = ['SFD-R01', 'OGN-007b/298', 'OGN-007/298'];
const DECK = sampleDeckId(1);

const LIST = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  buildAt: '2026-12-24T20:06:31.000Z',
  syncedAt: '2026-12-24T21:00:00.000Z',
  s: {
    [R01]: { set: 'SFD', number: 'R01', name: 'product 900033', cardKey: FURY, id: 900033, n: 1234.5, f: 1234.5 },
    [PROMO]: { set: 'OGN', number: '007b/298', name: 'product 900035', cardKey: FURY, id: 900035, n: 12.34, f: 12.34 },
  },
  was: {},
  promo: [],
};
const PRICES = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31+0000',
  syncedAt: '2026-12-14T21:00:00.000Z',
  p: { [RUNE]: { id: 900007, n: 0.3 } },
  stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};

let seed: Seed;
let seedOff: Seed;
test.beforeAll(async () => {
  const { catalogVersion } = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { catalogVersion: string };
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = {
    schemaVersion: 1 as const,
    updatedAt: T,
    catalogVersion,
    cards: { [FURY]: { quantity: 7, byPrinting: { [R01]: 2, [PROMO]: 2, [RUNE]: 2 } } },
  };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: T, folders: [], placements: {}, copiesMigratedAt: T });
  await stores.raw.sharing.save({ schemaVersion: 1, updatedAt: T, hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [FURY]: { h: true, t: 1 } } });
  const deck: UserDeck = {
    schemaVersion: 1, id: DECK, name: 'Rune deck', format: 'standard', source: { kind: 'user', text: null, url: null }, sourceFormat: 'manual', notes: '',
    createdAt: T, updatedAt: T, catalogVersion, legend: null, champion: null, main: [], sideboard: [], battlefields: [],
    runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 3 }],
  };
  await stores.raw.decks.put(deck);
  const want = (i: number, printingId: string, n: number, anyPrinting = false) => {
    const at = new Date(now - i * 60_000).toISOString(); // newest first on the page, so this order
    return { id: `w_e2e00${i}`, cardKey: FURY, printingId, anyPrinting, want: n, fromDecks: {}, createdAt: at, updatedAt: at };
  };
  await stores.raw.wishlist.save({ schemaVersion: 1, updatedAt: T, entries: [want(0, R01, 2), want(1, PROMO, 1), want(2, RUNE, 1, true)] });
  const withList = (doc: unknown): Seed => ({
    entries: {
      ...Object.fromEntries(backend.data),
      'riftPrices.standins': JSON.stringify({ readAt: now, doc }),
      'riftPrices.tcgplayer': JSON.stringify({ readAt: now, doc: PRICES }),
    },
    collection,
    decks: [deck],
  });
  seed = withList(LIST);
  seedOff = withList({ ...LIST, enabled: false });
});

async function start(page: Page, context: BrowserContext, path: string, opts: { size?: { width: number; height: number }; colorScheme?: 'dark' | 'light'; motion?: boolean; seed?: Seed; brokenArt?: boolean } = {}) {
  test.setTimeout(120_000);
  await blockFirebase(context);
  await context.route(/tcgplayer\.com/, (r) => r.abort());
  if (opts.brokenArt) await context.route(/rgpub\.io/, (r) => r.abort());
  else if (!process.env['E2E_REAL_ART']) await context.route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: ART }));
  await page.setViewportSize(opts.size ?? SIZES[0][1]);
  await page.emulateMedia({ colorScheme: opts.colorScheme ?? 'dark', reducedMotion: opts.motion ? 'no-preference' : 'reduce' });
  await seedStorage(page, opts.seed ?? seed);
  await page.goto(path);
}

/** Blocked Firebase raises "Couldn't sync." a moment after each load: wait for it, then close it, so it covers nothing later. */
async function clearNotice(page: Page) {
  await expect(page.locator('mat-snack-bar-container').first()).toBeVisible({ timeout: 20_000 });
  await dismissNotice(page);
}

const tile = (page: Page, id: string) => page.locator('app-collection-tile', { has: page.locator(`button.tile[data-entry="p:${id}"]`) });
const button = (page: Page, id: string) => tile(page, id).locator('button.tile');
const wish = (page: Page, i: number) => page.locator('app-wishlist-tile').nth(i);

/** A press at the middle of the chip, wherever the browser sends it. */
async function pressChip(page: Page, host: Locator) {
  await host.scrollIntoViewIfNeeded();
  const b = (await chipIn(host).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

for (const [label, size] of SIZES)
  for (const colorScheme of SCHEMES) {
    test(`SPEC-007 COLL-145, ACs 110, 111 (${label}, ${colorScheme}): the chip beside ribbon, price, count, hidden mark and Select check; names; a press on it; the sentence; forced colours`, async ({ page, context }) => {
      await start(page, context, '/collection?sort=price-desc', { size, colorScheme });
      await expect(button(page, PROMO)).toBeVisible({ timeout: 20_000 });
      await expect(tile(page, PROMO).locator('app-price-chip')).toContainText('$12.34');
      await clearNotice(page);

      await expect(button(page, R01)).toHaveAccessibleName(/^Fury Rune, SFD-R01, stand-in picture, 2 copies/);
      await expect(button(page, PROMO)).toHaveAccessibleName(/^Fury Rune, OGN-007b\/298 Promo, stand-in picture, 2 copies, hidden from friends/);
      await expect(button(page, RUNE)).toHaveAccessibleName(/^Fury Rune, OGN-007\/298, 2 copies/);
      await expect(chipIn(tile(page, RUNE))).toHaveCount(0);
      await expect(page.locator('button.tile--stand-in')).toHaveCount(1); // the copy with no printing: the dashed frame, no chip
      await expect(page.locator('button.tile--stand-in app-stand-in-chip')).toHaveCount(0);
      await expect(page.locator('app-stand-in-chip')).toHaveCount(2);

      const marks = ['.ribbon', 'app-count-badge .badge', '.hidden-dot', 'app-price-chip .chip'];
      await chipFits(tile(page, PROMO), marks, 'promo');
      await chipFits(tile(page, R01), marks.slice(1), 'SFD-R01');
      // It takes no room: the tile is as tall as one with no chip.
      const heights = await Promise.all([PROMO, RUNE].map(async (id) => (await tile(page, id).boundingBox())!.height));
      expect(heights[0]).toBeCloseTo(heights[1], 1);
      await noSideScroll(page);
      await page.mouse.move(0, 0);
      await page.screenshot({ path: test.info().outputPath(`collection-${label}-${colorScheme}.png`) });
      await tile(page, PROMO).screenshot({ path: test.info().outputPath(`tile-promo-${label}-${colorScheme}.png`) });

      await pressChip(page, tile(page, R01));
      await expect(dialog(page)).toContainText('SFD-R01');
      await sentenceUnder(dialog(page), '.art-frame');
      await page.screenshot({ path: test.info().outputPath(`details-${label}-${colorScheme}.png`) });
      await closeDialog(page);
      await button(page, RUNE).click({ position: { x: 20, y: 60 } });
      await expect(dialog(page)).toContainText(RUNE);
      await expect(dialog(page).locator('.stand-in-note')).toHaveCount(0);
      await closeDialog(page);

      await page.locator('.select-button').first().click();
      const inSelect = ['.ribbon', 'app-count-badge .badge', '.check', 'app-price-chip .chip'];
      await expect(button(page, PROMO)).toHaveAccessibleName(/^Select Fury Rune, OGN-007b\/298 Promo, stand-in picture/);
      await chipFits(tile(page, PROMO), inSelect, 'promo, Select');
      await pressChip(page, tile(page, PROMO));
      await expect(button(page, PROMO)).toHaveAttribute('aria-checked', 'true');
      await chipFits(tile(page, PROMO), inSelect, 'promo, ticked');
      await page.mouse.move(0, 0);
      await tile(page, PROMO).screenshot({ path: test.info().outputPath(`tile-select-${label}-${colorScheme}.png`) });

      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce', forcedColors: 'active' });
      await page.waitForTimeout(100); // the site's 0.01 ms transition
      await chipFits(tile(page, PROMO), inSelect, 'promo, forced colours');
      await tile(page, PROMO).screenshot({ path: test.info().outputPath(`tile-forced-${label}-${colorScheme}.png`) });
    });

    test(`SPEC-016 WISH-086, AC 35 (${label}, ${colorScheme}): the chip on the Wishlist tiles, names, the sentence in the details; both follow the Printing select`, async ({ page, context }) => {
      await start(page, context, '/wishlist', { size, colorScheme });
      await expect(page.locator('app-wishlist-tile')).toHaveCount(3, { timeout: 20_000 });
      await clearNotice(page);
      // WISH-005, WISH-060: the deck has none of its 3 runes placed, so every Fury Rune entry is needed for it.
      for (const [i, name] of ['Fury Rune, SFD-R01, stand-in picture, want 2, needed for Rune deck', 'Fury Rune, OGN-007b/298 Promo, stand-in picture, want 1, needed for Rune deck', 'Fury Rune, any printing, want 1, needed for Rune deck'].entries())
        await expect(wish(page, i).getByRole('button')).toHaveAccessibleName(name);
      await chipFits(wish(page, 0), ['app-count-badge .badge'], 'wish SFD-R01');
      await chipFits(wish(page, 1), ['.ribbon'], 'wish promo');
      await expect(chipIn(wish(page, 2))).toHaveCount(0);
      await noSideScroll(page);
      await page.mouse.move(0, 0);
      await page.screenshot({ path: test.info().outputPath(`wishlist-${label}-${colorScheme}.png`) });
      await wish(page, 1).screenshot({ path: test.info().outputPath(`wish-tile-promo-${label}-${colorScheme}.png`) });

      // The sidebar at 1440, the sheet at 390.
      const details = page.locator('app-wishlist-details');
      await pressChip(page, wish(page, 0));
      await sentenceUnder(details, '.art');
      const printing = details.getByRole('combobox', { name: 'Printing' });
      await expect(printing).toHaveValue(R01);
      await page.screenshot({ path: test.info().outputPath(`wish-details-${label}-${colorScheme}.png`) });
      await printing.selectOption(RUNE);
      await expect(details.locator('.stand-in-note')).toHaveCount(0);
      await expect(chipIn(wish(page, 0))).toHaveCount(0);
      await printing.selectOption(R01);
      await expect(details.locator('.stand-in-note')).toHaveText(SENTENCE);
      await expect(chipIn(wish(page, 0))).toHaveCount(1);
      if (label === '390') await closeDialog(page);
      await wish(page, 2).getByRole('button').click();
      await expect(printing).toHaveValue('any');
      await expect(details.locator('.stand-in-note')).toHaveCount(0);
    });
  }

test('SPEC-007 COLL-145, AC 111 (360 and 320): three tiles across, the chip still clears the Select check', async ({ page, context }) => {
  await start(page, context, '/collection?sort=price-desc', { size: { width: 360, height: 780 } });
  await expect(button(page, PROMO)).toBeVisible({ timeout: 20_000 });
  await clearNotice(page);
  await page.locator('.select-button').first().click();
  await expect(button(page, PROMO)).toHaveAttribute('role', 'checkbox');
  for (const width of [360, 320]) {
    // MEASURE only: the chip and the check at each step of the resize, read inside the page.
    await tile(page, PROMO).evaluate((host) => {
      const log: string[] = ((window as unknown as { steps: string[] }).steps = []);
      const read = (when: string) => {
        const [chip, check] = [host.querySelector('app-stand-in-chip')!, host.querySelector('.check')!];
        const [c, k, style] = [chip.getBoundingClientRect(), check.getBoundingClientRect(), getComputedStyle(chip)];
        log.push(`${when}: window ${innerWidth}, tile ${host.getBoundingClientRect().width.toFixed(1)}, chip ${style.fontSize} pad ${style.paddingLeft} wide ${c.width.toFixed(1)}, gap to the check ${(c.left - k.right).toFixed(1)}`);
      };
      read('before');
      let frame = 0;
      const next = () => {
        read(`frame ${++frame}`);
        if (frame < 6) requestAnimationFrame(next);
      };
      window.addEventListener('resize', () => {
        read('resize');
        requestAnimationFrame(next);
      }, { once: true });
      new ResizeObserver(() => read('tile resized')).observe(host);
    });
    await page.setViewportSize({ width, height: 780 });
    await expect.poll(async () => (await tile(page, PROMO).boundingBox())!.width).toBeLessThan(width / 3);
    await page.waitForTimeout(300);
    for (const line of await page.evaluate(() => (window as unknown as { steps: string[] }).steps)) console.log(`MEASURE ${width}: ${line}`);
    await chipFits(tile(page, PROMO), ['.ribbon', 'app-count-badge .badge', '.check', 'app-price-chip .chip'], `${width}`);
    await tile(page, PROMO).screenshot({ path: test.info().outputPath(`tile-select-${width}.png`) });
  }
});

test('SPEC-001 CARD-086 (c) (1440): the chip moves with the art when the pointer is on the tile, on Collection and Wishlist', async ({ page, context }) => {
  await start(page, context, '/collection', { motion: true });
  const moves = async (host: Locator) => {
    const at = async () => ({ art: (await host.locator('app-card-art').boundingBox())!, chip: (await chipIn(host).boundingBox())! });
    await page.mouse.move(700, 5);
    await page.waitForTimeout(500);
    const rest = await at();
    await page.mouse.move(rest.art.x + rest.art.width / 2, rest.art.y + rest.art.height / 2);
    await page.waitForTimeout(500); // the hover's own motion
    const raised = await at();
    expect(raised.art.y).toBeLessThan(rest.art.y - 1);
    expect(raised.chip.y - raised.art.y).toBeCloseTo(rest.chip.y - rest.art.y, 1);
  };
  await expect(button(page, R01)).toBeVisible({ timeout: 20_000 });
  await clearNotice(page);
  await moves(tile(page, R01));
  await page.goto('/wishlist');
  await expect(chipIn(wish(page, 0))).toBeVisible({ timeout: 20_000 });
  await clearNotice(page);
  await moves(wish(page, 0));
});

for (const [label, size, colorScheme] of SIZES.flatMap(([l, z]) => SCHEMES.map((c) => [l, z, c] as const)))
  test(`SPEC-014 SEARCH-073, AC 27 (${label}, ${colorScheme}): Search for a card: "Stand-in picture" directly under the printing label, nothing on the pictures`, async ({ page, context }) => {
    await start(page, context, '/collection', { size, colorScheme });
    await expect(button(page, R01)).toBeVisible({ timeout: 20_000 });
    await clearNotice(page);
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem', { name: 'Search for a card' }).click();
    const add = page.locator('app-collection-add-dialog');
    await add.getByRole('searchbox', { name: 'Search' }).fill('fury rune');
    const lines = (id: string) => add.locator(`li.result[data-printing="${id}"] .line`);
    await expect(lines(R01)).toHaveText(['SFD-R01', 'Stand-in picture', 'You own 2']);
    await expect(lines(PROMO)).toHaveText(['OGN-007b/298 Promo', 'Stand-in picture', 'You own 2']);
    await expect(lines(RUNE)).toHaveText([RUNE, 'You own 2']);
    await expect(add.locator('app-stand-in-chip')).toHaveCount(0);
    await expect(add.locator('.face', { hasText: 'Stand-in' })).toHaveCount(0);
    await lines(R01).first().scrollIntoViewIfNeeded();
    await expect(lines(R01).nth(1)).toBeVisible();
    expect(await contrast(lines(R01).nth(1))).toBeGreaterThanOrEqual(4.5);
    await page.screenshot({ path: test.info().outputPath(`add-results-${label}-${colorScheme}.png`) });
  });

test('SPEC-001 AC 37, SPEC-016 AC 35 (1440): no label on Deck detail, in the deck editor or on the Wishlist’s Add cards', async ({ page, context }) => {
  await start(page, context, `/decks/${DECK}`);
  const none = async (root: Locator) => {
    await expect(root.locator('app-stand-in-chip, .stand-in-note')).toHaveCount(0);
    await expect(root.getByText('Stand-in', { exact: false })).toHaveCount(0);
  };
  await expect(page.locator('main app-card-art').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('main')).toContainText('Fury Rune');
  await none(page.locator('main'));
  await page.goto(`/decks/${DECK}/edit`);
  await expect(page.locator('app-editor-result').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.deck-panel')).toContainText('Fury Rune');
  await none(page.locator('main'));
  await page.goto('/wishlist');
  await page.getByRole('button', { name: 'Add cards' }).click({ timeout: 20_000 });
  const add = page.getByRole('dialog', { name: 'Add cards' });
  await add.getByRole('searchbox').fill('fury rune');
  await expect(add.locator(`li.result[data-card="${FURY}"]`)).toBeVisible();
  await none(add);
});

test('SPEC-001 CARD-091, AC 37 (390): the list off: no chip, sentence or name on Collection and Wishlist', async ({ page, context }) => {
  await start(page, context, '/collection', { size: SIZES[1][1], seed: seedOff });
  await expect(button(page, R01)).toBeVisible({ timeout: 20_000 });
  await expect(button(page, R01)).toHaveAccessibleName(/^Fury Rune, OGN-007\/298, 2 copies/);
  await expect(page.locator('app-stand-in-chip')).toHaveCount(0);
  await clearNotice(page);
  await button(page, R01).click();
  await expect(dialog(page)).toContainText(RUNE);
  await expect(dialog(page).locator('.stand-in-note')).toHaveCount(0);
  await closeDialog(page);
  await page.goto('/wishlist');
  await expect(page.locator('app-wishlist-tile')).toHaveCount(3, { timeout: 20_000 });
  await expect(page.locator('app-stand-in-chip')).toHaveCount(0);
  await expect(page.locator('app-wishlist-tile button[aria-label*="stand-in"]')).toHaveCount(0);
});

test('SPEC-001 CARD-086 (a), AC 37 (390): the picture fails to load: the chip stays on the placeholder', async ({ page, context }) => {
  await start(page, context, '/collection', { size: SIZES[1][1], brokenArt: true });
  await expect(tile(page, R01).locator('.placeholder').first()).toBeVisible({ timeout: 20_000 });
  await chipFits(tile(page, R01), ['app-count-badge .badge', '.hidden-dot'], 'placeholder');
  await tile(page, R01).screenshot({ path: test.info().outputPath('tile-placeholder.png') });
});
