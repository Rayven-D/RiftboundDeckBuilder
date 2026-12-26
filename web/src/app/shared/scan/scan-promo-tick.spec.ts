/**
 * SPEC-020 SCAN-187 (H-1768), ACs 238 to 241: the scan ticks Promo when it reads the promo mark, a `P` in the code line. The switch
 * (`promoTick`) is off in this version; the tests turn it on for one decider. No RJ words on the details: *default, proposed*.
 */
import { signal } from '@angular/core';
import type { MatCheckboxChange } from '@angular/material/checkbox';
import { ScanDecider, type Lock } from './scan-decider';
import type { ScanPrinting } from './scan-catalog';
import { rowKey, type ScanList } from './scan-list';
import { ScanScreen } from './scan-screen';
import { SCAN_TUNING } from './scan-tuning';
import { showsPromo } from './snap';
import { codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';

const W = printing('OGN-055/298');
const J = printing('OGN-030/298');
const row = (p: ScanPrinting, count: number, marks: { foil?: true; promo?: true } = {}) => ({ printingId: p.printingId, cardKey: p.cardKey, count, ...marks });

describe('SPEC-020 SCAN-187 (a) the promo mark in a read (H-1768)', () => {
  it('AC 238 / SCAN-187 (a) a P by itself after the number, before or after the language, is the mark; other words and another card\'s line are not', () => {
    const yes = [
      ['UNL • 016/219 • P', 'UNL-016/219'],
      ['VEN • 109/166 • P • EN', 'VEN-109/166'],
      ['VEN - 155/166 - EN - P', 'VEN-155/166'],
      ['RAD 0O8/167 P', 'RAD-008/167'],
      ['VEN • R06 • EN • P', 'VEN-R06'],
      ['UNL • T01 • P', 'UNL-T01'],
      ['some rules text\nOGN • 055/298 • P\n© Riot Games', 'OGN-055/298'],
    ];
    const no = [
      ['UNL • 016/219', 'UNL-016/219'],
      ['VEN • 109/166 • EN', 'VEN-109/166'],
      ['OGN • 055/298 Polar Engine Studio', 'OGN-055/298'],
      ['P OGN • 055/298', 'OGN-055/298'],
      ['OGN • 055/298\nP', 'OGN-055/298'],
      ['OGN • 055/298\nUNL • 016/219 • P', 'OGN-055/298'],
      ['', 'OGN-055/298'],
    ];
    expect(yes.filter(([raw, code]) => !showsPromo(raw, code))).toEqual([]);
    expect(no.filter(([raw, code]) => showsPromo(raw, code))).toEqual([]);
  });

  it('AC 239 / SCAN-187 (c) the mark changes no match: a code reads as the same card with and without it (every 25th code; all 1,415 checked once, 2026-12-25)', () => {
    const wrong = realScan().scan.printings.filter((_, i) => i % 25 === 0).flatMap((p) => {
      const text = p.code.replace('-', ' • ');
      const o = p.landscape ? 'cw' : 'up';
      const [plain, ...marked] = [text, `${text} • P`, `${text} • P • EN`, `${text} • EN • P`].map((t) => codeRead(t, 80, o).snap);
      return marked.some((m) => m.printing !== plain.printing || m.dist !== plain.dist || m.partial !== plain.partial) ? [p.code] : [];
    });
    expect(wrong).toEqual([]);
  });
});

describe('SPEC-020 SCAN-187 (b), (d) the lock and the box (H-1768)', () => {
  const lockOf = (promoTick: boolean, reads: readonly string[], add = 'OGN • 055/298'): Lock => {
    const d = new ScanDecider((k) => realScan().scan.printingsOf(k), { ...SCAN_TUNING, promoTick });
    d.start();
    reads.forEach((raw, i) => d.noteCode(codeRead(raw, 20), i * 100));
    const r = d.handle({ code: codeRead(add, 90) }, 1000);
    if (r.kind !== 'lock') throw new Error(r.kind);
    return r.lock;
  };

  it('AC 240 / SCAN-187 (d) the switch is off in this version: a read of the mark says nothing; on, any read of that card in its last 5 s does', () => {
    expect(SCAN_TUNING.promoTick).toBe(false);
    const p = 'OGN • 055/298 • P';
    expect(lockOf(SCAN_TUNING.promoTick, [p], p).evidence.promo).toBeUndefined();
    expect(lockOf(true, [], p).evidence.promo).toBe(true);
    expect(lockOf(true, [p]).evidence.promo).toBe(true);
    expect(lockOf(true, []).evidence.promo).toBeUndefined();
    expect(lockOf(true, ['OGN • 030/298 • P']).evidence.promo).toBeUndefined(); // another card's
  });

  /** The scan screen's own rules over a list, without its view; the strip shows the newest row. */
  const screen = (list: ScanList, promo: readonly string[]) => {
    const order = signal<readonly string[]>([]);
    const self = Object.assign(Object.create(ScanScreen.prototype) as object, {
      list: signal(list),
      order,
      run: [],
      counting: signal(null),
      announcement: signal(''),
      flip: false,
      scanData: { promo },
      chimeOn: () => false,
      strip: () => {
        const key = order().at(-1)!;
        return { p: realScan().scan.byId.get(key.replace(/~.*/, ''))!, key, foil: /~fp?$/.test(key), promo: /~f?p$/.test(key) };
      },
      signalAdded(p: ScanPrinting) {
        order.set([p.printingId]);
      },
    });
    return self as unknown as { onLock(l: Lock): void; onNameChecked(l: Lock, asked: boolean, reads: readonly unknown[]): void; toggleMark(m: 'foil' | 'promo', e: MatCheckboxChange): void; list(): ScanList; order(): readonly string[]; announcement(): string };
  };
  const lock = (over: Partial<Lock> = {}): Lock => ({ ...lockOf(true, [], 'OGN • 055/298 • P'), nameCheck: false, ...over });
  const box = { source: {} } as MatCheckboxChange;

  it('AC 241 / SCAN-187 (b) the mark read: the copy is on the promo row, said once; none for a print with no promo version, or with no mark', () => {
    const s = screen([], [W.printingId]);
    s.onLock(lock());
    expect(s.list()).toEqual([row(W, 1, { promo: true })]);
    expect(s.order().at(-1)).toBe(rowKey(W.printingId, false, true));
    expect(s.announcement()).toContain('Promo. Wielder of Water, OGN-055/298, now 1 promo.');

    const none = screen([], [J.printingId]);
    none.onLock(lock());
    expect(none.list()).toEqual([row(W, 1)]);

    const plain = screen([], [W.printingId]);
    plain.onLock(lock({ evidence: { sure: true, names: [], codes: [] } }));
    expect(plain.list()).toEqual([row(W, 1)]);
  });

  it('AC 241 / SCAN-187 (b) with a name check it waits for its end: ticked when nothing is asked, not when the app asks', () => {
    for (const asked of [false, true]) {
      const s = screen([], [W.printingId]);
      const l = lock({ nameCheck: true });
      s.onLock(l);
      expect(s.list()).toEqual([row(W, 1)]);
      s.onNameChecked(l, asked, [nameRead(W.name)]);
      expect(s.list()).toEqual([row(W, 1, asked ? {} : { promo: true })]);
    }
  });

  it('AC 241 / SCAN-187 (b) an untick stays: after the tick, and when the box was used before the name check ended', () => {
    const s = screen([], [W.printingId]);
    const l = lock();
    s.onLock(l);
    s.toggleMark('promo', box);
    s.onNameChecked(l, false, []);
    expect(s.list()).toEqual([row(W, 1)]);

    const early = screen([], [W.printingId]);
    const checked = lock({ nameCheck: true });
    early.onLock(checked);
    early.toggleMark('promo', box);
    early.toggleMark('promo', box);
    early.onNameChecked(checked, false, []);
    expect(early.list()).toEqual([row(W, 1)]);
  });

  it('SCAN-187 (b) a promo row at 99: the copy stays unmarked', () => {
    const s = screen([row(W, 99, { promo: true })], [W.printingId]);
    s.onLock(lock());
    expect(s.list()).toEqual([row(W, 1), row(W, 99, { promo: true })]);
  });
});
