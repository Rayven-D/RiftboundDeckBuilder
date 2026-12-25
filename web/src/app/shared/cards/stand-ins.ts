/**
 * SPEC-001 0.10.0 CARD-080, CARD-082, CARD-084 to CARD-093 (H-1764): the stand-in list `prices/standins` joined to the
 * card snapshot. A stand-in is an extra printing of a Riot card that Riot's data lacks, pictured with a Riot image. Pure:
 * no Angular, no storage. Stored records are never read or changed here: an old, replaced or switched-off id keeps its
 * own key in `printings` and only takes the looks of what it reads as (`aliasOf`).
 */
import { SPECIAL_SETS, type StandInDoc, type StandInEntry } from '@shared/stand-ins';
import type { TcgPrice } from '@shared/tcg-prices';
import type { CollectionCatalogView, PlayableCard, Printing, VariantKind } from '../../core/decks/types';
import { type CollectorInfo, collectorKey, makePrintingComparator } from '../collection/printing-sort';

/** PRICE-144: the stand-ins' own prices by printing id, and which ids have the price of a Riot printing (CARD-087). */
export interface StandInPriceMap {
  readonly own: Readonly<Record<string, TcgPrice>>;
  readonly same: Readonly<Record<string, string>>;
}

export interface StandInJoin {
  /** `base` itself when there is no usable list. */
  readonly view: CollectionCatalogView;
  readonly prices: StandInPriceMap | null;
}

/** Special sets rank after every Riot set (`setOrder`), in the list's order (CARD-093). */
const SPECIAL_RANK = 1_000_000;
const special = new Map(SPECIAL_SETS.map((s, i) => [s.code, { name: s.name, rank: SPECIAL_RANK + i }]));

/** CARD-092: an entry with every field, a card of this snapshot, and a set this app knows. */
function usable(e: StandInEntry | null | undefined, base: CollectionCatalogView, sizes: ReadonlyMap<string, number | null>): e is StandInEntry {
  return (
    !!e &&
    typeof e.set === 'string' &&
    typeof e.number === 'string' &&
    e.number !== '' &&
    typeof e.name === 'string' &&
    typeof e.id === 'number' &&
    typeof e.cardKey === 'string' &&
    Object.hasOwn(base.cards, e.cardKey) &&
    (sizes.has(e.set) || special.has(e.set))
  );
}

/** CARD-084: kind and label from the printed code and the entry's flag; a special set's from CARD-093. */
function variantOf(e: StandInEntry, c: CollectorInfo, size: number | null): { kind: VariantKind; label: string } {
  const set = special.get(e.set);
  if (set) return { kind: 'showcase', label: set.name };
  if (c.suffix === '*') return { kind: 'overnumbered', label: 'Overnumber, Signature' };
  if ((c.form === 'fraction' || c.form === 'plain') && size !== null && c.number !== null && c.number > size) {
    return { kind: 'overnumbered', label: 'Overnumber' };
  }
  if (e.promo === true || (c.suffix !== null && c.suffix !== 'A')) return { kind: 'promo', label: 'Promo' };
  if (c.suffix === 'A') return { kind: 'alt-art', label: 'Alt Art' };
  return { kind: 'base', label: 'Base' };
}

/** The snapshot fields `Printing` doesn't type; a stand-in fills them as CARD-084 says. */
interface SnapshotPrinting extends Printing {
  media?: unknown;
  orientation?: string | null;
}
interface StandInPrinting extends SnapshotPrinting {
  collector: CollectorInfo;
  newUntil: null;
  altText: null;
  illustratorIds: string[];
  extra: Record<string, unknown>;
}

const priceOf = (e: StandInEntry): TcgPrice => ({
  id: e.id,
  ...(typeof e.n === 'number' && Number.isFinite(e.n) ? { n: e.n } : {}),
  ...(typeof e.f === 'number' && Number.isFinite(e.f) ? { f: e.f } : {}),
});

/** The snapshot catalog with the list's stand-ins, and their prices. `doc` = `readStandInDoc`'s answer. */
export function withStandIns(base: CollectionCatalogView, doc: StandInDoc | null): StandInJoin {
  if (!doc) return { view: base, prices: null };
  const sizes = new Map(base.sets.map((s) => [s.code, s.size ?? null]));
  const byCode = new Map<string, Printing[]>();
  for (const p of Object.values(base.printings)) {
    const k = `${p.setCode}|${collectorKey(p.collectorNumber).key}`;
    const list = byCode.get(k);
    if (list) list.push(p);
    else byCode.set(k, [p]);
  }
  const suffixOf = (p: Printing) => collectorKey(p.collectorNumber).suffix;
  const added: Record<string, Printing> = {};
  const offered = new Map<string, string[]>();
  const own: Record<string, TcgPrice> = {};
  const same: Record<string, string> = {};
  const has = (id: string) => Object.hasOwn(base.printings, id) || Object.hasOwn(added, id);

  /** CARD-087 (a), (c): the Riot printing that replaces a stand-in. */
  const riotFor = (e: StandInEntry, c: CollectorInfo): Printing | undefined => {
    const exact = byCode.get(`${e.set}|${c.key}`)?.find((p) => p.cardKey === e.cardKey && suffixOf(p) === c.suffix);
    if (exact || c.suffix !== '*') return exact;
    const signed = base.cards[e.cardKey].printingIds
      .map((id) => base.printings[id])
      .filter((p) => !!p && p.setCode === e.set && suffixOf(p) === '*');
    return signed.length === 1 ? signed[0] : undefined;
  };

  /** Stores the printing `id` reads as, under `id`: with the looks of `target`, and its price unless the list is off. */
  const alias = (id: string, target: Printing, off: boolean) => {
    if (has(id)) return;
    added[id] = { ...target, printingId: id, aliasOf: target.printingId, ...(off ? { aliasOff: true as const } : {}) };
    if (off) return;
    if (own[target.printingId]) own[id] = own[target.printingId];
    else if (!target.standIn) same[id] = target.printingId;
  };

  /** What a list entry reads as in this snapshot, by entry id. */
  const targets = new Map<string, { cardKey: string; printing: Printing; off: boolean }>();
  for (const [id, e] of Object.entries(doc.s)) {
    if (!usable(e, base, sizes)) continue;
    const c = collectorKey(e.number);
    const riot = riotFor(e, c);
    const defaultPrinting = base.printings[base.cards[e.cardKey].defaultPrintingId];
    // CARD-087 (d): Riot gave this very id to another card.
    const readId = Object.hasOwn(base.printings, id) && base.printings[id].cardKey !== e.cardKey ? `${id}!${e.cardKey}` : id;
    if (riot || !doc.enabled) {
      const printing = riot ?? defaultPrinting; // CARD-091: off, an owned copy shows as Riot's default printing
      if (!printing) continue;
      alias(readId, printing, !riot);
      targets.set(id, { cardKey: e.cardKey, printing, off: !riot });
      continue;
    }
    const picture: SnapshotPrinting | undefined =
      byCode.get(`${e.set}|${c.key}`)?.find((p) => p.cardKey === e.cardKey && suffixOf(p) === null) ?? defaultPrinting;
    if (!picture) continue;
    const variant = variantOf(e, c, sizes.get(e.set) ?? null);
    const set = special.get(e.set);
    const printing: StandInPrinting = {
      printingId: readId,
      cardKey: e.cardKey,
      setCode: e.set,
      collectorNumber: e.number,
      collector: c,
      publicCode: `${e.set}-${e.number}`,
      rarity: null,
      variant: { ...variant, evidence: 'stand-in' },
      recordTypes: variant.label.split(', '),
      orientation: picture.orientation ?? null,
      newUntil: null,
      altText: null,
      illustratorIds: [],
      media: picture.media ?? { cardImage: null, illustration: null },
      art: picture.art,
      extra: {},
      standIn: true,
      imagePrintingId: picture.printingId,
      ...(set ? { setName: set.name, setRank: set.rank } : {}),
      // SPEC-007 COLL-140 (2): foil only by its kind of product.
      ...(set || e.promo === true || c.suffix === 'B' ? { foilOnly: true as const } : {}),
      ...(e.gone === true ? { gone: true as const } : {}),
    };
    added[readId] = printing;
    targets.set(id, { cardKey: e.cardKey, printing, off: false });
    if (e.gone === true) continue; // CARD-090: shown where owned, never offered, no price
    own[readId] = priceOf(e);
    const ids = offered.get(e.cardKey);
    if (ids) ids.push(readId);
    else offered.set(e.cardKey, [readId]);
  }

  // CARD-088 (2): a renumbered id reads as its current entry; a Riot printing of the same card under that id wins (1).
  for (const [old, current] of Object.entries(doc.was)) {
    const t = targets.get(current);
    if (!t) continue;
    const taken = Object.hasOwn(base.printings, old) && base.printings[old].cardKey !== t.cardKey;
    alias(taken ? `${old}!${t.cardKey}` : old, t.printing, t.off);
    if (!targets.has(old)) targets.set(old, t);
  }
  // CARD-088 (3): `<x>!<cardKey>` with no entry of its own reads as `<x>`.
  for (const [id, t] of targets) if (!id.includes('!')) alias(`${id}!${t.cardKey}`, t.printing, t.off);

  const printings = { ...base.printings, ...added };
  let cards = base.cards;
  if (offered.size) {
    const order = makePrintingComparator(base.sets);
    cards = { ...base.cards };
    for (const [cardKey, ids] of offered) {
      const card: PlayableCard = base.cards[cardKey];
      const all = [...card.printingIds, ...ids];
      cards[cardKey] = {
        ...card,
        printingIds: all.every((id) => printings[id]) ? all.sort((a, b) => order(printings[a], printings[b])) : all,
      };
    }
  }
  return { view: { ...base, cards, printings, riot: base }, prices: { own, same } };
}
