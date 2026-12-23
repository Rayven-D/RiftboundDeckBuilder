import { type MarkCounts, cleanMarks } from '@shared/marks';
import type { CardKey, CopyKey, IsoDateTime, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import { CopiesLedger, NONE, deckListOrder, deckPlace, folderOrder, folderPlace } from './copies';
import type { PlaceRef, PlacesInput } from './types';

/**
 * SPEC-003 0.38 IMP-083 (m) (H-1641; RJ 2026-12-23: "A user can mark any number of their copies of a card as foiled.";
 * everything below *default, proposed*, Open question H-1640): `setFoil(cardKey, copyKey, scope, n)`, the in-app foil
 * mark of the Collection card dialog's Foil copies control (SPEC-007 COLL-139). Pure: no Angular, no storage.
 *
 * (m1) It sets the foil-only (`f`) copies of copy key c in a scope to n by **relabelling** copies between unmarked and
 * `f`: no copy is added, removed or moved, promo kinds (`p`, `fp`) are never touched, and 0 ≤ n ≤ unmarked + `f`.
 * (m2) A scope is one place (Card Inbox, a folder, one deck), In decks (every deck, Decks list order) or Master
 * collection (Card Inbox first, then folders in folder order, then decks in Decks list order); a lowering takes `f`
 * copies in the reverse order. A locked deck may be relabelled; a deck the app can only read (saved by a newer version,
 * or held for an Undo) is skipped and its copies do not count towards the maximum. (m3) `marks[c].f` changes by the
 * delta, each folder's `placementMarks` and each deck's `copyMarks` by its share (Card Inbox is the remainder, COPY-108
 * (a)); unlike COPY-109's repair this is a user change, so the changed records get new change times.
 */

/** The scope of a foil change: Master collection, In decks, or one place. */
export type FoilScope = { readonly kind: 'master' } | { readonly kind: 'decks' } | PlaceRef;

/** One place's share of the copies a change can relabel: its unmarked and foil-only copies of the copy key. */
interface Share {
  readonly place: PlaceRef;
  readonly unmarked: number;
  readonly foil: number;
}

/** The foil-only copies in the scope and the most it can hold (unmarked + `f`; promo kinds never counted). */
export interface FoilCount {
  readonly foil: number;
  readonly max: number;
}

/** A planned change: the records to write (only those that change), and the counts before and after. */
export interface FoilPlan {
  readonly collection: StoredCollection;
  /** The folders record when a folder's marks change, else null. */
  readonly folders: StoredFolders | null;
  /** Every deck whose marks change, with `copiesUpdatedAt = now` (`updatedAt` unchanged, COPY-101). */
  readonly decks: UserDeck[];
  readonly before: number;
  readonly after: number;
  readonly max: number;
}

type FoilInput = Pick<PlacesInput, 'collection' | 'folders' | 'decks' | 'readOnlyDeckIds'>;

const readOnly = (input: FoilInput, d: UserDeck): boolean => !!input.readOnlyDeckIds?.has(d.id) || (d.schemaVersion as number) > 1;

/** The places of a scope in raise order (IMP-083 (m2)); a read-only deck is not among them. */
export function foilPlaces(input: FoilInput, scope: FoilScope): PlaceRef[] {
  const seen = new Set<string>();
  const decks = deckListOrder(input.decks.filter((d) => !readOnly(input, d) && (seen.has(d.id) ? false : (seen.add(d.id), true)))).map((d) => deckPlace(d.id));
  if (scope.kind === 'master') return [NONE, ...folderOrder(input.folders.folders).map((f) => folderPlace(f.id)), ...decks];
  if (scope.kind === 'decks') return decks;
  if (scope.kind === 'folder') return input.folders.folders.some((f) => f.id === scope.folderId) ? [scope] : [];
  if (scope.kind === 'deck') return decks.filter((p) => p.kind === 'deck' && p.deckId === scope.deckId);
  return [NONE];
}

function shares(L: CopiesLedger, input: FoilInput, k: CardKey, ck: CopyKey, scope: FoilScope): Share[] {
  return foilPlaces(input, scope).map((place) => ({ place, unmarked: L.kindAt(place, k, ck, 'n'), foil: L.kindAt(place, k, ck, 'f') }));
}

/** COLL-139 (b): the foil-only copies of (card, copy key) in a scope, and `<m>`, its unmarked plus foil-only copies. */
export function foilCount(input: FoilInput, cardKey: CardKey, ck: CopyKey, scope: FoilScope): FoilCount {
  const L = new CopiesLedger(input.collection, input.folders, input.decks);
  const s = shares(L, input, cardKey, ck, scope);
  const foil = s.reduce((t, x) => t + x.foil, 0);
  return { foil, max: foil + s.reduce((t, x) => t + x.unmarked, 0) };
}

/**
 * IMP-083 (m1) to (m3): the records that set the foil-only copies of (card, copy key) in `scope` to `n`.
 * `'refused'` when n is not a whole number from 0 to the maximum (AC 80: 5 of 4); null when nothing changes.
 */
export function planSetFoil(input: FoilInput, cardKey: CardKey, ck: CopyKey, scope: FoilScope, n: number, now: IsoDateTime): FoilPlan | 'refused' | null {
  const L = new CopiesLedger(input.collection, input.folders, input.decks);
  // Every place's share is read before any relabel: Card Inbox's is the remainder of the collection's marks.
  const s = shares(L, input, cardKey, ck, scope);
  const before = s.reduce((t, x) => t + x.foil, 0);
  const max = before + s.reduce((t, x) => t + x.unmarked, 0);
  if (!Number.isInteger(n) || n < 0 || n > max) return 'refused';
  if (n === before) return null;
  let left = Math.abs(n - before);
  const raise = n > before;
  let total = 0;
  for (const x of raise ? s : [...s].reverse()) {
    if (left < 1) break;
    const t = Math.min(left, raise ? x.unmarked : x.foil);
    if (t < 1) continue;
    // Card Inbox holds no marks of its own: raising `marks[c].f` alone relabels its copies.
    if (x.place.kind !== 'none') L.relabel(x.place, cardKey, ck, raise ? 'n' : 'f', raise ? 'f' : 'n', t);
    total += raise ? t : -t;
    left -= t;
  }
  const card = input.collection.cards[cardKey];
  const cur: MarkCounts = { ...(card?.marks?.[ck] ?? {}) };
  cur.f = (cur.f ?? 0) + total;
  const marks = cleanMarks({ ...(card?.marks ?? {}), [ck]: cur });
  const { marks: _old, ...rest } = card!;
  void _old;
  const collection: StoredCollection = {
    ...input.collection,
    updatedAt: now,
    cards: { ...input.collection.cards, [cardKey]: { ...rest, ...(marks ? { marks } : {}) } },
  };
  return {
    collection,
    folders: L.foldersRecord(input.folders, now),
    decks: L.deckRecords(input.decks, now),
    before,
    after: n,
    max,
  };
}
