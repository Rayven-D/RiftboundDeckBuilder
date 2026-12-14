/**
 * SPEC-013 Test Data (H-205): the marker rules and the pure Load / Remove plans. No Angular, no storage and no
 * generator import here (the generator is loaded on demand by the caller, TEST-024), so this file is cheap to
 * bundle with the Collection page.
 */
import type {
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  UserDeck,
} from '../storage/records';
import type { SampleData } from './sample-data';
import { TEST_DECK_IDS, TEST_FOLDER_IDS, isTestFolder } from './test-ids';
import { placeTestCopies } from './test-places';

export { TEST_DECK_IDS, TEST_FOLDER_IDS, isTestFolder };

export type TestSetId = 'small' | 'large';

/** TEST-003 / Definitions: entries (owned printings) per set. */
export const TEST_SETS: Readonly<Record<TestSetId, number>> = { small: 150, large: 5000 };

/**
 * The distinct cards a set loads: the generator makes ⌈entries / 3⌉ cards with three printings each and owns `entries`
 * printings (`generateLargeSample`; pinned against it in sample-data.spec.ts). Small 50, Large 1,667.
 */
export const testSetCards = (set: TestSetId): number => Math.ceil(TEST_SETS[set] / 3);

const cardsText = (set: TestSetId): string => `${testSetCards(set).toLocaleString('en-US')} cards`;

/** TEST-030: the reserved `catalogVersion` prefix. */
export const TEST_MARKER_PREFIX = 'test-data-';

/** SPEC-013 strings, in one place (tests and templates use these). */
export const TEST_TEXT = {
  loadButton: 'Load test data',
  dialogTitle: 'Load test data',
  dialogText: 'Load invented cards to try the app.',
  small: 'Small',
  /** COLL-C1 (UI sweep 2026-12-13): distinct cards, not printings (150 / 5,000 were printings). */
  smallDetail: cardsText('small'),
  large: 'Large',
  largeDetail: cardsText('large'),
  offline: "You're offline.",
  loading: 'Loading…',
  loaded: 'Test data loaded.',
  loadFailed: "Couldn't load test data. Check your connection and try again.",
  realCards: "You already have real cards, so test data can't be loaded.",
  replaceQuestion: (set: TestSetId) =>
    `Replace your test data with the ${set === 'small' ? 'Small' : 'Large'} set? Your own decks are kept.`,
  banner: 'Test data.',
  changeSet: 'Change set',
  removeButton: 'Remove test data',
  removeTitle: 'Remove test data?',
  removeText: 'Your own decks and folders stay.',
  removed: 'Test data removed.',
  addBlocked: 'Remove test data first.',
  /** SPEC-013 v0.2 TEST-063 (RJ-approved 2026-11-26): signed out, the sets go into memory only. */
  guestBanner: 'Test data. Nothing is saved.',
  /** TEST-060 (proposal wording). */
  guestDialogText: 'Try the app with invented cards. Nothing is saved.',
  /** TEST-064 (a). */
  guestRemoveText: 'This removes the invented cards and decks from this page.',
  /** TEST-064 (b): the TEST-022 question without its second sentence. */
  guestReplaceQuestion: (set: TestSetId) => `Replace your test data with the ${set === 'small' ? 'Small' : 'Large'} set?`,
} as const;

export const testMarker = (entries: number): string => `${TEST_MARKER_PREFIX}${entries}`;

/** The `n` of a `test-data-<n>` marker (a positive integer), else null. */
export function testEntries(catalogVersion: string | null | undefined): number | null {
  if (!catalogVersion?.startsWith(TEST_MARKER_PREFIX)) return null;
  const rest = catalogVersion.slice(TEST_MARKER_PREFIX.length);
  if (!/^[1-9]\d{0,5}$/.test(rest)) return null;
  return Number(rest);
}

/** TEST-030: test data iff at least one card and the marker prefix. An empty or missing collection never is. */
export function isTestCollection(c: Pick<StoredCollection, 'catalogVersion' | 'cards'> | null | undefined): boolean {
  return !!c && Object.keys(c.cards).length > 0 && c.catalogVersion.startsWith(TEST_MARKER_PREFIX);
}

/** TEST-030: a reserved id and the marker prefix (a dev-tool sample deck, `catalogVersion: 'sample'`, is not one). */
export function isTestDeck(d: Pick<UserDeck, 'id' | 'catalogVersion'>): boolean {
  return TEST_DECK_IDS.includes(d.id) && d.catalogVersion.startsWith(TEST_MARKER_PREFIX);
}

/** TEST-012: Load is allowed on an empty collection or on test data, never over real cards. */
export function canLoadTestData(c: Pick<StoredCollection, 'catalogVersion' | 'cards'> | null | undefined): boolean {
  return !c || Object.keys(c.cards).length === 0 || isTestCollection(c);
}

export interface TestLoadPlan {
  collection: StoredCollection;
  decks: UserDeck[];
  locks: StoredDeckLocks;
  folders: StoredFolders;
}

/** What the account already has next to the test data: kept as it is by Load (TEST-021, TEST-026). */
export interface OwnPlaces {
  folders: StoredFolders | null;
  decks: readonly UserDeck[];
}

/**
 * TEST-020 / TEST-021 / TEST-026: what Load writes, from the generator's output. The collection and decks carry
 * `test-data-<n>` (the dev tool keeps its old values) and the decks hold their `copies`; one `DeckLock` per locked
 * test deck is added to the user's own locks (any earlier lock on a test id is replaced); the two test folders are
 * added to the user's own folders. The places leave the copies in the user's own folders and decks where they are,
 * so nothing is placed twice (COPY-004). `copiesMigratedAt` is set to the load time, or kept when the account already
 * has one (COPY-090: set once). Timestamps are `nowIso`.
 * *Default, proposed*, for the user's own places getting in the way: a test deck that can't get all its copies is not
 * locked, and test folders are added only up to the 100-folder limit (COPY-016).
 */
export function planTestLoad(
  sample: Pick<SampleData, 'catalog' | 'collection' | 'decks' | 'locks'>,
  entries: number,
  currentLocks: StoredDeckLocks | null,
  nowIso: string,
  own: OwnPlaces = { folders: null, decks: [] },
): TestLoadPlan {
  const marker = testMarker(entries);
  const ownLocks = (currentLocks?.locks ?? []).filter((l) => !TEST_DECK_IDS.includes(l.deckId));
  const placed = placeTestCopies(
    { catalog: sample.catalog, collection: sample.collection, decks: sample.decks, own },
    nowIso,
  );
  const testLocks = sample.locks.filter((l) => placed.complete.has(l.deckId));
  return {
    collection: { ...sample.collection, updatedAt: nowIso, catalogVersion: marker },
    decks: placed.decks.map((d) => ({ ...d, catalogVersion: marker, createdAt: nowIso, updatedAt: nowIso })),
    locks: { schemaVersion: 3, updatedAt: nowIso, locks: [...ownLocks, ...testLocks] },
    folders: { ...placed.folders, copiesMigratedAt: own.folders?.copiesMigratedAt ?? nowIso },
  };
}

export interface TestRemovePlan {
  /** The emptied collection (`catalogVersion: ""`, TEST-050), or null when it is not test data (left alone). */
  collection: StoredCollection | null;
  /** Test decks to delete (reserved id and marker, TEST-030 / TEST-034). */
  deckIds: string[];
  /** The locks without the test decks' entries, or null when there is nothing to change. */
  locks: StoredDeckLocks | null;
  /** The folders without the two test folders and their placements (TEST-026 (e)), or null when it has neither. */
  folders: StoredFolders | null;
}

/** `record` without the two test folders and their placements; null when it has neither. */
export function withoutTestFolders(record: StoredFolders | null, nowIso: string): StoredFolders | null {
  if (!record) return null;
  const folders = record.folders.filter((f) => !isTestFolder(f));
  const placements = Object.fromEntries(Object.entries(record.placements).filter(([id]) => !isTestFolder({ id })));
  if (folders.length === record.folders.length && Object.keys(placements).length === Object.keys(record.placements).length) {
    return null;
  }
  return { ...record, updatedAt: nowIso, folders, placements };
}

/**
 * TEST-050 / TEST-034 / TEST-033: removes only the test cards (as an empty collection with `catalogVersion ""`),
 * the test decks, their locks and the two test folders. `removeCollection: false` is the Replace import case
 * (TEST-033): the import writes the collection itself.
 */
export function planTestRemove(
  collection: StoredCollection | null,
  decks: readonly UserDeck[],
  locks: StoredDeckLocks | null,
  nowIso: string,
  opts: { removeCollection?: boolean; folders?: StoredFolders | null } = {},
): TestRemovePlan {
  const deckIds = decks.filter(isTestDeck).map((d) => d.id);
  const gone = new Set(deckIds);
  // A lock on a reserved id goes with its test deck, or when that deck is gone already (an orphan).
  const present = new Set(decks.map((d) => d.id));
  const lockGone = (id: string) => gone.has(id) || (TEST_DECK_IDS.includes(id) && !present.has(id));
  const keptLocks = (locks?.locks ?? []).filter((l) => !lockGone(l.deckId));
  return {
    collection:
      opts.removeCollection !== false && isTestCollection(collection)
        ? { ...collection!, updatedAt: nowIso, catalogVersion: '', cards: {} }
        : null,
    deckIds,
    locks:
      locks && keptLocks.length !== locks.locks.length ? { ...locks, updatedAt: nowIso, locks: keptLocks } : null,
    folders: withoutTestFolders(opts.folders ?? null, nowIso),
  };
}
