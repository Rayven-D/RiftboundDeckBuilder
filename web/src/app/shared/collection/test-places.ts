/**
 * SPEC-013 TEST-026 (SPEC-015 COPY-096): the places of the test data, written directly, with no migration. Pure.
 * (a) each test deck takes what its need takes from the generated collection, in deck order, by the COPY-033 take
 * order (the app's own `autoFill`), so the two locked decks are complete and the open deck gets what is left;
 * (c) the two test folders then take a few printings that no deck holds; (d) nothing is placed twice (COPY-004):
 * the copies in the user's own folders and decks count as taken and are never moved.
 */
import { applyMoves, autoFill } from '../../core/copies/copies';
import type { CollectionCatalogView } from '../../core/decks/types';
import type {
  CopyCounts,
  Folder,
  StoredCollection,
  StoredFolders,
  UserDeck,
} from '../storage/records';
import { TEST_DECK_IDS, TEST_FOLDER_IDS, isTestFolder } from './test-ids';

/** TEST-026 (c): the folders, with how many generated printings each one holds. */
const TEST_FOLDERS: readonly (Pick<Folder, 'id' | 'name' | 'icon' | 'useForDecks'> & { entries: number })[] = [
  { id: TEST_FOLDER_IDS[0], name: 'Generated Binder', icon: 'binder', useForDecks: true, entries: 4 },
  { id: TEST_FOLDER_IDS[1], name: 'Generated Box', icon: 'box', useForDecks: false, entries: 3 },
];

/** COPY-016. */
const MAX_FOLDERS = 100;

export interface TestPlacesInput {
  catalog: CollectionCatalogView;
  collection: StoredCollection;
  /** The test decks, in take order. */
  decks: readonly UserDeck[];
  /** The account's own records; test ids in them are ignored (they are being replaced). */
  own?: { folders: StoredFolders | null; decks: readonly UserDeck[] };
}

export interface TestPlaces {
  /** The test decks with `copies` and `copiesUpdatedAt`. */
  decks: UserDeck[];
  /** The own folders as they were, then the test folders and their placements. */
  folders: StoredFolders;
  /** The test decks that got every copy they need. */
  complete: ReadonlySet<string>;
}

export function placeTestCopies(input: TestPlacesInput, now: string): TestPlaces {
  const ownFolders = (input.own?.folders?.folders ?? []).filter((f) => !isTestFolder(f));
  const ownPlacements = Object.fromEntries(
    ownFolders.flatMap((f) => {
      const p = input.own?.folders?.placements[f.id];
      return p ? [[f.id, p] as const] : [];
    }),
  );
  const ownDecks = (input.own?.decks ?? []).filter((d) => !TEST_DECK_IDS.includes(d.id));
  const record: StoredFolders = {
    schemaVersion: 1,
    updatedAt: now,
    folders: ownFolders,
    placements: ownPlacements,
    copiesMigratedAt: now,
  };
  // The own folders are "not for decks" while the test decks fill, so nothing is taken out of them.
  const closed: StoredFolders = { ...record, folders: ownFolders.map((f) => ({ ...f, useForDecks: false })) };
  const noTags = { schemaVersion: 3 as const, updatedAt: now, tags: [], assignments: {} };

  let decks: UserDeck[] = input.decks.map((d) => ({ ...d, copies: undefined, copiesUpdatedAt: now }));
  const complete = new Set<string>();
  for (const { id } of input.decks) {
    const all = [...ownDecks, ...decks];
    const result = autoFill(
      { collection: input.collection, tags: noTags, folders: closed, decks: all, locks: null, catalog: input.catalog },
      id,
    );
    const filled = new Map(applyMoves({ folders: closed, decks: all }, result.moves, now).decks.map((d) => [d.id, d]));
    decks = decks.map((d) => filled.get(d.id) ?? d);
    if (!Object.keys(result.shortBy).length) complete.add(id);
  }

  // A printing is free for a test folder when no deck or own folder holds any copy of it.
  const held = new Set<string>();
  const holding: (CopyCounts | undefined)[] = [...[...ownDecks, ...decks].map((d) => d.copies), ...Object.values(ownPlacements)];
  for (const counts of holding) {
    for (const byKey of Object.values(counts ?? {})) for (const key of Object.keys(byKey)) held.add(key);
  }
  // One printing per card, in the collection's card order.
  const spare: [string, string, number][] = [];
  const wanted = TEST_FOLDERS.reduce((n, f) => n + f.entries, 0);
  for (const [cardKey, owned] of Object.entries(input.collection.cards)) {
    if (spare.length >= wanted) break;
    const found = Object.entries(owned.byPrinting).find(([printingId, n]) => n > 0 && !held.has(printingId));
    if (found) spare.push([cardKey, found[0], found[1]]);
  }

  const folders = [...record.folders];
  const placements = { ...record.placements };
  let next = 0;
  for (const { entries, ...folder } of TEST_FOLDERS) {
    const mine = spare.slice(next, (next += entries));
    if (folders.length >= MAX_FOLDERS) continue;
    folders.push({ ...folder, createdAt: now, updatedAt: now });
    if (mine.length) placements[folder.id] = Object.fromEntries(mine.map(([k, p, n]) => [k, { [p]: n }]));
  }
  return { decks, folders: { ...record, folders, placements }, complete };
}
