/**
 * SPEC-020 SCAN-021 to SCAN-030, SCAN-050 to SCAN-053 (H-1229): what a read means. A typed port of the decision part
 * of the spike's `app.js` (`handle`, `lockRule`, `handleSoft`, `agreement`, `strongName`, the picker options, the
 * post-lock name check and the same-card rule). Pure: time comes in as `now` (ms), nothing touches the DOM, the
 * camera, the reader or storage, so every rule is a unit test on text.
 *
 * Order of the rules for one tick (spike round 6):
 *  1. a code candidate and a name read from the last 5 s agree -> lock "code + name", no picker (SCAN-025);
 *  2. a full code read that is not the last card's nor near it (`doubted`) -> "exact code" (SCAN-021) or "2 of 3" (SCAN-022);
 *  3. a strong name (0.8 or more) with no agreeing code -> the picker, name only (SCAN-026, SCAN-052 (b));
 *  4. a partial code never locks alone: 2 of the last 3 and 2.5 s after the sharp stretch began -> the picker
 *     (SCAN-023, SCAN-052 (c)); so does a full code read only in one filter, below confidence 60, with no name read
 *     (SCAN-052 (e), H-1710).
 *
 * 0.4.1 (H-1600, SCAN-150 to SCAN-158): cards are scanned as a pile, each one laid on the last, and the app always takes it
 * that a new one was laid (RJ 2026-12-16). After an add only the last card and the pile are remembered: in the 3 s one read runs
 * at a time, a lock or picker reached then is kept (`pending`) and fires at their end, and else a full scan starts there. The
 * last card is held, at a light pace and with "Card already scanned.", only once its own name was read in a frame taken after
 * that (`sameCard`); movement, another picture or a check that misses it starts the full scan again (`look`). A lower card's
 * code line may peek out, its name never does: a code of the pile counts only with its own name (`pileCode`).
 *
 * 0.8.0 (H-1780, SCAN-167 to SCAN-171): while that message shows its 2 s run (`extraFrom`), then the screen adds one more copy
 * (`extraDue`, `extraAdded`). Movement or another card stops them; a missed check or a blur does not. After 3 copies in a row
 * with no movement (`extras`) scanning pauses instead.
 *
 * 0.9.0 (H-1777, SCAN-177, SCAN-178): stand-ins are matched beside Riot's printings by the same rules. A code that two cards share
 * (`Snap.shared`, today only stand-ins) never locks by itself: one of their names does (rule 1), else the app asks (`sharedCode`).
 *
 * 0.10.0 (H-1900, SCAN-182 to SCAN-185): every lock rule adds through `add`. A plain print whose number has a `*` twin, or is above
 * the size, is looked at first: the read that locked says whether there is a star after its number (`CodeRead.look`, in no time);
 * unsure, the loop looks once more (`starLook`, at most `starLookMs`, ended by `looked`). No star: the plain print. A star: the `*`
 * print, or the picker when the app knows none (`signed`). A card taken away meanwhile is added as it was read (`endLook`).
 *
 * 0.11.0 (H-1853, SCAN-186): one card gives one row. While the card just added lies unmoved, its number read without the `a` is its own
 * (`missedA`), and an `a` read after the plain print was added puts that row right (`corrected`). A name that fits the last card
 * nearly as well says nothing for another card (`nearestNamed`).
 *
 * 0.12.0 (H-1919, H-1914, H-1918): a phone that shakes while a card is being read moved nothing: the reads and what they found go on
 * (`shaken`). A late read one character off a pile card adds nothing while nothing moved (`misreadOf`). A card added while something
 * moves lies unmoved only when the picture ends as in the frame it was read from (`addedMoving`).
 */
import { SCAN_TUNING } from './scan-tuning';
import type { ScanPrinting } from './scan-catalog';
import { ORIENTATIONS, type Binarisation, type Orientation } from './scan-geometry';
import { aboveSize, editDistance, hasAddedCharacter, matchNames, nameScore, nearestOf, plainCode, printingsRead, showsPromo, snapCode, type CodeIndex, type NameIndex, type NameMatch, type Snap } from './snap';
import type { Seen } from './scan-jobs';
import type { StarSign } from './star-look';
import { PictureStreak, ReadPace, changedTiles, detailOf, onlyShifted, type Picture } from './scan-watch';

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
  /** SCAN-183 (b): looks closer at the spot right after its number, in the frame it was read from. Missing: nothing to look at. */
  readonly look?: () => StarSign;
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
  /** SCAN-187 (a): the promo mark was read after its number (only looked for with `promoTick` on). */
  readonly promo?: true;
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
  /** SCAN-112 (h): a late read's lock: when its frame was taken. */
  readonly frameAt?: number;
  /** The same: the last card was laid on it since, and stays the last card, and the one in view. */
  readonly covered?: true;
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
  /** SCAN-178 (b): the printings of the one code it asks about; after a choice or a Skip all of them are the card in view. */
  readonly shared?: readonly ScanPrinting[];
}

/** The status the screen shows while nothing locks (SCAN-014, SCAN-029, SCAN-028). */
export type IdleStatus = 'looking' | 'reading' | 'steady' | 'same-card' | 'paused' | 'waiting';

export type Decision =
  | { readonly kind: 'idle'; readonly status: IdleStatus }
  | { readonly kind: 'lock'; readonly lock: Lock }
  | { readonly kind: 'picker'; readonly picker: PickerRequest }
  /** SCAN-183: the loop looks once more and answers with `looked`, before `look.until`. */
  | { readonly kind: 'look'; readonly look: StarLook }
  /** SCAN-186 (b): the card just added is the `a` print `to`, not the plain print `from`: one copy moves, nothing is added. */
  | { readonly kind: 'corrected'; readonly from: ScanPrinting; readonly to: ScanPrinting };

/** SCAN-052: the reason lines (SPEC-020's words). */
export const PICKER_REASONS = {
  confirmOther: (card: string) => `The name didn't match (name looks like ${card})`,
  confirmNone: "The name didn't match (name not found)",
  name: "Read by name only (the code wasn't readable). Tap the right printing.",
  partial: (code: string) => `Only part of the code was readable (${code}). Tap the right card.`,
  /** SCAN-052 (e) (0.6.4, H-1710, Open question 34 (h), *default, proposed*). */
  lowConfidence: (code: string) => `Read with low confidence (${code}). Tap the right card.`,
  /** SCAN-178 (b) (*default, proposed*). */
  shared: (code: string) => `Two cards have this code (${code}). Tap the right one.`,
  /** SCAN-184 (b) (RJ Q78): `code` is the plain print's, as printed. */
  star: (code: string) => `A * was seen (${code.replace(/(?=\/)|$/, '*')}), but the app knows no signed card for it. Tap the right card.`,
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
  const wrong = [...printingsRead(snap), ...(snap.star ? [snap.star.plain] : [])].find((p) => p.landscape !== ORIENTATIONS[o].landscape);
  if (wrong) return { ...snap, printing: null, shared: undefined, star: undefined, reason: `orientation mismatch (${wrong.code} read ${o})` };
  return snap;
}

/**
 * SCAN-152: `snapFor` for a pile: when the nearest code is one scanned earlier (`old`: its line may peek out from under the card
 * on top), the other lines are looked at on their own first.
 */
export function snapOnTop(text: string, o: Orientation, index: CodeIndex, old: (p: ScanPrinting) => boolean, held: (p: ScanPrinting) => boolean = () => false): Snap {
  const snap = snapFor(text, o, index);
  const isOld = (s: Snap) => printingsRead(s).some(old);
  if (!isOld(snap)) return snap;
  const rest = text.split('\n').filter((line) => !isOld(snapFor(line, o, index)));
  const other = snapFor(rest.join('\n'), o, index);
  if (printingsRead(other).length && !other.partial && !isOld(other)) return other;
  // Only codes of the pile: the held card's own, if it is one of them.
  const lines = text.split('\n').map((line) => snapFor(line, o, index));
  const isHeld = (s: Snap) => printingsRead(s).some(held);
  const own = lines.find((x) => !x.partial && isHeld(x));
  if (!own) return snap;
  // H-1607 (SCAN-025, SCAN-152 "A, B, A"): another pile card's full code beside it may be the card laid back on top. It stays a
  // candidate, so that card's own name can still add it by code and name; alone it adds nothing.
  const others = lines.filter((x) => x !== own && !x.partial && !isHeld(x)).flatMap((x) => printingsRead(x).map((printing) => ({ printing, dist: x.dist ?? 0 })));
  return others.length ? { ...own, top: [...own.top, ...others] } : own;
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
    [...matches.filter((m) => m.card.name !== best.name && m.score >= SCAN_TUNING.nameOption).map((m) => m.card.printings), nearestOf(snapTop)],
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

interface Recent {
  readonly read: CodeRead | null;
}

/** A lock before its moment and its evidence are set. */
type LockDraft = Omit<Lock, 'at' | 'evidence'> & {
  readonly evidence?: LockEvidence;
  /** SCAN-183: the closer look found its star. */
  readonly byLook?: boolean;
  /** SCAN-186 (H-1918): a late read's: the picture of its frame. It stays in here. */
  readonly pic?: Picture | null;
};

/** SCAN-183: a plain print a lock rule is about to add, while the loop looks once more at the spot after its number. */
export interface StarLook {
  readonly lock: LockDraft;
  /** The read that named the print. */
  readonly read: CodeRead;
  /** SCAN-183 (d): with no answer by then it is added. */
  readonly until: number;
}

/** A code with a plain number: no letter, no star, no rune, token or special. */
const isPlain = (code: string): boolean => /-\d+(\/|$)/.test(code);

/** The code of an `a` print. */
const isAltArt = (code: string): boolean => /-\d+a(\/|$)/i.test(code);

/** SCAN-112 (c): what a swap reached during the pause; it fires when the pause ends. */
type Pending = { readonly kind: 'lock'; readonly lock: LockDraft } | { readonly kind: 'picker'; readonly picker: PickerRequest };

/** SCAN-111: what one picture check saw. */
export type PictureEvent = 'another' | null;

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
  /** SCAN-158 (b): the last card may still be the one on top: it is no second copy (until it was taken away, or "Scan anyway"). */
  private remembered = false;
  /** SCAN-154: the 3 s of the last add: no notice before they are over, whatever ended the countdown. */
  private noticeFrom = -Infinity;
  /** SCAN-154: nothing moved since the last card was added, skipped or chosen. */
  private still = false;
  /**
   * H-1607 (SCAN-028): the last cards when a picker opened over them as they lay unmoved; a Skip keeps them the last cards too, so
   * the card still lying there is not new. Null when the picker opened over nothing that lay still.
   */
  private askedOver: { readonly ids: ReadonlySet<string>; readonly names: ReadonlySet<string> } | null = null;
  /** SCAN-153: what is known of the box now was read from frames since then (zero, a move, a resume). */
  private lookFrom = -Infinity;
  /** When the last card's own code was read in a frame since `lookFrom`. */
  private ownCodeAt = -Infinity;
  /**
   * SCAN-025, SCAN-158 (b): another print of the last card was read there since the last movement, and by which filters; a filter that
   * then reads the last card's own code (surely, if the other print was read surely) is taken out again. One filter often misses a
   * small `a` or `*`, so the other one's word counts.
   */
  private twin: { readonly p: ScanPrinting; readonly filters: ReadonlySet<Filter>; readonly reads: number; readonly read: CodeRead; readonly sure: boolean } | null = null;
  /** SCAN-151: the last card's own name was read and nothing moved since (nor was it zero): another code alone may be a misread. */
  private named = false;
  /** SCAN-158 (b): another code read surely, not the last card's since: the filters that read it so, and how often. */
  private near: { readonly id: string; readonly filters: ReadonlySet<Filter>; readonly reads: number } | null = null;
  /** Where a code was last read that settled nothing (the pile's, or one near the last card's): its name is looked for there. */
  private heard: Seen | null = null;
  /** H-1604: the card that code and name agree on while its printing is open (its plain code), and since when. */
  private known: { readonly plain: string; readonly since: number } | null = null;
  /** When the current stretch of sharp frames without a lock began (null = none). */
  private noLockSince: number | null = null;
  private softSince: number | null = null;
  private softFrames = 0;
  /** Until this time frames say nothing (the guide box just moved). */
  private gapHoldUntil = -Infinity;
  /**
   * H-1254: evidence is dropped when the card changes or leaves, on a lock and on a picker choice; a read of a frame taken
   * before that moment that finishes later (reads take up to 1.5 s on a phone) is not evidence any more.
   */
  private evidenceFloor = -Infinity;
  private pauseUntil = 0;
  private lastLockAt = 0;
  /** SCAN-031: the orientation that last locked is tried first. */
  lastOrient: Orientation = 'up';
  /** SCAN-150, SCAN-154: the last card was positively read since `lookFrom`: the light pace, and the notice. */
  private held = false;
  private heldAt = -Infinity;
  private checkAt = -Infinity;
  private checkKind: 'name' | 'band' = 'name';
  private ownSeen = false;
  private otherSeen = false;
  /** SCAN-111: the picture of the frame the held card was read from. */
  private ref: Picture | null = null;
  /** SCAN-150: the frame before, and movement: the reads wait until the picture stands still (SCAN-155), at most `settleMs`. */
  private lastPic: Picture | null = null;
  private lastPicAt = -Infinity;
  private movingSince: number | null = null;
  /** SCAN-186 (H-1918): a card was added during that movement: the picture of the frame it was read from (null: not known). */
  private addedMoving: { readonly pic: Picture | null } | null = null;
  /** Since when the picture has stood still. */
  private stillSince: number | null = null;
  /** Tiles changed from frame to frame lately: what a hand holding the phone does by itself. */
  private steps: number[] = [];
  /** When movement started the reads again, or the phone shook, lately; and a movement that had to wait (never dropped). */
  private moves: number[] = [];
  private moveDue = false;
  /** SCAN-112 (c), (d): a lock or picker reached in the pause, its picture, and the decision it fired. */
  private pending: Pending | null = null;
  private pendingRef: Picture | null = null;
  private fired: Decision | null = null;
  /** SCAN-183: the closer look that is running. */
  private starLook: StarLook | null = null;
  /** SCAN-183: the look found the last card's star: until something moves, reads of its plain number only miss it again. */
  private missed = false;
  /**
   * SCAN-186: a read added the last card and its picture was watched ever since. Not after a pause, a menu, a choice or a move of the
   * guide box: another card may have been laid there unseen (`unmoved` does not say so).
   */
  private watched = false;
  /**
   * H-1911: when something last moved, or may have moved unseen; and what that was when the last card was added: it lies there since.
   */
  private stirredAt = -Infinity;
  private laidAt = -Infinity;
  /** When the last card was added, skipped or chosen. */
  private addedAt = -Infinity;
  /** SCAN-186 (b): the plain print a read just added, as long as its row is as that read left it. */
  private justRead: ScanPrinting | null = null;
  /** SCAN-152: the cards scanned lately, newest last: their codes may peek out of the pile, so they count only with their name. */
  private pile: ScanPrinting[] = [];
  /** SCAN-112 (h) (H-1914): when each card of the pile that a read added was read (a late read: its frame). */
  private readonly readAt = new Map<string, number>();
  /** The same: when something moved lately, or may have moved unseen. */
  private stirs: { readonly from: number; readonly to: number }[] = [];
  /** SCAN-153: reads of the last card's own code without any name. */
  /** SCAN-152: sure reads of the code of one lower card of the pile, without its name. */
  private lower: { readonly id: string; readonly reads: number } | null = null;
  /** SCAN-156: soft frames in a row that show no card. */
  private readonly empty = new PictureStreak();
  /** The time of the tick being handled. */
  private clock = 0;
  private readonly another = new PictureStreak();
  /** SCAN-167: since when the same-card message shows (null: it does not); its 2 s end in an extra copy. */
  private extraFrom: number | null = null;
  /** SCAN-171: the extra copies added in a row with no movement, and the picture of when the last one was. */
  private extras = 0;
  private extraPic: Picture | null = null;
  private readonly stirred = new PictureStreak();
  /** SCAN-113: burst, then rest; the picture when the rest began. */
  readonly pace: ReadPace;
  private restRef: Picture | null = null;
  private lastStart = -Infinity;

  constructor(
    private readonly printingsOf: (cardKey: string) => readonly ScanPrinting[],
    private readonly t = SCAN_TUNING,
  ) {
    this.pace = new ReadPace(t);
  }

  /** SCAN-150: the last card was positively read and nothing changed since: only its light checks run. */
  get isHeld(): boolean {
    return this.held;
  }

  /** SCAN-112 (c): a lock or picker is waiting for the end of the pause. */
  get isPending(): boolean {
    return this.pending !== null;
  }

  /** SCAN-183: a closer look is running: no other read starts, and none decides. */
  get looking(): StarLook | null {
    return this.starLook;
  }

  /** SCAN-154: the last card lies as it did when it was added, skipped or removed. */
  get unmoved(): boolean {
    return this.remembered && this.still;
  }

  /** Reads count (scanning, or the countdown's light scan). */
  readsCount(): boolean {
    return this.phase === 'scanning' || this.phase === 'paused';
  }

  /** SCAN-158: a read of an unknown card may start now: nothing held, nothing waiting for the pause, the picture still. */
  readsAllowed(): boolean {
    return this.readsCount() && !this.held && !this.pending && !this.starLook && this.movingSince === null;
  }

  /** SCAN-114, SCAN-150: the picture is watched for movement whenever something may be scanned, also while reads run. */
  needsPicture(): boolean {
    return this.readsCount();
  }

  /**
   * How many reads may start now, with `free` workers free and `busy` reads that still count running: both workers (SCAN-113
   * (a)), one in the rest (SCAN-113 (c)), and one at a time in the countdown (SCAN-158 (a)) until its last `earlyScanMs`, when
   * the full scan starts (RJ Q53). A card it reads is added at zero, not before (the lock waits, SCAN-112 (c)).
   */
  readSlots(now: number, free: number, busy: number): number {
    if (!this.readsAllowed()) return 0;
    if (this.phase === 'paused') {
      if (this.pauseLeft(now) <= this.t.earlyScanMs) return free;
      return free > 0 && busy === 0 && now - this.lastStart >= this.t.held.everyMs ? 1 : 0;
    }
    return this.pace.slots(now, free, busy);
  }

  /** A read started. */
  readStarted(now: number): void {
    this.lastStart = now;
    this.pace.started(now);
  }

  /** The status while nothing locks: the notice only for a card positively read, by its name (SCAN-154): its code alone may be an edge. */
  heldStatus(now = this.clock): IdleStatus {
    if (this.phase === 'paused') return 'paused';
    if (this.starLook) return 'reading';
    return this.extraFrom !== null || (this.held && now >= this.noticeFrom) ? 'same-card' : 'looking';
  }

  /** SCAN-171 (a): how many extra copies were added in a row with no movement; `extrasFull`: enough for the pause. */
  get extraCopies(): number {
    return this.extras;
  }

  get extrasFull(): boolean {
    return this.extras >= this.t.extraCopiesMax;
  }

  /**
   * SCAN-167, SCAN-171 (a): the same-card message is to show. `starts`: its 2 s start now; `runs`: they run already; `pause`:
   * enough copies were added with no movement, scanning pauses instead; `wait`: a move still has to be acted on (`moveDue`).
   */
  extraCopy(now: number): 'starts' | 'runs' | 'pause' | 'wait' {
    if (this.extraFrom !== null) return 'runs';
    if (this.phase !== 'scanning' || this.moveDue) return 'wait';
    if (this.extrasFull) return 'pause';
    this.extraFrom = now;
    return 'starts';
  }

  /** SCAN-168 (a), SCAN-170 (c): the 2 s are over, and the last look was sharp. */
  extraDue(now: number): boolean {
    return this.phase === 'scanning' && this.extraFrom !== null && this.softFrames === 0 && now - this.extraFrom >= this.t.extraCopyMs;
  }

  /** SCAN-170 (d): the user is there (a sheet, a menu, a pause, the last row removed): no copy, and the count is 0. */
  stopExtra(): void {
    this.extraFrom = null;
    this.extras = 0;
  }

  /** SCAN-171 (c): the user changed a row of the card: the count is 0, a running 2 s goes on. */
  resetExtras(): void {
    this.extras = 0;
    this.justRead = null;
  }

  /**
   * SCAN-168: the extra copy was added: the 3 s run as after a lock, and the card in view stays the last card. No name check
   * follows, and one still running asks nothing (SCAN-027).
   */
  extraAdded(now: number): void {
    const extras = this.extras + 1;
    this.justRead = null;
    this.clock = now;
    this.lastLockAt = now;
    this.startPause(now);
    this.extras = extras;
    this.extraPic = this.lastPic;
    this.stirred.reset();
  }

  /** SCAN-152: a card scanned earlier in this pile. */
  readonly inPile = (p: ScanPrinting): boolean => this.pile.some((x) => x.printingId === p.printingId);

  /** SCAN-158 (b): the card added last, as long as it may still be on top. */
  readonly isLast = (p: ScanPrinting): boolean => this.remembered && this.lastAdded.has(p.printingId);

  /** The same of its name. */
  isLastName(name: string): boolean {
    return this.remembered && this.lastAddedName.has(name);
  }

  private lastCards(): ScanPrinting[] {
    return this.pile.filter((p) => this.lastAdded.has(p.printingId));
  }

  /** The last card has another print (an alt art, a signed or a reprinted one): its name does not say which lies there. */
  private lastHasPrints(): boolean {
    return this.lastCards().some((p) => this.printingsOf(p.cardKey).length > 1);
  }

  private addToPile(p: ScanPrinting): void {
    this.setPile([...this.pile.filter((x) => x.printingId !== p.printingId), p].slice(-this.t.held.pile));
  }

  private setPile(pile: ScanPrinting[]): void {
    this.pile = pile;
    for (const id of this.readAt.keys()) if (!pile.some((p) => p.printingId === id)) this.readAt.delete(id);
  }

  /** SCAN-150: a light check of the held card may start now. They slow down, but never stop while it is held. */
  checkDue(now: number): boolean {
    return this.held && now >= this.checkAt;
  }

  /** SCAN-150: which read the next check is: its name, else its code; both in turn when another print shares the name. */
  nextCheck(): 'name' | 'band' {
    return this.checkKind === 'name' && this.lastHasPrints() ? 'band' : 'name';
  }

  /** SCAN-150: a check started; `checkDone` sets the next one's time (or it counts as stuck). */
  checkStarted(now: number, kind: 'name' | 'band' = 'name'): void {
    this.ownSeen = false;
    this.otherSeen = false;
    this.checkKind = kind;
    this.checkAt = now + this.t.readTimeoutMs;
  }

  /**
   * SCAN-150: a check ended. It read the held card: the next at its pace. It missed it: full speed again. A code check that
   * found nothing says nothing while the name is what holds it.
   */
  checkDone(now: number): void {
    if (!this.held) return;
    const h = this.t.held;
    const quiet = this.checkKind === 'band' && !this.otherSeen;
    if (!this.ownSeen && !quiet) return this.lookBeside(now, true);
    this.checkAt = now + (now - this.heldAt < h.slowAfterMs ? h.everyMs : h.slowMs);
  }

  /** SCAN-155: where the card on top was read by a read that did not settle it yet. */
  seen(): Seen | null {
    for (let i = this.recent.length - 1; i >= 0; i--) {
      const r = this.recent[i].read;
      // Not from part of a code, or a far one: rules text reads like those in any direction.
      if (r && printingsRead(r.snap).length && !r.snap.partial && (r.snap.dist ?? Infinity) <= 1) return { o: r.orient, bin: r.bin };
    }
    for (let i = this.evidence.length - 1; i >= 0; i--) {
      const e = this.evidence[i];
      if (e.kind === 'name' && (e.names[0]?.score ?? 0) >= this.t.nameStrong) return { o: e.orient, bin: 'adapt' };
    }
    return this.heard;
  }

  /**
   * SCAN-111, SCAN-112, SCAN-113, SCAN-150: one picture check on a sharp frame (soft frames go to `handle`). `another`:
   * something moved or another picture is there: reads running now count for nothing, and the next ones start from the
   * beginning once the picture stands still.
   */
  picture(pic: Picture, now: number): PictureEvent {
    if (!this.readsCount()) return null;
    this.softSince = null;
    this.softFrames = 0;
    this.empty.reset();
    const before = this.lastPic;
    const beforeAt = this.lastPicAt;
    this.lastPic = pic;
    this.lastPicAt = now;
    if (now < this.gapHoldUntil) {
      // SCAN-028 (H-1272): the guide box moved, so the band did: the pictures are taken again once it has settled.
      if (this.held) this.ref = pic;
      if (this.pending || this.starLook) this.pendingRef = pic;
      if (this.pace.resting) this.restRef = pic;
      this.another.reset();
      return null;
    }
    const h = this.t.held;
    const o = this.t.picture;
    const jitter = this.jitter();
    const step = before ? changedTiles(before, pic) : 0;
    this.steps = [...this.steps, step].slice(-o.jitterOver);
    if (this.extras) {
      // SCAN-171 (c), (d): seen on every look, also while the reads wait for their turn (`moveDue`) and in the countdown.
      const least = jitter + o.resetTiles;
      const other = this.stirred.see(changedTiles((this.extraPic ??= pic), pic) >= least);
      if (other || step >= least) this.extras = 0;
    }
    if (this.movingSince !== null) {
      if (step > jitter + 1) this.stillSince = null;
      else this.stillSince ??= beforeAt;
      if ((this.stillSince === null || now - this.stillSince < h.stillMs) && now - this.movingSince < h.settleMs) return null;
      const end = this.stillSince ?? now;
      this.stirredAt = Math.max(this.stirredAt, end);
      this.disturbed(this.movingSince, end);
      // SCAN-186 (d) (H-1918): a card was added meanwhile, and the picture is not the one it was read from: a card was laid on it.
      const from = this.addedMoving?.pic;
      if (this.addedMoving && !(from && onlyShifted(from, pic))) this.still = false;
      this.endMovement();
      if (!this.pending) this.look(now);
    } else if (before && step >= jitter + o.otherTiles && this.mayShake() && onlyShifted(before, pic)) {
      this.shaken(now);
      return null;
    } else if (step >= jitter + o.otherTiles || this.moveDue) {
      if (this.mayMove(now)) return this.moved(now);
      // It waits to be acted on, but it did move (H-1915).
      if (!this.moveDue || step > jitter + 1) this.stir(now);
      this.moveDue = true;
      if (this.held || this.extraFrom !== null) {
        this.look(now);
        return 'another';
      }
    }
    const ref = this.held || this.extraFrom !== null ? (this.ref ??= pic) : this.pending || this.starLook ? (this.pendingRef ??= pic) : this.pace.resting ? (this.restRef ??= pic) : null;
    if (!ref) return null;
    const changed = changedTiles(ref, pic);
    if (this.held && changed >= jitter + h.stirTiles) this.checkAt = Math.min(this.checkAt, now);
    if (!this.another.see(changed >= jitter + o.otherTiles)) return null;
    // SCAN-183 (g); in the countdown SCAN-112 (d): a waiting decision was about the picture before.
    this.fired = this.endLook(now) ?? this.fired;
    this.pending = null;
    this.pendingRef = null;
    this.stir(now);
    this.look(now);
    return 'another';
  }

  private jitter(): number {
    const { jitterOver, jitterMax } = this.t.picture;
    if (this.steps.length < jitterOver) return 0;
    return Math.min(jitterMax, [...this.steps].sort((a, b) => a - b)[jitterOver >> 1]);
  }

  /**
   * SCAN-150: a limit on how often movement starts the reads again, so a phone that never rests still gets to read. It only
   * delays: a move past the limit is acted on as soon as the oldest one is `movesMs` ago.
   */
  private mayMove(now: number): boolean {
    this.moves = this.moves.filter((t) => now - t < this.t.held.movesMs);
    return this.moves.length < this.t.held.movesMax;
  }

  /** SCAN-150, SCAN-158 (a): a hand, or a card being laid: reads of the old frame count for nothing. */
  private moved(now: number): PictureEvent {
    if (this.phase === 'scanning') this.fired = this.endLook(now) ?? this.fired; // SCAN-183 (g)
    this.moves.push(now);
    this.moveDue = false;
    this.stir(now);
    this.movingSince = now;
    this.addedMoving = null;
    this.stillSince = null;
    if (!this.pending) this.look(now);
    return 'another';
  }

  /** The movement is over, or nothing is known of it any more. */
  private endMovement(): void {
    this.movingSince = null;
    this.addedMoving = null;
  }

  /** SCAN-150 (i) (H-1919): a card is being read; nothing is held, waiting, looked at or counting down, and no movement waits its turn. */
  private mayShake(): boolean {
    return this.phase === 'scanning' && !this.held && !this.pending && !this.starLook && this.extraFrom === null && !this.moveDue;
  }

  /**
   * SCAN-150 (iii), (iv) (H-1919): the phone shook: the reads that run and what was read go on. The last card no longer lies unmoved
   * (SCAN-186): its twin may have been laid on it. The rest goes on too, from a new picture (SCAN-113). It takes one of the
   * `movesMax` moves while one is free: else every larger shake between the small ones would drop the reads.
   */
  private shaken(now: number): void {
    if (this.mayMove(now)) this.moves.push(now);
    this.still = false;
    this.stirredAt = now;
    this.restRef = null;
    this.another.reset();
  }

  private stir(now: number): void {
    this.still = false;
    this.stirredAt = now;
    this.disturbed(now);
  }

  /** SCAN-186 (H-1915): from `now` to `until` the picture isn't compared: another card may be laid there unseen. */
  private unwatch(now: number, until = now): void {
    this.watched = false;
    this.stirredAt = Math.max(this.stirredAt, until);
    this.disturbed(now, until);
  }

  /**
   * SCAN-112 (h) (H-1914): something moved, or may have, from `from` to `to`. Only what a read still running can ask about is kept; a card
   * read before what is dropped has moved for every read to come, so its time goes too.
   */
  private disturbed(from: number, to = from): void {
    const since = to - 2 * this.t.readTimeoutMs;
    const old = Math.max(...this.stirs.filter((s) => s.to < since).map((s) => s.to));
    for (const [id, at] of this.readAt) if (at < old) this.readAt.delete(id);
    this.stirs = [...this.stirs.filter((s) => s.to >= since), { from, to }];
  }

  /** SCAN-112 (d): the read just decided was of the frame `pic` shows. */
  readFrom(pic: Picture | null): void {
    if (this.pending || this.starLook) this.pendingRef ??= pic;
  }

  /**
   * SCAN-158 (b): whatever lies there now is taken for a new card: nothing is held and nothing is known of it yet. Only the
   * last card and the pile are remembered. `keep`: what was read lately still counts (not as the last card lying there).
   */
  private look(now: number, keep = false): void {
    if (!keep) this.extraFrom = null;
    this.held = false;
    this.ref = null;
    this.lookFrom = now;
    this.ownCodeAt = -Infinity;
    this.lower = null;
    this.noLockSince = now;
    this.restRef = null;
    this.another.reset();
    this.pace.reset();
    this.lastStart = -Infinity;
    if (keep) return;
    this.recent = [];
    this.evidence = [];
    this.evidenceFloor = now;
    this.known = null;
    this.near = null;
    this.twin = null;
    this.named = false;
    this.heard = null;
  }

  /** SCAN-170 (c): the full scan starts (a missed check, a blur) beside the same-card message, whose 2 s and picture stay. */
  private lookBeside(now: number, keep = false): void {
    const { extraFrom, ref } = this;
    this.look(now, keep);
    if (extraFrom === null) return;
    this.extraFrom = extraFrom;
    this.ref = ref;
  }

  /** SCAN-153, SCAN-154: the last card was positively read in a frame since `lookFrom`: nothing is added, the light pace starts. */
  private hold(now: number, pic: Picture | null): Decision {
    this.held = true;
    this.ref = pic;
    this.heldAt = now;
    this.ownSeen = false;
    this.otherSeen = false;
    this.checkAt = now + this.t.held.everyMs;
    this.recent = [];
    this.evidence = [];
    this.near = null;
    this.twin = null;
    this.heard = null;
    this.known = null;
    this.noLockSince = null;
    this.another.reset();
    this.pace.reset();
    return { kind: 'idle', status: this.heldStatus(now) };
  }

  /** SCAN-112 (d), SCAN-115: reads stopped (a hidden page, the camera menu, the review): nothing known of the box stays. */
  interrupted(now: number): void {
    this.unwatch(now);
    this.pace.pause();
    this.lastPic = null;
    const nothing = !this.pending && !this.starLook && !this.held && this.extraFrom === null;
    this.starLook = null; // SCAN-183 (h)
    this.stopExtra();
    if (nothing) return;
    this.pending = null;
    this.pendingRef = null;
    this.look(now);
  }

  /**
   * SCAN-126: scanning is paused by the user (the button or the "Not right?" sheet). The countdown is abandoned, a waiting
   * decision and a pending name check are dropped, and reads in flight count for nothing.
   */
  halt(now: number): void {
    this.unwatch(now);
    this.stopExtra();
    if (this.phase === 'warming' || this.phase === 'picker') return;
    this.phase = 'scanning';
    this.pauseUntil = 0;
    this.starLook = null; // SCAN-183 (h)
    this.pending = null;
    this.pendingRef = null;
    this.fired = null;
    this.lastLockAt = -Infinity;
    this.softSince = null;
    this.endMovement();
    this.lastPic = null;
    this.look(now);
    this.noLockSince = null;
  }

  /** SCAN-127, SCAN-158 (d): scanning goes on at once with a full scan, with no countdown. */
  resume(now: number): void {
    if (this.phase === 'scanning') this.look(now);
  }

  /** SCAN-121 (d): the card in view is now listed as `p` ("Not right?"): its code and name are that card's too. */
  alsoCard(p: ScanPrinting): void {
    this.lastAdded = new Set([...this.lastAdded, p.printingId]);
    this.lastAddedName = new Set([...this.lastAddedName, p.name]);
    this.justRead = null;
  }

  /** SCAN-112 (c): the lock or picker that fired as the pause ended (once). */
  takeFired(): Decision | null {
    const f = this.fired;
    this.fired = null;
    return f;
  }

  /** SCAN-018: everything is ready; scanning starts at once. Reads of frames from before `now` (a camera restart) say nothing (H-1758). */
  start(now = -Infinity): void {
    this.phase = 'scanning';
    this.resetReads();
    this.evidenceFloor = now;
    this.disturbed(now);
  }

  /** SCAN-064 Back: the warm-up runs again; the last card and the pile stay remembered. */
  warmUp(): void {
    this.phase = 'warming';
    this.resetReads();
  }

  private resetReads(): void {
    this.watched = false;
    this.stopExtra();
    this.look(-Infinity);
    this.noLockSince = null;
    this.softSince = null;
    this.lastPic = null;
    this.endMovement();
    this.moveDue = false;
    this.moves = [];
    this.starLook = null;
    this.pending = null;
    this.pendingRef = null;
    this.fired = null;
  }

  /** How long a sharp card has been in view without a lock (SCAN-023, SCAN-155). */
  noLockMs(now: number): number {
    return this.noLockSince === null ? 0 : now - this.noLockSince;
  }

  /** SCAN-030: ms left in the pause (0 outside it). */
  pauseLeft(now: number): number {
    return this.phase === 'paused' ? Math.max(0, this.pauseUntil - now) : 0;
  }

  /**
   * SCAN-030, SCAN-158 (b): ends the pause once it is over; true when it just ended ("Next card"). A lock or picker reached in
   * it fires now, all at once (`takeFired`); else a full scan starts: both workers, frames taken from now on.
   */
  endPauseIfDue(now: number): boolean {
    if (this.phase !== 'paused' || now < this.pauseUntil) return false;
    this.clock = now;
    this.phase = 'scanning';
    const pending = this.pending;
    this.pending = null;
    if (this.starLook) return true; // SCAN-183 (f): it is added when the look ends
    const ref = this.pendingRef;
    this.pendingRef = null;
    // SCAN-186: a decision that waited is compared with the picture it waited on.
    if (pending?.kind === 'lock') this.fired = this.lock({ ...pending.lock, pic: pending.lock.pic ?? ref }, now);
    else if (pending) this.fired = this.picker(pending.picker);
    // The last card still lies on a covered one: the full scan starts for whatever is there, as with nothing waiting.
    if (!pending || (pending.kind === 'lock' && pending.lock.covered)) {
      this.look(now, true);
      this.named = false;
    }
    return true;
  }

  /**
   * SCAN-028 (H-1272, *default, proposed*): the guide box changed size or place: what was read before no longer counts, and for
   * 1.5 s no frame counts as movement or as the card leaving.
   */
  guideMoved(now: number): void {
    this.stopExtra();
    this.gapHoldUntil = now + this.t.layoutSettleMs;
    this.unwatch(now, this.gapHoldUntil);
    this.softSince = null;
    this.endMovement();
    this.lastPic = null;
    this.pendingRef = null;
    this.look(now);
  }

  /** The orientation to read first: the read in progress, else the one that last locked (SCAN-031). */
  preferredOrientation(): Orientation {
    for (let i = this.recent.length - 1; i >= 0; i--) {
      const r = this.recent[i].read;
      if (r && printingsRead(r.snap).length) return r.orient;
    }
    return this.lastOrient;
  }

  /**
   * SCAN-132 "Scan anyway" (RJ 2026-12-15: "It'll force a scan and ignore what the last card scanned was"): the last card is
   * forgotten and a burst starts at once. What is in the box then is scanned as on an empty list: the same card adds one more
   * copy. That lock or choice is the last card again.
   */
  scanAnyway(now: number): void {
    if (this.phase !== 'scanning') return;
    this.stopExtra();
    this.starLook = null;
    this.clock = now;
    this.setPile(this.pile.filter((p) => !this.lastAdded.has(p.printingId)));
    this.lastAdded = new Set();
    this.lastAddedName = new Set();
    this.remembered = false;
    this.lastLockAt = -Infinity;
    this.softSince = null;
    this.endMovement();
    this.look(now);
  }

  /** One tick's reads -> what happens (SCAN-021 to SCAN-030). Nothing happens while warming or in the picker. */
  handle(tick: Tick, now: number): Decision {
    if (this.phase === 'warming' || this.phase === 'picker') return { kind: 'idle', status: 'waiting' };
    this.clock = now;
    if (tick.soft) return this.handleSoft(now, tick.pic ?? null);
    this.softSince = null;
    if (this.pending) return { kind: 'idle', status: 'paused' };
    if (this.starLook) return { kind: 'idle', status: 'reading' };
    this.note(tick, now);
    // SCAN-170 (a): another card was read: no extra copy of the one before.
    if (this.otherSeen) this.extraFrom = null;
    if (this.held) {
      // SCAN-151: the held card's checks add nothing. One that read something else: it is looked at as a new card.
      if (!this.otherSeen) return { kind: 'idle', status: this.heldStatus(now) };
      this.look(now, true);
    }
    this.noLockSince ??= now;
    const decision = this.decide(tick.code && this.weigh(tick.code, now), now);
    if (decision.kind !== 'idle') return decision;
    // SCAN-170 (c): the message stays while a full scan runs beside it.
    return this.phase === 'paused' || this.extraFrom !== null ? { kind: 'idle', status: this.heldStatus(now) } : decision;
  }

  private decide(code: CodeRead | null | undefined, now: number): Decision {
    const looking: Decision = { kind: 'idle', status: 'looking' };
    const reading: Decision = { kind: 'idle', status: 'reading' };
    const same = this.phase === 'scanning' ? this.sameCard(now) : null;
    if (same) return this.hold(now, same.pic);
    const twin = this.twin;
    // SCAN-186 (b): one filter often never sees a small `a`; the other one's word, given twice, is enough for the card lying there.
    const fixed = twin && twin.reads > 1 ? this.corrected(twin.p) : null;
    if (fixed) return fixed;
    // Only one filter sees another print of the last card: no name can tell. The app asks.
    if (twin && twin.reads > 1 && (twin.filters.size < 2 || this.inPile(twin.p)) && this.noLockMs(now) >= this.t.namePickerMs) return this.picker(this.partialPicker(twin.read, now, twin.p));

    const starred = code && this.unknownStar(code, now);
    if (starred) return starred;
    const agree = this.agreement(now);
    if (agree?.settled) return this.add({ printing: agree.p, rule: 'code + name', orient: agree.read.orient, snapTop: agree.read.snap.top, nameCheck: false }, agree.read, now);
    const read = code ?? null;
    const p = read?.snap.printing ?? null;
    if (read && p && !read.snap.partial) {
      // H-1604: the number may be read without its `a` or `*`, though another read of the last 5 s showed it; unless that print is
      // the last card, which may lie under this one.
      const added = this.addedPrint(p, now)?.p;
      const print = added && !this.isLast(added) ? added : p;
      if (this.isLast(print)) {
        // RJ 2026-12-16: its code alone never takes it back; it may peek out from under a new card (SCAN-153, SCAN-154). Nor
        // does it steer the next reads (`seen`): they look for a new card.
        return looking;
      }
      if (this.inPile(print) && !this.isLastName(print.name)) return this.pileCode(read, print, now);
      if (this.doubted(print)) return this.nearCode(read, print, now);
      this.pushRecent(read);
      const rule = this.lockRule(read);
      if (rule) return this.add({ printing: print, rule, orient: read.orient, snapTop: read.snap.top, nameCheck: true }, read, now);
      if (this.lowConfidence(print, now)) return this.picker(this.partialPicker(read, now, print, PICKER_REASONS.lowConfidence(print.code)));
      return reading;
    }
    // SCAN-025 (H-1604): the card is known, its printing is not yet: another read of its code.
    if (agree) return agree.ask ? this.picker(this.partialPicker(agree.read, now, agree.p)) : reading;
    if (read?.snap.shared) return this.sharedCode(read, read.snap.shared, now);
    const named = this.strongName(now);
    // SCAN-155: its code is looked for first.
    if (named && this.noLockMs(now) >= this.t.namePickerMs) return this.picker(this.namePicker(named, now), named.pic);
    // H-1607 (SCAN-028, SCAN-052 (c)): while the card just added lies as it was, a partial code is far likelier a misread of its
    // code (an alt art's small `a` read as a digit, `UNE 132/21`) than another card: no question opens that could add it again.
    // Anything laid on it moves the picture, and a full code read surely still adds another card.
    if (p && read && this.unmoved) return looking;
    if (p && read && !this.inPile(p) && !this.doubted(p)) {
      this.pushRecent(read);
      const n = this.recent.filter((x) => x.read?.snap.printing?.printingId === p.printingId).length;
      if (n >= this.t.readsToLock && this.noLockMs(now) >= this.t.partialPickerMs) return this.picker(this.partialPicker(read, now));
      return reading;
    }
    // A read that found nothing says nothing about the other directions: theirs must not push each other out.
    if (read && read.orient === this.recent.at(-1)?.read?.orient) this.pushRecent(read);
    return looking;
  }

  /**
   * SCAN-153, SCAN-154: a positive read of the last card: its own name in a frame since `lookFrom`. When another print has that
   * name, its own code too; or, where that can't be read, its name for `printWaitMs`. Never with a sign of that other print.
   */
  private sameCard(now: number): { readonly pic: Picture | null } | null {
    const own = this.ownName(now);
    if (!own || this.twin) return null;
    const waited = now - this.lookFrom >= this.t.printWaitMs;
    return this.lastHasPrints() && this.ownCodeAt < this.lookFrom && !waited ? null : { pic: own.pic };
  }

  /** The latest name read since `lookFrom` that is the last card's. */
  private ownName(now: number): NameEvidence | null {
    const reads = this.fresh(now).filter((e): e is NameEvidence => e.kind === 'name' && e.frame >= this.lookFrom && !!e.names[0]);
    return reads.reverse().find((e) => this.isLastName(e.names[0].card.name)) ?? null;
  }

  /**
   * SCAN-158 (b), SCAN-152: a code that is easily a misread of one lying there: one character from the last card's or from one of the
   * pile, whose edge may show (its `a` or `*` left out), or another print's of the last card.
   */
  private like(p: ScanPrinting): boolean {
    const code = plainCode(p.code).toUpperCase();
    return this.isLastName(p.name) || this.pile.some((x) => x !== p && editDistance(plainCode(x.code).toUpperCase(), code) <= 1);
  }

  /** SCAN-151, SCAN-158 (b): the last card may still lie there, and this code be a misread of it. */
  private doubted(p: ScanPrinting): boolean {
    return this.like(p) || (this.remembered && this.named);
  }

  /**
   * SCAN-151, SCAN-158 (b): such a code adds a card only when both filters read it (one filter makes the same mistake again and
   * again): surely, with no read of the last card's own code between, when it is like that one. Only one filter reads it: the
   * app asks after `namePickerMs`.
   */
  private nearCode(read: CodeRead, p: ScanPrinting, now: number): Decision {
    this.heard = { o: read.orient, bin: read.bin };
    const draft = { printing: p, orient: read.orient, snapTop: read.snap.top, nameCheck: true };
    const near = this.near?.id === p.printingId ? this.near : null;
    // Another print of the last card, itself lower in the pile: its edge may show, and its name settles nothing. The app asks.
    if (near && near.filters.size > 1 && !this.inPile(p)) return this.add({ ...draft, rule: 'exact code' }, read, now);
    if (this.twin?.p === p && this.twin.filters.size > 1 && !this.inPile(p)) return this.add({ ...draft, rule: '2 of 3' }, read, now);
    if (!this.like(p)) {
      this.pushRecent(read);
      if (this.agreeing(read)) return this.add({ ...draft, rule: '2 of 3' }, read, now);
    }
    if (near && near.reads >= this.t.held.codeReads && this.noLockMs(now) >= this.t.namePickerMs) return this.picker(this.partialPicker(read, now, p));
    return { kind: 'idle', status: 'reading' };
  }

  /**
   * SCAN-152: a code of the pile without its name: perhaps a lower card's edge, so it never locks. Read surely 3 times, and no
   * name and no lock for 6 s: the app asks (the same card may be on top again). Not while the last card's own code is read too:
   * that one lies on top, and its code alone neither takes it back nor makes it new. No lock added anything, so only a choice adds
   * a copy (H-2100).
   */
  private pileCode(read: CodeRead, p: ScanPrinting, now: number): Decision {
    if (this.sawLower(read, p) && !this.nameRead(now) && this.ownCodeAt < this.lookFrom && this.noLockMs(now) >= this.t.namePickerMs) {
      const options = optionList(p, [nearestOf(read.snap.top)], this.printingsOf);
      return this.picker({ mode: 'confirm', best: p, options, reason: PICKER_REASONS.confirmNone });
    }
    return { kind: 'idle', status: 'looking' };
  }

  /**
   * SCAN-178 (b) (2): a code, or part of one, that is on more than one card, with none of their names read (a name locks as code and
   * name, SCAN-025). It never locks: on 2 of the last 3 reads, 2.5 s after the sharp stretch began, the app asks. Not while the card
   * just added lies unmoved, nor for the last card (a choice or a Skip makes all of them that); one of the pile asks as the pile's
   * own codes do (SCAN-152).
   */
  private sharedCode(read: CodeRead, cards: readonly ScanPrinting[], now: number): Decision {
    const looking: Decision = { kind: 'idle', status: 'looking' };
    if (this.unmoved || cards.some(this.isLast)) return looking;
    const lower = cards.find(this.inPile);
    if (lower) {
      if (!this.sawLower(read, lower) || this.nameRead(now) || this.ownCodeAt >= this.lookFrom || this.noLockMs(now) < this.t.namePickerMs) return looking;
      return this.picker(this.sharedPicker(read, cards, now));
    }
    this.pushRecent(read);
    const n = this.recent.filter((x) => x.read?.snap.shared?.[0] === cards[0]).length;
    if (n >= this.t.readsToLock && this.noLockMs(now) >= this.t.partialPickerMs) return this.picker(this.sharedPicker(read, cards, now));
    return { kind: 'idle', status: 'reading' };
  }

  /** The first of the shared code's printings is the guess, the other cards' come next, then SCAN-051's rule. */
  private sharedPicker(read: CodeRead, cards: readonly ScanPrinting[], now: number): PickerRequest {
    const [best, ...others] = cards;
    const { options } = this.partialPicker(read, now, best);
    const list = [...others, ...options.filter((p) => !others.includes(p))].slice(0, this.t.pickerMaxOptions);
    return { mode: 'partial', best, options: list, reason: PICKER_REASONS.shared(printedCode(best.code)), shared: cards };
  }

  /** Any card's name (or this one) was read in the last 5 s. */
  private nameRead(now: number, name?: string): boolean {
    return this.fresh(now).some((e) => e.kind === 'name' && e.names.some((m) => name === undefined || m.card.name === name));
  }

  /** SCAN-152: counts the sure reads of one lower card's code; true once there are enough. */
  private sawLower(read: CodeRead, p: ScanPrinting): boolean {
    if (!this.sure(read)) return false;
    this.lower = { id: p.printingId, reads: this.lower?.id === p.printingId ? this.lower.reads + 1 : 1 };
    return this.lower.reads >= this.t.held.codeReads;
  }

  /**
   * SCAN-029, SCAN-156: a soft frame keeps what was read. Two in a row over a held card: it is looked at again (a hand, a card
   * being laid). Frames that show no card at all for 0.8 s: it was taken away, so the same card shown again is another copy.
   * SCAN-170 (c): only that stops the same-card message; else it stays, and its copy waits for a sharp look (`extraDue`).
   */
  private handleSoft(now: number, pic: Picture | null): Decision {
    const idle = (): Decision => ({ kind: 'idle', status: this.phase === 'paused' ? 'paused' : this.starLook ? 'reading' : this.extraFrom !== null ? 'same-card' : 'steady' });
    this.pace.pause();
    if (now < this.gapHoldUntil) return idle();
    this.softSince ??= now;
    this.softFrames++;
    this.another.reset();
    if (this.held && this.softFrames >= this.t.picture.checks) {
      if (this.extraFrom === null) this.stir(now);
      this.lookBeside(now);
    }
    const none = !pic || this.empty.see(detailOf(pic) < this.t.emptyBelow);
    if (none && now - this.softSince >= this.t.softGapMs) {
      const added = this.endLook(now); // SCAN-183 (g)
      this.remembered = false;
      this.stir(now);
      this.pending = null;
      this.pendingRef = null;
      this.lastPic = null;
      this.endMovement();
      this.stopExtra();
      this.look(now);
      this.noLockSince = null;
      if (added) return added;
    }
    return idle();
  }

  private pushRecent(read: CodeRead | null): void {
    this.recent.push({ read });
    if (this.recent.length > this.t.readsWindow) this.recent.shift();
  }

  /**
   * SCAN-021, SCAN-022: one read locks when the full code is at distance 0.3 or less and the reader is 60 or more
   * confident in those words; otherwise the same full code on 2 of the last 3 reads made with different filters (0.3.1). A
   * partial read never counts.
   */
  private lockRule(read: CodeRead): LockRule | null {
    if (this.sure(read)) return 'exact code';
    return this.agreeing(read) ? '2 of 3' : null;
  }

  /**
   * SCAN-052 (e) (0.6.4, H-1710; RJ Q60 "option B, add the picker case"): the case SCAN-021, SCAN-022 and SCAN-025 leave open. The
   * full code of `p` at distance 0.3 or less on 2 of the last 3 reads, all of one filter and each below confidence 60, no name read
   * in the last 5 s, and 2.5 s since the sharp stretch began: the app asks, adding nothing until a choice. Not while the card just
   * added lies unmoved (H-1607, SCAN-028 (c) to (e)): a misread of its code is likelier than another card. A skipped guess is the
   * last card (SCAN-028), so it is not asked about again until it has left (Open question 34 (h), *default, proposed*).
   */
  private lowConfidence(p: ScanPrinting, now: number): boolean {
    if (this.unmoved || this.noLockMs(now) < this.t.partialPickerMs || this.nameRead(now)) return false;
    const plain = plainCode(p.code);
    const reads = this.recent.flatMap((x) => (x.read?.snap.printing && !x.read.snap.partial && plainCode(x.read.snap.printing.code) === plain ? [x.read] : []));
    const fits = reads.filter((r) => (r.snap.dist ?? Infinity) <= this.t.exactDist && (r.confidence ?? 0) < this.t.minCodeConfidence);
    return fits.length >= this.t.readsToLock && new Set(fits.map((r) => filterOf(r.bin))).size === 1;
  }

  private agreeing(read: CodeRead): boolean {
    // SCAN-022 (0.3.1, RJ Q23): the agreeing full reads among the last 3 must include both filters; two of one filter
    // never lock, from one frame or from several.
    // H-1604: a card and its `a` or `*` print share their number; `addedPrint` says which of them it is.
    const plain = plainCode(read.snap.printing!.code);
    const agreeing = this.recent.filter((x) => x.read?.snap.printing && plainCode(x.read.snap.printing.code) === plain && !x.read.snap.partial);
    const filters = new Set(agreeing.map((x) => filterOf(x.read!.bin)));
    return agreeing.length >= this.t.readsToLock && filters.size >= 2;
  }

  /**
   * SCAN-112 (h) (0.4.2, RJ Q56 "Suggested is good"): a read of a frame from before the picture changed (the card was covered
   * while a slow read ran). If it is sure (SCAN-021) its card is added, unless it is the last card added or in this pile (the
   * loop also asks the list) or that card misread (`misreadOf`); the frame is gone, so no name check. Else, and while a decision
   * waits, it counts for nothing.
   * `frameAt`: when its frame was taken; `pic`: what the frame shows (SCAN-186).
   */
  lateRead(late: CodeRead, now: number, frameAt = now, pic: Picture | null = null): Decision | null {
    if (!this.readsCount() || this.pending || this.starLook) return null;
    const read = this.weigh(late, now);
    const p = read.snap.printing;
    if (!p || !this.sure(read) || this.isLast(p) || this.inPile(p)) return null;
    // SCAN-183, SCAN-186 (a): nor the plain number of a signed card or an alt art just added: the reader missed its `*` or `a`.
    if (isPlain(p.code) && [this.otherPrint(p), ...this.starPrints(p, read)].some((x) => x && (this.isLast(x) || this.inPile(x)))) return null;
    if (this.misreadOf(p, frameAt)) return null;
    // H-1911: a frame from before the last card was laid there shows another card: that row is not put right by it (SCAN-186 (b)).
    const older = frameAt < this.laidAt;
    if (older) this.justRead = null;
    // Not of a frame from after the add: while the guide box settles, `laidAt` may be later than that.
    const covered = older && frameAt < this.addedAt && this.remembered && this.laidAt < 0;
    return this.add({ printing: p, rule: 'exact code', orient: read.orient, snapTop: read.snap.top, nameCheck: false, frameAt, pic, ...(covered && { covered }) }, read, now, true);
  }

  /**
   * SCAN-112 (h) (H-1914): `p`'s code is one character from that of a pile card a read added, and nothing moved between that read and this
   * frame: the frame shows that card, its code misread. After a movement it may be the next number of a sorted pile, so it counts.
   */
  private misreadOf(p: ScanPrinting, frameAt: number): boolean {
    const code = plainCode(p.code).toUpperCase();
    return this.pile.some((x) => {
      const at = this.readAt.get(x.printingId);
      const d = editDistance(plainCode(x.code).toUpperCase(), code);
      if (at === undefined || d === 0 || d > 1) return false;
      const [from, to] = [Math.min(at, frameAt), Math.max(at, frameAt)];
      return !this.stirs.some((s) => s.to > from && s.from <= to);
    });
  }

  /** SCAN-021: a full code at distance 0.3 or less, read with confidence 60 or more. */
  private sure(read: CodeRead): boolean {
    return !read.snap.partial && (read.snap.dist ?? Infinity) <= this.t.exactDist && (read.confidence ?? 0) >= this.t.minCodeConfidence;
  }

  /** Evidence from one code read, kept 5 s for SCAN-025 (only while scanning). */
  noteCode(made: CodeRead, now: number, frameAt = now): void {
    if (!this.readsCount() || this.pending || this.starLook || frameAt < this.evidenceFloor) return;
    const read = this.weigh(made, now);
    const { printing, shared, partial } = read.snap;
    // SCAN-178 (b): of a code on several cards, the last card's own print or another print of it says the most.
    const p = printing ?? shared?.find(this.isLast) ?? shared?.find((x) => this.isLastName(x.name)) ?? shared?.find(this.inPile) ?? shared?.[0];
    if (p && !partial) this.noteFull(read, p, frameAt);
    const near = read.snap.top
      .filter((x) => x.dist <= this.t.maxDist && x.printing.landscape === ORIENTATIONS[read.orient].landscape)
      .map((x) => ({ p: x.printing, d: x.dist }));
    if (near.length) this.evidence.push({ at: now, frame: frameAt, kind: 'code', codes: near, partial: !!read.snap.partial, read });
  }

  /** What a full code says of the last card: it, another print of it, or another card. */
  private noteFull(read: CodeRead, p: ScanPrinting, frameAt: number): void {
    // Its plain number with one character more ('UNL 1132/219') is the other print's.
    const added = p.code === plainCode(p.code) && hasAddedCharacter(read.snap.parsed, p.code);
    if (this.isLast(p) && !added) {
      this.ownSeen = true;
      if ((read.snap.dist ?? Infinity) > this.t.exactDist) return;
      // Only a sure read of it outweighs a sure read of another code.
      if (this.sure(read)) this.near = null;
      this.ownCodeAt = Math.max(this.ownCodeAt, frameAt);
      this.sawTwin(null, read);
      return;
    }
    if (this.isLast(p)) this.sawTwin(this.otherPrint(p) ?? null, read);
    else if (this.isLastName(p.name) && (read.snap.dist ?? Infinity) <= this.t.exactDist) this.sawTwin(p, read);
    if (!this.inPile(p) || this.isLastName(p.name)) this.otherSeen = true;
    if (!this.sure(read)) return;
    const was = this.near?.id === p.printingId ? this.near : null;
    this.near = { id: p.printingId, filters: new Set([...(was?.filters ?? []), filterOf(read.bin)]), reads: (was?.reads ?? 0) + 1 };
  }

  /** This read showed another print `p` of the last card (null: the last card's own code). */
  private sawTwin(p: ScanPrinting | null, read: CodeRead): void {
    const filter = filterOf(read.bin);
    const was = this.twin;
    const same = was?.p === p ? was : null;
    if (p) this.twin = { p, read, filters: new Set([...(same?.filters ?? []), filter]), reads: (same?.reads ?? 0) + 1, sure: !!same?.sure || this.sure(read) };
    else if (was && (this.sure(read) || !was.sure)) {
      const filters = new Set([...was.filters].filter((f) => f !== filter));
      this.twin = filters.size ? { ...was, filters } : null;
    }
  }

  /** Evidence from one name read (similarity 0.7 or more) of the frame `pic` shows, kept 5 s for SCAN-025 and SCAN-026. */
  noteName(read: NameRead, now: number, frameAt = now, pic: Picture | null = null): void {
    if (!this.readsCount() || this.pending || this.starLook || frameAt < this.evidenceFloor) return;
    const names = read.matches.filter((m) => m.score >= this.t.nameEvidence);
    if (names[0] && this.isLastName(names[0].card.name)) this.ownSeen = this.named = true;
    else if ((names[0]?.score ?? 0) >= this.t.nameStrong) this.otherSeen = true;
    const near = read.matches.filter((m) => m.score >= this.t.nameOption);
    if (near.length) this.evidence.push({ at: now, frame: frameAt, kind: 'name', names, near, pic, orient: read.orient ?? 'up' });
  }

  private note(tick: Exclude<Tick, { soft: true }>, now: number): void {
    for (const read of tick.codes ?? (tick.code ? [tick.code] : [])) this.noteCode(read, now);
    for (const n of tick.names ?? []) this.noteName(n, now);
  }

  private fresh(now: number): Evidence[] {
    this.evidence = this.evidence.filter((e) => now - e.at <= this.t.evidenceMs);
    return this.evidence;
  }

  /**
   * SCAN-025: a code candidate (even partial, low confidence or not the nearest) whose card's name matches a name read
   * from the last 5 s. Closest code first, then the better name. The last card's name is passed
   * over: it may still lie there (`sameCard`), and says nothing about another print of it (`nearCode`).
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
    for (const e of ev) {
      if (e.kind !== 'name') continue;
      // SCAN-186 (c): a name that fits the last card nearly as well says nothing ('er of the Sands': Butcher 0.71, Curator 0.65).
      const own = Math.max(0, ...e.near.filter((m) => this.isLastName(m.card.name)).map((m) => m.score));
      for (const m of e.names) if (!own || m.score >= own + this.t.nameLead) names.set(m.card.name, Math.max(names.get(m.card.name) ?? 0, m.score));
    }
    if (!names.size) return null;
    let best: { key: number; p: ScanPrinting; d: number; read: CodeRead } | null = null;
    for (const e of ev) {
      if (e.kind !== 'code') continue;
      for (const c of e.codes) {
        const s = names.get(c.p.name);
        if (s == null || this.isLastName(c.p.name)) continue;
        // SCAN-185: a read with a star says nothing for another number, whatever the name.
        const star = e.read.snap.star;
        if (star && !star.taken && plainCode(star.plain.code) !== plainCode(c.p.code)) continue;
        const key = c.d - s;
        // SCAN-178 (c): of its printings equally near, Riot's before a stand-in.
        const better = !best || (Math.abs(key - best.key) < 0.001 && c.p.standIn !== best.p.standIn ? best.p.standIn : key < best.key);
        if (better) best = { key, p: c.p, d: c.d, read: e.read };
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
      if (e.kind === 'name' && (e.names[0]?.score ?? 0) >= this.t.nameStrong && !this.isLastName(e.names[0].card.name)) return e;
    }
    return null;
  }

  /** SCAN-052 (b): the card's printings (Riot's first), then other names that matched, then code candidates seen. */
  private namePicker(named: NameEvidence, now: number): PickerRequest {
    const card = named.names[0].card;
    const best = card.printings.find((p) => !p.standIn) ?? card.printings[0];
    const codes = this.fresh(now).flatMap((e) => (e.kind === 'code' ? e.codes.map((c) => c.p) : []));
    const others = named.names.slice(1).filter((m) => m.score >= this.t.nameOption).map((m) => m.card.printings);
    return { mode: 'name', best, options: optionList(best, [...others, codes], this.printingsOf), reason: PICKER_REASONS.name };
  }

  /**
   * SCAN-052 (c): the card it most likely is, its printings, the other cards whose codes start the same way, and names read. The
   * sheet of SCAN-052 (d) and (e) too, with their own reason (`reason`).
   */
  private partialPicker(read: CodeRead, now: number, best = read.snap.printing!, reason?: string): PickerRequest {
    const near = nearestOf(read.snap.top.filter((t) => t.dist <= this.t.maxDist));
    const names = this.fresh(now).flatMap((e) => (e.kind === 'name' ? e.names.map((m) => m.card.printings) : []));
    const options = optionList(best, [near, ...near.map((p) => this.printingsOf(p.cardKey)), ...names], this.printingsOf);
    return { mode: 'partial', best, options, reason: reason ?? PICKER_REASONS.partial(printedCode(read.snap.parsed?.code ?? best.code)) };
  }

  /** `pic`: of the frame that asks (null: the read being decided, `readFrom`). */
  private picker(picker: PickerRequest, pic: Picture | null = null): Decision {
    // SCAN-112 (g): reached in the pause, it opens when the pause ends.
    if (this.phase === 'paused') return this.wait({ kind: 'picker', picker }, pic);
    this.phase = 'picker';
    this.askedOver = this.unmoved ? { ids: this.lastAdded, names: this.lastAddedName } : null;
    this.pace.reset();
    return { kind: 'picker', picker };
  }

  /** SCAN-112 (c): a decision reached in the pause waits for its end; the reads stop meanwhile. */
  private wait(p: Pending, pic: Picture | null = null): Decision {
    this.pending = p;
    this.pendingRef = pic;
    this.another.reset();
    return { kind: 'idle', status: 'paused' };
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
    // The mark changes no match: it is looked for in the text already read, once the card is decided.
    const promo = this.t.promoTick && this.fresh(now).some((e) => e.kind === 'code' && e.read.snap.printing === l.printing && showsPromo(e.read.raw, l.printing.code));
    return { sure: l.rule === 'exact code', names, codes, ...(promo && { promo }) };
  }

  /** SCAN-184 (a): the reader saw this read's star surely, or a read of the other filter showed one after the same number. */
  private starClear(read: CodeRead, now: number): boolean {
    const star = read.snap.star;
    if (!star || read.snap.partial) return false;
    return (star.dist <= this.t.exactDist && (read.confidence ?? 0) >= this.t.minCodeConfidence) || this.starTwice(read, now);
  }

  private starTwice(read: CodeRead, now: number): boolean {
    const plain = read.snap.star?.plain;
    return !!plain && this.fresh(now).some((e) => e.kind === 'code' && !e.partial && e.read.snap.star?.plain === plain && filterOf(e.read.bin) !== filterOf(read.bin));
  }

  /** SCAN-186 (a): the alt art of the plain print `p`, when it is the last card and lies unmoved: the reader missed its `a`. */
  private missedA(p: ScanPrinting): ScanPrinting | undefined {
    const other = this.unmoved && this.watched ? this.otherPrint(p) : undefined;
    return other && isAltArt(other.code) && this.isLast(other) ? other : undefined;
  }

  /**
   * SCAN-182: a star read as a bullet counts once it is clearly seen; until then the read is the plain number's. SCAN-183 (e): a
   * read of the last card that misses its star, as the look at its own frame shows, is a read of the last card.
   */
  private weigh(read: CodeRead, now: number): CodeRead {
    const taken = read.snap.star?.taken;
    if (taken && this.starClear(read, now)) return { ...read, snap: taken };
    const p = read.snap.printing;
    if (!p || read.snap.partial || !isPlain(p.code)) return read;
    const altArt = this.missedA(p);
    if (altArt) return { ...read, snap: { ...read.snap, printing: altArt } };
    const last = this.starPrints(p, read).find(this.isLast);
    return last && ((this.missed && this.unmoved) || read.look?.() === 'star') ? { ...read, snap: { ...read.snap, printing: last } } : read;
  }

  /** SCAN-183 (a) (1): the `*` prints of the plain print `p`'s set and number: its own card's, else those `read` found. */
  private starPrints(p: ScanPrinting, read: CodeRead): readonly ScanPrinting[] {
    const own = this.otherPrint(p);
    if (own?.code.includes('*')) return [own];
    return read.snap.printing === p || read.snap.star?.plain === p ? (read.snap.starPrints ?? []) : [];
  }

  /**
   * SCAN-184 (b): this read clearly shows a star, and the app knows no `*` print of its number: it asks, and no lock rule adds the
   * plain print. Not again for the card in view, nor over the card just added as it lies unmoved. Null: the usual rules go on.
   */
  private unknownStar(read: CodeRead, now: number): Decision | null {
    const p = read.snap.star?.plain;
    if (!p || read.snap.star?.taken || !this.starClear(read, now) || this.starPrints(p, read).length) return null;
    if (this.isLast(p) || this.unmoved) return { kind: 'idle', status: 'looking' };
    if (this.inPile(p) && !this.nameRead(now, p.name)) return null; // SCAN-152
    // A code like the last card's needs both filters (SCAN-151).
    if (this.doubted(p) && !this.starTwice(read, now)) return { kind: 'idle', status: 'reading' };
    return this.picker(this.starPicker(p, read, now));
  }

  private starPicker(p: ScanPrinting, read: CodeRead, now: number): PickerRequest {
    return this.partialPicker(read, now, p, PICKER_REASONS.star(printedCode(p.code)));
  }

  /**
   * SCAN-183: every lock rule adds here. A plain print that may be a signed one is looked at first: the look at the frame it was
   * read from answers at once; unsure, the loop looks once more (not for a `late` read, whose card is covered).
   */
  private add(draft: LockDraft, read: CodeRead, now: number, late = false): Decision {
    const p = draft.printing;
    if (!isPlain(p.code)) return this.lock(draft, now);
    const prints = this.starPrints(p, read);
    // SCAN-184 (c): a star clearly seen in the last 5 s, unless the signed card may lie under this one.
    const reads = [read, ...this.fresh(now).flatMap((e) => (e.kind === 'code' ? [e.read] : []))];
    const clear = !prints.some(this.isLast) && reads.some((r) => r.snap.star?.plain === p && this.starClear(r, now));
    if (!clear && !prints.length && !aboveSize(p.code)) return this.lock(draft, now);
    const sign = clear ? 'star' : (read.look?.() ?? 'unsure');
    if (sign === 'star') return this.signed(draft, read, now);
    if (sign === 'none' || late) return this.lock(draft, now);
    const lock = { ...draft, evidence: draft.evidence ?? this.evidenceOf(draft, now) };
    this.extraFrom = null;
    // SCAN-183 (f): in the countdown the plain print waits meanwhile, as any decision does.
    if (this.phase === 'paused') this.wait({ kind: 'lock', lock });
    else this.pendingRef = null;
    this.starLook = { lock, read, until: now + this.t.starLookMs };
    return { kind: 'look', look: this.starLook };
  }

  /** SCAN-183 (c), SCAN-184: `draft`'s plain print has a star: its `*` print is added; none known: the app asks. */
  private signed(draft: LockDraft, read: CodeRead, now: number): Decision {
    const looking: Decision = { kind: 'idle', status: this.phase === 'paused' ? 'paused' : 'looking' };
    const p = draft.printing;
    const prints = this.starPrints(p, read);
    const [print] = prints;
    if (!print) return this.unmoved && draft.rule !== 'code + name' ? looking : this.picker(this.starPicker(p, read, now));
    if (this.isLast(print)) {
      // The last card itself, its star missed by the reads.
      this.twin = null;
      this.near = null;
      return looking;
    }
    if (this.inPile(print) && !this.nameRead(now, print.name)) return looking; // SCAN-152
    if (prints.length > 1) return this.picker(this.sharedPicker(read, prints, now)); // SCAN-178 (b)
    return this.lock({ ...draft, printing: print, byLook: true }, now);
  }

  /** SCAN-183 (c): this second read shows the star of the card being looked at. */
  showsStar(read: CodeRead, now: number): boolean {
    const p = this.starLook?.lock.printing;
    if (!p || (read.snap.star?.plain ?? read.snap.printing) !== p) return false;
    const literal = !!read.snap.star && !read.snap.star.taken && this.starPrints(p, read).length > 0;
    return literal || this.starClear(read, now) || read.look?.() === 'star';
  }

  /** SCAN-183 (c), (d): the look ended, or its time is up (`found` false): the star's print, or the plain one, right away. */
  looked(found: boolean, now: number): Decision {
    const l = this.starLook;
    if (!l) return { kind: 'idle', status: this.heldStatus(now) };
    this.clock = now;
    this.starLook = null;
    if (!found) return this.phase === 'paused' ? { kind: 'idle', status: 'paused' } : this.lock(l.lock, now);
    const ref = this.pendingRef;
    this.pending = null;
    const decision = this.signed(l.lock, l.read, now);
    if (this.pending) this.pendingRef = ref;
    return decision;
  }

  /**
   * SCAN-183 (g): the card was taken away or swapped during a look: outside the countdown the print already decided is added, with
   * no name check (its frame is gone); in it the decision goes (SCAN-112 (d)).
   */
  private endLook(now: number): Decision | null {
    const l = this.starLook;
    this.starLook = null;
    return l && this.phase === 'scanning' ? this.lock({ ...l.lock, nameCheck: false }, now) : null;
  }

  /**
   * SCAN-186 (b): the card just added by its plain number still lies unmoved, and its code is now read with the `a`: it was the alt
   * art all along. Its row is put right at once, also in the countdown, which goes on; a name check still running asks nothing.
   */
  private corrected(to: ScanPrinting): Decision | null {
    const from = this.justRead;
    if (!from || !this.unmoved || !this.watched || !isAltArt(to.code) || this.otherPrint(from) !== to) return null;
    this.justRead = null;
    const readAt = this.readAt.get(from.printingId);
    this.setPile(this.pile.filter((p) => p !== from));
    this.addToPile(to);
    if (readAt !== undefined) this.readAt.set(to.printingId, readAt);
    this.lastAdded = new Set([to.printingId]);
    this.near = null;
    this.twin = null;
    this.extraFrom = null;
    this.lastLockAt = -Infinity;
    return { kind: 'corrected', from, to };
  }

  /** A lock: the card is the last card; the pause starts (SCAN-030). */
  private lock(draft: LockDraft, now: number): Decision {
    this.clock = now;
    const corrected = this.corrected(draft.printing);
    if (corrected) return corrected;
    const l = { ...draft, evidence: draft.evidence ?? this.evidenceOf(draft, now) };
    if (this.phase === 'paused') return this.wait({ kind: 'lock', lock: l });
    const { pic = null, ...rest } = l;
    const lock: Lock = { ...rest, at: now };
    this.addToPile(lock.printing);
    this.readAt.set(lock.printing.printingId, lock.frameAt ?? now);
    if (lock.covered) return { kind: 'lock', lock }; // nothing is new on top: no pause, and all that is known of the last card stays
    this.lastOrient = lock.orient;
    this.lastLockAt = now;
    this.added([lock.printing], now);
    this.missed = !!draft.byLook;
    this.watched = now >= this.gapHoldUntil;
    this.addedMoving = this.movingSince === null ? null : { pic };
    this.justRead = isPlain(lock.printing.code) ? lock.printing : null;
    return { kind: 'lock', lock };
  }

  /** `cards` (one, or the guess and the choice) are the last card now: the 3 s start, and SCAN-158's light scan. */
  private added(cards: readonly ScanPrinting[], now: number): void {
    this.lastAdded = new Set(cards.map((p) => p.printingId));
    this.lastAddedName = new Set(cards.map((p) => p.name));
    this.missed = false;
    this.watched = false;
    this.justRead = null;
    this.startPause(now);
  }

  /** SCAN-030: a card was added (or skipped): it is the last card, and the 3 s start. */
  private startPause(now: number): void {
    this.stopExtra();
    this.remembered = true;
    this.laidAt = this.stirredAt;
    this.addedAt = now;
    this.still = true;
    this.addedMoving = null;
    this.phase = 'paused';
    this.pauseUntil = now + this.t.pauseMs;
    this.noticeFrom = this.pauseUntil;
    this.pending = null;
    this.pendingRef = null;
    this.look(now);
    this.lastStart = now - this.t.held.everyMs + this.t.held.firstMs;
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
    this.starLook = null; // SCAN-183 (h)
    this.askedOver = null;
    return request;
  }

  /**
   * SCAN-053: the picker closed with a choice (a printing) or none (Skip, None of these left without a result). The
   * guess and the choice both count as the last card (SCAN-028), and so does a skipped guess, so it is not asked
   * about again (H-1273); the pause starts now.
   */
  chosen(request: PickerRequest, choice: ScanPrinting | null, now: number): void {
    // Skipped by its name: any printing of that card may be the one in view.
    const asked = request.shared ?? [request.best]; // SCAN-178 (b)
    const cards = choice ? [...asked, choice] : request.mode === 'name' ? [request.best, ...this.printingsOf(request.best.cardKey)] : asked;
    this.clock = now;
    if (choice) {
      this.lastLockAt = now;
      this.addToPile(choice);
    }
    const over = this.askedOver;
    this.askedOver = null;
    this.added(cards, now);
    if (request.otherName) this.lastAddedName.add(request.otherName);
    // H-1607 (SCAN-028): skipped over a card that lay unmoved: that card is still there, and still not new.
    if (!choice && over) {
      this.lastAdded = new Set([...this.lastAdded, ...over.ids]);
      this.lastAddedName = new Set([...this.lastAddedName, ...over.names]);
    }
  }
}

