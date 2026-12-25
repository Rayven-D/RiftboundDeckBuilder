import type { StoredFolders, TagTarget } from '../storage/records';
import { MARK_KINDS, type MarkKind, markOf, markedCount } from '@shared/marks';
/**
 * Collection page view model (SPEC-007 v0.7 as cut down by the approved brief
 * brain/04-UI/Collection.md rev 3; SPEC-008 holds and availability). Pure functions of the stored
 * records, the catalog, ban data and today (COLL-068): no Angular, no storage, no clock.
 *
 * - One tile per entry (COLL-001/011/012/014), from SPEC-007 `deckOwnership()` so Collection and
 *   Decks read the same entries.
 * - Locks are per card name (SHARE-002): the lock summary belongs to the card and is shown on every
 *   printing tile of it, never allocated to a printing (brief §4).
 */
import {
  availability,
  banStatus,
  cachedDeckOwnership,
  computeDeckPool,
  formatIsoDate,
  printingOf,
  tileOwnership,
} from '../../core/decks';
import type {
  BanListFile,
  CardBan,
  CardCategory,
  CardKey,
  AnyLock,
  CollectionCatalogView,
  DeckOwnershipInput,
  EntryKind,
  IsoDate,
  OwnershipState,
  PlayableCard,
  Printing,
  PrintingId,
  SharedPool,
  UserDeck,
} from '../../core/decks';
import { printingRanks } from './printing-sort';
import { catalogId } from '../../core/decks/printing-of';
import { tagTargets } from '../../core/decks/tag-targets';
import { displayName, slugDisplayName } from '../../core/cards/display-names';
import { standInNameSuffix } from '../cards/stand-in-text';
import { nameMatcher as searchNameMatcher } from '../search/card-search';
import type { SearchItem } from '../search/card-search';

// ---------------------------------------------------------------- shapes

export interface CollectionTile {
  /**
   * `p:<printingId>` or `u:<cardKey>` (SPEC-007 TagTarget). Where Riot gave the printing id to another card (CARD-087 (d))
   * `p:<printingId>|<cardKey>`, so the two cards' tiles differ; `tagTargetOf` gives the stored target.
   */
  readonly entryId: string;
  readonly kind: EntryKind;
  readonly cardKey: CardKey;
  readonly name: string;
  readonly printingId: PrintingId | null;
  /** The id its price is under, where that isn't `printingId` (CARD-087 (d): Riot gave that id to another card). */
  readonly priceId?: PrintingId;
  /** "OGN-007a Showcase" · "Printing not specified" · "Printing no longer found: OGN-005". */
  readonly printingLabel: string;
  /** COLL-103 (c): "Origins (OGN) 007a" (rarity on its own line) for a printing entry; null for unassigned and missing. */
  readonly details: string | null;
  /** COLL-004: the rarity ("Epic") on its own line under the details; null when unknown. */
  readonly rarityLine?: string | null;
  /** The stored tag targets whose tags the entry carries (CARD-088), when more than its own. */
  readonly tagTargets?: readonly TagTarget[];
  /** Copies of this entry, locked copies included (COLL-086). */
  readonly count: number;
  /** The entry carries an exclude-from-decks tag (COLL-083, display only). */
  readonly excluded: boolean;
  readonly thumbnailUrl: string | null;
  readonly fullUrl: string | null;
  /** COLL-135: `variant.kind` of the printing whose art the tile shows (ribbon "AA" / "ON"); absent = none. */
  readonly variantKind?: string | null;
  /** COLL-135 (k): that printing's `recordTypes`. */
  readonly variantRecordTypes?: readonly string[] | null;
  /** Unassigned and missing-printing tiles show the default printing with a dashed frame. */
  readonly standIn: boolean;
  /** SPEC-001 CARD-086 (H-1764): the printing is a stand-in, so its picture is a Riot printing's and the dialog says so. */
  readonly standInPicture?: true;
  /**
   * SPEC-007 COLL-137 (H-1514): a mark tile's kind (`f` FOIL, `p` PROMO, `fp` PROMO foil); absent = the unmarked copies.
   * A mark tile's `entryId` is the entry's id plus `~<kind>` (`markEntryId`); `printingLabel` stays the printing's.
   */
  readonly mark?: MarkKind;
  /** Position in the default order (COLL-031/033); the tie-breaker of every sort. */
  readonly order: number;
}

/** A deck whose card-name lock holds copies of this card (SHARE-094 (d): one entry per deck; never short, v0.6). */
export interface LockedUse {
  readonly deckId: string;
  readonly deckName: string;
  readonly hold: number;
}

export interface CardSummary {
  readonly cardKey: CardKey;
  readonly name: string;
  readonly card: PlayableCard;
  /** SPEC-007 quantity (all printings). */
  readonly owned: number;
  /** The card's tiles in set order. */
  readonly tiles: CollectionTile[];
  /** Locked decks holding ≥ 1 copy, lock order; empty when locks are unreadable (SHARE-061). */
  readonly locked: LockedUse[];
  /** Σ hold over `locked`. */
  readonly lockedCopies: number;
  readonly ban: CardBan;
}

export interface UnresolvedCard {
  readonly cardKey: CardKey;
  readonly quantity: number;
}

export interface CollectionView {
  /** Every tile in the default order (COLL-031). */
  readonly tiles: CollectionTile[];
  readonly cards: ReadonlyMap<CardKey, CardSummary>;
  /** COLL-015, in `cardKey` order. */
  readonly unresolved: UnresolvedCard[];
  /** Copies and distinct cards shown as tiles (COLL-010: the Unresolved section is not counted). */
  readonly totals: { copies: number; cards: number };
  readonly locksIgnored: boolean;
  /** The deck store couldn't be read: Could fit in isn't shown (no deck counts as "none use it"). */
  readonly decksUnreadable: boolean;
  readonly banUnknown: boolean;
  readonly pool: SharedPool;
  /** COLL-137 (H-1514): foil and promo copies have their own tiles (Collection); absent = not split. */
  readonly splitMarks?: boolean;
}

export interface CollectionViewInput {
  readonly ownership: DeckOwnershipInput;
  /** null = the deck store couldn't be read; treated as no decks, and flagged. */
  readonly decks: readonly UserDeck[] | null;
  /** null = the lock store couldn't be read (SHARE-061). */
  readonly locks: readonly AnyLock[] | null;
  /** SPEC-015 folders record (null / absent = none yet or unreadable). */
  readonly folders?: StoredFolders | null;
  /** COLL-137 (h) (H-1514): foil and promo copies get their own tiles (Collection only; a friend's collection: off). */
  readonly splitMarks?: boolean;
  /** null = ban data couldn't be loaded (COLL-008). */
  readonly banData: BanListFile | null;
  readonly today: IsoDate;
}

// ---------------------------------------------------------------- building

const KIND_ORDER: Record<EntryKind, number> = { printing: 0, unassigned: 1, 'missing-printing': 2 };

// ---------------------------------------------------------------- marks (COLL-137, H-1514)

/** COLL-137 (b): unmarked, FOIL, PROMO, PROMO foil. */
const MARK_RANK: Record<MarkKind | 'n', number> = { n: 0, f: 1, p: 2, fp: 3 };
/** COLL-137 (c): the dialog heading's word after the printing label. */
export const MARK_WORD: Record<MarkKind, string> = { f: 'Foil', p: 'Promo', fp: 'Promo foil' };
/** COLL-137 (c): ", foil" / ", promo" / ", promo foil" after the printing label in a tile's name; '' when unmarked. */
export const markNameSuffix = (mark: MarkKind | null | undefined): string => (mark ? `, ${MARK_WORD[mark].toLowerCase()}` : '');
/** The printing label with the mark word: "OGN-012 Foil" (COLL-137 (c)); the label alone when unmarked. */
export const markedLabel = (label: string, mark: MarkKind | null | undefined): string => (mark ? `${label} ${MARK_WORD[mark]}` : label);
/** A mark tile's id: the SPEC-007 entry id plus `~f` / `~p` / `~fp`; the entry id itself for unmarked copies. */
export const markEntryId = (entryId: string, mark: MarkKind | null | undefined): string => (mark ? `${entryId}~${mark}` : entryId);
/** The SPEC-007 entry id (TagTarget) of a tile id: the `~kind` suffix dropped. */
export const baseEntryId = (tileId: string): string => {
  const i = tileId.lastIndexOf('~');
  return i > 0 && MARK_KINDS.includes(tileId.slice(i + 1) as MarkKind) ? tileId.slice(0, i) : tileId;
};
/** The stored tag target of a tile id: without the `~kind` suffix and without the `|<cardKey>` of CARD-087 (d). */
export const tagTargetOf = (tileId: string): TagTarget => {
  const id = baseEntryId(tileId);
  return id.startsWith('p:') ? id.split('|')[0] : id;
};
/** The mark kind of a tile id, or null for the unmarked copies. */
export const markOfEntryId = (tileId: string): MarkKind | null => {
  const base = baseEntryId(tileId);
  return base === tileId ? null : (tileId.slice(base.length + 1) as MarkKind);
};
/** Whether a tile's copies carry the foil or the promo mark (`fp` carries both). */
export const tileHasMark = (tileId: string, mark: 'foil' | 'promo'): boolean => {
  const kind = markOfEntryId(tileId);
  return kind === 'fp' || kind === (mark === 'foil' ? 'f' : 'p');
};
/** COLL-144 (d): the tile of the same printing that differs only in `mark` (`p:X~p` and foil: `p:X~fp`). */
export const otherMarkTile = (tileId: string, mark: 'foil' | 'promo'): string =>
  markEntryId(baseEntryId(tileId), markOf(tileHasMark(tileId, 'foil') !== (mark === 'foil'), tileHasMark(tileId, 'promo') !== (mark === 'promo')));

/**
 * COLL-004: the variant label when `variant.kind` is not base / unknown: the printing's own `variant.label` ("Alt Art"),
 * else `slugDisplayName(kind)` (CARD-058 (d2), H-999), so it reads the same as the Variant filter option.
 */
export function variantLabel(p: Printing): string | null {
  if (p.variant.kind === 'base' || p.variant.kind === 'unknown') return null;
  return p.variant.label ?? slugDisplayName(p.variant.kind);
}

/** Printing code per SPEC-007: `publicCode`, else `SET-collectorNumber`. */
export function printingCode(p: Printing): string {
  return p.publicCode ?? `${p.setCode}-${p.collectorNumber}`;
}

export function buildCollectionView(input: CollectionViewInput): CollectionView {
  const own = input.ownership;
  const catalog = own.catalog;
  const ranks = printingRanks(catalog.sets, catalog.printings);
  const pool = computeDeckPool({ decks: input.decks ?? [], locks: input.locks, folders: input.folders, ownership: own });

  interface Ranked {
    tile: Omit<CollectionTile, 'order'>;
    rank: number;
    kind: number;
    markRank: number;
  }
  const ranked: Ranked[] = [];
  const unresolved: UnresolvedCard[] = [];
  const summaries = new Map<CardKey, Omit<CardSummary, 'tiles'> & { tiles: CollectionTile[] }>();
  let copies = 0;
  let cards = 0;

  for (const cardKey of Object.keys(own.collection.cards)) {
    const record = own.collection.cards[cardKey];
    const card = catalog.cards[cardKey];
    if (!card) {
      const assigned = Object.values(record.byPrinting).reduce(
        (s, n) => s + Math.max(0, Math.trunc(n)),
        0,
      );
      const quantity = Math.max(Math.max(0, Math.trunc(record.quantity)), assigned);
      if (quantity > 0) {
        unresolved.push({ cardKey, quantity });
      }
      continue;
    }
    const o = cachedDeckOwnership(own, cardKey);
    if (o.owned === 0) continue;
    copies += o.owned;
    cards++;
    const def = catalog.printings[card.defaultPrintingId] ?? null;
    for (const e of o.entries) {
      // COLL-137 (a): the entry's copies split by mark kind (Collection only); a kind with 0 copies has no tile.
      const marks = input.splitMarks ? record.marks?.[e.kind === 'unassigned' ? 'u' : (e.printingId ?? '')] : undefined;
      const parts: { mark: MarkKind | null; count: number }[] = [{ mark: null, count: Math.max(0, e.count - markedCount(marks)) }];
      for (const k of MARK_KINDS) if (marks?.[k]) parts.push({ mark: k, count: Math.min(marks[k]!, e.count) });
      const printing =
        e.kind === 'printing' && e.printingId ? (printingOf(catalog, cardKey, e.printingId) ?? null) : null;
      const shown = printing ?? def;
      // CARD-087 (d): the other card can own a printing with the same stored id, so this card's tile gets its own id.
      const readAs = e.printingId && catalogId(catalog, cardKey, e.printingId);
      const taken = !!readAs && readAs !== e.printingId;
      const targets = tagTargets(own, cardKey, e.printingId);
      const ownId = taken ? `${e.entryId}|${cardKey}` : e.entryId;
      let label: string;
      if (printing) {
        const v = variantLabel(printing);
        label = v ? `${printingCode(printing)} ${v}` : printingCode(printing);
      } else if (e.kind === 'unassigned') {
        label = 'Printing not specified';
      } else {
        label = e.printingCode
          ? `Printing no longer found: ${e.printingCode}`
          : `Printing no longer found (id ${e.printingId?.split('!')[0]})`; // CARD-082: never the part from "!"
      }
      const setName = printing
        ? (catalog.sets.find((x) => x.code === printing.setCode)?.name ?? printing.setName ?? null)
        : null;
      const details = printing
        ? [
            setName && setName !== printing.setCode
              ? `${setName} (${printing.setCode})`
              : printing.setCode,
            printing.collectorNumber,
          ]
            .filter((x): x is string => !!x)
            .join(' ') // no dot between the set and the number
        : null;
      const rarityLine = printing?.rarity ? slugDisplayName(printing.rarity) : null; // CARD-058 (d2), COLL-004: "Epic"
      for (const part of parts) {
      if (part.count < 1) continue;
      ranked.push({
        rank: ranks.get(shown?.printingId ?? '') ?? Number.MAX_SAFE_INTEGER,
        kind: KIND_ORDER[e.kind],
        markRank: MARK_RANK[part.mark ?? 'n'],
        tile: {
          entryId: markEntryId(ownId, part.mark),
          kind: e.kind,
          cardKey,
          name: displayName(card),
          printingId: e.printingId,
          ...(taken ? { priceId: readAs } : {}),
          ...(targets.length > 1 ? { tagTargets: targets } : {}),
          printingLabel: label,
          details,
          rarityLine,
          count: part.count,
          excluded: e.excluded,
          thumbnailUrl: shown?.art.thumbnailUrl ?? null,
          fullUrl: shown?.art.fullUrl ?? shown?.art.thumbnailUrl ?? null,
          variantKind: shown?.variant.kind ?? null,
          variantRecordTypes: shown?.recordTypes ?? null,
          standIn: e.kind !== 'printing',
          ...(printing?.standIn ? { standInPicture: true as const } : {}),
          ...(part.mark ? { mark: part.mark } : {}),
        },
      });
      }
    }

    const cardPool = pool.byCard[cardKey];
    const locked: LockedUse[] = [];
    if (cardPool && !pool.locksIgnored) {
      for (const u of cardPool.uses) {
        if (!u.locked || u.hold < 1) continue;
        locked.push({ deckId: u.deckId, deckName: u.deckName, hold: u.hold });
      }
    }
    summaries.set(cardKey, {
      cardKey,
      name: displayName(card),
      card,
      owned: o.owned,
      tiles: [],
      locked,
      lockedCopies: locked.reduce((s, u) => s + u.hold, 0),
      ban: input.banData
        ? banStatus(input.banData, cardKey, 'standard', 'global', input.today)
        : { status: 'unknown' },
    });
  }

  // COLL-031/033: printingSortKey of the representative printing, entry kind, cardKey, printingId.
  ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.kind - b.kind ||
      cmp(a.tile.cardKey, b.tile.cardKey) ||
      cmp(a.tile.printingId ?? '', b.tile.printingId ?? '') ||
      a.markRank - b.markRank,
  );
  const tiles = ranked.map((r, order): CollectionTile => ({ ...r.tile, order }));
  for (const t of tiles) summaries.get(t.cardKey)?.tiles.push(t);
  unresolved.sort((a, b) => cmp(a.cardKey, b.cardKey));

  return {
    tiles,
    cards: summaries,
    unresolved,
    totals: { copies, cards },
    locksIgnored: pool.locksIgnored,
    decksUnreadable: input.decks === null,
    banUnknown: input.banData === null,
    pool,
    ...(input.splitMarks ? { splitMarks: true } : {}),
  };
}

const cmp = (a: string, b: string): number => (a === b ? 0 : a < b ? -1 : 1);

// ---------------------------------------------------------------- search and sort

export type CollectionSort = 'set' | 'name' | 'copies' | 'price-asc' | 'price-desc';
export const SORTS: readonly { value: CollectionSort; label: string }[] = [
  { value: 'set', label: 'Set & number' },
  { value: 'name', label: 'Name' },
  { value: 'copies', label: 'Copies' },
];
/** COLL-141 (H-1733): offered after Copies, only while prices are shown (COLL-142 (g)). */
export const PRICE_SORTS: readonly { value: CollectionSort; label: string }[] = [
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];
export const isPriceSort = (sort: CollectionSort): sort is 'price-asc' | 'price-desc' =>
  sort === 'price-asc' || sort === 'price-desc';

/**
 * COLL-040 / SPEC-001 CARD-038: every token of `nameKey(query)` (or of `looseKey(query)`, a leading "a" / "the"
 * dropped) is a substring of the cardKey (H-1412: or of a Legend's shown name). The one matcher of SPEC-014 SEARCH-010.
 */
export const nameMatcher = searchNameMatcher;

/** COLL-034 name comparison: locale `en`, base sensitivity, numeric segments. */
const nameCollator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

/**
 * Search + one of three sorts (brief §7). Name: COLL-034. Copies: most first. Ties always fall back
 * to the default order, which never flips (COLL-033).
 */
export function queryTiles(
  tiles: readonly CollectionTile[],
  query: string,
  sort: CollectionSort,
): CollectionTile[] {
  const match = nameMatcher(query);
  return sortTiles(match ? tiles.filter((t) => match(t.cardKey, t.name)) : tiles, sort);
}

/**
 * One of the sorts (COLL-108 (b), COLL-141) over already filtered tiles; ties keep the default order. The price sorts
 * read `priceOf` (one copy's cents, PRICE-130; null = no price, last in both orders); without it they keep the default
 * order.
 */
export function sortTiles(
  tiles: readonly CollectionTile[],
  sort: CollectionSort,
  priceOf?: (tile: CollectionTile) => number | null,
): CollectionTile[] {
  const out = [...tiles];
  if (isPriceSort(sort)) {
    const dir = sort === 'price-asc' ? 1 : -1;
    const cents = (t: CollectionTile) => priceOf?.(t) ?? null;
    out.sort((a, b) => {
      const x = cents(a);
      const y = cents(b);
      if (x === null || y === null) return Number(x === null) - Number(y === null) || a.order - b.order;
      return (x - y) * dir || a.order - b.order;
    });
  } else if (sort === 'name')
    out.sort((a, b) => nameCollator.compare(a.name, b.name) || a.order - b.order);
  else if (sort === 'copies') {
    // COLL-137 (b): a printing's tiles share its sort key (all its copies here) and stay together.
    const group = new Map<string, number>();
    for (const t of tiles) group.set(baseEntryId(t.entryId), (group.get(baseEntryId(t.entryId)) ?? 0) + t.count);
    const key = (t: CollectionTile) => group.get(baseEntryId(t.entryId)) ?? t.count;
    out.sort((a, b) => key(b) - key(a) || a.order - b.order);
  }
  return out;
}

/**
 * SPEC-014 Collection host base set (SEARCH-061, COLL-111 (b)): one item per tile, matched per entry. A printing entry
 * carries its own printing; unassigned and missing-printing entries carry none, so their printing-level fields are
 * Unknown (SEARCH-002, COLL-012).
 */
export function searchItems(view: CollectionView, catalog: CollectionCatalogView): SearchItem[] {
  const out: SearchItem[] = [];
  for (const t of view.tiles) {
    const card = view.cards.get(t.cardKey)?.card;
    if (!card) continue;
    const p = t.kind === 'printing' && t.printingId ? printingOf(catalog, t.cardKey, t.printingId) : undefined;
    out.push({ id: t.entryId, tagTargets: t.tagTargets ?? [tagTargetOf(t.entryId)], card, printings: p ? [p] : [] });
  }
  return out;
}

/** Unresolved cards matching the search (COLL-015: text search applies to them). */
export function queryUnresolved(list: readonly UnresolvedCard[], query: string): UnresolvedCard[] {
  const match = nameMatcher(query);
  return match ? list.filter((u) => match(u.cardKey)) : [...list];
}

// ---------------------------------------------------------------- URL and memory (COLL-060…063)

export interface UrlQuery {
  readonly text: string;
  readonly sort: CollectionSort;
  /** Values that were not understood and dropped (COLL-062). */
  readonly ignored: number;
}

/** Reads `q` and `sort`. `sort=set` and unknown values fall back to the default. */
export function parseUrlQuery(params: { q?: string | null; sort?: string | null }): UrlQuery {
  const text = params.q ?? '';
  const raw = params.sort ?? null;
  if (raw === null || raw === '' || raw === 'set') return { text, sort: 'set', ignored: 0 };
  if (raw === 'name' || raw === 'copies' || raw === 'price-asc' || raw === 'price-desc')
    return { text, sort: raw, ignored: 0 };
  return { text, sort: 'set', ignored: 1 };
}

/** Defaults are omitted, so the default query has a clean `/collection` URL. */
export function urlParams(
  text: string,
  sort: CollectionSort,
): { q: string | null; sort: string | null } {
  return { q: text.trim() ? text : null, sort: sort === 'set' ? null : sort };
}

/** "1 filter value not found and was ignored" (COLL-062, verbatim). */
export function ignoredNotice(n: number): string | null {
  if (n < 1) return null;
  return `${n} filter ${n === 1 ? 'value' : 'values'} not found and ${n === 1 ? 'was' : 'were'} ignored`;
}

/** SPEC-007 `CollectionQuery.sort` stored in the view state for each of the sorts. */
export function storedSort(sort: CollectionSort): { field: string; dir: 'asc' | 'desc' } {
  if (isPriceSort(sort)) return { field: 'price', dir: sort === 'price-asc' ? 'asc' : 'desc' };
  return sort === 'name'
    ? { field: 'name', dir: 'asc' }
    : sort === 'copies'
      ? { field: 'quantity', dir: 'desc' }
      : { field: 'default', dir: 'asc' };
}

export function sortFromStored(v: unknown): CollectionSort {
  const { field, dir } = (v ?? {}) as { field?: unknown; dir?: unknown };
  if (field === 'price') return dir === 'desc' ? 'price-desc' : 'price-asc';
  return field === 'name' ? 'name' : field === 'quantity' ? 'copies' : 'set';
}

// ---------------------------------------------------------------- text

const n = (v: number) => v.toLocaleString('en-US');

/** "1 copy" / "3 copies". */
export function copiesText(count: number): string {
  return `${n(count)} ${count === 1 ? 'copy' : 'copies'}`;
}

/** Count line: "1,204 copies of 412 cards" (COLL-010, brief §10). */
export function countLine(copies: number, cards: number): string {
  return `${copiesText(copies)} of ${n(cards)} ${cards === 1 ? 'card' : 'cards'}`;
}

/**
 * "Showing 12 of 538 cards": distinct cards shown of the place's distinct cards, the unit of the count line ("1,204
 * copies of 538 cards"). A tile is one printing, so tiles are never counted here (UI sweep 2026-12-13 finding 3).
 */
export function showingLine(shownCards: number, totalCards: number): string {
  return `Showing ${n(shownCards)} of ${n(totalCards)} ${totalCards === 1 ? 'card' : 'cards'}`;
}

/** The number of distinct cards among tiles (several printings of one card count once). */
export function distinctCards(tiles: readonly { readonly cardKey: string }[]): number {
  return new Set(tiles.map((t) => t.cardKey)).size;
}

/** "A", "A and B", "A, B and C". */
export function joinAnd(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Lock band: "2 of this card locked in Jinx Aggro" / "3 of this card locked in 2 decks". */
export function lockBandText(copies: number, decks: readonly string[]): string {
  const where = decks.length === 1 ? decks[0] : `${decks.length} decks`;
  return `${n(copies)} of this card locked in ${where}`;
}

export type BanVariant = 'banned' | 'upcoming' | 'unknown';

/** COLL-008/009 label for the dialog (v0.42, C33: "Banned" / "Banned from Jan 5"); null when not banned. */
export function banLabel(ban: CardBan): { variant: BanVariant; text: string } | null {
  switch (ban.status) {
    case 'banned':
      // SPEC-005 OWN-150 / SPEC-002 LEGAL-F05 (b): a placeholder-dated 2v2 ban has no date to show.
      return { variant: 'banned', text: 'Banned' };
    case 'upcoming':
      return { variant: 'upcoming', text: `Banned from ${formatIsoDate(ban.effective).replace(/,\s*\d{4}$/u, '')}` };
    case 'unknown':
      return { variant: 'unknown', text: 'Ban status unknown' };
    default:
      return null;
  }
}

/**
 * Tile button name (brief §4, components note §5): name, printing, copies, card-level lock text
 * with every deck name, ban.
 */
export function tileAccessibleName(
  tile: CollectionTile,
  card: CardSummary | undefined,
  band?: { copies: number; decks: readonly string[] } | null,
): string {
  // COLL-137 (c): ", foil" / ", promo" / ", promo foil" after the printing label; COLL-145: then ", stand-in picture".
  const parts = [tile.name, tile.printingLabel + markNameSuffix(tile.mark) + standInNameSuffix(tile.standInPicture), copiesText(tile.count)];
  if (band !== undefined) {
    // COLL-115: ", 2 in Jinx Aggro" with every deck name.
    if (band && band.copies > 0) parts.push(`${n(band.copies)} in ${joinAnd(band.decks)}`);
  } else if (card && card.lockedCopies > 0) {
    parts.push(
      `${n(card.lockedCopies)} of this card locked in ${joinAnd(card.locked.map((u) => u.deckName))}`,
    );
  }
  const ban = card?.ban;
  if (ban?.status === 'banned') parts.push('banned');
  return parts.join(', ');
}

// ---------------------------------------------------------------- dialog (brief §5)

/**
 * Art orientation known from the card's category, for `app-card-art [landscape]`: battlefields are
 * landscape, other known categories portrait, `unknown` (or no card) is measured from the image.
 */
export function landscapeFor(category: CardCategory | undefined): boolean | null {
  if (category === undefined || category === 'unknown') return null;
  return category === 'battlefield';
}

/** Page notice and dialog line when the deck store couldn't be read. */
/** COLL-109 (c), renamed with COLL-117 (H-723, *default, proposed*). */
export const DECKS_UNREADABLE = "Decks couldn't be read.";

export interface PrintingRow {
  readonly entryId: string;
  /** "2 × OGN-007". */
  readonly text: string;
  readonly current: boolean;
  /** "Show OGN-007, 2 copies". */
  readonly ariaLabel: string;
}

export interface FitRow {
  readonly deckId: string;
  readonly deckName: string;
  readonly state: OwnershipState;
  /** SHARE-040 "a of q available". */
  readonly label: string;
}

export interface CardDetail {
  readonly tile: CollectionTile;
  readonly card: CardSummary;
  /** COLL-103 (c) v0.40 (H-1212, idea B): the heading is the printing label "OGN-007a Showcase" with the chip
   *  "3 copies" (`printingCount`). */
  readonly printingLabel: string;
  readonly printingCount: string;
  /** COLL-004: the rarity on its own line under the details line; null when unknown. */
  readonly rarityLine: string | null;
  /** "1 not counted in your decks" when this entry is excluded (COLL-083). */
  readonly excludedLine: string | null;
  /** COLL-103 (c) muted details line (printing entries only). */
  readonly details: string | null;
  /** "You own 6 across all printings", or null with only one entry. */
  readonly ownedHeading: string | null;
  readonly printings: PrintingRow[];
  readonly lockedIn: { deckId: string; deckName: string; copies: string }[];
  /** Unlocked decks using the card; fully available first, then by name. */
  readonly couldFit: FitRow[];
  /**
   * Could fit in with no rows: "None of your other decks use this card." only when Locked in
   * shows, otherwise "None of your decks use this card." (brief §5.4 as corrected by the H-086 review).
   */
  readonly couldFitEmpty: string;
  /** The decks couldn't be read: show `DECKS_UNREADABLE` in place of Could fit in's rows. */
  readonly decksUnreadable: boolean;
  readonly ban: { variant: BanVariant; text: string } | null;
}

export function cardDetail(view: CollectionView, entryId: string): CardDetail | null {
  const tile = view.tiles.find((t) => t.entryId === entryId);
  const card = tile ? view.cards.get(tile.cardKey) : undefined;
  if (!tile || !card) return null;
  // COLL-104 / COLL-137 (c): one "You own" line per printing, its copies counted together (marks not split).
  const groups: { entryId: string; label: string; count: number }[] = [];
  for (const t of card.tiles) {
    const id = baseEntryId(t.entryId);
    const g = groups.find((x) => x.entryId === id);
    if (g) g.count += t.count;
    else groups.push({ entryId: id, label: t.printingLabel, count: t.count });
  }
  const many = groups.length > 1;
  const shownBase = baseEntryId(tile.entryId);

  // Runes are cards (COLL-089): Locked in and Could fit in cover them like any card.
  const couldFit: FitRow[] = [];
  for (const u of view.pool.byCard[card.cardKey]?.uses ?? []) {
    if (u.locked) continue;
    const av = availability(view.pool, u.deckId, card.cardKey);
    if (av.need < 1) continue;
    const t = tileOwnership(Math.min(av.available, av.need), av.need);
    couldFit.push({ deckId: u.deckId, deckName: u.deckName, state: t.state, label: t.label });
  }
  couldFit.sort(
    (a, b) =>
      Number(b.state === 'full') - Number(a.state === 'full') ||
      nameCollator.compare(a.deckName, b.deckName) ||
      cmp(a.deckId, b.deckId),
  );

  return {
    tile,
    card,
    printingLabel: markedLabel(tile.printingLabel, tile.mark),
    printingCount: copiesText(tile.count),
    details: tile.details,
    rarityLine: tile.rarityLine ?? null,
    excludedLine: tile.excluded ? `${n(tile.count)} not counted in your decks` : null,
    ownedHeading: many ? `You own ${n(card.owned)} across all printings` : null,
    printings: many
      ? groups.map((g) => ({
          // A printing with only marked copies opens its first mark tile.
          entryId: card.tiles.find((t) => t.entryId === g.entryId)?.entryId ?? card.tiles.find((t) => baseEntryId(t.entryId) === g.entryId)!.entryId,
          text: `${n(g.count)} × ${g.label}`,
          current: g.entryId === shownBase,
          ariaLabel: `Show ${g.label}, ${copiesText(g.count)}`,
        }))
      : [],
    lockedIn: card.locked.map((u) => ({
      deckId: u.deckId,
      deckName: u.deckName,
      copies: copiesText(u.hold),
    })),
    couldFit,
    couldFitEmpty:
      card.locked.length > 0
        ? 'None of your other decks use this card.'
        : 'None of your decks use this card.',
    decksUnreadable: view.decksUnreadable,
    ban: banLabel(card.ban),
  };
}

// ---------------------------------------------------------------- grid layout (brief §8)

/**
 * Columns for a content width: as many `tileMin` columns as fit with `gap`, at least 2 from
 * 18rem (288px) up and 1 below (brief §11.7).
 */
export function columnsFor(width: number, tileMin: number, gap: number): number {
  const cols = Math.floor((width + gap) / (tileMin + gap));
  return Math.max(width >= 288 ? 2 : 1, cols);
}

/**
 * SPEC-007 COLL-123 / SPEC-005 OWN-158 (e) (R-03, RJ 2026-12-01 "3-across compact grid", "Yes, everywhere"): at 40rem
 * and below the grid is three tiles across with an 8 px gap (Brief H-786 §3.1: 109 px tiles at 375 px), whatever the
 * width; above 40rem the column minimum decides (`columnsFor`).
 */
export const PHONE_GRID = { columns: 3, gap: 8 } as const;

/** The Collection grid's columns and gap: the phone rule, else `columnsFor` with the tablet / desktop gap. */
export function gridLayout(width: number, tileMin: number, size: 'phone' | 'tablet' | 'desktop'): { cols: number; gap: number } {
  if (size === 'phone') return { cols: PHONE_GRID.columns, gap: PHONE_GRID.gap };
  const gap = size === 'desktop' ? 16 : 12;
  return { cols: columnsFor(width, tileMin, gap), gap };
}

/** Row height of the virtual scroll: tile width × 88/63 plus the row gap. */
export function rowHeightFor(width: number, cols: number, gap: number): number {
  const tile = (width - gap * (cols - 1)) / cols;
  return Math.round(tile * (88 / 63) + gap);
}

export function chunkRows<T>(items: readonly T[], cols: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return rows;
}

/** Roving-focus target for a grid key (brief §7, components note §5); null = not a grid key. */
export function gridMove(
  key: string,
  ctrl: boolean,
  index: number,
  total: number,
  cols: number,
): number | null {
  if (total === 0) return null;
  const rowStart = index - (index % cols);
  let next: number;
  switch (key) {
    case 'ArrowRight':
      next = index + 1;
      break;
    case 'ArrowLeft':
      next = index - 1;
      break;
    case 'ArrowDown':
      next = index + cols;
      break;
    case 'ArrowUp':
      next = index - cols;
      break;
    case 'Home':
      next = ctrl ? 0 : rowStart;
      break;
    case 'End':
      next = ctrl ? total - 1 : Math.min(rowStart + cols - 1, total - 1);
      break;
    default:
      return null;
  }
  return next < 0 || next >= total ? index : next;
}
