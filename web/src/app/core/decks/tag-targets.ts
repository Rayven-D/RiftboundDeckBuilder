import { sameAsId } from './printing-of';
import type { CardKey, CollectionCatalogView, PrintingId, StoredTags, TagId, TagTarget } from './types';

/** Per catalog: a printing's id → the other ids that read as it (`aliasOf`), found in one pass over the printings. */
const aliasIds = new WeakMap<CollectionCatalogView, Map<PrintingId, PrintingId[]>>();

function aliasIdsOf(catalog: CollectionCatalogView, printingId: PrintingId): readonly PrintingId[] {
  let byId = aliasIds.get(catalog);
  if (!byId) {
    aliasIds.set(catalog, (byId = new Map()));
    for (const p of Object.values(catalog.printings)) {
      if (!p.aliasOf || p.aliasOff) continue;
      const ids = byId.get(p.aliasOf);
      if (ids) ids.push(p.printingId);
      else byId.set(p.aliasOf, [p.printingId]);
    }
  }
  return byId.get(printingId) ?? [];
}

/**
 * CARD-088, COLL-019 (H-1775): every stored tag target of a card's copies under `printingId` (null = its unassigned
 * copies): their own target first, then the targets under the other ids of the same printing. A tag on any of them is
 * on these copies. Never another card's id. With no other id, no catalog or the list off, only their own.
 */
export function tagTargets(catalog: CollectionCatalogView | null, cardKey: CardKey, printingId: PrintingId | null): TagTarget[] {
  if (printingId === null) return [`u:${cardKey}`];
  if (!catalog) return [`p:${printingId}`];
  const readsAs = sameAsId(catalog, cardKey, printingId);
  return [...new Set([printingId, readsAs, ...aliasIdsOf(catalog, readsAs)])].map((id) => `p:${id}`);
}

/** The ids of the tags on any of `targets`, each once, in stored order. */
export function tagIdsOn(tags: StoredTags, targets: readonly TagTarget[]): readonly TagId[] {
  const lists = targets.map((t) => tags.assignments[t]).filter((ids) => ids?.length);
  return lists.length > 1 ? [...new Set(lists.flat())] : (lists[0] ?? []);
}
