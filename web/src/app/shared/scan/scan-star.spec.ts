/**
 * SPEC-020 0.10.0 section V, SCAN-182 to SCAN-185 (H-1900), ACs 219 to 230: the star after the number. The rules on text, with the
 * time passed in, over the committed card snapshot, the spec's test lists S and S2 (ids and prices invented), and the closer look
 * itself on drawn characters. In a browser, with the real reader: `web/e2e/camera-scan-star-h1900.e2e.ts`.
 */
import type { StandInDoc } from '@shared/stand-ins';
import { ENTRIES, JARVAN, JARVAN_ID, REAL, listDoc } from '../cards/testing/stand-in-fixtures';
import { withStandIns } from '../cards/stand-ins';
import { buildScanCatalog } from './scan-catalog';
import { PICKER_REASONS, ScanDecider, snapFor, type CodeRead, type Decision, type NameRead } from './scan-decider';
import type { Binarisation } from './scan-geometry';
import { applyPickerChoice } from './scan-list';
import { linesOf } from './scan-reader';
import { SCAN_TUNING } from './scan-tuning';
import type { Picture } from './scan-watch';
import { aboveSize, buildCodeIndex, buildNameIndex, matchNames, parseCodes, snapCode } from './snap';
import { cutSpot, starSign, type Spot, type StarSign } from './star-look';
import { cardPicture } from './testing/scan-fixtures';

const T = SCAN_TUNING;

function world(doc: StandInDoc | null) {
  const scan = buildScanCatalog(withStandIns(REAL, doc).view);
  const index = buildCodeIndex(scan.printings);
  const names = buildNameIndex(scan.printings);
  return {
    index,
    /** `look`: what the closer look at the read's own frame says; none: it can't tell. */
    read: (text: string, confidence = 90, bin: Binarisation = 'adapt', look?: () => StarSign): CodeRead => ({
      orient: 'up',
      snap: snapFor(text, 'up', index),
      confidence,
      raw: text,
      bin,
      ...(look && { look }),
    }),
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
const riot = world(null);
const S = world(listDoc());
/** S with Jarvan IV's number corrected (CARD-094 (a)). */
const { [JARVAN_ID]: jarvan, ...others } = ENTRIES;
const S2 = world(listDoc({ s: { ...others, 'RAD-176*/167': { ...jarvan, number: '176*/167', cardKey: JARVAN } } }));

const says = (r: Decision | null) =>
  r?.kind === 'lock' ? r.lock.printing.printingId : r?.kind === 'picker' ? `asks ${r.picker.best.printingId}` : r?.kind === 'idle' ? r.status : (r?.kind ?? null);
const LINE = 'A * was seen (RAD 176*/167), but the app knows no signed card for it. Tap the right card.';
const star = (): StarSign => 'star';
const none = (): StarSign => 'none';

describe('SPEC-020 SCAN-182 every form of the star is kept', () => {
  it('AC 219 / SCAN-182 a star directly after the number, after a space, twice, or as any bullet: OGN, 299, a star, size 298', () => {
    const forms = ['299*/298', '299 */298', '299**/298', '299 * */298', '299*  /  298', ...[...'•·∙●◦°'].flatMap((b) => [`299${b}/298`, `299 ${b}/298`, `299 ${b} /298`])];
    for (const form of forms) {
      const [p, ...more] = parseCodes(`OGN ${form}`);
      expect([p.set, p.num, p.size, p.code, !!p.bullet, more.length], form).toEqual(['OGN', '299*', '298', 'OGN-299*/298', !form.includes('*'), 0]);
    }
  });

  it('AC 219 / SCAN-182 the bullet between the set code and the number is a separator, and one after the size or an `a` is no star', () => {
    for (const text of ['OGN • 299/298', 'OGN 299/298', 'OGN • 299/298 • EN', 'OGN * 299/298']) expect(parseCodes(text)[0].num, text).toBe('299');
    expect(parseCodes('OGN • 030a • /298')[0].num).toBe('030A');
    // Without a slash a bullet after the number says nothing.
    expect(parseCodes('RAD • 176 • EN')[0].num).toBe('176');
  });

  it('AC 219 / SCAN-182 (d) a bullet star is matched as the plain number, and keeps the match with the star for when it counts', () => {
    const s = snapCode('OGN 299•/298', riot.index);
    expect([s.printing?.code, s.dist, s.star?.plain.code, s.star?.taken?.printing?.code]).toEqual(['OGN-299/298', 0, 'OGN-299/298', 'OGN-299*/298']);
    expect(snapCode('OGN 299 */298', riot.index).printing?.code).toBe('OGN-299*/298');
  });
});

describe('SPEC-020 SCAN-183 a closer look before the plain print', () => {
  it('AC 220 / SCAN-182, SCAN-183 a doubtful bullet star, then the plain number read sure: the look decides', () => {
    for (const [found, code] of [[true, 'OGN-299*/298'], [false, 'OGN-299/298']] as const) {
      const d = riot.decider();
      expect(says(d.handle({ code: riot.read('OGN 299•/298', 45) }, 0))).toBe('reading');
      expect(says(d.handle({ code: riot.read('OGN 299/298') }, 500))).toBe('look');
      expect(says(d.looked(found, 600))).toBe(code);
    }
  });

  it('AC 220 / SCAN-025 (f) the same with a literal `*`: the signed print locks with no look', () => {
    const look = vi.fn(none);
    const d = riot.decider();
    d.handle({ code: riot.read('OGN 299*/298', 45) }, 0);
    expect(says(d.handle({ code: riot.read('OGN 299/298', 90, 'adapt', look) }, 500))).toBe('OGN-299*/298');
    expect(look).not.toHaveBeenCalled();
  });

  it('SCAN-184 (a) a bullet star read surely, or by both filters, is a star: the signed print locks', () => {
    expect(says(riot.decider().handle({ code: riot.read('OGN 299•/298', 90) }, 0))).toBe('OGN-299*/298');
    const d = riot.decider();
    d.handle({ code: riot.read('OGN 299•/298', 45) }, 0);
    expect(says(d.handle({ code: riot.read('OGN 299•/298', 45, 'otsu') }, 500))).toBe('OGN-299*/298');
  });

  it('AC 221 / SCAN-183 (c) the look at the read\'s own frame finds the star: one signed print, at once, no question; the reads that miss it again add nothing', () => {
    const d = riot.decider();
    expect(says(d.handle({ code: riot.read('OGN 299/298', 90, 'adapt', star) }, 0))).toBe('OGN-299*/298');
    // A read still with the reader when it locked.
    expect(d.lateRead(riot.read('OGN 299/298', 90, 'otsu'), 400)).toBeNull();
    d.endPauseIfDue(T.pauseMs);
    for (let t = 3100, i = 0; t < 20_000; t += 500, i++) {
      // With the look unsure as well: nothing moved, so it is the same card.
      const r = d.handle({ code: riot.read('OGN 299/298', 90, i % 2 ? 'otsu' : 'adapt', i % 3 ? star : undefined) }, t);
      expect(r.kind, `at ${t}`).toBe('idle');
    }
  });

  it('AC 221 / SCAN-183 (c), SCAN-112 (h) a first sure read without the star, then reads with it by both filters, also late ones: one signed print, never a second row', () => {
    for (const second of [false, true]) {
      const d = riot.decider();
      const added: string[] = [];
      const take = (r: Decision | null) => void (r && r.kind !== 'idle' && r.kind !== 'look' && added.push(`${says(r)}`));
      // The first read's own frame shows the star, or (`second`) only the second look does.
      const first = d.handle({ code: riot.read('OGN 299/298', 90, 'adapt', second ? undefined : star) }, 0);
      expect(first.kind).toBe(second ? 'look' : 'lock');
      take(second ? d.looked(true, 400) : first);
      for (const [text, bin] of [['OGN 299*/298', 'otsu'], ['OGN 299/298', 'otsu'], ['OGN 299*/298', 'adapt']] as const) take(d.lateRead(riot.read(text, 90, bin), 500));
      for (let t = 600, i = 0; t < 15_000; t += 400, i++) {
        d.endPauseIfDue(t);
        take(d.takeFired());
        take(d.handle({ code: riot.read('OGN 299*/298', 90, i % 2 ? 'otsu' : 'adapt') }, t));
      }
      expect(added, `second look: ${second}`).toEqual(['OGN-299*/298']);
    }
  });

  it('AC 221 / SCAN-183 (c), SCAN-154 the signed card stays the last card: its name and its code without the star show the same-card message', () => {
    const d = riot.decider();
    d.handle({ code: riot.read('OGN 299/298', 90, 'adapt', star) }, 0);
    d.endPauseIfDue(T.pauseMs);
    expect(says(d.handle({ code: riot.read('OGN 299/298'), names: [riot.name('OGN-299/298')] }, 3500))).toBe('same-card');
  });

  it('AC 222 / SCAN-183 (d) one sure read, 2 of 3, or code and name, and no star: one plain print, at the latest starLookMs after the decision', () => {
    const plain = (confidence: number, bin: Binarisation = 'adapt', look?: () => StarSign) => riot.read('OGN 299/298', confidence, bin, look);
    const ways: [string, (d: ScanDecider, look?: () => StarSign) => Decision][] = [
      ['exact code', (d, look) => d.handle({ code: plain(90, 'adapt', look) }, 1000)],
      ['2 of 3', (d, look) => (d.handle({ code: plain(45) }, 0), d.handle({ code: plain(45, 'otsu', look) }, 1000))],
      ['code + name', (d, look) => d.handle({ code: plain(90, 'adapt', look), names: [riot.name('OGN-299/298')] }, 1000)],
    ];
    for (const [rule, way] of ways) {
      const sure = way(riot.decider(), none);
      expect(sure.kind === 'lock' && [sure.lock.printing.code, sure.lock.rule], rule).toEqual(['OGN-299/298', rule]);
      const d = riot.decider();
      const r = way(d);
      expect(r.kind === 'look' && r.look.until, rule).toBe(1000 + T.starLookMs);
      // Nothing else is read or added meanwhile.
      expect([d.readsAllowed(), d.heldStatus(1100), says(d.handle({ code: plain(90) }, 1200))]).toEqual([false, 'reading', 'reading']);
      const late = d.looked(false, 1000 + T.starLookMs);
      expect(late.kind === 'lock' && [late.lock.printing.code, late.lock.rule], rule).toEqual(['OGN-299/298', rule]);
      expect(d.looked(true, 2600).kind).toBe('idle');
    }
  });

  it('AC 223 / SCAN-183 (e), SCAN-184 (d) no look for a star already read, nor for a number with no `*` twin within the size; a doubtful star on it asks nothing', () => {
    const look = vi.fn(star);
    expect(says(riot.decider().handle({ code: riot.read('OGN 299*/298', 90, 'adapt', look) }, 0))).toBe('OGN-299*/298');
    expect(says(riot.decider().handle({ code: riot.read('OGN 055/298', 90, 'adapt', look) }, 0))).toBe('OGN-055/298');
    const d = riot.decider();
    expect(d.handle({ code: riot.read('OGN 055*/298', 45) }, 0).kind).toBe('idle');
    expect(says(d.handle({ code: riot.read('OGN 055/298', 90, 'adapt', look) }, 500))).toBe('OGN-055/298');
    expect(look).not.toHaveBeenCalled();
  });

  it('AC 224 / SCAN-183 (a) (2) above the size with no twin: looked at, then RAD-176/167, with no question', () => {
    expect(['RAD-176/167', 'RAD-167/167', 'RAD-R01', 'OGN-299*/298', 'OGN-007b/298'].map(aboveSize)).toEqual([true, false, false, false, false]);
    const d = S.decider();
    expect(says(d.handle({ code: S.read('RAD 176/167') }, 0))).toBe('look');
    expect(says(d.looked(false, T.starLookMs))).toBe('RAD-176/167');
  });

  it('AC 228 / SCAN-183, CARD-094 (a) with the corrected list RAD 176*/167 locks the signed stand-in, and RAD 176/167 with no star Riot\'s', () => {
    const r = S2.decider().handle({ code: S2.read('RAD 176*/167') }, 0);
    expect(r.kind === 'lock' && [r.lock.printing.code, r.lock.printing.cardKey, r.lock.printing.standIn]).toEqual(['RAD-176*/167', JARVAN, true]);
    expect(says(S2.decider().handle({ code: S2.read('RAD 176/167', 90, 'adapt', none) }, 0))).toBe('RAD-176/167');
    expect(says(S2.decider().handle({ code: S2.read('RAD 176/167', 90, 'adapt', star) }, 0))).toBe('RAD-176*/167');
  });

  it('SCAN-183 (c) a second read shows the star by its text or by its spot, and only for the number looked at', () => {
    const d = riot.decider();
    d.handle({ code: riot.read('OGN 299/298') }, 0);
    const shows = (text: string, confidence = 45, look?: () => StarSign) => d.showsStar(riot.read(text, confidence, 'otsu', look), 100);
    expect([shows('OGN 299*/298'), shows('OGN 299/298', 45, star), shows('OGN 299•/298', 90)]).toEqual([true, true, true]);
    expect([shows('OGN 299/298', 90, none), shows('OGN 299•/298'), shows('OGN 300*/298', 90), shows('OGN 300/298', 90, star), shows('')]).toEqual([false, false, false, false, false]);
  });
});

describe('SPEC-020 SCAN-183 (f) to (h): the countdown, a pause, a swap', () => {
  const FIRST = 'OGN-265/298';
  /** Another card was added at 0, and a plain card with a `*` twin is decided at `at`, in the countdown. */
  const counting = (at: number, look?: () => StarSign) => {
    const d = riot.decider();
    expect(says(d.handle({ code: riot.read(FIRST) }, 0))).toBe(FIRST);
    return { d, r: d.handle({ code: riot.read('OGN 299/298', 90, 'adapt', look) }, at) };
  };

  it('AC 229 / SCAN-183 (f) looked at in the countdown, added at zero: the plain print, or the signed one', () => {
    for (const [found, code] of [[false, 'OGN-299/298'], [true, 'OGN-299*/298']] as const) {
      const { d, r } = counting(1000);
      expect([says(r), d.isPending, d.heldStatus(1100)]).toEqual(['look', true, 'paused']);
      expect(says(d.looked(found, 1200))).toBe('paused');
      expect([d.endPauseIfDue(T.pauseMs - 1), d.takeFired()]).toEqual([false, null]);
      expect(d.endPauseIfDue(T.pauseMs)).toBe(true);
      expect(says(d.takeFired())).toBe(code);
    }
    const { d } = counting(1000, star);
    d.endPauseIfDue(T.pauseMs);
    expect(says(d.takeFired())).toBe('OGN-299*/298');
  });

  it('AC 229 / SCAN-183 (f) the look still runs at zero: added when it ends, the countdown is not restarted', () => {
    const { d, r } = counting(2500);
    expect(r.kind === 'look' && r.look.until).toBe(2500 + T.starLookMs);
    expect([d.endPauseIfDue(T.pauseMs), d.takeFired(), d.phase, d.heldStatus(3000)]).toEqual([true, null, 'scanning', 'reading']);
    expect(d.readSlots(3100, 2, 0)).toBe(0);
    expect(says(d.looked(false, 4000))).toBe('OGN-299/298');
  });

  it('AC 229 / SCAN-183 (f), SCAN-112 (d) taken away in the countdown: the decision is dropped', () => {
    const { d } = counting(500);
    const table: Picture = { ...cardPicture(1), g: cardPicture(1).g.map(() => 120) };
    for (let t = 600; t < 1600; t += 66) expect(d.handle({ soft: true, pic: table }, t).kind).toBe('idle');
    expect([d.looking, d.isPending]).toEqual([null, false]);
    d.endPauseIfDue(T.pauseMs);
    expect(d.takeFired()).toBeNull();
  });

  it('AC 229 / SCAN-183 (h), SCAN-126 (b) a pause, a covered scan or a hidden page during a look: nothing is added, then the card is read anew', () => {
    for (const stop of [(d: ScanDecider) => d.halt(100), (d: ScanDecider) => d.interrupted(100)]) {
      const d = riot.decider();
      d.handle({ code: riot.read('OGN 299/298') }, 0);
      stop(d);
      expect([d.looking, d.looked(true, 200).kind]).toEqual([null, 'idle']);
      d.resume(1000);
      expect(says(d.handle({ code: riot.read('OGN 299/298', 90, 'adapt', none) }, 1500))).toBe('OGN-299/298');
    }
  });

  it('AC 229 / SCAN-183 (g) swapped during a look: the plain print already decided is added, with no name check, and the next card is read', () => {
    const d = riot.decider();
    const [a, b] = [cardPicture(1), cardPicture(2)];
    d.picture(a, 0);
    d.handle({ code: riot.read('OGN 299/298') }, 10);
    d.readFrom(a);
    expect([d.picture(a, 60), d.takeFired()]).toEqual([null, null]);
    expect(d.picture(b, 126)).toBe('another');
    const r = d.takeFired();
    expect(r?.kind === 'lock' && [r.lock.printing.code, r.lock.nameCheck]).toEqual(['OGN-299/298', false]);
    expect(d.looked(true, 130).kind).toBe('idle');
    for (let t = 200; t < 600; t += 66) d.picture(b, t);
    expect(says(d.handle({ code: riot.read(FIRST) }, 700))).toBe('paused');
    d.endPauseIfDue(200 + T.pauseMs);
    expect(says(d.takeFired())).toBe(FIRST);
  });

  it('AC 229 / SCAN-183 (g) taken away during a look: added once the table shows', () => {
    const d = riot.decider();
    d.handle({ code: riot.read('OGN 299/298') }, 0);
    const table: Picture = { ...cardPicture(1), g: cardPicture(1).g.map(() => 120) };
    const added: string[] = [];
    for (let t = 66; t < 1400; t += 66) {
      const r = d.handle({ soft: true, pic: table }, t);
      if (r.kind !== 'idle') added.push(`${says(r)}`);
    }
    expect([added, d.unmoved]).toEqual([['OGN-299/298'], false]);
  });

  it('SCAN-183, SCAN-112 (h) a sure read of a card covered meanwhile: its own frame tells, with no second look', () => {
    expect(says(riot.decider().lateRead(riot.read('OGN 299/298', 90, 'adapt', star), 0))).toBe('OGN-299*/298');
    expect(says(riot.decider().lateRead(riot.read('OGN 299/298'), 0))).toBe('OGN-299/298');
  });
});

describe('SPEC-020 SCAN-184 a clearly seen star with no known card', () => {
  /** AC 225 (a), (b), (c): each ends in a question. */
  const ways: [string, () => [ScanDecider, Decision]][] = [
    ['(a) read sure', () => { const d = S.decider(); return [d, d.handle({ code: S.read('RAD 176*/167') }, 0)]; }],
    ['(b) at confidence 45 by both filters', () => { const d = S.decider(); expect(d.handle({ code: S.read('RAD 176*/167', 45) }, 0).kind).toBe('idle'); return [d, d.handle({ code: S.read('RAD 176*/167', 45, 'otsu') }, 400)]; }],
    ['(c) found by the look', () => { const d = S.decider(); d.handle({ code: S.read('RAD 176/167') }, 0); return [d, d.looked(true, 400)]; }],
  ];
  for (const [what, way] of ways)
    it(`AC 225 / SCAN-184 (a), (b) ${what}: nothing is added, RAD-176/167 first, then its card's other printings, with the line; a tap adds one, Skip none, and it does not ask again`, () => {
      for (const skip of [false, true]) {
        const [d, r] = way();
        const p = r.kind === 'picker' ? r.picker : null;
        expect([p?.best.printingId, p?.reason]).toEqual(['RAD-176/167', LINE]);
        expect(p!.options[0].cardKey).toBe(p!.best.cardKey);
        expect(applyPickerChoice([], p!, skip ? null : p!.best).list.map((l) => [l.printingId, l.count])).toEqual(skip ? [] : [['RAD-176/167', 1]]);
        d.chosen(p!, skip ? null : p!.best, 500);
        d.endPauseIfDue(500 + T.pauseMs);
        for (let t = 3600, i = 0; t < 20_000; t += 500, i++) expect(d.handle({ code: S.read(i % 3 ? 'RAD 176*/167' : 'RAD 176/167', 90, i % 2 ? 'otsu' : 'adapt') }, t).kind).toBe('idle');
      }
    });

  it('AC 225 / SCAN-184 (b), SCAN-112 (g) reached in the countdown, it opens at its end; not over the card just added as it lies unmoved', () => {
    const d = S.decider();
    d.handle({ code: S.read('OGN 265/298') }, 0);
    expect(says(d.handle({ code: S.read('RAD 176*/167') }, 500))).toBe('paused');
    d.endPauseIfDue(T.pauseMs);
    expect(d.takeFired()).toBeNull();
    const e = S.decider();
    e.handle({ code: S.read('OGN 265/298') }, 0);
    e.picture(cardPicture(1), 300);
    for (let t = 366; t < 800; t += 66) e.picture(cardPicture(2), t);
    expect(says(e.handle({ code: S.read('RAD 176*/167') }, 900))).toBe('paused');
    e.endPauseIfDue(T.pauseMs);
    expect(says(e.takeFired())).toBe('asks RAD-176/167');
  });

  it('AC 226 / SCAN-184 (d) one doubtful star read, then RAD 176/167 sure and no star found: RAD-176/167, no question', () => {
    const d = S.decider();
    expect(d.handle({ code: S.read('RAD 176*/167', 45) }, 0).kind).toBe('idle');
    expect(says(d.handle({ code: S.read('RAD 176/167', 90, 'adapt', none) }, 500))).toBe('RAD-176/167');
  });

  it('SCAN-184 (b), (c) after a clearly seen star a plain read of the last 5 s adds nothing by itself', () => {
    const d = S.decider();
    d.noteCode(S.read('RAD 176*/167'), 0);
    expect(says(d.handle({ code: S.read('RAD 176/167', 90, 'otsu', none) }, 4000))).toBe('asks RAD-176/167');
    expect(PICKER_REASONS.star('RAD 176/167')).toBe(LINE);
  });
});

describe('SPEC-020 SCAN-185 a star never picks another number', () => {
  const X = world(listDoc({ s: { ...ENTRIES, 'RAD-175*/167': { ...jarvan, number: '175*/167', id: 900050 } } }));

  it('AC 227 / SCAN-185 RAD 176*/167, sure or not, by one or both filters, with or without the other cards\' names: never 175* or 179*', () => {
    expect(X.read('RAD 176*/167').snap.top.map((t) => t.printing.code).filter((c) => c.includes('*'))).toEqual([]);
    for (const confidence of [90, 45])
      for (const bins of [['adapt', 'adapt'], ['adapt', 'otsu']] as const)
        for (const id of [null, 'RAD-175*/167', 'RAD-179*/167', JARVAN_ID]) {
          const d = X.decider();
          for (let t = 0; t < 12_000; t += 400) {
            let r = d.handle({ code: X.read('RAD 176*/167', confidence, bins[(t / 400) % 2]), names: id ? [X.name(id)] : [] }, t);
            if (r.kind === 'look') r = d.looked(true, t + 100);
            if (r.kind === 'idle') continue;
            expect(says(r), `${confidence} ${bins} ${id}`).not.toMatch(/17[59]\*/);
            break;
          }
        }
  });

  it('SCAN-185, SCAN-020 a look-alike character is the same number; the search still finds any `*` print', () => {
    expect(snapCode('RAD I79*/167', S.index).shared).toHaveLength(2);
    expect(snapCode('0GN 3O1*/298', riot.index).printing?.code).toBe('OGN-301*/298');
    expect(snapCode('rad 171*', S.index, 2, { allowShort: true }).printing?.code).toBe('RAD-171*/167');
  });
});

/** Characters of 5 x 7 dots, a dot 3 pixels wide and 4 high: the code's line as the reader's band shows it. */
const DOTS: Record<string, string> = {
  '0': '01110 10001 10001 10001 10001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110', '2': '01110 10001 00001 00110 01000 10000 11111',
  '6': '01110 10000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00010 00100 00100 00100', '8': '01110 10001 10001 01110 10001 10001 01110',
  '9': '01110 10001 10001 01111 00001 00001 01110', '*': '10101 01110 11111 01110 10101 00000 00000', '/': '00001 00001 00010 00100 00100 01000 01000', '•': '00000 00000 00110 00110 00000 00000 00000',
};
function drawn(text: string, o: { ink?: number; paper?: number; blur?: number; noise?: number; speck?: boolean } = {}): Spot {
  const { ink = 235, paper = 40, blur = 1, noise = 10 } = o;
  const pad = 12;
  const w = text.length * 18 + pad * 2;
  const h = 28 + pad * 2;
  let g = new Float32Array(w * h).fill(paper);
  [...text].forEach((ch, i) =>
    (DOTS[ch] ?? '').split(' ').forEach((row, y) =>
      [...row].forEach((on, x) => {
        if (on !== '1') return;
        for (let k = 0; k < 12; k++) g[(pad + y * 4 + Math.floor(k / 3)) * w + pad + (i * 6 + x) * 3 + (k % 3)] = ink;
      }),
    ),
  );
  // Glare: a bright patch over the spot between the number and the slash.
  if (o.speck) for (let y = 0; y < h; y++) for (let x = 0; x < 21; x++) g[y * w + pad + 42 + x] = 250;
  for (let n = 0; n < blur; n++) g = g.map((_, i) => (g[Math.max(0, i - 1)] + g[i] + g[Math.min(g.length - 1, i + 1)] + g[Math.max(0, i - w)] + g[Math.min(g.length - 1, i + w)]) / 5);
  let seed = 7;
  const gray = Uint8Array.from(g, (v) => Math.max(0, Math.min(255, v + (((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 1000) / 1000 - 0.5) * noise)));
  return { gray, w, h };
}

describe('SPEC-020 SCAN-183 (b) the look at the spot (star-look.ts)', () => {
  const NUMBERS = ['299', '227', '176', '190', '268'];

  it('AC 221, AC 222 / SCAN-183 (b) a star after the number is seen and none is imagined: light or dark print, blurred, dark, with a language after it', () => {
    for (const n of NUMBERS)
      for (const o of [{}, { ink: 20, paper: 220 }, { blur: 2 }, { ink: 110, paper: 30 }, { ink: 250, paper: 170 }])
        for (const tail of ['', ' • 77']) {
          expect(starSign(drawn(`${n}*/298${tail}`, o)), `${n}*${tail} ${JSON.stringify(o)}`).toBe('star');
          expect(starSign(drawn(`${n}/298${tail}`, o)), `${n}${tail} ${JSON.stringify(o)}`).toBe('none');
        }
  });

  it('AC 222 / SCAN-183 (d) glare on the spot, a blur, an empty line or half a code is never a star', () => {
    for (const s of [drawn('299/298', { speck: true }), drawn('299/298', { blur: 40 }), drawn('299*/298', { blur: 40 }), drawn('       '), drawn('299/'), drawn('/298'), drawn('299298'), drawn('299/298', { ink: 50, paper: 40 })])
      expect(starSign(s)).not.toBe('star');
  });

  it('SCAN-183 (b) the spot is cut around the code\'s words, whose place comes from the reader', () => {
    const s = drawn('299*/298');
    const band = new Uint8Array(400 * 200).fill(40);
    for (let y = 0; y < s.h; y++) band.set(s.gray.subarray(y * s.w, (y + 1) * s.w), (y + 90) * 400 + 60);
    const [word] = linesOf({ text: '', confidence: 0, lines: [{ text: 'x', words: [{ text: '299/298', confidence: 80, bbox: { x0: 72, y0: 102, x1: 60 + s.w - 14, y1: 130 } }] }] })[0].words;
    const spot = cutSpot(band, 400, 200, word.box!)!;
    expect(spot.w * spot.h).toBeLessThan(band.length / 4);
    expect(starSign(spot)).toBe('star');
    expect(cutSpot(band, 400, 200, { x: 0, y: 0, w: 4, h: 30 })).toBeNull();
  });
});
