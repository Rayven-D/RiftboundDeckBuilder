import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { computePlaces } from '../copies';
import { Copies } from '../copies/copies.service';
import type { CollectionCatalogView } from '../decks/types';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { type OwnDeckList, ownDeckList, setOwnDeckCount } from '../../shared/import/own-deck';
import type { CopyCounts, StoredCollection, StoredWishlist, UserDeck } from '../../shared/storage/records';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, NO_TAGS, ionDeck, ionEntry, ionFolders, lockedDecks } from '../../shared/deck-detail/copies-fixtures';
import { COMMIT_TEXT, CollectionImport } from './collection-import';

/** H-1104: SPEC-003 IMP-085 (ACs 86 to 89) and SPEC-015 COPY-067 (l) (AC 44) through the real commit and its Undo, on the stores. */

let stores: BrowserStores;

const GUST = 'gust';
const CATALOG: CollectionCatalogView = {
  ...ION_CATALOG,
  cards: { ...ION_CATALOG.cards, [GUST]: { ...ION_CATALOG.cards[ION], cardKey: GUST, name: 'Gust', printingIds: ['OGN-169'], defaultPrintingId: 'OGN-169' } },
  printings: { ...ION_CATALOG.printings, 'OGN-169': { ...ION_CATALOG.printings['OGN-012'], printingId: 'OGN-169', cardKey: GUST, publicCode: 'OGN-169' } },
};

const owned = (ion: number, gust: number): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: '2026-11-24T00:00:00.000Z',
  catalogVersion: 'test',
  cards: {
    ...(ion ? { [ION]: { quantity: ion, byPrinting: { 'OGN-012': ion } } } : {}),
    ...(gust ? { [GUST]: { quantity: gust, byPrinting: { 'OGN-169': gust } } } : {}),
  },
});
/** The older deck, short of 2 Ion Arc. */
const jinx = (): UserDeck => ({ ...ionDeck(JINX, 'Jinx Aggro', 2), createdAt: '2026-11-01T00:00:00.000Z' });
const kennen = (ion = 3, gust = 2): UserDeck => ({
  ...ionDeck(KENNEN, 'Kennen Tempo', ion),
  createdAt: '2026-11-10T00:00:00.000Z',
  main: [ionEntry(ion), { cardKey: GUST, name: 'Gust', qty: gust }],
});
const BINDER: Record<string, CopyCounts> = { [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } };
const WISH: StoredWishlist = {
  schemaVersion: 1,
  updatedAt: '2026-11-24T00:00:00.000Z',
  entries: [
    {
      id: 'w_test00',
      cardKey: ION,
      printingId: 'OGN-012',
      anyPrinting: true,
      want: 2,
      fromDecks: {},
      createdAt: '2026-11-24T00:00:00.000Z',
      updatedAt: '2026-11-24T00:00:00.000Z',
    },
  ],
};

/** AC 86's data by default: 1 Ion Arc in Main binder, 2 Gust in Card Inbox, a "Want 2" Ion Arc wishlist entry. */
async function setup(opts: { collection?: StoredCollection; decks?: UserDeck[]; folders?: Record<string, CopyCounts>; catalog?: CollectionCatalogView } = {}): Promise<CollectionImport> {
  const clock = Date.parse('2026-12-09T12:00:00.000Z');
  stores = createBrowserStores(new MemoryBackend(), { now: () => clock, changed: () => undefined, readOnly: () => false });
  const ok = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: opts.catalog ?? CATALOG }) as unknown as CatalogResult;
  const cardData: Partial<CardData> = { sourceChanged: new Subject<void>(), loadCatalog: ok, loadSnapshotCatalog: ok, reload: ok };
  TestBed.configureTestingModule({
    providers: [
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
    ],
  });
  await stores.raw.collection.save(opts.collection ?? owned(1, 2));
  await stores.folders.save(ionFolders(opts.folders ?? BINDER));
  for (const d of opts.decks ?? [jinx(), kennen()]) await stores.decks.create(d);
  await stores.wishlist.save(WISH);
  return TestBed.inject(CollectionImport);
}

/** The list as the screen would show it now. */
async function shownList(): Promise<OwnDeckList> {
  const input = (await TestBed.inject(Copies).input(stores))!;
  return ownDeckList(input, computePlaces(input), KENNEN);
}

async function flush(): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < 4; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}
const snackText = () => document.querySelector('mat-snack-bar-container')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const deck = async (id: string) => (await stores.decks.get(id))!;
/** Everything the action may change. */
const state = async () => ({
  cards: (await stores.collection.load())?.cards,
  kennen: (await deck(KENNEN)).copies,
  jinx: (await deck(JINX)).copies,
  placements: (await stores.folders.load())?.placements,
  want: (await stores.wishlist.load())?.entries.map((e) => [e.cardKey, e.want]),
});

describe('H-1104 "I own this deck": SPEC-003 IMP-085 / SPEC-015 COPY-067 (l) through the import commit', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('IMP-085 (c), (e), (g) AC 86: adds only the 2 missing copies with no printing, moves the free ones in, gives the older deck nothing, and shows one notice', async () => {
    const importer = await setup();
    const shown = await shownList();
    expect(shown.cards.map((c) => [c.name, c.count])).toEqual([['Ion Arc', 2]]);
    const jinxBefore = await deck(JINX);
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'written' });
    expect(await state()).toEqual({
      cards: { [ION]: { quantity: 3, byPrinting: { 'OGN-012': 1 } }, [GUST]: { quantity: 2, byPrinting: { 'OGN-169': 2 } } },
      kennen: { [ION]: { 'OGN-012': 1, u: 2 }, [GUST]: { 'OGN-169': 2 } },
      jinx: undefined,
      placements: {},
      want: [],
    });
    expect(await deck(JINX)).toEqual(jinxBefore);
    await flush();
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(snackText()).toContain('Added 2 copies of 1 card. 5 copies went into 1 deck. 1 card removed from your wishlist: you have it now.');
  });

  it('IMP-085 (c), (g) AC 86, WISH-072: a wishlist entry for one printing still reads "Want 2", because the added copies have no printing', async () => {
    const importer = await setup();
    await stores.wishlist.save({ ...WISH, entries: [{ ...WISH.entries[0], anyPrinting: false }] });
    expect(await importer.commitOwnDeck(KENNEN, await shownList())).toEqual({ status: 'written' });
    expect((await state()).want).toEqual([[ION, 2]]);
    await flush();
    expect(snackText()).not.toContain('wishlist');
  });

  it('IMP-085 (g) AC 86, COPY-064, WISH-076: Undo puts the collection, both decks, the folder and the wishlist back', async () => {
    const importer = await setup();
    const before = await state();
    await importer.commitOwnDeck(KENNEN, await shownList());
    expect(await state()).not.toEqual(before);
    await importer.undo();
    expect(await state()).toEqual(before);
    await flush();
    expect(snackText()).toContain('Import undone.');
  });

  it('IMP-085 (e), (g), COPY-108 (d), COPY-064: a free foil copy and a free stand-in go into the deck with their mark and id; Undo puts both back', async () => {
    const STAND_IN = 'OGN-012b';
    const ionCard = CATALOG.cards[ION];
    const catalog: CollectionCatalogView = {
      ...CATALOG,
      cards: { ...CATALOG.cards, [ION]: { ...ionCard, printingIds: [...ionCard.printingIds, STAND_IN] } },
      printings: {
        ...CATALOG.printings,
        [STAND_IN]: {
          ...CATALOG.printings['OGN-012'],
          printingId: STAND_IN,
          collectorNumber: '012b',
          publicCode: STAND_IN,
          variant: { kind: 'promo', label: 'Promo', evidence: 'stand-in' },
          standIn: true,
          imagePrintingId: 'OGN-012',
        },
      },
    };
    const foil = { 'OGN-012': { f: 1 } };
    const start = owned(0, 2);
    const importer = await setup({
      catalog,
      collection: { ...start, cards: { ...start.cards, [ION]: { quantity: 2, byPrinting: { 'OGN-012': 1, [STAND_IN]: 1 }, marks: foil } } },
    });
    // The foil copy is in Main binder, the stand-in in Card Inbox.
    await stores.folders.save({ ...ionFolders(BINDER), placementMarks: { [MAIN_BINDER]: { [ION]: foil } } });
    const all = async () => ({ ...(await state()), deckMarks: (await deck(KENNEN)).copyMarks, folderMarks: (await stores.folders.load())?.placementMarks });
    const before = await all();
    expect(before.folderMarks).toEqual({ [MAIN_BINDER]: { [ION]: foil } });

    const shown = await shownList();
    expect(shown.cards.map((c) => [c.name, c.count])).toEqual([['Ion Arc', 1]]);
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'written' });
    const after = await all();
    expect(after.cards?.[ION]).toEqual({ quantity: 3, byPrinting: { 'OGN-012': 1, [STAND_IN]: 1 }, marks: foil });
    expect(after.kennen).toEqual({ [ION]: { 'OGN-012': 1, [STAND_IN]: 1, u: 1 }, [GUST]: { 'OGN-169': 2 } });
    expect(after.deckMarks).toEqual({ [ION]: foil });
    expect(after.placements).toEqual({});
    expect(after.folderMarks).toBeUndefined();

    await importer.undo();
    expect(await all()).toEqual(before);
  });

  it('COPY-067 (l) AC 44: Kennen Tempo takes the 2 added Ion Arc and the free Gust; the older Jinx Aggro is unchanged', async () => {
    const importer = await setup({ collection: owned(0, 1), decks: [jinx(), kennen(2, 1)], folders: {} });
    const jinxBefore = await deck(JINX);
    expect(await importer.commitOwnDeck(KENNEN, await shownList())).toEqual({ status: 'written' });
    expect((await deck(KENNEN)).copies).toEqual({ [ION]: { u: 2 }, [GUST]: { 'OGN-169': 1 } });
    expect(await deck(JINX)).toEqual(jinxBefore);
  });

  it('COPY-067 (b), (l) AC 44: the same 2 copies by an ordinary import still go to the older Jinx Aggro', async () => {
    const importer = await setup({ collection: owned(0, 1), decks: [jinx(), kennen(2, 1)], folders: {} });
    const out = await importer.commit(
      {
        status: 'ok',
        catalog: CATALOG,
        resolved: { cards: { [ION]: { quantity: 2, byPrinting: {} } }, copies: 2, cardCount: 1, leftOut: [], notes: [], toPick: [], catalogVersion: 'test' },
      },
      'add',
      { askFill: async () => 'fill' },
    );
    expect(out).toEqual({ status: 'written' });
    expect((await deck(JINX)).copies).toEqual({ [ION]: { u: 2 } });
    expect((await deck(KENNEN)).copies).toBeUndefined();
  });

  it('IMP-085 (d) AC 87: Ion Arc lowered to 1 adds 1; Kennen Tempo holds 2 Ion Arc and 2 Gust, Jinx Aggro none', async () => {
    const importer = await setup();
    expect(await importer.commitOwnDeck(KENNEN, setOwnDeckCount(await shownList(), ION, 1))).toEqual({ status: 'written' });
    const s = await state();
    expect(s.cards?.[ION].quantity).toBe(2);
    expect(s.kennen).toEqual({ [ION]: { 'OGN-012': 1, u: 1 }, [GUST]: { 'OGN-169': 2 } });
    expect(s.jinx).toBeUndefined();
  });

  it('IMP-085 (d): every number at 0 writes nothing', async () => {
    const importer = await setup();
    const before = await state();
    expect((await importer.commitOwnDeck(KENNEN, setOwnDeckCount(await shownList(), ION, 0))).status).toBe('nothing');
    expect(await state()).toEqual(before);
  });

  it('IMP-085 (f) AC 87: a sync pull adds 1 Ion Arc while the list is open: nothing is written and the new list says 1; pressing again adds 1', async () => {
    const importer = await setup();
    const shown = await shownList();
    await stores.raw.collection.save({ ...owned(2, 2), updatedAt: '2026-12-09T11:00:00.000Z' });
    const before = await state();
    const out = await importer.commitOwnDeck(KENNEN, shown);
    expect(await state()).toEqual(before);
    if (out.status !== 'changed') throw new Error(out.status);
    expect(out.list.cards.map((c) => [c.name, c.amount, c.count])).toEqual([['Ion Arc', 1, 1]]);
    expect(await importer.commitOwnDeck(KENNEN, out.list)).toEqual({ status: 'written' });
    const s = await state();
    expect(s.cards?.[ION].quantity).toBe(3);
    expect(s.kennen).toEqual({ [ION]: { 'OGN-012': 2, u: 1 }, [GUST]: { 'OGN-169': 2 } });
  });

  it('IMP-085 (f): nothing left to add at the press writes nothing', async () => {
    const importer = await setup();
    const shown = await shownList();
    await stores.raw.collection.save({ ...owned(3, 2), updatedAt: '2026-12-09T11:00:00.000Z' });
    const before = await state();
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'nothing', list: { cards: [], leftOut: [] } });
    expect(await state()).toEqual(before);
  });

  it('IMP-085 (b), (f) AC 88: Ion Arc excluded from decks by a tag since the list was shown is left out, and nothing is written', async () => {
    const importer = await setup();
    const shown = await shownList();
    await stores.tags.save({
      ...NO_TAGS,
      tags: [{ id: 't_abc123', label: 'Collector', key: 'collector', colour: null, excludeFromDecks: true, createdAt: '2026-11-01T00:00:00.000Z' }],
      assignments: { [`u:${ION}`]: ['t_abc123'] },
    });
    const before = await state();
    const leftOut = [{ cardKey: ION, name: 'Ion Arc', reason: 'excluded-by-tag' }];
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'nothing', list: { cards: [], leftOut } });
    expect(await state()).toEqual(before);
  });

  it('IMP-085 (f), (h), (i) AC 88, AC 89: a deck that is locked or gone, and test data, are refused with nothing written', async () => {
    const importer = await setup();
    const shown = await shownList();
    const before = await state();
    expect(await importer.commitOwnDeck('no-such-deck', shown)).toEqual({ status: 'refused', reason: 'gone' });
    await stores.locks.save(lockedDecks(KENNEN));
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'refused', reason: 'locked' });
    await stores.locks.save(lockedDecks());
    await stores.raw.collection.save({ ...owned(1, 2), catalogVersion: 'test-data-150' });
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'refused', reason: 'test-data' });
    expect(await state()).toEqual(before);
  });

  it('IMP-085 (f) AC 88: folders that can\'t be read at the press write nothing, not even the collection', async () => {
    const importer = await setup();
    const shown = await shownList();
    const before = await state();
    const load = vi.spyOn(stores.folders, 'load').mockRejectedValue(new Error('unreadable'));
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'error', message: COMMIT_TEXT.failed });
    load.mockRestore();
    expect(await state()).toEqual(before);
  });

  it('IMP-085 (g) AC 89, IMP-080, COPY-105: a failed write leaves everything unchanged, returns the message and shows no notice', async () => {
    const importer = await setup();
    const shown = await shownList();
    const before = await state();
    vi.spyOn(stores.collection, 'save').mockRejectedValueOnce(new Error('disk'));
    expect(await importer.commitOwnDeck(KENNEN, shown)).toEqual({ status: 'error', message: COMMIT_TEXT.failed });
    expect(await state()).toEqual(before);
    await flush();
    expect(snackText()).toBe('');
  });
});
