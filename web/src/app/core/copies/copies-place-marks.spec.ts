/**
 * SPEC-015 Physical Copies and Folders 0.10 COPY-108 (marks per place) and COPY-109 (placing marks: the one-time
 * migration and the repair), ACs 34 to 39 (H-1521). RJ 2026-12-14, chat: "B. Track where the foils are"; promo per
 * place, the shapes, the orders and the silent repair are *default, proposed* (Open question 30). Fury Rune alt art
 * `OGN-007a/298` is a live printing of fixture F1; Ion Arc is the SPEC-015 example data (`copies-fixtures`).
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import type { CardKey, CollectionCard, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import {
  ION,
  ION_CATALOG,
  JINX,
  KENNEN,
  MAIN_BINDER,
  NO_LOCKS,
  NO_TAGS,
  SHOWCASE,
  T0,
  ionDeck,
  ionFolders,
  lockedDecks,
} from '../../shared/deck-detail/copies-fixtures';
import { fixtureF1 } from '../../shared/import/testing/fixture-f1';
import { Copies, repairAfterPull } from './copies.service';
import { NONE, applyMoves, autoFill, computePlaces, deckPlace, folderPlace, planImportFill, planUndo, reversePlaced } from './copies';
import { placeMarks, placeMarksStored } from './place-marks';
import { repairStored } from './removal';
import type { PlacesInput } from './types';

const FURY = 'fury rune';
const P = 'OGN-007a/298';
const FURY_AGGRO = '00000000-0000-4000-8000-0000000000f1';
const AT = '2026-12-14T12:00:00.000Z';

const collection = (cards: Record<CardKey, CollectionCard>): StoredCollection => ({ schemaVersion: 1, updatedAt: AT, catalogVersion: 'x', cards });
const furyDeck = (need: number, copies?: UserDeck['copies'], copyMarks?: UserDeck['copyMarks']): UserDeck => ({
  ...ionDeck(FURY_AGGRO, 'Fury Aggro', need, copies),
  main: [{ cardKey: FURY, name: 'Fury Rune', qty: need }],
  ...(copyMarks ? { copyMarks } : {}),
});
const withMarks = (f: StoredFolders, placementMarks: StoredFolders['placementMarks']): StoredFolders => ({ ...f, placementMarks });

// ---------------------------------------------------------------------------------------------------------------
// The service, on browser stores
// ---------------------------------------------------------------------------------------------------------------

let stores: BrowserStores;

async function setup(cards: Record<CardKey, CollectionCard>, decks: UserDeck[] = [], folders: StoredFolders = ionFolders({})): Promise<Copies> {
  const backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.parse(AT), changed: () => undefined, readOnly: () => false });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: fixtureF1() }),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  await stores.collection.save(collection(cards));
  await stores.folders.save(folders);
  for (const d of decks) await stores.decks.create(d);
  const c = TestBed.inject(Copies);
  c.now = () => AT;
  return c;
}

const card = async () => (await stores.collection.load())!.cards[FURY];
const folders = async () => (await stores.folders.load())!;
const fury = async () => (await stores.decks.get(FURY_AGGRO))!;

const AC34 = { [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } } };

describe('SPEC-015 0.10 AC 34: a move and a fill keep each copy\'s mark (COPY-108 (a), (c), (d), (e); H-1521)', () => {
  it('AC 34: the foil copy moved to Main binder is recorded there; Fury Aggro takes the 2 unmarked copies (no copyMarks); deleting the binder copy deletes the foil one', async () => {
    const copies = await setup(AC34, [furyDeck(2)]);
    // The Move dialog's Printing option "OGN-007a Alt art Foil" (COPY-108 (c)).
    const moved = await copies.move([{ cardKey: FURY, copyKey: P, mark: 'f', count: 1, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    expect(moved).not.toBe('unavailable');
    expect(await copies.fill(FURY_AGGRO)).not.toBe('unavailable');
    const f = await folders();
    expect(f.placements[MAIN_BINDER]).toEqual({ [FURY]: { [P]: 1 } });
    expect(f.placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect((await fury()).copies).toEqual({ [FURY]: { [P]: 2 } });
    expect((await fury()).copyMarks).toBeUndefined();
    expect(await card()).toStrictEqual({ quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } });
    // Card Inbox holds none.
    const input = (await copies.input())!;
    expect(computePlaces(input).byCard[FURY].rows.filter((r) => r.place.kind === 'none')).toEqual([]);

    // COPY-073 From Main binder: the only copy there is the foil one.
    expect(await copies.deleteFromCollection(FURY, P, 1, folderPlace(MAIN_BINDER))).toEqual({ count: 1, marks: { f: 1 } });
    expect(await card()).toStrictEqual({ quantity: 2, byPrinting: { [P]: 2 } });
    const after = await folders();
    expect(after.placements[MAIN_BINDER]).toBeUndefined();
    expect(after.placementMarks).toBeUndefined();
    expect((await fury()).copies).toEqual({ [FURY]: { [P]: 2 } });
  });

  it('COPY-108 (c): a move of one kind is capped at that kind in From; a move with no kind takes unmarked first; the move\'s Undo puts the same kinds back', async () => {
    const copies = await setup(AC34);
    const r = await copies.move([{ cardKey: FURY, copyKey: P, mark: 'f', count: 3, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    if (r === 'unavailable') throw new Error('unavailable');
    expect(r.moves).toEqual([{ cardKey: FURY, copyKey: P, mark: 'f', count: 1, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    const r2 = await copies.move([{ cardKey: FURY, copyKey: P, count: 2, from: folderPlace(MAIN_BINDER), to: folderPlace(SHOWCASE) }]);
    if (r2 === 'unavailable') throw new Error('unavailable');
    expect(r2.moves).toEqual([{ cardKey: FURY, copyKey: P, mark: 'f', count: 1, from: folderPlace(MAIN_BINDER), to: folderPlace(SHOWCASE) }]);
    expect((await folders()).placementMarks).toEqual({ [SHOWCASE]: { [FURY]: { [P]: { f: 1 } } } });
    await copies.undo(r2.moves);
    expect((await folders()).placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    // A plain move out of Card Inbox takes its 2 unmarked copies first.
    const r3 = await copies.move([{ cardKey: FURY, copyKey: P, count: 2, from: NONE, to: folderPlace(SHOWCASE) }]);
    if (r3 === 'unavailable') throw new Error('unavailable');
    expect(r3.moves).toEqual([{ cardKey: FURY, copyKey: P, mark: 'n', count: 2, from: NONE, to: folderPlace(SHOWCASE) }]);
  });

  it('COPY-108 (c) / COPY-015: a folder delete sends its copies to Card Inbox with their kinds; its Undo puts back the same kinds', async () => {
    const copies = await setup(AC34, [], withMarks(ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 2 } } }), { [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } }));
    const snap = await copies.deleteFolder(MAIN_BINDER);
    expect(snap!.marks).toEqual({ [FURY]: { [P]: { f: 1 } } });
    expect((await folders()).placementMarks).toBeUndefined();
    const inbox = computePlaces((await copies.input())!).byCard[FURY].rows.find((r) => r.place.kind === 'none')!;
    expect([inbox.count, inbox.marks]).toEqual([3, { f: 1 }]);
    expect(await copies.restoreFolder(snap!)).toEqual({ partial: false });
    const f = await folders();
    expect(f.placements[MAIN_BINDER]).toEqual({ [FURY]: { [P]: 2 } });
    expect(f.placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect(await card()).toStrictEqual(AC34[FURY]);
  });
});

describe('SPEC-003 0.35 AC 76 / IMP-083 (h): moves change no mark (SPEC-015 COPY-108 (c), (d); H-1535)', () => {
  // AC 75's first collection: 3 OGN-007a, 1 foil, all in Card Inbox; a folder Main binder; a deck that needs 1 Fury Rune.
  it('SPEC-003 AC 76 / IMP-083 (h): the default Move pick moves 2 unmarked copies to Main binder; Main binder records no marks; the collection record is byte-for-byte unchanged', async () => {
    const copies = await setup(AC34);
    const before = JSON.stringify((await stores.collection.load())!);
    const collectionSaves = vi.spyOn(stores.collection, 'save');
    const r = await copies.move([{ cardKey: FURY, copyKey: P, count: 2, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    if (r === 'unavailable') throw new Error('unavailable');
    expect(r.moves).toEqual([{ cardKey: FURY, copyKey: P, mark: 'n', count: 2, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    const f = await folders();
    expect(f.placements[MAIN_BINDER]).toEqual({ [FURY]: { [P]: 2 } });
    expect(f.placementMarks).toBeUndefined();
    // Card Inbox keeps the foil copy.
    const inbox = computePlaces((await copies.input())!).byCard[FURY].rows.find((row) => row.place.kind === 'none')!;
    expect([inbox.count, inbox.marks]).toEqual([1, { f: 1 }]);
    expect(JSON.stringify((await stores.collection.load())!)).toBe(before);
    expect(collectionSaves).not.toHaveBeenCalled();
  });

  it('SPEC-003 AC 76 / IMP-083 (h): the deck that needs 1 takes 1 unmarked copy from Card Inbox first and records no copyMarks; Card Inbox keeps the foil copy; the collection record is byte-for-byte unchanged', async () => {
    const copies = await setup(AC34, [furyDeck(1)]);
    const before = JSON.stringify((await stores.collection.load())!);
    const filled = await copies.fill(FURY_AGGRO);
    if (filled === 'unavailable') throw new Error('unavailable');
    expect(filled.moves).toEqual([{ cardKey: FURY, copyKey: P, mark: 'n', count: 1, from: NONE, to: deckPlace(FURY_AGGRO) }]);
    expect((await fury()).copies).toEqual({ [FURY]: { [P]: 1 } });
    expect((await fury()).copyMarks).toBeUndefined();
    const inbox = computePlaces((await copies.input())!).byCard[FURY].rows.find((row) => row.place.kind === 'none')!;
    expect([inbox.count, inbox.marks]).toEqual([2, { f: 1 }]);
    expect(JSON.stringify((await stores.collection.load())!)).toBe(before);
  });

  it('SPEC-003 AC 76 / IMP-083 (h): moving the foil copy to Main binder instead adds placementMarks {"<Main binder id>": {"fury rune": {OGN-007a/298: {f: 1}}}}; the collection record is still unchanged', async () => {
    const copies = await setup(AC34);
    const before = JSON.stringify((await stores.collection.load())!);
    const r = await copies.move([{ cardKey: FURY, copyKey: P, mark: 'f', count: 1, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    if (r === 'unavailable') throw new Error('unavailable');
    const f = await folders();
    expect(f.placements[MAIN_BINDER]).toEqual({ [FURY]: { [P]: 1 } });
    expect(f.placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect(JSON.stringify((await stores.collection.load())!)).toBe(before);
  });
});

describe('SPEC-015 0.10 AC 36: take unmarked first, release marked first (COPY-108 (d); H-1521)', () => {
  const ION_3 = (marks?: CollectionCard['marks']): StoredCollection => collection({ [ION]: { quantity: 2, byPrinting: { 'OGN-012': 2 }, ...(marks ? { marks } : {}) } });
  const input = (over: Partial<PlacesInput>): PlacesInput => ({
    collection: ION_3({ 'OGN-012': { f: 1 } }),
    tags: NO_TAGS,
    folders: ionFolders({}),
    decks: [],
    locks: NO_LOCKS,
    catalog: ION_CATALOG,
    ...over,
  });

  it('AC 36: Card Inbox holds 2 OGN-012 (1 foil); Kennen Tempo needs 1: it takes the unmarked copy, the foil stays in Card Inbox', () => {
    const i = input({ decks: [ionDeck(KENNEN, 'Kennen Tempo', 1)] });
    const r = autoFill(i, KENNEN);
    expect(r.moves).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: NONE, to: deckPlace(KENNEN) }]);
    const applied = applyMoves({ folders: i.folders, decks: i.decks, collection: i.collection }, r.moves, AT);
    expect(applied.decks[0].copies).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(applied.decks[0].copyMarks).toBeUndefined();
  });

  it('AC 36: Kennen Tempo holds 2 OGN-012, 1 foil, and is edited to 1: the foil copy goes back to Card Inbox; the notice\'s Undo puts it back', () => {
    const kennen = { ...ionDeck(KENNEN, 'Kennen Tempo', 1, { [ION]: { 'OGN-012': 2 } }), copyMarks: { [ION]: { 'OGN-012': { f: 1 } } } };
    const i = input({ decks: [kennen] });
    const r = autoFill(i, KENNEN);
    expect(r.moves).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'f', count: 1, from: deckPlace(KENNEN), to: NONE }]);
    const applied = applyMoves({ folders: i.folders, decks: i.decks, collection: i.collection }, r.moves, AT);
    const released = applied.decks[0];
    expect(released.copies).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(released.copyMarks).toBeUndefined();
    // Undo (COPY-035): the foil copy comes back into the deck.
    const undo = planUndo({ ...i, decks: [released] }, r.moves);
    expect(undo).toEqual({ moves: [{ cardKey: ION, copyKey: 'OGN-012', mark: 'f', count: 1, from: NONE, to: deckPlace(KENNEN) }], partial: false });
    const back = applyMoves({ folders: i.folders, decks: [released], collection: i.collection }, undo.moves, AT).decks[0];
    expect(back.copies).toEqual({ [ION]: { 'OGN-012': 2 } });
    expect(back.copyMarks).toEqual({ [ION]: { 'OGN-012': { f: 1 } } });
  });

  it('COPY-108 (d) / COPY-067: an import fill takes unmarked copies first, Card Inbox then Main binder, each place unmarked first', () => {
    const i = input({
      collection: collection({ [ION]: { quantity: 4, byPrinting: { 'OGN-012': 4 }, marks: { 'OGN-012': { f: 2 } } } }),
      folders: withMarks(ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } } }), { [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } }),
      decks: [ionDeck(KENNEN, 'Kennen Tempo', 3)],
    });
    const plan = planImportFill(i, new Set([ION]));
    expect(plan.decks[0].moves).toEqual([
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: NONE, to: deckPlace(KENNEN) },
      { cardKey: ION, copyKey: 'OGN-012', mark: 'f', count: 1, from: NONE, to: deckPlace(KENNEN) },
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: folderPlace(MAIN_BINDER), to: deckPlace(KENNEN) },
    ]);
  });

  it('COPY-108 (d), (h): decks ignore marks for need, held and missing', () => {
    const kennen = { ...ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { 'OGN-012': 2 } }), copyMarks: { [ION]: { 'OGN-012': { f: 2 } } } };
    const v = computePlaces(input({ collection: ION_3({ 'OGN-012': { f: 2 } }), decks: [kennen] }));
    const h = v.byDeck[KENNEN].cards[ION];
    expect([h.need, h.held, h.missing, v.byDeck[KENNEN].complete]).toEqual([2, 2, 0, true]);
    expect(v.byCard[ION].rows).toEqual([
      { place: deckPlace(KENNEN), copyKey: 'OGN-012', count: 2, marks: { f: 2 }, excluded: false, excludedByTagIds: [] },
    ]);
  });
});

describe('SPEC-015 0.10 AC 35 (place data): every place\'s marks add up to Master\'s (COPY-075, COPY-108 (a); H-1521)', () => {
  it('AC 35: Card Inbox holds the foil OGN-012, Jinx Aggro 2 unmarked, Main binder 1 OGN-012a; moving 1 OGN-012 from Jinx Aggro to Card Inbox keeps Master unchanged', () => {
    const i: PlacesInput = {
      collection: collection({ [ION]: { quantity: 4, byPrinting: { 'OGN-012': 3, 'OGN-012a': 1 }, marks: { 'OGN-012': { f: 1 } } } }),
      tags: NO_TAGS,
      folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012a': 1 } } }),
      decks: [ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 2 } })],
      locks: NO_LOCKS,
      catalog: ION_CATALOG,
    };
    const rows = (x: PlacesInput) => computePlaces(x).byCard[ION].rows.map((r) => [r.place.kind, r.copyKey, r.count, r.marks ?? null]);
    expect(rows(i)).toEqual([
      ['none', 'OGN-012', 1, { f: 1 }],
      ['folder', 'OGN-012a', 1, null],
      ['deck', 'OGN-012', 2, null],
    ]);
    const moved = applyMoves({ folders: i.folders, decks: i.decks, collection: i.collection }, [{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: NONE }], AT);
    expect(moved.moves[0].mark).toBe('n');
    expect(rows({ ...i, decks: moved.decks })).toEqual([
      ['none', 'OGN-012', 2, { f: 1 }],
      ['folder', 'OGN-012a', 1, null],
      ['deck', 'OGN-012', 1, null],
    ]);
  });
});

describe('SPEC-015 0.10 AC 37 / AC 38: COPY-109 placing marks, the migration and the repair (H-1521)', () => {
  const ac37 = (inbox: boolean): PlacesInput => ({
    collection: collection({ [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } } }),
    tags: NO_TAGS,
    folders: ionFolders(inbox ? {} : { [MAIN_BINDER]: { [FURY]: { [P]: 1 } } }),
    decks: [furyDeck(2, { [FURY]: { [P]: 2 } })],
    locks: NO_LOCKS,
    catalog: null,
  });

  it('AC 37: Main binder holds 1 and Fury Aggro 2, none marked: Main binder\'s copy becomes the foil one; no copy moves; a second run changes nothing', () => {
    const i = ac37(false);
    expect(placeMarks(i).relabels).toEqual([{ cardKey: FURY, copyKey: P, place: folderPlace(MAIN_BINDER), from: 'n', to: 'f', count: 1 }]);
    const r = placeMarksStored({ collection: i.collection, folders: i.folders, decks: i.decks })!;
    expect(r.folders!.placements).toEqual(i.folders.placements); // no copy moves
    expect(r.folders!.placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect(r.decks).toEqual([]); // Fury Aggro gets no copyMarks
    expect(placeMarksStored({ collection: i.collection, folders: r.folders, decks: i.decks })).toBeNull();
  });

  it('AC 37: when 1 of the 3 copies is in Card Inbox, the foil copy is Card Inbox\'s and nothing is written', () => {
    const i = { ...ac37(true), decks: [furyDeck(2, { [FURY]: { [P]: 2 } })] };
    expect(placeMarks(i).relabels).toEqual([]);
    expect(placeMarksStored({ collection: i.collection, folders: i.folders, decks: i.decks })).toBeNull();
  });

  it('AC 37 (service): the first load writes the folders record once, moves no copy and shows no notice; the next load writes nothing (as a relabel, never a user save: SYNC-189)', async () => {
    const copies = await setup(AC34, [furyDeck(2, { [FURY]: { [P]: 2 } })], ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 1 } } }));
    const open = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    const saves = vi.spyOn(stores.raw.folders, 'save');
    const userSaves = vi.spyOn(stores.folders, 'save');
    const updates = vi.spyOn(stores.decks, 'update');
    const puts = vi.spyOn(stores.raw.decks, 'put');
    await copies.settle();
    expect(saves).toHaveBeenCalledTimes(1);
    expect(userSaves).not.toHaveBeenCalled();
    expect(updates).not.toHaveBeenCalled();
    expect(puts).not.toHaveBeenCalled(); // Fury Aggro gets no mark
    expect((await folders()).placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect((await folders()).placements).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: 1 } } });
    await copies.settle();
    expect(saves).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it('AC 38: after a Replace that drops the marks, Main binder keeps its copy and its placementMarks entry is removed (relabelled unmarked)', () => {
    const i = ac37(false);
    const migrated = placeMarksStored({ collection: i.collection, folders: i.folders, decks: i.decks })!.folders!;
    const replaced = collection({ [FURY]: { quantity: 3, byPrinting: { [P]: 3 } } }); // IMP-083 (f): the import has no marks
    expect(placeMarks({ collection: replaced, folders: migrated, decks: i.decks }).relabels).toEqual([
      { cardKey: FURY, copyKey: P, place: folderPlace(MAIN_BINDER), from: 'f', to: 'n', count: 1 },
    ]);
    const r = placeMarksStored({ collection: replaced, folders: migrated, decks: i.decks })!;
    expect(r.folders!.placements[MAIN_BINDER]).toEqual({ [FURY]: { [P]: 1 } });
    expect(r.folders!.placementMarks).toBeUndefined();
  });

  it('COPY-109 (a): fixture account with marked copies in Card Inbox, folders and decks: mark order is folders in folder order, then decks in Decks list order (locked decks too), kinds f, p, fp', () => {
    // Ion Arc OGN-012 ×6: f 2, p 1, fp 1; Card Inbox 1, Main binder 1, Showcase 1, Kennen Tempo (locked) 2, Jinx Aggro 1.
    const i: PlacesInput = {
      collection: collection({ [ION]: { quantity: 6, byPrinting: { 'OGN-012': 6 }, marks: { 'OGN-012': { f: 2, p: 1, fp: 1 } } } }),
      tags: NO_TAGS,
      folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } }, [SHOWCASE]: { [ION]: { 'OGN-012': 1 } } }),
      decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } }), ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { 'OGN-012': 2 } })],
      locks: lockedDecks(KENNEN),
      catalog: ION_CATALOG,
    };
    // Card Inbox holds 1 copy and 4 marked ones: 3 must be placed (f, f, p in that order; fp stays in Card Inbox's 1).
    expect(placeMarks(i).relabels).toEqual([
      { cardKey: ION, copyKey: 'OGN-012', place: folderPlace(MAIN_BINDER), from: 'n', to: 'f', count: 1 },
      { cardKey: ION, copyKey: 'OGN-012', place: folderPlace(SHOWCASE), from: 'n', to: 'f', count: 1 },
      { cardKey: ION, copyKey: 'OGN-012', place: deckPlace(KENNEN), from: 'n', to: 'p', count: 1 },
    ]);
    const r = placeMarksStored({ collection: i.collection, folders: i.folders, decks: i.decks })!;
    expect(r.folders!.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } }, [SHOWCASE]: { [ION]: { 'OGN-012': { f: 1 } } } });
    expect(r.decks.map((d) => [d.id, d.copyMarks, d.copiesUpdatedAt, d.updatedAt])).toEqual([[KENNEN, { [ION]: { 'OGN-012': { p: 1 } } }, undefined, ionDeck(KENNEN, '', 0).updatedAt]]); // no new change time (v0.11)
    // Every place adds up: Card Inbox keeps 1 copy, the fp one.
    const inbox = computePlaces({ ...i, folders: r.folders!, decks: [i.decks[0], r.decks[0]] }).byCard[ION].rows.find((x) => x.place.kind === 'none')!;
    expect([inbox.count, inbox.marks]).toEqual([1, { fp: 1 }]);
  });

  it('COPY-109 step 1: a place recording more marked copies than the collection owns is relabelled unmarked, folders first', () => {
    const i: PlacesInput = {
      collection: collection({ [ION]: { quantity: 3, byPrinting: { 'OGN-012': 3 }, marks: { 'OGN-012': { f: 1 } } } }),
      tags: NO_TAGS,
      folders: withMarks(ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }), { [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } }),
      decks: [{ ...ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 2 } }), copyMarks: { [ION]: { 'OGN-012': { f: 1, p: 1 } } } }],
      locks: NO_LOCKS,
      catalog: ION_CATALOG,
    };
    expect(placeMarks(i).relabels).toEqual([
      { cardKey: ION, copyKey: 'OGN-012', place: folderPlace(MAIN_BINDER), from: 'f', to: 'n', count: 1 },
      { cardKey: ION, copyKey: 'OGN-012', place: deckPlace(JINX), from: 'p', to: 'n', count: 1 },
    ]);
  });

  it('COPY-109 (b) after a pull: repairAfterPull places the marks silently (no notice) and returns them as relabels, not as a change of its own (SYNC-189)', () => {
    const i = ac37(false);
    const out = repairAfterPull({ collection: i.collection, folders: i.folders, decks: i.decks, locks: NO_LOCKS }, AT)!;
    expect(out.folders).toBeUndefined();
    expect(out.decks ?? []).toEqual([]);
    expect(out.relabels!.folders).toEqual({ ...i.folders, placementMarks: { [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } } }); // updatedAt as it was
    expect(out.notice).toBeUndefined();
    expect(repairAfterPull({ collection: i.collection, folders: out.relabels!.folders!, decks: i.decks, locks: NO_LOCKS }, AT)).toBeNull();
  });

  it('COPY-108 (f) / COPY-065: the repair takes unmarked copies first from each place; COPY-109 then leaves the marks in line', () => {
    // Owned 1 (foil) but Main binder records 2 (1 foil): the repair removes the unmarked one.
    const i = {
      collection: collection({ [ION]: { quantity: 1, byPrinting: { 'OGN-012': 1 }, marks: { 'OGN-012': { f: 1 } } } }),
      folders: withMarks(ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } } }), { [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } }),
      decks: [] as UserDeck[],
      locks: NO_LOCKS,
    };
    const r = repairStored({ ...i, now: AT })!;
    expect(r.folders!.placements[MAIN_BINDER]).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(r.folders!.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } });
    expect(placeMarksStored({ collection: i.collection, folders: r.folders, decks: [] })).toBeNull();
  });

  it('COPY-108 (g): added marked copies (an import, a trade) land in Card Inbox: no place is written', () => {
    const i = ac37(false);
    const migrated = placeMarksStored({ collection: i.collection, folders: i.folders, decks: i.decks })!.folders!;
    const added = collection({ [FURY]: { quantity: 5, byPrinting: { [P]: 5 }, marks: { [P]: { f: 3 } } } });
    expect(placeMarks({ collection: added, folders: migrated, decks: i.decks }).relabels).toEqual([]);
    const inbox = computePlaces({ ...i, collection: added, folders: migrated }).byCard[FURY].rows.find((x) => x.place.kind === 'none')!;
    expect([inbox.count, inbox.marks]).toEqual([2, { f: 2 }]);
  });

  it('COPY-108 (f): a deck delete frees its copies to Card Inbox with their kinds (its copyMarks leave with it)', () => {
    const deck = furyDeck(2, { [FURY]: { [P]: 2 } }, { [FURY]: { [P]: { f: 1 } } });
    const i = { ...ac37(true), decks: [deck] };
    expect(placeMarks(i).relabels).toEqual([]);
    const inbox = computePlaces({ ...i, decks: [] }).byCard[FURY].rows.find((x) => x.place.kind === 'none')!;
    expect([inbox.count, inbox.marks]).toEqual([3, { f: 1 }]);
  });
});

describe('SPEC-015 0.10 AC 39: Delete from a place takes that place\'s copies (COPY-108 (e); IMP-083 (g2); H-1521)', () => {
  it('AC 39: Main binder 2 (1 foil), Card Inbox 1 foil: deleting from the unmarked tile leaves the foil; deleting from the FOIL tile lowers marks; Card Inbox keeps its foil copy', async () => {
    const copies = await setup(
      { [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 2 } } } },
      [],
      withMarks(ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 2 } } }), { [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } }),
    );
    expect(await copies.deleteFromCollection(FURY, P, 1, folderPlace(MAIN_BINDER), 'n')).toEqual({ count: 1, marks: {} });
    expect((await folders()).placements[MAIN_BINDER]).toEqual({ [FURY]: { [P]: 1 } });
    expect((await folders()).placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect((await card()).marks).toEqual({ [P]: { f: 2 } });

    expect(await copies.deleteFromCollection(FURY, P, 1, folderPlace(MAIN_BINDER), 'f')).toEqual({ count: 1, marks: { f: 1 } });
    expect(await card()).toStrictEqual({ quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { f: 1 } } });
    expect((await folders()).placements[MAIN_BINDER]).toBeUndefined();
    const inbox = computePlaces((await copies.input())!).byCard[FURY].rows.find((r) => r.place.kind === 'none')!;
    expect([inbox.count, inbox.marks]).toEqual([1, { f: 1 }]);
  });

  it('COPY-108 (e): a FOIL-tile delete with no foil copy in that place deletes nothing; its Undo puts the copy back in the same place with its kind', async () => {
    const copies = await setup(AC34, [], ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 1 } } }));
    expect(await copies.deleteFromCollection(FURY, P, 1, folderPlace(MAIN_BINDER), 'f')).toEqual({ count: 0, marks: {} });
    // Card Inbox: 2 copies, 1 foil. Delete from the FOIL tile there, then Undo.
    const r = await copies.deleteFromCollection(FURY, P, 1, NONE, 'f');
    expect(r).toEqual({ count: 1, marks: { f: 1 } });
    expect(await card()).toStrictEqual({ quantity: 2, byPrinting: { [P]: 2 } });
    await copies.undoDelete(FURY, P, 1, NONE, { f: 1 });
    expect(await card()).toStrictEqual(AC34[FURY]);
    // From a folder: the Undo puts the foil copy back into that folder.
    await stores.folders.save(withMarks(ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 1 } } }), { [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } }));
    const d = await copies.deleteFromCollection(FURY, P, 1, folderPlace(MAIN_BINDER));
    expect(d).toEqual({ count: 1, marks: { f: 1 } });
    await copies.undoDelete(FURY, P, 1, folderPlace(MAIN_BINDER), { f: 1 });
    expect((await folders()).placementMarks).toEqual({ [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } });
    expect(await card()).toStrictEqual(AC34[FURY]);
  });

  it('COPY-024 (b) / COPY-108 (e): Select mode\'s Remove from collection on a mark tile in a deck takes that kind and lowers the deck\'s copyMarks', async () => {
    const copies = await setup(
      { [FURY]: { quantity: 2, byPrinting: { [P]: 2 }, marks: { [P]: { f: 1 } } } },
      [furyDeck(2, { [FURY]: { [P]: 2 } }, { [FURY]: { [P]: { f: 1 } } })],
    );
    const r = await copies.deleteAcross([{ cardKey: FURY, copyKey: P, mark: 'f', count: 1, from: deckPlace(FURY_AGGRO), to: NONE }]);
    expect(r).toEqual({ count: 1, removed: [{ cardKey: FURY, ck: P, count: 1 }] });
    expect(await card()).toStrictEqual({ quantity: 1, byPrinting: { [P]: 1 } });
    expect((await fury()).copies).toEqual({ [FURY]: { [P]: 1 } });
    expect((await fury()).copyMarks).toBeUndefined();
  });
});

describe('COPY-064 / COPY-108 (c): undoing moves whose copies were marked since', () => {
  const PI = 'OGN-012';
  const toJinx = (mark: 'n' | 'f', count: number) => ({ cardKey: ION, copyKey: PI, mark, count, from: folderPlace(MAIN_BINDER), to: deckPlace(JINX) });
  const jinxWith = (n: number, foil: number): PlacesInput => ({
    collection: collection({ [ION]: { quantity: n, byPrinting: { [PI]: n }, marks: { [PI]: { f: foil } } } }),
    tags: NO_TAGS,
    folders: ionFolders({}),
    decks: [{ ...ionDeck(JINX, 'Jinx Aggro', n, { [ION]: { [PI]: n } }), copyMarks: { [ION]: { [PI]: { f: foil } } } }],
    locks: NO_LOCKS,
    catalog: ION_CATALOG,
  });

  it('SPEC-015 AC 48 / COPY-064: a copy marked foil since goes back too, still foil', () => {
    const i = jinxWith(2, 1);
    const back = reversePlaced(i, [toJinx('n', 2)]);
    const after = applyMoves({ folders: i.folders, decks: i.decks, collection: i.collection }, back, AT);
    expect(after.decks[0].copies).toBeUndefined();
    expect(after.folders!.placements).toEqual({ [MAIN_BINDER]: { [ION]: { [PI]: 2 } } });
    expect(after.folders!.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { [PI]: { f: 1 } } } });
  });

  it('COPY-108 (c): with no mark changed, the foil copy that was moved goes back, not the unmarked one the deck had', () => {
    const i = jinxWith(2, 1);
    expect(reversePlaced(i, [toJinx('f', 1)])).toEqual([{ ...toJinx('f', 1), from: deckPlace(JINX), to: folderPlace(MAIN_BINDER) }]);
  });
});

describe('COPY-108 (a) data shape (H-1521)', () => {
  it('applyMoves writes placementMarks and copyMarks only when a marked copy is there (never {}), and stamps a deck copiesUpdatedAt only', () => {
    const i: PlacesInput = {
      collection: collection({ [ION]: { quantity: 2, byPrinting: { 'OGN-012': 2 }, marks: { 'OGN-012': { p: 1 } } } }),
      tags: NO_TAGS,
      folders: ionFolders({}),
      decks: [ionDeck(JINX, 'Jinx Aggro', 2)],
      locks: NO_LOCKS,
      catalog: ION_CATALOG,
    };
    const a = applyMoves({ folders: i.folders, decks: i.decks, collection: i.collection }, [{ cardKey: ION, copyKey: 'OGN-012', mark: 'p', count: 1, from: NONE, to: deckPlace(JINX) }], AT);
    expect(a.decks[0]).toMatchObject({ copies: { [ION]: { 'OGN-012': 1 } }, copyMarks: { [ION]: { 'OGN-012': { p: 1 } } }, copiesUpdatedAt: AT, updatedAt: T0 });
    const b = applyMoves({ folders: i.folders, decks: a.decks, collection: i.collection }, [{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: folderPlace(MAIN_BINDER) }], AT);
    expect('copyMarks' in b.decks[0]).toBe(false);
    expect('copies' in b.decks[0]).toBe(false);
    expect(b.folders!.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { 'OGN-012': { p: 1 } } } });
    const c = applyMoves({ folders: b.folders!, decks: b.decks, collection: i.collection }, [{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: folderPlace(MAIN_BINDER), to: NONE }], AT);
    expect('placementMarks' in c.folders!).toBe(false);
  });
});
