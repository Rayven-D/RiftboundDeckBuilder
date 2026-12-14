import { displayName } from '../cards/display-names';
import type { DeckLock, NameLock, StoredDeckLocks, StoredFolders } from '../../shared/storage/records';
import { computePlaces, deckListOrder } from '../copies';
import type { PlacesView } from '../copies/types';
import { cachedDeckOwnership } from './deck-ownership';
import { computeSharedPool, countedEntries, deckNeeds } from './shared-pool';
import type { CardKey, CardPool, DeckLockState, DeckOwnershipInput, SharedPool, UserDeck } from './types';

export interface CopiesPoolInput {
  /** Every deck in the DeckStore, read-only (newer) decks included (COPY-008). */
  decks: readonly UserDeck[];
  /** The v3 lock store; null = unreadable (COPY-102: no deck counts as locked). */
  locks: StoredDeckLocks | null;
  /** The folders record; null = none yet or unreadable (COPY-104: held still shows from the decks). */
  folders: StoredFolders | null;
  ownership: DeckOwnershipInput;
  readOnlyDeckIds?: ReadonlySet<string>;
}

const NO_FOLDERS: StoredFolders = { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null };

/**
 * SPEC-005 OWN-140 / OWN-141 with SPEC-015: the one shared computation every deck view reads. It runs
 * `computePlaces()` once and exposes it as a `SharedPool` carrying the `PlacesView` (`pool.places`), so the existing
 * deck views (`computeDeckOwnership`, `summarizeDeck`, `canLock`, the Decks list) read **held(D, k)** as available
 * (OWN-140) and a deck is locked by its `DeckLock` (COPY-050). Builder reading (*default, proposed*): a `CardUse` of a
 * deck is `locked` when the deck is; `hold` = held(D, k); uses are in Decks list order.
 */
export function computeCopiesPool(input: CopiesPoolInput): SharedPool {
  const places: PlacesView = computePlaces({
    collection: input.ownership.collection,
    tags: input.ownership.tags,
    folders: input.folders ?? NO_FOLDERS,
    decks: input.decks,
    locks: input.locks,
    catalog: input.ownership.catalog,
    readOnlyDeckIds: input.readOnlyDeckIds,
  });
  const catalog = input.ownership.catalog;
  const decks = deckListOrder(input.decks.filter((d, i, all) => all.findIndex((x) => x.id === d.id) === i));

  const byCard: Record<CardKey, CardPool> = {};
  for (const deck of decks) {
    for (const { entry } of countedEntries(deck)) {
      const k = entry.cardKey;
      if (byCard[k]) continue;
      const card = catalog.cards[k];
      const o = card ? cachedDeckOwnership(input.ownership, k) : null;
      byCard[k] = {
        cardKey: k,
        cardName: card ? displayName(card) : entry.name,
        ownedForDecks: o?.ownedForDecks ?? 0,
        ownedExcluded: o?.ownedExcluded ?? 0,
        heldTotal: 0,
        free: places.byCard[k]?.free ?? 0,
        uses: [],
      };
    }
  }

  const byDeck: Record<string, DeckLockState> = {};
  for (const deck of decks) {
    const p = places.byDeck[deck.id];
    const need = deckNeeds(deck);
    for (const [k, n] of need) {
      const held = p?.cards[k]?.held ?? 0;
      byCard[k].heldTotal += held;
      byCard[k].uses.push({
        deckId: deck.id,
        deckName: deck.name,
        need: n,
        locked: p?.locked ?? false,
        hold: held,
        lockedAt: p?.lockedAt ?? null,
      });
    }
    const locked = p?.locked ?? false;
    byDeck[deck.id] = {
      deckId: deck.id,
      locked,
      lockedAt: p?.lockedAt ?? null,
      lockedNames: locked ? [...need.keys()] : [],
      complete: p?.complete ?? false,
    };
  }
  return { locksIgnored: input.locks === null, byCard, byDeck, places };
}

/** A stored lock as pages hold it: a v3 deck lock, or (legacy fixtures and pre-migration reads) a v2 name lock. */
export type AnyLock = DeckLock | NameLock;
const isNameLock = (l: AnyLock): l is NameLock => typeof (l as NameLock).cardKey === 'string';

/**
 * The deck locks a list stands for: every `DeckLock`, plus each deck whose every counted name has a `NameLock`
 * (`lockedAt` = the latest), one per deck (COPY-093 reading of the old store).
 */
export function deckLocksFrom(locks: readonly AnyLock[], decks: readonly UserDeck[]): DeckLock[] {
  const out = new Map<string, DeckLock>();
  for (const l of locks) if (!isNameLock(l) && !out.has(l.deckId)) out.set(l.deckId, { deckId: l.deckId, lockedAt: l.lockedAt });
  for (const d of decks) {
    if (out.has(d.id)) continue;
    const own = locks.filter((l): l is NameLock => isNameLock(l) && l.deckId === d.id);
    const need = deckNeeds(d);
    if (!own.length || need.size === 0 || ![...need.keys()].every((k) => own.some((l) => l.cardKey === k))) continue;
    out.set(d.id, { deckId: d.id, lockedAt: own.map((l) => l.lockedAt).sort().at(-1)! });
  }
  return [...out.values()];
}

/** Each deck lock as a name lock on every counted name of its deck (the SPEC-008 pool's reading, before migration). */
export function nameLocksFrom(locks: readonly AnyLock[], decks: readonly UserDeck[]): NameLock[] {
  const byId = new Map(decks.map((d) => [d.id, d] as const));
  const out: NameLock[] = [];
  for (const l of locks) {
    if (isNameLock(l)) out.push(l);
    else {
      const d = byId.get(l.deckId);
      if (d) for (const k of deckNeeds(d).keys()) out.push({ deckId: l.deckId, cardKey: k, lockedAt: l.lockedAt });
    }
  }
  return out;
}

/**
 * The pool every page computes (OWN-141). **After the one-time copies migration** (`folders.copiesMigratedAt` set,
 * COPY-090) it is `computeCopiesPool` (available = held, per-deck locks). **Before it** (no folders record yet, or the
 * migration couldn't run, COPY-095) no deck holds copies, so it is the SPEC-008 pool with each deck lock read as
 * every counted name locked (*default, proposed*: the counts the user saw before the migration, rather than every deck
 * at 0 held).
 */
export function computeDeckPool(input: {
  decks: readonly UserDeck[];
  locks: readonly AnyLock[] | null;
  ownership: DeckOwnershipInput;
  folders?: StoredFolders | null;
  readOnlyDeckIds?: ReadonlySet<string>;
}): SharedPool {
  if (input.folders?.copiesMigratedAt) {
    return computeCopiesPool({
      decks: input.decks,
      locks: input.locks === null ? null : { schemaVersion: 3, updatedAt: '', locks: deckLocksFrom(input.locks, input.decks) },
      folders: input.folders,
      ownership: input.ownership,
      readOnlyDeckIds: input.readOnlyDeckIds,
    });
  }
  return computeSharedPool({
    decks: input.decks,
    locks: input.locks === null ? null : nameLocksFrom(input.locks, input.decks),
    ownership: input.ownership,
  });
}

/** The deck locks of a v3 record (`[]` when none stored, null when unreadable), as pages pass them around. */
export const deckLocksOf = (rec: StoredDeckLocks | null | undefined): readonly DeckLock[] => rec?.locks ?? [];
