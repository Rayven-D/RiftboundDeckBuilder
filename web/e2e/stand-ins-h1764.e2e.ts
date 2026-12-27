/**
 * H-1764, H-1769 part B (SPEC-001 CARD-084, CARD-086, CARD-093; SPEC-007 0.50 COLL-135 (m), COLL-140, COLL-143, ACs 107,
 * 108; SPEC-014 AC 26): stand-ins on Collection in a real browser on the real card snapshot, at 1440 and 390, dark and
 * light. The stand-in list is INVENTED test data (product ids 900xxx, made-up prices) held as this browser's cached read,
 * so no Firestore read happens; there is no price document, so no price shows. Firebase blocked.
 * Owned: Fury Rune OGN-007/298 ×1; Lillia SGN-001/003 ×1; Gust T1S-001/005 ×2 (1 foil); Ahri KDA-001 (starred) ×1 (promo);
 * Aspirant's Climb OGN-276a/298 ×1 (a promo stand-in, unmarked).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { COLLECTION_KEY, SEEN_RELEASE, blockFirebase, seedStorage, type Seed } from './fixtures';

const T = '2026-12-14T12:00:00.000Z';
const LABEL = 'Stand-in picture. This printing may look different.';
const [RUNE, SGN, T1S, KDA, FIELD] = ['OGN-007/298', 'SGN-001/003', 'T1S-001/005', 'KDA-001*/005', 'OGN-276a/298'];
const OWNED = {
  'fury rune': { quantity: 1, byPrinting: { [RUNE]: 1 } },
  'bashful bloom': { quantity: 1, byPrinting: { [SGN]: 1 } },
  gust: { quantity: 2, byPrinting: { [T1S]: 2 }, marks: { [T1S]: { f: 1 } } },
  'ninetailed fox': { quantity: 1, byPrinting: { [KDA]: 1 }, marks: { [KDA]: { p: 1 } } },
  'aspirants climb': { quantity: 1, byPrinting: { [FIELD]: 1 } },
};
const LIST = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  buildAt: '2026-12-24T20:06:31.000Z',
  syncedAt: '2026-12-24T21:00:00.000Z',
  s: {
    [SGN]: { set: 'SGN', number: '001/003', name: 'product 900041', cardKey: 'bashful bloom', id: 900041, f: 5 },
    [T1S]: { set: 'T1S', number: '001/005', name: 'product 900043', cardKey: 'gust', id: 900043, f: 5 },
    [KDA]: { set: 'KDA', number: '001*/005', name: 'product 900045', cardKey: 'ninetailed fox', id: 900045, f: 5 },
    [FIELD]: { set: 'OGN', number: '276a/298', name: 'product 900039', cardKey: 'aspirants climb', id: 900039, f: 5, promo: true },
  },
  was: {},
  promo: [],
};

let seed: Seed;
test.beforeAll(async () => {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { catalogVersion: string };
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = { schemaVersion: 1 as const, updatedAt: T, catalogVersion: snap.catalogVersion, cards: OWNED };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: T, folders: [], placements: {}, copiesMigratedAt: T });
  seed = { entries: { ...Object.fromEntries(backend.data), 'riftPrices.standins': JSON.stringify({ readAt: now, doc: LIST }) }, collection, decks: [] };
});

const tile = (page: Page, id: string) => page.locator(`button.tile[data-entry="p:${id}"]`);
const ids = (page: Page) => page.locator('button.tile[data-entry]').evaluateAll((all) => all.map((t) => t.getAttribute('data-entry')));
/** WCAG contrast of an element's text on its own fill (both opaque). */
const contrast = (el: Locator) =>
  el.evaluate((e) => {
    const lum = (css: string) => {
      const [r, g, b] = css.match(/[\d.]+/g)!.slice(0, 3).map((x) => Number(x) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const s = getComputedStyle(e);
    const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });

for (const [label, size] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]] as const)
  for (const colorScheme of ['dark', 'light'] as const)
    test(`SPEC-007 ACs 107, 108, SPEC-001 CARD-086 (${label}, ${colorScheme}): special-set and promo stand-ins: chips, order, label, mark rows, saved data untouched`, async ({ page, context }) => {
      test.setTimeout(120_000);
      await blockFirebase(context);
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await seedStorage(page, seed);
      await page.goto('/collection');
      await expect(tile(page, SGN)).toBeVisible({ timeout: 20_000 });

      // COLL-135 (m), CARD-093: after every Riot set, in the order SGN, T1S, KDA; one chip each, readable.
      expect(await ids(page)).toEqual([RUNE, FIELD, SGN, T1S, `${T1S}~f`, `${KDA}~p`].map((id) => `p:${id}`));
      await expect(tile(page, RUNE).locator('.ribbon')).toHaveCount(0);
      for (const [id, text] of [[FIELD, 'PROMO'], [SGN, 'SGN'], [T1S, 'T1S'], [`${T1S}~f`, 'T1S'], [`${KDA}~p`, 'KDA']]) {
        const chip = tile(page, id).locator('.ribbon');
        await expect(chip).toHaveText(text);
        expect(await contrast(chip), id).toBeGreaterThanOrEqual(4.5);
        const [art, c] = [(await tile(page, id).locator('.art').boundingBox())!, (await chip.boundingBox())!];
        expect(c.x, id).toBeGreaterThanOrEqual(art.x);
        expect(c.x + c.width, id).toBeLessThanOrEqual(art.x + art.width);
      }
      await expect(tile(page, `${T1S}~f`)).toHaveAccessibleName(/T1 Signature Edition, foil/);
      await expect(tile(page, FIELD).locator('.art')).toHaveClass(/art--landscape/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: test.info().outputPath(`stand-ins-tiles-${label}-${colorScheme}.png`) });

      // The dialogs: CARD-086's label under the picture; COLL-140, COLL-143: which mark rows show.
      const card = page.locator('mat-dialog-container, .cdk-overlay-pane.card-sheet-panel').first();
      for (const [id, heading, promoRow] of [
        [SGN, `${SGN} Secret Garden`, false],
        [`${T1S}~f`, `${T1S} T1 Signature Edition Foil`, false],
        [`${KDA}~p`, `${KDA} K/DA Couture Promo`, true],
        [FIELD, `${FIELD} Promo`, false],
      ] as const) {
        await tile(page, id).click();
        await expect(card).toContainText(heading);
        const note = card.getByText(LABEL);
        await expect(note).toBeVisible();
        const [a, n] = [(await card.locator('.art-frame').boundingBox())!, (await note.boundingBox())!];
        expect(n.y, id).toBeGreaterThanOrEqual(a.y + a.height - 1);
        expect(n.x + n.width, id).toBeLessThanOrEqual(size.width);
        await expect(card.getByRole('group', { name: /^Foil copies of/ })).toHaveCount(0);
        const promo = card.getByRole('group', { name: /^Promo copies of/ });
        await expect(promo).toHaveCount(promoRow ? 1 : 0);
        if (promoRow) await expect(promo.getByRole('textbox')).toHaveValue('1');
        await page.screenshot({ path: test.info().outputPath(`stand-in-dialog-${id.replace(/[^\w-]/g, '_')}-${label}-${colorScheme}.png`) });
        await page.keyboard.press('Escape');
        await expect(page.locator('mat-dialog-container')).toHaveCount(0);
      }
      await tile(page, RUNE).click();
      await expect(card).toContainText(RUNE);
      await expect(card.getByText(LABEL)).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(page.locator('mat-dialog-container')).toHaveCount(0);

      // SEARCH-015 / AC 26: a special-set number; then the saved copies are as they were (CARD-082).
      // A closed dialog takes its own history entry off with history.back() (dialog-history.ts); a goto before that is aborted.
      await expect.poll(() => page.evaluate(() => history.state?.riftDialog ?? null)).toBeNull();
      await page.goto('/collection?q=KDA-001');
      await expect.poll(() => ids(page), { timeout: 20_000 }).toEqual([`p:${KDA}~p`]);
      expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null').cards, COLLECTION_KEY)).toEqual(OWNED);
    });
