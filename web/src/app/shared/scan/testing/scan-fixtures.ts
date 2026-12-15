/**
 * Test helpers for SPEC-020 (H-1229): the scan catalog over the committed card snapshot (`data/cards.json`, the code
 * index the acceptance checks name), plus small builders for reads.
 */
import committedSnapshot from '../../../../../../data/cards.json';
import { catalogFromSnapshot, type CardSnapshotFile } from '../../../core/cards/card-snapshot';
import type { CollectionCatalogView } from '../../../core/decks/types';
import { buildScanCatalog, type ScanCatalog, type ScanPrinting } from '../scan-catalog';
import { buildCodeIndex, buildNameIndex, matchNames, type CodeIndex, type NameIndex } from '../snap';
import { snapFor, type CodeRead, type NameRead } from '../scan-decider';
import type { Binarisation, Orientation } from '../scan-geometry';

let cached: { catalog: CollectionCatalogView; scan: ScanCatalog; index: CodeIndex; names: NameIndex } | null = null;

/** The real snapshot's catalog, scan catalog, code index and name index (built once). */
export function realScan(): { catalog: CollectionCatalogView; scan: ScanCatalog; index: CodeIndex; names: NameIndex } {
  if (cached) return cached;
  const catalog = catalogFromSnapshot(committedSnapshot as unknown as CardSnapshotFile);
  if (!catalog) throw new Error('data/cards.json unreadable');
  const scan = buildScanCatalog(catalog);
  cached = { catalog, scan, index: buildCodeIndex(scan.printings), names: buildNameIndex(scan.printings) };
  return cached;
}

export function printing(code: string): ScanPrinting {
  const p = realScan().scan.printings.find((x) => x.code === code);
  if (!p) throw new Error(`no printing ${code}`);
  return p;
}

/** A code read of `text`, snapped as the loop snaps it, at `confidence`, made with filter `bin` (SCAN-022, 0.3.1). */
export function codeRead(text: string, confidence = 80, orient: Orientation = 'up', bin: Binarisation = 'adapt'): CodeRead {
  return { orient, snap: snapFor(text, orient, realScan().index), confidence, how: 'band', raw: text, bin };
}

/** A name read of `text`, matched as the loop matches it. */
export function nameRead(text: string): NameRead {
  return { matches: matchNames(text, realScan().names), text };
}
