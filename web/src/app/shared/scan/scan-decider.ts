/**
 * SPEC-020 SCAN-021 to SCAN-030, SCAN-050 to SCAN-053 (H-1229): what a read means. A typed port of the decision part
 * of the spike's `app.js` (`handle`, `lockRule`, `handleSoft`, `agreement`, `strongName`, the picker options, the
 * post-lock name check and the same-card rule). Pure: time comes in as `now` (ms), nothing touches the DOM, the
 * camera, the reader or storage, so every rule is a unit test on text.
 *
 * Order of the rules for one tick (spike round 6):
 *  1. a code candidate and a name read from the last 5 s agree -> lock "code + name", no picker (SCAN-025);
 *  2. a full code read -> the same-card rule (SCAN-028), then "exact code" (SCAN-021) or "2 of 3" (SCAN-022);
 *  3. a strong name (0.8 or more) with no agreeing code -> the picker, name only (SCAN-026, SCAN-052 (b));
 *  4. a partial code never locks alone: 2 of the last 3 and 2.5 s after the sharp stretch began -> the picker
 *     (SCAN-023, SCAN-052 (c)).
 *
 * 0.3.0 (H-1561, SCAN-110 to SCAN-113): after a lock, or a picker choice that adds a card, the card is **held**: the
 * loop starts no text read, and the picture check (`picture`) watches the gate's small picture instead. Another
 * picture for 3 checks is a swap: the last card counts as having left and the reads start, during the pause too; a
 * lock or picker reached in the pause is kept (`pending`) and fires when the pause ends. The old picture coming back
 * before a lock, or a read of the held card's own name after a swap, is "back": held again, nothing counted.
 *
 * 0.4.1 (H-1600, SCAN-150 to SCAN-156): cards are scanned as a pile, each one laid on the last. The held card is read now
 * and then (`checkDue`), so a new one is found whatever the picture says (`handleHeld`). A lower card's code line may peek
 * out, its name never does: a code of the pile counts only with its own name (`pileCode`).
 */
import { SCAN_TUNING } from './scan-tuning';
import type { ScanPrinting } from './scan-catalog';
import { ORIENTATIONS, type Binarisation, type Orientation } from './scan-geometry';
import { hasAddedCharacter, matchNames, nameScore, plainCode, snapCode, type CodeIndex, type NameIndex, type NameMatch, type Snap } from './snap';
import type { Seen } from './scan-jobs';
import { PictureStreak, ReadPace, detailOf, pictureDiff, type Picture } from './scan-watch';

/** `warming` until camera, reader and card data are all ready (SCAN-018); nothing is read or locked then. */
export type ScanPhase = 'warming' | 'scanning' | 'paused' | 'picker';

/** SCAN-021, SCAN-022, SCAN-025. */
export type LockRule = 'exact code' | '2 of 3' | 'code + name';

/** One code read: the code band, in one orientation. */
export interface CodeRead {
  readonly orient: Orientation;
  readonly snap: Snap;
  /** The reader's word confidence for the code's words (SCAN-021), null when unknown. */
  readonly confidence: number | null;
  readonly raw: string;
  /**
   * SCAN-022 (0.3.1): the filter (binarisation) the read was made with. `otsu` and `flip` are one filter (`filterOf`).
   */
  readonly bin: Binarisation;
}

/** SCAN-022 (0.3.1, RJ Q23): the two filters: the adaptive one, and Otsu's threshold (`flip` is Otsu with the other polarity). */
export type Filter = 'adapt' | 'otsu';

export function filterOf(bin: Binarisation): Filter {
  return bin === 'adapt' ? 'adapt' : 'otsu';
}

/** One read of the name area (SCAN-024). */
export interface NameRead {
  /** The direction it was read in (default upright). */
  readonly orient?: Orientation;
  readonly matches: readonly NameMatch[];
  readonly text: string;
}

/** What one tick of the loop saw: a soft frame, or the reads made on a sharp one. */
export type Tick =
  /** `pic`: what the soft frame shows, when a card is in question (SCAN-156). */
  | { readonly soft: true; readonly pic?: Picture | null }
  | {
      readonly soft?: false;
      /**
       * The code read the decision is about (the first hit, else the preferred orientation's), or null (a code read
       * that found nothing). `undefined`: no code read finished this tick (only the name was read), so it says nothing
       * about whether the code is still in view (H-1249: such a tick counted as "no code" and re-added the card).
       */
      readonly code: CodeRead | null | undefined;
      /** Every code read of the tick (evidence for SCAN-025); defaults to `[code]`. */
      readonly codes?: readonly CodeRead[];
      /** Name reads of the tick (SCAN-024). */
      readonly names?: readonly NameRead[];
    };

/** SCAN-119 (c): the evidence of one lock, in memory only (SCAN-080). */
export interface LockEvidence {
  /** A confident exact code (SCAN-021). */
  readonly sure: boolean;
  /** The name reads' matches at 0.6 or more. */
  readonly names: readonly NameMatch[];
  /** The close codes of its reads, nearest first, at most 5. */
  readonly codes: readonly ScanPrinting[];
}

/** A card the scan locked (SCAN-021, SCAN-022, SCAN-025). */
export interface Lock {
  readonly printing: ScanPrinting;
  readonly rule: LockRule;
  readonly orient: Orientation;
  /** The near codes the read gave, for the picker after a failed name check. */
  readonly snapTop: readonly { readonly printing: ScanPrinting; readonly dist: number }[];
  /** SCAN-119 (c): what the reads of this lock found besides it, for the strip's "Not right?" sheet. */
  readonly evidence: LockEvidence;
  /** SCAN-027: a name check follows (not after "code + name", which already read it). */
  readonly nameCheck: boolean;
  readonly at: number;
}

/** SCAN-052: why the picker opens. */
export type PickerMode = 'confirm' | 'name' | 'partial';

/** "Is this the right card?" (SCAN-050, SCAN-051). */
export interface PickerRequest {
  readonly mode: PickerMode;
  readonly best: ScanPrinting;
  /** At most 9 besides the best guess, each printing once (SCAN-051). */
  readonly options: readonly ScanPrinting[];
  readonly reason: string;
  /** SCAN-028: the other card the name check read, part of "the card in view" after the picker. */
  readonly otherName?: string;
  /** SCAN-131 (a): it questions a confident lock, whose triad and buzz already played: no two-note. */
  readonly quiet?: boolean;
}

/** The status the screen shows while nothing locks (SCAN-014, SCAN-029, SCAN-028). */
export type IdleStatus = 'looking' | 'reading' | 'steady' | 'same-card' | 'paused' | 'waiting';

export type Decision =
  | { readonly kind: 'idle'; readonly status: IdleStatus }
  | { readonly kind: 'lock'; readonly lock: Lock }
  | { readonly kind: 'picker'; readonly picker: PickerRequest };

/** SCAN-052: the reason lines (SPEC-020's words). */
export const PICKER_REASONS = {
  confirmOther: (card: string) => `The name didn't match (name looks like ${card})`,
  confirmNone: "The name didn't match (name not found)",
  name: "Read by name only (the code wasn't readable). Tap the right printing.",
  partial: (code: string) => `Only part of the code was readable (${code}). Tap the right card.`,
} as const;

/** "SFD-203/2" as printed, "SFD 203/2". */
export function printedCode(code: string): string {
  return code.replace('-', ' ');
}

/**
 * SCAN-031 guard: a turned read must match a landscape printing and an upright read a portrait one (codes are unique,
 * so this only rules out false matches).
 */
export function snapFor(text: string, o: Orientation, index: CodeIndex): Snap {
  const snap = snapCode(text, index, SCAN_TUNING.maxDist);
  if (snap.printing && snap.printing.landscape !== ORIENTATIONS[o].landscape) {
    return { ...snap, printing: null, reason: `orientation mismatch (${snap.printing.code} read ${o})` };
  }
  return snap;
}

/**
 * SCAN-152: `snapFor` for a pile: when the nearest code is one scanned earlier (`old`: its line may peek out from under the card
 * on top), the other lines are looked at on their own first.
 */
export function snapOnTop(text: string, o: Orientation, index: CodeIndex, old: (p: ScanPrinting) => boolean, held: (p: ScanPrinting) => boolean = () => false): Snap {
  const snap = snapFor(text, o, index);
  if (!snap.printing || !old(snap.printing)) return snap;
  const rest = text.split('\n').filter((line) => {
    const p = snapFor(line, o, index).printing;
    return !p || !old(p);
  });
  const other = snapFor(rest.join('\n'), o, index);
  if (other.printing && !other.partial && !old(other.printing)) return other;
  // Only codes of the pile: the held card's own, if it is one of them.
  const own = text.split('\n').map((line) => snapFor(line, o, index)).find((x) => x.printing && !x.partial && held(x.printing));
  return own ?? snap;
}

/**
 * SCAN-051: the options after the best guess: every printing of the best guess's card, then each group in order, each
 * printing once, at most 9 besides the guess.
 */
export function optionList(best: ScanPrinting, groups: readonly (readonly ScanPrinting[])[], printingsOf: (cardKey: string) => readonly ScanPrinting[], max: number = SCAN_TUNING.pickerMaxOptions): ScanPrinting[] {
  const seen = new Set([best.printingId]);
  const out: ScanPrinting[] = [];
  const add = (p: ScanPrinting | undefined) => {
    if (p && !seen.has(p.printingId) && out.length < max) {
      seen.add(p.printingId);
      out.push(p);
    }
  };
  for (const p of printingsOf(best.cardKey)) add(p);
  for (const group of groups) for (const p of group) add(p);
  return out;
}

/** SCAN-051 for the name check (SCAN-027): other cards the name read matched at 0.6 or more, then the near codes. */
export function confirmOptions(best: ScanPrinting, snapTop: readonly { readonly printing: ScanPrinting }[], matches: readonly NameMatch[], printingsOf: (cardKey: string) => readonly ScanPrinting[]): ScanPrinting[] {
  return optionList(
    best,
    [...matches.filter((m) => m.card.name !== best.name && m.score >= SCAN_TUNING.nameOption).map((m) => m.card.printings), snapTop.map((t) => t.printing)],
    printingsOf,
  );
}

interface CodeEvidence {
  readonly at: number;
  /** When the frame was taken (H-1278: evidence of the last card from before it left does not count). */
  readonly frame: number;
  readonly kind: 'code';
  readonly codes: readonly { readonly p: ScanPrinting; readonly d: number }[];
  readonly partial: boolean;
  readonly read: CodeRead;
}
interface NameEvidence {
  readonly at: number;
  readonly frame: number;
  readonly kind: 'name';
  /** At 0.7 or more (SCAN-025, SCAN-026). */
  readonly names: readonly NameMatch[];
  /** At 0.6 or more, for the "Not right?" sheet only (SCAN-119 (c)). */
  readonly near: readonly NameMatch[];
  /** The picture of the frame the name was read from. */
  readonly pic: Picture | null;
  readonly orient: Orientation;
}
type Evidence = CodeEvidence | NameEvidence;

/** SCAN-025: a code read and a name read of one card. */
interface Agreement {
  readonly p: ScanPrinting;
  readonly d: number;
  readonly read: CodeRead;
  /** H-1604: its printing is settled too: it may lock. */
  readonly settled: boolean;
  /** Not settled for `printWaitMs`: the app asks. */
  readonly ask?: boolean;
}

/** SCAN-028: reads in a row that did not find the last card, the first one at `since`. */
interface Streak {
  readonly since: number;
  readonly reads: number;
}

interface Recent {
  readonly read: CodeRead | null;
}

/** A lock before its moment and its evidence are set. */
type LockDraft = Omit<Lock, 'at' | 'evidence'> & { readonly evidence?: LockEvidence };

/** SCAN-112 (c): what a swap reached during the pause; it fires when the pause ends. */
type Pending = { readonly kind: 'lock'; readonly lock: LockDraft } | { readonly kind: 'picker'; readonly picker: PickerRequest };

/** SCAN-111: what one picture check saw. */
export type PictureEvent = 'another' | 'back' | null;

/**
 * The scan's decisions, one tick at a time. The screen owns the list; this owns when a card is a card.
 */
export class ScanDecider {
  phase: ScanPhase = 'warming';
  private recent: Recent[] = [];
  private evidence: Evidence[] = [];
  /** SCAN-028: the last card: just added, or skipped in the picker; after a choice both the guess and the choice. */
  private lastAdded = new Set<string>();
  private lastAddedName = new Set<string>();
  /** The last card has left the box: its code may count again (`gapSeen`); its name may too (`nameGapSeen`). */
  private gapSeen = true;
  private nameGapSeen = true;
  /** It was found by its name only, so a missing code says nothing about it (SCAN-028). */
  private lastByName = false;
  /** Code reads in a row without its code; reads in a row of another card's full code or name. */
  private missing: Streak | null = null;
  private other: Streak | null = null;
  /**
   * SCAN-028 (H-1276, H-1279): the code reads in a row, in the order they finished, that found the same printing sure
   * enough for SCAN-021 (every code read counts, not only the one a tick decides on), else null.
   */
  private sureRow: { readonly id: string; readonly reads: number } | null = null;
  /**
   * SCAN-028 (H-1278): when the last card last counted as having left (its code, or its name too). Its code and name
   * evidence from frames before then no longer count: it locks again only from reads made after it was shown again.
   */
  private leftAt = -Infinity;
  /** H-1604: the card that code and name agree on while its printing is open (its plain code), and since when. */
  private known: { readonly plain: string; readonly since: number } | null = null;
  /** When the current stretch of sharp frames without a lock began (null = none). */
  private noLockSince: number | null = null;
  private softSince: number | null = null;
  /** Until this time a missing code or a soft frame is not a gap (the guide box just moved). */
  private gapHoldUntil = -Infinity;
  /**
   * H-1254: evidence is dropped when the card leaves (soft gap), on a lock and on a picker choice; a read of a frame
   * taken before that moment that finishes later (reads take up to 1.5 s on a phone) is not evidence any more.
   */
  private evidenceFloor = -Infinity;
  private pauseUntil = 0;
  private lastLockAt = 0;
  /** SCAN-031: the orientation that last locked is tried first. */
  lastOrient: Orientation = 'up';
  /** SCAN-110: a locked card is held: only its light text check runs (SCAN-150), until another card is seen or the card leaves. */
  private held = false;
  /** SCAN-111: the held card's picture: of the frame its lock was read from (`readFrom`); null: the next check takes it. */
  private ref: Picture | null = null;
  /** SCAN-112: after a swap, the held card's picture, to see it come back ("back"), until a lock or a soft gap. */
  private firstRef: Picture | null = null;
  /** SCAN-112 (a): another picture was seen; the held card's own code or name read now means it never left. */
  private swapped = false;
  /** SCAN-112 (b): the swap came during the pause: reads made in it count. */
  private pauseReads = false;
  /** SCAN-112 (c), (d): a lock or picker reached in the pause, its picture, and the decision it fired. */
  private pending: Pending | null = null;
  private pendingRef: Picture | null = null;
  private pendingTrusted = false;
  /** SCAN-111 (H-1571): the picture of the card an open picker asks about; the card chosen is held with it (`chosen`). */
  private pickerRef: Picture | null = null;
  private fired: Decision | null = null;
  /** SCAN-152: the cards scanned lately, newest last: their codes may peek out of the pile, so they count only with their name. */
  private pile: ScanPrinting[] = [];
  /** SCAN-153, SCAN-154: the reference shows the held card for sure (its lock's own frame, or its name was read since). */
  private trusted = false;
  private refAt = -Infinity;
  /** SCAN-150: the held card's text checks: held since, the next check, this check found it, the picture last stirred. */
  private heldAt = -Infinity;
  private checkAt = -Infinity;
  private ownSeen = false;
  private stirredAt = -Infinity;
  /** SCAN-150: checks in a row that did not find the held card. */
  doubts = 0;
  /** SCAN-155: after a swap the reads wait until the picture stands still (at most `settleMs`): a sliding card reads badly. */
  private settleUntil = -Infinity;
  private lastPic: Picture | null = null;
  private readonly still = new PictureStreak(SCAN_TUNING.held.stillChecks);
  /** SCAN-151: where something else than the held card was read, while it is held. */
  private heldOther: Seen | null = null;
  /** SCAN-153: reads of the last card's own code without its name since it left. */
  private own: Streak | null = null;
  /** SCAN-152: sure reads of the code of one lower card of the pile, without its name. */
  private lower: { readonly id: string; readonly reads: number } | null = null;
  /** SCAN-156: soft frames in a row that show something else than the card. */
  private readonly blurOther = new PictureStreak();
  /** SCAN-127 (b): scanning was paused and no picture has been looked at since. */
  private blind = false;
  /** The time of the tick being handled. */
  private clock = 0;
  private readonly another = new PictureStreak();
  private readonly backAgain = new PictureStreak();
  /** SCAN-113: burst, then rest; the picture when the rest began. */
  readonly pace: ReadPace;
  private restRef: Picture | null = null;

  /**
   * `hold` (default on): SCAN-110's hold after a lock. Off, the reader keeps reading the held card as before 0.3.0;
   * the unit tests of SCAN-028's fallback (b) use that, since it still runs whenever reads run with the last card in
   * view (after Skip, after a camera restart).
   */
  constructor(
    private readonly printingsOf: (cardKey: string) => readonly ScanPrinting[],
    private readonly t = SCAN_TUNING,
    private readonly hold = true,
  ) {
    this.pace = new ReadPace(t);
  }

  /** SCAN-110: a locked card is held: no reads but its checks (SCAN-150). */
  get isHeld(): boolean {
    return this.held;
  }

  /** SCAN-112 (c): a lock or picker is waiting for the end of the pause. */
  get isPending(): boolean {
    return this.pending !== null;
  }

  /** SCAN-112 (b): reads count now (scanning, or a swap seen in the pause). */
  readsCount(): boolean {
    return this.phase === 'scanning' || (this.phase === 'paused' && (this.pauseReads || this.held));
  }

  /** SCAN-110, SCAN-112: a text read may start now (nothing held, nothing waiting for the pause). */
  readsAllowed(): boolean {
    return this.readsCount() && !this.held && !this.pending && this.settleUntil <= 0;
  }

  /**
   * SCAN-114: the gate's picture is needed without a read: a card held, a decision waiting, a swap that may come back,
   * a rest, or any pause (its soft frames count towards the card leaving, SCAN-028 (a)).
   */
  needsPicture(): boolean {
    if (this.phase === 'paused') return true;
    return this.phase === 'scanning' && (this.held || !!this.firstRef || this.settleUntil > 0 || this.pace.resting);
  }

  /** SCAN-113: how many reads may start now, with `free` workers free and `busy` reads running. */
  readSlots(now: number, free: number, busy: number): number {
    return this.readsAllowed() ? this.pace.slots(now, free, busy) : 0;
  }

  /** The status while a card is held or a decision waits (SCAN-014, SCAN-028). */
  heldStatus(): IdleStatus {
    if (this.phase === 'paused') return 'paused';
    return this.held && !this.trusted ? 'looking' : 'same-card';
  }

  /** SCAN-154: another card was seen on the held one: the held state's notice goes at once. */
  get cardChanged(): boolean {
    return this.swapped;
  }

  /** SCAN-152: a card scanned earlier in this pile. */
  readonly inPile = (p: ScanPrinting): boolean => this.pile.some((x) => x.printingId === p.printingId);

  /** SCAN-152: the card that is held now. */
  readonly isHeldCard = (p: ScanPrinting): boolean => this.held && this.lastAdded.has(p.printingId);

  /** SCAN-150: the check that just ran found the held card. */
  get heldFound(): boolean {
    return this.held && this.ownSeen;
  }

  private addToPile(p: ScanPrinting): void {
    this.pile = [...this.pile.filter((x) => x.printingId !== p.printingId), p].slice(-this.t.held.pile);
  }

  /** SCAN-150: a text check of the held card may start now. The checks slow down, but never stop while a card is held. */
  checkDue(now: number): boolean {
    return this.held && now >= this.checkAt;
  }

  /** SCAN-150: a check started; `checkDone` sets the next one's time (or it counts as stuck). */
  checkStarted(now: number): void {
    this.ownSeen = false;
    this.checkAt = now + this.t.readTimeoutMs;
  }

  /** SCAN-150: a check ended: the next at once while something is unclear (at most `doubts` in a row), else at its pace. */
  checkDone(now: number): void {
    if (!this.held) return;
    const h = this.t.held;
    this.doubts = this.ownSeen ? 0 : this.doubts + 1;
    if (this.ownSeen) {
      this.heldOther = null;
      this.lower = null;
    }
    const unsettled = !this.trusted || this.doubts > 0 || now - this.stirredAt < h.stirMs;
    if (unsettled && this.doubts <= h.doubts) this.checkAt = now;
    else this.checkAt = now + (unsettled || now - this.heldAt < h.slowAfterMs ? h.everyMs : h.slowMs);
  }

  /** SCAN-155: where the card on top was read by a read that did not settle it yet. */
  seen(): Seen | null {
    if (this.held) return this.heldOther;
    for (let i = this.recent.length - 1; i >= 0; i--) {
      const r = this.recent[i].read;
      // Not from part of a code, or a far one: rules text reads like those in any direction.
      if (r?.snap.printing && !r.snap.partial && (r.snap.dist ?? Infinity) <= 1) return { o: r.orient, bin: r.bin };
    }
    for (let i = this.evidence.length - 1; i >= 0; i--) {
      const e = this.evidence[i];
      if (e.kind === 'name' && (e.names[0]?.score ?? 0) >= this.t.nameStrong) return { o: e.orient, bin: 'adapt' };
    }
    return null;
  }

  /**
   * SCAN-111, SCAN-112, SCAN-113: one picture check on a sharp frame (soft frames go to `handle`). Returns what it saw:
   * `another` (reads start: a swap, or a waiting decision dropped for yet another picture, or the rest ended) or
   * `back` (the held card came back: reads stop, what they gathered is dropped).
   */
  picture(pic: Picture, now: number): PictureEvent {
    if (this.phase !== 'scanning' && this.phase !== 'paused') return null;
    // A sharp frame: a stretch of soft ones is over (SCAN-028 (a); while held, `handle` sees no sharp tick).
    this.softSince = null;
    this.blurOther.reset();
    this.blind = false;
    if (now < this.gapHoldUntil) {
      // SCAN-028 (H-1272): the guide box moved, so the band did: the pictures are taken again once it has settled.
      if (this.held) this.setRef(pic, now, false);
      if (this.pending) {
        this.pendingRef = pic;
        this.pendingTrusted = false;
      }
      if (this.pace.resting) this.restRef = pic;
      this.firstRef = null;
      this.another.reset();
      this.backAgain.reset();
      return null;
    }
    const o = this.t.picture;
    if (this.settleUntil > 0) {
      const same = this.lastPic !== null && pictureDiff(pic, this.lastPic) < this.t.held.stillBelow;
      this.lastPic = pic;
      if (this.still.see(same) || now >= this.settleUntil) this.settled();
    }
    if (this.held) {
      if (!this.ref) {
        this.setRef(pic, now, false);
        return null;
      }
      const diff = pictureDiff(pic, this.ref);
      if (diff > this.t.held.stirAbove) {
        this.stirredAt = now;
        if (this.doubts <= this.t.held.doubts) this.checkAt = Math.min(this.checkAt, now);
      }
      if (this.another.see(diff > o.otherAbove)) {
        this.swap(now);
        return 'another';
      }
      return null;
    }
    if (this.firstRef && this.backAgain.see(pictureDiff(pic, this.firstRef) < o.backBelow)) {
      this.back(now);
      return 'back';
    }
    if (this.pending) {
      if (!this.pendingRef) this.pendingRef = pic;
      else if (this.another.see(pictureDiff(pic, this.pendingRef) > o.otherAbove)) {
        // SCAN-112 (d): yet another picture: the waiting decision is dropped and the reads start again.
        this.pending = null;
        this.pendingRef = null;
        this.restartReads(now);
        return 'another';
      }
      return null;
    }
    if (this.phase === 'paused' && !this.pauseReads && this.gapSeen) {
      // SCAN-112 (b) (H-1561, *default, proposed*): the card left the box during the pause (SCAN-028 (a)) and a sharp
      // picture is back: a card is here, so the reads start now and count, as after a swap.
      this.pauseReads = true;
      this.restartReads(now);
      return 'another';
    }
    if (this.pace.resting) {
      if (!this.restRef) this.restRef = pic;
      else if (this.another.see(pictureDiff(pic, this.restRef) > o.otherAbove)) {
        // SCAN-113 (c): another picture than the one at the rest: a new card, a burst again. What the reads of the
        // last one gathered (and its name timer) is dropped, so the new card's own code decides.
        this.restartReads(now);
        return 'another';
      }
    }
    return null;
  }

  /**
   * SCAN-111 (H-1569): the read just decided was of the frame `pic` shows. The card it locked is compared with that frame, not
   * with the next one: a card swapped in while the read ran would else be taken for the locked one and never be read.
   */
  readFrom(pic: Picture | null): void {
    if (this.held) this.ref ??= pic;
    if (this.pending) this.pendingRef ??= pic;
    if (this.phase === 'picker') this.pickerRef ??= pic;
  }

  /** SCAN-155: the new card stands still (or the wait is off): the reads may start. */
  private settled(): void {
    this.settleUntil = -Infinity;
    this.lastPic = null;
    this.still.reset();
  }

  /** SCAN-111, SCAN-153: the held card's reference picture, of a frame taken at `now`. */
  private setRef(pic: Picture | null, now: number, trusted: boolean): void {
    this.ref = pic;
    this.refAt = now;
    this.trusted = trusted && pic !== null;
  }

  /**
   * SCAN-151: the text says another card is on top, whatever the picture says: the hold ends as after a swap, but what was read
   * of the new card stays.
   */
  private release(now: number): void {
    this.held = false;
    this.ref = null;
    this.firstRef = null;
    this.swapped = true;
    this.gapSeen = true;
    this.nameGapSeen = true;
    this.leftAt = now;
    this.own = null;
    this.evidence = this.evidence.flatMap((e) => this.withoutLast(e));
    if (this.phase === 'paused') this.pauseReads = true;
    this.recent = [];
    this.noLockSince = now;
    this.another.reset();
    this.backAgain.reset();
    this.restRef = null;
    this.pace.reset();
  }

  /** SCAN-112 (a): another card is in the box: the last card has left, both workers read at once (in the pause too). */
  private swap(now: number): void {
    this.held = false;
    this.firstRef = this.ref;
    this.ref = null;
    this.swapped = true;
    this.gapSeen = true;
    this.nameGapSeen = true;
    this.leftAt = now;
    this.own = null;
    this.lower = null;
    if (this.phase === 'paused') this.pauseReads = true;
    this.restartReads(now);
    this.settled();
    this.settleUntil = now + this.t.held.settleMs;
  }

  /** Reads made before `now` count for nothing; a burst again. */
  private restartReads(now: number): void {
    this.resetStreaks();
    this.sureRow = null;
    this.recent = [];
    this.evidence = [];
    this.evidenceFloor = now;
    this.noLockSince = now;
    this.another.reset();
    this.backAgain.reset();
    this.restRef = null;
    this.pace.reset();
  }

  /** SCAN-111 "back": the held card never left: nothing is counted, the reads stop, what they gathered is dropped. */
  private back(now: number): void {
    this.settled();
    this.held = true;
    this.setRef(this.firstRef, now, true);
    this.restartChecks(now);
    this.firstRef = null;
    this.swapped = false;
    this.pending = null;
    this.pendingRef = null;
    this.pauseReads = false;
    this.cardInView();
    this.recent = [];
    this.evidence = [];
    this.evidenceFloor = now;
    this.noLockSince = null;
    this.another.reset();
    this.backAgain.reset();
  }

  /** SCAN-150: the checks of a card held from now. */
  private restartChecks(now: number): void {
    this.heldAt = now;
    this.checkAt = now + this.t.held.firstMs;
    this.doubts = 0;
    this.heldOther = null;
    this.stirredAt = -Infinity;
    this.own = null;
    this.lower = null;
  }

  /** The card is held from now (a lock, a choice, or the held card read again). */
  private holdCard(): void {
    if (!this.hold) return;
    this.restartChecks(this.clock);
    this.refAt = this.clock;
    this.trusted = true;
    this.held = true;
    this.ref = null;
    this.firstRef = null;
    this.swapped = false;
    this.another.reset();
    this.backAgain.reset();
  }

  /** SCAN-112 (d), SCAN-115: reads stopped (a hidden page, the camera menu, the review): a waiting decision is dropped. */
  interrupted(now: number): void {
    this.pace.pause();
    if (!this.pending) return;
    this.pending = null;
    this.pendingRef = null;
    this.restartReads(now);
  }

  /**
   * SCAN-126: scanning is paused by the user (the button or the "Not right?" sheet). The countdown is abandoned, a waiting
   * decision and a pending name check are dropped, and reads in flight count for nothing. The card in view stays the card
   * in view, with its reference picture.
   */
  halt(now: number): void {
    if (this.phase === 'warming' || this.phase === 'picker') return;
    this.phase = 'scanning';
    this.pauseUntil = 0;
    this.pauseReads = false;
    this.pending = null;
    this.pendingRef = null;
    this.fired = null;
    this.lastLockAt = -Infinity;
    this.softSince = null;
    this.restartReads(now);
    this.noLockSince = null;
    this.settled();
    this.blind = true;
  }

  /**
   * SCAN-127: scanning goes on at once, with no countdown: the held card's picture is checked against its reference first
   * (a card locked a moment before the pause has none: its code is read again, which holds it again, SCAN-028).
   */
  resume(now: number): void {
    if (this.phase !== 'scanning') return;
    if (!this.ref) this.held = false;
    this.checkAt = now;
    this.restartReads(now);
    this.noLockSince = null;
  }

  /** SCAN-121 (d): the card in view is now listed as `p` ("Not right?"): its code and name are that card's too. */
  alsoCard(p: ScanPrinting): void {
    this.lastAdded = new Set([...this.lastAdded, p.printingId]);
    this.lastAddedName = new Set([...this.lastAddedName, p.name]);
  }

  /** SCAN-112 (c): the lock or picker that fired as the pause ended (once). */
  takeFired(): Decision | null {
    const f = this.fired;
    this.fired = null;
    return f;
  }

  /** SCAN-018: everything is ready; scanning starts at once. */
  start(): void {
    this.phase = 'scanning';
    this.resetReads();
  }

  /** SCAN-064 Back: the warm-up runs again, the same-card memory is kept. */
  warmUp(): void {
    this.phase = 'warming';
    this.resetReads();
  }

  private resetReads(): void {
    this.settled();
    this.recent = [];
    this.evidence = [];
    this.noLockSince = null;
    this.softSince = null;
    this.resetStreaks();
    this.sureRow = null;
    // SCAN-115, SCAN-017: after a camera restart the reads run again; reading the held card's code holds it again.
    this.held = false;
    this.ref = null;
    this.firstRef = null;
    this.swapped = false;
    this.pending = null;
    this.pendingRef = null;
    this.fired = null;
    this.pauseReads = false;
    this.restRef = null;
    this.another.reset();
    this.backAgain.reset();
    this.pace.pause();
  }

  private resetStreaks(): void {
    this.missing = null;
    this.other = null;
  }

  /** How long a sharp card has been in view without a lock (SCAN-023, SCAN-155). */
  noLockMs(now: number): number {
    return this.noLockSince === null ? 0 : now - this.noLockSince;
  }

  /** SCAN-030: ms left in the pause (0 outside it). */
  pauseLeft(now: number): number {
    return this.phase === 'paused' ? Math.max(0, this.pauseUntil - now) : 0;
  }

  /** SCAN-030: ends the pause once it is over; true when it just ended ("Next card"). */
  endPauseIfDue(now: number): boolean {
    if (this.phase !== 'paused' || now < this.pauseUntil) return false;
    this.phase = 'scanning';
    const pending = this.pending;
    const reading = this.pauseReads;
    this.pending = null;
    this.pauseReads = false;
    // SCAN-112 (c): a lock or picker reached in the pause fires now, all at once (`takeFired`).
    if (pending?.kind === 'lock') {
      const ref = this.pendingRef;
      this.fired = this.lock(pending.lock, now);
      this.ref = ref;
      this.trusted = !!ref && this.pendingTrusted;
    } else if (pending) this.fired = this.picker(pending.picker, this.pendingRef);
    this.pendingRef = null;
    // SCAN-112 (b): reads made in the pause count; without a swap there were none.
    if (!reading && !this.held) {
      this.noLockSince = null;
      this.evidence = [];
    }
    return true;
  }

  /**
   * SCAN-028 (H-1272, *default, proposed*): the guide box changed size or place, so the code band moved off the card for
   * a moment. For 1.5 s nothing counts as the card leaving, and what was read before no longer counts.
   */
  guideMoved(now: number): void {
    this.settled();
    this.gapHoldUntil = now + this.t.layoutSettleMs;
    this.softSince = null;
    this.resetStreaks();
    this.sureRow = null;
    this.recent = [];
    this.evidence = [];
    this.evidenceFloor = now;
    // SCAN-127 (b): moved while scanning was paused: the reference is of another place, and the card may be another one, so
    // the code is read again (the same-card rule holds meanwhile).
    if (this.held && this.blind) this.held = false;
    if (this.held) {
      this.setRef(null, now, false);
      this.own = null;
      this.doubts = 0;
      this.checkAt = now;
    }
    if (this.pending) this.pendingRef = null;
    this.restRef = null;
    this.firstRef = null;
  }

  /** SCAN-028: the last card is still in the box and `p` is not it. */
  isOtherCard(p: ScanPrinting): boolean {
    return this.lastInView() && !this.lastAdded.has(p.printingId);
  }

  private lastInView(): boolean {
    return this.lastAdded.size > 0 && !this.gapSeen;
  }

  /** The orientation to read first: the read in progress, else the one that last locked (SCAN-031). */
  preferredOrientation(): Orientation {
    for (let i = this.recent.length - 1; i >= 0; i--) {
      const r = this.recent[i].read;
      if (r?.snap.printing) return r.orient;
    }
    return this.lastOrient;
  }

  /**
   * SCAN-132 "Scan anyway" (RJ 2026-12-15: "It'll force a scan and ignore what the last card scanned was"): the last card is
   * forgotten, with its picture and what was read, and a burst starts at once. What is in the box then is scanned as on an
   * empty list: the same card adds one more copy. That lock or choice is the last card again (SCAN-028).
   */
  scanAnyway(now: number): void {
    if (this.phase !== 'scanning') return;
    this.clock = now;
    this.settled();
    this.pile = this.pile.filter((p) => !this.lastAdded.has(p.printingId));
    this.own = null;
    this.lastAdded = new Set();
    this.lastAddedName = new Set();
    this.lastByName = false;
    this.gapSeen = true;
    this.nameGapSeen = true;
    this.leftAt = -Infinity;
    this.lastLockAt = -Infinity;
    this.held = false;
    this.ref = null;
    this.firstRef = null;
    this.swapped = false;
    this.softSince = null;
    this.restartReads(now);
  }

  /** One tick's reads -> what happens (SCAN-021 to SCAN-030). Nothing happens while warming or in the picker. */
  handle(tick: Tick, now: number): Decision {
    if (this.phase === 'warming') return { kind: 'idle', status: 'waiting' };
    if (this.phase === 'picker') return { kind: 'idle', status: 'waiting' };
    this.clock = now;
    if (tick.soft) return this.handleSoft(now, tick.pic ?? null);
    this.softSince = null;
    // SCAN-110: a read that finishes while a card is held, or a decision waits, counts for nothing.
    if (this.pending) return { kind: 'idle', status: this.heldStatus() };
    if (this.held) return this.handleHeld(tick, now);
    this.note(tick, now);
    if (this.readsCount() && this.noLockSince === null) this.noLockSince = now;
    const codeWasRead = tick.code !== undefined;
    const read = tick.code ?? null;
    const p = read?.snap.printing ?? null;
    const full = !!p && !read?.snap.partial;
    const c = full && p ? p.printingId : null;
    // A tick with no code read at all says nothing. A code read that found nothing breaks the row of sure reads (in
    // the loop every read already did that in `noteCode`).
    if (codeWasRead) {
      if (!read) this.sureRow = null;
      this.noteLeaving(p, full, now);
    }

    if (this.phase === 'paused' && !this.pauseReads) return { kind: 'idle', status: 'paused' };

    const agree = this.agreement(now);
    if (agree?.settled) return this.lock({ printing: agree.p, rule: 'code + name', orient: agree.read.orient, snapTop: agree.read.snap.top, nameCheck: false }, now);
    if (c && read && p) {
      // H-1604: the number may be read without its `a` or `*`, though another read of the last 5 s showed it.
      const print = this.addedPrint(p, now)?.p ?? p;
      if (this.lastInView() && this.lastAdded.has(print.printingId)) {
        this.recent = [];
        // SCAN-110 (H-1561, *default, proposed*): the reads ran with the last card in view (after a camera restart):
        // reading it is enough to hold it again.
        this.holdCard();
        return { kind: 'idle', status: this.heldStatus() };
      }
      if (this.inPile(print)) return this.pileCode(read, print, now);
      this.pushRecent(read);
      const rule = this.lockRule(read, c, now);
      if (rule) return this.lock({ printing: print, rule, orient: read.orient, snapTop: read.snap.top, nameCheck: true }, now);
      return { kind: 'idle', status: 'reading' };
    }
    // SCAN-025 (H-1604): the card is known, its printing is not yet: another read of its code.
    if (agree) return agree.ask ? this.picker(this.partialPicker(agree.read, now, agree.p)) : { kind: 'idle', status: 'reading' };
    const named = this.strongName(now);
    if (named) {
      const card = named.names[0].card;
      if (this.nameBlocked(card.name)) return { kind: 'idle', status: 'same-card' };
      // Another card's name asks only once the last card has left: until then its code may still be read (H-1271).
      // SCAN-155: its code is looked for first; the held card's own name says at once that it never left.
      const own = this.swapped && this.lastAddedName.has(card.name);
      if (!this.lastInView() && (own || this.noLockMs(now) >= this.t.namePickerMs)) return this.picker(this.namePicker(named, now), named.pic);
    }
    if (p && read && !this.inPile(p)) {
      this.pushRecent(read);
      const n = this.recent.filter((x) => x.read?.snap.printing?.printingId === p.printingId).length;
      const waited = this.noLockMs(now);
      if (n >= this.t.readsToLock && waited >= this.t.partialPickerMs && !this.nameBlocked(p.name) && !this.lastInView()) {
        return this.picker(this.partialPicker(read, now));
      }
      return { kind: 'idle', status: 'reading' };
    }
    if (!codeWasRead) return { kind: 'idle', status: this.lastInView() ? 'same-card' : 'looking' };
    this.pushRecent(read);
    return { kind: 'idle', status: 'looking' };
  }

  /**
   * SCAN-151: a read made while a card is held. Its own code or name: nothing. A code of the pile alone: nothing. Another card by
   * code and name, or by its code sure on 2 code reads in a row, locks (in the countdown: when that ends); another card's
   * strong name ends the hold, and the reads go on.
   */
  private handleHeld(tick: Exclude<Tick, { soft: true }>, now: number): Decision {
    this.note(tick, now);
    const agree = this.agreement(now);
    if (agree) {
      this.release(now);
      if (!agree.settled) return { kind: 'idle', status: this.phase === 'paused' ? 'paused' : 'reading' };
      return this.lock({ printing: agree.p, rule: 'code + name', orient: agree.read.orient, snapTop: agree.read.snap.top, nameCheck: false }, now);
    }
    const read = tick.code ?? null;
    const p = read?.snap.printing ?? null;
    if (read && p && !read.snap.partial) {
      if (this.lastAdded.has(p.printingId)) {
        // SCAN-153: while the picture is not known to be the held card's, its code may peek out from under a new card: it
        // counts (the fallback) only once every direction was looked at and nothing else was read.
        if (!this.trusted && this.ownByCode(now) && this.doubts >= this.t.held.searched) this.trusted = this.ref !== null;
        if (this.trusted) this.ownSeen = true;
      } else if (!this.inPile(p)) {
        this.heldOther = { o: read.orient, bin: read.bin };
        if (this.sure(read)) this.doubts = 0; // looked for again at once (SCAN-150)
        if (this.lockRule(read, p.printingId, now)) {
          this.release(now);
          return this.lock({ printing: p, rule: 'exact code', orient: read.orient, snapTop: read.snap.top, nameCheck: true }, now);
        }
      } else {
        // SCAN-152: perhaps the same card again on top: its name is looked for in that direction.
        this.heldOther = { o: read.orient, bin: read.bin };
        if (this.sawLower(read, p) && !this.trusted && this.doubts >= this.t.held.ownReads) {
          // The reference may show a new card (the guide box moved), and only a lower card is read: not held any more.
          this.release(now);
          return { kind: 'idle', status: this.phase === 'paused' ? 'paused' : 'looking' };
        }
      }
    }
    const named = this.strongName(now);
    if (named && !named.names.some((m) => this.lastAddedName.has(m.card.name))) {
      this.release(now);
      return { kind: 'idle', status: this.phase === 'paused' ? 'paused' : 'reading' };
    }
    return { kind: 'idle', status: this.heldStatus() };
  }

  /**
   * SCAN-152: a code of the pile without its name: perhaps a lower card's edge, so it never locks. SCAN-153: only the last
   * card's, 3 times over 4 s and no name read: it is taken to be still there (a hand, the light), and the checks go on. Only
   * another one's, surely and 3 times, after 6 s without a lock: the app asks (the same card may be on top again).
   */
  private pileCode(read: CodeRead, p: ScanPrinting, now: number): Decision {
    if (this.lastAdded.has(p.printingId)) {
      if (this.ownByCode(now)) return this.cameBack();
    } else if (this.sawLower(read, p) && !this.nameRead(now) && !this.own && this.noLockMs(now) >= this.t.namePickerMs) {
      const options = optionList(p, [read.snap.top.map((t) => t.printing)], this.printingsOf);
      return this.picker({ mode: 'confirm', best: p, options, reason: PICKER_REASONS.confirmNone });
    }
    return { kind: 'idle', status: this.phase === 'paused' ? 'paused' : 'looking' };
  }

  /**
   * SCAN-028 (b) (H-1271): one code read towards "the last card has left": 3 in a row over 0.8 s without its code. Its
   * name (or a card found by name only) needs another card's full code or name instead.
   */
  private noteLeaving(p: ScanPrinting | null, full: boolean, now: number): void {
    if (now < this.gapHoldUntil) return;
    if (p && this.lastAdded.has(p.printingId)) return this.resetStreaks();
    this.missing = grown(this.missing, now);
    if (!this.lastByName && this.isGone(this.missing, now)) this.hasLeft(now, false);
    if (full && p && !this.lastAddedName.has(p.name)) this.noteOther(now);
  }

  /** SCAN-153: the last card's own code was read again: true once that is 3 times over 4 s, no name read meanwhile. */
  private ownByCode(now: number): boolean {
    if (this.nameRead(now)) return false;
    this.own = grown(this.own, now);
    return this.own.reads >= this.t.held.ownReads && now - this.own.since >= this.t.held.ownMs;
  }

  /** Any card's name was read in the last 5 s. */
  private nameRead(now: number): boolean {
    return this.fresh(now).some((e) => e.kind === 'name' && e.names.length > 0);
  }

  /** SCAN-152: counts the sure reads of one lower card's code; true once there are enough. */
  private sawLower(read: CodeRead, p: ScanPrinting): boolean {
    if (!this.sure(read)) return false;
    this.lower = { id: p.printingId, reads: this.lower?.id === p.printingId ? this.lower.reads + 1 : 1 };
    return this.lower.reads >= this.t.held.ownReads;
  }

  private noteOther(now: number): void {
    this.other = grown(this.other, now);
    if (this.isGone(this.other, now)) this.hasLeft(now, true);
  }

  /**
   * SCAN-028 (b): the last card has left (its code may count again; with `name`, its name too). H-1278: what was read of
   * it before that moment is dropped, so it locks again only from reads made once it is shown again, never from its own
   * code and name read while it was still in view (they used to win SCAN-025 against the card swapped in).
   */
  private hasLeft(now: number, name: boolean): void {
    const changed = !this.gapSeen || (name && !this.nameGapSeen);
    this.gapSeen = true;
    if (name) this.nameGapSeen = true;
    if (!changed) return;
    this.leftAt = now;
    this.evidence = this.evidence.flatMap((e) => this.withoutLast(e));
  }

  /** H-1278: `e` without the last card's code candidates and name matches (none left: nothing). */
  private withoutLast(e: Evidence): Evidence[] {
    const last = (name: string) => this.lastAddedName.has(name);
    if (e.kind === 'code') {
      const codes = e.codes.filter((c) => !last(c.p.name));
      return codes.length ? [{ ...e, codes }] : [];
    }
    const near = e.near.filter((m) => !last(m.card.name));
    return near.length ? [{ ...e, names: e.names.filter((m) => !last(m.card.name)), near }] : [];
  }

  private isGone(s: Streak, now: number): boolean {
    return s.reads >= this.t.goneReads && now - s.since >= this.t.goneMs;
  }

  /** The last card is in the box (again). */
  private cardInView(): void {
    this.gapSeen = false;
    this.nameGapSeen = false;
    this.leftAt = -Infinity;
    this.resetStreaks();
    this.sureRow = null;
  }

  /**
   * SCAN-028, SCAN-029: a soft frame is neutral (it keeps the reads and the same-card rule) unless frames stay soft for
   * 0.8 s: then the card has most likely left the frame (an empty table counts as soft too). SCAN-156: not while those frames
   * still show the card, only blurred (the camera focusing): the picture check tells it from others at any blur.
   */
  private handleSoft(now: number, pic: Picture | null): Decision {
    const idle: Decision = { kind: 'idle', status: this.phase === 'paused' ? 'paused' : 'steady' };
    if (now < this.gapHoldUntil) return idle;
    this.softSince ??= now;
    this.another.reset();
    this.backAgain.reset();
    this.pace.pause();
    // A held card with no reference yet (the guide box moved) stays, unless the frames show no card at all.
    const card = this.pending ? this.pendingRef : this.held ? this.ref : this.firstRef;
    const unknown = !card && (this.held || !!this.pending);
    const gone = !pic || (card ? this.blurOther.see(pictureDiff(pic, card) > this.t.picture.otherAbove) : !unknown || this.blurOther.see(detailOf(pic) < this.t.emptyBelow));
    if (gone && now - this.softSince >= this.t.softGapMs) {
      this.settled();
      // SCAN-110 (b), SCAN-112 (d): the card has left: the hold ends, a waiting decision is dropped.
      this.held = false;
      this.ref = null;
      this.firstRef = null;
      this.swapped = false;
      this.pending = null;
      this.pendingRef = null;
      this.gapSeen = true;
      this.nameGapSeen = true;
      this.resetStreaks();
      this.sureRow = null;
      this.recent = [];
      this.evidence = [];
      this.evidenceFloor = now;
      this.noLockSince = null;
    }
    return idle;
  }

  private pushRecent(read: CodeRead | null): void {
    this.recent.push({ read });
    if (this.recent.length > this.t.readsWindow) this.recent.shift();
  }

  /**
   * SCAN-021, SCAN-022: one read locks when the full code is at distance 0.3 or less and the reader is 60 or more
   * confident in those words; otherwise the same full code on 2 of the last 3 reads made with different filters (0.3.1),
   * once the last card has left (SCAN-028). A partial read never counts.
   */
  private lockRule(read: CodeRead, printingId: string, now: number): LockRule | null {
    if (this.lastInView()) {
      // SCAN-028 (H-1276, H-1279): while the last card is in view, one sure read may be a misread of it: another card
      // needs its code sure on 2 code reads in a row (any code read between, of the last card too, breaks the row),
      // and no recent name read of the last card and not of this one.
      const row = this.sureRow?.id === printingId && this.sureRow.reads >= 2;
      return this.sure(read) && row && !this.namedLastNot(read.snap.printing!.name, now) ? 'exact code' : null;
    }
    if (this.sure(read)) return 'exact code';
    // SCAN-022 (0.3.1, RJ Q23): the agreeing full reads among the last 3 must include both filters; two of one filter
    // never lock, from one frame or from several.
    // H-1604: a card and its `a` or `*` print share their number; `addedPrint` says which of them it is.
    const plain = plainCode(read.snap.printing!.code);
    const agreeing = this.recent.filter((x) => x.read?.snap.printing && plainCode(x.read.snap.printing.code) === plain && !x.read.snap.partial);
    const filters = new Set(agreeing.map((x) => filterOf(x.read!.bin)));
    return agreeing.length >= this.t.readsToLock && filters.size >= 2 ? '2 of 3' : null;
  }

  /** SCAN-021: a full code at distance 0.3 or less, read with confidence 60 or more. */
  private sure(read: CodeRead): boolean {
    return !read.snap.partial && (read.snap.dist ?? Infinity) <= this.t.exactDist && (read.confidence ?? 0) >= this.t.minCodeConfidence;
  }

  /** SCAN-028: a name read of the last 5 s named the last card and not `name`. */
  private namedLastNot(name: string, now: number): boolean {
    const names = this.fresh(now).flatMap((e) => (e.kind === 'name' ? e.names.map((m) => m.card.name) : []));
    return names.some((n) => this.lastAddedName.has(n)) && !names.includes(name);
  }

  /** Evidence from one code read, kept 5 s for SCAN-025 (only while scanning). */
  noteCode(read: CodeRead, now: number, frameAt = now): void {
    if (!this.readsCount() || this.pending || frameAt < this.evidenceFloor) return;
    // SCAN-028 (H-1279): every code read, in the order they finish, extends or breaks the row of sure reads.
    const p = read.snap.printing;
    if (p && this.sure(read)) this.sureRow = { id: p.printingId, reads: this.sureRow?.id === p.printingId ? this.sureRow.reads + 1 : 1 };
    else this.sureRow = null;
    const near = read.snap.top
      .filter((x) => x.dist <= this.t.maxDist && x.printing.landscape === ORIENTATIONS[read.orient].landscape)
      .map((x) => ({ p: x.printing, d: x.dist }));
    if (near.length) this.keep({ at: now, frame: frameAt, kind: 'code', codes: near, partial: !!read.snap.partial, read });
  }

  /** H-1278: a read of a frame taken before the last card left says nothing about it. */
  private keep(e: Evidence): void {
    for (const x of e.frame < this.leftAt ? this.withoutLast(e) : [e]) this.evidence.push(x);
  }

  /** Evidence from one name read (similarity 0.7 or more) of the frame `pic` shows, kept 5 s for SCAN-025 and SCAN-026. */
  noteName(read: NameRead, now: number, frameAt = now, pic: Picture | null = null): void {
    if (!this.readsCount() || this.pending || frameAt < this.evidenceFloor) return;
    const names = read.matches.filter((m) => m.score >= this.t.nameEvidence);
    // SCAN-028: the last card's name keeps it in the box (not from a frame before the code went missing).
    const own = names.some((m) => this.lastAddedName.has(m.card.name));
    if (this.held) {
      if (own) {
        this.ownSeen = true;
        // Older evidence of another card is out of date.
        if (frameAt >= this.refAt) this.trusted = this.ref !== null;
      } else if (names.length && this.heldOther?.o !== (read.orient ?? 'up')) this.heldOther = { o: read.orient ?? 'up', bin: 'adapt' };
    } else if (own) {
      if (frameAt >= Math.max(this.missing?.since ?? 0, this.other?.since ?? 0)) this.resetStreaks();
    } else if (names.length && now >= this.gapHoldUntil) this.noteOther(now);
    const near = read.matches.filter((m) => m.score >= this.t.nameOption);
    if (near.length) this.keep({ at: now, frame: frameAt, kind: 'name', names, near, pic, orient: read.orient ?? 'up' });
  }

  private note(tick: Exclude<Tick, { soft: true }>, now: number): void {
    for (const read of tick.codes ?? (tick.code ? [tick.code] : [])) this.noteCode(read, now);
    for (const n of tick.names ?? []) this.noteName(n, now);
  }

  private fresh(now: number): Evidence[] {
    this.evidence = this.evidence.filter((e) => now - e.at <= this.t.evidenceMs);
    return this.evidence;
  }

  private nameBlocked(name: string): boolean {
    return this.lastAddedName.has(name) && !this.nameGapSeen;
  }

  /**
   * SCAN-025: a code candidate (even partial, low confidence or not the nearest) whose card's name matches a name read
   * from the last 5 s. Closest code first, then the better name. H-1280: a candidate that may not lock now (the last
   * card while it is in view, or its name while that is held, SCAN-028) is passed over, so it never hides the card
   * swapped in.
   *
   * H-1604: the name proves the card, not which of its prints. `settled`: the printing is known too (`settle`).
   */
  private agreement(now: number): Agreement | null {
    const found = this.nearestNamed(now);
    if (!found) this.known = null;
    return found && this.settle(found, now);
  }

  private nearestNamed(now: number): Omit<Agreement, 'settled'> | null {
    const ev = this.fresh(now);
    const names = new Map<string, number>();
    for (const e of ev) if (e.kind === 'name') for (const m of e.names) names.set(m.card.name, Math.max(names.get(m.card.name) ?? 0, m.score));
    if (!names.size) return null;
    let best: { key: number; p: ScanPrinting; d: number; read: CodeRead } | null = null;
    for (const e of ev) {
      if (e.kind !== 'code') continue;
      for (const c of e.codes) {
        const s = names.get(c.p.name);
        if (s == null || (this.lastInView() && this.lastAdded.has(c.p.printingId)) || this.nameBlocked(c.p.name)) continue;
        const key = c.d - s;
        if (!best || key < best.key) best = { key, p: c.p, d: c.d, read: e.read };
      }
    }
    return best;
  }

  /**
   * SCAN-025 (H-1604, *default, proposed*): which print of a card known by code and name. An added character read in its code
   * (`UNL 113a/219`, or a digit in its place, `UNL 1132/219`) is the `a` or `*` print. A code without one is the plain print when
   * the read was sure, or both filters read it so; else the reader may have missed the character: the reads go on, for
   * `printWaitMs` at most. Then it is the plain print if a read had exactly its number; if none had ('OGN 2022'), the app asks.
   * A card without such a print needs no more than the one read.
   */
  private settle(found: Omit<Agreement, 'settled'>, now: number): Agreement {
    const other = this.otherPrint(found.p);
    if (!other) return { ...found, settled: true };
    const plain = plainCode(found.p.code);
    if (this.known?.plain !== plain) this.known = { plain, since: now };
    const added = this.addedPrint(found.p, now);
    if (added) return { ...added, settled: true };
    const filters = new Set(this.fresh(now).flatMap((e) => (e.kind === 'code' && e.codes[0].p === found.p && e.codes[0].d <= this.t.exactDist ? [filterOf(e.read.bin)] : [])));
    const waited = now - this.known.since >= this.t.printWaitMs;
    return { ...found, settled: this.sure(found.read) || filters.size > 1 || (waited && filters.size > 0), ask: waited };
  }

  /** H-1604: the other print of the same number: the plain one of an `a` or `*` print, or the reverse. At most one exists. */
  private otherPrint(p: ScanPrinting): ScanPrinting | undefined {
    const plain = plainCode(p.code);
    return this.printingsOf(p.cardKey).find((x) => x.code !== p.code && plainCode(x.code) === plain);
  }

  /**
   * H-1604: the `a` or `*` print of `p`'s number, when a read of the last 5 s showed it: its number has a character more, and it
   * is at least as near to that print as to the plain one. The nearest such read.
   */
  private addedPrint(p: ScanPrinting, now: number): Omit<Agreement, 'settled'> | null {
    const other = this.otherPrint(p);
    if (!other) return null;
    const [plain, added] = other.code === plainCode(p.code) ? [other, p] : [p, other];
    const number = plain.code.replace(/\/.*/, '');
    let best: Omit<Agreement, 'settled'> | null = null;
    for (const e of this.fresh(now)) {
      if (e.kind !== 'code' || !hasAddedCharacter(e.read.snap.parsed, plain.code)) continue;
      const dist = (x: ScanPrinting) => e.codes.find((c) => c.p === x)?.d ?? Infinity;
      // The plain number and one more ('UNL-1132'): as near to both, also when others as near cut this print off the near codes.
      const d = e.read.snap.parsed!.code.startsWith(number) ? Math.min(dist(added), dist(plain)) : dist(added) <= dist(plain) ? dist(added) : Infinity;
      if (d < (best?.d ?? Infinity)) best = { p: added, d, read: e.read };
    }
    return best;
  }

  /** SCAN-026: the latest strong name read (0.8 or more), which identifies a card by itself but never locks. */
  private strongName(now: number): NameEvidence | null {
    const ev = this.fresh(now);
    for (let i = ev.length - 1; i >= 0; i--) {
      const e = ev[i];
      if (e.kind === 'name' && (e.names[0]?.score ?? 0) >= this.t.nameStrong) return e;
    }
    return null;
  }

  /** SCAN-052 (b): the card's printings, then other names that matched, then code candidates seen. */
  private namePicker(named: NameEvidence, now: number): PickerRequest {
    const card = named.names[0].card;
    const best = card.printings[0];
    const codes = this.fresh(now).flatMap((e) => (e.kind === 'code' ? e.codes.map((c) => c.p) : []));
    const others = named.names.slice(1).filter((m) => m.score >= this.t.nameOption).map((m) => m.card.printings);
    return { mode: 'name', best, options: optionList(best, [...others, codes], this.printingsOf), reason: PICKER_REASONS.name };
  }

  /** SCAN-052 (c): the card it most likely is, its printings, the other cards whose codes start the same way, and names read. */
  private partialPicker(read: CodeRead, now: number, best = read.snap.printing!): PickerRequest {
    const near = read.snap.top.filter((t) => t.dist <= this.t.maxDist).map((t) => t.printing);
    const names = this.fresh(now).flatMap((e) => (e.kind === 'name' ? e.names.map((m) => m.card.printings) : []));
    const options = optionList(best, [near, ...near.map((p) => this.printingsOf(p.cardKey)), ...names], this.printingsOf);
    return { mode: 'partial', best, options, reason: PICKER_REASONS.partial(printedCode(read.snap.parsed?.code ?? best.code)) };
  }

  /** `pic`: of the frame that asks (null: the read being decided, `readFrom`). */
  private picker(picker: PickerRequest, pic: Picture | null = null): Decision {
    if (this.swapped && this.lastAddedName.has(picker.best.name)) return this.cameBack();
    // SCAN-112 (g): reached in the pause, it opens when the pause ends.
    if (this.phase === 'paused') return this.wait({ kind: 'picker', picker }, pic);
    this.phase = 'picker';
    this.pickerRef = pic;
    this.pace.reset();
    return { kind: 'picker', picker };
  }

  /** SCAN-112 (c): a decision reached in the pause waits for its end; the reads stop meanwhile. */
  private wait(p: Pending, pic: Picture | null = null): Decision {
    this.pending = p;
    this.pendingRef = pic;
    this.pendingTrusted = true;
    this.another.reset();
    return { kind: 'idle', status: 'paused' };
  }

  /**
   * SCAN-112 (a) guard (H-1561, *default, proposed*): after a swap, the held card's own code or name was read, so the
   * picture changed but the card did not (a hand, the light, a bigger move): it is held again and nothing is counted,
   * as before 0.3.0 (the same card left in view is not counted again, SCAN-028).
   */
  private cameBack(): Decision {
    // SCAN-153: the reference is the frame the card's own name was read from, never a later one (a new card may be on it).
    const named = [...this.evidence].reverse().find((e) => e.kind === 'name' && e.names.some((m) => this.lastAddedName.has(m.card.name)));
    this.back(this.clock);
    this.setRef(named?.kind === 'name' ? named.pic : null, named?.frame ?? this.clock, true);
    return { kind: 'idle', status: this.heldStatus() };
  }

  /** SCAN-119 (c): what the reads of the last 5 s found, for a lock made now. */
  private evidenceOf(l: LockDraft, now: number): LockEvidence {
    const names: NameMatch[] = [];
    const dist = new Map<ScanPrinting, number>();
    const code = (p: ScanPrinting, d: number) => dist.set(p, Math.min(dist.get(p) ?? Infinity, d));
    for (const e of this.fresh(now)) {
      if (e.kind === 'name') names.push(...e.near);
      else for (const c of e.codes) code(c.p, c.d);
    }
    for (const t of l.snapTop) if (t.dist <= this.t.maxDist) code(t.printing, t.dist);
    const codes = [...dist].sort((a, b) => a[1] - b[1]).slice(0, this.t.pickerCodeCandidates).map(([p]) => p);
    return { sure: l.rule === 'exact code', names, codes };
  }

  /** A lock: the card is the card in view; the pause starts (SCAN-030). */
  private lock(draft: LockDraft, now: number): Decision {
    this.clock = now;
    if (this.swapped && this.lastAdded.has(draft.printing.printingId)) return this.cameBack();
    const l = { ...draft, evidence: draft.evidence ?? this.evidenceOf(draft, now) };
    if (this.phase === 'paused') return this.wait({ kind: 'lock', lock: l });
    const lock: Lock = { ...l, at: now };
    this.addToPile(lock.printing);
    this.lastAdded = new Set([lock.printing.printingId]);
    this.lastAddedName = new Set([lock.printing.name]);
    this.lastByName = false;
    this.lastOrient = lock.orient;
    this.cardInView();
    this.lastLockAt = now;
    this.recent = [];
    this.evidence = [];
    this.evidenceFloor = now;
    this.noLockSince = null;
    this.phase = 'paused';
    this.pauseUntil = now + this.t.pauseMs;
    this.pauseReads = false;
    this.pace.reset();
    this.holdCard();
    return { kind: 'lock', lock };
  }

  /** SCAN-027: this name read confirms the locked card (similarity 0.7 or more). */
  nameConfirms(lock: Lock, read: NameRead): boolean {
    return this.ownNameScore(lock, read.text, read.matches) >= this.t.nameEvidence;
  }

  private ownNameScore(lock: Lock, text: string, matches: readonly NameMatch[]): number {
    const p = lock.printing;
    return matches.find((m) => m.card.name === p.name)?.score ?? nameScore(text, p);
  }

  /**
   * SCAN-027: the name check after a lock by SCAN-021 or SCAN-022. Confirmed (0.7 or more for the locked card): nothing.
   * Another card or no name, and the lock was not a confident exact code: the picker, which waits the scan. A confident
   * exact code is questioned only by a clearly different name (0.4.0, RJ Q25: "Yes, open picker"; "clearly" is *default,
   * proposed*): a strong name (0.8 or more) of another card, and its own name under 0.7 in every read of the check. It still
   * asks when the countdown is over, but not once a newer card was added, or while a picker is open (SCAN-131).
   * `reads`: the check's reads in order (the adaptive one, and the Otsu one when the first did not confirm).
   */
  checkName(lock: Lock, reads: NameRead | string | readonly NameRead[], nameIndex?: NameIndex): PickerRequest | null {
    if (!lock.nameCheck) return null;
    const all = typeof reads === 'string' ? [{ text: reads, matches: nameIndex ? matchNames(reads, nameIndex) : [] }] : 'text' in reads ? [reads] : reads;
    if (!all.length || all.some((r) => this.nameConfirms(lock, r))) return null;
    // A slow phone's two reads end after the countdown: the question still comes, unless a newer card was added (SCAN-131).
    if ((this.phase !== 'paused' && this.phase !== 'scanning') || this.lastLockAt !== lock.at) return null;
    const p = lock.printing;
    const sure = lock.rule === 'exact code';
    const strong = (r: NameRead) => Math.max(0, ...r.matches.filter((m) => m.card.name !== p.name).map((m) => m.score));
    if (sure && !all.some((r) => strong(r) >= this.t.nameStrong)) return null;
    // A confident lock: the read with the strongest other name; else the first read that found any name.
    const read = sure ? all.reduce((a, b) => (strong(b) > strong(a) ? b : a)) : (all.find((r) => r.matches.length) ?? all[0]);
    const matches = read.matches;
    const score = this.ownNameScore(lock, read.text, matches);
    const other = matches.find((m) => m.card.name !== p.name && m.score >= this.t.nameEvidence && m.score > score);
    const request: PickerRequest = {
      mode: 'confirm',
      best: p,
      options: confirmOptions(p, lock.snapTop, matches, this.printingsOf),
      reason: other ? PICKER_REASONS.confirmOther(other.card.name) : PICKER_REASONS.confirmNone,
      otherName: other?.card.name,
      quiet: sure,
    };
    this.phase = 'picker';
    // Swapped while the name was read: the locked card's picture is the one before.
    this.pickerRef = this.ref ?? this.firstRef;
    return request;
  }

  /**
   * SCAN-053: the picker closed with a choice (a printing) or none (Skip, None of these left without a result). The
   * guess and the choice both count as the card in view (SCAN-028), and so does a skipped guess, so it is not asked
   * about again (H-1273); the pause starts now.
   */
  chosen(request: PickerRequest, choice: ScanPrinting | null, now: number): void {
    this.lastByName = request.mode === 'name';
    // Skipped by its name: any printing of that card may be the one in view.
    const cards = choice ? [request.best, choice] : this.lastByName ? [request.best, ...this.printingsOf(request.best.cardKey)] : [request.best];
    this.lastAdded = new Set(cards.map((p) => p.printingId));
    this.lastAddedName = new Set(cards.map((p) => p.name));
    if (request.otherName) this.lastAddedName.add(request.otherName);
    this.cardInView();
    this.clock = now;
    if (choice) {
      this.lastLockAt = now;
      this.addToPile(choice);
    }
    this.phase = 'paused';
    this.pauseUntil = now + this.t.pauseMs;
    this.recent = [];
    this.evidence = [];
    this.evidenceFloor = now;
    this.noLockSince = null;
    this.pauseReads = false;
    this.pending = null;
    this.pace.reset();
    // SCAN-110: a choice that adds a card holds it; after Skip the reads go on (SCAN-028's same-card rule keeps it quiet).
    // It is compared with the picture the picker was opened for: a card swapped in while it was open is another one (H-1571).
    if (choice) {
      this.holdCard();
      this.setRef(this.pickerRef, now, true);
    } else {
      this.held = false;
      this.firstRef = null;
      this.swapped = false;
    }
    this.pickerRef = null;
  }
}

const grown = (s: Streak | null, now: number): Streak => ({ since: s?.since ?? now, reads: (s?.reads ?? 0) + 1 });
