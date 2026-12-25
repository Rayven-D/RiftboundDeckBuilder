import type { CardKey, CollectionCatalogView, Printing, PrintingId } from './types';

/** CARD-087 (d): the catalog's id for a card's stored printing id: `<id>!<cardKey>` where Riot gave the id to another card. */
export function catalogId(catalog: CollectionCatalogView, cardKey: CardKey, printingId: PrintingId): PrintingId {
  const p = catalog.printings[printingId];
  return p && p.cardKey !== cardKey ? `${printingId}!${cardKey}` : printingId;
}

/**
 * SPEC-001 CARD-088, CARD-087 (d): the printing a stored (card, printing id) reads as; undefined when it resolves to none
 * (CARD-088 (4), COLL-014), never another card's printing.
 */
export function printingOf(catalog: CollectionCatalogView, cardKey: CardKey, printingId: PrintingId): Printing | undefined {
  return catalog.printings[catalogId(catalog, cardKey, printingId)];
}

/**
 * CARD-088: one id for all ids of the same printing, so their counts can be added. With the stand-in list off (CARD-091)
 * the real printing isn't known, so an id stands for itself.
 */
export function sameAsId(catalog: CollectionCatalogView | null, cardKey: CardKey, printingId: PrintingId): PrintingId {
  if (!catalog) return printingId;
  const id = catalogId(catalog, cardKey, printingId);
  const p = catalog.printings[id];
  return p?.aliasOf && !p.aliasOff ? p.aliasOf : id;
}

/** CARD-088: a card's copies (`byPrinting`) of one printing, stored under any of its ids. */
export function copiesOfPrinting(
  catalog: CollectionCatalogView | null,
  cardKey: CardKey,
  byPrinting: Readonly<Record<PrintingId, number>>,
  printingId: PrintingId,
): number {
  const want = sameAsId(catalog, cardKey, printingId);
  let n = 0;
  for (const [id, count] of Object.entries(byPrinting)) if (sameAsId(catalog, cardKey, id) === want) n += count;
  return n;
}

/** The printings a code can name: no stand-in that is gone (CARD-090) and no id kept only for stored copies (CARD-088). */
export function codedPrintings(catalog: CollectionCatalogView): Printing[] {
  return Object.values(catalog.printings).filter((p) => !p.aliasOf && !p.gone);
}
