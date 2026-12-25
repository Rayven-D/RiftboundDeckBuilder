/**
 * SPEC-020 SCAN-082 (H-1229), SCAN-177 (H-1777): the printings a scan can match, built from the card snapshot (ADR-0013)
 * and, while the stand-in list is on, its stand-ins (they are in the catalog already, SPEC-001 CARD-080). Pure: no
 * Angular, no storage.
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
  /** Riot's full card image (CARD-055), null when the snapshot has none; a stand-in's own picture (CARD-086). */
  readonly imageUrl: string | null;
  /** SCAN-177: a stand-in from TCGplayer: says "Stand-in picture" (SCAN-181), and Riot's printing goes first (SCAN-178). */
  readonly standIn: boolean;
  /** COLL-140: a stand-in sold only as foil (no Foil box); Riot's printings are told by their own kinds and prices. */
  readonly foilOnly: boolean;
}

/** The scan's view of the catalog: every printing it matches, in each card's printing order, and the lookups the screen needs. */
export interface ScanCatalog {
  /** What is matched, offered and searched (SCAN-177 (a) to (c)): no `gone` stand-in and no alias id. */
  readonly printings: readonly ScanPrinting[];
  /** Every id the catalog knows, those not matched too (SCAN-177 (d), SCAN-180): a kept row keeps its card. */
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
    standIn: !!p.standIn,
    foilOnly: !!p.foilOnly,
  };
}

/** SCAN-177 (b): a stand-in no longer listed, and an id kept only so that stored copies still read, are never matched. */
const matched = (p: Printing): boolean => !p.gone && !p.aliasOf;

/** SCAN-082: the scan catalog from the snapshot catalog; cards first in key order, each card's printings in its order. */
export function buildScanCatalog(catalog: CollectionCatalogView): ScanCatalog {
  const printings: ScanPrinting[] = [];
  const byCard = new Map<CardKey, ScanPrinting[]>();
  for (const card of Object.values(catalog.cards)) {
    const ids = card.printingIds?.length ? card.printingIds : [card.defaultPrintingId];
    const own: ScanPrinting[] = [];
    for (const id of ids) {
      const p = catalog.printings[id];
      const sp = p && matched(p) ? scanPrinting(p, catalog) : null;
      if (sp) own.push(sp);
    }
    byCard.set(card.cardKey, own);
    printings.push(...own);
  }
  // Printings the cards don't list (older test catalogs) still count.
  const byId = new Map(printings.map((p) => [p.printingId, p]));
  for (const p of Object.values(catalog.printings)) {
    if (byId.has(p.printingId)) continue;
    const sp = scanPrinting(p, catalog);
    if (!sp) continue;
    byId.set(p.printingId, sp);
    if (!matched(p)) continue;
    printings.push(sp);
    const list = byCard.get(sp.cardKey) ?? [];
    list.push(sp);
    byCard.set(sp.cardKey, list);
  }
  return { printings, byId, printingsOf: (cardKey) => byCard.get(cardKey) ?? [] };
}
