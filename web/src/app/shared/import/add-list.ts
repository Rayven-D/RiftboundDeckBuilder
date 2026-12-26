/**
 * SPEC-014 SEARCH-065 (d)-(f) / SPEC-003 IMP-082 (c), (d) (H-1106; RJ 2026-12-09: "Per printing", "Build a list
 * first"): the Collection add search's list. Pure: no Angular, no storage. The list holds one line per printing with
 * its count (1 to 99); nothing is written while it is built. `listToImport` turns it into the import commit's input
 * (Add mode, no parsing, no review), so the list is saved through the existing import commit and nowhere else.
 *
 * Wording is *default, proposed* (SEARCH-065, Open question 16 (d), (f), (g)).
 */
import { printingOf } from '../../core/decks/printing-of';
import type { CollectionCatalogView, Printing } from '../../core/decks/types';
import { countLine, printingCode, variantLabel } from '../collection/collection-view';
import type { CardKey, CollectionCard, PrintingId } from '../storage/records';
import type { PreparedOk, ResolvedCollectionImport } from './collection-commit';
import { addMark, markOf } from '@shared/marks';

/** IMP-082 (d): one line holds 1 to 99 copies (the wishlist's WISH-026 99). */
export const ADD_LIST_MAX = 99;

/** One list line: a printing and how many copies of it to add. */
export interface AddListLine {
  readonly printingId: PrintingId;
  readonly cardKey: CardKey;
  readonly count: number;
}

/** The list, in the order lines were first added. */
export type AddList = readonly AddListLine[];

const n = (v: number) => v.toLocaleString('en-US');
const copiesText = (c: number) => `${n(c)} ${c === 1 ? 'copy' : 'copies'}`;

export const ADD_LIST_TEXT = {
  /** SEARCH-065 (a): the dialog title. */
  title: 'Search for a card',
  close: 'Close',
  /** SEARCH-065 (d): the footer's totals with an empty list. */
  empty: 'No cards yet',
  showList: 'Show list',
  hideList: 'Hide list',
  removeLine: 'Remove line',
  /** SEARCH-065 (d): the primary button, "Add 1 copy" / "Add 3 copies". */
  add: (copies: number) => `Add ${copiesText(copies)}`,
  saving: 'Saving…',
  /** IMP-082 (d). */
  atMax: 'You can add up to 99 copies of one printing at once.',
  /** SEARCH-065 (f). */
  owned: (count: number) => `You own ${n(count)}`,
  /** SEARCH-065 (e). */
  discardTitle: 'Discard your list?',
  discardBody: (copies: number, cards: number) => `${countLine(copies, cards)} won't be added.`,
  keepAdding: 'Keep adding',
  discard: 'Discard',
  /** The polite status after a tap (as WISH-027 for the wishlist; wording *default, proposed*). */
  status: (name: string, count: number) =>
    count > 0 ? `${name}: ${n(count)} on your list.` : `${name} removed from your list.`,
} as const;

/** The list's count of one printing (0 when it has no line). */
export function listCount(list: AddList, printingId: PrintingId): number {
  return list.find((l) => l.printingId === printingId)?.count ?? 0;
}

/** SEARCH-065 (d) "Add 1": +1 on the printing's line, created at 1. At 99 the list is returned unchanged (IMP-082 (d)). */
export function addOne(list: AddList, p: { readonly printingId: PrintingId; readonly cardKey: CardKey }): AddList {
  const at = list.findIndex((l) => l.printingId === p.printingId);
  if (at < 0) return [...list, { printingId: p.printingId, cardKey: p.cardKey, count: 1 }];
  if (list[at].count >= ADD_LIST_MAX) return list;
  return list.map((l, i) => (i === at ? { ...l, count: l.count + 1 } : l));
}

/** SEARCH-065 (d) "Remove 1": −1 on the printing's line; a line at 0 leaves the list. No line: unchanged. */
export function removeOne(list: AddList, printingId: PrintingId): AddList {
  const at = list.findIndex((l) => l.printingId === printingId);
  if (at < 0) return list;
  if (list[at].count <= 1) return list.filter((_, i) => i !== at);
  return list.map((l, i) => (i === at ? { ...l, count: l.count - 1 } : l));
}

/** SEARCH-065 (d) "Remove line": the printing's line leaves the list, whatever its count. */
export function removeLine(list: AddList, printingId: PrintingId): AddList {
  return list.some((l) => l.printingId === printingId) ? list.filter((l) => l.printingId !== printingId) : list;
}

/** Whether "Add 1" on this printing is at the limit (IMP-082 (d): `aria-disabled` with the 99 message). */
export function atLimit(list: AddList, printingId: PrintingId): boolean {
  return listCount(list, printingId) >= ADD_LIST_MAX;
}

/**
 * The list's totals: copies, and cards counted by `cardKey` (two printings of one card are one card), the same count
 * the commit notice uses (IMP-073 `<cards>`), so the footer and the notice agree.
 */
export function listTotals(list: AddList): { readonly copies: number; readonly cards: number } {
  return { copies: list.reduce((s, l) => s + l.count, 0), cards: new Set(list.map((l) => l.cardKey)).size };
}

/** SEARCH-065 (d): the footer's totals line, "3 copies of 2 cards" ("No cards yet" when empty). */
export function listTotalsText(list: AddList): string {
  const t = listTotals(list);
  return t.copies === 0 ? ADD_LIST_TEXT.empty : countLine(t.copies, t.cards);
}

/** A printing's label under a result: its code (`publicCode`, else `SET-number`) and its variant ("OGN-007a Alt Art"). */
export function printingLabel(p: Printing): string {
  const v = variantLabel(p);
  return v ? `${printingCode(p)} ${v}` : printingCode(p);
}

/**
 * IMP-082 (c): the list as the import commit's input. Each line is a resolved entry with its `printingId` and
 * `cardKey` (so the printing is kept, IMP-048), merged by `cardKey` (IMP-047); there is nothing to parse, pick or leave
 * out. Lines whose printing is not in the catalog are skipped (the list is only built from catalog results).
 */
export function listToImport(list: readonly (AddListLine & { readonly foil?: true; readonly promo?: true })[], catalog: CollectionCatalogView): ResolvedCollectionImport {
  const cards: Record<CardKey, CollectionCard> = {};
  for (const l of list) {
    const p = printingOf(catalog, l.cardKey, l.printingId); // CARD-088 (4): never another card's printing
    const count = Math.min(ADD_LIST_MAX, Math.max(0, Math.trunc(l.count)));
    if (!p || count < 1) continue;
    const c = (cards[p.cardKey] ??= { quantity: 0, byPrinting: {} });
    c.quantity += count;
    c.byPrinting[catalog.cards[p.cardKey].defaultPrintingId] = (c.byPrinting[catalog.cards[p.cardKey].defaultPrintingId] ?? 0) + count;
    // SPEC-003 IMP-084 (c) (H-1641, H-1765): a scan's marked row adds its copies with its marks (IMP-083 (f)).
    const mark = markOf(!!l.foil, !!l.promo);
    if (mark) {
      const marks = addMark(c.marks, p.printingId, mark, count);
      if (marks) c.marks = marks;
    }
  }
  const copies = Object.values(cards).reduce((s, c) => s + c.quantity, 0);
  return {
    cards,
    copies,
    cardCount: Object.keys(cards).length,
    leftOut: [],
    toPick: [],
    notes: [],
    catalogVersion: catalog.catalogVersion,
  };
}

/** The prepared Add the commit takes (`CollectionImport.commit(prepared, 'add', hooks)`, IMP-082 (c)). */
export function preparedFromList(list: readonly (AddListLine & { readonly foil?: true; readonly promo?: true })[], catalog: CollectionCatalogView): PreparedOk {
  return { status: 'ok', resolved: listToImport(list, catalog), catalog };
}
