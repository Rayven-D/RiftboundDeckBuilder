import { type PlaceMark, cleanMarks } from '@shared/marks';
import type { CardKey, CopyKey, IsoDateTime, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import { CopiesLedger, NONE, deckListOrder, deckPlace, folderOrder, folderPlace } from './copies';
import type { PlaceRef, PlacesInput } from './types';

/**
 * SPEC-003 0.40 IMP-083 (m) (H-1641 foil, H-1765 promo; RJ 2026-12-23: "A user can mark any number of their copies of a
 * card as foiled."; RJ 2026-12-24: "add a promo control beside the foil one"; everything below *default, proposed*):
 * `setMark(cardKey, copyKey, scope, mark, n, match)`, the in-app marking of the Collection card dialog (SPEC-007
 * COLL-139, COLL-143, COLL-144). Pure: no Angular, no storage.
 *
 * (m1) Foil and promo are two independent marks. It sets how many copies of copy key c in a scope carry one of them
 * (foil: `f` + `fp`; promo: `p` + `fp`) to n by **turning that mark on or off** on copies already there: no copy is
 * added, removed or moved, the other mark's number never changes, and 0 ≤ n ≤ every copy of c in the scope.
 * (m2) The copies whose other mark is as `match` says are taken from every place first, then the rest. Inside each group
 * a raise takes Card Inbox, then folders in folder order, then decks in Decks list order; a lowering the reverse. A
 * locked deck may be relabelled; a deck the app can only read (saved by a newer version, or held for an Undo) is skipped
 * and its copies do not count towards the maximum. (m3) `marks[c]`, each folder's `placementMarks` and each deck's
 * `copyMarks` change by their share (Card Inbox is the remainder, COPY-108 (a)); unlike COPY-109's repair this is a user
 * change, so the changed records get new change times.
 */

/** The mark a control sets. */
export type MarkName = 'foil' | 'promo';

/** The scope of a change: Master collection, In decks, or one place. */
export type MarkScope = { readonly kind: 'master' } | { readonly kind: 'decks' } | PlaceRef;

/** What turning a mark on does: [without it, with it], for copies whose other mark is off and on. */
const TURNS: Record<MarkName, { readonly otherOff: readonly [PlaceMark, PlaceMark]; readonly otherOn: readonly [PlaceMark, PlaceMark] }> = {
  foil: { otherOff: ['n', 'f'], otherOn: ['p', 'fp'] },
  promo: { otherOff: ['n', 'p'], otherOn: ['f', 'fp'] },
};

/** The kinds that carry a mark: foil `f`, `fp`; promo `p`, `fp`. */
export const kindsWith = (mark: MarkName): readonly PlaceMark[] => [TURNS[mark].otherOff[1], TURNS[mark].otherOn[1]];

/** The copies in the scope that carry the mark, and all its copies there (COLL-139 (b), COLL-143 (c)). */
export interface MarkCount {
  readonly count: number;
  readonly max: number;
}

/** A planned change: the records to write (only those that change), and the counts before and after. */
export interface MarkPlan {
  readonly collection: StoredCollection;
  /** The folders record when a folder's marks change, else null. */
  readonly folders: StoredFolders | null;
  /** Every deck whose marks change, with `copiesUpdatedAt = now` (`updatedAt` unchanged, COPY-101). */
  readonly decks: UserDeck[];
  readonly before: number;
  readonly after: number;
  readonly max: number;
}

type MarkInput = Pick<PlacesInput, 'collection' | 'folders' | 'decks' | 'readOnlyDeckIds'>;
/** One place's copies of the copy key, by kind. */
type Share = { readonly place: PlaceRef } & Readonly<Record<PlaceMark, number>>;

const readOnly = (input: MarkInput, d: UserDeck): boolean => !!input.readOnlyDeckIds?.has(d.id) || (d.schemaVersion as number) > 1;

/** The places of a scope in raise order (IMP-083 (m2)); a read-only deck is not among them. */
export function markPlaces(input: MarkInput, scope: MarkScope): PlaceRef[] {
  const seen = new Set<string>();
  const decks = deckListOrder(input.decks.filter((d) => !readOnly(input, d) && (seen.has(d.id) ? false : (seen.add(d.id), true)))).map((d) => deckPlace(d.id));
  if (scope.kind === 'master') return [NONE, ...folderOrder(input.folders.folders).map((f) => folderPlace(f.id)), ...decks];
  if (scope.kind === 'decks') return decks;
  if (scope.kind === 'folder') return input.folders.folders.some((f) => f.id === scope.folderId) ? [scope] : [];
  if (scope.kind === 'deck') return decks.filter((p) => p.kind === 'deck' && p.deckId === scope.deckId);
  return [NONE];
}

function shares(L: CopiesLedger, input: MarkInput, k: CardKey, ck: CopyKey, scope: MarkScope): Share[] {
  const at = (place: PlaceRef, x: PlaceMark) => L.kindAt(place, k, ck, x);
  return markPlaces(input, scope).map((place) => ({ place, n: at(place, 'n'), f: at(place, 'f'), p: at(place, 'p'), fp: at(place, 'fp') }));
}

function countOf(s: readonly Share[], mark: MarkName): MarkCount {
  const [a, b] = kindsWith(mark);
  return { count: s.reduce((t, x) => t + x[a] + x[b], 0), max: s.reduce((t, x) => t + x.n + x.f + x.p + x.fp, 0) };
}

/** COLL-139 (b), COLL-143 (c): the copies of (card, copy key) in a scope that carry `mark`, of all its copies there. */
export function markCount(input: MarkInput, cardKey: CardKey, ck: CopyKey, scope: MarkScope, mark: MarkName): MarkCount {
  return countOf(shares(new CopiesLedger(input.collection, input.folders, input.decks), input, cardKey, ck, scope), mark);
}

/**
 * IMP-083 (m1) to (m3): the records that set the copies of (card, copy key) in `scope` that carry `mark` to `n`; `match`
 * = the copies to change first have the other mark on (COLL-144 (b): as the tile shown has it). `'refused'` when n is
 * not a whole number from 0 to the maximum (AC 80: 5 of 4); null when nothing changes.
 */
export function planSetMark(
  input: MarkInput,
  cardKey: CardKey,
  ck: CopyKey,
  scope: MarkScope,
  mark: MarkName,
  n: number,
  match: boolean,
  now: IsoDateTime,
): MarkPlan | 'refused' | null {
  const L = new CopiesLedger(input.collection, input.folders, input.decks);
  // Every place's share is read before any relabel: Card Inbox's is the remainder of the collection's marks.
  const s = shares(L, input, cardKey, ck, scope);
  const { count: before, max } = countOf(s, mark);
  if (!Number.isInteger(n) || n < 0 || n > max) return 'refused';
  if (n === before) return null;
  const raise = n > before;
  const places = raise ? s : [...s].reverse();
  const { otherOff, otherOn } = TURNS[mark];
  const card = input.collection.cards[cardKey]!;
  const kinds: Record<PlaceMark, number> = { n: 0, f: 0, p: 0, fp: 0, ...card.marks?.[ck] };
  let left = Math.abs(n - before);
  for (const [without, withMark] of match ? [otherOn, otherOff] : [otherOff, otherOn]) {
    const [from, to] = raise ? [without, withMark] : [withMark, without];
    for (const x of places) {
      const t = Math.min(left, x[from]);
      if (t < 1) continue;
      // Card Inbox holds no marks of its own: changing `marks[c]` alone relabels its copies.
      if (x.place.kind !== 'none') L.relabel(x.place, cardKey, ck, from, to, t);
      kinds[from] -= t;
      kinds[to] += t;
      left -= t;
    }
  }
  const marks = cleanMarks({ ...card.marks, [ck]: { f: kinds.f, p: kinds.p, fp: kinds.fp } });
  const { marks: _old, ...rest } = card;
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
