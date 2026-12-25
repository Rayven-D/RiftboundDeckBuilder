import { sameAsId } from './printing-of';
import type { CardKey, CollectionCatalogView, PrintingId, StoredCollection, StoredTags, TagId, TagTarget } from './types';

/** What tags are read with: `PlacesInput` and `DeckOwnershipInput` are both one. Both parts are never changed in place. */
export interface TagSource {
  readonly collection: StoredCollection;
  readonly catalog: CollectionCatalogView | null;
}

/** Per catalog, in one pass: a printing's id → the other ids that read as it (`aliasOf`). */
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

/** Per collection, in one pass: a printing id → the card with copies under it; null when more than one has. */
const owners = new WeakMap<StoredCollection, Map<PrintingId, CardKey | null>>();

function ownedByAnother(collection: StoredCollection, cardKey: CardKey, printingId: PrintingId): boolean {
  let byId = owners.get(collection);
  if (!byId) {
    owners.set(collection, (byId = new Map()));
    for (const [k, rec] of Object.entries(collection.cards))
      for (const [id, n] of Object.entries(rec.byPrinting)) if (n > 0) byId.set(id, byId.has(id) ? null : k);
  }
  return byId.has(printingId) && byId.get(printingId) !== cardKey;
}

/**
 * CARD-088, COLL-019, COLL-020 (H-1775): every stored tag target of a card's copies under `printingId` (null = its
 * unassigned copies): their own target first, then the targets under the other ids of the same printing. A tag on any of
 * them is on these copies. Two other ids are left out, because a tag there may be another card's:
 * - one another card owns copies under. The snapshot may not know that card yet (CARD-087);
 * - for a copy under `<id>!<cardKey>`, the plain `<id>`: that form is only given when `<id>` is another card's (CARD-082).
 * With no other id, no catalog or the list off, only their own.
 */
export function tagTargets({ collection, catalog }: TagSource, cardKey: CardKey, printingId: PrintingId | null): TagTarget[] {
  if (printingId === null) return [`u:${cardKey}`];
  if (!catalog) return [`p:${printingId}`];
  const readsAs = sameAsId(catalog, cardKey, printingId);
  const others = [readsAs, ...aliasIdsOf(catalog, readsAs)].filter(
    (id) => id !== printingId && printingId !== `${id}!${cardKey}` && !ownedByAnother(collection, cardKey, id),
  );
  return [...new Set([printingId, ...others])].map((id) => `p:${id}`);
}

/** The ids of the tags on any of `targets`, each once, in stored order. */
export function tagIdsOn(tags: StoredTags, targets: readonly TagTarget[]): readonly TagId[] {
  const lists = targets.map((t) => tags.assignments[t]).filter((ids) => ids?.length);
  return lists.length > 1 ? [...new Set(lists.flat())] : (lists[0] ?? []);
}
