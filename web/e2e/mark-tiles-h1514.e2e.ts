/**
 * H-1514 / H-1536 (SPEC-007 0.46 COLL-135 (l), COLL-137; SPEC-015 0.10 COPY-108 (c), AC 34; SPEC-007 ACs 92 and 93):
 * FOIL tiles in every Collection place and the Move dialog's (printing, mark kind) options, in a real browser on the
 * real card snapshot, at 1440 and 390. Data (invented counts): Fury Rune base printing OGN-007/298 ×3, 1 foil, all in
 * Card Inbox; an empty folder "Main binder"; no decks. Firebase blocked.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, COLLECTION_KEY, blockFirebase, noticeSettled, pressPauseOver, seedStorage, type Seed } from './fixtures';

const FURY = 'fury rune';
const P = 'OGN-007/298';
const BINDER = 'f_main01';
const T = '2026-12-14T12:00:00.000Z';

async function markSeed(): Promise<Seed> {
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
  await stores.raw.folders.save({
    schemaVersion: 1,
    updatedAt: T,
    folders: [{ id: BINDER, name: 'Main binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T }],
    placements: {},
    copiesMigratedAt: T,
  });
  return { entries: Object.fromEntries(backend.data), collection, decks: [] };
}

let seed: Seed;
test.beforeAll(async () => {
  seed = await markSeed();
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const tile = (page: Page, entry: string): Locator => page.locator(`button.tile[data-entry="${entry}"]`);
const snack = (page: Page) => page.locator('mat-snack-bar-container').last();
/** Escape closes the dialog or sheet; its history entry is popped before the next navigation (phones). */
async function closeCard(page: Page, card: Locator): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  await page.waitForTimeout(300);
}
const stored = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

for (const [label, size] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]] as const) {
  test(`SPEC-015 COPY-108 (c) / AC 34 and SPEC-007 COLL-137, ACs 92, 93 (${label}): FOIL tiles per place, Move by kind, Delete from a FOIL tile`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await seedStorage(page, seed);

    // COLL-137 (a), COLL-135 (l): Master shows the unmarked tile ×2 and a FOIL tile (1 copy, no badge).
    await page.goto('/collection');
    await expect(tile(page, `p:${P}`)).toBeVisible({ timeout: 20_000 });
    await expect(tile(page, `p:${P}`).locator('app-count-badge .badge')).toHaveText('×2');
    const foil = tile(page, `p:${P}~f`);
    await expect(foil).toBeVisible();
    await expect(foil).toHaveAccessibleName(/^Fury Rune, OGN-007\/298, foil, 1 copy/);
    await expect(foil.locator('.ribbon')).toHaveText('FOIL');
    await expect(foil.locator('.ribbon')).toHaveAttribute('aria-hidden', 'true');
    await expect(foil.locator('app-count-badge .badge')).toHaveCount(0);
    await expect(page.locator('#count-line')).toContainText('3 copies of 1 card'); // COLL-137 (d)

    // COLL-137 (c): the FOIL tile's dialog heading says Foil.
    await foil.click();
    const card = page.locator('mat-dialog-container, .cdk-overlay-pane.card-sheet-panel').first();
    await expect(card).toContainText('OGN-007/298 Foil');
    await closeCard(page, card);

    // SPEC-015 AC 34 (COPY-108 (c)): from Card Inbox's unmarked tile, Move… lists the (printing, kind) pairs; pick Foil.
    await page.goto('/collection?in=none');
    await expect(tile(page, `p:${P}`)).toBeVisible({ timeout: 20_000 });
    await tile(page, `p:${P}`).click();
    await card.getByRole('button', { name: 'Move…' }).click();
    const move = page.locator('mat-dialog-container').last();
    await expect(move.getByRole('heading', { name: 'Move Fury Rune' })).toBeVisible();
    const printing = move.getByRole('combobox', { name: 'Printing' });
    await expect(printing).toContainText('OGN-007/298');
    await expect(printing).toContainText('2 copies');
    await expect(move.locator('.of')).toHaveText('of 2');
    await printing.click();
    const options = page.getByRole('option');
    await expect(options).toHaveCount(2);
    await expect(options.nth(0)).toContainText('OGN-007/298');
    await expect(options.nth(1)).toContainText('OGN-007/298 Foil');
    await expect(options.nth(1)).toContainText('1 copy');
    await options.nth(1).click();
    await expect(printing).toContainText('OGN-007/298 Foil');
    await expect(move.locator('.of')).toHaveText('of 1'); // the stepper's maximum is that kind's copies in From
    await move.getByRole('radio', { name: /Main binder/ }).check();
    await move.getByRole('button', { name: 'Move 1 copy' }).click();
    await expect(snack(page)).toContainText('Moved 1 Fury Rune to Main binder.');
    // The move carried its kind: Main binder records the foil copy; the collection record is unchanged.
    expect((await stored(page, STORAGE_KEYS.folders)).placementMarks).toEqual({ [BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect((await stored(page, COLLECTION_KEY)).cards[FURY]).toEqual({ quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } });
    await closeCard(page, card);

    // COLL-137 (e) / AC 92: each place shows the copies of each kind it holds.
    await expect(tile(page, `p:${P}`).locator('app-count-badge .badge')).toHaveText('×2');
    await expect(tile(page, `p:${P}~f`)).toHaveCount(0);
    await page.goto(`/collection?in=${BINDER}`);
    await expect(tile(page, `p:${P}~f`)).toBeVisible({ timeout: 20_000 });
    await expect(tile(page, `p:${P}`)).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath(`binder-foil-${label}.png`) });

    // AC 93 / COLL-137 (f): Delete from the FOIL tile deletes the foil copy; Undo puts it back marked in Main binder.
    await tile(page, `p:${P}~f`).click();
    await expect(card).toContainText('In this folder: 1 copy');
    await card.getByRole('button', { name: 'Delete from collection…' }).click();
    const del = page.locator('mat-dialog-container').last();
    await pressPauseOver(page);
    await del.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(snack(page)).toContainText('Deleted 1 copy of Fury Rune.');
    expect((await stored(page, COLLECTION_KEY)).cards[FURY]).toEqual({ quantity: 2, byPrinting: { [P]: 2 } });
    expect((await stored(page, STORAGE_KEYS.folders)).placementMarks).toBeUndefined();
    await noticeSettled(page);
    await snack(page).getByRole('button', { name: 'Undo' }).click();
    await expect.poll(async () => (await stored(page, COLLECTION_KEY)).cards[FURY]).toEqual({ quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } });
    expect((await stored(page, STORAGE_KEYS.folders)).placementMarks).toEqual({ [BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
  });
}
