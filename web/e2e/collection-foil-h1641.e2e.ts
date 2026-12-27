/**
 * H-1641 (SPEC-007 0.47 COLL-139, COLL-140, ACs 95 to 97; SPEC-003 0.39 IMP-083 (m); SPEC-005 0.49 OWN-173, AC 99): the
 * Foil copies control in the Collection card dialog, in a real browser on the real card snapshot, at 1440 and 390. Data
 * (invented counts): Wielder of Water OGN-055/298 (base) ×3, all in Card Inbox; Jinx OGN-030a/298 (alt-art) ×1; own deck
 * "Water Test" needs Wielder of Water ×3 and holds the 3 copies. No price document: COLL-140 (2) by variant kind.
 * Firebase blocked.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, COLLECTION_KEY, blockFirebase, seedStorage, type Seed } from './fixtures';

const WATER = 'wielder of water';
const JINX = 'jinx demolitionist';
const W = 'OGN-055/298';
const J = 'OGN-030a/298';
const T = '2026-12-14T12:00:00.000Z';

async function foilSeed(withDeck: boolean): Promise<Seed> {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { catalogVersion: string };
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = {
    schemaVersion: 1 as const,
    updatedAt: T,
    catalogVersion: snap.catalogVersion,
    cards: { [WATER]: { quantity: 3, byPrinting: { [W]: 3 } }, [JINX]: { quantity: 1, byPrinting: { [J]: 1 } } },
  };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: T, folders: [], placements: {}, copiesMigratedAt: T });
  const decks = withDeck
    ? [
        {
          schemaVersion: 1 as const,
          id: '00000000-0000-4000-8000-00000000a099',
          name: 'Water Test',
          format: 'standard' as const,
          source: { kind: 'user' as const, text: null, url: null },
          sourceFormat: 'manual' as const,
          notes: '',
          createdAt: T,
          updatedAt: T,
          catalogVersion: snap.catalogVersion,
          legend: null,
          champion: null,
          main: [{ cardKey: WATER, name: 'Wielder of Water', qty: 3 }],
          sideboard: [],
          runes: [],
          battlefields: [],
          copies: { [WATER]: { [W]: 3 } },
          copiesUpdatedAt: T,
        },
      ]
    : [];
  for (const d of decks) await stores.raw.decks.create(d as never);
  return { entries: Object.fromEntries(backend.data), collection, decks: decks as never };
}

let seed: Seed;
let deckSeed: Seed;
test.beforeAll(async () => {
  seed = await foilSeed(false);
  deckSeed = await foilSeed(true);
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
const tile = (page: Page, entry: string): Locator => page.locator(`button.tile[data-entry="${entry}"]`);
const stored = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

for (const [label, size] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]] as const) {
  test(`SPEC-007 COLL-139, COLL-140 / ACs 95, 96, 97 (${label}): Foil copies in the card dialog: −/+ and typed numbers, the switch in place, hidden for a foil-only print`, async ({ page, context }) => {
    test.setTimeout(120_000);
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await seedStorage(page, seed);
    await page.goto('/collection');
    await expect(tile(page, `p:${W}`)).toBeVisible({ timeout: 20_000 });

    // AC 95 / COLL-139 (a), (b): "Foil copies", 0, "of 3", − disabled.
    await tile(page, `p:${W}`).click();
    const card = page.locator('mat-dialog-container, .cdk-overlay-pane.card-sheet-panel').first();
    const group = card.getByRole('group', { name: `Foil copies of ${W}` });
    await expect(group).toBeVisible();
    const box = group.getByRole('textbox', { name: 'Foil copies' });
    const fewer = group.getByRole('button', { name: 'Fewer foil copies' });
    const more = group.getByRole('button', { name: 'More foil copies' });
    await expect(box).toHaveValue('0');
    await expect(group).toContainText('of 3');
    await expect(fewer).toHaveAttribute('aria-disabled', 'true');
    await page.screenshot({ path: test.info().outputPath(`dialog-foil-0-${label}.png`) });

    // AC 95 / COLL-139 (d), IMP-083 (m): + twice: 2 of 3, saved at once; the dialog stays.
    await more.click();
    await more.click();
    await expect(box).toHaveValue('2');
    await expect.poll(async () => (await stored(page, COLLECTION_KEY)).cards[WATER]).toEqual({ quantity: 3, byPrinting: { [W]: 3 }, marks: { [W]: { f: 2 } } });
    await expect(card).toBeVisible();
    await expect(card).not.toContainText(`${W} Foil`);
    await page.screenshot({ path: test.info().outputPath(`dialog-foil-2-${label}.png`) });

    // AC 95: a typed 7 becomes 3 (Enter); the unmarked tile is gone, so the dialog switches to the FOIL tile in place.
    await box.fill('7');
    await box.press('Enter');
    await expect(box).toHaveValue('3');
    await expect(card).toContainText(`${W} Foil`);
    await expect(more).toHaveAttribute('aria-disabled', 'true');
    // AC 97: still 3 owned, nothing moved.
    await expect.poll(async () => (await stored(page, COLLECTION_KEY)).cards[WATER]).toEqual({ quantity: 3, byPrinting: { [W]: 3 }, marks: { [W]: { f: 3 } } });

    // AC 95: − to 0 on the FOIL tile: back to the unmarked tile, in place.
    await fewer.click();
    await fewer.click();
    await fewer.click();
    await expect(box).toHaveValue('0');
    await expect(card).not.toContainText(`${W} Foil`);
    await expect.poll(async () => (await stored(page, COLLECTION_KEY)).cards[WATER]).toEqual({ quantity: 3, byPrinting: { [W]: 3 } });
    await page.keyboard.press('Escape');
    await expect(page.locator('mat-dialog-container')).toHaveCount(0);
    await page.waitForTimeout(300);

    // AC 96 / COLL-140 (2): an alt-art print with no price document has no control (no row).
    await tile(page, `p:${J}`).click();
    await expect(card).toContainText(J);
    await expect(card.locator('.foil-row')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath(`dialog-foil-only-${label}.png`) });
    expect(errors.filter((e) => !e.startsWith('Failed to load resource'))).toEqual([]); // card pictures are blocked
  });
}

test('SPEC-005 OWN-173 / AC 99 (1440): marking a deck\'s copies foil changes no figure on the deck', async ({ page, context }) => {
  test.setTimeout(120_000);
  await blockFirebase(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedStorage(page, deckSeed);
  await page.goto('/decks');
  const deckTile = page.locator('a, button').filter({ hasText: 'Water Test' }).first();
  await expect(deckTile).toBeVisible({ timeout: 20_000 });
  const before = (await deckTile.textContent())!.replace(/\s+/g, ' ').trim();
  // Mark 2 of the 3 copies foil from Master (IMP-083 (m2): Card Inbox has none, so the deck's copies are marked).
  await page.goto('/collection');
  await tile(page, `p:${W}`).click();
  const card = page.locator('mat-dialog-container').first();
  const box = card.getByRole('textbox', { name: 'Foil copies' });
  await box.fill('2');
  await box.press('Enter');
  await expect(box).toHaveValue('2');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.goto('/decks');
  await expect(deckTile).toBeVisible({ timeout: 20_000 });
  expect((await deckTile.textContent())!.replace(/\s+/g, ' ').trim()).toBe(before);
});
