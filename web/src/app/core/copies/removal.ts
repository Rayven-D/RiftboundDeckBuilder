import type {
  CardKey,
  CopyKey,
  IsoDateTime,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  UserDeck,
} from '../../shared/storage/records';
import {
  CopiesLedger,
  NONE,
  applyMoves,
  deckListOrder,
  deckPlace,
  folderOrder,
  folderPlace,
  lockedDecks,
  ownedCopies,
  pushMove,
  takeOrder,
} from './copies';
import type { CopyMove, PlaceRef, PlacesInput, RemovalLine, RemovalPlan } from './types';

/** Newest lock first (COPY-062, COPY-065): `lockedAt` descending, then deck id. */
function newestLockFirst(locked: ReadonlyMap<string, IsoDateTime>, decks: readonly UserDeck[]): UserDeck[] {
  return decks
    .filter((d) => locked.has(d.id))
    .sort((a, b) => {
      const la = locked.get(a.id)!;
      const lb = locked.get(b.id)!;
      return la !== lb ? (la > lb ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
}

/** The places a removal or a repair takes from, in the COPY-062 / COPY-065 order. */
function removalSources(input: PlacesInput, opts: { foldersNotForDecksFirst: boolean }) {
  const locked = lockedDecks(input.locks, input.decks);
  const writable = input.decks.filter((d) => !input.readOnlyDeckIds?.has(d.id));
  const newestFolders = folderOrder(input.folders.folders).reverse();
  const folders = opts.foldersNotForDecksFirst
    ? [...newestFolders.filter((f) => !f.useForDecks), ...newestFolders.filter((f) => f.useForDecks)]
    : newestFolders;
  const unlocked = deckListOrder(writable.filter((d) => !locked.has(d.id))).reverse();
  const lockedNewest = newestLockFirst(locked, writable);
  return {
    locked,
    places: [
      ...folders.map((f) => folderPlace(f.id)),
      ...unlocked.map((d) => deckPlace(d.id)),
      ...lockedNewest.map((d) => deckPlace(d.id)),
    ] as PlaceRef[],
    lockedNewest,
    unlocked,
  };
}

/**
 * SPEC-015 `planRemoval(input, after)` (COPY-061…063): pure. For every (card, copy key) the change lowers, the copies
 * come from Card Inbox first (`fromNone`); then, when the same change adds another copy key of that card (COPY-063, a
 * printing change), decks holding the removed copy key **re-key** their copies to the new one and keep their count
 * (`reKeyed`: locked decks first, newest lock first, so they stay locked; then unlocked decks, least recently updated
 * first; *default, proposed*: the deck physically keeps the same cards); what is left becomes a "Where should the rest
 * come from?" line with every place holding it and the RJ-approved default suggestion (folders not used for decks,
 * then deck-allowed folders, newest folder first; then unlocked decks, least recently updated first; then locked
 * decks, newest lock first). Read-only decks are never offered (they can't be written, COPY-008).
 */
export function planRemoval(input: PlacesInput, after: StoredCollection): RemovalPlan {
  const L = new CopiesLedger(input.collection, input.folders, input.decks);
  const plan: RemovalPlan = { fromNone: [], lines: [], reKeyed: [] };
  const src = removalSources(input, { foldersNotForDecksFirst: true });
  const cards = new Set<CardKey>([...Object.keys(input.collection.cards), ...Object.keys(after.cards)]);
  for (const k of cards) {
    const before = L.owned(k);
    const now = ownedCopies(after, k);
    const gain = new Map<CopyKey, number>();
    for (const ck of takeOrder(input.catalog, k, now.keys())) {
      const g = (now.get(ck) ?? 0) - (before.get(ck) ?? 0);
      if (g > 0) gain.set(ck, g);
    }
    for (const ck of takeOrder(input.catalog, k, before.keys())) {
      let r = (before.get(ck) ?? 0) - (now.get(ck) ?? 0);
      if (r <= 0) continue;
      const fromNone = Math.min(r, L.inNone(k, ck));
      if (fromNone > 0) {
        pushMove(plan.fromNone, { cardKey: k, copyKey: ck, count: fromNone, from: NONE, to: NONE });
        r -= fromNone;
      }
      // COPY-063: re-key deck copies to the newly added printing(s) of the same card.
      for (const d of [...src.lockedNewest, ...src.unlocked]) {
        if (r <= 0) break;
        const place = deckPlace(d.id);
        let h = Math.min(r, L.placed(place, k, ck));
        for (const [gk, g] of gain) {
          if (h <= 0) break;
          const n = Math.min(h, g);
          if (n < 1) continue;
          const out = { cardKey: k, copyKey: ck, count: n, from: place, to: NONE };
          const back = { cardKey: k, copyKey: gk, count: n, from: NONE, to: place };
          for (const r of L.move(out)) pushMove(plan.reKeyed, r);
          for (const r of L.move(back)) pushMove(plan.reKeyed, r);
          gain.set(gk, g - n);
          h -= n;
          r -= n;
        }
      }
      if (r <= 0) continue;
      const line: RemovalLine = { cardKey: k, copyKey: ck, toRemove: r, options: [] };
      let left = r;
      for (const place of src.places) {
        const has = L.placed(place, k, ck);
        if (has < 1) continue;
        const suggested = Math.min(has, left);
        left -= suggested;
        line.options.push({
          place,
          has,
          suggested,
          unlocksDeck: place.kind === 'deck' && src.locked.has(place.deckId),
        });
      }
      plan.lines.push(line);
    }
  }
  return plan;
}

/** A user's answer to the removal step: per line, how many copies to take from each place (steppers add up). */
export type RemovalChoice = { cardKey: CardKey; copyKey: CopyKey; place: PlaceRef; count: number }[];

/** The suggested choice of a plan (COPY-062 **Use suggested**). */
export function suggestedChoice(plan: RemovalPlan): RemovalChoice {
  return plan.lines.flatMap((l) =>
    l.options.filter((o) => o.suggested > 0).map((o) => ({ cardKey: l.cardKey, copyKey: l.copyKey, place: o.place, count: o.suggested })),
  );
}

/** COPY-062 Continue is enabled only when each line's steppers add up to its `toRemove`. */
export function choiceComplete(plan: RemovalPlan, choice: RemovalChoice): boolean {
  return plan.lines.every((l) => {
    let total = 0;
    for (const c of choice) if (c.cardKey === l.cardKey && c.copyKey === l.copyKey) total += c.count;
    return total === l.toRemove;
  });
}

/**
 * The moves a confirmed removal writes: the re-keyed deck copies, then every chosen place's copies out (they leave the
 * collection with it); and the locked decks that lose copies, which are unlocked (COPY-056).
 */
export function removalMoves(input: PlacesInput, plan: RemovalPlan, choice: RemovalChoice): { moves: CopyMove[]; unlockedDeckIds: string[] } {
  const locked = lockedDecks(input.locks, input.decks);
  const moves: CopyMove[] = [...plan.reKeyed.map((m) => ({ ...m }))];
  const unlocked = new Set<string>();
  for (const c of choice) {
    if (c.count < 1 || c.place.kind === 'none') continue;
    pushMove(moves, { cardKey: c.cardKey, copyKey: c.copyKey, count: c.count, from: c.place, to: NONE });
    if (c.place.kind === 'deck' && locked.has(c.place.deckId)) unlocked.add(c.place.deckId);
  }
  return { moves, unlockedDeckIds: [...unlocked] };
}

// ---------------------------------------------------------------------------------------------------------------
// repairPlacements (COPY-065)
// ---------------------------------------------------------------------------------------------------------------

/**
 * SPEC-015 `repairPlacements(input)` (COPY-004, COPY-065): pure. Where the folders and decks place more copies of a
 * (card, copy key) than the collection owns, placements are removed until the invariant holds, in this order: folders
 * (newest first), unlocked decks (least recently updated first), locked decks (newest lock first). A locked deck that
 * loses copies is unlocked (COPY-056). Read-only decks are left as they are (they can't be written, COPY-008;
 * *default, proposed*). Moves go to `none` (the copies are no longer owned).
 */
export function repairPlacements(input: PlacesInput): { moves: CopyMove[]; unlockedDeckIds: string[] } {
  const L = new CopiesLedger(input.collection, input.folders, input.decks);
  const src = removalSources(input, { foldersNotForDecksFirst: false });
  const moves: CopyMove[] = [];
  const unlocked = new Set<string>();
  const cards = new Set<CardKey>();
  for (const f of L.folders.values()) for (const k of f.keys()) cards.add(k);
  for (const d of L.decks.values()) for (const k of d.keys()) cards.add(k);
  for (const k of cards) {
    for (const ck of L.copyKeys(k)) {
      let excess = -L.inNoneRaw(k, ck);
      if (excess <= 0) continue;
      for (const place of src.places) {
        if (excess <= 0) break;
        const n = Math.min(excess, L.placed(place, k, ck));
        if (n < 1) continue;
        const mv = { cardKey: k, copyKey: ck, count: n, from: place, to: NONE };
        for (const r of L.move(mv)) pushMove(moves, r); // COPY-108 (f): unmarked copies first, then f, p, fp
        excess -= n;
        if (place.kind === 'deck' && src.locked.has(place.deckId)) unlocked.add(place.deckId);
      }
    }
  }
  return { moves, unlockedDeckIds: [...unlocked] };
}

const EMPTY_FOLDERS: StoredFolders = { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null };
const EMPTY_TAGS = { schemaVersion: 3 as const, updatedAt: '', tags: [], assignments: {} };

/**
 * COPY-065 on stored records (used by the sync engine after a pull and by the app on load): runs `repairPlacements` and
 * applies it. Returns null when nothing had to change; else the records that changed (null = unchanged) and the decks
 * that lost their lock. `collection` null (unreadable) repairs nothing. `now` stamps the changed records.
 */
export function repairStored(args: {
  collection: StoredCollection | null;
  folders: StoredFolders | null;
  decks: readonly UserDeck[];
  locks: StoredDeckLocks | null;
  readOnlyDeckIds?: ReadonlySet<string>;
  now?: IsoDateTime;
}): { folders: StoredFolders | null; decks: UserDeck[]; locks: StoredDeckLocks | null; unlockedDeckIds: string[] } | null {
  if (!args.collection) return null;
  const now = args.now ?? new Date().toISOString();
  const folders = args.folders ?? EMPTY_FOLDERS;
  const input: PlacesInput = {
    collection: args.collection,
    tags: EMPTY_TAGS,
    folders,
    decks: args.decks,
    locks: args.locks,
    catalog: null,
    readOnlyDeckIds: args.readOnlyDeckIds,
  };
  const r = repairPlacements(input);
  if (r.moves.length === 0) return null;
  const applied = applyMoves({ folders, decks: args.decks, collection: args.collection }, r.moves, now);
  const gone = new Set(r.unlockedDeckIds);
  const locks =
    gone.size && args.locks
      ? { ...args.locks, updatedAt: now, locks: args.locks.locks.filter((l) => !gone.has(l.deckId)) }
      : null;
  return { folders: args.folders ? applied.folders : null, decks: applied.decks, locks, unlockedDeckIds: r.unlockedDeckIds };
}
