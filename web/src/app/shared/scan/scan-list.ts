/**
 * SPEC-020 SCAN-053, SCAN-060 to SCAN-065 (H-1229): the scan's pending list. Pure: no Angular. The lines are the Search
 * for a card list's lines (`AddListLine`: printing, card, count 1 to 99, SEARCH-065), so the totals, the 99 limit and
 * the import's resolved entries (`listToImport`, IMP-084 (c)) are the shared ones; only the order differs here (the
 * newest line is at the top, SCAN-060). Nothing here writes to the collection (SCAN-065).
 *
 * SCAN-063 (*default, proposed*): the list is also kept in the tab's session storage, per signed-in user, as printing
 * codes and counts only, so a reload does not lose it; it is removed on Discard, on a commit, on sign-out
 * (SPEC-010 SYNC-091, `clearScanLists`) and when the tab closes (session storage's own rule).
 */
import { ADD_LIST_MAX, type AddListLine } from '../import/add-list';
import type { PickerRequest } from './scan-decider';
import type { ScanPrinting } from './scan-catalog';
import type { PrintingId } from '../storage/records';
import { markOf, type MarkKind } from '@shared/marks';

/**
 * SPEC-020 SCAN-161 (a) (H-1641; RJ Q64: "Foiled cards will show as different cards in the list"), SCAN-175 (a) (H-1765): a
 * line is one (printing, mark kind) row: unmarked, foil, promo, or foil and promo; a printing has up to four lines.
 */
export interface ScanLine extends AddListLine {
  readonly foil?: true;
  readonly promo?: true;
}
export type ScanList = readonly ScanLine[];

/** A row's two marks (SCAN-175 (a)). */
export interface RowMarks {
  readonly foil: boolean;
  readonly promo: boolean;
}
interface Card {
  readonly printingId: PrintingId;
  readonly cardKey: string;
}

/** A row's key: the printing id for the unmarked row, `<printingId>~f`, `~p` or `~fp` for a marked one (SCAN-161 (a)). */
export type RowKey = string;
const KIND = /~(f|p|fp)$/;
export const rowKey = (printingId: PrintingId, foil: boolean, promo = false): RowKey => {
  const kind = markOf(foil, promo);
  return kind ? `${printingId}~${kind}` : printingId;
};
export const keyOfLine = (l: Pick<ScanLine, 'printingId' | 'foil' | 'promo'>): RowKey => rowKey(l.printingId, !!l.foil, !!l.promo);
/** The row's mark kind (`@shared/marks`), null for an unmarked row. */
export const keyMark = (key: RowKey): MarkKind | null => (KIND.exec(key)?.[1] as MarkKind | undefined) ?? null;
export const keyFoil = (key: RowKey): boolean => !!keyMark(key)?.includes('f');
export const keyPromo = (key: RowKey): boolean => !!keyMark(key)?.includes('p');
export const keyPrinting = (key: RowKey): PrintingId => key.replace(KIND, '');

const line = (p: Card, foil: boolean, promo: boolean, count: number): ScanLine => ({
  printingId: p.printingId,
  cardKey: p.cardKey,
  count,
  ...(foil ? { foil: true as const } : {}),
  ...(promo ? { promo: true as const } : {}),
});

/** The count of one row (0 when it has no line). */
export function rowCount(list: ScanList, key: RowKey): number {
  return list.find((l) => keyOfLine(l) === key)?.count ?? 0;
}

/** Whether any row of a printing is on the list (SCAN-162 (e): "same card" compares printings, not kinds). */
export const printingListed = (list: ScanList, printingId: PrintingId): boolean => list.some((l) => l.printingId === printingId);

/** SCAN-060 / SCAN-161 (d): one more **unmarked** copy of a printing; a new line goes on top; at 99 the list is unchanged. */
export function addScanned(list: ScanList, p: Card, foil = false, promo = false): ScanList {
  const key = rowKey(p.printingId, foil, promo);
  const at = list.findIndex((l) => keyOfLine(l) === key);
  if (at < 0) return [line(p, foil, promo, 1), ...list];
  if (list[at].count >= ADD_LIST_MAX) return list;
  return list.map((l, i) => (i === at ? { ...l, count: l.count + 1 } : l));
}

/** SCAN-060 "+": one more on an existing row (at 99 unchanged). */
export function stepUp(list: ScanList, key: RowKey): ScanList {
  return list.map((l) => (keyOfLine(l) === key && l.count < ADD_LIST_MAX ? { ...l, count: l.count + 1 } : l));
}

/** SCAN-060 "−": one fewer; never below 1 (− is `aria-disabled` at 1; Remove takes the line). */
export function stepDown(list: ScanList, key: RowKey): ScanList {
  return list.map((l) => (keyOfLine(l) === key && l.count > 1 ? { ...l, count: l.count - 1 } : l));
}

/** One copy fewer on a row; a row at 0 leaves the list (SCAN-120 (e), SCAN-162 (a)). No row: unchanged. */
export function removeOneOf(list: ScanList, key: RowKey): ScanList {
  const at = list.findIndex((l) => keyOfLine(l) === key);
  if (at < 0) return list;
  if (list[at].count <= 1) return list.filter((_, i) => i !== at);
  return list.map((l, i) => (i === at ? { ...l, count: l.count - 1 } : l));
}

/** SCAN-060 Remove / SCAN-161 (b): the row leaves the list, whatever its count; the printing's other row stays. */
export function removeRow(list: ScanList, key: RowKey): ScanList {
  return list.some((l) => keyOfLine(l) === key) ? list.filter((l) => keyOfLine(l) !== key) : list;
}

/** SCAN-061, SCAN-120 (e), SCAN-162 (c) Undo: a removed line (or copy) back at its place with its kind, or its count added to the row it has got since (at most 99). */
export function restoreLine(list: ScanList, removed: ScanLine, index: number): ScanList {
  const key = keyOfLine(removed);
  if (!list.some((l) => keyOfLine(l) === key)) return [...list.slice(0, index), removed, ...list.slice(index)];
  return list.map((l) => (keyOfLine(l) === key ? { ...l, count: Math.min(ADD_LIST_MAX, l.count + removed.count) } : l));
}

/**
 * SCAN-061 Change printing: the row's count moves to another printing of the card, merged into that printing's row of
 * the same kind when one exists (the sum capped at 99), in place otherwise. SCAN-161 (e): the row keeps its kind, except
 * a mark the new printing can't have is dropped (`foil` or `promo` false, SCAN-175 (d)).
 */
export function changePrinting(list: ScanList, from: RowKey, to: Card, foil = keyFoil(from), promo = keyPromo(from)): ScanList {
  const toKey = rowKey(to.printingId, foil, promo);
  if (from === toKey) return list;
  const src = list.find((l) => keyOfLine(l) === from);
  if (!src) return list;
  if (list.some((l) => keyOfLine(l) === toKey)) {
    return list
      .filter((l) => keyOfLine(l) !== from)
      .map((l) => (keyOfLine(l) === toKey ? { ...l, count: Math.min(ADD_LIST_MAX, l.count + src.count) } : l));
  }
  return list.map((l) => (keyOfLine(l) === from ? line(to, foil, promo, src.count) : l));
}

/**
 * SCAN-120 (a) (RJ Q28), SCAN-162 (b): "Not right?" answered with another printing: one copy of row `from` leaves and one
 * of `to` comes **with the same kind** (`foil`, `promo`: false for a mark `to` can't have), so the total never changes.
 * Unchanged when the target row is full (99) or `from` is not on the list.
 */
export function swapOne(list: ScanList, from: RowKey, to: Card, foil = keyFoil(from), promo = keyPromo(from)): ScanList {
  const toKey = rowKey(to.printingId, foil, promo);
  if (from === toKey || !list.some((l) => keyOfLine(l) === from)) return list;
  if (rowCount(list, toKey) >= ADD_LIST_MAX) return list;
  return addScanned(removeOneOf(list, from), to, foil, promo);
}

/** The row that differs from `key` in `mark` only (SCAN-175 (b)). */
export function markedKey(key: RowKey, mark: keyof RowMarks): RowKey {
  return rowKey(keyPrinting(key), keyFoil(key) !== (mark === 'foil'), keyPromo(key) !== (mark === 'promo'));
}

/**
 * SCAN-160 (d) (RJ Q63: "check that box if the card scanned is foiled"), SCAN-175 (b): a box moves one copy of row `from` to the
 * row that differs in the box's mark only, or back. The row the copy leaves goes at 0; a row that is new goes on top
 * (SCAN-161 (b): the newest). `'full'` when the row it would join is at 99 (SCAN-162 (f)); unchanged when `from` is not there.
 */
export function moveMark(list: ScanList, from: RowKey, mark: keyof RowMarks): ScanList | 'full' {
  const src = list.find((l) => keyOfLine(l) === from);
  if (!src) return list;
  const to = markedKey(from, mark);
  if (rowCount(list, to) >= ADD_LIST_MAX) return 'full';
  return addScanned(removeOneOf(list, from), src, keyFoil(to), keyPromo(to));
}

/** SCAN-172 (H-1780): extra copies by the row each one is on, the earliest added first. */
export type ExtraRun = readonly RowKey[];

/** SCAN-172 (a), (c): the list without the copies of `run`, each taken from its own row (one no longer there: nothing). */
export function takeRun(list: ScanList, run: ExtraRun): ScanList {
  return run.reduce(removeOneOf, list);
}

/** SCAN-172 (b): the most copies the dialog can add: up to 99 on the row of the newest, and 99 at most. `list` has the run on it. */
export function runTop(list: ScanList, run: ExtraRun): number {
  return Math.min(ADD_LIST_MAX, run.length + ADD_LIST_MAX - rowCount(list, run[run.length - 1]));
}

/** SCAN-172 (c): the rows `count` copies go to: the run's own first, those above it on the row of the newest. */
export function answeredRun(run: ExtraRun, count: number): ExtraRun {
  return Array.from({ length: count }, (_, i) => run[Math.min(i, run.length - 1)]);
}

/** SCAN-172 (c): `list` (with the run on it) after Add with `count`, or after Discard (0). Every row keeps its place. */
export function answerRun(list: ScanList, run: ExtraRun, count: number): ScanList {
  return answeredRun(run, count)
    .slice(run.length)
    .reduce(stepUp, takeRun(list, run.slice(count)));
}

/**
 * SCAN-172 (c): `answerRun` on the list as it is `now`. When the Undo of an older notice changed it under the dialog (it was
 * `before`: `list` without the run), the copies go on top of that change: a row there is raised in place (at most 99), one the
 * run had emptied comes back on top (SCAN-161 (b)); Discard leaves `now` as it is.
 */
export function answerNow(list: ScanList, run: ExtraRun, count: number, before: ScanList, now: ScanList): ScanList {
  if (now === before) return answerRun(list, run, count);
  return answeredRun(run, count).reduce((l, key) => {
    const src = list.find((x) => keyOfLine(x) === key);
    return src ? addScanned(l, src, keyFoil(key), keyPromo(key)) : l;
  }, now);
}

/**
 * SCAN-172 (c), Undo of that Add: the copies `added` come off their rows, but no row goes below what it had in `before` (the
 * list just before the Add, without the run). `list` itself when none of them is left.
 */
export function undoRun(list: ScanList, before: ScanList, added: ExtraRun): ScanList {
  return added.reduce((l, key) => (rowCount(l, key) > rowCount(before, key) ? removeOneOf(l, key) : l), list);
}

/**
 * SCAN-168 (a): Change printing moved row `from` (`after`: the list since): whether the card in view, listed as that printing, is
 * the new one now. Only when the strip showed that row (`shown`), or no row of the old printing is left.
 */
export function viewFollows(shown: RowKey | null, from: RowKey, after: ScanList): boolean {
  return shown === from || !printingListed(after, keyPrinting(from));
}

/** SCAN-160 (d), SCAN-172 (a), SCAN-175 (b): a box of the tab moved one copy from row `from` to `to`: the last copy of the run on that row. */
export function moveInRun(run: ExtraRun, from: RowKey, to: RowKey): ExtraRun {
  const at = run.lastIndexOf(from);
  return at < 0 ? run : run.map((k, i) => (i === at ? to : k));
}

/** The kinds in the review's order (IMP-084 (d)): unmarked, foil, promo, foil and promo. */
export const KINDS: readonly (readonly [foil: boolean, promo: boolean])[] = [
  [false, false],
  [true, false],
  [false, true],
  [true, true],
];

/** What a picker answer does to the list (SCAN-053, SCAN-054). */
export interface PickerOutcome {
  readonly list: ScanList;
  /** The card to show in the card view (SCAN-040), if any. */
  readonly shown: ScanPrinting | null;
  /** SCAN-043: one buzz and one chime per card added; a lock the picker changes does not play again. */
  readonly signal: boolean;
}

/**
 * SCAN-053 / SCAN-054. `choice` null is Skip (or None of these left without a result). In (a) Confirm the guess is
 * already on the list: a different choice removes one copy of the guess and adds the choice (no second chime), the
 * guess itself adds nothing, Skip removes one copy of the guess. In (b) and (c) nothing is on the list yet: a choice
 * adds one copy (buzz and chime), Skip adds nothing.
 */
export function applyPickerChoice(list: ScanList, request: PickerRequest, choice: ScanPrinting | null, guessAdded = true): PickerOutcome {
  const guess = request.best;
  // The lock added the guess unmarked (SCAN-161 (d)); if the tab marked it meanwhile, that copy is the one.
  const guessKey = KINDS.map(([foil, promo]) => rowKey(guess.printingId, foil, promo)).find((k) => rowCount(list, k)) ?? guess.printingId;
  if (request.mode === 'confirm') {
    // H-1577: the lock found the guess at 99 and added nothing, so no copy of it is taken back (Skip or another choice).
    const without = guessAdded ? removeOneOf(list, guessKey) : list;
    if (!choice) return { list: without, shown: null, signal: false };
    if (choice.printingId === guess.printingId) return { list, shown: choice, signal: false };
    return { list: addScanned(without, choice), shown: choice, signal: false };
  }
  if (!choice) return { list, shown: null, signal: false };
  return { list: addScanned(list, choice), shown: choice, signal: true };
}

// ---------------------------------------------------------------- session storage (SCAN-063)

/** The session-storage key prefix; one key per signed-in user. Not a `localStorage` key (SYNC-141 (d)). */
export const SCAN_LIST_PREFIX = 'rift.scan-list.';

export const scanListKey = (uid: string) => `${SCAN_LIST_PREFIX}${uid}`;

/** SCAN-063: only printing codes and counts; SCAN-163 (a), SCAN-176 (a): a foil row has `f: 1`, a promo row `pr: 1`. */
export function serializeScanList(list: ScanList): string {
  return JSON.stringify({ v: 1, lines: list.map((l) => ({ p: l.printingId, n: l.count, ...(l.foil ? { f: 1 } : {}), ...(l.promo ? { pr: 1 } : {}) })) });
}

/**
 * Reads a kept list back against the card data: unknown printings and bad counts are dropped, counts are capped at 99,
 * the order is kept. A missing or unreadable value is an empty list. A list kept by 0.8.0 (no `pr`) has no promo rows.
 */
export function parseScanList(raw: string | null, resolve: (printingId: string) => { readonly cardKey: string } | undefined): ScanList {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { v?: unknown; lines?: unknown };
    if (data?.v !== 1 || !Array.isArray(data.lines)) return [];
    const out: ScanLine[] = [];
    for (const l of data.lines as { p?: unknown; n?: unknown; f?: unknown; pr?: unknown }[]) {
      if (typeof l?.p !== 'string' || typeof l.n !== 'number' || !Number.isFinite(l.n)) continue;
      const p = resolve(l.p);
      const count = Math.min(ADD_LIST_MAX, Math.trunc(l.n));
      const [foil, promo] = [l.f === 1, l.pr === 1];
      if (!p || count < 1 || out.some((x) => keyOfLine(x) === rowKey(l.p as string, foil, promo))) continue;
      out.push(line({ printingId: l.p, cardKey: p.cardKey }, foil, promo, count));
    }
    return out;
  } catch {
    return [];
  }
}

/** SCAN-063: the kept list of one user, saved after every change; an empty list removes the key. */
export class ScanListStore {
  constructor(
    private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
    private readonly uid: string | null,
  ) {}

  load(resolve: (printingId: string) => { readonly cardKey: string } | undefined): ScanList {
    if (!this.storage || !this.uid) return [];
    try {
      return parseScanList(this.storage.getItem(scanListKey(this.uid)), resolve);
    } catch {
      return [];
    }
  }

  save(list: ScanList): void {
    if (!this.storage || !this.uid) return;
    try {
      if (list.length === 0) this.storage.removeItem(scanListKey(this.uid));
      else this.storage.setItem(scanListKey(this.uid), serializeScanList(list));
    } catch {
      // Full or blocked session storage: the list still lives on screen (SCAN-063 is a SHOULD).
    }
  }

  clear(): void {
    if (!this.storage || !this.uid) return;
    try {
      this.storage.removeItem(scanListKey(this.uid));
    } catch {
      // Blocked storage holds nothing to clear.
    }
  }
}

/** SPEC-010 SYNC-091 (0.36.1): sign-out (and every device clear) removes every kept scan list from this tab. */
export function clearScanLists(storage: Pick<Storage, 'length' | 'key' | 'removeItem'> | null | undefined): void {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k?.startsWith(SCAN_LIST_PREFIX)) keys.push(k);
    }
    for (const k of keys) storage.removeItem(k);
  } catch {
    // Blocked storage holds nothing to clear.
  }
}

/**
 * H-1255 #23 (SCAN-004, SCAN-063): a tab that opens signed out, or as another account, holds no other account's kept
 * scan list: every `rift.scan-list.*` key but the signed-in account's is removed.
 */
export function clearOtherScanLists(storage: Pick<Storage, 'length' | 'key' | 'removeItem'> | null | undefined, uid: string | null): void {
  if (!storage) return;
  try {
    const keep = uid ? scanListKey(uid) : null;
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k?.startsWith(SCAN_LIST_PREFIX) && k !== keep) keys.push(k);
    }
    for (const k of keys) storage.removeItem(k);
  } catch {
    // Blocked storage holds nothing to clear.
  }
}

/** H-1255 #23: the account in a stored sync log (`rift.syncLog`), or null (none, signed out, unreadable). */
export function signedInUid(syncLog: string | null): string | null {
  try {
    return syncLog ? ((JSON.parse(syncLog) as { uid?: string | null }).uid ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * H-1255 #23: another tab signed out (or switched account) when the sync log's account changed or went away (a
 * `storage` event on the log's key, or a cleared localStorage).
 */
export function accountLeft(e: { readonly key: string | null; readonly oldValue: string | null; readonly newValue: string | null }, logKey: string): boolean {
  if (e.key === null) return true;
  if (e.key !== logKey) return false;
  const before = signedInUid(e.oldValue);
  return before !== null && signedInUid(e.newValue) !== before;
}

/** The tab's session storage, or null where reading it throws (blocked storage, a sandboxed frame). */
export function sessionStore(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}
