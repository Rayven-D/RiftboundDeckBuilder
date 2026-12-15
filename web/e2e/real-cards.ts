/**
 * H-1200: a seed over the REAL card snapshot (`data/cards.json`, ADR-0013), so tiles show the real card art from
 * map.rgpub.io (the Might at the top right, the printed footer at the bottom). The fixture sample
 * (`sampleOverCatalog`) is written through the app's own Load test data code, then the collection's test marker is
 * replaced by the snapshot's `catalogVersion`, so `CardData` serves the snapshot catalog instead of a generated one.
 * Cards: the first `units` units with a Might (alphabetical), plus `battlefields` battlefields (landscape art).
 * `wishlist`: Any entries for the first n of those cards. `tournament`: one more deck with a tournament source (OWN-003).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { catalogFromSnapshot } from '../src/app/core/cards/card-snapshot';
import type { CardSnapshotFile } from '../src/app/core/cards/card-snapshot';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { loadTestData } from '../src/app/core/test-data/test-data-ops';
import { sampleDeckId, sampleOverCatalog } from '../src/app/shared/collection/sample-data';
import type { CollectionCatalogView } from '../src/app/core/decks';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import type { WishlistEntry } from '../src/app/shared/storage/records';
import { SEEN_RELEASE, type Seed } from './fixtures';

export async function buildRealSeed(opts: { units?: number; battlefields?: number; wishlist?: number; tournament?: boolean } = {}): Promise<Seed & { catalog: CollectionCatalogView }> {
  const file = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as CardSnapshotFile;
  const full = catalogFromSnapshot(file);
  if (!full) throw new Error('card snapshot unreadable');
  const all = Object.values(full.cards).sort((a, b) => a.cardKey.localeCompare(b.cardKey));
  const keep = [
    ...all.filter((c) => c.category === 'unit' && c.stats.might != null).slice(0, opts.units ?? 24),
    ...all.filter((c) => c.category === 'battlefield').slice(0, opts.battlefields ?? 2),
  ];
  const cards = Object.fromEntries(keep.map((c) => [c.cardKey, c]));
  const catalog: CollectionCatalogView = { ...full, cards };

  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const result = await loadTestData(stores, 'small', () => now, async () => ({ catalog, ...sampleOverCatalog(catalog) }));
  if (result !== 'ok') throw new Error(`loadTestData: ${result}`);
  const collection = await stores.raw.collection.load();
  if (!collection) throw new Error('collection missing');
  // The snapshot's version: no test marker, so the app reads the real card data (SPEC-013 TEST-024).
  await stores.raw.collection.save({ ...collection, catalogVersion: full.catalogVersion });
  if (opts.tournament) {
    // A copy of the first test deck added from a tournament (OWN-003 source line with dates), unlocked, holding nothing.
    const first = (await stores.decks.list())[0];
    const at = new Date(now - 60_000).toISOString();
    await stores.decks.create({
      ...first,
      id: sampleDeckId(100),
      name: 'E2E Tournament Deck',
      createdAt: at,
      updatedAt: at,
      copies: undefined,
      history: undefined,
      source: {
        kind: 'tournament',
        eventId: 'e2e-event',
        eventName: 'Riftbound Regional Championship: Europe',
        eventStartDate: '2026-11-06',
        eventEndDate: '2026-11-08',
        region: 'Europe',
        decklistId: 'e2e-list',
        publishedRank: 1,
        placingLabel: '1st',
        pilot: 'E2E Pilot',
        sourceUrl: 'https://example.com/e2e',
        addedAt: at,
      },
    });
  }
  if (opts.wishlist) {
    // Any-printing entries for the first n kept cards (Want 1, 2, 3, …), saved raw (synced, nothing pending).
    const entries: WishlistEntry[] = keep.slice(0, opts.wishlist).map((c, i) => {
      const at = new Date(now - i * 60_000).toISOString();
      return { id: `w_e2e${String(i).padStart(3, '0')}`, cardKey: c.cardKey, printingId: c.defaultPrintingId, anyPrinting: true, want: i + 1, fromDecks: {}, createdAt: at, updatedAt: at };
    });
    await stores.raw.wishlist.save({ schemaVersion: 1, updatedAt: new Date(now).toISOString(), entries });
  }
  return {
    entries: Object.fromEntries(backend.data),
    collection: (await stores.collection.load())!,
    decks: await stores.decks.list(),
    catalog,
  };
}
