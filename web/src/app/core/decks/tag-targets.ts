import { sameAsId } from './printing-of';
import type { CardKey, CollectionCatalogView, PrintingId, StoredTags, TagId, TagTarget } from './types';

interface OtherIds {
  /** A printing's id → the other ids that read as it (`aliasOf`). */
  readonly aliases: ReadonlyMap<PrintingId, readonly PrintingId[]>;
  /** An id → the cards with a printing under `<id>!<cardKey>` (CARD-082, CARD-087 (d)): their copies may be stored under the id itself. */
  readonly cardsOf: ReadonlyMap<PrintingId, readonly CardKey[]>;
}
const otherIds = new WeakMap<CollectionCatalogView, OtherIds>();

/** One pass over the printings per catalog. */
function otherIdsOf(catalog: CollectionCatalogView): OtherIds {
  let found = otherIds.get(catalog);
  if (!found) {
    const aliases = new Map<PrintingId, PrintingId[]>();
    const cardsOf = new Map<PrintingId, CardKey[]>();
    const add = (map: Map<string, string[]>, key: string, value: string) => {
      const list = map.get(key);
      if (list) list.push(value);
      else map.set(key, [value]);
    };
    for (const p of Object.values(catalog.printings)) {
      const mark = p.printingId.indexOf('!');
      if (mark > 0) add(cardsOf, p.printingId.slice(0, mark), p.cardKey);
      if (p.aliasOf && !p.aliasOff) add(aliases, p.aliasOf, p.printingId);
    }
    otherIds.set(catalog, (found = { aliases, cardsOf }));
  }
  return found;
}

/**
 * CARD-088, COLL-019 (H-1775): every stored tag target of a card's copies under `printingId` (null = its unassigned
 * copies): their own target first, then the targets under the other ids of the same printing. A tag on any of them is
 * on these copies. An other id that another card's copies may be stored under too is left out, since its tag may be that
 * card's. With no other id, no catalog or the list off, only their own.
 */
export function tagTargets(catalog: CollectionCatalogView | null, cardKey: CardKey, printingId: PrintingId | null): TagTarget[] {
  if (printingId === null) return [`u:${cardKey}`];
  if (!catalog) return [`p:${printingId}`];
  const readsAs = sameAsId(catalog, cardKey, printingId);
  const { aliases, cardsOf } = otherIdsOf(catalog);
  const others = [readsAs, ...(aliases.get(readsAs) ?? [])].filter((id) => !cardsOf.get(id)?.some((k) => k !== cardKey));
  return [...new Set([printingId, ...others])].map((id) => `p:${id}`);
}

/** The ids of the tags on any of `targets`, each once, in stored order. */
export function tagIdsOn(tags: StoredTags, targets: readonly TagTarget[]): readonly TagId[] {
  const lists = targets.map((t) => tags.assignments[t]).filter((ids) => ids?.length);
  return lists.length > 1 ? [...new Set(lists.flat())] : (lists[0] ?? []);
}
