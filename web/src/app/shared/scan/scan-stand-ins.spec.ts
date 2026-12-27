/**
 * SPEC-020 0.9.0 SCAN-177 to SCAN-181 (H-1777), ACs 198 to 207 and 218: the scan matches TCGplayer's stand-ins beside Riot's
 * printings. Pure rules on text over the committed card snapshot and the spec's test list S (ids and prices invented); the
 * label's place and the picker's opening in a browser are `web/e2e/camera-scan-stand-ins-h1777.e2e.ts`.
 */
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import type { StandInDoc } from '@shared/stand-ins';
import { CardData, type CatalogResult } from '../../core/cards/card-data';
import { provideCardSnapshot } from '../../core/cards/testing/card-snapshot';
import { computeDeckOwnership, computeSharedPool } from '../../core/decks';
import { makeDeck, makeInput } from '../../core/decks/engine-fixtures';
import type { CollectionCatalogView } from '../../core/decks/types';
import { CollectionImport } from '../../core/import/collection-import';
import { PRICE_ENV } from '../../core/prices/price-notice';
import { STAND_IN_CACHE_KEY, StandInData } from '../../core/prices/stand-in-data';
import { STAND_IN_READER } from '../../core/prices/stand-in-reader';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { SyncService } from '../../core/sync/sync.service';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { APHELIOS, ENTRIES, FURY, JARVAN, JARVAN_ID, ORIANNA, R01, REAL, RUNE, SNAPSHOT, catalogWith, listDoc, riotPrinting } from '../cards/testing/stand-in-fixtures';
import { STAND_IN_LINE_TEXT, standInNameSuffix } from '../cards/stand-in-text';
import { withStandIns } from '../cards/stand-ins';
import { listToImport, preparedFromList } from '../import/add-list';
import { addToCollection } from '../import/collection-commit';
import { copyPrice } from '../prices/prices';
import { buildScanCatalog } from './scan-catalog';
import { ScanDecider, snapFor, snapOnTop, type CodeRead, type Decision, type NameRead } from './scan-decider';
import type { Binarisation } from './scan-geometry';
import { addScanned, applyPickerChoice, parseScanList } from './scan-list';
import { ScanScreen, scanErrorOf } from './scan-screen';
import { makeScanSearch } from './scan-search';
import { SCAN_TEXT } from './scan-text';
import { SCAN_TUNING } from './scan-tuning';
import { buildCodeIndex, buildNameIndex, matchNames, snapCode } from './snap';
import { printing, realScan } from './testing/scan-fixtures';

const JINX = 'jinx demolitionist';
const S = {
  ...ENTRIES,
  'UNL-R01': { ...ENTRIES[R01], set: 'UNL', number: 'R01', id: 900047, n: 0.2, f: 0.6 },
  'UNL-R02': { ...ENTRIES[R01], set: 'UNL', number: 'R02', id: 900048, gone: true as const },
};
const WAS = { 'SFD-R07': R01 };
const listS = (over: Partial<StandInDoc> = {}) => listDoc({ s: S, was: WAS, ...over });

/** The scanner's view of `base` with the list `doc`. */
function world(doc: StandInDoc | null, base: CollectionCatalogView = REAL) {
  const catalog = withStandIns(base, doc).view;
  const scan = buildScanCatalog(catalog);
  const index = buildCodeIndex(scan.printings);
  const names = buildNameIndex(scan.printings);
  return {
    catalog,
    scan,
    index,
    read: (text: string, bin: Binarisation = 'adapt', confidence = 90): CodeRead => ({ orient: 'up', snap: snapFor(text, 'up', index), confidence, raw: text, bin }),
    /** A read of the name printed on the printing `id`. */
    name: (id: string): NameRead => {
      const text = scan.byId.get(id)!.name;
      return { text, matches: matchNames(text, names) };
    },
    decider: () => {
      const d = new ScanDecider((k) => scan.printingsOf(k));
      d.start();
      return d;
    },
  };
}
const s = world(listS());
const locked = (r: Decision) => (r.kind === 'lock' ? r.lock.printing.printingId : r.kind);
const SHARED = 'RAD 179*/167';

describe('SPEC-020 SCAN-177, SCAN-178 (a): Riot first (H-1777)', () => {
  it('AC 198 / SCAN-178 (a) a code both have is Riot\'s: OGN 055/298 locks Wielder of Water, no label and no question', () => {
    const w = world(listS({ s: { ...S, 'OGN-055/298': { ...ENTRIES[R01], set: 'OGN', number: '055/298', cardKey: JINX, id: 900049 } } }));
    expect(w.scan.printingsOf(JINX).some((p) => p.code === 'OGN-055/298' && p.standIn)).toBe(true); // the made-up one is there
    const r = w.decider().handle({ code: w.read('OGN 055/298') }, 1000);
    expect(r.kind === 'lock' && [r.lock.printing.name, r.lock.printing.printingId, r.lock.printing.standIn]).toEqual(['Wielder of Water', 'OGN-055/298', false]);
  });

  it('AC 201 / SCAN-178 (a), SCAN-183 (d) RAD 179/167 read sure, and no star found by the closer look: Riot\'s RAD-179/167 locks with no question', () => {
    const d = s.decider();
    expect(d.handle({ code: s.read('RAD 179/167') }, 1000).kind).toBe('look');
    expect(locked(d.looked(false, 1100))).toBe('RAD-179/167');
  });

  it('AC 201 / SCAN-184, SCAN-185 RAD 176*/167 by both filters with Jarvan IV\'s name: nothing is added, the app asks with RAD-176/167 first; no 179* stand-in', () => {
    const d = s.decider();
    d.noteCode(s.read('RAD 176*/167', 'otsu'), 900);
    const r = d.handle({ code: s.read('RAD 176*/167'), names: [s.name(JARVAN_ID)] }, 1000);
    const p = r.kind === 'picker' ? r.picker : null;
    expect([p?.best.printingId, p?.reason]).toEqual(['RAD-176/167', 'A * was seen (RAD 176*/167), but the app knows no signed card for it. Tap the right card.']);
    // SCAN-178 (a): "at any distance": the nearest code is Riot's.
    expect(s.read('RAD 176*/167').snap.printing?.printingId).toBe('RAD-176/167');
  });

  it('AC 202 / SCAN-178 (d) a new `*` twin: the plain code read sure (no star found, SCAN-183) is the plain print, the starred one the stand-in', () => {
    const d = s.decider();
    expect(d.handle({ code: s.read('RAD 171/167') }, 1000).kind).toBe('look');
    expect(locked(d.looked(false, 1100))).toBe('RAD-171/167');
    expect(locked(s.decider().handle({ code: s.read('RAD 171*/167') }, 1000))).toBe('RAD-171*/167');
    expect(s.scan.byId.get('RAD-171*/167')!.cardKey).toBe(ORIANNA);
  });
});

describe('SPEC-020 SCAN-178 (b): one code on two cards (H-1777)', () => {
  it('AC 199 / SCAN-178 (b) (1), SCAN-025 the name decides: Aphelios\' stand-in, or Jarvan IV\'s, locks as code and name', () => {
    for (const id of ['RAD-179*/167', JARVAN_ID]) {
      const r = s.decider().handle({ code: s.read(SHARED), names: [s.name(id)] }, 1000);
      expect(r.kind === 'lock' && [r.lock.printing.printingId, r.lock.rule, r.lock.printing.standIn]).toEqual([id, 'code + name', true]);
    }
  });

  it('AC 199 / SCAN-178 (b) (1), SCAN-152 the other card laid on the first: its name adds it too', () => {
    const d = s.decider();
    expect(locked(d.handle({ code: s.read(SHARED), names: [s.name('RAD-179*/167')] }, 1000))).toBe('RAD-179*/167');
    d.endPauseIfDue(1000 + SCAN_TUNING.pauseMs);
    let next = 'idle';
    for (let t = 5000, i = 0; next === 'idle' && t < 9000; t += 400, i++) next = locked(d.handle({ code: s.read(SHARED, i % 2 ? 'otsu' : 'adapt'), names: [s.name(JARVAN_ID)] }, t));
    expect(next).toBe(JARVAN_ID);
  });

  /** The code read sure again and again by both filters, with no name, until the app asks (or `end`). */
  const asked = (d: ScanDecider, from = 1000, end = 12_000, w = s) => {
    for (let t = from, i = 0; t < end; t += 300, i++) {
      d.endPauseIfDue(t);
      const r = d.handle({ code: w.read(SHARED, i % 2 ? 'otsu' : 'adapt') }, t);
      if (r.kind !== 'idle') return { at: t - from, r };
    }
    return null;
  };

  it('AC 200 / SCAN-178 (b) (2), SCAN-021, SCAN-022 no name: nothing locks; after 2.5 s the app asks, Aphelios first, Jarvan IV second', () => {
    const got = asked(s.decider())!;
    expect(got.at).toBeGreaterThanOrEqual(SCAN_TUNING.partialPickerMs);
    expect(got.at).toBeLessThan(SCAN_TUNING.partialPickerMs + 300);
    const p = got.r.kind === 'picker' ? got.r.picker : null;
    expect([p!.best.printingId, p!.options[0].printingId]).toEqual(['RAD-179*/167', JARVAN_ID]);
    expect(p!.reason).toBe('Two cards have this code (RAD 179*/167). Tap the right one.');
    expect(p!.options.length).toBeLessThanOrEqual(SCAN_TUNING.pickerMaxOptions);
    expect(new Set(p!.options.map((o) => o.printingId)).size).toBe(p!.options.length);
    // The list is unchanged until a choice, which adds one copy.
    expect(applyPickerChoice([], p!, null).list).toEqual([]);
    expect(applyPickerChoice([], p!, p!.options[0]).list).toEqual([{ printingId: JARVAN_ID, cardKey: JARVAN, count: 1 }]);
  });

  it('AC 200 / SCAN-178 (b) (2), SCAN-028 after Skip, and after a choice, it does not ask again while the card lies there', () => {
    for (const choice of [0, null]) {
      const d = s.decider();
      const { r, at } = asked(d)!;
      const p = r.kind === 'picker' ? r.picker : null;
      d.chosen(p!, choice === null ? null : p!.options[choice], 1000 + at);
      expect(asked(d, 1300 + at, 20_000)).toBeNull();
    }
  });

  it('SCAN-178 (b) (2), SCAN-028 (c) it does not open while the card just added lies unmoved', () => {
    const d = s.decider();
    expect(locked(d.handle({ code: s.read('OGN 055/298') }, 1000))).toBe('OGN-055/298');
    expect(asked(d, 1300, 20_000)).toBeNull();
  });

  it('SCAN-178 (b) a part of the code is shared too; read turned, or among the pile\'s lines, it is handled as any code', () => {
    const part = snapCode('RAD 179*/1', s.index).shared;
    expect(part?.map((p) => p.printingId)).toEqual(['RAD-179*/167', JARVAN_ID]);
    expect(snapFor(SHARED, 'cw', s.index).shared).toBeUndefined();
    const aphelios = (p: { cardKey: string }) => p.cardKey === APHELIOS;
    // The pile's shared code beside a new card's: the new card's.
    expect(snapOnTop(`OGN 055/298\n${SHARED}`, 'up', s.index, aphelios).printing?.printingId).toBe('OGN-055/298');
  });
});

describe('SPEC-020 SCAN-179: the code shapes (H-1777)', () => {
  it('AC 203 / SCAN-179 (a), (b), (c) each printed code matches its own printing at distance 0; OGN 007a/298 stays Riot\'s', () => {
    for (const [text, code] of [
      ['OGN 007b/298', 'OGN-007b/298'],
      ['UNL R01c', 'UNL-R01c'],
      ['T1A 001/005', 'T1A-001/005'],
      ['T1S 001/005', 'T1S-001/005'],
      ['SGN 001/003', 'SGN-001/003'],
      ['KDA 001*/005', 'KDA-001*/005'],
      ['OGN 007a/298', 'OGN-007a/298'],
      ['UNL R01', 'UNL-R01'],
    ]) {
      const r = snapCode(text, s.index);
      expect([r.printing?.code, r.dist, r.partial], text).toEqual([code, 0, false]);
    }
  });

  it('AC 203 / SCAN-179 (a) a `b` is kept only for the print that has it: OGN 027b/298, one digit from 007b, is Riot\'s alt art OGN-027a/298', () => {
    for (const [text, code] of [
      ['OGN 027b/298', 'OGN-027a/298'],
      ['OGN 030b/298', 'OGN-030a/298'],
      ['OGN 007b/298', 'OGN-007b/298'],
    ]) {
      const r = snapCode(text, s.index);
      expect([r.printing?.code, r.dist], text).toEqual([code, 0]);
    }
  });

  it('SCAN-179 (a), (d) a `b` or `c` with no such print is a misread `a`, as before; a `b` read never names the `a` print', () => {
    expect(snapCode('OGN 007b/298', realScan().index).printing?.code).toBe('OGN-007a/298'); // no list: as before
    expect(snapCode('OGN 030b/298', s.index).printing?.code).toBe('OGN-030a/298');
    expect(snapCode('RAD R01c', s.index).printing?.code).toBe('RAD-R01a');
    const d = s.decider();
    d.noteCode(s.read('OGN 007b/298', 'adapt', 50), 900);
    expect(locked(d.handle({ code: s.read('OGN 007/298') }, 1000))).toBe(RUNE);
  });
});

describe('SPEC-020 SCAN-177 (b) to (d), SCAN-180: what is offered, and kept rows (H-1777)', () => {
  const resolve = (w: typeof s) => (id: string) => w.scan.byId.get(id);
  const kept = (...lines: [string, number][]) => JSON.stringify({ v: 1, lines: lines.map(([p, n]) => ({ p, n })) });

  it('AC 204 / SCAN-177 (b), (c) a gone, a renumbered and a replaced id are never matched, offered or searched; Riot\'s UNL-R01c is there once', () => {
    const w = world(listS(), catalogWith(riotPrinting('UNL-R01c', FURY, RUNE)));
    const never = ['UNL-R02', 'SFD-R07'];
    for (const text of ['UNL R02', 'SFD R07']) expect(never).not.toContain(snapCode(text, w.index).printing?.printingId);
    const search = makeScanSearch(w.catalog, w.scan);
    for (const id of never) expect(search(id).map((p) => p.printingId)).not.toContain(id);
    const offered = w.scan.printingsOf(FURY);
    expect(offered.map((p) => p.printingId)).toEqual(expect.arrayContaining([RUNE, R01, 'UNL-R01', 'OGN-007b/298']));
    expect(offered.filter((p) => never.includes(p.printingId))).toEqual([]);
    expect(offered.filter((p) => p.code === 'UNL-R01c').map((p) => p.standIn)).toEqual([false]);
    expect(search('UNL-R01c').filter((p) => p.code === 'UNL-R01c')).toHaveLength(1);
    // SCAN-177 (d), SCAN-180 (d), (e): each is still found by its id, for a kept row.
    expect(w.scan.byId.get('UNL-R02')?.standIn).toBe(true);
    expect(w.scan.byId.get('SFD-R07')?.code).toBe(R01);
  });

  it('AC 205 / SCAN-180 (b) the list off: a kept stand-in row is the card\'s default Riot printing with no label and no price; nothing matches it; Add keeps its id', () => {
    const off = listS({ enabled: false });
    const w = world(off);
    const list = parseScanList(kept(['UNL-R01', 2]), resolve(w));
    expect(list).toEqual([{ printingId: 'UNL-R01', cardKey: FURY, count: 2 }]);
    const p = w.scan.byId.get('UNL-R01')!;
    expect([p.name, p.code, p.standIn]).toEqual(['Fury Rune', w.scan.byId.get(REAL.cards[FURY].defaultPrintingId)!.code, false]);
    expect(standInNameSuffix(p.standIn)).toBe('');
    expect(Object.keys(withStandIns(REAL, off).prices?.own ?? {})).toEqual([]);
    expect(w.scan.printings).toHaveLength(realScan().scan.printings.length);
    expect(w.read('UNL R01').snap.printing?.printingId).not.toBe('UNL-R01');
    expect(listToImport(list, w.catalog).cards[FURY]).toEqual({ quantity: 2, byPrinting: { 'UNL-R01': 2 } });
  });

  it('AC 206 / SCAN-180 (c) no list was ever read: Riot\'s printings only, and a kept stand-in line is left out', () => {
    const w = world(null);
    expect(w.scan.printings.some((p) => p.standIn)).toBe(false);
    expect(parseScanList(kept(['UNL-R01', 1], ['OGN-055/298', 1]), resolve(w)).map((l) => l.printingId)).toEqual(['OGN-055/298']);
  });

  it('AC 206 / SCAN-180 (a) the scanner keeps the list it opened with: one that arrives meanwhile counts from the next opening', async () => {
    let doc = listS();
    const open = async () => {
      const set = () => undefined;
      const screen = Object.assign(Object.create(ScanScreen.prototype) as object, {
        dataGen: 0,
        cardData: { set },
        data: { loadCatalog: async () => ({ catalog: withStandIns(REAL, doc).view, promo: doc.enabled ? doc.promo : null }) },
        store: { load: () => [] },
        list: () => [],
      }) as unknown as { startData(): Promise<void>; scanData: { index: typeof s.index } };
      await screen.startData();
      return () => snapFor('UNL R01', 'up', screen.scanData.index).printing?.printingId;
    };
    const first = await open();
    doc = listS({ enabled: false });
    expect(first()).toBe('UNL-R01');
    expect((await open())()).not.toBe('UNL-R01');
  });

  /** The scanner opened on the app's own card data and list, 2 days after `held` was read, while every read of the list fails. */
  async function openOffline(held: StandInDoc | null, lines: [string, number][]) {
    const now = Date.parse('2026-12-27T12:00:00.000Z');
    const cache = held && JSON.stringify({ readAt: now - 48 * 3_600_000, doc: held });
    const read = vi.fn(() => Promise.reject(new Error('offline')));
    TestBed.configureTestingModule({
      providers: [
        provideTestStores(createBrowserStores(new MemoryBackend(), { now: () => now, changed: () => undefined, readOnly: () => false })),
        provideOpenGate(),
        provideCardSnapshot(async () => SNAPSHOT),
        { provide: SyncService, useValue: { signedIn: signal(true), showPrices: signal(true) } },
        { provide: STAND_IN_READER, useValue: read },
        { provide: PRICE_ENV, useValue: { now: () => now, storage: { getItem: (k: string) => (k === STAND_IN_CACHE_KEY ? cache : null), setItem: () => undefined } } },
      ],
    });
    const cards = TestBed.inject(CardData);
    const lists = TestBed.inject(StandInData);
    const list = signal<unknown[]>([]);
    const cardData = signal<'pending' | 'ready' | 'failed'>('pending');
    const screen = Object.assign(Object.create(ScanScreen.prototype) as object, {
      dataGen: 0,
      cardData,
      keptCards: signal<number | null>(null),
      // As the Collection page gives them (`openScan`).
      data: {
        loadCatalog: async () => {
          const c = await cards.loadSnapshotCatalog();
          await lists.settled(); // the read has failed by now
          return c.status === 'ok' ? { catalog: c.catalog, promo: lists.promo() } : null;
        },
      },
      store: { load: (find: Parameters<typeof parseScanList>[1]) => parseScanList(kept(...lines), find) },
      list,
    }) as unknown as { startData(): Promise<void>; scanData: { index: typeof s.index; promo: readonly string[] | null } };
    await screen.startData();
    expect(read).toHaveBeenCalledOnce();
    return {
      printing: snapFor('UNL R01', 'up', screen.scanData.index).printing,
      promo: screen.scanData.promo,
      rows: (list() as { printingId: string }[]).map((l) => l.printingId),
      error: scanErrorOf('ready', 'ready', cardData()),
    };
  }

  it('AC 206 / SCAN-180 (a), CARD-092 a list read before and a failing read now: the scanner uses the older list, its promo ids and its kept rows too, and no error shows', async () => {
    const got = await openOffline(listS({ promo: ['OGN-055/298'] }), [['UNL-R01', 1], ['OGN-055/298', 1]]);
    expect([got.printing?.printingId, got.printing?.standIn]).toEqual(['UNL-R01', true]);
    expect(got.promo).toEqual(['OGN-055/298']);
    expect(got.rows).toEqual(['UNL-R01', 'OGN-055/298']);
    expect(got.error).toBeNull();
  });

  it('AC 206 / SCAN-180 (c) no list was ever read and the read fails: only Riot\'s printings, only the Riot row, and no error shows', async () => {
    const got = await openOffline(null, [['UNL-R01', 1], ['OGN-055/298', 1]]);
    expect(got.printing?.standIn ?? false).toBe(false);
    expect(got.promo).toBeNull();
    expect(got.rows).toEqual(['OGN-055/298']);
    expect(got.error).toBeNull();
  });

  it('AC 207 / SCAN-180 (e), SCAN-177 (b) an owned stand-in Riot has since added: scanned as Riot\'s, and the copies are together', () => {
    const w = world(listS(), catalogWith(riotPrinting(R01, FURY, RUNE)));
    const r = w.decider().handle({ code: w.read('SFD R01') }, 1000);
    expect(r.kind === 'lock' && [r.lock.printing.printingId, r.lock.printing.standIn]).toEqual([R01, false]);
    const owned = { schemaVersion: 1 as const, updatedAt: '2026-12-25T00:00:00.000Z', catalogVersion: 'test', cards: { [FURY]: { quantity: 1, byPrinting: { [R01]: 1 } } } };
    const after = addToCollection(owned, listToImport([{ printingId: R01, cardKey: FURY, count: 1 }], w.catalog), '2026-12-25T00:00:01.000Z');
    expect(after.cards[FURY]).toMatchObject({ quantity: 2, byPrinting: { [R01]: 2 } });
  });

  it('AC 214 / SCAN-177 (h) a stand-in\'s price is its own entry\'s; a gone one has none', () => {
    const p = withStandIns(REAL, listS()).prices!.own;
    const doc = { p } as unknown as Parameters<typeof copyPrice>[0];
    expect([copyPrice(doc, 'UNL-R01').cents, copyPrice(doc, 'UNL-R01', 'fp').cents, copyPrice(doc, 'UNL-R02').cents]).toEqual([20, 60, null]);
  });
});

describe('SPEC-020 SCAN-177: a scanned stand-in in the collection and a deck (H-1777)', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('AC 197 / SCAN-177, IMP-084 a scanned UNL-R01 added through the import commit is byPrinting { UNL-R01: 1 }, and a deck needing Fury Rune counts it', async () => {
    const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.parse('2026-12-25T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
    const result = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: s.catalog });
    const cardData: Partial<CardData> = { sourceChanged: new Subject<void>(), loadCatalog: result, loadSnapshotCatalog: result, reload: result };
    TestBed.configureTestingModule({
      providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
    });
    const deck = makeDeck('fury', 'Fury deck', { runes: [['Fury Rune', 2]] });
    const available = async () => {
      const stored = await stores.collection.load();
      const empty = makeInput(s.catalog);
      const input = stored ? { ...empty, collection: stored } : empty;
      const shared = computeSharedPool({ decks: [deck], locks: [], ownership: input });
      return computeDeckOwnership(deck, { status: 'ok', input, shared }, s.catalog, null, '2026-12-25').summary;
    };
    expect(await available()).toMatchObject({ copiesRequired: 2, copiesAvailable: 0 });

    const r = s.decider().handle({ code: s.read('UNL R01') }, 1000);
    expect(locked(r)).toBe('UNL-R01');
    const list = r.kind === 'lock' ? addScanned([], r.lock.printing) : [];
    expect(await TestBed.inject(CollectionImport).commit(preparedFromList(list, s.catalog), 'add')).toEqual({ status: 'written' });
    TestBed.inject(ApplicationRef).tick();

    expect((await stores.collection.load())!.cards[FURY]).toEqual({ quantity: 1, byPrinting: { 'UNL-R01': 1 } });
    expect(await available()).toMatchObject({ copiesRequired: 2, copiesAvailable: 1 });
  });
});

describe('SPEC-020 SCAN-181: the label\'s words (H-1777)', () => {
  it('SCAN-181 (a), (c) "Stand-in picture"; in names after the variant label and the mark words, before ", best guess" or ", added"', () => {
    expect(STAND_IN_LINE_TEXT).toBe('Stand-in picture');
    const suffix = standInNameSuffix(true);
    expect(SCAN_TEXT.optionName('Fury Rune', 'OGN-007b/298 Promo', 'best guess', suffix)).toBe('Fury Rune, OGN-007b/298 Promo, stand-in picture, best guess');
    expect(SCAN_TEXT.optionName('Fury Rune', 'UNL-R01', 'added', suffix)).toBe('Fury Rune, UNL-R01, stand-in picture, added');
    expect(SCAN_TEXT.optionName('Fury Rune', 'OGN-007/298', 'best guess')).toBe('Fury Rune, OGN-007/298, best guess');
    expect(SCAN_TEXT.notRightName('Fury Rune', `UNL-R01${SCAN_TEXT.markSuffix('fp')}${suffix}`)).toBe('Not right? Fury Rune, UNL-R01, promo foil, stand-in picture');
  });
});

describe('SPEC-020 SCAN-177 (f), SCAN-178 (a): what held before still holds (H-1777)', () => {
  it('AC 218 / SCAN-177 (f) Riot\'s codes, read right or a little wrong, are the same Riot printings with list S, unless a stand-in is strictly nearer', () => {
    const real = realScan();
    const near = real.scan.printings.filter((p) => /^RAD-1[67]\d|-R01|^OGN-007/.test(p.code));
    const sample = [...near, ...real.scan.printings.filter((_, i) => i % 40 === 0)];
    const reads = (code: string) => [code, code.replace(/(\d)([a*]?)(\/|$)/, '8$2$3'), code.replace('0', 'O'), code.replace(/\/.*/, ''), code.replace('*', '')];
    for (const p of sample) {
      for (const text of new Set(reads(p.code))) {
        const before = snapCode(text, real.index);
        const now = snapCode(text, s.index);
        if (now.printing?.standIn || now.shared) expect(now.dist!, text).toBeLessThan(before.dist!);
        else expect([now.printing?.printingId, now.partial], text).toEqual([before.printing?.printingId, before.partial]);
      }
    }
  });

  it('AC 218 / SCAN-177 (c), SCAN-052 (b) a picker lists a card\'s stand-ins too; a name alone still guesses a Riot printing', () => {
    const d = s.decider();
    let r: Decision = { kind: 'idle', status: 'looking' };
    for (let t = 1000; r.kind === 'idle' && t < 12_000; t += 500) r = d.handle({ code: null, names: [s.name('UNL-R01')] }, t);
    const p = r.kind === 'picker' ? r.picker : null;
    expect([p!.best.cardKey, p!.best.standIn]).toEqual([FURY, false]);
    expect(p!.options.map((o) => o.printingId)).toEqual(expect.arrayContaining(['UNL-R01', R01]));
    expect(printing('OGN-007/298').standIn).toBe(false);
  });
});
