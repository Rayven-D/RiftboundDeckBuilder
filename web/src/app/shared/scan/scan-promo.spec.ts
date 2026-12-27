/**
 * SPEC-020 0.9.0 SCAN-173 to SCAN-176 (H-1765 part 2; RJ: "add a promo control beside the foil one", "Yes same rule, only show if
 * that card has a promo version"; the rest *default, proposed*), ACs 208 to 215, and SPEC-003 IMP-084 (c), (d): the rules of the
 * Promo box and the promo rows. The tab itself is in `web/e2e/camera-scan-promo-h1765.e2e.ts`.
 * Example data: Wielder of Water `OGN-055/298` (Normal and Foil), Jinx `OGN-030/298` and her alt art `OGN-030a/298` (Foil only).
 */
import type { MatCheckboxChange } from '@angular/material/checkbox';
import { ApplicationRef, signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { PriceData } from '../../core/prices/price-data';
import { AppDialog } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import { listToImport } from '../import/add-list';
import { copyPrice } from '../prices/prices';
import type { ScanPrinting } from './scan-catalog';
import { addScanned, changePrinting, keyMark, markedKey, moveMark, parseScanList, removeRow, rowCount, rowKey, scanListKey, serializeScanList, swapOne, type RowKey, type RowMarks, type ScanList } from './scan-list';
import { ScanScreen, type ScanScreenData } from './scan-screen';
import { markWord } from './scan-strip';
import { SCAN_TEXT } from './scan-text';
import { printing, realScan } from './testing/scan-fixtures';

const [W, J, JA] = ['OGN-055/298', 'OGN-030/298', 'OGN-030a/298'].map((c) => printing(c));
const row = (p: ScanPrinting, count: number, marks: { foil?: true; promo?: true } = {}) => ({ printingId: p.printingId, cardKey: p.cardKey, count, ...marks });
const DOC = { p: { [W.printingId]: { id: 1, n: 0.1, f: 0.5 }, [J.printingId]: { id: 2, n: 0.4, f: 1 }, [JA.printingId]: { id: 3, f: 5 } } };
const [F, P, FP] = [{ foil: true }, { promo: true }, { foil: true, promo: true }] as const;

/** The scan screen's own rules over a list, without its view: what the boxes and the moves ask. */
function screen(list: ScanList, promo: readonly string[] | null, key = '') {
  const said: string[] = [];
  const self = Object.assign(Object.create(ScanScreen.prototype) as object, {
    list: signal(list),
    order: signal<readonly string[]>([]),
    run: [],
    counting: signal(null),
    scanData: { promo, scan: realScan().scan },
    prices: { shown: () => true, doc: () => DOC },
    strip: () => {
      const p = realScan().scan.byId.get(key.replace(/~.*/, ''))!;
      return { p, key, foil: /~fp?$/.test(key), promo: /p$/.test(key.replace(/^[^~]*/, '')) };
    },
    announce: (t: string) => said.push(t),
  });
  return Object.assign(self as unknown as { nonFoil(p: ScanPrinting): boolean; promoOption(id: string): boolean; marksOn(to: ScanPrinting, from: RowMarks): RowMarks; toggleMark(m: keyof RowMarks, e: MatCheckboxChange): void; list: () => ScanList }, { said });
}

describe('SPEC-020 SCAN-173: when the Promo box shows (H-1765)', () => {
  it('AC 208 / SCAN-173 (a), (c) only for a printing on the list\'s promo ids: never a stand-in, none with an empty or no list', () => {
    const promo = [W.printingId, JA.printingId];
    const on = screen([], promo);
    expect([W, JA, J].map((p) => on.promoOption(p.printingId))).toEqual([true, true, false]);
    expect(['RAD-171*/167', 'OGN-007b/298'].map((id) => on.promoOption(id))).toEqual([false, false]);
    expect([on.nonFoil(W), on.nonFoil(JA)]).toEqual([true, false]); // both boxes, and Promo alone
    for (const none of [[], null]) expect(screen([], none).promoOption(W.printingId)).toBe(false);
    // RJ, 2026-12-25: "If we scanned a print of a card where the base of it has a promo, but that specific print we scanned doesn't, no need to show".
    const base = screen([row(J, 1, P)], [J.printingId]);
    expect([J, JA].map((p) => [p.cardKey === J.cardKey, base.promoOption(p.printingId)])).toEqual([[true, true], [true, false]]);
  });

  it('AC 215 / SCAN-173 (b) a promo row on the list gives its printing the box, whatever the list says now', () => {
    expect(screen([row(W, 1, P)], []).promoOption(W.printingId)).toBe(true);
    expect(screen([row(W, 1, FP)], null).promoOption(W.printingId)).toBe(true);
    expect(screen([row(W, 1, F)], []).promoOption(W.printingId)).toBe(false);
  });
});

describe('SPEC-020 SCAN-173 (d), SCAN-174 (e): the tab on the scan screen itself (H-1765)', () => {
  const UID = 'promo-spec';
  let host: HTMLElement;
  /** What a lock does to the view, and the screen's parts the test makes ready by hand (no camera or reader here). */
  let view: { camera: WritableSignal<string>; reader: WritableSignal<string>; cardData: WritableSignal<string>; list: WritableSignal<ScanList>; toStrip(key: RowKey): void };

  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      TestBed.inject(ApplicationRef).tick();
      await new Promise((r) => setTimeout(r, 0));
    }
  };
  /** The real screen over the committed cards, ready to scan, with `promo` as the list's promo ids and a kept list. */
  async function open(promo: readonly string[], kept: ScanList = []): Promise<void> {
    sessionStorage.setItem(scanListKey(UID), serializeScanList(kept));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MatDialog, useClass: AppDialog },
        { provide: PriceData, useValue: { want: () => undefined, shown: () => false, pending: () => false, doc: () => null } },
      ],
    });
    const data = {
      uid: UID,
      chime: { prime: () => undefined, play: () => undefined, close: () => undefined },
      loadCatalog: async () => ({ catalog: realScan().catalog, promo }),
      loadReader: () => new Promise(() => undefined), // never: the loop does not start
      review: async () => 'back',
    } as unknown as ScanScreenData;
    const ref = TestBed.inject(MatDialog).open(ScanScreen, { data, autoFocus: false });
    view = ref.componentInstance as unknown as typeof view;
    await settle();
    expect(view.cardData()).toBe('ready');
    view.camera.set('ready');
    view.reader.set('ready');
    await settle();
    host = document.querySelector<HTMLElement>('app-scan-screen')!;
  }
  /** A card is added: one unmarked copy, and the strip shows it. */
  const add = async (p: ScanPrinting) => {
    view.list.update((l) => addScanned(l, p));
    view.toStrip(p.printingId);
    await settle();
    expect(host.querySelector('.strip-code')!.textContent).toContain(p.code);
  };
  const boxes = () => [...host.querySelectorAll('.foil-tab mat-checkbox')].map((b) => b.textContent!.trim());
  const input = (name: string) => [...host.querySelectorAll('.foil-tab mat-checkbox')].find((b) => b.textContent!.trim() === name)!.querySelector('input')!;
  const press = async (selector: string) => {
    host.querySelector<HTMLElement>(selector)!.click();
    await settle();
  };

  afterEach(async () => {
    TestBed.inject(MatSnackBar).dismiss();
    TestBed.inject(MatDialog).closeAll();
    await settle();
    sessionStorage.removeItem(scanListKey(UID));
    resetDialogHistory();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('AC 215 / SCAN-173 (b), (d) a kept promo row and an empty promo list: the Promo box shows, unticked; it stays when that row is removed, and is gone for the next printing', async () => {
    await open([], [row(W, 1, P)]);
    await add(W);
    expect(boxes()).toEqual(['Foil', 'Promo']);
    expect([input('Foil').checked, input('Promo').checked]).toEqual([false, false]);

    await press('.toggle'); // the list of a phone
    await press('.remove[aria-label="Remove Wielder of Water, promo"]');
    await press('.toggle');
    expect(view.list()).toEqual([row(W, 1)]); // no promo row, and no list has it
    expect(boxes()).toEqual(['Foil', 'Promo']);

    await add(J);
    expect(boxes()).toEqual(['Foil']);
    await add(W); // decided anew: nothing gives it the box now
    expect(boxes()).toEqual(['Foil']);
  });

  it('SCAN-173 (d) the box stays when its own untick takes the last promo mark off', async () => {
    await open([], [row(W, 1, P)]);
    view.toStrip(rowKey(W.printingId, false, true)); // the strip on the promo row
    await settle();
    expect([boxes(), input('Promo').checked]).toEqual([['Foil', 'Promo'], true]);
    input('Promo').click();
    await settle();
    expect(view.list()).toEqual([row(W, 1)]);
    expect([boxes(), input('Promo').checked]).toEqual([['Foil', 'Promo'], false]);
  });

  it('SCAN-174 (e) the focused box goes and the other stays: focus moves to the other, both ways', async () => {
    await open([W.printingId, JA.printingId]);
    await add(W);
    input('Foil').focus();
    await add(JA); // Foil only: Promo alone
    expect(boxes()).toEqual(['Promo']);
    expect(document.activeElement).toBe(input('Promo'));
    await add(W);
    expect(document.activeElement).toBe(input('Promo')); // it stayed
    await add(J); // no promo version: Foil alone
    expect(boxes()).toEqual(['Foil']);
    expect(document.activeElement).toBe(input('Foil'));
  });

  it('SCAN-174 (e), SCAN-160 (f) the focused box goes and no box is left: focus moves to "Not right?"', async () => {
    await open([JA.printingId]);
    await add(JA);
    input('Promo').focus();
    await add(printing('OGN-007a/298')); // Foil only, no promo version: no tab
    expect(boxes()).toEqual([]);
    expect(document.activeElement).toBe(host.querySelector('.not-right'));
  });
});

describe('SPEC-020 SCAN-175: four kinds of rows (H-1765)', () => {
  it('SCAN-175 (a) the keys: <id>, ~f, ~p and ~fp, and back', () => {
    const keys = [rowKey(W.printingId, false), rowKey(W.printingId, true), rowKey(W.printingId, false, true), rowKey(W.printingId, true, true)];
    expect(keys).toEqual(['', '~f', '~p', '~fp'].map((k) => W.printingId + k));
    expect(keys.map(keyMark)).toEqual([null, 'f', 'p', 'fp']);
    expect(keys.map((k) => markedKey(k, 'promo'))).toEqual([keys[2], keys[3], keys[0], keys[1]]);
  });

  /** AC 209: four copies one at a time, the boxes used after each. */
  const four = (): ScanList => {
    let list = addScanned([], W);
    const scan = (...marks: (keyof RowMarks)[]) => {
      list = addScanned(list, W); // SCAN-175 (e): always unmarked
      let key: string = W.printingId;
      for (const m of marks) {
        list = moveMark(list, key, m) as ScanList;
        key = markedKey(key, m);
      }
    };
    scan('foil');
    scan('promo');
    scan('foil', 'promo');
    return list;
  };

  it('AC 209 / SCAN-175 (a) to (c), SCAN-176 (b) four copies marked in four ways: four rows, "4 copies of 1 card", and marks f, p and fp in the collection', () => {
    const list = four();
    expect(new Map(list.map((l) => [rowKey(l.printingId, !!l.foil, !!l.promo), l.count]))).toEqual(new Map(['~fp', '~p', '~f', ''].map((k) => [W.printingId + k, 1])));
    expect(SCAN_TEXT.totals(4, 1)).toBe('4 copies of 1 card');
    expect(listToImport(list, realScan().catalog).cards[W.cardKey]).toEqual({ quantity: 4, byPrinting: { [W.printingId]: 4 }, marks: { [W.printingId]: { f: 1, p: 1, fp: 1 } } });
  });

  it('AC 209 / SCAN-175 (c) the word after the code is the mark the chip does not say', () => {
    expect([null, 'f', 'p', 'fp'].map((m) => markWord(W, m as 'f' | 'p' | 'fp' | null))).toEqual([null, null, null, 'Foil']);
    expect((['f', 'p', 'fp'] as const).map((m) => markWord(JA, m))).toEqual(['Foil', 'Promo', 'Promo foil']); // under AA
    expect((['f', 'p', 'fp'] as const).map((m) => SCAN_TEXT.oneMore(W.name + SCAN_TEXT.markSuffix(m)))).toEqual(
      ['foil', 'promo', 'promo foil'].map((w) => `One more Wielder of Water, ${w}`),
    );
  });

  it('AC 209 / SCAN-175 (b), (f) ticking Promo says so; ticking and unticking never change the other mark or the total', () => {
    const a = screen([row(W, 1)], [], W.printingId);
    a.toggleMark('promo', {} as MatCheckboxChange);
    expect([a.list(), a.said]).toEqual([[row(W, 1, P)], ['Promo. Wielder of Water, OGN-055/298, now 1 promo.']]);
    const b = screen([row(W, 1, F)], [], `${W.printingId}~f`);
    b.toggleMark('promo', {} as MatCheckboxChange);
    expect(b.list()).toEqual([row(W, 1, FP)]);
  });

  it('AC 210 / SCAN-175 (b), (f) a foil and promo copy: Foil off is promo, then Promo off is unmarked', () => {
    const a = screen([row(W, 1, FP)], [], `${W.printingId}~fp`);
    a.toggleMark('foil', {} as MatCheckboxChange);
    expect([a.list(), a.said]).toEqual([[row(W, 1, P)], ['Not foil. Wielder of Water, OGN-055/298, now 1.']]);
    const b = screen(a.list(), [], `${W.printingId}~p`);
    b.toggleMark('promo', {} as MatCheckboxChange);
    expect([b.list(), b.said]).toEqual([[row(W, 1)], ['Not promo. Wielder of Water, OGN-055/298, now 1.']]);
  });

  it('AC 213 / SCAN-175 (b) a promo row at 99: the box stays unticked, both rows stay, and the reason is said', () => {
    const list = [row(W, 1), row(W, 99, P)];
    const a = screen(list, [], W.printingId);
    const source = { checked: true };
    a.toggleMark('promo', { source } as unknown as MatCheckboxChange);
    expect([source.checked, a.list(), a.said]).toEqual([false, list, ['You can add up to 99 copies of one printing at once.']]);
  });

  it('AC 211 / SCAN-175 (d), SCAN-161 (e), SCAN-162 (b) a move keeps each mark the new printing can have', () => {
    const from: ScanList = [row(J, 1, FP)];
    const key = `${J.printingId}~fp`;
    const a = screen(from, [J.printingId, JA.printingId]).marksOn(JA, { foil: true, promo: true });
    expect(a).toEqual({ foil: false, promo: true });
    expect(changePrinting(from, key, JA, a.foil, a.promo)).toEqual([row(JA, 1, P)]);
    expect(markWord(JA, 'p')).toBe('Promo');
    const b = screen(from, [J.printingId]).marksOn(JA, { foil: true, promo: true });
    expect(changePrinting(from, key, JA, b.foil, b.promo)).toEqual([row(JA, 1)]);
    // SCAN-173 (b): a promo row of the new printing lets the mark stay.
    expect(screen([...from, row(JA, 1, P)], []).marksOn(JA, { foil: true, promo: true }).promo).toBe(true);
    // A swap moves one copy by the same rule; the total stays.
    const two: ScanList = [row(J, 2, FP)];
    const swapped = swapOne(two, key, JA, a.foil, a.promo);
    expect(swapped).toEqual([row(JA, 1, P), row(J, 1, FP)]);
    expect(rowCount(swapped, key)).toBe(1);
  });

  it('SCAN-175 (e) Remove takes one row only; the printing\'s others stay', () => {
    expect(removeRow(four(), `${W.printingId}~p`).map((l) => keyMark(rowKey(l.printingId, !!l.foil, !!l.promo))).sort()).toEqual(['f', 'fp', null].sort());
  });

  it('SCAN-174 (e), SCAN-175 (f) the label, the description, and the add announcement\'s end', () => {
    expect([SCAN_TEXT.promoTab, SCAN_TEXT.promoDescribe(JA.name, `${JA.code} Alt Art`)]).toEqual(['Promo', 'Mark Jinx, Demolitionist, OGN-030a/298 Alt Art as promo']);
    expect([[true, true], [true, false], [false, true], [false, false]].map(([f, p]) => SCAN_TEXT.boxesAvailable(f, p))).toEqual([
      ' Foil and Promo boxes available.',
      ' Foil box available.',
      ' Promo box available.',
      '',
    ]);
  });
});

describe('SPEC-020 SCAN-176: the kept list and the price (H-1765)', () => {
  const resolve = () => ({ cardKey: W.cardKey });

  it('AC 212 / SCAN-176 (a), SCAN-063 the four rows return with their marks: a count, a foil and a promo flag, nothing else', () => {
    const list: ScanList = [row(W, 1, FP), row(W, 2, P), row(W, 3, F), row(W, 4)];
    const raw = serializeScanList(list);
    const p = W.printingId;
    expect(JSON.parse(raw)).toEqual({ v: 1, lines: [{ p, n: 1, f: 1, pr: 1 }, { p, n: 2, pr: 1 }, { p, n: 3, f: 1 }, { p, n: 4 }] });
    expect(parseScanList(raw, resolve)).toEqual(list);
  });

  it('AC 212 / SCAN-176 (a) a list kept by 0.8.0 loads as it was, with no promo', () => {
    const raw = '{"v":1,"lines":[{"p":"OGN-055/298","n":2},{"p":"OGN-055/298","n":1,"f":1}]}';
    expect(parseScanList(raw, resolve)).toEqual([row(W, 2), row(W, 1, F)]);
  });

  it('AC 214 / SCAN-176 (c), SCAN-164 promo changes no price: $0.10, and $0.50 with foil', () => {
    const doc = DOC as unknown as Parameters<typeof copyPrice>[0];
    expect((['n', 'p', 'f', 'fp'] as const).map((m) => copyPrice(doc, W.printingId, m).cents)).toEqual([10, 10, 50, 50]);
  });
});
