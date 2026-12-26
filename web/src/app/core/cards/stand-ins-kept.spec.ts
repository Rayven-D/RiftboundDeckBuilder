/**
 * SPEC-001 CARD-082, CARD-085, CARD-087, CARD-088, CARD-090 to CARD-092 (H-1764): owned stand-ins stay in the saved
 * collection whatever happens to the list. On the real browser stores (one `MemoryBackend`) with the app's own services:
 * each case opens the app with another list or card snapshot, lets the repair run, saves something else three ways (a
 * mark, a folder, an Add import), reloads, and compares the saved records. Invented data.
 */
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import type { StandInDoc } from '@shared/stand-ins';
import { APHELIOS, FURY, JARVAN, JARVAN_ID, R01, REAL, RUNE, SNAPSHOT, listDoc, riotPrinting, snapshotWith } from '../../shared/cards/testing/stand-in-fixtures';
import { buildCollectionView } from '../../shared/collection/collection-view';
import { exportCollectionCsv } from '../../shared/collection/export-csv';
import { MASTER, type PlaceSel, placeTiles } from '../../shared/collection/places-view';
import { JINX, MAIN_BINDER, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { deckCardCopies } from '../../shared/deck-detail/copies-view';
import { replaceCollection, resolveCollectionImport } from '../../shared/import/collection-commit';
import { parseCardText, readImportFile } from '../../shared/import/parse-card-list';
import type { UserDeck } from '../../shared/storage/records';
import { computePlaces } from '../copies/copies';
import { Copies } from '../copies/copies.service';
import { computeDeckOwnership } from '../decks/deck-ownership-view';
import { copiesOfPrinting } from '../decks/printing-of';
import { tagIdsOn, tagTargets } from '../decks/tag-targets';
import { CollectionImport } from '../import/collection-import';
import { PRICE_ENV } from '../prices/price-notice';
import { STAND_IN_CACHE_KEY, StandInData } from '../prices/stand-in-data';
import { STAND_IN_READER } from '../prices/stand-in-reader';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { SyncService } from '../sync/sync.service';
import { provideOpenGate } from '../sync/testing/open-gate';
import { computeWishlistView } from '../wishlist';
import { CardData } from './card-data';
import type { CardSnapshotFile } from './card-snapshot';
import { provideCardSnapshot } from './testing/card-snapshot';

const GUST = 'gust';
const GUST_ID = 'OGN-169/298';
const AT = '2026-12-24T10:00:00.000Z';
const TAG = 't_trade1';

let backend: MemoryBackend;
let clock: number;

beforeEach(() => {
  backend = new MemoryBackend();
  clock = Date.parse('2026-12-25T12:00:00.000Z');
});
afterEach(() => {
  TestBed.inject(MatSnackBar).dismiss();
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
});

const newStores = (): BrowserStores => createBrowserStores(backend, { now: () => clock, changed: () => undefined, readOnly: () => false });

/** A page load: every service and store new, over the same browser storage. `list` = what the browser holds or reads. */
async function open(list: StandInDoc | null | 'unreadable' | { schemaVersion: 2 }, snapshot: CardSnapshotFile = SNAPSHOT) {
  clock += 60_000;
  const kept = new Map<string, string>();
  if (list !== 'unreadable') kept.set(STAND_IN_CACHE_KEY, JSON.stringify({ readAt: clock, doc: list }));
  const stores = newStores();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      provideOpenGate(),
      provideCardSnapshot(async () => snapshot),
      { provide: SyncService, useValue: { signedIn: signal(true), showPrices: signal(true) } },
      { provide: STAND_IN_READER, useValue: () => Promise.reject(new Error('offline')) },
      { provide: PRICE_ENV, useValue: { now: () => clock, storage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } } },
    ],
  });
  const r = await TestBed.inject(CardData).loadCatalog();
  if (r.status !== 'ok') throw new Error('no catalog');
  await TestBed.inject(StandInData).settled();
  await TestBed.inject(Copies).settle(); // the migration and the load repair (COPY-065)
  return { stores, catalog: r.catalog };
}
type Open = Awaited<ReturnType<typeof open>>;

/** What the user saved about the stand-ins: everything but Gust, the folders added here, and change times. */
async function saved(): Promise<unknown> {
  const s = newStores().raw;
  const [collection, folders, decks, tags, wishlist] = await Promise.all([s.collection.load(), s.folders.load(), s.decks.list(), s.tags.load(), s.wishlist.load()]);
  const { [GUST]: _gust, ...cards } = collection!.cards;
  void _gust;
  return structuredClone({
    cards,
    placements: folders!.placements,
    placementMarks: folders!.placementMarks,
    decks: decks.map((d) => ({ id: d.id, runes: d.runes, copies: d.copies, copyMarks: d.copyMarks })),
    assignments: tags!.assignments,
    wishlist: wishlist!.entries,
  });
}

/** Three ordinary saves of something else: a foil mark on Gust, a new folder, and an Add import of Gust. */
async function saveSomethingElse(): Promise<void> {
  const before = (await newStores().raw.collection.load())!.cards[GUST].quantity;
  const copies = TestBed.inject(Copies);
  expect(await copies.setMark(GUST, GUST_ID, { kind: 'master' }, 'foil', 1, false)).toMatchObject({ count: 1 });
  expect(await copies.createFolder('New box', 'box', true)).not.toBeNull();
  const importer = TestBed.inject(CollectionImport);
  const p = await importer.prepare(parseCardText('1 Gust'));
  if (p.status !== 'ok') throw new Error('prepare failed');
  expect(await importer.commit(p, 'add')).toEqual({ status: 'written' });
  TestBed.inject(ApplicationRef).tick();
  await copies.settle();
  expect((await newStores().raw.collection.load())!.cards[GUST].quantity).toBe(before + 1);
}

/**
 * Owned: 2 Riot Fury Rune; 3 SFD-R01, one of them foil, in Main binder (the foil one), in Jinx Aggro and in Card Inbox;
 * 1 Jarvan IV signature stand-in, promo-marked; 3 Gust. A tag on both stand-ins, a Wishlist entry for SFD-R01.
 */
async function seed(): Promise<void> {
  const s = newStores().raw;
  await s.collection.save({
    schemaVersion: 1,
    updatedAt: AT,
    catalogVersion: SNAPSHOT.catalogVersion,
    cards: {
      [FURY]: { quantity: 5, byPrinting: { [RUNE]: 2, [R01]: 3 }, marks: { [R01]: { f: 1 } } },
      [JARVAN]: { quantity: 1, byPrinting: { [JARVAN_ID]: 1 }, marks: { [JARVAN_ID]: { p: 1 } } },
      [GUST]: { quantity: 3, byPrinting: { [GUST_ID]: 3 } },
    },
  });
  await s.folders.save({ ...ionFolders({ [MAIN_BINDER]: { [FURY]: { [R01]: 1 } } }), placementMarks: { [MAIN_BINDER]: { [FURY]: { [R01]: { f: 1 } } } } });
  const deck: UserDeck = { ...ionDeck(JINX, 'Jinx Aggro', 1, { [FURY]: { [R01]: 1 } }), main: [], runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 4 }] };
  await s.decks.put(deck);
  await s.tags.save({
    schemaVersion: 3,
    updatedAt: AT,
    tags: [{ id: TAG, label: 'Trade', key: 'trade', colour: null, excludeFromDecks: false, createdAt: AT }],
    assignments: { [`p:${R01}`]: [TAG], [`p:${JARVAN_ID}`]: [TAG] },
  });
  await s.wishlist.save({ schemaVersion: 1, updatedAt: AT, entries: [{ id: 'w_abcdef', cardKey: FURY, printingId: R01, anyPrinting: false, want: 4, fromDecks: {}, createdAt: AT, updatedAt: AT }] });
}

async function viewOf(o: Open) {
  const s = o.stores.raw;
  const [collection, tags, decks, folders, locks] = await Promise.all([s.collection.load(), s.tags.load(), s.decks.list(), s.folders.load(), s.locks.load()]);
  const ownership = { collection: collection!, tags: tags!, printingCodes: { schemaVersion: 1 as const, updatedAt: '', codes: {} }, catalog: o.catalog };
  return { ownership, view: buildCollectionView({ ownership, decks, locks: locks?.locks ?? [], folders, banData: null, today: '2026-12-25', splitMarks: true }) };
}
/** Per tile of the card: its stored id, copies, kind, mark and whether it has the stand-in label. */
async function shown(o: Open, cardKey: string) {
  const { view } = await viewOf(o);
  const card = view.cards.get(cardKey)!;
  return { owned: card.owned, tiles: card.tiles.map((t) => [t.printingId, t.count, t.kind, t.mark ?? '', t.standInPicture ?? false]) };
}
const AS_STAND_INS = { owned: 5, tiles: [[RUNE, 2, 'printing', '', false], [R01, 2, 'printing', '', true], [R01, 1, 'printing', 'f', true]] };

/** One case: with `list` and `snapshot`, nothing saved changes, through other saves and a reload; then the normal list again. */
async function nothingLost(list: Parameters<typeof open>[0], snapshot?: CardSnapshotFile): Promise<Open> {
  const before = await saved();
  await open(list, snapshot);
  expect(await saved()).toEqual(before);
  await saveSomethingElse();
  expect(await saved()).toEqual(before);
  const again = await open(list, snapshot);
  expect(await saved()).toEqual(before);
  return again;
}

const SIGNED = 'RAD-176*/167';
/** The list once Jarvan IV's signature has its corrected number (CARD-094 (a)): the old id is only in `was`. */
function renumbered(): StandInDoc {
  const { [JARVAN_ID]: old, ...rest } = listDoc().s;
  return listDoc({ s: { ...rest, [SIGNED]: { ...old, number: '176*/167' } }, was: { [JARVAN_ID]: SIGNED } });
}

describe('SPEC-001: owned stand-ins stay in the saved collection (H-1764)', () => {
  beforeEach(async () => {
    await seed();
    await open(listDoc()); // settled once with the normal list, so each case starts from what the app itself saved
  });

  it('CARD-080, CARD-085: with the list, an ordinary save of something else and a reload change nothing of them', async () => {
    const o = await nothingLost(listDoc());
    expect(await shown(o, FURY)).toEqual(AS_STAND_INS);
    expect(await shown(o, JARVAN)).toEqual({ owned: 1, tiles: [[JARVAN_ID, 1, 'printing', 'p', true]] });
  });

  for (const [name, list] of [['missing', null], ['unreadable', 'unreadable'], ['of another schemaVersion', { schemaVersion: 2 }]] as const)
    it(`CARD-092 / AC 30: the list is ${name}: nothing saved changes, the copies count as missing printings, and are stand-ins again once it is back`, async () => {
      const o = await nothingLost(list);
      expect(await shown(o, FURY)).toEqual({ owned: 5, tiles: [[RUNE, 2, 'printing', '', false], [R01, 2, 'missing-printing', '', false], [R01, 1, 'missing-printing', 'f', false]] });
      expect(await shown(await open(listDoc()), FURY)).toEqual(AS_STAND_INS);
    });

  it('CARD-091 / AC 29: the list switched off: nothing saved changes, the copies count and show with no label; switched on they are stand-ins again', async () => {
    const o = await nothingLost(listDoc({ enabled: false }));
    expect(await shown(o, FURY)).toEqual({ owned: 5, tiles: [[RUNE, 2, 'printing', '', false], [R01, 2, 'printing', '', false], [R01, 1, 'printing', 'f', false]] });
    expect((await shown(o, JARVAN)).owned).toBe(1);
    const on = await open(listDoc());
    expect(await shown(on, FURY)).toEqual(AS_STAND_INS);
    expect(await shown(on, JARVAN)).toEqual({ owned: 1, tiles: [[JARVAN_ID, 1, 'printing', 'p', true]] });
  });

  it('CARD-087 (a) / AC 27: Riot adds SFD-R01 with the same id: the same copies show on Riot’s printing, counted once', async () => {
    const o = await nothingLost(listDoc(), snapshotWith(riotPrinting(R01, FURY, RUNE)));
    expect(await shown(o, FURY)).toEqual({ owned: 5, tiles: [[RUNE, 2, 'printing', '', false], [R01, 2, 'printing', '', false], [R01, 1, 'printing', 'f', false]] });
  });

  it('CARD-087 (a), CARD-088 / AC 32: Riot adds it under another id: the saved id stays and reads as Riot’s printing, counted once', async () => {
    const o = await nothingLost(listDoc(), snapshotWith({ ...riotPrinting('SFD-R01/221', FURY, RUNE), collectorNumber: 'R01' }));
    const { view } = await viewOf(o);
    expect((await shown(o, FURY)).owned).toBe(5);
    expect(view.cards.get(FURY)!.tiles.filter((t) => t.printingId === R01).map((t) => [t.printingLabel, t.count, t.standInPicture ?? false])).toEqual([['SFD-R01/221', 2, false], ['SFD-R01/221', 1, false]]);
    // The list missing at the same time: still nothing lost.
    await nothingLost(null, snapshotWith({ ...riotPrinting('SFD-R01/221', FURY, RUNE), collectorNumber: 'R01' }));
  });

  it('CARD-087 (c) / AC 27: Riot adds Jarvan IV’s signature under its own number: the copy shows on it with its mark and tag', async () => {
    const o = await nothingLost(listDoc(), snapshotWith(riotPrinting('RAD-176*/167', JARVAN, 'RAD-176/167')));
    expect(await shown(o, JARVAN)).toEqual({ owned: 1, tiles: [[JARVAN_ID, 1, 'printing', 'p', false]] });
    expect((await viewOf(o)).view.cards.get(JARVAN)!.tiles[0].printingLabel).toContain('RAD-176*/167');
    expect((await o.stores.raw.tags.load())!.assignments[`p:${JARVAN_ID}`]).toEqual([TAG]);
  });

  it('CARD-088: TCGplayer renumbers it: the saved id reads through `was`', async () => {
    const o = await nothingLost(renumbered());
    expect(await shown(o, JARVAN)).toEqual({ owned: 1, tiles: [[JARVAN_ID, 1, 'printing', 'p', true]] });
  });

  it('CARD-090 / AC 28: the entry is marked gone: the copies still show with label, count and marks', async () => {
    const s = listDoc().s;
    const o = await nothingLost(listDoc({ s: { ...s, [R01]: { ...s[R01], gone: true } } }));
    expect(await shown(o, FURY)).toEqual(AS_STAND_INS);
  });
});

describe('SPEC-001 AC 38: Jarvan IV’s signature, saved under its old id (H-1904)', () => {
  const APHELIOS_ID = 'RAD-179*/167';

  /** Under the old id: 3 copies, 2 of them foil: one foil in Main binder, one foil in Jinx Aggro, the other in Card Inbox. */
  beforeEach(async () => {
    const s = newStores().raw;
    const one = { [JARVAN]: { [JARVAN_ID]: 1 } };
    const foil = { [JARVAN]: { [JARVAN_ID]: { f: 1 } } };
    await s.collection.save({
      schemaVersion: 1,
      updatedAt: AT,
      catalogVersion: SNAPSHOT.catalogVersion,
      cards: {
        [JARVAN]: { quantity: 3, byPrinting: { [JARVAN_ID]: 3 }, marks: { [JARVAN_ID]: { f: 2 } } },
        [APHELIOS]: { quantity: 1, byPrinting: { [APHELIOS_ID]: 1 } },
        [GUST]: { quantity: 3, byPrinting: { [GUST_ID]: 3 } },
      },
    });
    await s.folders.save({ ...ionFolders({ [MAIN_BINDER]: one }), placementMarks: { [MAIN_BINDER]: foil } });
    await s.decks.put({ ...ionDeck(JINX, 'Jinx Aggro', 1, one), copyMarks: foil, main: [], legend: { cardKey: JARVAN, name: 'Exemplar of Demacia', qty: 1 } });
    await s.tags.save({
      schemaVersion: 3,
      updatedAt: AT,
      tags: [{ id: TAG, label: 'Trade', key: 'trade', colour: null, excludeFromDecks: false, createdAt: AT }],
      assignments: { [`p:${JARVAN_ID}`]: [TAG] },
    });
    await s.wishlist.save({ schemaVersion: 1, updatedAt: AT, entries: [{ id: 'w_abcdef', cardKey: JARVAN, printingId: JARVAN_ID, anyPrinting: false, want: 4, fromDecks: {}, createdAt: AT, updatedAt: AT }] });
    await open(listDoc()); // settled once with the list that still has the old id
  });

  it('SPEC-001 AC 38 / CARD-094 (a), CARD-082, CARD-088: copies under the old id, foil and tagged, in a folder, in a deck and on the wishlist, each read and count as RAD-176*/167 with the RAD-176/167 picture; no count, mark or tag is lost', async () => {
    const o = await nothingLost(renumbered()); // nothing saved is rewritten, through other saves and a reload
    const { ownership, view } = await viewOf(o);
    const input = (await TestBed.inject(Copies).input())!;
    const places = computePlaces(input);
    const art = REAL.printings['RAD-176/167'].art;
    expect(art.thumbnailUrl).toContain('rad176167');
    const label = `${SIGNED} Overnumber, Signature`;

    // Every place: the tiles' name, count, foil mark and picture.
    const tiles = (sel: PlaceSel) =>
      placeTiles(view, places, sel)
        .filter((t) => t.cardKey === JARVAN)
        .map((t) => [t.printingLabel, t.count, t.mark ?? '', t.thumbnailUrl, t.fullUrl, t.standInPicture ?? false]);
    const tile = (count: number, mark: '' | 'f') => [label, count, mark, art.thumbnailUrl, art.fullUrl, true];
    expect(tiles(MASTER)).toEqual([tile(1, ''), tile(2, 'f')]);
    expect(tiles({ kind: 'none' })).toEqual([tile(1, '')]);
    expect(tiles({ kind: 'folder', folderId: MAIN_BINDER })).toEqual([tile(1, 'f')]);
    expect(tiles({ kind: 'decks' })).toEqual([tile(1, 'f')]);
    expect(copiesOfPrinting(o.catalog, JARVAN, ownership.collection.cards[JARVAN].byPrinting, SIGNED)).toBe(3);

    // The deck: its Legend is there, held as this printing.
    expect(places.byDeck[JINX].cards[JARVAN]).toMatchObject({ need: 1, held: 1, missing: 0 });
    const deck = computeDeckOwnership(input.decks[0], { status: 'ok', input: ownership, shared: view.pool }, o.catalog, null, '2026-12-25');
    const card = deck.sections.flatMap((x) => x.cards).find((c) => c.cardKey === JARVAN)!;
    const held = deckCardCopies({ places, deckId: JINX, card, folders: input.folders.folders, tags: input.tags, canMove: true, foldersUnreadable: false })!;
    expect(held.keyLines).toEqual([`1 × ${SIGNED}`]);

    // The wishlist entry.
    const wishlist = (await o.stores.raw.wishlist.load())!;
    const wishes = computeWishlistView({ wishlist, decks: input.decks, places, catalog: o.catalog, banStatus: () => 'unknown' });
    expect(wishes.entries).toHaveLength(1);
    expect(wishes.entries[0]).toMatchObject({ printingLabel: label, imageUrl: art.thumbnailUrl, standInPicture: true, ownedThisPrinting: 3, owned: 3, entry: { want: 4 } });

    // The tag is on the copies under either id, and on none of Aphelios's, whose own signature is as it was.
    const tagsOf = (cardKey: string, id: string) => tagIdsOn(ownership.tags, tagTargets(ownership, cardKey, id));
    expect([tagsOf(JARVAN, JARVAN_ID), tagsOf(JARVAN, SIGNED), tagsOf(APHELIOS, APHELIOS_ID)]).toEqual([[TAG], [TAG], []]);
    expect(await shown(o, APHELIOS)).toEqual({ owned: 1, tiles: [[APHELIOS_ID, 1, 'printing', '', true]] });
  });
});

describe('SPEC-003 IMP-055: exporting and importing owned stand-ins (H-1764)', () => {
  beforeEach(async () => {
    await seed();
    await open(listDoc());
  });
  /** The export file read back the way an upload is. */
  const reread = async (o: Open) => {
    const out = exportCollectionCsv((await viewOf(o)).ownership);
    const file = await readImportFile(new File([out.csv], 'owned.csv', { type: 'text/csv' }));
    return { out, file, imp: resolveCollectionImport(parseCardText(file.text), o.catalog) };
  };

  it('IMP-055, CARD-089: with the list, export and Replace give the same printings', async () => {
    const o = await open(listDoc());
    const { out, imp } = await reread(o);
    // Jarvan IV: RAD 179* names two cards; the exported row has his name, so it reads back as his.
    expect(out.notices).toEqual([]);
    const after = replaceCollection(imp, AT);
    expect(after.cards[FURY].byPrinting).toEqual({ [RUNE]: 2, [R01]: 3 });
    expect(after.cards[JARVAN].byPrinting).toEqual({ [JARVAN_ID]: 1 });
  });

  it('IMP-049, IMP-055, CARD-088: Riot has since added SFD-R01/221: export and Replace keep the copies under SFD-R01, in their folder and deck, with their tag', async () => {
    const o = await open(listDoc(), snapshotWith({ ...riotPrinting('SFD-R01/221', FURY, RUNE), collectorNumber: 'R01' }));
    const { file, imp } = await reread(o);
    expect(imp.cards[FURY].byPrinting).toEqual({ [RUNE]: 2, 'SFD-R01/221': 3 });
    const importer = TestBed.inject(CollectionImport);
    const p = await importer.prepare(parseCardText(file.text));
    if (p.status !== 'ok') throw new Error('prepare failed');
    const out = importer.commit(p, 'replace');
    const replace = await vi.waitFor(() => {
      TestBed.inject(ApplicationRef).tick();
      const b = [...document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')].find((x) => x.textContent?.trim() === 'Replace');
      if (!b) throw new Error('no Replace button');
      return b;
    });
    expect(document.querySelector('mat-dialog-container')!.textContent).not.toContain('Where should the rest come from?');
    replace.click();
    expect(await out).toEqual({ status: 'written' });
    const s = newStores().raw;
    expect((await s.collection.load())!.cards[FURY].byPrinting).toEqual({ [RUNE]: 2, [R01]: 3 });
    expect((await s.folders.load())!.placements[MAIN_BINDER][FURY]).toEqual({ [R01]: 1 });
    expect((await s.decks.get(JINX))!.copies![FURY]).toEqual({ [R01]: 1 });
    expect((await s.tags.load())!.assignments[`p:${R01}`]).toEqual([TAG]);
  });

  for (const [name, list] of [['missing', null], ['switched off', listDoc({ enabled: false })]] as const)
    it(`IMP-055 rule 7, CARD-091, CARD-092: with the list ${name}, the export changes nothing saved and writes SFD R01 from the saved id; Jarvan IV is by name and in the notice; Replace with the list back gives SFD-R01 back`, async () => {
      const before = await saved();
      const o = await open(list);
      const { out, imp } = await reread(o);
      expect(await saved()).toEqual(before);
      expect(out.copies).toBe(9);
      expect(out.csv).toContain('3,Fury Rune SFD R01\r\n');
      expect(out.csv).not.toContain('!');
      expect(out.notices).toEqual(['1 copy was saved without its printing.']);
      // The list still missing or off: every copy counts for its card, with no pick.
      const now = replaceCollection(imp, AT);
      expect(imp.toPick).toEqual([]);
      expect(now.cards[FURY]).toEqual({ quantity: 5, byPrinting: { [RUNE]: 2 } });
      expect(now.cards[JARVAN]).toEqual({ quantity: 1, byPrinting: {} });
      // The list back.
      const back = await open(listDoc());
      const file = await readImportFile(new File([out.csv], 'owned.csv', { type: 'text/csv' }));
      const after = replaceCollection(resolveCollectionImport(parseCardText(file.text), back.catalog), AT);
      expect(after.cards[FURY]).toEqual({ quantity: 5, byPrinting: { [RUNE]: 2, [R01]: 3 } });
      expect(after.cards[JARVAN]).toEqual({ quantity: 1, byPrinting: {} });
    });
});
