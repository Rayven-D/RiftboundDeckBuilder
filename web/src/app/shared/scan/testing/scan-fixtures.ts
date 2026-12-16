/**
 * Test helpers for SPEC-020 (H-1229): the scan catalog over the committed card snapshot (`data/cards.json`, the code
 * index the acceptance checks name), plus small builders for reads.
 */
import committedSnapshot from '../../../../../../data/cards.json';
import { catalogFromSnapshot, type CardSnapshotFile } from '../../../core/cards/card-snapshot';
import type { CollectionCatalogView } from '../../../core/decks/types';
import { buildScanCatalog, type ScanCatalog, type ScanPrinting } from '../scan-catalog';
import { buildCodeIndex, buildNameIndex, matchNames, type CodeIndex, type NameIndex } from '../snap';
import { SCAN_TUNING } from '../scan-tuning';
import type { Picture } from '../scan-watch';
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

/**
 * SCAN-111: a grey picture of the guide box as the loop takes it: a card whose art (its top 60 %) is drawn from `card`,
 * over the frame and the lines of text every card has; moved by `dx`, `dy` px.
 */
export function cardPicture(card: number, dx = 0, dy = 0): Picture {
  const { w, h } = SCAN_TUNING.picture;
  const g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const cx = x - dx;
      const cy = y - dy;
      let v = 40; // the frame
      if (cx >= 3 && cx < w - 3 && cy >= 3 && cy < h - 3) {
        if (cy < 38) v = 120 + 80 * Math.sin(cx / 3 + card * 2.1 + Math.sin(cy / 4 + card)) * Math.cos(cy / 3.5 - card * 1.3 + cx / 9);
        else v = cy % 5 < 2 && cx < w - 8 ? 60 : 210; // the text box
      }
      g[y * w + x] = v;
    }
  }
  return { w, h, g };
}
