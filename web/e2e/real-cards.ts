/**
 * H-1200: a seed over the REAL card snapshot (`data/cards.json`, ADR-0013), so tiles show the real card art from
 * map.rgpub.io (the Might at the top right, the printed footer at the bottom). The fixture sample
 * (`sampleOverCatalog`) is written through the app's own Load test data code, then the collection's test marker is
 * replaced by the snapshot's `catalogVersion`, so `CardData` serves the snapshot catalog instead of a generated one.
 * Cards: the first `units` units with a Might (alphabetical), plus `battlefields` battlefields (landscape art).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { catalogFromSnapshot } from '../src/app/core/cards/card-snapshot';
import type { CardSnapshotFile } from '../src/app/core/cards/card-snapshot';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { loadTestData } from '../src/app/core/test-data/test-data-ops';
import { sampleOverCatalog } from '../src/app/shared/collection/sample-data';
import type { CollectionCatalogView } from '../src/app/core/decks';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import type { Seed } from './fixtures';

export async function buildRealSeed(opts: { units?: number; battlefields?: number } = {}): Promise<Seed & { catalog: CollectionCatalogView }> {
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
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now });
  const result = await loadTestData(stores, 'small', () => now, async () => ({ catalog, ...sampleOverCatalog(catalog) }));
  if (result !== 'ok') throw new Error(`loadTestData: ${result}`);
  const collection = await stores.raw.collection.load();
  if (!collection) throw new Error('collection missing');
  // The snapshot's version: no test marker, so the app reads the real card data (SPEC-013 TEST-024).
  await stores.raw.collection.save({ ...collection, catalogVersion: full.catalogVersion });
  return {
    entries: Object.fromEntries(backend.data),
    collection: (await stores.collection.load())!,
    decks: await stores.decks.list(),
    catalog,
  };
}
