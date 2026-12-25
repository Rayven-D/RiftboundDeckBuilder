import type {
  CopyCounts,
  DeckCard,
  Folder,
  StoredCollection,
  StoredDeckLocks,
  StoredTags,
  UserDeck,
} from '../../shared/storage/records';
import { autoFill, computePlaces } from './index';
import type { PlacesInput } from './types';

/**
 * SPEC-015 COPY-107: a speed test, on its own so that other spec files can't slow it (H-1735). It runs in the `timing`
 * configuration of `ng test` (angular.json), each file in a fresh worker; `npm test` runs it after the unit tests.
 * The helpers are the ones of `copies.spec.ts`.
 */
const T0 = '2026-11-20T10:00:00.000Z';
const T1 = '2026-11-21T10:00:00.000Z';

function deck(id: string, name: string, main: DeckCard[]): UserDeck {
  return {
    schemaVersion: 1,
    id,
    name,
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt: T0,
    updatedAt: T1,
    catalogVersion: 'test',
    legend: null,
    champion: null,
    main,
    sideboard: [],
    runes: [],
    battlefields: [],
  };
}
const folder = (id: string, name: string, useForDecks: boolean, createdAt: string): Folder => ({
  id,
  name,
  icon: 'binder',
  useForDecks,
  createdAt,
  updatedAt: createdAt,
});
function collection(cards: Record<string, { quantity: number; byPrinting: Record<string, number> }>): StoredCollection {
  return { schemaVersion: 1, updatedAt: T0, catalogVersion: 'test', cards };
}
const NO_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const NO_LOCKS: StoredDeckLocks = { schemaVersion: 3, updatedAt: '', locks: [] };

describe('SPEC-015 physical copies engine, timing (H-721)', () => {
  it('COPY-107: computePlaces for 10,000 printings, 200 decks of 150 entries and 100 folders is fast', () => {
    const cards: StoredCollection['cards'] = {};
    for (let i = 0; i < 3000; i++) {
      const byPrinting: Record<string, number> = {};
      for (let j = 0; j < 3; j++) byPrinting[`P${i}-${j}`] = 2;
      cards[`card ${i}`] = { quantity: 7, byPrinting };
    }
    const fs: Folder[] = [];
    const placements: Record<string, CopyCounts> = {};
    for (let f = 0; f < 100; f++) {
      const id = `f_${String(f).padStart(6, '0')}`;
      fs.push(folder(id, `F${f}`, true, T0));
      placements[id] = { [`card ${f * 30}`]: { [`P${f * 30}-0`]: 1 } };
    }
    const decks: UserDeck[] = [];
    for (let d = 0; d < 200; d++) {
      const main: DeckCard[] = [];
      for (let e = 0; e < 150; e++) main.push({ cardKey: `card ${(d * 7 + e) % 3000}`, name: 'x', qty: 1 });
      decks.push(deck(`00000000-0000-4000-8000-${String(d).padStart(12, '0')}`, `D${d}`, main));
    }
    const input: PlacesInput = {
      collection: collection(cards),
      tags: NO_TAGS,
      folders: { schemaVersion: 1, updatedAt: T0, folders: fs, placements, copiesMigratedAt: T0 },
      decks,
      locks: NO_LOCKS,
      catalog: null,
    };
    // H-1714: the work's own time is the fastest of three runs; one run's wall clock also holds whatever else the machine did
    // meanwhile (a browser run beside it, a GC of another test file), which is no part of the work.
    const fastest = (work: () => unknown) =>
      Math.min(
        ...[0, 1, 2].map(() => {
          const t = performance.now();
          work();
          return performance.now() - t;
        }),
      );
    // COPY-107's budget is 100 ms on a mid-range laptop; the test allows headroom for a loaded CI machine.
    expect(fastest(() => computePlaces(input))).toBeLessThan(1000);
    expect(fastest(() => autoFill(input, decks[0].id))).toBeLessThan(200);
  });
});
