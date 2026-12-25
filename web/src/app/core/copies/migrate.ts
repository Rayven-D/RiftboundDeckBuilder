import type {
  CardKey,
  DeckLock,
  IsoDateTime,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredTags,
  UserDeck,
} from '../../shared/storage/records';
import { compareLockOrder, deckNeeds } from '../decks/shared-pool';
import type { CollectionCatalogView } from '../decks/types';
import { CopiesLedger, NONE, applyMoves, deckListOrder, deckPlace, excludingTags, knownCard, takeOrder } from './copies';
import type { CopyMove } from './types';

/** One legacy name lock (v2), or every counted name of a v1 / v3 deck lock. */
interface LegacyLock {
  deckId: string;
  cardKey: CardKey | null;
  lockedAt: IsoDateTime;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads the lock record the migration starts from (v1, v2 or v3; anything else = no locks). */
function readLegacy(raw: unknown): LegacyLock[] {
  if (!isObj(raw) || !Array.isArray(raw['locks'])) return [];
  const v = raw['schemaVersion'];
  const out: LegacyLock[] = [];
  for (const l of raw['locks'] as unknown[]) {
    if (!isObj(l) || typeof l['deckId'] !== 'string' || typeof l['lockedAt'] !== 'string') continue;
    if (v === 2) {
      if (typeof l['cardKey'] === 'string') out.push({ deckId: l['deckId'], cardKey: l['cardKey'], lockedAt: l['lockedAt'] });
    } else if (v === 1 || v === 3) {
      out.push({ deckId: l['deckId'], cardKey: null, lockedAt: l['lockedAt'] });
    }
  }
  return out;
}

export interface MigrationInput {
  collection: StoredCollection;
  tags: StoredTags;
  decks: readonly UserDeck[];
  catalog: CollectionCatalogView | null;
  /** The lock record as stored before the migration (SPEC-008 v1 / v2; a v3 record is read as deck locks). */
  locksV2: unknown;
  /** Not in the spec's signature: the migration time (`copiesMigratedAt`, `copiesUpdatedAt`, the locks' `updatedAt`). */
  now: IsoDateTime;
  readOnlyDeckIds?: ReadonlySet<string>;
}

export interface MigrationResult {
  /** The decks that took copies (with `copies`, `copiesUpdatedAt`); `updatedAt` and everything else unchanged (COPY-092). */
  decks: UserDeck[];
  locks: StoredDeckLocks;
  folders: StoredFolders;
  /** Decks that were fully locked and lost their lock because they didn't get all their copies (COPY-093, COPY-094). */
  unlockedDeckIds: string[];
}

/**
 * SPEC-015 `migrateToCopies()` (COPY-090…093): pure. All copies start in Card Inbox (no folders yet); then decks take
 * copies with the COPY-033 take rules from Card Inbox: (1) decks fully locked in the old store (every counted name
 * locked; a v1 deck lock = every name), by their earliest name `lockedAt`; (2) the locked names of partly locked decks,
 * by each name lock's `lockedAt`; (3) every deck's remaining needs in Decks list order. A fully locked deck stays
 * locked (one `DeckLock`, `lockedAt` = its latest name `lockedAt`) when it is complete afterwards, else it is unlocked;
 * a partly locked deck is unlocked. Read-only decks take nothing and keep no lock (they can't be written, COPY-008).
 */
export function migrateToCopies(input: MigrationInput): MigrationResult {
  const decks = input.decks.filter((d) => !input.readOnlyDeckIds?.has(d.id));
  const emptyFolders: StoredFolders = { schemaVersion: 1, updatedAt: input.now, folders: [], placements: {}, copiesMigratedAt: null };
  // Copies a deck held before (none in practice) are ignored: everything starts in Card Inbox.
  const start = decks.map((d) => ({ ...d, copies: undefined }));
  const L = new CopiesLedger(input.collection, emptyFolders, start);
  const needs = new Map(decks.map((d) => [d.id, deckNeeds(d)] as const));
  const moves: CopyMove[] = [];
  const isExcl = (k: CardKey, ck: string) => excludingTags(input.tags, k, ck, input.catalog).length > 0;

  const take = (deckId: string, k: CardKey) => {
    const q = needs.get(deckId)?.get(k) ?? 0;
    if (q < 1 || !knownCard(input.catalog, k)) return;
    const place = deckPlace(deckId);
    let held = 0;
    for (const [ck, n] of L.decks.get(deckId)?.get(k) ?? []) if (!isExcl(k, ck)) held += n;
    let missing = q - held;
    for (const ck of takeOrder(input.catalog, k, L.copyKeys(k))) {
      if (missing <= 0) break;
      if (isExcl(k, ck)) continue;
      const n = Math.min(missing, L.inNone(k, ck));
      if (n < 1) continue;
      const mv = { cardKey: k, copyKey: ck, count: n, from: NONE, to: place };
      L.move(mv);
      moves.push(mv);
      missing -= n;
    }
  };

  // Which decks were fully locked, and which names of the others were locked.
  const byDeck = new Map(decks.map((d) => [d.id, d] as const));
  const legacy = readLegacy(input.locksV2).filter((l) => byDeck.has(l.deckId));
  const full: { deck: UserDeck; earliest: IsoDateTime; latest: IsoDateTime }[] = [];
  const partNames: LegacyLock[] = [];
  for (const d of decks) {
    const own = legacy.filter((l) => l.deckId === d.id);
    if (!own.length) continue;
    const names = needs.get(d.id)!;
    const whole = own.some((l) => l.cardKey === null);
    const locked = new Set(own.map((l) => l.cardKey));
    const isFull = names.size > 0 && (whole || [...names.keys()].every((k) => locked.has(k)));
    const times = own.map((l) => l.lockedAt).sort();
    if (isFull) full.push({ deck: d, earliest: times[0], latest: times[times.length - 1] });
    else for (const l of own) if (l.cardKey !== null && names.has(l.cardKey)) partNames.push(l);
  }

  // (1) fully locked decks, earliest lock first.
  full.sort((a, b) => compareLockOrder({ deckId: a.deck.id, lockedAt: a.earliest }, { deckId: b.deck.id, lockedAt: b.earliest }));
  for (const f of full) for (const k of needs.get(f.deck.id)!.keys()) take(f.deck.id, k);
  // (2) locked names of partly locked decks, in lock order.
  for (const l of [...partNames].sort((a, b) => compareLockOrder({ ...a, cardKey: a.cardKey ?? '' }, { ...b, cardKey: b.cardKey ?? '' }))) {
    take(l.deckId, l.cardKey!);
  }
  // (3) every deck's remaining needs, Decks list order.
  for (const d of deckListOrder(decks)) for (const k of needs.get(d.id)!.keys()) take(d.id, k);

  // Locks (COPY-093).
  const locks: DeckLock[] = [];
  const unlockedDeckIds: string[] = [];
  for (const f of full) {
    let complete = true;
    for (const [k, q] of needs.get(f.deck.id)!) {
      let held = 0;
      for (const [ck, n] of L.decks.get(f.deck.id)?.get(k) ?? []) if (!isExcl(k, ck)) held += n;
      if (held < q || !knownCard(input.catalog, k)) complete = false;
    }
    if (complete) locks.push({ deckId: f.deck.id, lockedAt: f.latest });
    else unlockedDeckIds.push(f.deck.id);
  }

  const applied = applyMoves({ folders: emptyFolders, decks: start }, moves, input.now);
  // `applyMoves` stamps `copiesUpdatedAt`; restore every other field from the original deck (COPY-092).
  const migrated = applied.decks.map((d) => ({ ...byDeck.get(d.id)!, copies: d.copies, copiesUpdatedAt: input.now }));
  return {
    decks: migrated,
    locks: { schemaVersion: 3, updatedAt: input.now, locks },
    folders: { ...emptyFolders, copiesMigratedAt: input.now },
    unlockedDeckIds,
  };
}
