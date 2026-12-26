/**
 * SPEC-020 0.11.0 SCAN-186 (H-1853), AC 233 to AC 236: one card gives one row on the list; and H-1758 (SCAN-126 (a), AC 237): reads from
 * before a camera restart say nothing. The rules on text, over the committed card snapshot. The loop's part: `scan-loop-drop.spec.ts`.
 */
import { ScanDecider, type Decision } from './scan-decider';
import type { Binarisation } from './scan-geometry';
import type { ScanList } from './scan-list';
import { ScanScreen } from './scan-screen';
import { SCAN_TUNING } from './scan-tuning';
import { cardPicture, codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';

const ALT = 'UNL-113a/219';
const PLAIN = 'UNL-113/219';
const ZERO = SCAN_TUNING.pauseMs;
const FILTERS: readonly Binarisation[] = ['adapt', 'otsu'];

const decider = () => {
  const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
  d.start();
  return d;
};
const says = (r: Decision | null) =>
  r?.kind === 'lock' ? r.lock.printing.code : r?.kind === 'corrected' ? `${r.from.code} > ${r.to.code}` : r?.kind === 'picker' ? `asks ${r.picker.best.code}` : null;
/** `code` added at 0 by one sure read, its picture seen. */
const added = (code: string) => {
  const d = decider();
  const r = d.handle({ code: codeRead(code, 90) }, 0);
  expect(says(r.kind === 'look' ? d.looked(false, 0) : r)).toBe(code);
  for (const t of [50, 116, 182]) d.picture(cardPicture(1), t);
  return d;
};
/** Another card's picture: something was laid there. */
const laid = (d: ScanDecider, t: number) => {
  expect(d.picture(cardPicture(3), t)).toBe('another');
  for (let i = 1; i < 4; i++) d.picture(cardPicture(3), t + i * 66);
};
const zero = (d: ScanDecider) => {
  d.endPauseIfDue(ZERO);
  return says(d.takeFired());
};
/** A sure read of `code` by each filter in turn. */
const both = (d: ScanDecider, code: string, from: number) => FILTERS.map((bin, i) => says(d.handle({ code: codeRead(code, 90, 'up', bin) }, from + i * 400)));

describe('SPEC-020 SCAN-186 one card gives one row (H-1853)', () => {
  it('AC 233 / SCAN-186 (a), SCAN-112 (h) a late sure read without the `a` or `*` of the card just added adds nothing, lying there or gone; one of a different card still adds it', () => {
    for (const [on, late] of [[ALT, PLAIN], ['OGN-299*/298', 'OGN-299/298']]) {
      for (const gone of [false, true]) {
        const d = added(on);
        if (gone) laid(d, 300);
        expect(d.lateRead(codeRead(late, 90), 700), `${late}, gone: ${gone}`).toBeNull();
        expect(zero(d)).toBeNull();
      }
    }
    const d = added(ALT);
    laid(d, 300);
    d.lateRead(codeRead('OGN-265/298', 90), 700);
    expect(zero(d)).toBe('OGN-265/298');
  });

  it('AC 234 / SCAN-186 (a) an alt art lying unmoved, its code read without the `a` by both filters, in the countdown and after it: nothing is added; laid on it, the plain card is', () => {
    const d = added(ALT);
    expect(both(d, PLAIN, 500)).toEqual([null, null]);
    expect(zero(d)).toBeNull();
    for (let t = 3300; t < 20_000; t += 800) expect(both(d, PLAIN, t), `${t}`).toEqual([null, null]);
    const e = added(ALT);
    zero(e);
    laid(e, 3500);
    expect(both(e, PLAIN, 4000)).toEqual([null, PLAIN]);
  });

  it('SCAN-186 (d) the alt art laid on the plain card just added, and the reverse, in the countdown or after it: the picture moved, so each counts one copy, once', () => {
    for (const [under, top] of [[PLAIN, ALT], [ALT, PLAIN]]) {
      for (const at of [300, 3500]) {
        const what = `${top} on ${under} at ${at}`;
        const d = added(under);
        const counted = at > ZERO ? [zero(d)] : [];
        laid(d, at);
        counted.push(...both(d, top, at + 500));
        if (at < ZERO) counted.push(zero(d));
        for (const t of [at + 5000, at + 9000]) {
          counted.push(...both(d, top, t));
          d.endPauseIfDue(t + 3900);
          counted.push(says(d.takeFired()));
        }
        expect(counted.filter(Boolean), what).toEqual([top]);
      }
    }
  });

  it('AC 235 / SCAN-186 (b) the plain print added first, then the `a` read by both filters while nothing moved: the row is put right once, in the countdown or after it, and the alt art is the last card', () => {
    for (const at of [500, 3500]) {
      const d = added(PLAIN);
      if (at > ZERO) expect(zero(d)).toBeNull();
      expect(both(d, ALT, at), `${at}`).toEqual([null, `${PLAIN} > ${ALT}`]);
      expect([d.isLast(printing(ALT)), d.isLast(printing(PLAIN)), d.inPile(printing(PLAIN))]).toEqual([true, false, false]);
      if (at < ZERO) {
        expect(d.pauseLeft(1000)).toBe(ZERO - 1000); // the countdown goes on
        expect(zero(d)).toBeNull();
      }
      for (const code of [ALT, PLAIN]) expect(both(d, code, 5000), code).toEqual([null, null]);
    }
  });

  it('AC 235 / SCAN-186 (b) only one filter ever reads the `a`, twice, the other never: the row is put right and nothing is asked; read once, the plain print stays', () => {
    const d = added(PLAIN);
    zero(d);
    const seen: (string | null)[] = [];
    const read = (code: string, bin: Binarisation, t: number) => {
      d.noteName(nameRead('Master Yi\nTEMPERED'), t - 100);
      seen.push(says(d.handle({ code: codeRead(code, 20, 'up', bin) }, t)));
    };
    read(PLAIN, 'adapt', 3500);
    read(ALT, 'otsu', 5000);
    read(PLAIN, 'adapt', 6500);
    expect(seen).toEqual([null, null, null]);
    read(ALT, 'otsu', 8000);
    for (let t = 9500; t < 20_000; t += 1500) read(t % 1000 ? PLAIN : ALT, t % 1000 ? 'adapt' : 'otsu', t);
    expect(seen.filter(Boolean)).toEqual([`${PLAIN} > ${ALT}`]);
  });

  it('AC 235 / SCAN-186 (b) a late sure read with the `a` puts it right too; the name check of the plain print, still running, asks nothing', () => {
    const d = decider();
    const r = d.handle({ code: codeRead(PLAIN, 90) }, 0);
    expect(says(d.lateRead(codeRead(ALT, 90, 'up', 'otsu'), 400))).toBe(`${PLAIN} > ${ALT}`);
    expect(r.kind === 'lock' && d.checkName(r.lock, nameRead('Herald of the Arcane'))).toBeNull();
  });

  it('AC 244 / SCAN-186 (b) (H-1911) a slow read of an alt art, ending after its plain print was laid on it and added: both cards are on the list; a slow read of a frame from after that still puts the row right', () => {
    const late = (frameAt: number) => {
      const d = decider();
      for (const t of [0, 66, 132]) d.picture(cardPicture(1), t);
      laid(d, 1000); // the alt art, being read since 500, is covered now
      expect(says(d.handle({ code: codeRead(PLAIN, 90) }, 2000))).toBe(PLAIN);
      const at = says(d.lateRead(codeRead(ALT, 90, 'up', 'otsu'), 2300, frameAt));
      d.endPauseIfDue(2000 + ZERO);
      return at ?? says(d.takeFired());
    };
    expect(late(500)).toBe(ALT);
    expect(late(1900)).toBe(`${PLAIN} > ${ALT}`);
  });

  /** Four moves of card 1 within 6 s: the next one has to wait (`moveDue`). */
  const shaken = () => {
    const d = decider();
    for (const t of [0, 66, 132]) d.picture(cardPicture(1), t);
    for (let k = 0; k < 4; k++) {
      expect(d.picture(cardPicture(1, 5, 4), 300 + k * 400)).toBe('another');
      for (let i = 1; i < 5; i++) d.picture(cardPicture(1), 300 + k * 400 + i * 66);
    }
    return d;
  };
  /** Another card's picture that nothing acts on yet. */
  const unseen = (d: ScanDecider, t: number) => {
    for (let i = 0; i < 4; i++) expect(d.picture(cardPicture(3), t + i * 66)).toBeNull();
  };

  it('AC 244 / SCAN-186 (b) (H-1915) the plain print was laid on the alt art where the scan could not act on it: a slow read of the alt art from before that still gives both cards', () => {
    const watching = () => {
      const d = decider();
      for (const t of [1800, 1866, 1932]) d.picture(cardPicture(1), t);
      return d;
    };
    const cases: [string, () => ScanDecider][] = [
      ['the guide box moved', () => { const d = watching(); d.guideMoved(2000); unseen(d, 2300); return d; }],
      ['the guide box moved, and a menu', () => { const d = watching(); d.guideMoved(2000); d.interrupted(2100); unseen(d, 2300); return d; }],
      ['a menu or a hidden page', () => { const d = watching(); d.interrupted(2000); unseen(d, 2300); return d; }],
      ['the fifth move in 6 s', () => { const d = shaken(); unseen(d, 2300); return d; }],
    ];
    for (const [what, lay] of cases) {
      for (const at of [2700, 3700]) {
        const d = lay();
        expect(says(d.handle({ code: codeRead(PLAIN, 90) }, at)), what).toBe(PLAIN);
        const late = says(d.lateRead(codeRead(ALT, 90, 'up', 'otsu'), at + 200, 1950));
        d.endPauseIfDue(at + ZERO);
        expect(late ?? says(d.takeFired()), `${what}, read at ${at}`).toBe(ALT);
      }
    }
  });

  it('SCAN-186 (d) (H-1915) the alt art laid on the plain print just added, while a move waits or the guide box settles: both count', () => {
    const cases: [string, () => ScanDecider][] = [
      ['a move waits', shaken],
      ['the guide box settles', () => { const d = decider(); d.guideMoved(1900); return d; }],
    ];
    for (const [what, start] of cases) {
      const d = start();
      expect(says(d.handle({ code: codeRead(PLAIN, 90) }, 2000)), what).toBe(PLAIN);
      unseen(d, 2300);
      const said = both(d, ALT, 2700);
      d.endPauseIfDue(2000 + ZERO);
      expect([...said, says(d.takeFired())].filter(Boolean), what).toEqual([ALT]);
    }
  });

  // Known and accepted (Open question 54 (f)): the scan can't tell this from the case above, and an extra row shows, a lost card doesn't.
  it('AC 244 / SCAN-186 (b) (H-1911) the phone shakes over one alt art, its next read misses the `a`, then a slow read of a frame from before the shake ends: one extra row', () => {
    const d = decider();
    for (const t of [0, 66, 132]) d.picture(cardPicture(1), t);
    expect(d.picture(cardPicture(1, 5, 4), 1000)).toBe('another'); // the shake: the same card, moved
    for (let i = 1; i < 4; i++) d.picture(cardPicture(1), 1000 + i * 66);
    expect(says(d.handle({ code: codeRead(PLAIN, 90) }, 2000))).toBe(PLAIN);
    const at = says(d.lateRead(codeRead(ALT, 90, 'up', 'otsu'), 2300, 500));
    d.endPauseIfDue(2000 + ZERO);
    expect(at ?? says(d.takeFired())).toBe(ALT);
  });

  it('AC 235 / SCAN-186 (b) not when another card may have been laid there, nor after the user changed its row: the alt art is one more card', () => {
    const cases: [string, (d: ScanDecider) => void][] = [
      ['the picture moved', (d) => laid(d, 3100)],
      ['a pause', (d) => (d.halt(3100), d.resume(3200))],
      ['a menu or a hidden page', (d) => d.interrupted(3100)],
      ['the guide box moved', (d) => d.guideMoved(3100)],
      ['the row was changed', (d) => d.resetExtras()],
      ['an extra copy', (d) => (d.extraAdded(3100), d.endPauseIfDue(3100 + ZERO))],
    ];
    for (const [what, before] of cases) {
      const d = added(PLAIN);
      zero(d);
      before(d);
      expect(both(d, ALT, 7000), what).toEqual([null, ALT]);
    }
  });

  it('AC 236 / SCAN-186 (c), SCAN-151 VEN-192 lying there, its code once misread as VEN-190: its own name (0.71 like that card\'s) adds nothing; VEN-190\'s name does', () => {
    const own = nameRead('Curator of the Sands');
    expect(own.matches.find((m) => m.card.name.endsWith('Butcher of the Sands'))?.score).toBeGreaterThanOrEqual(SCAN_TUNING.nameEvidence);
    const read = (name: string) => {
      const d = added('VEN-192/166');
      zero(d);
      d.noteName(nameRead(name), 3300, 3200);
      const r = d.handle({ code: codeRead('VEN 190/166', 70) }, 3300);
      return says(r.kind === 'look' ? d.looked(false, 3400) : r);
    };
    expect(read('Curator of the Sands')).toBeNull();
    for (const piece of ['ATOR OF THE SANDS', 'er of the Sands', 'or of the Sands', 'ithe Sands']) expect(read(piece), piece).toBeNull();
    expect(read('Butcher of the Sands')).toBe('VEN-190/166');
  });
});

describe('SPEC-020 SCAN-186 (b) the list and the strip (H-1853)', () => {
  /** `ScanScreen.onCorrected` on a list whose newest row is the plain print's. */
  const correct = (list: ScanList, marks = { foil: false, promo: false }, fullLock: string | null = null) => {
    const key = `${PLAIN}${marks.foil ? '~f' : ''}`;
    const self = {
      now: list,
      said: [] as string[],
      order: { value: [key] as readonly string[], update(f: (o: readonly string[]) => readonly string[]) { this.value = f(this.value); } },
      strip: () => ({ p: printing(PLAIN), key, ...marks }),
      marksOn: () => marks,
      fullLock,
      evidence: {},
      last: { set: vi.fn() },
      counting: Object.assign(() => ({ key: 1, id: key }), { set: vi.fn() }),
      announce: (t: string) => void self.said.push(t),
      list: Object.assign(() => self.now, { set: (l: ScanList) => void (self.now = l) }),
    };
    (ScanScreen.prototype as unknown as { onCorrected(this: object, a: object, b: object): void }).onCorrected.call(self, printing(PLAIN), printing(ALT));
    return self;
  };
  const row = (code: string, count: number, more = {}) => ({ printingId: printing(code).printingId, cardKey: printing(code).cardKey, count, ...more });

  it('AC 235 / SCAN-186 (b) one copy moves to the alt art\'s row and the total stays; the strip and the bar follow, and it is said once', () => {
    const one = correct([row(PLAIN, 1)]);
    expect(one.now).toEqual([row(ALT, 1)]);
    expect(one.order.value.at(-1)).toBe(printing(ALT).printingId);
    expect(one.counting.set).toHaveBeenCalledWith({ key: 1, id: printing(ALT).printingId });
    expect(one.last.set).toHaveBeenCalledWith(printing(ALT));
    expect(one.said).toHaveLength(1);
    // An earlier copy of the plain print stays.
    expect(correct([row(PLAIN, 3), row(ALT, 1)]).now).toEqual([row(PLAIN, 2), row(ALT, 2)]);
  });

  it('SCAN-186 (b) its foil mark goes with it; a plain row at 99, to which the read added nothing, loses nothing', () => {
    expect(correct([row(PLAIN, 1, { foil: true })], { foil: true, promo: false }).now).toEqual([row(ALT, 1, { foil: true })]);
    expect(correct([row(PLAIN, 99)], undefined, printing(PLAIN).printingId).now).toEqual([row(ALT, 1), row(PLAIN, 99)]);
  });
});

describe('SPEC-020 SCAN-126 (a) a camera restart (H-1758)', () => {
  it('AC 237 / SCAN-126 (a) a code read and a name read of frames from before the restart, ending after it, add nothing together', () => {
    const run = (frame: number) => {
      const d = decider();
      d.warmUp();
      d.start(1000);
      d.noteName(nameRead('Herald of the Arcane'), 1500, frame);
      d.noteCode(codeRead('OGN 265/', 20), 1500, frame);
      return says(d.handle({ code: null, codes: [] }, 1500));
    };
    expect(run(900)).toBeNull();
    expect(run(1200)).toBe('OGN-265/298');
  });
});
