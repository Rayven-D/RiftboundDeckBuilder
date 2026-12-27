/**
 * SPEC-020 0.12.0 (H-1919, H-1914, H-1918), AC 245 to AC 253, AC 255 to AC 257: a phone that shakes while a card is being read, a late read one character off a
 * card of the pile, and a card laid on one that was added while something moved. The loop's part: `scan-loop-drop.spec.ts`; the browser's
 * (AC 254): `e2e/camera-scan-shake-h1919.e2e.ts`.
 */
import { ScanDecider, type Decision } from './scan-decider';
import { SCAN_TUNING } from './scan-tuning';
import { changedTiles, onlyShifted, type Picture } from './scan-watch';
import { cardPicture, codeRead, nameRead, realScan } from './testing/scan-fixtures';

const ALT = 'UNL-113a/219';
const PLAIN = 'UNL-113/219';
const PILED = 'RAD-028/167';
const NEAR = 'RAD-078/167';
const OTHER = 'OGN-265/298';
const ZERO = SCAN_TUNING.pauseMs;
const { w: W, h: H, otherTiles } = SCAN_TUNING.picture;
const { x: shiftX, y: shiftY } = SCAN_TUNING.shake;

const CARD = cardPicture(1);
/** The same card, as far off as a shake may shift it. */
const SHAKEN = cardPicture(1, shiftX, shiftY);
const LAID = cardPicture(3);
const flat = (v: number): Picture => ({ w: W, h: H, g: new Uint8Array(W * H).fill(v) });
/** A hand over the lower right half of `pic`. */
const hand = (pic: Picture): Picture => ({ ...pic, g: pic.g.map((v, i) => (Math.hypot((i % W) - W, Math.floor(i / W) - 45) < 24 ? 170 + 8 * Math.sin(i / 90) : v)) });

const decider = () => {
  const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
  d.start();
  return d;
};
const says = (r: Decision | null) =>
  r?.kind === 'lock' ? r.lock.printing.code : r?.kind === 'corrected' ? `${r.from.code} > ${r.to.code}` : r?.kind === 'picker' ? `asks ${r.picker.best.code}` : null;
/** One read of `code`, decided on at `t`. */
const read = (d: ScanDecider, code: string, t: number, confidence = 90, bin: 'adapt' | 'otsu' = 'adapt') => {
  const r = d.handle({ code: codeRead(code, confidence, 'up', bin) }, t);
  return says(r.kind === 'look' ? d.looked(false, t) : r);
};
const both = (d: ScanDecider, code: string, t: number, confidence = 90) => [read(d, code, t, confidence, 'adapt'), read(d, code, t + 400, confidence, 'otsu')];
const still = (d: ScanDecider, pic: Picture, from: number, n = 3) => {
  for (let i = 0; i < n; i++) d.picture(pic, from + i * 66);
};
/** `pic` is laid there and stands still. */
const laid = (d: ScanDecider, pic: Picture, t: number) => {
  expect(d.picture(pic, t)).toBe('another');
  still(d, pic, t + 66);
};
const zero = (d: ScanDecider, t: number = ZERO) => {
  d.endPauseIfDue(t);
  return says(d.takeFired());
};
const added = (code: string) => {
  const d = decider();
  expect(read(d, code, 0)).toBe(code);
  still(d, CARD, 50);
  return d;
};
/** A card in view, being read since 300: one unsure read so far. */
const reading = () => {
  const d = decider();
  still(d, CARD, 0);
  expect(read(d, ALT, 300, 20)).toBeNull();
  return d;
};

describe('SPEC-020 SCAN-150 the picture shifted by a shake (H-1919)', () => {
  it('SCAN-150 (ii) a drawing shifted by up to 2 px across and 3 px down either way is the same one', () => {
    for (let dy = -shiftY; dy <= shiftY; dy++) for (let dx = -shiftX; dx <= shiftX; dx++) expect(onlyShifted(CARD, cardPicture(1, dx, dy)), `${dx}, ${dy}`).toBe(true);
    expect(changedTiles(CARD, SHAKEN)).toBeGreaterThanOrEqual(otherTiles);
  });

  it('SCAN-150 (ii) another card, an empty table (dark, light or blown out), a hand or a picture of another size is not', () => {
    for (const card of [2, 3, 4, 5, 6, 7]) expect(onlyShifted(CARD, cardPicture(card, 2, -3)), `card ${card}`).toBe(false);
    for (const v of [0, 40, 120, 240, 250, 255]) expect([onlyShifted(CARD, flat(v)), onlyShifted(flat(v), CARD)], `table ${v}`).toEqual([false, false]);
    expect([onlyShifted(CARD, hand(CARD)), onlyShifted(CARD, hand(SHAKEN)), onlyShifted(hand(CARD), CARD)]).toEqual([false, false, false]);
    expect(onlyShifted(CARD, { w: 40, h: 60, g: new Uint8Array(2400) })).toBe(false);
  });

  it('SCAN-150 (ii) at every shift each tile lies inside both pictures: no pixel outside either is read', () => {
    const watched = (p: Picture) => {
      const read = new Set<number>();
      const g = new Proxy(p.g, {
        get(target, key) {
          if (typeof key === 'string' && /^-?\d+$/.test(key)) read.add(+key);
          const v: unknown = Reflect.get(target, key, target);
          return typeof v === 'function' ? v.bind(target) : v;
        },
      });
      return { pic: { ...p, g } as Picture, read };
    };
    const [a, b] = [watched(CARD), watched(LAID)];
    for (let dy = -shiftY; dy <= shiftY; dy++) for (let dx = -shiftX; dx <= shiftX; dx++) expect(changedTiles(a.pic, b.pic, dx, dy)).toBeLessThanOrEqual(24);
    for (const { read } of [a, b]) expect([Math.min(...read) >= 0, Math.max(...read) < W * H, read.size > 0]).toEqual([true, true, true]);
  });

  it('SCAN-150 (ii) the count stops once it is past `most`', () => {
    const all = changedTiles(CARD, LAID);
    expect([0, 3, all].map((most) => changedTiles(CARD, LAID, 0, 0, most))).toEqual([1, 4, all]);
  });
});

describe('SPEC-020 SCAN-150 a shake while a card is being read (H-1919)', () => {
  it('AC 245 / SCAN-150, SCAN-022 a shake by 2 px across and 3 px down is no movement: reads may start, a running one counts, a second agreeing one of the other filter adds the card, and the times for a question go on', () => {
    const d = reading();
    const since = 1000 - d.noLockMs(1000);
    for (let i = 0; i < 12; i++) {
      const t = 500 + i * 100;
      expect(d.picture(i % 2 ? CARD : SHAKEN, t), `shake ${i}`).toBeNull();
      expect([d.readsAllowed(), d.readSlots(t, 2, 0), t - d.noLockMs(t)], `shake ${i}`).toEqual([true, 2, since]);
    }
    // Its frame is from before the shakes.
    d.noteCode(codeRead(ALT, 20, 'up', 'otsu'), 1700, 400);
    expect(read(d, ALT, 1700, 20, 'otsu')).toBe(ALT);
  });

  /** Four shakes within the limits, from 500 on: the 4 moves in 6 s are used up. */
  const shakes = (d: ScanDecider) => {
    for (let i = 0; i < 4; i++) expect(d.picture(i % 2 ? CARD : SHAKEN, 500 + i * 100)).toBeNull();
  };

  it('AC 255 / SCAN-150 (iii) four shakes, then a larger one: it waits its turn and drops nothing, and a second agreeing read still adds the card', () => {
    const d = reading();
    shakes(d);
    expect(d.picture(cardPicture(1, 6, 0), 900)).toBeNull();
    expect(d.readsAllowed()).toBe(true);
    expect(read(d, ALT, 1700, 20, 'otsu')).toBe(ALT);
  });

  it('AC 255 / SCAN-150 (iii) another card laid after four shakes waits its turn, but both cards end on the list', () => {
    const d = decider();
    still(d, CARD, 0);
    shakes(d);
    expect(d.picture(LAID, 900)).toBeNull();
    // The read of the first card, its frame from before that.
    expect(read(d, PILED, 1000)).toBe(PILED);
    still(d, LAID, 1066);
    expect(zero(d, 1000 + ZERO)).toBeNull();
    expect(read(d, OTHER, 4500)).toBe(OTHER);
    expect(d.picture(LAID, 6600)).toBe('another');
  });

  it('AC 245 / SCAN-150 (iii), SCAN-113 (c) a shake does not end the rest after 10 s without a result', () => {
    const d = decider();
    still(d, CARD, 0);
    for (let t = 0; t <= SCAN_TUNING.restAfterMs; t += 100) d.pace.sharp(t);
    still(d, CARD, 10_100);
    expect(d.pace.resting).toBe(true);
    for (let i = 0; i < 6; i++) expect(d.picture(i % 2 ? CARD : SHAKEN, 10_400 + i * 100)).toBeNull();
    expect(d.pace.resting).toBe(true);
  });

  it('AC 246 / SCAN-150 (v) a shift by 6 px across or down, either way, another drawn card, a hand or an empty table is a movement: what was read before counts for nothing', () => {
    const cases: [string, Picture][] = [
      ['6 px to the right', cardPicture(1, 6, 0)],
      ['6 px to the left', cardPicture(1, -6, 0)],
      ['6 px down', cardPicture(1, 0, 6)],
      ['6 px up', cardPicture(1, 0, -6)],
      ['another card', LAID],
      ['another card, shifted', cardPicture(3, 2, 3)],
      ['a hand', hand(CARD)],
      ['an empty table', flat(120)],
    ];
    for (const [what, pic] of cases) {
      const d = reading();
      expect(d.picture(pic, 500), what).toBe('another');
      expect(d.readsAllowed(), what).toBe(false);
      still(d, pic, 566);
      expect(read(d, ALT, 1500, 20, 'otsu'), what).toBeNull();
    }
  });

  it('AC 247 / SCAN-150 (i) a held card, the countdown, a waiting decision, the same-card message or a look for a star: the same shift is a movement, as before', () => {
    const held = () => {
      const d = added(PLAIN);
      zero(d);
      d.noteName(nameRead('Master Yi\nTEMPERED'), 3200, 3200, CARD);
      d.noteCode(codeRead(PLAIN, 90), 3200, 3200);
      d.handle({ code: undefined }, 3200);
      expect(d.isHeld).toBe(true);
      return d;
    };
    const cases: [string, () => ScanDecider, Picture, Picture][] = [
      ['held', held, CARD, SHAKEN],
      ['the countdown', () => added(PLAIN), CARD, SHAKEN],
      ['a decision waits', () => {
        const d = added(PLAIN);
        laid(d, LAID, 300);
        both(d, OTHER, 700);
        expect(d.isPending).toBe(true);
        return d;
      }, LAID, cardPicture(3, shiftX, shiftY)],
      ['the same-card message', () => {
        const d = held();
        expect(d.extraCopy(3250)).toBe('starts');
        return d;
      }, CARD, SHAKEN],
      ['a look for a star', () => {
        const d = decider();
        still(d, CARD, 0);
        expect(d.handle({ code: codeRead('OGN-299/298', 90) }, 300).kind).toBe('look');
        return d;
      }, CARD, SHAKEN],
    ];
    for (const [what, start, before, after] of cases) {
      const d = start();
      d.picture(before, 3300);
      expect(d.picture(after, 3366), what).toBe('another');
    }
  });

  it('AC 247 / SCAN-150 (i) a movement waiting its turn: a shake does not take it back, it is acted on when the oldest of the 4 is 6 s ago', () => {
    const d = decider();
    still(d, CARD, 0);
    for (let k = 0; k < 4; k++) laid(d, k % 2 ? CARD : LAID, 300 + k * 400);
    expect(d.picture(LAID, 2300)).toBeNull();
    expect(d.picture(cardPicture(3, shiftX, shiftY), 2400)).toBeNull();
    expect(d.extraCopy(2400)).toBe('wait');
    expect(d.picture(cardPicture(3, shiftX, shiftY), 6400)).toBe('another');
  });

  it('AC 248 / SCAN-150 (iv), SCAN-186 (d) a shake still ends "unmoved": the `a` print read by both filters then gets its own row', () => {
    const d = added(PLAIN);
    expect(zero(d)).toBeNull();
    d.picture(CARD, 3300);
    expect(d.unmoved).toBe(true);
    expect(d.picture(SHAKEN, 3366)).toBeNull();
    expect(d.unmoved).toBe(false);
    expect(both(d, ALT, 4000)).toEqual([null, ALT]);
  });

  it('SCAN-150, SCAN-111 a different card laid straight on another while the phone shakes counts as laid, and is added', () => {
    const d = added(PILED);
    zero(d);
    // Three shakes (the first picture is the card as it lay): one of the 4 moves is free.
    for (let i = 0; i < 4; i++) expect(d.picture(cardPicture(1, i % 3, -i), 3300 + i * 66)).toBeNull();
    expect(d.picture(cardPicture(3, -1, 2), 3700)).toBe('another');
    for (let i = 1; i < 20; i++) d.picture(cardPicture(3, i % 3, -(i % 4)), 3700 + i * 66);
    expect(d.readsAllowed()).toBe(true);
    expect(read(d, OTHER, 5000)).toBe(OTHER);
  });
});

describe('SPEC-020 SCAN-112 (h) a late read one character off a card of the pile (H-1914)', () => {
  const late = (d: ScanDecider, code: string, now: number, frameAt: number) => says(d.lateRead(codeRead(code, 90), now, frameAt));

  it('AC 249 / SCAN-112 (h) `RAD-078/167` read late of a frame of `RAD-028/167`, which nothing moved until then: nothing is added; `OGN-265/298` is', () => {
    const run = (code: string, before: (d: ScanDecider) => void = () => undefined) => {
      const d = added(PILED);
      zero(d);
      before(d);
      still(d, CARD, 3500);
      laid(d, LAID, 4000);
      return late(d, code, 4500, 3900);
    };
    expect(run(NEAR)).toBeNull();
    expect(run(OTHER)).toBe(OTHER);
    // A shake is no movement here.
    expect(run(NEAR, (d) => expect(d.picture(SHAKEN, 3300)).toBeNull())).toBeNull();
  });

  it('AC 249 / SCAN-112 (h) the same of a frame from before the card was added, and of a card that a late read added in the countdown: its frame counts, not the moment of the add', () => {
    const d = added(PILED);
    laid(d, LAID, 300);
    expect(late(d, OTHER, 600, 280)).toBeNull(); // waits for the end of the countdown
    expect(zero(d)).toBe(OTHER);
    // `OGN 205/298`: that frame showed OGN-265, one character off.
    expect(late(d, 'OGN-205/298', ZERO + 100, 270)).toBeNull();
    expect(zero(d, 2 * ZERO)).toBeNull();
    expect(d.isLast(realScan().scan.printings.find((p) => p.code === OTHER)!)).toBe(true);
  });

  it('AC 250 / SCAN-112 (h) of a frame from after a movement it is the next number of a sorted pile, and is added', () => {
    const d = added(PILED);
    laid(d, LAID, 300);
    expect(late(d, NEAR, 1200, 900)).toBeNull(); // the countdown
    expect(zero(d)).toBe(NEAR);
  });

  it('AC 250 / SCAN-112 (h) so it is after a stretch where the picture was not watched, also long after it', () => {
    const cases: [string, (d: ScanDecider) => void][] = [
      ['a menu or a hidden page', (d) => d.interrupted(3300)],
      ['a pause', (d) => (d.halt(3300), d.resume(3400))],
      ['a camera restart', (d) => (d.warmUp(), d.start(3300))],
      ['the guide box moved', (d) => d.guideMoved(3300)],
    ];
    for (const [what, unseen] of cases) {
      for (const at of [5000, 60_000]) {
        const d = added(PILED);
        zero(d);
        unseen(d);
        still(d, CARD, at - 200);
        laid(d, LAID, at + 100);
        expect(late(d, NEAR, at + 400, at), `${what}, frame at ${at}`).toBe(NEAR);
      }
    }
  });

  it('SCAN-112 (h) laid unseen while the guide box settles, on a card added then: it counts', () => {
    const d = decider();
    d.guideMoved(100);
    expect(read(d, PILED, 700)).toBe(PILED);
    expect(late(d, NEAR, 1900, 1000)).toBeNull(); // the countdown
    expect(zero(d, 700 + ZERO)).toBe(NEAR);
  });

  it('SCAN-112 (h) what is kept for this stays small, and goes with the card: at most the cards of the pile, and the movements of the last reads', () => {
    const d = decider();
    const own = d as unknown as { readAt: Map<string, number>; stirs: unknown[]; pile: { printingId: string }[] };
    // Numbers whose last digit is the sum of the others: any two are at least two characters apart, so one sure read adds each.
    const codes = realScan().scan.printings.filter((p) => !p.landscape && /^OGN-\d{3}\/298$/.test(p.code) && (+p.code[4] + +p.code[5]) % 10 === +p.code[6]).map((p) => p.code);
    expect(codes.length).toBeGreaterThan(SCAN_TUNING.held.pile);
    for (const [i, code] of codes.entries()) {
      expect(read(d, code, i * 1000)).toBe(code);
      d.halt(i * 1000 + 500);
      for (const id of own.readAt.keys()) expect(own.pile.map((p) => p.printingId)).toContain(id);
    }
    expect(own.readAt.size).toBe(SCAN_TUNING.held.pile);
    d.scanAnyway(40_000);
    expect(own.readAt.size).toBe(SCAN_TUNING.held.pile - 1);
    for (let i = 0; i < 2000; i++) d.picture(i % 2 ? CARD : LAID, 41_000 + i * 66);
    expect(own.stirs.length).toBeLessThan(300);
    expect(own.readAt.size).toBe(0); // all of them have moved for every read to come
  });
});

describe('SPEC-020 SCAN-027 a sure code with one digit wrong (H-1914)', () => {
  it('AC 251 / SCAN-027, SCAN-052 (a) `SFD 225/221` at 71 adds Irelia, Fervent; its name check reads "Bard, Mercurial" clearly: the app asks', () => {
    const d = decider();
    const first = d.handle({ code: codeRead('SFD 225/221', 71) }, 0);
    const r = first.kind === 'look' ? d.looked(false, 0) : first;
    expect(says(r)).toBe('SFD-225/221');
    const asked = r.kind === 'lock' ? d.checkName(r.lock, nameRead('Bard\nMERCURIAL')) : null;
    expect([asked?.mode, asked?.best.code, asked?.otherName]).toEqual(['confirm', 'SFD-225/221', 'Bard, Mercurial']);
    expect(d.phase).toBe('picker');
  });
});

describe('SPEC-020 SCAN-186 a card added while something moves (H-1918)', () => {
  /** The plain print in view, a hand from 1000 on, and its slow read, sure, that ends during that. */
  const addedMoving = () => {
    const d = decider();
    still(d, CARD, 0);
    expect(d.picture(hand(CARD), 1000)).toBe('another');
    expect(says(d.lateRead(codeRead(PLAIN, 90), 1050, 500, CARD))).toBe(PLAIN);
    return d;
  };
  const end = 1050 + ZERO;

  it('AC 252 / SCAN-186 (d) its `a` print is laid on it before the picture stands still: both cards are on the list', () => {
    const d = addedMoving();
    still(d, LAID, 1100, 5);
    expect(both(d, ALT, 1500)).toEqual([null, null]); // the countdown
    expect(zero(d, end)).toBe(ALT);
  });

  it('AC 253 / SCAN-186 (b) the movement ends with the drawing it was read from, shifted by a shake: the row is put right', () => {
    const d = addedMoving();
    still(d, SHAKEN, 1100, 5);
    expect(both(d, ALT, 1500)).toEqual([null, `${PLAIN} > ${ALT}`]);
    expect(zero(d, end)).toBeNull();
  });

  it.each([
    ['only a hand passed: the row is put right', LAID, [null, `${PLAIN} > ${ALT}`], null],
    ['its `a` print was laid on it: both cards are on the list', CARD, [null, null], ALT],
  ] as const)('SCAN-186 (b), (d) a decision that waited for zero is added while something moves; %s', (_, end, reads, last) => {
    const d = added(OTHER);
    laid(d, LAID, 500);
    expect(read(d, PLAIN, 1000)).toBeNull(); // it waits
    still(d, LAID, 1050, 5);
    d.picture(hand(LAID), ZERO - 60);
    expect(zero(d)).toBe(PLAIN);
    still(d, end, ZERO + 60, 5);
    expect(both(d, ALT, ZERO + 500)).toEqual(reads);
    expect(zero(d, 2 * ZERO)).toBe(last);
  });

  /** `LAID` is the fifth movement within 6 s and waits; it is acted on at 6400. A late read without the `a`, of a frame that shows `pic`, ends then. */
  const waited = (frameAt: number, pic: Picture | null) => {
    const d = decider();
    still(d, CARD, 0);
    for (let k = 0; k < 4; k++) laid(d, k % 2 ? CARD : LAID, 300 + k * 400);
    for (let i = 0; i < 4; i++) expect(d.picture(LAID, 2300 + i * 66)).toBeNull();
    expect(d.picture(LAID, 6400)).toBe('another');
    expect(says(d.lateRead(codeRead(PLAIN, 90), 6420, frameAt, pic))).toBe(PLAIN);
    still(d, LAID, 6466, 5);
    return d;
  };

  it('AC 256 / SCAN-186 (d), SCAN-150 the plain print in view, its `a` print laid as the fifth movement in 6 s, which waits, and then the late read of the plain one: both cards are on the list', () => {
    const d = waited(2200, CARD);
    expect(both(d, ALT, 6900)).toEqual([null, null]); // the countdown
    expect(zero(d, 6420 + ZERO)).toBe(ALT);
  });

  it('AC 256 / SCAN-186 (b), SCAN-150 the `a` print laid as that fifth movement, and a late read of its own frame misses the `a`: the row is put right, one card', () => {
    const d = waited(2600, LAID);
    expect(both(d, ALT, 6900)).toEqual([null, `${PLAIN} > ${ALT}`]);
    expect(zero(d, 6420 + ZERO)).toBeNull();
  });

  it('SCAN-186 (d) a late read whose picture is not known: it counts as moved', () => {
    const d = waited(2600, null);
    expect(both(d, ALT, 6900)).toEqual([null, null]);
    expect(zero(d, 6420 + ZERO)).toBe(ALT);
  });

  it('SCAN-186 nothing of that movement is left after a pause, "Scan anyway", a camera restart or a move of the guide box', () => {
    const cases: [string, (d: ScanDecider) => void][] = [
      ['a pause', (d) => d.halt(1100)],
      ['Scan anyway', (d) => (d.halt(1100), d.scanAnyway(1100))],
      ['a camera restart', (d) => (d.warmUp(), d.start(1100))],
      ['the guide box moved', (d) => d.guideMoved(1100)],
    ];
    for (const [what, stop] of cases) {
      const d = addedMoving();
      stop(d);
      const own = d as unknown as { movingSince: number | null; addedMoving: object | null };
      expect([own.movingSince, own.addedMoving], what).toEqual([null, null]);
    }
  });
});

describe('SPEC-020 SCAN-150 a hand that shakes 5 % of the box (H-2032)', () => {
  /** Each place is drawn once. */
  const drawn = new Map<string, Picture>();
  const at = (dx: number, dy: number): Picture => {
    const key = `${dx},${dy}`;
    if (!drawn.has(key)) drawn.set(key, cardPicture(1, dx, dy));
    return drawn.get(key)!;
  };
  const TABLE = flat(120);

  /** What is read, in turn, 1.4 s each; never sure. */
  const ORDER = ['adapt', 'otsu', 'name'] as const;

  /**
   * One card laid `lays` times for 14 s, taken away in between, as in the browser's test: how often it is added, or known as the same card again (the 'same card' message, which adds a copy). The same places (up to
   * 5 % of the box off, a new one every 120 ms) every time.
   */
  const knownOf = (lays: number): number => {
    let seed = 42;
    const off = (most: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return Math.round(((seed >>> 8) / 0xffffff) * 2 * most - most);
    };
    const d = decider();
    let count = 0;
    let t = 0;
    for (let i = 0; i < lays; i++) {
      let from = t;
      let turn = 0;
      let done = false;
      for (const end = t + 14_000; t < end && !done; t += 120) {
        if (d.picture(at(off(W * 0.05), off(H * 0.05)), t)) [from, turn] = [t, 0]; // the read that runs is dropped
        d.endPauseIfDue(t);
        if (t - from < 1400) continue;
        const what = ORDER[turn++ % ORDER.length];
        const r = d.handle(what === 'name' ? { code: null, names: [nameRead('Master Yi TEMPERED')] } : { code: codeRead(ALT, 20, 'up', what) }, t);
        done = says(r) === ALT || (r.kind === 'idle' && r.status === 'same-card');
        from = t;
      }
      if (done) count++;
      for (const end = t + 4000; t < end; t += 120) {
        d.picture(TABLE, t);
        d.endPauseIfDue(t);
      }
    }
    return count;
  };

  it('AC 257 / SCAN-150 (H-2032) 40 lays: 17 are known, 1 before 0.12.0; more than half are still missed', () => {
    expect(knownOf(40)).toBeGreaterThanOrEqual(12);
  }, 20_000);
});
