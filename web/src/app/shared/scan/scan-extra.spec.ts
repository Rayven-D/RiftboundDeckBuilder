/**
 * SPEC-020 0.8.0 (H-1780): the same card back to back (SCAN-167 to SCAN-172, ACs 177 to 196), as far as a unit test can hold it:
 * the 2 s, what stops them, the count and its reset on a test clock with made-up pictures; the dialog's list arithmetic and the
 * dialog itself. The screen's side (the pill, the tooltip, focus, the live region) is in `e2e/`.
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog, MatDialogState } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { NEVER, firstValueFrom } from 'rxjs';
import { AppDialog } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import { ScanDecider, type Decision, type IdleStatus } from './scan-decider';
import { ScanExtraDialog, openExtraDialog } from './scan-extra-dialog';
import {
  addScanned,
  answerNow,
  answerRun,
  answeredRun,
  changePrinting,
  moveMark,
  moveInRun,
  printingListed,
  removeRow,
  rowCount,
  rowKey,
  runTop,
  stepDown,
  stepUp,
  takeRun,
  undoRun,
  viewFollows,
  type ScanLine,
  type ScanList,
} from './scan-list';
import { SCAN_TEXT } from './scan-text';
import { SCAN_TUNING } from './scan-tuning';
import { changedTiles, type Picture } from './scan-watch';
import { cardPicture, codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';

const LOOK = 66;
const READ = 300;
const SHOWS = SCAN_TUNING.extraCopyMs;
/** At most so late: a look, and the last bit of a read. */
const SLACK = 200;

interface Card {
  readonly code: string;
  readonly pic: Picture;
}
const A: Card = { code: 'OGN-055/298', pic: cardPicture(1) };
const B: Card = { code: 'OGN-265/298', pic: cardPicture(2) };
const flip = (p: Picture, hit: (x: number, y: number) => boolean): Picture => ({ ...p, g: p.g.map((v, i) => (hit(i % p.w, Math.floor(i / p.w)) ? 255 - v : v)) });
/** A hand over the whole box: nothing in common with the card. */
const HAND = flip(A.pic, () => true);
const TABLE: Picture = { ...A.pic, g: new Uint8Array(A.pic.g.length).fill(120) };

/** A camera on a stand: what `ScanLoop` and the screen do around the decider, one look every 66 ms, one read at a time. */
class Stand {
  readonly d = new ScanDecider((k) => realScan().scan.printingsOf(k));
  t = 0;
  card: Card = A;
  /** When each copy was added, by code; when each message showed; when scanning paused itself. */
  readonly added: { readonly code: string; readonly at: number }[] = [];
  readonly messages: number[] = [];
  pausedAt: number | null = null;
  /** The reads find nothing. */
  blind = false;
  picture: ((t: number, card: Card) => Picture) | null = null;
  private hand = -1;
  private soft = { from: -1, to: -1, pic: null as Picture | null };
  private halted = false;
  private epoch = 0;
  private read: { readonly end: number; readonly from: number; readonly epoch: number; readonly check: boolean; readonly card: Card | null; readonly pic: Picture } | null = null;

  constructor() {
    this.d.start();
  }

  count(c = A): number {
    return this.added.filter((x) => x.code === c.code).length;
  }

  /** `card` is laid by a hand that passes for 0.25 s. */
  lay(card = this.card): void {
    this.card = card;
    this.hand = this.t + 250;
  }

  blur(after: number, ms: number, pic: Picture | null = null): void {
    this.soft = { from: this.t + after, to: this.t + after + ms, pic };
  }

  wait(ms: number): void {
    for (const end = this.t + ms; this.t < end; ) this.look();
  }

  until(done: () => boolean, limit = 20_000): void {
    for (const end = this.t + limit; !done(); ) {
      if (this.t > end) throw new Error(`nothing by ${this.t} ms`);
      this.look();
    }
  }

  pause(): void {
    this.d.halt(this.t);
    this.epoch++;
    this.halted = true;
  }

  resume(): void {
    this.halted = false;
    this.pausedAt = null;
    this.d.resume(this.t);
  }

  private look(): void {
    const t = (this.t += LOOK);
    if (this.halted) return;
    const { d } = this;
    const covered = t < this.hand;
    const pic = covered ? HAND : (this.picture?.(t, this.card) ?? this.card.pic);
    this.finish(t);
    if (this.halted) return;
    if (d.endPauseIfDue(t)) {
      const fired = d.takeFired();
      if (fired) this.decided(fired);
    }
    if (t >= this.soft.from && t < this.soft.to) return this.decided(d.handle({ soft: true, pic: this.soft.pic ?? pic }, t));
    if (d.picture(pic, t)) {
      this.epoch++;
      this.status(d.heldStatus(t));
    }
    if (d.extraDue(t)) {
      this.epoch++;
      d.extraAdded(t);
      this.added.push({ code: this.added.at(-1)!.code, at: t });
      return;
    }
    if (d.isHeld) {
      this.status(d.heldStatus(t));
      if (!this.read && d.checkDue(t)) this.start(covered, pic, true);
    } else if (!this.read && !d.isPending && d.readSlots(t, 1, 0) > 0) {
      d.readStarted(t);
      this.start(covered, pic, false);
    }
  }

  private start(covered: boolean, pic: Picture, check: boolean): void {
    if (check) this.d.checkStarted(this.t, 'name');
    this.read = { end: this.t + READ, from: this.t, epoch: this.epoch, check, card: covered || this.blind ? null : this.card, pic };
  }

  private finish(t: number): void {
    const r = this.read;
    if (!r || t < r.end) return;
    this.read = null;
    if (r.epoch !== this.epoch) return;
    if (r.card) {
      this.d.noteName(nameRead(printing(r.card.code).name.replace(', ', '\n')), t, r.from, r.pic);
      this.d.noteCode(codeRead(r.card.code, 90), t, r.from);
    }
    this.decided(this.d.handle({ code: r.card ? codeRead(r.card.code, 90) : null, codes: [] }, t));
    if (r.check && this.d.isHeld) {
      this.d.checkDone(t);
      this.status(this.d.heldStatus(t));
    }
  }

  private decided(r: Decision): void {
    if (r.kind === 'idle') return this.status(r.status);
    if (r.kind === 'picker') throw new Error(`asks: ${r.picker.reason}`);
    if (r.kind === 'look') throw new Error('a closer look at a card with no * twin');
    if (r.kind === 'corrected') throw new Error('a corrected row with no `a` print about');
    this.epoch++;
    this.added.push({ code: r.lock.printing.code, at: this.t });
  }

  private status(s: IdleStatus): void {
    if (s !== 'same-card' || this.d.phase !== 'scanning') return;
    const now = this.d.extraCopy(this.t);
    if (now === 'starts') this.messages.push(this.t);
    if (now !== 'pause') return;
    this.pause();
    this.pausedAt = this.t;
  }
}

/** The card locked (x1), its `n`th message showing. */
function shown(n = 1): Stand {
  const s = new Stand();
  s.until(() => s.messages.length === n);
  return s;
}
/** The first message showing: what happens is timed from it. */
const from = (s: Stand) => s.messages[0];

describe('SPEC-020 0.8.0 the message and its 2 s (SCAN-167 to SCAN-170)', () => {
  it('AC 177 / SCAN-167 (a), (b) no message in the 3 s of the add; it shows once the card was read after them, and nothing is added yet', () => {
    const s = shown();
    expect(s.count()).toBe(1);
    expect(from(s)).toBeGreaterThanOrEqual(s.added[0].at + SCAN_TUNING.pauseMs);
    expect(s.d.heldStatus(s.t)).toBe('same-card');
    expect(SCAN_TEXT.extraCopy).toBe('Card already scanned. Adding an extra copy in 2 seconds.');
    expect([SCAN_TEXT.extraPause, SCAN_TEXT.pauseScanning]).toEqual(['Pause', 'Pause scanning']);
  });

  it('AC 178 / SCAN-168 (a), (b), (e) the copy comes about 2 s after the message, with no read; a new 3 s runs and the card stays the last card', () => {
    const s = shown();
    s.blind = true;
    s.until(() => s.count() === 2);
    expect(s.messages).toHaveLength(1);
    expect(s.t - from(s)).toBeGreaterThanOrEqual(SHOWS);
    expect(s.t - from(s)).toBeLessThan(SHOWS + SLACK);
    expect([s.d.phase, s.d.pauseLeft(s.t), s.d.extraCopies]).toEqual(['paused', SCAN_TUNING.pauseMs, 1]);
    expect(s.d.isLast(printing(A.code))).toBe(true);
    expect(s.d.extraDue(s.t + 10_000)).toBe(false);
  });

  it('AC 178 / SCAN-168 (d) a name check of the first copy that ends after the extra one asks nothing', () => {
    const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
    d.start();
    const r = d.handle({ code: codeRead(A.code, 90) }, 0);
    if (r.kind !== 'lock') throw new Error('no lock');
    d.endPauseIfDue(3000);
    d.extraAdded(5500);
    expect(r.lock.nameCheck).toBe(true);
    expect(d.checkName(r.lock, nameRead('Herald of the Arcane'))).toBeNull();
  });

  it('AC 179 / SCAN-169 (a), (d) Pause 0.1 s or 1.9 s into it adds nothing, then or later; after the resume the card is read, a new message shows for 2 s, then x2', () => {
    for (const after of [100, 1900]) {
      const s = shown();
      s.wait(after - LOOK);
      s.pause();
      s.wait(15_000);
      expect(s.count()).toBe(1);
      const at = s.t;
      s.resume();
      expect([s.d.phase, s.d.heldStatus(at)]).toEqual(['scanning', 'looking']);
      s.until(() => s.messages.length === 2);
      expect(s.t).toBeGreaterThanOrEqual(at + READ);
      s.until(() => s.count() === 2);
      expect(s.t - s.messages[1]).toBeGreaterThanOrEqual(SHOWS);
      expect(s.t - s.messages[1]).toBeLessThan(SHOWS + SLACK);
    }
  });

  it('AC 181 / SCAN-170 (a), (b) the next identical card laid 1 s into it: the message goes, the first 2 s add nothing, and a new message counts it once', () => {
    const s = shown();
    s.wait(1000);
    s.lay();
    s.wait(LOOK);
    expect(s.d.heldStatus(s.t)).toBe('looking');
    s.wait(from(s) + SHOWS + LOOK - s.t);
    expect(s.count()).toBe(1);
    s.until(() => s.count() === 2);
    expect(s.messages).toHaveLength(2);
    expect(s.t - s.messages[1]).toBeGreaterThanOrEqual(SHOWS);
  });

  it('AC 182 / SCAN-170 (b), (e) the third copy laid 0.2 s or 2.5 s after an extra one is counted by the next message, once', () => {
    for (const after of [200, 2500]) {
      const s = shown();
      s.until(() => s.count() === 2);
      const at = s.t;
      s.wait(after);
      s.lay();
      s.wait(at + SCAN_TUNING.pauseMs + SHOWS - s.t);
      expect(s.count()).toBe(2);
      s.until(() => s.count() === 3);
      expect(s.messages).toHaveLength(2);
    }
  });

  it('AC 182 / SCAN-170 (b) a pile of 10, the next one laid after each add, scanning paused after the last: x10', () => {
    const s = new Stand();
    for (let n = 1; n <= 10; n++) {
      s.until(() => s.count() === n);
      if (n < 10) s.lay();
    }
    s.pause();
    s.wait(10_000);
    expect(s.count()).toBe(10);
  });

  it('AC 184 / SCAN-170 (a) another card laid 1 s into it is scanned as usual; the one before gains nothing', () => {
    const s = shown();
    s.wait(1000);
    s.lay(B);
    s.until(() => s.count(B) === 1);
    expect(s.messages).toHaveLength(1);
    expect(s.count(A)).toBe(1);
  });

  it('AC 184 / SCAN-170 (a) another card only read (its picture looks the same) stops it too', () => {
    const s = shown();
    s.d.noteName(nameRead('Herald of the Arcane'), s.t, s.t, A.pic);
    s.d.handle({ code: undefined }, s.t);
    expect(s.d.extraDue(s.t + SHOWS)).toBe(false);
  });

  it('AC 184 / SCAN-170 (d) a menu or a sheet, a hidden page, a pause, a guide box that moved, a camera restart: nothing is added by that timer', () => {
    const stops: ((d: ScanDecider, t: number) => void)[] = [(d, t) => d.interrupted(t), (d, t) => d.halt(t), (d, t) => d.guideMoved(t), (d) => d.warmUp(), (d) => d.stopExtra()];
    for (const stop of stops) {
      const s = shown(2);
      expect(s.d.extraCopies).toBe(1);
      stop(s.d, s.t);
      expect([s.d.extraDue(s.t + SHOWS), s.d.extraCopies]).toEqual([false, 0]);
    }
  });

  it('AC 184 / SCAN-170 (c) checks that find nothing while nothing moves neither stop nor restart it, and the message never goes', () => {
    const s = shown();
    s.blind = true;
    for (let missed = false; s.count() === 1; missed ||= !s.d.isHeld) {
      expect(s.d.heldStatus(s.t)).toBe('same-card');
      s.wait(LOOK);
      if (s.count() === 2) expect(missed).toBe(true);
    }
    expect(s.messages).toHaveLength(1);
    expect(s.t - from(s)).toBeLessThan(SHOWS + SLACK);
  });

  it('AC 184 / SCAN-170 (c) soft for 0.4 s in the middle and the same picture again: the message stays, the copy comes about 2 s after it showed', () => {
    const s = shown();
    s.blur(800, 400);
    s.wait(1100);
    expect([s.d.isHeld, s.d.heldStatus(s.t)]).toEqual([false, 'same-card']);
    s.until(() => s.count() === 2);
    expect(s.messages).toHaveLength(1);
    expect(s.t - from(s)).toBeLessThan(SHOWS + SLACK);
  });

  it('AC 184 / SCAN-170 (c) soft from 1.8 s to 2.3 s: no copy on a soft frame, one at the first sharp look after it', () => {
    const s = shown();
    s.blur(1800, 500);
    s.until(() => s.count() === 2);
    expect(s.messages).toHaveLength(1);
    expect(s.t - from(s)).toBeGreaterThanOrEqual(2300);
    expect(s.t - from(s)).toBeLessThan(2300 + 2 * LOOK);
  });

  it('AC 184 / SCAN-170 (a), (c) another picture after the blur, the 2 s over: no copy of the card before', () => {
    const s = shown();
    s.blur(1800, 500);
    s.wait(2000);
    s.card = B;
    s.until(() => s.count(B) === 1);
    expect(s.count(A)).toBe(1);
  });

  it('AC 184 / SCAN-170 (c), SCAN-156 0.8 s of frames that show no card: the card left, the timer adds nothing', () => {
    const s = shown();
    s.blur(500, 1000, TABLE);
    s.wait(1450);
    expect([s.count(), s.d.heldStatus(s.t), s.d.extraDue(s.t + SHOWS)]).toEqual([1, 'looking', false]);
  });

  it('AC 185 / SCAN-132 (a) a card turned down has no timer: with no message started nothing is due, however long it lies there; after Undo it is read first', () => {
    const s = shown();
    s.d.stopExtra(); // "Removed.": the screen starts no message for it
    expect(s.d.extraDue(s.t + 15_000)).toBe(false);
    s.d.resume(s.t); // Undo
    expect([s.d.isHeld, s.d.heldStatus(s.t)]).toEqual([false, 'looking']);
    s.until(() => s.messages.length === 2);
  });
});

describe('SPEC-020 0.8.0 a card left in the box (SCAN-171)', () => {
  it('AC 186 / SCAN-171 (a), SCAN-172 left there for 60 s: x2, x3 and x4 after three messages, then the pause in place of a fourth; resumed, the count starts at 0', () => {
    const s = new Stand();
    s.wait(60_000);
    expect([s.count(), s.messages.length]).toEqual([4, 3]);
    // Its countdown runs first.
    expect(s.pausedAt).toBeGreaterThanOrEqual(s.added[3].at + SCAN_TUNING.pauseMs);
    s.resume();
    s.wait(60_000);
    expect([s.count(), s.messages.length]).toEqual([7, 6]);
    expect(s.pausedAt).not.toBeNull();
  });

  it('AC 186 / SCAN-171 (c) two extra copies, then `resetExtras()` (what the screen calls when the user changes the row; that call is in e2e): three more before the pause; a running 2 s goes on', () => {
    const s = shown(3);
    expect(s.d.extraCopies).toBe(2);
    s.d.resetExtras();
    s.until(() => s.pausedAt !== null, 60_000);
    expect([s.count(), s.messages.length]).toEqual([6, 5]);
  });

  it('AC 187 / SCAN-171 (c), (d) a pile of 8, each laid by a hand that leaves the same picture, in the countdown or in the 2 s: x8, no pause', () => {
    for (const during of ['countdown', 'message']) {
      const s = new Stand();
      s.until(() => s.count() === 1);
      for (let n = 2; n <= 8; n++) {
        const seen = s.messages.length;
        if (during === 'message') s.until(() => s.messages.length > seen);
        s.wait(500);
        s.lay();
        s.until(() => s.count() === n);
        expect(s.pausedAt).toBeNull();
      }
    }
  });

  it('AC 187 / SCAN-171 (c) two extra copies with no movement, then one pass of a hand in the countdown: three more before the pause', () => {
    const s = shown(2);
    s.until(() => s.count() === 3);
    s.wait(1000);
    s.lay();
    s.until(() => s.pausedAt !== null, 60_000);
    expect(s.count()).toBe(6);
  });

  it('SCAN-171 (d) two changed tiles set the count back, from one look to the next, and do not stop the 2 s', () => {
    const nudged = flip(A.pic, (x, y) => x >= 3 && x < 23 && y >= 3 && y < 13);
    const n = changedTiles(A.pic, nudged);
    expect(n).toBeGreaterThanOrEqual(SCAN_TUNING.picture.resetTiles);
    expect(n).toBeLessThan(SCAN_TUNING.picture.otherTiles);
    const s = shown(2);
    s.wait(700);
    expect(s.d.extraCopies).toBe(1);
    s.picture = () => nudged;
    s.wait(LOOK);
    expect([s.d.extraCopies, s.d.heldStatus(s.t)]).toEqual([0, 'same-card']);
    s.until(() => s.count() === 3);
    expect(s.messages).toHaveLength(2);
  });

  it('SCAN-171 (d) movement resets the count also when the reads have to wait for their turn (4 moves in 6 s)', () => {
    const s = shown(2);
    s.until(() => s.count() === 3);
    for (let i = 0; i < SCAN_TUNING.held.movesMax; i++) {
      s.lay();
      s.wait(500);
    }
    const { d } = s;
    d.endPauseIfDue(s.t + 10_000);
    d.extraAdded(s.t);
    expect(d.extraCopies).toBe(1);
    s.lay();
    s.wait(LOOK);
    expect(d.extraCopies).toBe(0);
  });

  describe('AC 188 / SCAN-171 (d) a hand-held phone: the picture moves up to 1 % of the box every 120 ms', () => {
    const shakes = [0, 0.3, 0.1, 0.45, 0.2, 0.4, 0.05, 0.35].map((k) => cardPicture(1, -k, -k * 1.3));
    const shaking = () => {
      const s = new Stand();
      s.picture = (t) => shakes[Math.floor(t / 120) % shakes.length];
      return s;
    };

    it('a pile of 5: x5, no pause before the fifth is counted', () => {
      const s = shaking();
      s.until(() => s.count() === 1);
      for (let n = 2; n <= 5; n++) {
        s.wait(500);
        s.lay();
        s.until(() => s.count() === n);
        expect(s.pausedAt).toBeNull();
      }
    });

    it('one card left there for 60 s: each message adds at most one copy', () => {
      const s = shaking();
      s.wait(60_000);
      expect(s.count() - 1).toBeLessThanOrEqual(s.messages.length);
      expect(s.count()).toBeGreaterThan(1);
    });
  });

  it('AC 189 / SCAN-171 (e) a soft half second after two extra copies, in the countdown or in the message, and the same picture again: the count goes on, the pause comes after the third', () => {
    for (const during of ['countdown', 'message']) {
      const s = shown(during === 'message' ? 3 : 2);
      s.until(() => s.count() === 3);
      s.blur(500, 500);
      s.until(() => s.pausedAt !== null, 60_000);
      expect(s.count()).toBe(4);
    }
  });
});

describe('SPEC-020 0.8.0 the dialog: what it does to the list (SCAN-172)', () => {
  const p = printing(A.code);
  const [U, F] = [rowKey(p.printingId, false), rowKey(p.printingId, true)];
  const row = (count: number, foil = false): ScanLine => ({ printingId: p.printingId, cardKey: p.cardKey, count, ...(foil ? { foil: true as const } : {}) });
  const other: ScanLine = { printingId: printing(B.code).printingId, cardKey: printing(B.code).cardKey, count: 2 };
  const run = [U, U, U];

  it('AC 190 / SCAN-172 (a), (c) the 3 copies come off; Add with 3, 2 or 1 puts that many back, Discard none; other rows stay as they are', () => {
    const list: ScanList = [other, row(4)];
    expect(takeRun(list, run)).toEqual([other, row(1)]);
    expect([3, 2, 1, 0].map((n) => answerRun(list, run, n))).toEqual([4, 3, 2, 1].map((n) => [other, row(n)]));
  });

  it('AC 190 / SCAN-172 (a), (c) the second copy ticked foil: it comes off the foil row and goes back there, the earliest first', () => {
    const foil = [...moveInRun([U, U], U, F), U];
    expect(foil).toEqual([U, F, U]);
    const list: ScanList = [row(1, true), row(3)];
    expect(takeRun(list, foil)).toEqual([row(1)]);
    expect(answerRun(list, foil, 3)).toEqual([row(1, true), row(3)]);
    expect(answerRun(list, foil, 2)).toEqual([row(1, true), row(2)]);
    expect(answerRun(list, foil, 1)).toEqual([row(2)]);
    expect(answerRun(list, foil, 0)).toEqual([row(1)]);
  });

  it('SCAN-160 (d) / SCAN-172 (a) a tick moves the newest copy on that row; one of a copy that is not in the run changes nothing', () => {
    expect(moveInRun([U, U], U, F)).toEqual([U, F]);
    expect(moveInRun([U, F], F, U)).toEqual([U, U]);
    expect(moveInRun([U], F, U)).toEqual([U]);
  });

  it('AC 193 / SCAN-172 (c) more than 3: 12 gives x13; with the newest copy foil, 5 gives unmarked x3 and foil x3', () => {
    expect(answerRun([row(4)], run, 12)).toEqual([row(13)]);
    expect(answerRun([row(1, true), row(3)], [U, U, F], 5)).toEqual([row(3, true), row(3)]);
  });

  /** Add with `n` over `list` (the run on it), `edit` by the user, then Undo as the screen does it. */
  const undone = (list: ScanList, r: readonly string[], n: number, edit: (l: ScanList) => ScanList = (l) => l) => undoRun(edit(answerRun(list, r, n)), takeRun(list, r), answeredRun(r, n));

  it('AC 193 / SCAN-172 (c) Undo with no edit since gives the list as before the Add; a row removed since stays gone', () => {
    expect(undone([other, row(4)], run, 12)).toEqual([other, row(1)]);
    const list = [row(1, true), row(3)];
    expect(undone(list, [U, U, F], 5)).toEqual([row(1)]);
    expect(undone(list, [U, U, F], 5, (l) => removeRow(l, F))).toEqual([row(1)]);
  });

  it('AC 195 / SCAN-172 (c) Undo after − twice, or after one copy was ticked foil: never below what the row had before the Add', () => {
    expect(undone([row(4)], run, 3, (l) => stepDown(stepDown(l, U), U))).toEqual([row(1)]);
    expect(undone([row(4)], run, 3, (l) => moveMark(l, p.printingId, 'foil') as ScanList)).toEqual([row(1, true), row(1)]);
  });

  it('SCAN-172 (c) Undo after +: the copy the user added stays', () => {
    expect(undone([row(4)], run, 3, (l) => stepUp(l, U))).toEqual([row(2)]);
  });

  it('AC 195 / SCAN-172 (c) another card put back by its Undo while the dialog is open: Add with 3 or 5 and Discard keep it, and so does the Undo after Add', () => {
    const list = [row(4)];
    const before = takeRun(list, run);
    const now = [other, ...before];
    for (const n of [3, 5]) {
      const added = answerNow(list, run, n, before, now);
      expect(added).toEqual([other, row(1 + n)]);
      expect(undoRun(added, now, answeredRun(run, n))).toEqual(now);
    }
    expect(answerNow(list, run, 0, before, now)).toBe(now);
  });

  it('SCAN-172 (c), SCAN-161 (b) the same with a foil row the run had emptied: it comes back on top; with nothing put back every row keeps its place', () => {
    const foil = [U, U, F];
    const list = [row(3), row(1, true)];
    const before = takeRun(list, foil);
    const now = [other, ...before];
    const added = answerNow(list, foil, 3, before, now);
    expect(added).toEqual([row(1, true), other, row(3)]);
    expect(undoRun(added, now, answeredRun(foil, 3))).toEqual(now);
    expect(answerNow(list, foil, 3, before, before)).toEqual(list);
  });

  it('SCAN-172 (c) Undo with none of the copies left: the same list, so the screen says nothing', () => {
    const before = [row(1)];
    for (const now of [[row(1)], [other]]) expect(undoRun(now, before, run)).toBe(now);
  });

  it('AC 196 / SCAN-168 (a) Change printing on one of two rows: the next extra copy goes to the old printing, unless the strip showed that row or it was the last one', () => {
    const q = printing('OGN-030a/298');
    const next = (list: ScanList, shown: string, from: string) => {
      const after = changePrinting(list, from, q, from === F);
      return addScanned(after, viewFollows(shown, from, after) ? q : p);
    };
    const two = [row(1), row(1, true)];
    expect(rowCount(next(two, U, F), U)).toBe(2);
    expect(rowCount(next(two, U, U), q.printingId)).toBe(2);
    expect(rowCount(next([row(1)], other.printingId, U), q.printingId)).toBe(2);
  });

  it('AC 194 / SCAN-172 (b) the top is 99 on the row of the newest: 6 from x96, 3 from x99; never above 99 itself', () => {
    expect([runTop([row(96)], run), runTop([row(99)], run)]).toEqual([6, 3]);
    expect([runTop([row(99), row(2, true)], [U, U, F]), runTop([row(3), row(1, true)], [U, U, F])]).toEqual([99, 99]);
    expect(answerRun([row(96)], run, 6)).toEqual([row(99)]);
    expect([answerRun([row(99)], run, 3), answerRun([row(99)], run, 0)]).toEqual([[row(99)], [row(96)]]);
  });

  it('AC 185 / SCAN-170 (d) the last row of the printing is gone only when both kinds are', () => {
    const one = removeRow([row(1, true), row(1)], U);
    expect(printingListed(one, p.printingId)).toBe(true);
    expect(printingListed(removeRow(one, F), p.printingId)).toBe(false);
  });
});

describe('SPEC-020 0.8.0 the dialog itself (SCAN-172)', () => {
  let dialog: MatDialog;
  beforeEach(() => {
    resetDialogHistory();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }]), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, { provide: MatDialog, useClass: AppDialog }],
    });
    dialog = TestBed.inject(MatDialog);
  });
  afterEach(() => {
    dialog.closeAll();
    TestBed.tick();
    resetDialogHistory();
  });

  const open = (max = 98, count = signal(3)) => {
    const ref = openExtraDialog(dialog, { name: 'Wielder of Water', count, max }, { beforeClosed: () => NEVER });
    TestBed.tick();
    const box = document.querySelector<HTMLElement>('mat-dialog-container')!;
    const el = <T extends HTMLElement = HTMLButtonElement>(cls: string) => box.querySelector<T>(`app-scan-extra-dialog .${cls}`)!;
    const field = el<HTMLInputElement>('extra-count');
    const press = (cls: string) => {
      el(cls).click();
      TestBed.tick();
    };
    const type = (text: string) => {
      field.value = text;
      field.dispatchEvent(new Event('input'));
      TestBed.tick();
    };
    const title = () => box.querySelector('h2')!.textContent!.trim();
    const off = (cls: string) => el(cls).getAttribute('aria-disabled') === 'true';
    return { ref, count, box, el, field, press, type, title, off, closed: firstValueFrom(ref.afterClosed()) };
  };

  it('AC 190, AC 192 / SCAN-172 (b), (f) an alertdialog with the question, −, 3, +, Discard and Add; − stops at 1; Add closes with the number', async () => {
    const o = open();
    expect(o.box.getAttribute('role')).toBe('alertdialog');
    expect([o.title(), o.field.value]).toEqual(['Add Wielder of Water x3 to scanned list?', '3']);
    expect(['extra-fewer', 'extra-count', 'extra-more'].map((c) => o.el(c).getAttribute('aria-label'))).toEqual(['One fewer Wielder of Water', 'Copies', 'One more Wielder of Water']);
    expect(['extra-discard', 'extra-add'].map((c) => o.el(c).textContent!.trim())).toEqual(['Discard', 'Add']);
    for (let i = 0; i < 4; i++) o.press('extra-fewer');
    expect([o.title(), o.field.value, o.off('extra-fewer')]).toEqual(['Add Wielder of Water x1 to scanned list?', '1', true]);
    o.press('extra-more');
    o.press('extra-add');
    expect(await o.closed).toBe(2);
  });

  it('AC 190, AC 191 / SCAN-172 (c), (d) Discard closes with 0; the number outlives a dialog that had to open again', async () => {
    const o = open();
    o.press('extra-fewer');
    o.ref.close();
    expect(await o.closed).toBeUndefined();
    const again = open(98, o.count);
    expect(again.field.value).toBe('2');
    expect(again.ref.disableClose).toBe(true);
    again.press('extra-discard');
    expect(await again.closed).toBe(0);
  });

  it('AC 195 / SCAN-172 (d) the scanner starts to close under it: the dialog closes with it, with no answer', async () => {
    const scanner = dialog.open(ScanExtraDialog, { data: { name: 'The scanner', count: signal(1), max: 1 } });
    const ref = openExtraDialog(dialog, { name: 'Wielder of Water', count: signal(3), max: 98 }, scanner);
    TestBed.tick();
    const closed = firstValueFrom(ref.afterClosed());
    scanner.close();
    expect(ref.getState()).not.toBe(MatDialogState.OPEN);
    expect(await closed).toBeUndefined();
  });

  it('AC 193, AC 194 / SCAN-172 (b) typed: digits only, a larger number becomes the top, where + is off with the 99 text', async () => {
    const o = open(6);
    expect(o.off('extra-more')).toBe(false);
    o.type('5x');
    expect([o.field.value, o.title()]).toEqual(['5', 'Add Wielder of Water x5 to scanned list?']);
    o.type('50');
    expect([o.field.value, o.title(), o.off('extra-more')]).toEqual(['6', 'Add Wielder of Water x6 to scanned list?', true]);
    expect(o.el('extra-more').title).toBe('You can add up to 99 copies of one printing at once.');
    o.press('extra-more');
    o.press('extra-add');
    expect(await o.closed).toBe(6);
  });

  it('AC 193 / SCAN-172 (b) empty or 0: Add is off and adds nothing, the question keeps the last number, and leaving the field brings it back', async () => {
    const o = open();
    o.type('12');
    for (const nothing of ['', '0']) {
      o.type(nothing);
      expect([o.off('extra-add'), o.title()]).toEqual([true, 'Add Wielder of Water x12 to scanned list?']);
      o.press('extra-add');
      expect(dialog.openDialogs).toHaveLength(1);
      o.field.dispatchEvent(new Event('blur'));
      TestBed.tick();
      expect([o.field.value, o.off('extra-add')]).toEqual(['12', false]);
    }
    o.press('extra-add');
    expect(await o.closed).toBe(12);
  });

  it('AC 180, AC 190, AC 192, AC 193 / SCAN-169, SCAN-172 the words', () => {
    expect(SCAN_TEXT.whenReady).toBe("When you're ready, click this");
    expect(SCAN_TEXT.pausedReadyAnnounce).toBe("Scanning paused. When you're ready, press Resume scanning.");
    expect(SCAN_TEXT.extraAdded('Wielder of Water', 1)).toBe('Added 1 copy of Wielder of Water.');
    expect(SCAN_TEXT.extraDiscarded('Wielder of Water', 3)).toBe('Discarded 3 copies of Wielder of Water.');
    expect(SCAN_TEXT.extraUndone('Wielder of Water', 12)).toBe('Removed 12 copies of Wielder of Water.');
  });
});
