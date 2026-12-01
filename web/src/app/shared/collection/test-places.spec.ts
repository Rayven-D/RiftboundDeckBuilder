/** SPEC-013 TEST-026 (H-726): the test data in the SPEC-015 shape: deck copies, per-deck locks, two test folders. */
import { computePlaces } from '../../core/copies/copies';
import { repairPlacements } from '../../core/copies/removal';
import type { PlacesInput } from '../../core/copies/types';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { loadTestData } from '../../core/test-data/test-data-ops';
import { documentSize } from '../sync/testing/firestore-size';
import { FOLDER_ID_PATTERN, type StoredFolders, type UserDeck } from '../storage/records';
import { generateLargeSample } from './sample-data';
import { TEST_DECK_IDS, TEST_FOLDER_IDS, planTestLoad } from './test-data';

const NOW = '2026-12-01T12:00:00.000Z';
const noTags = { schemaVersion: 3 as const, updatedAt: NOW, tags: [], assignments: {} };
const EMPTY_FOLDERS: StoredFolders = { schemaVersion: 1, updatedAt: NOW, folders: [], placements: {}, copiesMigratedAt: null };

const inputOf = (n: number, over: Partial<PlacesInput> = {}): PlacesInput => {
  const sample = generateLargeSample(n);
  const plan = planTestLoad(sample, n, null, NOW);
  return {
    collection: plan.collection,
    tags: noTags,
    folders: plan.folders,
    decks: plan.decks,
    locks: plan.locks,
    catalog: sample.catalog,
    ...over,
  };
};

const placedPrintings = (decks: readonly UserDeck[]) =>
  new Set(decks.flatMap((d) => Object.values(d.copies ?? {}).flatMap((byKey) => Object.keys(byKey))));

describe('SPEC-013 TEST-026 test data places (H-726)', () => {
  for (const n of [150, 5000]) {
    it(`TEST-026 (a), (b) / TEST-021 ${n}: both locked decks hold all they need and are Locked; Generated Open holds part`, () => {
      const input = inputOf(n);
      const view = computePlaces(input);
      for (const id of TEST_DECK_IDS.slice(0, 2)) {
        expect(view.byDeck[id].complete, id).toBe(true);
        expect(view.byDeck[id].locked, id).toBe(true);
        for (const h of Object.values(view.byDeck[id].cards)) expect([h.held, h.extra]).toEqual([h.need, 0]);
      }
      const open = view.byDeck[TEST_DECK_IDS[2]];
      expect(open.locked).toBe(false);
      expect(open.complete).toBe(false);
      const held = Object.values(open.cards).reduce((t, h) => t + h.held, 0);
      expect(held).toBeGreaterThan(0);
      expect(held).toBeLessThan(Object.values(open.cards).reduce((t, h) => t + h.need, 0));
      // What it misses is not free anywhere: it took all it could (COPY-033).
      for (const h of Object.values(open.cards)) if (h.missing) expect(view.byCard[h.cardKey].free, h.cardKey).toBe(0);
      expect(input.locks!.locks.map((l) => l.deckId)).toEqual(TEST_DECK_IDS.slice(0, 2));
      for (const d of input.decks) expect(d.copiesUpdatedAt).toBe(NOW);
    });

    it(`TEST-026 (c) ${n}: Generated Binder (used for decks) and Generated Box (not) hold a few printings no test deck holds; copiesMigratedAt is the load time`, () => {
      const input = inputOf(n);
      expect(input.folders.folders.map((f) => [f.id, f.name, f.icon, f.useForDecks])).toEqual([
        ['f_test01', 'Generated Binder', 'binder', true],
        ['f_test02', 'Generated Box', 'box', false],
      ]);
      for (const id of TEST_FOLDER_IDS) expect(id).toMatch(FOLDER_ID_PATTERN);
      expect(input.folders.copiesMigratedAt).toBe(NOW);
      const held = placedPrintings(input.decks);
      for (const id of TEST_FOLDER_IDS) {
        const entries = Object.entries(input.folders.placements[id]);
        expect(entries.length).toBeGreaterThanOrEqual(3);
        expect(entries.length).toBeLessThanOrEqual(5);
        for (const [cardKey, byKey] of entries) {
          for (const [printingId, count] of Object.entries(byKey)) {
            expect(held.has(printingId), printingId).toBe(false);
            expect(count).toBe(input.collection.cards[cardKey].byPrinting[printingId]);
          }
        }
      }
    });

    it(`TEST-026 (d) / COPY-004 ${n}: nothing is placed more often than it is owned, so the repair finds nothing`, () => {
      expect(repairPlacements(inputOf(n))).toEqual({ moves: [], unlockedDeckIds: [] });
    });

    it(`TEST-026 / TEST-020 ${n}: the generator writes the same places itself, with no migration`, () => {
      const sample = generateLargeSample(n);
      const plan = planTestLoad(sample, n, null, NOW);
      expect(sample.decks.map((d) => d.copies)).toEqual(plan.decks.map((d) => d.copies));
      expect(sample.folders?.placements).toEqual(plan.folders.placements);
      expect(sample.locks.map((l) => l.deckId)).toEqual(TEST_DECK_IDS.slice(0, 2));
    });
  }

  it('TEST-026 (f) the two folders and the three decks’ copies add under 10 KB', () => {
    const plan = planTestLoad(generateLargeSample(5000), 5000, null, NOW);
    const bytes =
      documentSize('users/Q3x9LmP0aZ7tR2vK8sN4bW6yJ1cD/state/folders', { ...plan.folders }) +
      plan.decks.reduce((t, d) => t + JSON.stringify(d.copies).length, 0);
    expect(bytes).toBeLessThan(10_240);
  });

  it('TEST-021 / TEST-026 (d) the user’s own folders and decks are kept as they are, and their copies are not placed twice', () => {
    const sample = generateLargeSample(150);
    const clean = planTestLoad(sample, 150, null, NOW);
    // The own folder holds every copy of a printing that "Generated Locked A" takes when nothing is in the way.
    const [cardKey, byKey] = Object.entries(clean.decks[0].copies!)[0];
    const printingId = Object.keys(byKey)[0];
    const mine = { id: 'f_mine01', name: 'Mine', icon: 'box' as const, useForDecks: true, createdAt: NOW, updatedAt: NOW };
    const own: StoredFolders = {
      ...EMPTY_FOLDERS,
      folders: [mine],
      placements: { f_mine01: { [cardKey]: { [printingId]: sample.collection.cards[cardKey].byPrinting[printingId] } } },
      copiesMigratedAt: '2026-11-01T00:00:00.000Z',
    };
    const plan = planTestLoad(sample, 150, null, NOW, { folders: own, decks: [] });
    expect(plan.folders.folders[0]).toEqual(mine);
    expect(plan.folders.placements['f_mine01']).toEqual(own.placements['f_mine01']);
    expect(plan.folders.copiesMigratedAt).toBe('2026-11-01T00:00:00.000Z');
    expect(plan.decks[0].copies?.[cardKey]?.[printingId]).toBeUndefined();
    const input: PlacesInput = { collection: plan.collection, tags: noTags, folders: plan.folders, decks: plan.decks, locks: plan.locks, catalog: sample.catalog };
    expect(repairPlacements(input).moves).toEqual([]);
    // A test deck that can't get all its copies is not locked.
    const view = computePlaces(input);
    for (const l of plan.locks.locks) expect(view.byDeck[l.deckId].complete).toBe(true);
  });

  it('TEST-026 (e) a second Load (Change set) replaces the two test folders: still two, with the new set’s printings', async () => {
    const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
    expect(await loadTestData(stores, 'small', () => Date.now())).toBe('ok');
    expect(await loadTestData(stores, 'large', () => Date.now())).toBe('ok');
    const folders = (await stores.folders.load())!;
    expect(folders.folders.map((f) => f.id)).toEqual(TEST_FOLDER_IDS);
    expect(folders.placements).toEqual(generateLargeSample(5000).folders!.placements);
    const collection = (await stores.collection.load())!;
    const decks = await stores.decks.list();
    expect(repairPlacements({ collection, tags: noTags, folders, decks, locks: await stores.locks.load(), catalog: generateLargeSample(5000).catalog }).moves).toEqual([]);
  });

  it('TEST-026 (f) guest form: the same places in memory-only stores', async () => {
    const memory = new MemoryBackend();
    const stores = createBrowserStores(memory, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
    expect(await loadTestData(stores, 'small', () => Date.now())).toBe('ok');
    expect((await stores.folders.load())!.folders.map((f) => f.id)).toEqual(TEST_FOLDER_IDS);
    expect((await stores.folders.load())!.copiesMigratedAt).not.toBeNull();
    for (const d of await stores.decks.list()) expect(Object.keys(d.copies ?? {}).length).toBeGreaterThan(0);
  });
});
