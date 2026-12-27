/**
 * The real card snapshot with 30 units, one copy each, in the folder "Main binder", and Wielder of Water ×5 (2 in the folder,
 * 3 in Card Inbox), which has a price and, on the list of printings with a promo version, a Promo row. No decks.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredCollection } from '../src/app/shared/storage/records';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, blockFirebase, dismissNotice, seedStorage, type Seed } from './fixtures';
import { LIST, PRICES } from './scan-stand-ins';

export const WATER = 'wielder of water';
export const W = 'OGN-055/298';
export const BINDER = 'f_main01';

export async function binderSeed(): Promise<Seed> {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as {
    catalogVersion: string;
    cards: { cardKey: string; category: string; defaultPrintingId: string }[];
  };
  const backend = new MemoryBackend();
  const now = Date.now();
  const at = new Date(now).toISOString();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const units = snap.cards.filter((c) => c.category === 'unit' && c.cardKey !== WATER).slice(0, 30);
  const one = Object.fromEntries(units.map((c) => [c.cardKey, { [c.defaultPrintingId]: 1 }]));
  const collection: StoredCollection = {
    schemaVersion: 1,
    updatedAt: at,
    catalogVersion: snap.catalogVersion,
    cards: {
      ...Object.fromEntries(Object.entries(one).map(([key, byPrinting]) => [key, { quantity: 1, byPrinting }])),
      [WATER]: { quantity: 5, byPrinting: { [W]: 5 } },
    },
  };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({
    schemaVersion: 1,
    updatedAt: at,
    folders: [{ id: BINDER, name: 'Main binder', icon: 'binder', useForDecks: true, createdAt: at, updatedAt: at }],
    placements: { [BINDER]: { ...one, [WATER]: { [W]: 2 } } },
    copiesMigratedAt: at,
  });
  const cached = (doc: unknown) => JSON.stringify({ readAt: now, doc });
  return { entries: { ...Object.fromEntries(backend.data), 'riftPrices.tcgplayer': cached(PRICES), 'riftPrices.standins': cached(LIST) }, collection, decks: [] };
}

/** `path` with the seed, its tiles there and the "Couldn't sync." notice of a blocked Firebase gone. */
export async function openBinder(page: Page, seed: Seed, size: { width: number; height: number }, path: string, motion: 'reduce' | 'no-preference' = 'reduce'): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: motion });
  await seedStorage(page, seed);
  await page.goto(path);
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('mat-snack-bar-container')).toContainText("Couldn't sync.");
  await dismissNotice(page);
}

/** The copies of a card in the collection. */
export const owned = (page: Page, key: string) =>
  page.evaluate(([k, c]) => (JSON.parse(localStorage.getItem(k) ?? 'null') as StoredCollection | null)?.cards[c]?.quantity ?? 0, [STORAGE_KEYS.collection, key] as const);
