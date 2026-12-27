import { computePlaces } from '../../core/copies/copies';
import type { PlacesInput } from '../../core/copies/types';
import type { Folder, StoredTags } from '../storage/records';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, NO_LOCKS, NO_TAGS, SHOWCASE, T0, ionDeck, ionFolders, lockedDecks, ownedIon } from '../deck-detail/copies-fixtures';
import type { CollectionTile, CollectionView } from './collection-view';
import {
  CARD_INBOX,
  MASTER,
  type PlaceNames,
  cardPlaceDetail,
  clampFolderName,
  copyKeyOf,
  deckBandOf,
  deckBandText,
  decksNeeding,
  deleteFolderText,
  duplicateWarning,
  folderTagLine,
  moveDestinations,
  moveSources,
  parsePlace,
  placeCountLine,
  placeParam,
  placeTiles,
  railRows,
  whereRows,
} from './places-view';

// SPEC-007 v0.20 section L data (ACs 46–50): Ion Arc OGN-012 ×3 and OGN-012a ×1; Main binder (Binder, used for decks)
// holds 2 OGN-012; Showcase (not used for decks) holds the OGN-012a; Jinx Aggro holds 1 OGN-012; Card Inbox empty.
const SEC_L = (): PlacesInput => ({
  collection: ownedIon(4),
  tags: NO_TAGS,
  folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
  decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } }), ionDeck(KENNEN, 'Kennen Tempo', 2)],
  locks: NO_LOCKS,
  catalog: ION_CATALOG,
});

// SPEC-015 AC 1's places: Card Inbox 1 OGN-012, Main binder 2 OGN-012, Showcase 1 OGN-012a, no deck holds any.
const AC1 = (extra: Partial<PlacesInput> = {}): PlacesInput => ({
  collection: ownedIon(4),
  tags: NO_TAGS,
  folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
  decks: [ionDeck(JINX, 'Jinx Aggro', 2), ionDeck(KENNEN, 'Kennen Tempo', 2)],
  locks: NO_LOCKS,
  catalog: ION_CATALOG,
  ...extra,
});

const tile = (entryId: string, count: number, order: number): CollectionTile => ({
  entryId,
  kind: 'printing',
  cardKey: ION,
  name: 'Ion Arc',
  printingId: entryId.slice(2),
  printingLabel: entryId === 'p:OGN-012a' ? 'OGN-012a Showcase' : 'OGN-012',
  details: null,
  count,
  excluded: false,
  thumbnailUrl: null,
  fullUrl: null,
  standIn: false,
  order,
});
const VIEW = { tiles: [tile('p:OGN-012', 3, 0), tile('p:OGN-012a', 1, 1)], totals: { copies: 4, cards: 1 } } as unknown as CollectionView;

function names(input: PlacesInput, locked: string[] = []): PlaceNames {
  return {
    folders: input.folders.folders,
    decks: [...input.decks],
    locked: new Set(locked),
    tags: input.tags,
    printingLabel: (_k, ck) => (ck === 'OGN-012a' ? 'OGN-012a Showcase' : ck),
  };
}

const COLLECTOR: StoredTags = {
  schemaVersion: 3,
  updatedAt: T0,
  tags: [{ id: 't_coll01', label: 'Collector', key: 'collector', colour: null, excludeFromDecks: true, createdAt: T0 }],
  assignments: { 'p:OGN-012a': ['t_coll01'] },
};

describe('H-723 Collection places view (SPEC-007 COLL-112…117, SPEC-015 COPY-009…076)', () => {
  it('SPEC-007 AC 46 / COLL-112 / COPY-075 / COPY-009 (c): rail lists Master 4, Card Inbox 0, In decks 1, Main binder 2, Showcase 1 (not used for decks)', () => {
    const input = SEC_L();
    const rows = railRows(4, computePlaces(input), input.folders.folders);
    expect(rows.map((r) => [r.name, r.count, r.notForDecks])).toEqual([
      ['Master collection', 4, false],
      ['Card Inbox', 0, false],
      ['In decks', 1, false],
      ['Main binder', 2, false],
      ['Showcase', 1, true],
    ]);
    expect(rows[1].icon).toBe('inbox');
    expect(rows[4].label).toBe('Showcase, 1 copy, not used for decks');
  });

  it('SPEC-007 AC 115 / COLL-112 / COLL-010 (H-1465): copies of a card the card data doesn’t have are in no count, so the places add up to Master', () => {
    const input: PlacesInput = {
      ...SEC_L(),
      collection: { ...ownedIon(4), cards: { ...ownedIon(4).cards, 'new card': { quantity: 9, byPrinting: { 'NEW-001': 9 } } } },
      folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 }, 'new card': { 'NEW-001': 3 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
      decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 }, 'new card': { 'NEW-001': 2 } }), ionDeck(KENNEN, 'Kennen Tempo', 2)],
    };
    const places = computePlaces(input);
    expect(places.byCard['new card'].rows.map((r) => r.count).sort()).toEqual([2, 3, 4]);
    const counts = (rows: ReturnType<typeof railRows>) => rows.map((r) => r.count);
    const rows = railRows(4, places, input.folders.folders, undefined, [{ cardKey: 'new card', quantity: 9 }]);
    expect(counts(rows)).toEqual([4, 0, 1, 2, 1]);
    expect(rows[3].label).toBe('Main binder, 2 copies');
    expect(counts(railRows(4, places, input.folders.folders, undefined, [{ cardKey: 'not here', quantity: 1 }]))).toEqual([4, 4, 3, 5, 1]);
  });

  it("FRND-042 (H-833): a hidden folder's rail row is marked and its name says 'hidden from friends'", () => {
    const input = SEC_L();
    const rows = railRows(4, computePlaces(input), input.folders.folders, new Set([MAIN_BINDER]));
    const main = rows.find((r) => r.name === 'Main binder')!;
    expect([main.hidden, main.label]).toEqual([true, 'Main binder, 2 copies, hidden from friends']);
    expect(rows.find((r) => r.name === 'Showcase')!.hidden).toBe(false);
  });

  it('SPEC-007 AC 46 / COLL-112: `in=<id>` selects the folder; `in=nope` falls back to Master with one ignored value', () => {
    const folders = SEC_L().folders.folders;
    expect(parsePlace(MAIN_BINDER, folders)).toEqual({ place: { kind: 'folder', folderId: MAIN_BINDER }, ignored: 0 });
    expect(parsePlace('none', folders).place).toEqual({ kind: 'none' });
    expect(parsePlace('decks', folders).place).toEqual({ kind: 'decks' });
    expect(parsePlace('nope', folders)).toEqual({ place: MASTER, ignored: 1 });
    expect(parsePlace(null, folders)).toEqual({ place: MASTER, ignored: 0 });
    expect(placeParam({ kind: 'folder', folderId: MAIN_BINDER })).toBe(MAIN_BINDER);
    expect(placeParam(MASTER)).toBeNull();
  });

  it('COLL-119 / COPY-104: while the folders can\'t be read, only Master shows and any `in` is ignored', () => {
    expect(railRows(4, null, null).map((r) => r.name)).toEqual(['Master collection']);
    expect(parsePlace('none', null)).toEqual({ place: MASTER, ignored: 1 });
  });

  it('SPEC-007 AC 46 / COLL-115 / COPY-076: in Main binder one OGN-012 tile shows with ×2; the count line reads "2 copies of 1 card"', () => {
    const places = computePlaces(SEC_L());
    const tiles = placeTiles(VIEW, places, { kind: 'folder', folderId: MAIN_BINDER });
    expect(tiles.map((t) => [t.entryId, t.count])).toEqual([['p:OGN-012', 2]]);
    expect(placeCountLine(tiles)).toBe('2 copies of 1 card');
    expect(placeTiles(VIEW, places, MASTER)).toBe(VIEW.tiles);
    expect(placeTiles(VIEW, places, { kind: 'none' })).toEqual([]);
    expect(placeTiles(VIEW, places, { kind: 'decks' }).map((t) => [t.entryId, t.count])).toEqual([['p:OGN-012', 1]]);
  });

  it('SPEC-007 AC 47 / COLL-115: in Master the OGN-012 tile has the band "1 in Jinx Aggro"; OGN-012a has none', () => {
    const places = computePlaces(SEC_L());
    const deckNames = new Map([[JINX, 'Jinx Aggro'], [KENNEN, 'Kennen Tempo']]);
    const band = deckBandOf(places, deckNames, ION, copyKeyOf('p:OGN-012'));
    expect(deckBandText(band)).toBe('1 in Jinx Aggro');
    expect(deckBandOf(places, deckNames, ION, 'OGN-012a').copies).toBe(0);
    expect(deckBandText({ copies: 3, decks: ['A', 'B'] })).toBe('3 in 2 decks');
  });

  it('SPEC-007 AC 48 / COLL-116 / COPY-070: "Where your copies are" lists Main binder 2, Showcase 1, Jinx Aggro 1 (a link), each with Move', () => {
    const input = SEC_L();
    const rows = whereRows(computePlaces(input), ION, names(input));
    expect(rows.map((r) => [r.name, r.count, r.deckId, r.canMove])).toEqual([
      ['Main binder', 2, null, true],
      ['Showcase', 1, null, true],
      ['Jinx Aggro', 1, JINX, true],
    ]);
  });

  it('SPEC-015 AC 1 / COPY-070: Card Inbox first; printing label only when a place holds several copy keys', () => {
    const input = AC1({ folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2, 'OGN-012a': 1 } } }) });
    const rows = whereRows(computePlaces(input), ION, names(input));
    expect(rows.map((r) => [r.name, r.printing, r.count])).toEqual([
      [CARD_INBOX, null, 1],
      ['Main binder', 'OGN-012', 2],
      ['Main binder', 'OGN-012a Showcase', 1],
    ]);
  });

  it('SPEC-015 AC 4 / COPY-022 / COPY-021: a locked deck row has no Move; the Move dialog lists Kennen "needs 1 more" and Jinx disabled "Locked, complete"', () => {
    const input: PlacesInput = {
      ...AC1(),
      folders: ionFolders({ [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
      decks: [ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 2 } }), ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { 'OGN-012': 1 } })],
      locks: lockedDecks(JINX),
    };
    const places = computePlaces(input);
    const n = names(input, [JINX]);
    const jinx = whereRows(places, ION, n).find((r) => r.deckId === JINX)!;
    expect([jinx.locked, jinx.canMove]).toEqual([true, false]);
    const dests = moveDestinations(places, n, { kind: 'folder', folderId: SHOWCASE }, [{ cardKey: ION, copyKey: 'OGN-012a' }]);
    expect(dests.map((d) => [d.name, d.note, d.disabled, d.cap])).toEqual([
      [CARD_INBOX, null, null, null],
      ['Main binder', null, null, null],
      ['Showcase', 'not used for decks', 'Here now', null],
      ['Kennen Tempo', 'needs 1 more', null, 1],
      ['Jinx Aggro', null, 'Locked, complete', null],
    ]);
    expect(moveSources(places, ION, n).map((s) => s.name)).toEqual(['Showcase', 'Kennen Tempo']);
  });

  it('SPEC-015 AC 5 / COPY-041 (a) / COPY-042: a tagged copy reads "Not used for decks: tagged Collector"; every deck is "Tagged Collector"', () => {
    const input = AC1({ tags: COLLECTOR, folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }, true) });
    const places = computePlaces(input);
    const show = whereRows(places, ION, names(input)).find((r) => r.name === 'Showcase')!;
    expect(show.excludedLine).toBe('Not used for decks: tagged Collector');
    const decks = moveDestinations(places, names(input), { kind: 'folder', folderId: SHOWCASE }, [{ cardKey: ION, copyKey: 'OGN-012a' }]).filter(
      (d) => d.place.kind === 'deck',
    );
    expect(decks.map((d) => d.disabled)).toEqual(['Tagged Collector', 'Tagged Collector']);
    // COPY-041 (b) / C11 (UI sweep 2026-12-13): the folder header's tag line and its button.
    const folder = input.folders.folders.find((f) => f.id === SHOWCASE)!;
    expect(folderTagLine(places, folder)).toEqual({ text: '1 copy excluded by a tag.', show: 'Show it' });
  });

  it('SPEC-007 AC 50 / COLL-117 / COPY-074: "Kennen Tempo, needs 2 more"; none → "None of your decks need more of this card."', () => {
    const input = SEC_L();
    const places = computePlaces(input);
    expect(decksNeeding(places, ION, input.decks).map((r) => r.text)).toEqual(['Kennen Tempo, needs 2 more']);
    const done = { ...input, decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })] };
    expect(decksNeeding(computePlaces(done), ION, done.decks)).toEqual([]);
  });

  it('SPEC-007 AC 49 / COLL-116 / COPY-071: in a folder "In this folder: 2 copies" with Move, Remove from folder, Delete from collection; Master "Delete from collection…"; In decks Move only', () => {
    const input = SEC_L();
    const places = computePlaces(input);
    const n = names(input);
    const inFolder = cardPlaceDetail(places, n, { kind: 'folder', folderId: MAIN_BINDER }, ION, 'OGN-012');
    expect([inFolder.lead, inFolder.canMove, inFolder.remove, inFolder.deleteLabel]).toEqual(['In this folder: 2 copies', true, 2, 'Delete from collection…']);
    const master = cardPlaceDetail(places, n, MASTER, ION, 'OGN-012');
    expect([master.lead, master.remove, master.deleteLabel]).toEqual([null, null, 'Delete from collection…']);
    const decks = cardPlaceDetail(places, n, { kind: 'decks' }, ION, 'OGN-012');
    expect([decks.lead, decks.remove, decks.deleteLabel]).toEqual([null, null, null]);
    const inbox = cardPlaceDetail(computePlaces(AC1()), names(AC1()), { kind: 'none' }, ION, 'OGN-012');
    expect([inbox.lead, inbox.remove, inbox.deleteLabel]).toEqual(['Card Inbox: 1 copy', null, 'Delete from collection…']);
  });

  it('SPEC-015 AC 16 / COPY-011 / COPY-010: "trade binder" warns of "Trade binder" (any case, Create stays enabled); 40 characters max', () => {
    const folders: Folder[] = [{ id: 'f_trade1', name: 'Trade binder', icon: 'binder', useForDecks: true, createdAt: T0, updatedAt: T0 }];
    expect(duplicateWarning('trade binder', folders)).toBe('You already have a folder called trade binder.');
    expect(duplicateWarning('trade binder', folders, 'f_trade1')).toBeNull(); // renaming itself
    expect(duplicateWarning('Bulk box', folders)).toBeNull();
    expect(clampFolderName('x'.repeat(41))).toEqual({ value: 'x'.repeat(40), cut: true });
    expect(clampFolderName('x'.repeat(40)).cut).toBe(false);
  });

  it('SPEC-015 AC 22 / COPY-009 (e): a new folder called "Card Inbox" warns too; the rail never uses the earlier name', () => {
    expect(duplicateWarning('card inbox', [])).toBe('You already have a folder called card inbox.');
    const input = SEC_L();
    const labels = railRows(4, computePlaces(input), input.folders.folders).map((r) => r.label).join(' ');
    expect(labels).not.toMatch(/Not in a folder/);
  });

  it('SPEC-015 AC 8 / COPY-015: "Delete Main binder? Its 2 copies move to Card Inbox." (empty: "Delete Main binder?")', () => {
    expect(deleteFolderText('Main binder', 2)).toBe('Delete Main binder? Its 2 copies move to Card Inbox.');
    expect(deleteFolderText('Main binder', 1)).toBe('Delete Main binder? Its 1 copy moves to Card Inbox.');
    expect(deleteFolderText('Main binder', 0)).toBe('Delete Main binder?');
  });
});
