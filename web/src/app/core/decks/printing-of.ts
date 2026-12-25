import type { CardKey, CollectionCatalogView, Printing, PrintingId } from './types';

/**
 * SPEC-001 CARD-088, CARD-087 (d): the printing a stored (card, printing id) reads as, undefined when it resolves to none
 * (COLL-014). Only where Riot gave a stand-in's id to another card is it not simply `printings[id]`.
 */
export function printingOf(catalog: CollectionCatalogView, cardKey: CardKey, printingId: PrintingId): Printing | undefined {
  const p = catalog.printings[printingId];
  return p && p.cardKey !== cardKey ? (catalog.printings[`${printingId}!${cardKey}`] ?? p) : p;
}

/** The printings a code can name: no stand-in that is gone (CARD-090) and no id kept only for stored copies (CARD-088). */
export function codedPrintings(catalog: CollectionCatalogView): Printing[] {
  return Object.values(catalog.printings).filter((p) => !p.aliasOf && !p.gone);
}
