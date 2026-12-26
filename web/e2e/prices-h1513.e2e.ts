/**
 * H-1513 (SPEC-021 TCGplayer Prices; COLL-138 (b), OWN-172, WISH-033 (i), HOME-005): the price chips in a real browser
 * on the real card snapshot, at 1440 and 390, both themes. The price document is INVENTED test data (made-up prices
 * and product ids 9000xx; the repo is public) injected as this browser's cached read, so no Firestore read happens
 * (PRICE-112: read 1 h ago). Firebase blocked. Data: Fury Rune OGN-007/298 ×3, 1 foil-marked; own deck "Price Deck"
 * needs 4 Fury Rune and holds 2 unmarked; Wishlist Fury Rune OGN-007/298 want 2.
 * Prices: OGN-007/298 n 0.40, f 1.10. Expected: Master $1.90, Card Inbox $1.10 (the foil), In decks $0.80; deck chip
 * Deck total $1.60, Collected $0.80, Missing $0.80; Wishlist total $0.80.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { buildRealSeed } from './real-cards';
import { holdExtraCopy, installFakeCamera, showCard } from './fake-camera';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import type { UserDeck } from '../src/app/shared/storage/records';
import { standInPictures } from './card-pictures';
import { SEEN_RELEASE, blockFirebase, seedStorage, type Seed } from './fixtures';

const FURY = 'fury rune';
const P = 'OGN-007/298';
const DECK = '00000000-0000-4000-8000-0000000015a3';
const T = '2026-12-14T12:00:00.000Z';
const PRICE_KEY = 'riftPrices.tcgplayer';
const SCANNED = 'OGN-247/298';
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
      p: { [P]: { id: 900007, n: 0.4, f: 1.1 }, [SCANNED]: { id: 900247, n: 5.57 } },
      stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
    },
  });

async function priceSeed(): Promise<Seed> {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { catalogVersion: string };
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = {
    schemaVersion: 1 as const,
    updatedAt: T,
    catalogVersion: snap.catalogVersion,
    cards: { [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } } },
  };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: T, folders: [{ id: 'f_main01', name: 'Main binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T }], placements: {}, copiesMigratedAt: T });
  const deck: UserDeck = {
    schemaVersion: 1,
    id: DECK,
    name: 'Price Deck',
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt: T,
    updatedAt: T,
    catalogVersion: snap.catalogVersion,
    legend: null,
    champion: null,
    main: [],
    sideboard: [],
    runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 4 }],
    battlefields: [],
    copies: { [FURY]: { [P]: 2 } },
  };
  await stores.raw.decks.put(deck);
  await stores.raw.wishlist.save({
    schemaVersion: 1,
    updatedAt: T,
    entries: [{ id: 'w_price1', cardKey: FURY, printingId: P, anyPrinting: false, want: 2, fromDecks: {}, createdAt: T, updatedAt: T }],
  });
  return { entries: Object.fromEntries(backend.data), collection, decks: [deck] };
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

async function open(page: Page, cache: string | null): Promise<void> {
  await seedStorage(page, seed);
  if (cache) await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PRICE_KEY, cache] as const);
}

const ATTRIBUTION = 'Prices from TCGplayer, updated Dec 14, 2026';
const NOTICE = 'This product uses TCGplayer data but is not endorsed or certified by TCGplayer.';

// A phone has a coarse pointer (the 44 px hit area, PRICE-055).
test.use({ hasTouch: true });

for (const [label, size, scheme] of [
  ['1440 dark', { width: 1440, height: 900 }, 'dark'],
  ['390 light', { width: 390, height: 844 }, 'light'],
] as const) {
  test(`COLL-138 and SPEC-021 PRICE-060, PRICE-062, PRICE-064, PRICE-066, PRICE-090 (${label}): chips on Collection, Deck detail and Wishlist`, async ({ page, context }) => {
    await blockFirebase(context);
    await standInPictures(context);
    const errors = watchErrors(page);
    const firestore: string[] = [];
    page.on('request', (r) => /firestore\.googleapis\.com|:8080\//.test(r.url()) && firestore.push(r.url()));
    await page.setViewportSize(size);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page, priceCache());
    const phone = size.width < 640;

    // ---- Collection: COLL-138 (b) / PRICE-064 (a) rail totals at 1440; (b) "Total: $1.90" below 64rem.
    await page.goto('/collection');
    const foil = page.locator(`button.tile[data-entry="p:${P}~f"]`);
    await expect(foil).toBeVisible({ timeout: 20_000 });
    if (!phone) {
      const rail = page.locator('app-place-rail');
      await expect(rail.locator('.row-total').first()).toHaveText('$1.90'); // Master: 2 × 0.40 + 1.10
      await expect(rail.getByRole('link', { name: /^Card Inbox, 1 copy, total \$1\.10/ })).toBeVisible();
      await expect(rail.getByRole('link', { name: /^In decks, 2 copies, total \$0\.80/ })).toBeVisible();
      await page.screenshot({ path: test.info().outputPath('rail-1440.png') });
      // Brief H-1511 §3.2: the chip takes nothing from the name.
      expect(await rail.locator('.row-name').first().evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
      // PRICE-054: the place total is plain (no link, no button, not in the Tab order).
      await expect(rail.locator('.row-total a, .row-total button')).toHaveCount(0);
    } else {
      await expect(page.locator('#count-line app-price-chip')).toHaveText('Total: $1.90');
    }
    // PRICE-090: the attribution at the foot of the page's content.
    await expect(page.locator('app-price-attribution')).toContainText(ATTRIBUTION);
    await expect(page.locator('app-price-attribution')).toContainText(NOTICE);
    // PRICE-031 / PRICE-060 / AC 10: the FOIL tile's dialog reads the Foil price, as a link to the product page.
    await foil.click();
    const link = page.locator('app-card-price a');
    await expect(link).toHaveText(/\$1\.10/);
    await expect(link).toHaveAttribute('href', 'https://www.tcgplayer.com/product/900007');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('aria-label', /^Fury Rune, OGN-007.*: \$1\.10 on TCGplayer, opens in a new tab$/);
    const box = await link.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(24);
    if (phone) {
      // PRICE-055: 44 px high to touch (the hit area reaches past the drawn chip); 40 px checked, inside its edges.
      const hit = (dy: number) => page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('app-card-price a'), [box!.x + box!.width / 2, box!.y + box!.height / 2 + dy] as const);
      expect([await hit(-20), await hit(20)]).toEqual([true, true]);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('mat-dialog-container')).toHaveCount(0);
    await page.waitForTimeout(300);
    // PRICE-067: no price on tiles.
    await expect(page.locator('button.tile').filter({ hasText: '$' })).toHaveCount(0);

    // ---- Deck detail: PRICE-062 / OWN-172 (b) the cycling deck chip.
    await page.goto(`/decks/${DECK}`);
    const chip = page.locator('app-price-chip.deck-chip button');
    // The visible text (the other two are reserved, hidden, for the width; Brief H-1511 §3.1).
    const shown = chip.locator('.swap > span:not(.reserve)');
    await expect(shown).toHaveText(/Deck total: \$1\.60/, { timeout: 20_000 });
    await expect(chip).toHaveAttribute('aria-label', 'Deck total: $1.60. Show collected total');
    await chip.click();
    await expect(shown).toHaveText(/Collected total: \$0\.80/);
    await expect(chip).toBeFocused();
    await chip.press('Enter');
    await expect(shown).toHaveText(/Missing total: \$0\.80/);
    await chip.press('Enter');
    await expect(shown).toHaveText(/Deck total: \$1\.60/);
    await chip.click();
    // PRICE-062 (c): not saved; a reload starts on Deck total.
    await page.reload();
    await expect(shown).toHaveText(/Deck total: \$1\.60/, { timeout: 20_000 });
    const width = (await chip.boundingBox())!.width;
    await chip.click();
    expect((await chip.boundingBox())!.width).toBe(width); // Brief H-1511 §3.1: no shift on a press
    await expect(page.locator('app-price-attribution')).toContainText(ATTRIBUTION);

    // ---- Wishlist: PRICE-066 the grand total; WISH-033 (i) the card details' link chip.
    await page.goto('/wishlist');
    await expect(page.locator('.wish-total app-price-chip')).toHaveText('Wishlist total: $0.80', { timeout: 20_000 });
    await expect(page.locator('.wish-total a, .wish-total button')).toHaveCount(0);
    await page.locator('app-wishlist-tile button.tile').first().click();
    await expect(page.locator('app-wishlist-details app-card-price a').first()).toHaveText(/\$0\.40/);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    // ---- PRICE-112: everything came from the cache; no Firestore request.
    expect(firestore).toEqual([]);
    expect(errors.filter((e) => !/ERR_FAILED|net::|blocked|Failed to load resource/i.test(e))).toEqual([]);
  });
}

test('SPEC-021 PRICE-100 / AC 22 and HOME-005 (1440): enabled false hides every price and Home\'s notice; a fresh browser shows the notice', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, priceCache(false));
  await page.goto('/collection');
  await expect(page.locator(`button.tile[data-entry="p:${P}~f"]`)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('app-price-chip')).toHaveCount(0);
  await expect(page.locator('app-price-attribution p')).toHaveCount(0);
  await page.goto('/');
  await expect(page.locator('.site-footer')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.site-footer')).not.toContainText(NOTICE);

  // HOME-005 / AC 21: a browser that never read the document shows the notice under Riot's paragraphs.
  await open(page, null);
  await page.goto('/');
  await expect(page.locator('.site-footer .legal-block')).toContainText(NOTICE, { timeout: 20_000 });
  // PRICE-090: no other page's footer carries it.
  await page.goto('/decks');
  await expect(page.locator('.site-footer')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.site-footer')).not.toContainText(NOTICE);
});

for (const [label, size] of [
  ['1440', { width: 1440, height: 900 }],
  ['390', { width: 390, height: 844 }],
] as const) {
  test(`SPEC-021 PRICE-061 / AC 18 and SPEC-020 AC 140 / SCAN-108 (${label}): the scanned card's view and its list row show the link chip "$5.57"; the attribution is at the foot of the list`, async ({ page, context }) => {
    test.setTimeout(120_000);
    await blockFirebase(context);
    await standInPictures(context);
    await installFakeCamera(page, {});
    await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
    await page.setViewportSize(size);
    await page.emulateMedia({ colorScheme: label === '390' ? 'light' : 'dark', reducedMotion: 'reduce' });
    await seedStorage(page, await buildRealSeed());
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PRICE_KEY, priceCache()] as const);
    await page.goto('/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
    const screen = page.locator('app-scan-screen');
    await expect(screen.locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
    await showCard(page, { code: 'OGN • 247/298', name: ['Daughter of the Void'] });
    const strip = screen.locator('.strip');
    await expect(strip.locator('app-card-price a')).toHaveText(/\$5\.57/, { timeout: 30_000 });
    await expect(strip.locator('app-card-price a')).toHaveAttribute('href', 'https://www.tcgplayer.com/product/900247');
    // SCAN-108 (f): the chip stays inside the card view and leaves the name readable.
    const [s, c, n] = [(await strip.boundingBox())!, (await strip.locator('app-card-price a').boundingBox())!, (await strip.locator('.strip-name').boundingBox())!];
    expect(c.x + c.width).toBeLessThanOrEqual(s.x + s.width);
    expect(n.width).toBeGreaterThan(150);
    expect(c.y).toBeGreaterThan(n.y + n.height - 1);
    expect(c.y + c.height).toBeLessThanOrEqual(s.y + s.height);
    await page.screenshot({ path: test.info().outputPath(`scan-${label}.png`) });
    const toggle = screen.locator('.toggle');
    if (await toggle.count()) await toggle.click();
    const row = screen.locator('.row').first();
    await expect(row.locator('app-card-price a')).toHaveText(/\$5\.57/);
    const [r, name, del] = [(await row.boundingBox())!, (await row.locator('.row-name').boundingBox())!, (await row.locator('.remove').boundingBox())!];
    expect(del.x + del.width).toBeLessThanOrEqual(Math.min(size.width, r.x + r.width + 1));
    expect(name.width).toBeGreaterThan(100); // the chip sits under the text, so the name keeps its room
    await expect(screen.locator('app-price-attribution')).toContainText(ATTRIBUTION);
    // SPEC-020 AC 140: a card with no match in the document: the plain chip in both places, and no list total.
    // On a phone with the list closed again: the full-size guide box, its move over (SCAN-028).
    if (label === '390') await toggle.click();
    await page.waitForTimeout(2000);
    await showCard(page, { code: 'OGN • 265/298', name: ['Herald of the Arcane'] });
    await expect(strip.locator('app-card-price')).toHaveText('No Price Info', { timeout: 30_000 });
    if (label === '390') await toggle.click();
    const plain = screen.locator('.row').filter({ hasText: 'OGN-265' }).locator('app-card-price');
    await expect(plain).toHaveText('No Price Info');
    await expect(plain.locator('a')).toHaveCount(0);
    await expect(screen.getByText(/total/i)).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath(`scan-list-${label}.png`) });
  });

  test(`DECK-150 and SPEC-021 PRICE-067 / AC 31 (${label}): the deck editor's card details show the link chip with no marks; tiles, rows and the Decks list show no price`, async ({ page, context }) => {
    await blockFirebase(context);
    await standInPictures(context);
    await page.setViewportSize(size);
    await open(page, priceCache());
    await page.goto('/decks');
    await expect(page.getByText('Price Deck').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('main')).not.toContainText('$');
    await page.goto(`/decks/${DECK}/edit`);
    const row = page.locator('app-editor-row').first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('app-price-chip')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('$');
    await expect(page.locator('app-price-attribution').first()).toContainText(ATTRIBUTION);
    await row.getByRole('button', { name: /Fury Rune/ }).first().click();
    const chip = page.locator('app-editor-card-dialog app-card-price a');
    await expect(chip).toHaveText(/\$0\.40/);
    await page.screenshot({ path: test.info().outputPath(`editor-${label}.png`) });
  });
}

test('SPEC-021 PRICE-065, PRICE-072 / AC 16, AC 32 and PRICE-081 / AC 19 (1440): moving the FOIL copy updates both rail chips without a reload; with the switch off nothing price-related shows', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await open(page, priceCache());
  await page.goto('/collection?in=none');
  const rail = page.locator('app-place-rail');
  const chipOf = (name: RegExp) => rail.getByRole('link', { name }).locator('.row-total');
  await expect(chipOf(/^Card Inbox/)).toHaveText('$1.10', { timeout: 20_000 });
  await expect(chipOf(/^Main binder/)).toHaveText('$0.00');
  await page.locator(`button.tile[data-entry="p:${P}~f"]`).click();
  await page.getByRole('button', { name: 'Move…' }).click();
  const move = page.locator('mat-dialog-container').last();
  await move.getByRole('radio', { name: /Main binder/ }).check();
  await move.getByRole('button', { name: 'Move 1 copy' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  await expect(chipOf(/^Card Inbox/)).toHaveText('$0.00');
  await expect(chipOf(/^Main binder/)).toHaveText('$1.10');
  await expect(chipOf(/^Master collection/)).toHaveText('$1.90');

  // AC 19: the switch off in the sync log (SYNC-187 (c)): no chip, no link, no attribution anywhere.
  await page.evaluate(() => {
    const log = JSON.parse(localStorage.getItem('rift.syncLog')!);
    localStorage.setItem('rift.syncLog', JSON.stringify({ ...log, showPrices: false }));
  });
  for (const path of ['/collection', `/decks/${DECK}`, '/wishlist', '/']) {
    await page.goto(path);
    await expect(page.locator('main h1, main h2').first()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(500);
    await expect(page.locator('app-price-chip, a[href*="tcgplayer.com"]'), path).toHaveCount(0);
    await expect(page.locator('body'), path).not.toContainText(/TCGplayer/);
  }
});

test('SPEC-021 PRICE-072 / AC 32 (1440): Fill with free copies keeps the Collected step and updates its amount', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await open(page, priceCache());
  await page.goto(`/decks/${DECK}`);
  const chip = page.locator('app-price-chip.deck-chip button');
  const shown = chip.locator('.swap > span:not(.reserve)');
  await expect(shown).toHaveText('Deck total: $1.60', { timeout: 20_000 });
  await chip.click();
  await expect(shown).toHaveText('Collected total: $0.80');
  await page.getByRole('button', { name: /^Fill with free copies/ }).first().click();
  await expect(shown).toHaveText('Collected total: $1.20'); // plus the free FOIL copy at 0.40: decks ignore marks (PRICE-033)
});

/** WCAG contrast of an element's text on the first opaque background behind it. */
const contrast = (chip: Locator) =>
  chip.evaluate((el) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgba = (css: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    };
    const lum = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let behind: Element | null = el;
    while (behind && rgba(getComputedStyle(behind).backgroundColor)[3] < 255) behind = behind.parentElement;
    if (!behind) throw new Error('no opaque background behind the chip');
    const [hi, lo] = [lum(rgba(getComputedStyle(el).color)), lum(rgba(getComputedStyle(behind).backgroundColor))].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  });

for (const scheme of ['dark', 'light'] as const) {
  test(`SPEC-021 PRICE-054, PRICE-055 / AC 30 (390 ${scheme}): link and deck chips: text at least 4.5:1, a focus ring by keyboard, a 44 px hit area, a border with forced colours`, async ({ page, context }) => {
    await blockFirebase(context);
    await standInPictures(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page, priceCache());
    const check = async (chip: Locator) => {
      await expect(chip).toBeVisible({ timeout: 20_000 });
      expect(await contrast(chip)).toBeGreaterThanOrEqual(4.5);
      // The ring shows for keyboard focus only: leave the chip and Tab back to it.
      await chip.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(chip).toBeFocused();
      const ring = await chip.evaluate((e) => [getComputedStyle(e).outlineStyle, getComputedStyle(e).outlineWidth]);
      expect(ring).toEqual(['solid', '2px']);
      const hit = await chip.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const b = getComputedStyle(e, '::before');
        return { w: parseFloat(b.width), h: parseFloat(b.height), chip: r.width };
      });
      expect(hit.h).toBeGreaterThanOrEqual(44);
      expect(hit.w).toBeGreaterThanOrEqual(44);
      await page.emulateMedia({ forcedColors: 'active' });
      const border = () => chip.evaluate((e) => {
        const s = getComputedStyle(e);
        return { style: s.borderTopStyle, width: s.borderTopWidth, same: s.borderTopColor === s.color };
      });
      // Polled: the border colour has a short transition.
      await expect.poll(border).toEqual({ style: 'solid', width: '1px', same: true });
      await page.emulateMedia({ forcedColors: 'none' });
    };
    await page.goto(`/decks/${DECK}`);
    await check(page.locator('app-price-chip.deck-chip button'));
    await page.goto('/collection');
    await page.locator(`button.tile[data-entry="p:${P}~f"]`).click({ timeout: 20_000 });
    await check(page.locator('app-card-price a'));
  });
}

for (const width of [1440, 1024]) {
  test(`SPEC-021 PRICE-071 / AC 15 and SPEC-007 AC 94 (${width}): a rail total with unpriced copies says so in its tooltip and its name`, async ({ page, context }) => {
    await blockFirebase(context);
    await standInPictures(context);
    await page.setViewportSize({ width, height: 900 });
    const cache = JSON.parse(priceCache()) as { doc: { p: Record<string, unknown> } };
    delete cache.doc.p[P];
    await open(page, JSON.stringify(cache));
    await page.goto('/collection');
    const rail = page.locator('app-place-rail');
    const inDecks = rail.getByRole('link', { name: /^In decks, 2 copies, total \$0\.00, 2 copies with no price info$/ });
    await expect(inDecks).toBeVisible({ timeout: 20_000 });
    await expect(inDecks.locator('.row-total .chip')).toHaveAttribute('title', '2 copies with no price info');
    const binder = rail.getByRole('link', { name: /^Main binder/ }); // empty: nothing without a price
    await expect(binder.locator('.row-total .chip')).not.toHaveAttribute('title');
  });
}

test('SPEC-020 AC 140 / SCAN-108 (390): with the price switch off the scan shows no chip and no attribution, and a card is still added', async ({ page, context }) => {
  test.setTimeout(120_000);
  await blockFirebase(context);
  await standInPictures(context);
  await installFakeCamera(page, {});
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, priceCache());
  await page.evaluate(() => {
    const log = JSON.parse(localStorage.getItem('rift.syncLog')!);
    localStorage.setItem('rift.syncLog', JSON.stringify({ ...log, showPrices: false }));
  });
  await page.goto('/collection');
  await page.locator('app-page-fab button').click({ timeout: 20_000 });
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  const screen = page.locator('app-scan-screen');
  await expect(screen.locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await showCard(page, { code: 'OGN • 247/298', name: ['Daughter of the Void'] });
  await expect(screen.locator('.strip')).toBeVisible({ timeout: 30_000 });
  await screen.locator('.toggle').click();
  await expect(screen.locator('.row')).toHaveCount(1);
  await expect(screen.locator('app-price-chip')).toHaveCount(0);
  await expect(screen.locator('app-price-attribution')).toBeHidden(); // its host stays, with no box and no text (H-1610)
  await expect(screen.locator('app-price-attribution')).toHaveText('');
});

test('SPEC-010 AC 132 / SYNC-125 and PRICE-112 (1440): a signed-out visitor on Home and Tournaments causes no Firestore request', async ({ page, context }) => {
  const asked: string[] = [];
  page.on('request', (r) => /firestore\.googleapis\.com|:8080\/|firebase-adapters/.test(r.url()) && asked.push(r.url()));
  await blockFirebase(context);
  await standInPictures(context);
  for (const path of ['/', '/tournaments']) {
    await page.goto(path);
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState('networkidle');
  }
  expect(asked).toEqual([]);
});
