/**
 * Test helper for SPEC-020: the scan screen's own rules (a lock, the tab's boxes, the picker's answer, a row's Remove and −) over a
 * list and a real decider, without its view. The countdown's timer (its starts are counted) and the Undo notice are left out; `undo` presses the last Undo.
 */
import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { MatCheckboxChange } from '@angular/material/checkbox';
import type { Lock, NameRead, PickerRequest, ScanDecider } from '../scan-decider';
import type { ScanPrinting } from '../scan-catalog';
import { keyFoil, keyOfLine, keyPrinting, keyPromo, rowCount, type RowKey, type RowMarks, type ScanList } from '../scan-list';
import { ScanScreen } from '../scan-screen';
import { stripPrinting, type AddedOrder } from '../scan-strip';
import { realScan } from './scan-fixtures';

interface Screen {
  onLock(l: Lock): void;
  onNameChecked(l: Lock, asked: boolean, reads: readonly NameRead[]): void;
  picked(request: PickerRequest, choice: ScanPrinting | null): void;
  toggleMark(mark: keyof RowMarks, e: MatCheckboxChange): void;
  remove(row: object, index: number): void;
  fewer(row: object): void;
}

export function screenRules(decider: ScanDecider, before: ScanList = [], added: AddedOrder = []) {
  const { scan } = realScan();
  const list = signal(before);
  const order = signal(added);
  const announcement = signal('');
  const counting = signal<{ readonly key: number; readonly id: string } | null>(null);
  const strip = () => {
    const key = stripPrinting(order(), list());
    const p = key === null ? undefined : scan.byId.get(keyPrinting(key));
    return p && key !== null ? { p, key, foil: keyFoil(key), promo: keyPromo(key), count: rowCount(list(), key) } : null;
  };
  let undo: (() => void) | null = null;
  const sounds: string[] = [];
  let countdowns = 0;
  const screen = Object.assign(Object.create(ScanScreen.prototype) as object, {
    decider,
    list,
    order,
    announcement,
    counting,
    strip,
    tab: () => null,
    last: signal<ScanPrinting | null>(null),
    locked: signal(false),
    note: signal(''),
    status: signal(''),
    entrance: signal(0),
    expanded: signal(true),
    desktop: signal(true),
    chimeOn: () => true,
    chime: { play: (kind: string) => sounds.push(kind) },
    countKey: 0,
    flip: false,
    run: [],
    gone: null,
    evidence: null,
    scanData: { scan, promo: [] },
    host: document.createElement('div'),
    injector: TestBed.inject(Injector),
    startCountdown: () => void countdowns++,
    offerUndo: (_text: string, f: () => void) => void (undo = f),
  }) as unknown as Screen;
  const rowOf = (key: RowKey) => {
    const p = scan.byId.get(keyPrinting(key));
    return { key, p, printingId: keyPrinting(key), name: p?.name ?? '', count: rowCount(list(), key) };
  };
  return {
    list,
    strip,
    announcement,
    /** The sounds played so far. */
    sounds,
    countdowns: () => countdowns,
    /** The row whose timer bar runs (SCAN-116 (b)). */
    barRow: () => counting()?.id ?? null,
    lock: (l: Lock) => screen.onLock(l),
    nameChecked: (l: Lock, asked: boolean, reads: readonly NameRead[]) => screen.onNameChecked(l, asked, reads),
    pick: (request: PickerRequest, choice: ScanPrinting | null) => screen.picked(request, choice),
    /** A press on a box of the tab. */
    tick: (mark: keyof RowMarks) => screen.toggleMark(mark, { source: {} } as MatCheckboxChange),
    removeRow: (key: RowKey) => screen.remove(rowOf(key), list().findIndex((l) => keyOfLine(l) === key)),
    fewer: (key: RowKey) => screen.fewer(rowOf(key)),
    undo: () => undo?.(),
  };
}
