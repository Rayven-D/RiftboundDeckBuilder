/**
 * SPEC-020 SCAN-082 (H-1229): the printings a scan can match, built from the card snapshot (ADR-0013) and nothing
 * else. Pure: no Angular, no storage.
 */
import { displayName } from '../../core/cards/display-names';
import type { CollectionCatalogView, Printing } from '../../core/decks/types';
import { printingCode, variantLabel } from '../collection/collection-view';
import type { CardKey, PrintingId } from '../storage/records';

/** One printing of the card snapshot, in the shape the reader matches against (SPEC-020 Data contract). */
export interface ScanPrinting {
  readonly printingId: PrintingId;
  readonly cardKey: CardKey;
  /** `publicCode`, e.g. 'OGN-030a/298', 'OGN-299*\/298', 'RAD-R01'; else `SET-number`. */
  readonly code: string;
  /** The shown name (`displayName`): 'Jinx, Demolitionist', a Legend's 'Evelynn, Agony's Embrace' (H-1412). */
  readonly name: string;
  /** Riot's printed name and subtitle ('Jinx', 'Demolitionist'). */
  readonly riotName: string;
  readonly subtitle: string | null;
  readonly variant: string;
  /** The variant's label when not the base printing ("Alt Art"), else null. */
  readonly variantLabel: string | null;
  /** Riot's `recordTypes` (the art's variant chip, COLL-135). */
  readonly recordTypes: readonly string[] | null;
  /** Battlefields (landscape cards). */
  readonly landscape: boolean;
  /** Riot's full card image (CARD-055), null when the snapshot has none. */
  readonly imageUrl: string | null;
}

/** The scan's view of the catalog: every printing, in each card's printing order, and the lookups the screen needs. */
export interface ScanCatalog {
  readonly printings: readonly ScanPrinting[];
  readonly byId: ReadonlyMap<PrintingId, ScanPrinting>;
  /** Every printing of one card (base, alt-art, overnumbered, signed), in the card's printing order. */
  printingsOf(cardKey: CardKey): readonly ScanPrinting[];
}

function scanPrinting(p: Printing, catalog: CollectionCatalogView): ScanPrinting | null {
  const card = catalog.cards[p.cardKey];
  if (!card) return null;
  return {
    printingId: p.printingId,
    cardKey: p.cardKey,
    code: p.publicCode ?? printingCode(p),
    name: displayName(card),
    riotName: card.riotName ?? card.name,
    subtitle: card.subtitle ?? null,
    variant: p.variant.kind,
    variantLabel: variantLabel(p),
    recordTypes: p.recordTypes ?? null,
    landscape: card.category === 'battlefield',
    imageUrl: p.art.fullUrl ?? p.art.thumbnailUrl ?? null,
  };
}

/** SCAN-082: the scan catalog from the snapshot catalog; cards first in key order, each card's printings in its order. */
export function buildScanCatalog(catalog: CollectionCatalogView): ScanCatalog {
  const printings: ScanPrinting[] = [];
  const byCard = new Map<CardKey, ScanPrinting[]>();
  for (const card of Object.values(catalog.cards)) {
    const ids = card.printingIds?.length ? card.printingIds : [card.defaultPrintingId];
    const own: ScanPrinting[] = [];
    for (const id of ids) {
      const p = catalog.printings[id];
      const sp = p ? scanPrinting(p, catalog) : null;
      if (sp) own.push(sp);
    }
    byCard.set(card.cardKey, own);
    printings.push(...own);
  }
  // Printings the cards don't list (older test catalogs) still count.
  const seen = new Set(printings.map((p) => p.printingId));
  for (const p of Object.values(catalog.printings)) {
    if (seen.has(p.printingId)) continue;
    const sp = scanPrinting(p, catalog);
    if (!sp) continue;
    printings.push(sp);
    const list = byCard.get(sp.cardKey) ?? [];
    list.push(sp);
    byCard.set(sp.cardKey, list);
  }
  const byId = new Map(printings.map((p) => [p.printingId, p]));
  return { printings, byId, printingsOf: (cardKey) => byCard.get(cardKey) ?? [] };
}
