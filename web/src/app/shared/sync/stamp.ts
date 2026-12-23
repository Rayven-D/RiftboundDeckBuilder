import { deckLockKey } from '../storage/records';
import type {
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredSharing,
  StoredTags,
  StoredWishlist,
  UserDeck,
} from '../storage/records';
import {
  PendingList,
  addPending,
  addRelabel,
  canonicalJson,
  cloneLog,
  hashAssignment,
  hashCard,
  hashFolder,
  hashPlacement,
  hashTag,
  hashWishlistEntry,
  isRelabel,
  isoToMs,
  msToIso,
  rememberCreated,
  removePending,
  unreject,
  DECK_UNDO_MS,
  SHARING_HIDDEN_HASH,
  sharingLogKey,
} from './sync-log';
import { placementKey } from './sync-types';
import type { AnyStoredLocks, ItemStamp, LockStamp, Ms, StoredSyncLog } from './sync-types';

/**
 * SYNC-031 / SYNC-032 / SYNC-062: change stamps. Pure: every function returns a new log.
 *
 * Saves compare the new record with the sync log's view of the previous one (value hashes), which
 * is the same as comparing with the previous record while the log is reconciled (SYNC-032).
 */

/** Monotonic stamp: `max(now, previous + 1)` (SYNC-031, SYNC-062). */
export const nextStamp = (now: Ms, previous: Ms | undefined): Ms =>
  previous === undefined ? now : Math.max(now, previous + 1);

function stampItems(
  log: StoredSyncLog,
  list: Exclude<PendingList, 'decks' | 'locks'>,
  current: Record<string, string>,
  base: Ms,
): void {
  const entries = (log[list] ??= {}) as Record<string, ItemStamp>;
  for (const [key, h] of Object.entries(current)) {
    const e = entries[key];
    if (e && !e.deleted && e.h === h) continue;
    entries[key] = { t: nextStamp(base, e?.t), deleted: false, h };
    addPending(log, list, key);
    unreject(log, list, key);
  }
  for (const [key, e] of Object.entries(entries)) {
    if (e.deleted || key in current) continue;
    entries[key] = { t: nextStamp(base, e.t), deleted: true, h: '' };
    addPending(log, list, key);
    unreject(log, list, key);
  }
}

const cardHashes = (c: StoredCollection) =>
  Object.fromEntries(Object.entries(c.cards).map(([k, v]) => [k, hashCard(v)]));
const tagHashes = (t: StoredTags) => Object.fromEntries(t.tags.map((x) => [x.id, hashTag(x)]));
const assignmentHashes = (t: StoredTags) =>
  Object.fromEntries(
    Object.entries(t.assignments)
      .filter(([, ids]) => ids.length > 0) // an empty list is the same as no assignment (tombstone)
      .map(([k, ids]) => [k, hashAssignment(ids)]),
  );

/** SYNC-031: a user save of the collection. */
export function stampCollection(log: StoredSyncLog, record: StoredCollection, now: Ms): StoredSyncLog {
  const next = cloneLog(log);
  stampItems(next, 'cards', cardHashes(record), now);
  next.recordUpdatedAt.collection = record.updatedAt;
  return next;
}

/** SYNC-031: a user save of the tags (tags and tag targets). */
export function stampTags(log: StoredSyncLog, record: StoredTags, now: Ms): StoredSyncLog {
  const next = cloneLog(log);
  stampItems(next, 'tags', tagHashes(record), now);
  stampItems(next, 'assignments', assignmentHashes(record), now);
  next.recordUpdatedAt.tags = record.updatedAt;
  return next;
}

/**
 * SYNC-031 / SYNC-017 v0.22: a deck lock changes when it is added, removed, or its `lockedAt` differs. Entries are
 * keyed `d|<deckId>` (v3). An entry of an older shape still live in the log (`<deckId>|<cardKey>` or `<deckId>`, the
 * migration input) is never current, so it becomes a pending tombstone that the push removes from the cloud map with
 * `deleteField()` (the COPY-093 conversion write, in the same `update()`).
 */
export function stampLocks(log: StoredSyncLog, record: StoredDeckLocks, now: Ms): StoredSyncLog {
  const next = cloneLog(log);
  const current = Object.fromEntries(record.locks.map((l) => [deckLockKey(l.deckId), l.lockedAt]));
  const entries: Record<string, LockStamp> = next.locks;
  for (const [key, lockedAt] of Object.entries(current)) {
    const e = entries[key];
    if (e && !e.unlocked && e.h === lockedAt) continue;
    entries[key] = { t: nextStamp(now, e?.t), unlocked: false, h: lockedAt };
    addPending(next, 'locks', key);
    unreject(next, 'locks', key);
  }
  for (const [key, e] of Object.entries(entries)) {
    if (e.unlocked || key in current) continue;
    entries[key] = { t: nextStamp(now, e.t), unlocked: true, h: '' };
    addPending(next, 'locks', key);
    unreject(next, 'locks', key);
  }
  next.recordUpdatedAt.locks = record.updatedAt;
  return next;
}

const folderHashes = (f: StoredFolders) => Object.fromEntries(f.folders.map((x) => [x.id, hashFolder(x)]));
const placementHashes = (f: StoredFolders) => {
  const out: Record<string, string> = {};
  for (const [folderId, cards] of Object.entries(f.placements)) {
    for (const [cardKey, counts] of Object.entries(cards)) {
      // SYNC-020 v0.40 (H-1521): a change to `m` alone is a placement change.
      if (Object.keys(counts).length) out[placementKey(folderId, cardKey)] = hashPlacement(counts, f.placementMarks?.[folderId]?.[cardKey]);
    }
  }
  return out;
};

/**
 * SYNC-031 / SYNC-020: a user save of the folders record. Each folder and each placement (`<folderId>|<cardKey>`) is
 * stamped on its own, as tags and assignments are; a deleted folder and its placements become tombstones in the same
 * save, so one push carries them in one `update()`. A local `copiesMigratedAt` the cloud does not have yet is pending.
 */
export function stampFolders(log: StoredSyncLog, record: StoredFolders, now: Ms): StoredSyncLog {
  const next = cloneLog(log);
  stampItems(next, 'folders', folderHashes(record), now);
  stampItems(next, 'placements', placementHashes(record), now);
  if (record.copiesMigratedAt !== null && !next.copiesMigratedSynced) next.pending.copiesMigrated = true;
  next.recordUpdatedAt.folders = record.updatedAt;
  return next;
}

/**
 * SYNC-031 / SYNC-021 (v0.23): a user save of the wishlist record. Each entry is stamped on its own (as folders and
 * tags are): a changed entry is pending, a removed one becomes a pending tombstone.
 */
export function stampWishlist(log: StoredSyncLog, record: StoredWishlist, now: Ms): StoredSyncLog {
  const next = cloneLog(log);
  stampItems(next, 'wishlist', Object.fromEntries(record.entries.map((e) => [e.id, hashWishlistEntry(e)])), now);
  next.recordUpdatedAt.wishlist = record.updatedAt;
  return next;
}

/**
 * SYNC-032 reconcile on load. A record whose `updatedAt` differs from the one the log last wrote is
 * stamped with the record's own `updatedAt` as the base time; unchanged items keep their stamps.
 * A missing record (null) never produces tombstones (SYNC-033).
 */
export function reconcileCollection(log: StoredSyncLog, record: StoredCollection | null): StoredSyncLog {
  if (!record || record.updatedAt === log.recordUpdatedAt.collection) return log;
  return stampCollection(log, record, baseTime(record.updatedAt));
}
export function reconcileTags(log: StoredSyncLog, record: StoredTags | null): StoredSyncLog {
  if (!record || record.updatedAt === log.recordUpdatedAt.tags) return log;
  return stampTags(log, record, baseTime(record.updatedAt));
}
/** Only a v3 record is the user's lock state; a v1 / v2 record is migration input and never stamped (COPY-093). */
export function reconcileLocks(log: StoredSyncLog, record: AnyStoredLocks | null): StoredSyncLog {
  if (!record || record.schemaVersion !== 3 || record.updatedAt === log.recordUpdatedAt.locks) return log;
  return stampLocks(log, record, baseTime(record.updatedAt));
}
export function reconcileFolders(log: StoredSyncLog, record: StoredFolders | null): StoredSyncLog {
  if (!record || record.updatedAt === (log.recordUpdatedAt.folders ?? null)) return log;
  return stampFolders(log, record, baseTime(record.updatedAt));
}

export function reconcileWishlist(log: StoredSyncLog, record: StoredWishlist | null): StoredSyncLog {
  if (!record || record.updatedAt === (log.recordUpdatedAt.wishlist ?? null)) return log;
  return stampWishlist(log, record, baseTime(record.updatedAt));
}

/** SYNC-172 (H-833): the log keys of every hidden item of a sharing record (`h: true` only; the rest is visible). */
export function sharingHashes(record: StoredSharing): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (kind: 'd' | 'f' | 'c', map: StoredSharing['hiddenDecks']) => {
    for (const [k, e] of Object.entries(map ?? {})) if (e?.h === true) out[sharingLogKey(kind, k)] = SHARING_HIDDEN_HASH;
  };
  add('d', record.hiddenDecks);
  add('f', record.hiddenFolders);
  add('c', record.hiddenCards);
  return out;
}

/**
 * SYNC-031 / SYNC-172 (H-833): a user save of the sharing record. Each hide setting is stamped on its own: a newly
 * hidden item is a pending live stamp; an item no longer hidden is a pending tombstone (`{ h: false, t }` in the cloud).
 */
export function stampSharing(log: StoredSyncLog, record: StoredSharing, now: Ms): StoredSyncLog {
  const next = cloneLog(log);
  stampItems(next, 'sharing', sharingHashes(record), now);
  next.recordUpdatedAt.sharing = record.updatedAt;
  return next;
}

export function reconcileSharing(log: StoredSyncLog, record: StoredSharing | null): StoredSyncLog {
  if (!record || record.updatedAt === (log.recordUpdatedAt.sharing ?? null)) return log;
  return stampSharing(log, record, baseTime(record.updatedAt));
}

const baseTime = (iso: string): Ms => {
  const ms = isoToMs(iso);
  return Number.isFinite(ms) ? ms : 0;
};

/** SYNC-018 (d) / SYNC-060: a deck's change time for latest wins, `max(updatedAt, copiesUpdatedAt)`. */
export function deckChangeTime(d: UserDeck): Ms {
  const u = isoToMs(d.updatedAt);
  const c = d.copiesUpdatedAt === undefined ? NaN : isoToMs(d.copiesUpdatedAt);
  return Number.isFinite(c) ? Math.max(u, c) : u;
}

const withoutCopies = (d: UserDeck) => ({ ...d, updatedAt: undefined, copies: undefined, copyMarks: undefined, copiesUpdatedAt: undefined });

/**
 * SYNC-018 (d) / COPY-101: a save that changes only `copies` (and `copiesUpdatedAt`) of a stored deck: every other
 * field, `updatedAt` aside, is as before.
 */
export function isCopiesOnlyChange(deck: UserDeck, previous: UserDeck | null): boolean {
  if (!previous) return false;
  if (canonicalJson(withoutCopies(deck)) !== canonicalJson(withoutCopies(previous))) return false;
  return (
    canonicalJson(deck.copies ?? {}) !== canonicalJson(previous.copies ?? {}) ||
    // SYNC-018 (h) v0.40 (H-1521): a change to `copyMarks` alone is a copies-only change.
    canonicalJson(deck.copyMarks ?? {}) !== canonicalJson(previous.copyMarks ?? {}) ||
    deck.copiesUpdatedAt !== previous.copiesUpdatedAt
  );
}

/**
 * SYNC-032 for decks: a deck whose `updatedAt` differs from `knownDecks` is pending; a known deck
 * missing from the store gets a tombstone. `unreadable` decks are never tombstoned (SYNC-033).
 */
export function reconcileDecks(
  log: StoredSyncLog,
  decks: readonly UserDeck[],
  unreadable: readonly string[],
  now: Ms,
): StoredSyncLog {
  const next = cloneLog(log);
  const present = new Set(decks.map((d) => d.id));
  for (const d of decks) {
    const ms = deckChangeTime(d);
    if (next.deckCreated?.[d.id] === undefined) rememberCreated(next, d.id, isoToMs(d.createdAt));
    if (next.knownDecks[d.id] === ms) continue;
    next.knownDecks[d.id] = ms;
    delete next.deckTombstones[d.id];
    addPending(next, 'decks', d.id);
    unreject(next, 'decks', d.id); // SYNC-118: its content changed
  }
  for (const [id, known] of Object.entries(next.knownDecks)) {
    if (present.has(id) || unreadable.includes(id) || next.deckTombstones[id]) continue;
    const deletedAt = nextStamp(now, known);
    // SYNC-018: the tombstone carries the deck's createdAt (known only from the log here).
    const createdAt = next.deckCreated?.[id] ?? known;
    next.deckTombstones[id] = { deletedAt, pushAfter: now, createdAt, wasPending: false };
    next.knownDecks[id] = deletedAt;
    addPending(next, 'decks', id);
  }
  return changedDecks(log, next) ? next : log;
}

const changedDecks = (a: StoredSyncLog, b: StoredSyncLog) =>
  JSON.stringify([a.knownDecks, a.deckTombstones, a.pending.decks, a.deckCreated]) !==
  JSON.stringify([b.knownDecks, b.deckTombstones, b.pending.decks, b.deckCreated]);

/**
 * SYNC-031 deck save: `updatedAt = max(now, previous + 1 ms)`, previous being the change time of the version this
 * device last held (the stored record or `knownDecks`, local or pulled). Also covers re-creating a deck whose
 * tombstone was already pushed. SYNC-018 (d) v0.22: a copies-only change (`isCopiesOnlyChange`) sets
 * `copiesUpdatedAt` that way instead and keeps the stored `updatedAt`, so the Decks list order and the version
 * history do not move; it is pending and pushed like any deck change.
 */
export function stampDeckSave(
  log: StoredSyncLog,
  deck: UserDeck,
  previous: UserDeck | null,
  now: Ms,
): { deck: UserDeck; log: StoredSyncLog } {
  const next = cloneLog(log);
  const candidates = [next.knownDecks[deck.id], previous ? deckChangeTime(previous) : undefined].filter(
    (x): x is number => x !== undefined && Number.isFinite(x),
  );
  const prev = candidates.length ? Math.max(...candidates) : undefined;
  const t = nextStamp(now, prev);
  const stamped: UserDeck = isCopiesOnlyChange(deck, previous)
    ? { ...deck, updatedAt: (previous as UserDeck).updatedAt, copiesUpdatedAt: msToIso(t) }
    : { ...deck, updatedAt: msToIso(t) };
  next.knownDecks[deck.id] = t;
  rememberCreated(next, deck.id, isoToMs(deck.createdAt));
  delete next.deckTombstones[deck.id];
  addPending(next, 'decks', deck.id);
  unreject(next, 'decks', deck.id);
  return { deck: stamped, log: next };
}

/** SYNC-031 / SYNC-035: deck delete → tombstone `deletedAt = max(now, updatedAt + 1)`, pushed after the Undo window. */
export function stampDeckDelete(log: StoredSyncLog, deck: UserDeck, now: Ms): StoredSyncLog {
  const next = cloneLog(log);
  const prev = Math.max(deckChangeTime(deck), next.knownDecks[deck.id] ?? -Infinity);
  const deletedAt = nextStamp(now, prev);
  next.deckTombstones[deck.id] = {
    deletedAt,
    pushAfter: now + DECK_UNDO_MS,
    createdAt: isoToMs(deck.createdAt),
    wasPending: next.pending.decks.includes(deck.id),
    ...(isRelabel(next, 'decks', deck.id) ? { wasRelabel: true } : {}),
  };
  next.knownDecks[deck.id] = deletedAt;
  addPending(next, 'decks', deck.id);
  unreject(next, 'decks', deck.id);
  return next;
}

/**
 * SYNC-035 Undo within the window: the pending tombstone is cancelled and the restored record keeps
 * its id and timestamps; nothing reaches the cloud. Returns null when there is nothing to cancel.
 */
export function cancelDeckDelete(log: StoredSyncLog, deck: UserDeck, now: Ms): StoredSyncLog | null {
  const tomb = log.deckTombstones[deck.id];
  if (!tomb || tomb.pushAfter === 0 || now >= tomb.pushAfter || !log.pending.decks.includes(deck.id)) return null;
  const next = cloneLog(log);
  delete next.deckTombstones[deck.id];
  next.knownDecks[deck.id] = deckChangeTime(deck);
  if (!tomb.wasPending || tomb.wasRelabel) removePending(next, 'decks', deck.id);
  if (tomb.wasRelabel) addRelabel(next, 'decks', deck.id); // SYNC-189: it waits as what it was
  return next;
}
