import type { CollectionCatalogView, OwnershipCard, PlayableCard, Printing } from '../../core/decks/types';
import type { PlacesInput } from '../../core/copies/types';
import type { CopyCounts, DeckCard, Folder, StoredCollection, StoredDeckLocks, StoredFolders, StoredTags, UserDeck } from '../storage/records';

/**
 * Test data for H-722 (SPEC-015 acceptance-criteria example data, as in `core/copies/copies.spec.ts`): Ion Arc owned 4
 * = { OGN-012: 3, OGN-012a: 1 } (OGN-012a Showcase); folders Main binder (used for decks) then Showcase (not used);
 * decks Jinx Aggro and Kennen Tempo, each needing 2 Ion Arc. Tests only.
 */
export const ION = 'ion arc';
export const T0 = '2026-11-20T10:00:00.000Z';
export const T1 = '2026-11-21T10:00:00.000Z';
export const JINX = '00000000-0000-4000-8000-00000000000a';
export const KENNEN = '00000000-0000-4000-8000-00000000000b';
export const MAIN_BINDER = 'f_main01';
export const SHOWCASE = 'f_show01';

function printing(id: string, kind: Printing['variant']['kind']): Printing {
  return {
    printingId: id,
    cardKey: ION,
    setCode: 'OGN',
    collectorNumber: '12',
    publicCode: id,
    rarity: null,
    variant: { kind, label: kind === 'base' ? null : 'Showcase', evidence: null },
    art: { thumbnailUrl: null, fullUrl: null, artist: null },
  };
}
const ionCard: PlayableCard = {
  cardKey: ION,
  name: 'Ion Arc',
  type: 'Spell',
  category: 'spell',
  domains: null,
  isChampionUnit: null,
  championTag: null,
  isSignature: null,
  isPreview: null,
  stats: { energy: null, might: null, cost: null, power: null },
  keywords: [],
  tags: [],
  text: '',
  flavorText: null,
  printingIds: ['OGN-012', 'OGN-012a'],
  defaultPrintingId: 'OGN-012',
};
export const ION_CATALOG: CollectionCatalogView = {
  catalogVersion: 'test',
  sets: [],
  cards: { [ION]: ionCard },
  printings: { 'OGN-012': printing('OGN-012', 'base'), 'OGN-012a': printing('OGN-012a', 'showcase') },
};

export const ionEntry = (qty: number): DeckCard => ({ cardKey: ION, name: 'Ion Arc', qty });

export function ionDeck(id: string, name: string, qty: number, copies?: CopyCounts): UserDeck {
  return {
    schemaVersion: 1,
    id,
    name,
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt: T0,
    updatedAt: id === JINX ? T0 : T1, // Kennen updated after Jinx (Decks list order: Kennen first)
    catalogVersion: 'test',
    legend: null,
    champion: null,
    main: [ionEntry(qty)],
    sideboard: [],
    runes: [],
    battlefields: [],
    ...(copies ? { copies } : {}),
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

export const ownedIon = (n = 4): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: T0,
  catalogVersion: 'test',
  cards: { [ION]: { quantity: n, byPrinting: { 'OGN-012': n - 1, 'OGN-012a': 1 } } as StoredCollection['cards'][string] },
});
export const NO_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
export const NO_LOCKS: StoredDeckLocks = { schemaVersion: 3, updatedAt: '', locks: [] };
export const lockedDecks = (...ids: string[]): StoredDeckLocks => ({ schemaVersion: 3, updatedAt: T1, locks: ids.map((deckId) => ({ deckId, lockedAt: T1 })) });

export function ionFolders(placements: Record<string, CopyCounts>, showcaseForDecks = false): StoredFolders {
  return {
    schemaVersion: 1,
    updatedAt: T0,
    folders: [folder(MAIN_BINDER, 'Main binder', true, T0), folder(SHOWCASE, 'Showcase', showcaseForDecks, T1)],
    placements,
    copiesMigratedAt: T0,
  };
}

/**
 * SPEC-015 AC 3's state: Jinx holds 2 OGN-012, Kennen holds 1 OGN-012, Showcase 1 OGN-012a (not for decks), nothing
 * else (Card Inbox empty). SPEC-005 ACs 59–64 use it as "the data".
 */
export function ac3(extra: Partial<PlacesInput> = {}): PlacesInput {
  return {
    collection: ownedIon(),
    tags: NO_TAGS,
    folders: ionFolders({ [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
    decks: [ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 2 } }), ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { 'OGN-012': 1 } })],
    locks: NO_LOCKS,
    catalog: ION_CATALOG,
    ...extra,
  };
}

/** The `OwnershipCard` fields `deckCardCopies` reads (the printing codes of the owned rows). */
export const ionOwnershipCard = (): OwnershipCard =>
  ({
    cardKey: ION,
    name: 'Ion Arc',
    printingsOwned: [
      { kind: 'printing', printingId: 'OGN-012', printingCode: 'OGN-012', variantLabel: null, count: 3, excludedByTagIds: [], excludedByTagNames: [] },
      { kind: 'printing', printingId: 'OGN-012a', printingCode: 'OGN-012a', variantLabel: 'Showcase', count: 1, excludedByTagIds: [], excludedByTagNames: [] },
    ],
    excludedPrintings: [],
  }) as unknown as OwnershipCard;
