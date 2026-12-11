import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import type { CopyCounts, StoredFolders, UserDeck } from '../../shared/storage/records';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, SHOWCASE, ionDeck, ionFolders, lockedDecks, ownedIon } from '../../shared/deck-detail/copies-fixtures';
import { Copies, addCopies, removeCopies } from './copies.service';
import { NONE, folderPlace, deckPlace } from './copies';

let stores: BrowserStores;

async function setup(opts: { placements: Record<string, CopyCounts>; decks?: UserDeck[]; locked?: string[] }): Promise<Copies> {
  const backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.parse('2026-11-30T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async () => ({ status: 'ok', catalog: ION_CATALOG }) as unknown as CatalogResult,
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  await stores.collection.save(ownedIon(4));
  await stores.folders.save(ionFolders(opts.placements));
  for (const d of opts.decks ?? []) await stores.decks.create(d);
  if (opts.locked) await stores.locks.save(lockedDecks(...opts.locked));
  return TestBed.inject(Copies);
}

const folderHas = async (id: string) => ((await stores.folders.load()) as StoredFolders).placements[id]?.[ION] ?? {};
const deckHas = async (id: string) => (await stores.decks.get(id))?.copies?.[ION] ?? {};
const AC1 = { [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } };

describe('H-723 Copies actions for the Collection page (SPEC-015 COPY-010…026, 072, 073)', () => {
  it('COPY-020 / COPY-023: a move from Card Inbox to a folder is capped at the copies there, and Undo puts it back', async () => {
    const copies = await setup({ placements: AC1 });
    const r = await copies.move([{ cardKey: ION, copyKey: 'OGN-012', count: 5, from: NONE, to: folderPlace(SHOWCASE) }]);
    if (r === 'unavailable') throw new Error('unavailable');
    expect(r.moves.map((m) => m.count)).toEqual([1]); // Card Inbox held 1
    expect(await folderHas(SHOWCASE)).toEqual({ 'OGN-012a': 1, 'OGN-012': 1 });
    await copies.undo(r.moves);
    expect(await folderHas(SHOWCASE)).toEqual({ 'OGN-012a': 1 });
  });

  it('COPY-021 / COPY-007: a move into a deck is capped at its missing count; out of a deck reports the shortfall (COPY-023)', async () => {
    const copies = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 1)] });
    const r = await copies.move([{ cardKey: ION, copyKey: 'OGN-012', count: 2, from: folderPlace(MAIN_BINDER), to: deckPlace(JINX) }]);
    if (r === 'unavailable') throw new Error('unavailable');
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    const out = await copies.move([{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: NONE }]);
    if (out === 'unavailable') throw new Error('unavailable');
    expect(out.short).toEqual([{ deckId: JINX, deckName: 'Jinx Aggro', missing: 1 }]);
  });

  it('COPY-022 / COPY-051: nothing moves out of or into a locked deck', async () => {
    const copies = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 1 } })], locked: [JINX] });
    const r = await copies.move([
      { cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: NONE },
      { cardKey: ION, copyKey: 'OGN-012', count: 1, from: folderPlace(MAIN_BINDER), to: deckPlace(JINX) },
    ]);
    expect(r).toEqual({ moves: [], short: [] });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
  });

  it('SPEC-015 AC 9 / COPY-072: Remove from folder moves 1 to Card Inbox and the quantity stays 4', async () => {
    const copies = await setup({ placements: AC1 });
    await copies.move([{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: folderPlace(MAIN_BINDER), to: NONE }]);
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    expect((await stores.collection.load())!.cards[ION].quantity).toBe(4);
  });

  it('SPEC-015 AC 9 / SPEC-007 AC 49 / COPY-073: Delete from collection 1 from Main binder → byPrinting.OGN-012 2, quantity 3; Undo restores both', async () => {
    const copies = await setup({ placements: AC1 });
    const r = await copies.deleteFromCollection(ION, 'OGN-012', 1, folderPlace(MAIN_BINDER));
    expect(r).toEqual({ count: 1, marks: {} });
    const c = (await stores.collection.load())!.cards[ION];
    expect([c.byPrinting['OGN-012'], c.quantity]).toEqual([2, 3]);
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    await copies.undoDelete(ION, 'OGN-012', 1, folderPlace(MAIN_BINDER));
    const back = (await stores.collection.load())!.cards[ION];
    expect([back.byPrinting['OGN-012'], back.quantity]).toEqual([3, 4]);
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 2 });
  });

  it('COPY-066: Delete from collection never takes from a deck', async () => {
    const copies = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })] });
    expect(await copies.deleteFromCollection(ION, 'OGN-012', 1, deckPlace(JINX))).toEqual({ count: 0, marks: {} });
    expect((await stores.collection.load())!.cards[ION].quantity).toBe(4);
  });

  it('SPEC-015 AC 8 / COPY-015: deleting Main binder moves its 2 copies to Card Inbox; Undo restores it with them', async () => {
    const copies = await setup({ placements: AC1 });
    const snap = await copies.deleteFolder(MAIN_BINDER);
    let rec = (await stores.folders.load())!;
    expect(rec.folders.map((f) => f.id)).toEqual([SHOWCASE]);
    expect(rec.placements[MAIN_BINDER]).toBeUndefined();
    expect(await copies.restoreFolder(snap!)).toEqual({ partial: false });
    rec = (await stores.folders.load())!;
    expect(rec.folders.find((f) => f.id === MAIN_BINDER)?.name).toBe('Main binder');
    expect(rec.placements[MAIN_BINDER]).toEqual({ [ION]: { 'OGN-012': 2 } });
  });

  it('COPY-015 Undo: copies moved elsewhere meanwhile stay there (partial)', async () => {
    const copies = await setup({ placements: AC1 });
    const snap = (await copies.deleteFolder(MAIN_BINDER))!;
    await copies.move([{ cardKey: ION, copyKey: 'OGN-012', count: 2, from: NONE, to: folderPlace(SHOWCASE) }]);
    expect(await copies.restoreFolder(snap)).toEqual({ partial: true });
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
  });

  it('COPY-010 / COPY-013 / COPY-016: create a folder at the end, edit it (moves nothing), at most 100', async () => {
    const copies = await setup({ placements: AC1 });
    const f = (await copies.createFolder('  Trade binder ', 'box', false))!;
    expect(f).toMatchObject({ name: 'Trade binder', icon: 'box', useForDecks: false });
    expect(f.id).toMatch(/^f_[0-9A-Za-z]{6}$/);
    expect((await stores.folders.load())!.folders.map((x) => x.name)).toEqual(['Main binder', 'Showcase', 'Trade binder']);
    await copies.updateFolder(MAIN_BINDER, { useForDecks: false });
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 2 });
    const rec = (await stores.folders.load())!;
    const many = Array.from({ length: 100 }, (_, i) => ({ ...rec.folders[0], id: `f_x${String(i).padStart(4, '0')}` }));
    await stores.folders.save({ ...rec, folders: many });
    expect(await copies.createFolder('One more', 'binder', true)).toBeNull();
  });

  it('COPY-073: removeCopies / addCopies keep quantity and byPrinting in step; a card at 0 is removed', () => {
    const c = ownedIon(1);
    const gone = removeCopies({ ...c, cards: { [ION]: { quantity: 1, byPrinting: { 'OGN-012': 1 } } } }, ION, 'OGN-012', 1, 'now');
    expect(gone.cards[ION]).toBeUndefined();
    const u = removeCopies({ ...c, cards: { [ION]: { quantity: 3, byPrinting: { 'OGN-012': 1 } } } }, ION, 'u', 1, 'now');
    expect(u.cards[ION]).toEqual({ quantity: 2, byPrinting: { 'OGN-012': 1 } });
    expect(addCopies(gone, ION, 'OGN-012', 2, 'now').cards[ION]).toEqual({ quantity: 2, byPrinting: { 'OGN-012': 2 } });
  });

  it('COPY-026: moves are unavailable while the folders record can\'t be read', async () => {
    const copies = await setup({ placements: AC1 });
    vi.spyOn(stores.folders, 'load').mockRejectedValue(new Error('newer'));
    expect(await copies.move([{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: NONE, to: folderPlace(SHOWCASE) }])).toBe('unavailable');
  });
  it('COPY-024 (b) / COLL-118 (i) (H-833): Remove from collection of a selection is one write set; it removes every selected printing in the folder and nothing elsewhere', async () => {
    const copies = await setup({ placements: { [MAIN_BINDER]: { [ION]: { 'OGN-012': 2, 'OGN-012a': 1 } } } });
    const folderSaves = vi.spyOn(stores.folders, 'save');
    const collectionSaves = vi.spyOn(stores.collection, 'save');
    const r = await copies.deleteManyFromCollection(
      [
        { cardKey: ION, ck: 'OGN-012', n: 2 },
        { cardKey: ION, ck: 'OGN-012a', n: 1 },
      ],
      folderPlace(MAIN_BINDER),
    );
    expect(r).toEqual({ count: 3, removed: [{ cardKey: ION, ck: 'OGN-012', count: 2, marks: {} }, { cardKey: ION, ck: 'OGN-012a', count: 1, marks: {} }] });
    expect([folderSaves.mock.calls.length, collectionSaves.mock.calls.length]).toEqual([1, 1]);
    expect(await folderHas(MAIN_BINDER)).toEqual({});
    expect((await stores.collection.load())!.cards[ION]).toEqual({ quantity: 1, byPrinting: { 'OGN-012': 1 } }); // the Card Inbox copy stays
  });

  it('COPY-024 (b) / COPY-105 (H-833): a failed collection write puts the folder back, so nothing changed', async () => {
    const copies = await setup({ placements: { [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } } } });
    vi.spyOn(stores.collection, 'save').mockRejectedValueOnce(new Error('quota'));
    await expect(copies.deleteManyFromCollection([{ cardKey: ION, ck: 'OGN-012', n: 2 }], folderPlace(MAIN_BINDER))).rejects.toThrow('quota');
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 2 });
    expect((await stores.collection.load())!.cards[ION].quantity).toBe(4);
  });

  it('RJ 2026-12-10: deleteAcross takes the copies out of a folder and an unlocked deck in one write set, and out of the collection', async () => {
    const copies = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })] });
    const r = await copies.deleteAcross([
      { cardKey: ION, copyKey: 'OGN-012', count: 2, from: folderPlace(MAIN_BINDER), to: NONE },
      { cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: NONE },
    ]);
    expect(r).toEqual({ count: 3, removed: [{ cardKey: ION, ck: 'OGN-012', count: 3 }] });
    expect(await folderHas(MAIN_BINDER)).toEqual({});
    expect(await deckHas(JINX)).toEqual({});
    expect((await stores.collection.load())!.cards[ION]).toEqual({ quantity: 1, byPrinting: { 'OGN-012a': 1 } });
  });

  it('RJ 2026-12-10: deleteAcross leaves a locked deck’s copies (COPY-022) and a failed collection write puts the places back', async () => {
    let copies = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })], locked: [JINX] });
    expect(await copies.deleteAcross([{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: NONE }])).toEqual({ count: 0, removed: [] });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
    TestBed.resetTestingModule();
    copies = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })] });
    vi.spyOn(stores.collection, 'save').mockRejectedValueOnce(new Error('quota'));
    await expect(
      copies.deleteAcross([
        { cardKey: ION, copyKey: 'OGN-012', count: 2, from: folderPlace(MAIN_BINDER), to: NONE },
        { cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: NONE },
      ]),
    ).rejects.toThrow('quota');
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 2 });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
  });

  it('COPY-024 (b) / COPY-066: a selection is never removed from a deck', async () => {
    const copies = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })] });
    expect(await copies.deleteManyFromCollection([{ cardKey: ION, ck: 'OGN-012', n: 1 }], deckPlace(JINX))).toEqual({ count: 0, removed: [] });
  });
});
