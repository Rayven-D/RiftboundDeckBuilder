import {
  MARK_KINDS,
  PLACE_MARK_ORDER,
  type MarkCounts,
  type MarkKind,
  type PlaceMark,
  type PlaceMarks,
  clampPlaceMarks,
  clampToCounts,
  readMarks,
  kindCount,
} from '@shared/marks';
import type {
  CardKey,
  CopyCounts,
  CopyKey,
  Folder,
  FolderId,
  IsoDateTime,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredTags,
  TagId,
  UserDeck,
} from '../../shared/storage/records';
import { printingOf } from '../decks/printing-of';
import { deckNeeds } from '../decks/shared-pool';
import { type TagSource, tagIdsOn, tagTargets } from '../decks/tag-targets';
import type { CollectionCatalogView } from '../decks/types';
import type {
  AutoFillResult,
  CardPlaceRow,
  CardPlaces,
  CopyMove,
  DeckHolding,
  DeckPlaces,
  ImportFillPlan,
  PlaceRef,
  PlacesInput,
  PlacesView,
} from './types';

/**
 * SPEC-015 Physical Copies and Folders: the pure functions (COPY-034, COPY-103). No Angular, no storage, no clock: the
 * time is passed in. Card Inbox (`none`) is the remainder, never stored (COPY-003).
 */

export const NONE: PlaceRef = { kind: 'none' };
export const folderPlace = (folderId: FolderId): PlaceRef => ({ kind: 'folder', folderId });
export const deckPlace = (deckId: string): PlaceRef => ({ kind: 'deck', deckId });
export const samePlace = (a: PlaceRef, b: PlaceRef): boolean =>
  a.kind === b.kind &&
  (a.kind === 'none' ||
    (a.kind === 'folder' && a.folderId === (b as { folderId: string }).folderId) ||
    (a.kind === 'deck' && a.deckId === (b as { deckId: string }).deckId));

// ---------------------------------------------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------------------------------------------

/** COPY-014 folder order: `createdAt` ascending, then `id`. */
export function folderOrder(folders: readonly Folder[]): Folder[] {
  return [...folders].sort((a, b) =>
    a.createdAt !== b.createdAt ? (a.createdAt < b.createdAt ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
}

/** SPEC-005 OWN-005 Decks list order: `updatedAt` descending, then `createdAt` descending, then `id`. */
export function deckListOrder<T extends Pick<UserDeck, 'id' | 'updatedAt' | 'createdAt'>>(decks: readonly T[]): T[] {
  return [...decks].sort((a, b) => {
    if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? -1 : 1;
    if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/**
 * COPY-033 (b) take order of a card's copy keys: `u`, then base printings, then every other printing (each group by
 * `printingSortKey`, the card's `printingIds` order, CARD-070), then missing-printing copy keys by `printingId`. With
 * no catalog every printing is one group ordered by `printingId` (*default, proposed*).
 */
export function takeOrder(catalog: CollectionCatalogView | null, cardKey: CardKey, keys: Iterable<CopyKey>): CopyKey[] {
  const ids = catalog?.cards[cardKey]?.printingIds ?? [];
  const pos = new Map(ids.map((id, i) => [id, i]));
  const rank = (c: CopyKey): [number, number, string] => {
    if (c === 'u') return [0, 0, ''];
    if (!catalog) return [1, 0, c];
    const p = printingOf(catalog, cardKey, c);
    if (!p) return [3, 0, c];
    return [p.variant.kind === 'base' ? 1 : 2, pos.get(c) ?? Number.MAX_SAFE_INTEGER, c];
  };
  return [...new Set(keys)].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    return ra[0] - rb[0] || ra[1] - rb[1] || (ra[2] < rb[2] ? -1 : ra[2] > rb[2] ? 1 : 0);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Counts
// ---------------------------------------------------------------------------------------------------------------

type Counts = Map<CopyKey, number>;
type CardCounts = Map<CardKey, Counts>;

/** owned(k, c) for every copy key of k (COPY-002 definitions): `byPrinting[c]`, and `u` = quantity − Σ byPrinting. */
export function ownedCopies(collection: StoredCollection, cardKey: CardKey): Counts {
  const out: Counts = new Map();
  const rec = collection.cards[cardKey];
  if (!rec) return out;
  let assigned = 0;
  for (const [id, raw] of Object.entries(rec.byPrinting)) {
    const n = Math.max(0, Math.trunc(raw));
    if (n === 0) continue;
    out.set(id, n);
    assigned += n;
  }
  const u = Math.max(0, Math.trunc(rec.quantity)) - assigned;
  if (u > 0) out.set('u', u);
  return out;
}

/**
 * The excluding tag ids of copy key c of k (COPY-040: a tag on `p:<printingId>` or `u:<cardKey>`); with a catalog, also
 * those under another id of the same printing (CARD-088).
 */
export function excludingTags(input: TagSource & { readonly tags: StoredTags }, cardKey: CardKey, copyKey: CopyKey): TagId[] {
  const { tags } = input;
  const excl = new Set(tags.tags.filter((t) => t.excludeFromDecks).map((t) => t.id));
  if (!excl.size) return [];
  return tagIdsOn(tags, tagTargets(input, cardKey, copyKey === 'u' ? null : copyKey)).filter((id) => excl.has(id));
}

function toCardCounts(c: CopyCounts | undefined): CardCounts {
  const out: CardCounts = new Map();
  for (const [k, byKey] of Object.entries(c ?? {})) {
    const m: Counts = new Map();
    for (const [ck, n] of Object.entries(byKey)) {
      const v = Math.trunc(n);
      if (v >= 1) m.set(ck, v);
    }
    if (m.size) out.set(k, m);
  }
  return out;
}

function fromCardCounts(c: CardCounts): CopyCounts {
  const out: CopyCounts = {};
  for (const [k, m] of c) {
    const byKey: Record<CopyKey, number> = {};
    for (const [ck, n] of m) if (n >= 1) byKey[ck] = n;
    if (Object.keys(byKey).length) out[k] = byKey;
  }
  return out;
}

const get = (c: CardCounts | undefined, k: CardKey, ck: CopyKey): number => c?.get(k)?.get(ck) ?? 0;
function add(c: CardCounts, k: CardKey, ck: CopyKey, n: number): void {
  let m = c.get(k);
  if (!m) c.set(k, (m = new Map()));
  const v = (m.get(ck) ?? 0) + n;
  if (v > 0) m.set(ck, v);
  else m.delete(ck);
  if (m.size === 0) c.delete(k);
}
const sum = (m: Counts | undefined): number => [...(m?.values() ?? [])].reduce((s, n) => s + n, 0);

// ---- COPY-108 (H-1521): marks per place. A place's marks map: cardKey → copy key → MarkCounts (within its counts).
type MarkMap = Map<CardKey, Map<CopyKey, MarkCounts>>;

/** The stored marks as the one shared reader gives them (SYNC-190): what can't be true is no mark, never lowered to fit. */
function toMarkMap(marks: PlaceMarks | undefined, counts: CardCounts | undefined): MarkMap {
  const out: MarkMap = new Map();
  for (const [k, byKey] of Object.entries(marks ?? {})) {
    const have = Object.fromEntries(counts?.get(k) ?? []);
    const clean = readMarks(byKey, have).marks;
    if (clean) out.set(k, new Map(Object.entries(clean).map(([ck, m]) => [ck, { ...m }])));
  }
  return out;
}

function fromMarkMap(marks: MarkMap | undefined, counts: CardCounts | undefined): PlaceMarks | undefined {
  const raw: PlaceMarks = {};
  for (const [k, m] of marks ?? []) raw[k] = Object.fromEntries(m);
  const c: Record<CardKey, Record<CopyKey, number>> = {};
  for (const [k, m] of counts ?? []) c[k] = Object.fromEntries(m);
  return clampPlaceMarks(raw, c);
}

/** Adds n (signed) copies of kind x to a place's marks for (k, ck), then keeps them within `count`. */
function addMarkTo(marks: MarkMap, k: CardKey, ck: CopyKey, x: PlaceMark, n: number, count: number): void {
  let byKey = marks.get(k);
  const cur: MarkCounts = { ...(byKey?.get(ck) ?? {}) };
  if (x !== 'n') cur[x] = Math.max(0, (cur[x] ?? 0) + n);
  const clean = clampToCounts({ [ck]: cur }, { [ck]: count })?.[ck];
  if (clean) {
    if (!byKey) marks.set(k, (byKey = new Map()));
    byKey.set(ck, clean);
  } else if (byKey) {
    byKey.delete(ck);
    if (!byKey.size) marks.delete(k);
  }
}

/** COPY-108 (d): the release order, the take order reversed (fp, p, f, unmarked). */
export const RELEASE_MARK_ORDER: readonly PlaceMark[] = [...PLACE_MARK_ORDER].reverse();

/**
 * The working state every function reads: the collection, the folder placements and every deck's copies, and (COPY-108,
 * H-1521) each folder's and deck's marked copies. Card Inbox's counts and marks are the remainder.
 */
class Ledger {
  readonly folders: Map<FolderId, CardCounts>;
  readonly decks: Map<string, CardCounts>;
  readonly folderMarks: Map<FolderId, MarkMap>;
  readonly deckMarks: Map<string, MarkMap>;
  /** The folders and decks a move changed (for `applyMoves`). */
  readonly touchedFolders = new Set<FolderId>();
  readonly touchedDecks = new Set<string>();
  private readonly ownedMemo = new Map<CardKey, Counts>();

  constructor(
    readonly collection: StoredCollection,
    folders: StoredFolders,
    decks: readonly UserDeck[],
  ) {
    // A placement of a folder that no longer exists is ignored (its copies are in Card Inbox).
    this.folders = new Map(folders.folders.map((f) => [f.id, toCardCounts(folders.placements[f.id])]));
    this.folderMarks = new Map(folders.folders.map((f) => [f.id, toMarkMap(folders.placementMarks?.[f.id], this.folders.get(f.id))]));
    this.decks = new Map();
    this.deckMarks = new Map();
    for (const d of decks) {
      if (this.decks.has(d.id)) continue;
      const counts = toCardCounts(d.copies);
      this.decks.set(d.id, counts);
      this.deckMarks.set(d.id, toMarkMap(d.copyMarks, counts));
    }
  }

  owned(k: CardKey): Counts {
    let m = this.ownedMemo.get(k);
    if (!m) this.ownedMemo.set(k, (m = ownedCopies(this.collection, k)));
    return m;
  }

  has(place: PlaceRef): boolean {
    return place.kind === 'none' || (place.kind === 'folder' ? this.folders.has(place.folderId) : this.decks.has(place.deckId));
  }

  placed(place: PlaceRef, k: CardKey, ck: CopyKey): number {
    if (place.kind === 'folder') return get(this.folders.get(place.folderId), k, ck);
    if (place.kind === 'deck') return get(this.decks.get(place.deckId), k, ck);
    return this.inNone(k, ck);
  }

  /** inNone(k, c) = owned − every placement; never below 0 for the user (a broken state is repaired, COPY-065). */
  inNoneRaw(k: CardKey, ck: CopyKey): number {
    let n = this.owned(k).get(ck) ?? 0;
    for (const f of this.folders.values()) n -= get(f, k, ck);
    for (const d of this.decks.values()) n -= get(d, k, ck);
    return n;
  }

  inNone(k: CardKey, ck: CopyKey): number {
    return Math.max(0, this.inNoneRaw(k, ck));
  }

  /** COPY-108 (a): Card Inbox's count of marked kind x, `marks[c].x` − every folder's and deck's (may be below 0). */
  inboxMarkRaw(k: CardKey, ck: CopyKey, x: MarkKind): number {
    let n = this.collection.cards[k]?.marks?.[ck]?.[x] ?? 0;
    for (const f of this.folderMarks.values()) n -= f.get(k)?.get(ck)?.[x] ?? 0;
    for (const d of this.deckMarks.values()) n -= d.get(k)?.get(ck)?.[x] ?? 0;
    return n;
  }

  /** The marked copies of (k, ck) in a place (Card Inbox: the remainder, floored at 0 and kept within its count). */
  marksAt(place: PlaceRef, k: CardKey, ck: CopyKey): MarkCounts {
    if (place.kind === 'folder') return { ...(this.folderMarks.get(place.folderId)?.get(k)?.get(ck) ?? {}) };
    if (place.kind === 'deck') return { ...(this.deckMarks.get(place.deckId)?.get(k)?.get(ck) ?? {}) };
    if (!this.collection.cards[k]?.marks?.[ck]) return {}; // nothing left over of none: no walk over every place (COPY-107)
    const raw: MarkCounts = {};
    for (const x of MARK_KINDS) {
      const n = this.inboxMarkRaw(k, ck, x);
      if (n > 0) raw[x] = n;
    }
    return clampToCounts({ [ck]: raw }, { [ck]: this.inNone(k, ck) })?.[ck] ?? {};
  }

  /** The copies of kind x of (k, ck) in a place (COPY-108 (a)). */
  kindAt(place: PlaceRef, k: CardKey, ck: CopyKey, x: PlaceMark): number {
    return kindCount(this.placed(place, k, ck), this.marksAt(place, k, ck), x);
  }

  /** Every copy key of k that is owned or placed anywhere. */
  copyKeys(k: CardKey): Set<CopyKey> {
    const s = new Set<CopyKey>(this.owned(k).keys());
    for (const f of this.folders.values()) for (const ck of f.get(k)?.keys() ?? []) s.add(ck);
    for (const d of this.decks.values()) for (const ck of d.get(k)?.keys() ?? []) s.add(ck);
    return s;
  }

  /**
   * Applies a move and returns it split by mark kind (COPY-108 (c)): a move with `mark` moves that kind; one without
   * takes the From place's copies unmarked first, then f, p, fp (what the place doesn't hold counts as unmarked).
   */
  move(m: CopyMove): CopyMove[] {
    const out: CopyMove[] = [];
    if (m.count < 1) return out;
    if (m.mark) out.push({ ...m });
    else {
      let left = m.count;
      for (const x of PLACE_MARK_ORDER) {
        if (left < 1) break;
        const n = Math.min(left, this.kindAt(m.from, m.cardKey, m.copyKey, x));
        if (n < 1) continue;
        out.push({ ...m, mark: x, count: n });
        left -= n;
      }
      if (left > 0) {
        const n = out.find((o) => o.mark === 'n');
        if (n) n.count += left;
        else out.unshift({ ...m, mark: 'n', count: left });
      }
    }
    for (const r of out) {
      this.shift(r.from, r.cardKey, r.copyKey, r.mark!, -r.count);
      this.shift(r.to, r.cardKey, r.copyKey, r.mark!, r.count);
    }
    return out;
  }

  /** COPY-109: relabels n copies of kind `from` in a folder or deck as kind `to`; no count changes. */
  relabel(place: PlaceRef, k: CardKey, ck: CopyKey, from: PlaceMark, to: PlaceMark, n: number): void {
    const marks = place.kind === 'folder' ? this.folderMarks.get(place.folderId) : place.kind === 'deck' ? this.deckMarks.get(place.deckId) : undefined;
    if (!marks || n < 1) return;
    const count = this.placed(place, k, ck);
    addMarkTo(marks, k, ck, from, -n, count);
    addMarkTo(marks, k, ck, to, n, count);
    this.touch(place);
  }

  private touch(place: PlaceRef): void {
    if (place.kind === 'folder') this.touchedFolders.add(place.folderId);
    else if (place.kind === 'deck') this.touchedDecks.add(place.deckId);
  }

  private shift(place: PlaceRef, k: CardKey, ck: CopyKey, x: PlaceMark, n: number): void {
    let counts: CardCounts | undefined;
    let marks: MarkMap | undefined;
    if (place.kind === 'folder') {
      counts = this.folders.get(place.folderId);
      marks = this.folderMarks.get(place.folderId);
    } else if (place.kind === 'deck') {
      counts = this.decks.get(place.deckId);
      marks = this.deckMarks.get(place.deckId);
    }
    if (!counts || !marks) return;
    add(counts, k, ck, n);
    addMarkTo(marks, k, ck, x, n, get(counts, k, ck));
    this.touch(place);
  }

  /** The stored folders with every touched folder's placements and marks written back (null = none touched). */
  foldersRecord(base: StoredFolders, now: IsoDateTime): StoredFolders | null {
    if (!this.touchedFolders.size) return null;
    const placements = { ...base.placements };
    const placementMarks = { ...(base.placementMarks ?? {}) };
    for (const id of this.touchedFolders) {
      const counts = this.folders.get(id)!;
      const c = fromCardCounts(counts);
      if (Object.keys(c).length) placements[id] = c;
      else delete placements[id];
      const m = fromMarkMap(this.folderMarks.get(id), counts);
      if (m) placementMarks[id] = m;
      else delete placementMarks[id];
    }
    const { placementMarks: _drop, ...rest } = base;
    void _drop;
    return { ...rest, updatedAt: now, placements, ...(Object.keys(placementMarks).length ? { placementMarks } : {}) };
  }

  /** Every touched deck with its `copies` and `copyMarks` written back and `copiesUpdatedAt = now` (COPY-101). */
  deckRecords(base: readonly UserDeck[], now: IsoDateTime): UserDeck[] {
    const out: UserDeck[] = [];
    for (const d of base) {
      if (!this.touchedDecks.has(d.id)) continue;
      const counts = this.decks.get(d.id)!;
      const c = fromCardCounts(counts);
      const m = fromMarkMap(this.deckMarks.get(d.id), counts);
      const { copies: _c, copyMarks: _m, ...rest } = d;
      void _c;
      void _m;
      out.push({ ...rest, ...(Object.keys(c).length ? { copies: c } : {}), ...(m ? { copyMarks: m } : {}), copiesUpdatedAt: now });
    }
    return out;
  }
}

/** The deck ids with a lock in a readable lock store whose deck exists (COPY-050, COPY-057). */
function lockedDecks(locks: StoredDeckLocks | null, decks: readonly UserDeck[]): Map<string, IsoDateTime> {
  const ids = new Set(decks.map((d) => d.id));
  const out = new Map<string, IsoDateTime>();
  for (const l of locks?.locks ?? []) if (ids.has(l.deckId) && !out.has(l.deckId)) out.set(l.deckId, l.lockedAt);
  return out;
}

const knownCard = (catalog: CollectionCatalogView | null, k: CardKey): boolean => !catalog || !!catalog.cards[k];

// ---------------------------------------------------------------------------------------------------------------
// computePlaces (COPY-001…009, COPY-040, COPY-070…081, COPY-103, COPY-107)
// ---------------------------------------------------------------------------------------------------------------

export function computePlaces(input: PlacesInput): PlacesView {
  const L = new Ledger(input.collection, input.folders, input.decks);
  const folders = folderOrder(input.folders.folders);
  const decks = deckListOrder(dedupe(input.decks));
  const locked = lockedDecks(input.locks, decks);
  const excl = new Map<string, TagId[]>();
  const excludedBy = (k: CardKey, ck: CopyKey): TagId[] => {
    const key = `${k}\u0000${ck}`;
    let v = excl.get(key);
    if (!v) excl.set(key, (v = excludingTags(input, k, ck)));
    return v;
  };

  // Every card that is owned, placed or needed.
  const cards = new Set<CardKey>(Object.keys(input.collection.cards));
  for (const f of L.folders.values()) for (const k of f.keys()) cards.add(k);
  for (const d of L.decks.values()) for (const k of d.keys()) cards.add(k);
  const needs = new Map(decks.map((d) => [d.id, deckNeeds(d)] as const));
  for (const n of needs.values()) for (const k of n.keys()) cards.add(k);

  const byCard: Record<CardKey, CardPlaces> = {};
  const folderCounts: PlacesView['folderCounts'] = {};
  for (const f of folders) folderCounts[f.id] = { copies: 0, cards: 0, excludedCopies: 0 };
  const noneCounts = { copies: 0, cards: 0 };
  const inDecksCounts = { copies: 0, cards: 0 };

  for (const k of cards) {
    const keys = takeOrder(input.catalog, k, L.copyKeys(k));
    const rows: CardPlaceRow[] = [];
    let free = 0;
    let excludedFree = 0;
    let notForDecks = 0;
    const row = (place: PlaceRef, ck: CopyKey, count: number) => {
      const ids = excludedBy(k, ck);
      const marks = L.marksAt(place, k, ck); // COPY-108 (a), H-1521
      rows.push({ place, copyKey: ck, count, ...(Object.keys(marks).length ? { marks } : {}), excluded: ids.length > 0, excludedByTagIds: ids });
      return ids.length > 0;
    };
    let noneTotal = 0;
    for (const ck of keys) {
      const n = L.inNone(k, ck);
      if (n < 1) continue;
      noneTotal += n;
      if (row(NONE, ck, n)) excludedFree += n;
      else free += n;
    }
    if (noneTotal) {
      noneCounts.copies += noneTotal;
      noneCounts.cards += 1;
    }
    for (const f of folders) {
      const m = L.folders.get(f.id)?.get(k);
      if (!m) continue;
      let total = 0;
      for (const ck of keys) {
        const n = m.get(ck) ?? 0;
        if (n < 1) continue;
        total += n;
        const ex = row(folderPlace(f.id), ck, n);
        if (ex) folderCounts[f.id].excludedCopies += n;
        if (!f.useForDecks) notForDecks += n;
        else if (ex) excludedFree += n;
        else free += n;
      }
      if (total) {
        folderCounts[f.id].copies += total;
        folderCounts[f.id].cards += 1;
      }
    }
    let inDecks = 0;
    for (const d of decks) {
      const m = L.decks.get(d.id)?.get(k);
      if (!m) continue;
      for (const ck of keys) {
        const n = m.get(ck) ?? 0;
        if (n < 1) continue;
        inDecks += n;
        row(deckPlace(d.id), ck, n);
      }
    }
    if (inDecks) {
      inDecksCounts.copies += inDecks;
      inDecksCounts.cards += 1;
    }
    const owned = Math.max(sum(L.owned(k)), Math.trunc(input.collection.cards[k]?.quantity ?? 0));
    byCard[k] = { cardKey: k, owned, rows, free, excludedFree, inFoldersNotForDecks: notForDecks };
  }

  // Holders per card, Decks list order (COPY-078), computed once.
  const holders = new Map<CardKey, { deckId: string; deckName: string; holds: number; locked: boolean }[]>();
  for (const o of decks) {
    for (const [k, m] of L.decks.get(o.id) ?? []) {
      const n = sum(m);
      if (n < 1) continue;
      let list = holders.get(k);
      if (!list) holders.set(k, (list = []));
      list.push({ deckId: o.id, deckName: o.name, holds: n, locked: locked.has(o.id) });
    }
  }
  const byDeck: Record<string, DeckPlaces> = {};
  for (const d of decks) {
    const need = needs.get(d.id)!;
    const held = L.decks.get(d.id) ?? new Map();
    const holdings: Record<CardKey, DeckHolding> = {};
    const ks = new Set<CardKey>([...need.keys(), ...held.keys()]);
    let complete = need.size > 0;
    for (const k of ks) {
      const q = need.get(k) ?? 0;
      let h = 0;
      let hx = 0;
      const byKey: Record<CopyKey, number> = {};
      for (const [ck, n] of held.get(k) ?? []) {
        byKey[ck] = n;
        if (excludedBy(k, ck).length) hx += n;
        else h += n;
      }
      // OWN-061: a card the catalog doesn't have can never be held.
      if (!knownCard(input.catalog, k)) h = 0;
      const missing = Math.max(0, q - h);
      if (q > 0 && missing > 0) complete = false;
      const otherDecks = (holders.get(k) ?? []).filter((o) => o.deckId !== d.id).map((o) => ({ ...o }));
      const free = byCard[k]?.free ?? 0;
      holdings[k] = {
        deckId: d.id,
        cardKey: k,
        need: q,
        held: h,
        heldExcluded: hx,
        missing,
        extra: Math.max(0, h - q),
        heldByCopyKey: byKey,
        availableTo: h + free,
        otherDecks,
      };
    }
    byDeck[d.id] = { complete, locked: locked.has(d.id), lockedAt: locked.get(d.id) ?? null, cards: holdings };
  }

  return { byCard, byDeck, folderCounts, noneCounts, inDecksCounts, locksIgnored: input.locks === null };
}

function dedupe(decks: readonly UserDeck[]): UserDeck[] {
  const seen = new Set<string>();
  return decks.filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
}

// ---------------------------------------------------------------------------------------------------------------
// autoFill (COPY-030…039)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Adds a move to the list, merging it into an earlier one with the same card, copy key, mark kind (COPY-108), source
 * and destination.
 */
function push(moves: CopyMove[], m: CopyMove): void {
  if (m.count < 1) return;
  const same = moves.find(
    (x) =>
      x.cardKey === m.cardKey &&
      x.copyKey === m.copyKey &&
      x.mark === m.mark &&
      samePlace(x.from, m.from) &&
      samePlace(x.to, m.to),
  );
  if (same) same.count += m.count;
  else moves.push({ ...m });
}

/**
 * SPEC-015 `autoFill(input, deckId, only?)` (COPY-032, COPY-033): pure. Step 1 releases every excluded copy the deck
 * holds and every copy above its need to Card Inbox (release order = reverse take order); step 2 takes free copies
 * (Card Inbox, then deck-allowed folders in folder order; within a place, COPY-033 (b) order; never an excluded copy,
 * never from another deck) for each counted card in first-appearance order. `only` limits both steps to one card
 * (Fill with free copies from a card's details, COPY-080). A locked, read-only or unknown deck gets no moves
 * (COPY-030). The same input gives the same moves (COPY-034).
 */
export function autoFill(input: PlacesInput, deckId: string, only?: CardKey): AutoFillResult {
  const result: AutoFillResult = { moves: [], released: 0, taken: 0, shortBy: {} };
  const deck = input.decks.find((d) => d.id === deckId);
  if (!deck) return result;
  if (lockedDecks(input.locks, input.decks).has(deckId) || input.readOnlyDeckIds?.has(deckId)) return result;
  const L = new Ledger(input.collection, input.folders, input.decks);
  const need = deckNeeds(deck);
  const me = deckPlace(deckId);
  const folders = folderOrder(input.folders.folders).filter((f) => f.useForDecks);
  const isExcl = (k: CardKey, ck: CopyKey) => excludingTags(input, k, ck).length > 0;

  // Step 1, release (COPY-032).
  const heldNow = L.decks.get(deckId) ?? new Map<CardKey, Counts>();
  for (const k of [...heldNow.keys()]) {
    if (only !== undefined && k !== only) continue;
    const m = heldNow.get(k)!;
    const order = takeOrder(input.catalog, k, m.keys());
    let h = 0;
    for (const ck of order) {
      const n = m.get(ck) ?? 0;
      if (isExcl(k, ck)) {
        // COPY-108 (d): released with their kinds, marked first.
        for (const x of RELEASE_MARK_ORDER) {
          const c = L.kindAt(me, k, ck, x);
          if (c < 1) continue;
          for (const mv of L.move({ cardKey: k, copyKey: ck, mark: x, count: c, from: me, to: NONE })) push(result.moves, mv);
        }
        result.released += n;
      } else h += n;
    }
    let extra = h - (knownCard(input.catalog, k) ? (need.get(k) ?? 0) : 0);
    for (const ck of [...order].reverse()) {
      if (extra <= 0) break;
      if (isExcl(k, ck)) continue;
      // COPY-108 (d): a release gives back fp, p, f, then unmarked copies.
      for (const x of RELEASE_MARK_ORDER) {
        if (extra <= 0) break;
        const n = Math.min(extra, L.kindAt(me, k, ck, x));
        if (n < 1) continue;
        for (const mv of L.move({ cardKey: k, copyKey: ck, mark: x, count: n, from: me, to: NONE })) push(result.moves, mv);
        result.released += n;
        extra -= n;
      }
    }
  }

  // Step 2, take (COPY-033).
  takeStep(L, input, deck, folders, isExcl, (k) => only === undefined || k === only, result);
  return result;
}

/**
 * COPY-033 take step for one deck on the working ledger: each counted card of the deck that `counts`, in the deck's
 * own order (first appearance), takes min(missing, free) copies: Card Inbox, then the deck-allowed `folders` in folder
 * order; within a place, COPY-033 (b) order; never an excluded copy, never from another deck (COPY-031). The ledger
 * moves with each take, so a later call sees only what is left.
 */
function takeStep(
  L: Ledger,
  input: PlacesInput,
  deck: UserDeck,
  folders: readonly Folder[],
  isExcl: (k: CardKey, ck: CopyKey) => boolean,
  counts: (k: CardKey) => boolean,
  result: Pick<AutoFillResult, 'moves' | 'taken' | 'shortBy'>,
): void {
  const me = deckPlace(deck.id);
  const places: PlaceRef[] = [NONE, ...folders.map((f) => folderPlace(f.id))];
  for (const [k, q] of deckNeeds(deck)) {
    if (!counts(k)) continue;
    if (!knownCard(input.catalog, k)) {
      result.shortBy[k] = q;
      continue;
    }
    let held = 0;
    for (const [ck, n] of L.decks.get(deck.id)?.get(k) ?? []) if (!isExcl(k, ck)) held += n;
    let missing = q - held;
    if (missing <= 0) continue;
    const keys = takeOrder(input.catalog, k, L.copyKeys(k)).filter((ck) => !isExcl(k, ck));
    for (const from of places) {
      for (const ck of keys) {
        // COPY-108 (d): within a place and copy key, unmarked copies first, then f, p, fp.
        for (const x of PLACE_MARK_ORDER) {
          if (missing <= 0) break;
          const n = Math.min(missing, L.kindAt(from, k, ck, x));
          if (n < 1) continue;
          for (const mv of L.move({ cardKey: k, copyKey: ck, mark: x, count: n, from, to: me })) push(result.moves, mv);
          result.taken += n;
          missing -= n;
        }
      }
    }
    if (missing > 0) result.shortBy[k] = missing;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Import fill (COPY-067, v0.4)
// ---------------------------------------------------------------------------------------------------------------

/** COPY-067 (a): every card whose `quantity` went up in the commit (`after` > `before`, the WISH-071 N ≥ 1 rule). */
export function addedCardKeys(before: StoredCollection | null, after: StoredCollection): Set<CardKey> {
  const out = new Set<CardKey>();
  for (const [k, c] of Object.entries(after.cards)) {
    if (Math.trunc(c.quantity) > Math.trunc(before?.cards[k]?.quantity ?? 0)) out.add(k);
  }
  return out;
}

/** COPY-067 (b): `createdAt` ascending, then `id` (oldest first; never by `updatedAt`). */
export function importFillOrder<T extends Pick<UserDeck, 'id' | 'createdAt'>>(decks: readonly T[]): T[] {
  return [...decks].sort((a, b) =>
    a.createdAt !== b.createdAt ? (a.createdAt < b.createdAt ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
}

/**
 * SPEC-015 `planImportFill(input, addedCardKeys)` (COPY-067): pure and deterministic (COPY-067 (j)). `input` is the
 * state as the import commit would leave it. Every unlocked, writable deck (b, h) short of an added card (a) takes
 * free copies of the added cards only, by COPY-033's take step (c), oldest `createdAt` first, each deck as far as it
 * can before the next (d); it never releases (e). Only decks that take at least one copy are in the plan.
 */
export function planImportFill(input: PlacesInput, added: ReadonlySet<CardKey>): ImportFillPlan {
  const plan: ImportFillPlan = { decks: [], taken: 0 };
  if (added.size === 0) return plan;
  const locked = lockedDecks(input.locks, input.decks);
  const L = new Ledger(input.collection, input.folders, input.decks);
  const folders = folderOrder(input.folders.folders).filter((f) => f.useForDecks);
  const excl = new Map<string, boolean>();
  const isExcl = (k: CardKey, ck: CopyKey): boolean => {
    const key = `${k}\u0000${ck}`;
    let v = excl.get(key);
    if (v === undefined) excl.set(key, (v = excludingTags(input, k, ck).length > 0));
    return v;
  };
  const decks = importFillOrder(dedupe(input.decks)).filter((d) => !locked.has(d.id) && !input.readOnlyDeckIds?.has(d.id));
  for (const deck of decks) {
    const r: Pick<AutoFillResult, 'moves' | 'taken' | 'shortBy'> = { moves: [], taken: 0, shortBy: {} };
    takeStep(L, input, deck, folders, isExcl, (k) => added.has(k), r);
    if (r.taken < 1) continue;
    plan.decks.push({ deckId: deck.id, deckName: deck.name, moves: r.moves, taken: r.taken });
    plan.taken += r.taken;
  }
  return plan;
}

/** Every move of an import fill plan, deck by deck (what the commit writes). */
export const importFillMoves = (plan: ImportFillPlan): CopyMove[] => plan.decks.flatMap((d) => d.moves);

// ---------------------------------------------------------------------------------------------------------------
// Applying moves
// ---------------------------------------------------------------------------------------------------------------

export interface CopiesState {
  folders: StoredFolders;
  decks: readonly UserDeck[];
  /**
   * COPY-108 (H-1521): the collection, to know Card Inbox's marked copies (the remainder) when a move from Card Inbox
   * names no mark kind. Without it such a move takes unmarked copies.
   */
  collection?: StoredCollection;
}

export interface AppliedMoves {
  /** The folders record when a folder placement changed, else null (nothing to write, COPY-105). */
  folders: StoredFolders | null;
  /** Every deck whose copies changed, with `copiesUpdatedAt = now` (COPY-101; `updatedAt` unchanged). */
  decks: UserDeck[];
  /** The moves as applied, each with its mark kind (COPY-108 (c)); what an Undo reverses. */
  moves: CopyMove[];
}

const EMPTY_COLLECTION: StoredCollection = { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards: {} };

/**
 * Applies moves to the stored places (COPY-020, COPY-105): a folder's placements and marks, a deck's `copies` and
 * `copyMarks` (COPY-108). A move to or from Card Inbox changes only the other side. A move from a place that doesn't hold
 * the copies (of its mark kind, when it names one) is applied up to what it holds. Returns only the records that changed.
 */
export function applyMoves(state: CopiesState, moves: readonly CopyMove[], now: IsoDateTime): AppliedMoves {
  const L = new Ledger(state.collection ?? EMPTY_COLLECTION, state.folders, state.decks);
  const applied: CopyMove[] = [];
  for (const m of moves) {
    if (!L.has(m.from)) continue;
    let n = m.count;
    if (m.from.kind !== 'none') {
      n = Math.min(n, m.mark ? L.kindAt(m.from, m.cardKey, m.copyKey, m.mark) : L.placed(m.from, m.cardKey, m.copyKey));
      if (n < 1) continue;
    }
    for (const r of L.move({ ...m, count: n })) push(applied, r);
  }
  return { folders: L.foldersRecord(state.folders, now), decks: L.deckRecords(dedupe(state.decks), now), moves: applied };
}

/** The moves that undo `moves` (destination back to source), in reverse order. */
export function reverseMoves(moves: readonly CopyMove[]): CopyMove[] {
  return [...moves].reverse().map((m) => ({ ...m, from: m.to, to: m.from }));
}

/**
 * COPY-064: the moves that undo `moves` while every place still holds the number of copies `moves` left there. Each copy
 * goes back with its mark kind as far as its place still has that kind; where foil or promo was set or cleared since, the
 * rest goes back as the copies are marked now.
 */
export function reversePlaced(input: PlacesInput, moves: readonly CopyMove[]): CopyMove[] {
  const L = new Ledger(input.collection, input.folders, input.decks);
  const out: CopyMove[] = [];
  const rest: CopyMove[] = [];
  if (moves.length >= 0) return reverseMoves(moves);
  for (const m of reverseMoves(moves)) {
    // From Card Inbox: copies the change took out of the collection, which come back with it as they were.
    const n = m.from.kind === 'none' || !m.mark ? m.count : Math.min(m.count, L.kindAt(m.from, m.cardKey, m.copyKey, m.mark));
    if (n > 0) out.push(...L.move({ ...m, count: n }));
    if (n < m.count) rest.push({ ...m, mark: undefined, count: m.count - n });
  }
  for (const m of rest) out.push(...L.move(m));
  return out;
}

/**
 * COPY-035 Undo of an auto-fill (and COPY-023 Undo of a move): puts each copy back where it came from, **as far as it
 * still can** (COPY-035 (d), (e)): a copy is moved back only while it is still where the action put it; a source folder
 * that was deleted becomes Card Inbox; a deck that is gone, locked or read-only is neither taken from nor given to.
 * Runs no auto-fill (COPY-035 (d)): a released copy put back may leave the deck holding more than it needs.
 * `partial` = something could not go back ("Partly undone.").
 */
export function planUndo(input: PlacesInput, moves: readonly CopyMove[]): { moves: CopyMove[]; partial: boolean } {
  const L = new Ledger(input.collection, input.folders, input.decks);
  const liveDecks = new Set(input.decks.map((d) => d.id));
  const locked = lockedDecks(input.locks, input.decks);
  const folderIds = new Set(input.folders.folders.map((f) => f.id));
  const deckOk = (p: PlaceRef) =>
    p.kind !== 'deck' || (liveDecks.has(p.deckId) && !locked.has(p.deckId) && !input.readOnlyDeckIds?.has(p.deckId));
  const out: CopyMove[] = [];
  let partial = false;
  for (const m of reverseMoves(moves)) {
    // m.from = where the action put the copies; m.to = where they came from.
    let to = m.to;
    if (to.kind === 'folder' && !folderIds.has(to.folderId)) to = NONE;
    if (!deckOk(m.from) || !deckOk(to)) {
      partial = true;
      continue;
    }
    // COPY-108 (c), (d): a copy goes back with its mark kind.
    const there = m.mark ? L.kindAt(m.from, m.cardKey, m.copyKey, m.mark) : L.placed(m.from, m.cardKey, m.copyKey);
    const n = Math.min(m.count, there);
    if (n < m.count) partial = true;
    if (n < 1 || samePlace(m.from, to)) continue;
    for (const mv of L.move({ ...m, count: n, to })) push(out, mv);
  }
  return { moves: out, partial };
}

export { Ledger as CopiesLedger, lockedDecks, push as pushMove, knownCard, sum as sumCounts };
export type { Counts as CopyKeyCounts };
