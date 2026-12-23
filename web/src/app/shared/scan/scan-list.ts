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
import { ADD_LIST_MAX, type AddList, type AddListLine, removeOne } from '../import/add-list';
import type { PickerRequest } from './scan-decider';
import type { ScanPrinting } from './scan-catalog';
import type { PrintingId } from '../storage/records';

export type ScanList = AddList;
export type ScanLine = AddListLine;

/** SCAN-060: one more copy of a printing; a new line goes on top; at 99 the list is unchanged. */
export function addScanned(list: ScanList, p: { readonly printingId: PrintingId; readonly cardKey: string }): ScanList {
  const at = list.findIndex((l) => l.printingId === p.printingId);
  if (at < 0) return [{ printingId: p.printingId, cardKey: p.cardKey, count: 1 }, ...list];
  if (list[at].count >= ADD_LIST_MAX) return list;
  return list.map((l, i) => (i === at ? { ...l, count: l.count + 1 } : l));
}

/** SCAN-060 "+": one more on an existing line (at 99 unchanged). */
export function stepUp(list: ScanList, printingId: PrintingId): ScanList {
  return list.map((l) => (l.printingId === printingId && l.count < ADD_LIST_MAX ? { ...l, count: l.count + 1 } : l));
}

/** SCAN-060 "−": one fewer; never below 1 (− is `aria-disabled` at 1; Remove takes the line). */
export function stepDown(list: ScanList, printingId: PrintingId): ScanList {
  return list.map((l) => (l.printingId === printingId && l.count > 1 ? { ...l, count: l.count - 1 } : l));
}

/** SCAN-061, SCAN-120 (e) Undo: a removed line (or copy) back at its place, or its count added to the line the card has got since (at most 99). */
export function restoreLine(list: ScanList, line: ScanList[number], index: number): ScanList {
  if (!list.some((l) => l.printingId === line.printingId)) return [...list.slice(0, index), line, ...list.slice(index)];
  return list.map((l) => (l.printingId === line.printingId ? { ...l, count: Math.min(ADD_LIST_MAX, l.count + line.count) } : l));
}

/**
 * SCAN-061 Change printing: the row's count moves to another printing of the card, merged into that printing's row when
 * one exists (the sum capped at 99), in place otherwise.
 */
export function changePrinting(list: ScanList, from: PrintingId, to: { readonly printingId: PrintingId; readonly cardKey: string }): ScanList {
  if (from === to.printingId) return list;
  const src = list.find((l) => l.printingId === from);
  if (!src) return list;
  const target = list.find((l) => l.printingId === to.printingId);
  if (target) {
    return list
      .filter((l) => l.printingId !== from)
      .map((l) => (l.printingId === to.printingId ? { ...l, count: Math.min(ADD_LIST_MAX, l.count + src.count) } : l));
  }
  return list.map((l) => (l.printingId === from ? { printingId: to.printingId, cardKey: to.cardKey, count: src.count } : l));
}

/**
 * SCAN-120 (a) (RJ Q28): "Not right?" answered with another printing: one copy of `from` leaves and one of `to` comes, so
 * the total never changes. Unchanged when `to` is full (99) or `from` is not on the list.
 */
export function swapOne(list: ScanList, from: PrintingId, to: { readonly printingId: PrintingId; readonly cardKey: string }): ScanList {
  if (from === to.printingId || !list.some((l) => l.printingId === from)) return list;
  if (list.some((l) => l.printingId === to.printingId && l.count >= ADD_LIST_MAX)) return list;
  return addScanned(removeOne(list, from), to);
}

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
  if (request.mode === 'confirm') {
    // H-1577: the lock found the guess at 99 and added nothing, so no copy of it is taken back (Skip or another choice).
    const without = guessAdded ? removeOne(list, guess.printingId) : list;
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

/** SCAN-063: only printing codes and counts. */
export function serializeScanList(list: ScanList): string {
  return JSON.stringify({ v: 1, lines: list.map((l) => ({ p: l.printingId, n: l.count })) });
}

/**
 * Reads a kept list back against the card data: unknown printings and bad counts are dropped, counts are capped at 99,
 * the order is kept. A missing or unreadable value is an empty list.
 */
export function parseScanList(raw: string | null, resolve: (printingId: string) => { readonly cardKey: string } | undefined): ScanList {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { v?: unknown; lines?: unknown };
    if (data?.v !== 1 || !Array.isArray(data.lines)) return [];
    const out: ScanLine[] = [];
    for (const l of data.lines as { p?: unknown; n?: unknown }[]) {
      if (typeof l?.p !== 'string' || typeof l.n !== 'number' || !Number.isFinite(l.n)) continue;
      const p = resolve(l.p);
      const count = Math.min(ADD_LIST_MAX, Math.trunc(l.n));
      if (!p || count < 1 || out.some((x) => x.printingId === l.p)) continue;
      out.push({ printingId: l.p, cardKey: p.cardKey, count });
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
