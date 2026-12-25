/**
 * SPEC-020 0.4.0 (H-1569): the card strip's pure parts. Which printing it shows (SCAN-117) and what its "Not right?"
 * sheet offers (SCAN-119). All of it lives in memory only (SCAN-080).
 */
import type { MarkKind } from '@shared/marks';
import { variantChipKey } from '../deck/variant-chip';
import type { MarkWord } from '../import/import-dialog';
import type { PrintingId } from '../storage/records';
import type { ScanPrinting } from './scan-catalog';
import { optionList, type LockEvidence } from './scan-decider';
import { keyOfLine, type RowKey, type ScanList } from './scan-list';
import { SCAN_TUNING } from './scan-tuning';
import { editDistance, type CodeIndex, type NameMatch } from './snap';

/**
 * SCAN-117: the rows added on this opening of the screen, the newest last (kept when a row is removed, for Undo). Since
 * v0.7.0 (SCAN-161, H-1641) an entry is a row key: the printing id of its unmarked row, `<printingId>~f` of its foil row.
 */
export type AddedOrder = readonly RowKey[];

/**
 * SCAN-175 (c) (*default, proposed*): the word after a marked row's code, for a mark its one chip doesn't say (COLL-135 (l),
 * (m)): the printing's own chip hides both marks, PROMO hides foil.
 */
export function markWord(p: Pick<ScanPrinting, 'recordTypes' | 'variant'> | undefined, mark: MarkKind | null): MarkWord | null {
  if (!mark) return null;
  if (variantChipKey(p?.recordTypes, p?.variant)) return ({ f: 'Foil', p: 'Promo', fp: 'Promo foil' } as const)[mark];
  return mark === 'fp' ? 'Foil' : null;
}

/** A lock, a choice, a search pick, a swap or the Foil tab: the row is the newest now. */
export function markAdded(order: AddedOrder, id: RowKey): AddedOrder {
  return [...order.filter((x) => x !== id), id];
}

/** SCAN-117 (b): the newest row that is still on the list, or null (the hint). */
export function stripPrinting(order: AddedOrder, list: ScanList): RowKey | null {
  return [...order].reverse().find((id) => list.some((l) => keyOfLine(l) === id)) ?? null;
}

/**
 * SCAN-117 (d): Change printing moved `from`'s row to `to`: `to` takes its place in the order (the newer place of the two
 * when both were added), so the strip follows its own printing and no other row's change moves it. `listed`: `to` was on
 * the list already; if not, an older place of it (from a removed row) no longer counts.
 */
export function renameAdded(order: AddedOrder, from: PrintingId, to: PrintingId, listed: boolean): AddedOrder {
  const base = listed ? order : order.filter((x) => x !== to);
  if (from === to || !base.includes(from)) return base;
  const at = Math.max(base.indexOf(from), base.indexOf(to));
  return base.flatMap((x, i) => (i === at ? [to] : x === from || x === to ? [] : [x]));
}

/** SCAN-119 (c): other cards' printings whose codes are nearest to `p`'s (within SCAN-020's distance, at most 5, ties by code). */
export function nearestCodes(p: ScanPrinting, index: CodeIndex): ScanPrinting[] {
  const code = p.code.toUpperCase();
  return index
    .filter((e) => e.p.name !== p.name)
    .map((e) => ({ p: e.p, d: editDistance(code, e.full) }))
    .filter((x) => x.d <= SCAN_TUNING.maxDist)
    .sort((a, b) => a.d - b.d || a.p.code.localeCompare(b.p.code, 'en', { numeric: true }))
    .slice(0, SCAN_TUNING.pickerCodeCandidates)
    .map((x) => x.p);
}

/** SCAN-119 (c): a name read of the lock's name check joins the evidence (0.6 or more; another card's name is what helps). */
export function withNames(e: LockEvidence, matches: readonly NameMatch[]): LockEvidence {
  return { ...e, names: [...e.names, ...matches.filter((m) => m.score >= SCAN_TUNING.nameOption)] };
}

/**
 * SCAN-119 (c): the options after the strip's printing. From the evidence of its lock as SCAN-051 (its own printings, the
 * cards whose name read matched, the close codes read); with no evidence of another card, its own printings and then the
 * nearest codes. At most 9, each printing once.
 */
export function notRightOptions(p: ScanPrinting, evidence: LockEvidence | null, index: CodeIndex, printingsOf: (cardKey: string) => readonly ScanPrinting[]): ScanPrinting[] {
  const names = [...(evidence?.names ?? [])].filter((m) => m.card.name !== p.name).sort((a, b) => b.score - a.score);
  const codes = (evidence?.codes ?? []).filter((c) => c.name !== p.name);
  // A confident read's close codes are the nearest codes: no evidence of another card.
  if (!names.length && (evidence?.sure || !codes.length)) return optionList(p, [nearestCodes(p, index)], printingsOf);
  return optionList(p, [...names.map((m) => m.card.printings), codes], printingsOf);
}
