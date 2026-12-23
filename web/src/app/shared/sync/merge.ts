import {
  CollectionCard,
  CopyKey,
  Folder,
  NameLock,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredSharing,
  StoredTags,
  StoredWishlist,
  Tag,
  TagId,
  UserDeck,
  WishlistEntry,
  deckCards,
  deckLockKey,
  nameLockKey,
  parseLockKey,
} from '../storage/records';
import {
  FullSyncLog,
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
  SHARING_HIDDEN_HASH,
  isoToMs,
  keepPending,
  parseSharingLogKey,
  sharingLogKey,
  msToIso,
  rememberCreated,
  removePending,
  unreject,
} from './sync-log';
import { deckChangeTime, nextStamp } from './stamp';
import {
  AnyStoredLocks,
  CollectionDoc,
  DeckDoc,
  DeckDocLive,
  FoldersDoc,
  KNOWN_DOC_SCHEMA,
  LocksDoc,
  Ms,
  PulledReceipt,
  SharingDoc,
  StoredSyncLog,
  TagsDoc,
  WishlistDoc,
  cardFromCloud,
  docChangeTime,
  isDeckTombstone,
  isFolderTombstone,
  isTagTombstone,
  isWishlistTombstone,
  parsePlacementKey,
  placementKey,
} from './sync-types';
import {
  validAssignment,
  validCard,
  validDeck,
  validFolder,
  validFolderId,
  validHiddenEntry,
  validLock,
  validPlacement,
  validTag,
  validWishlistEntry,
  validWishlistEntryId,
} from './validate';
import { combineDuplicates } from '../storage/wishlist-entries';
import { type CopyMarks, copyMarks, copyPlaceMarks } from '@shared/marks';
import { finishRebase, rebasePulled } from './rebase';
import { type DirtyMarks, cleanPulled } from './relabel';

/**
 * SYNC-041…047, SYNC-060…077: merge pulled documents into the local records. Pure function of
 * (local records, sync log, pulled documents, now) (SYNC-131).
 *
 * Merge writes are not user changes (SYNC-041): items taken from the cloud keep the pulled change
 * time and leave the pending set. Only rewritten tag lists, SYNC-065/071 tombstones, placements of a deleted folder
 * and items the local version won are (or stay) pending.
 */

/** A local area: the record, null when there is none yet, or 'unreadable' (SYNC-033). */
export type Area<T> = T | null | 'unreadable';

export interface LocalSnapshot {
  collection: Area<StoredCollection>;
  tags: Area<StoredTags>;
  /** The lock record as stored: v3, or a v1 / v2 record kept as copies-migration input (COPY-093). */
  locks: Area<AnyStoredLocks>;
  /** SYNC-020 (v0.22). Optional for callers written before it: absent = no record. */
  folders?: Area<StoredFolders>;
  /** SYNC-021 (v0.23). Optional for callers written before it: absent = no record. */
  wishlist?: Area<StoredWishlist>;
  /** SYNC-172 (H-833). Optional for callers written before it: absent = no record. */
  sharing?: Area<StoredSharing>;
  decks: UserDeck[];
  /** Deck ids whose stored record is newer or corrupt (DECK-091): never merged or pushed. */
  unreadableDecks: string[];
}

export interface PulledDocs {
  collection?: CollectionDoc;
  tags?: TagsDoc;
  locks?: LocksDoc;
  folders?: FoldersDoc;
  wishlist?: WishlistDoc;
  sharing?: SharingDoc;
  decks: Record<string, DeckDoc>;
  /** SPEC-019 TRADE-105 (H-881): the trade receipts this pull read (absent: the receipts query didn't run). */
  receipts?: PulledReceipt[];
  /** Every `decks` document was read (SYNC-045), so a missing one was purged (SYNC-044). */
  fullRead: boolean;
}

export interface MergeInput {
  local: LocalSnapshot;
  log: StoredSyncLog;
  pulled: PulledDocs;
  /** SYNC-044 applies only on a device that completed a full read with this uid before. */
  absentMeansDeleted: boolean;
  now: Ms;
}

export interface MergeResult {
  /** Records to write locally (only areas that changed). */
  collection?: StoredCollection;
  tags?: StoredTags;
  /** v3 once the copies migration ran (here or on another device); before it, the v1 / v2 migration input. */
  locks?: AnyStoredLocks;
  folders?: StoredFolders;
  wishlist?: StoredWishlist;
  sharing?: StoredSharing;
  decksPut: UserDeck[];
  decksDelete: string[];
  log: StoredSyncLog;
  notices: string[];
  /** SYNC-047: at least one pulled item was invalid and skipped. */
  invalid: boolean;
  /** SYNC-046: areas whose cloud document is newer than this app ('collection' | 'tags' | 'locks' | 'folders' | 'wishlist' | 'deck:<id>'). */
  newerSchema: string[];
  /**
   * SPEC-019 TRADE-107 (H-881): names of the locked decks a trade left short, unlocked by this merge; the engine names
   * them in the COPY-065 notice.
   */
  rebaseUnlocked?: string[];
}

export const deckFromDoc = (id: string, d: DeckDocLive): UserDeck => {
  const deck: UserDeck = {
    schemaVersion: 1,
    id,
    name: d.name,
    format: d.format,
    source: d.source,
    sourceFormat: d.sourceFormat,
    notes: d.notes,
    createdAt: msToIso(d.createdAt),
    updatedAt: msToIso(d.updatedAt),
    catalogVersion: d.catalogVersion,
    legend: d.legend,
    champion: d.champion,
    main: d.main,
    sideboard: d.sideboard,
    runes: d.runes,
    battlefields: d.battlefields,
  };
  if (d.duplicatedFrom !== undefined) deck.duplicatedFrom = d.duplicatedFrom;
  if (d.cardsEditedAt !== undefined) deck.cardsEditedAt = msToIso(d.cardsEditedAt);
  if (d.forkedFrom !== undefined) deck.forkedFrom = { deckId: d.forkedFrom.deckId, version: d.forkedFrom.version };
  if (d.history !== undefined) deck.history = d.history;
  if (d.importRemovedLines !== undefined) deck.importRemovedLines = d.importRemovedLines;
  if (d.copies !== undefined) deck.copies = structuredClone(d.copies);
  // SYNC-018 (h) v0.40 (H-1521): the deck's marked copies; never `{}`.
  const marks = copyPlaceMarks(d.copyMarks);
  if (marks) deck.copyMarks = marks;
  if (d.copiesUpdatedAt !== undefined) deck.copiesUpdatedAt = msToIso(d.copiesUpdatedAt);
  return deck;
};

export const deckToDoc = (d: UserDeck): DeckDocLive => {
  const doc: DeckDocLive = {
    schemaVersion: d.schemaVersion,
    updatedAt: isoToMs(d.updatedAt),
    syncedAt: 0,
    createdAt: isoToMs(d.createdAt),
    deletedAt: null,
    name: d.name,
    format: d.format,
    source: d.source,
    sourceFormat: d.sourceFormat,
    notes: d.notes,
    catalogVersion: d.catalogVersion,
    legend: d.legend,
    champion: d.champion,
    main: d.main,
    sideboard: d.sideboard,
    runes: d.runes,
    battlefields: d.battlefields,
  };
  if (d.duplicatedFrom !== undefined) doc.duplicatedFrom = d.duplicatedFrom;
  if (d.cardsEditedAt !== undefined) doc.cardsEditedAt = isoToMs(d.cardsEditedAt);
  if (d.forkedFrom !== undefined) doc.forkedFrom = { deckId: d.forkedFrom.deckId, version: d.forkedFrom.version };
  if (d.history !== undefined) doc.history = d.history;
  if (d.importRemovedLines !== undefined) doc.importRemovedLines = d.importRemovedLines;
  // SYNC-018 (a) v0.22: an empty `copies` is the same as none (COPY-101: absent = holds nothing).
  if (d.copies !== undefined && Object.keys(d.copies).length) doc.copies = structuredClone(d.copies);
  // SYNC-018 (h) v0.40 (H-1521): written with `copies` in the same set(); absent when no copy is marked.
  const marks = doc.copies ? copyPlaceMarks(d.copyMarks) : undefined;
  if (marks) doc.copyMarks = marks;
  if (d.copiesUpdatedAt !== undefined) doc.copiesUpdatedAt = isoToMs(d.copiesUpdatedAt);
  return doc;
};

const sameCards = (a: UserDeck, b: UserDeck) => canonicalJson(cardsOf(a)) === canonicalJson(cardsOf(b));
const cardsOf = (d: UserDeck) => ({ l: d.legend, c: d.champion, m: d.main, s: d.sideboard, r: d.runes, b: d.battlefields });
const addCloudDoc = (log: StoredSyncLog, ref: string) => {
  if (!log.cloudDocs.includes(ref)) log.cloudDocs.push(ref);
};
/** An empty `copies` and a missing one are the same deck (COPY-101). */
const sameDeck = (a: UserDeck, b: UserDeck) => {
  const norm = (d: UserDeck) => ({
    ...d,
    copies: d.copies && !Object.keys(d.copies).length ? undefined : d.copies,
    copyMarks: copyPlaceMarks(d.copyMarks),
  });
  return canonicalJson(norm(a)) === canonicalJson(norm(b));
};

/**
 * SPEC-019 TRADE-106 / TRADE-107 (H-881): the trade receipts are rebased first (`rebasePulled`: the device's value plus
 * the trade's delta, stamped and pending, for every item a trade wrote that this device also changed), then the normal
 * per-item merge runs on the rebased records, then the rebased records are written and the locked decks a trade left
 * short are unlocked (`finishRebase`). Marks that can't be true are left out of the pulled items first (`cleanPulled`,
 * SYNC-190): they never make an item invalid.
 */
export function mergePulled(raw: MergeInput): MergeResult {
  const { pulled, dirty } = cleanPulled(raw.pulled);
  const input: MergeInput = { ...raw, pulled };
  const pre = rebasePulled(input);
  const result = mergeDocs({ ...input, local: pre.local, log: pre.log }, dirty);
  finishRebase(result, pre, input);
  return result;
}

function mergeDocs(input: MergeInput, dirty: DirtyMarks): MergeResult {
  const { local, pulled, now, absentMeansDeleted } = input;
  const log = cloneLog(input.log);
  const result: MergeResult = { decksPut: [], decksDelete: [], log, notices: [], invalid: false, newerSchema: [] };
  const iso = msToIso(now);

  // ---- Decks first: locks depend on the merged deck state (SYNC-071) ----
  const localDecks = new Map(local.decks.map((d) => [d.id, d]));
  const deletedNow = new Set<string>();
  const cloudWonDecks: { before: UserDeck; after: UserDeck }[] = [];
  for (const [id, doc] of Object.entries(pulled.decks)) {
    if (local.unreadableDecks.includes(id)) continue;
    if (doc.schemaVersion > KNOWN_DOC_SCHEMA) {
      result.newerSchema.push(`deck:${id}`);
      continue;
    }
    if (!validDeck(id, doc)) {
      result.invalid = true;
      continue;
    }
    addCloudDoc(log, `deck:${id}`);
    rememberCreated(log, id, doc.createdAt);
    const mine = localDecks.get(id);
    const tomb = log.deckTombstones[id];
    // SYNC-018 (d) / SYNC-060 v0.22: the change time is max(updatedAt, copiesUpdatedAt).
    const localT = mine ? deckChangeTime(mine) : tomb ? tomb.deletedAt : -Infinity;
    const docT = docChangeTime(doc);
    if (docT < localT) {
      keepPending(log, 'decks', id); // local won (SYNC-042)
      continue;
    }
    removePending(log, 'decks', id);
    unreject(log, 'decks', id);
    if (isDeckTombstone(doc)) {
      if (mine) {
        result.decksDelete.push(id);
        localDecks.delete(id);
      }
      deletedNow.add(id);
      log.deckTombstones[id] = { deletedAt: doc.deletedAt, pushAfter: 0, createdAt: doc.createdAt, wasPending: false };
      log.knownDecks[id] = doc.deletedAt;
    } else {
      const deck = deckFromDoc(id, doc);
      if (!mine || !sameDeck(mine, deck)) {
        result.decksPut.push(deck);
        if (mine && !sameCards(mine, deck)) cloudWonDecks.push({ before: mine, after: deck });
        localDecks.set(id, deck);
      }
      delete log.deckTombstones[id];
      log.knownDecks[id] = docT;
      if (dirty.decks.has(id)) addRelabel(log, 'decks', id); // SYNC-190 (c): the cloud gets the cleaned deck
    }
  }
  if (pulled.fullRead && absentMeansDeleted) {
    for (const [id] of localDecks) {
      if (id in pulled.decks || log.pending.decks.includes(id) || local.unreadableDecks.includes(id)) continue;
      result.decksDelete.push(id);
      localDecks.delete(id);
      deletedNow.add(id);
      delete log.knownDecks[id];
    }
    for (const id of Object.keys(log.deckTombstones)) {
      if (id in pulled.decks || log.pending.decks.includes(id)) continue;
      delete log.deckTombstones[id]; // purged in the cloud (SYNC-034)
      delete log.knownDecks[id];
      delete log.deckCreated?.[id];
      log.cloudDocs = log.cloudDocs.filter((r) => r !== `deck:${id}`);
    }
  }

  // ---- Collection (SYNC-013, SYNC-060, SYNC-061, SYNC-044) ----
  if (pulled.collection && local.collection !== 'unreadable') {
    const doc = pulled.collection;
    if (doc.schemaVersion > KNOWN_DOC_SCHEMA) result.newerSchema.push('collection');
    else {
      addCloudDoc(log, 'collection');
      const cards: Record<string, CollectionCard> = { ...(local.collection?.cards ?? {}) };
      let changed = false;
      for (const [k, c] of Object.entries(doc.cards ?? {})) {
        if (!validCard(c)) {
          result.invalid = true;
          continue;
        }
        const e = log.cards[k];
        if (c.t < (e?.t ?? -Infinity)) {
          keepPending(log, 'cards', k);
          continue;
        }
        const value = c.q > 0 ? cardFromCloud(c) : undefined;
        if (canonicalJson(cards[k]) !== canonicalJson(value)) {
          if (value) cards[k] = value;
          else delete cards[k];
          changed = true;
        }
        log.cards[k] = { t: c.t, deleted: !value, h: value ? hashCard(value) : '' };
        removePending(log, 'cards', k);
        unreject(log, 'cards', k);
        if (dirty.cards.has(k)) addRelabel(log, 'cards', k); // SYNC-190 (c)
      }
      if (absentMeansDeleted) {
        for (const k of Object.keys(log.cards)) {
          if (k in (doc.cards ?? {}) || log.pending.cards.includes(k)) continue;
          if (k in cards) {
            delete cards[k];
            changed = true;
          }
          delete log.cards[k];
        }
      }
      if (changed || !local.collection) {
        result.collection = {
          schemaVersion: 1,
          updatedAt: iso,
          catalogVersion: local.collection?.catalogVersion ?? doc.catalogVersion,
          cards,
        };
        log.recordUpdatedAt.collection = iso;
      }
    }
  }

  // ---- Tags and assignments (SYNC-015, SYNC-064…066) ----
  if (local.tags !== 'unreadable' && pulled.tags) {
    const doc = pulled.tags;
    if (doc && doc.schemaVersion > KNOWN_DOC_SCHEMA) result.newerSchema.push('tags');
    else {
      const merged = mergeTags(local.tags, doc, log, absentMeansDeleted, now, result);
      if (merged) {
        result.tags = { ...merged, updatedAt: iso };
        log.recordUpdatedAt.tags = iso;
      }
    }
  }

  // ---- Folders and placements (SYNC-020, v0.22) ----
  const localFolders = local.folders ?? null;
  if (localFolders !== 'unreadable' && pulled.folders) {
    const doc = pulled.folders;
    if (doc.schemaVersion > KNOWN_DOC_SCHEMA) result.newerSchema.push('folders');
    else {
      const merged = mergeFolders(localFolders, doc, log, absentMeansDeleted, now, result, dirty);
      if (merged) {
        result.folders = { ...merged, updatedAt: iso };
        log.recordUpdatedAt.folders = iso;
      }
    }
  }

  // ---- Wishlist (SYNC-021, v0.23): per entry, newer wins, then the WISH-091 duplicate rule ----
  const localWishlist = local.wishlist ?? null;
  if (localWishlist !== 'unreadable' && pulled.wishlist) {
    const doc = pulled.wishlist;
    if (doc.schemaVersion > KNOWN_DOC_SCHEMA) result.newerSchema.push('wishlist');
    else {
      const merged = mergeWishlistDoc(localWishlist, doc, log, absentMeansDeleted, now, result);
      if (merged) {
        result.wishlist = { ...merged, updatedAt: iso };
        log.recordUpdatedAt.wishlist = iso;
      }
    }
  }

  // ---- Sharing (SYNC-172, H-833): per hide setting, newer `t` wins, ties to the cloud ----
  const localSharing = local.sharing ?? null;
  if (localSharing !== 'unreadable' && pulled.sharing) {
    const doc = pulled.sharing;
    if (doc.schemaVersion > KNOWN_DOC_SCHEMA) result.newerSchema.push('sharing');
    else {
      const merged = mergeSharingDoc(localSharing, doc, log, absentMeansDeleted, now, result);
      if (merged) {
        result.sharing = { ...merged, updatedAt: iso };
        log.recordUpdatedAt.sharing = iso;
      }
    }
  }

  // ---- Locks (SYNC-017 v0.22: one entry per deck, key `d|<deckId>`; SYNC-070…077) ----
  if (local.locks !== 'unreadable' && !(pulled.locks && pulled.locks.schemaVersion > KNOWN_DOC_SCHEMA)) {
    const merged = mergeLocks({
      rec: local.locks,
      doc: pulled.locks,
      migrated: !!(result.folders ?? (localFolders === 'unreadable' ? null : localFolders))?.copiesMigratedAt,
      log,
      localDecks,
      deletedNow,
      cloudWonDecks,
      absentMeansDeleted,
      now,
      result,
    });
    if (merged) {
      result.locks = { ...merged, updatedAt: iso };
      log.recordUpdatedAt.locks = iso;
    }
  } else if (pulled.locks) {
    result.newerSchema.push('locks');
  }

  return result;
}

/**
 * SYNC-017 / SYNC-070…077 (v0.22). The local lock record is **v3** once the copies migration ran on this device
 * (the stored record is v3) or on another one (the merged folders record has `copiesMigratedAt`), and whenever there
 * is no old-shape input at all (no record here and no live old key in the cloud). Then only `d|<deckId>`
 * keys are locks; an older key in the cloud (a stale device) is ignored and kept in the log as a non-pending tombstone,
 * which the next lock write removes with `deleteField()`; a v1 / v2 record still stored here is replaced by the v3
 * locks. Before the migration the record stays v1 / v2 (the COPY-093 input, read by the migration through
 * `loadRaw()`) and only old-shape keys are merged into it; a `d|` key is kept in the log only, never as a lock of the
 * old record (and a pre-v0.18 `<deckId>` key is never read as a v3 lock). No lock is dropped for a shortfall any more
 * (SYNC-068: the COPY-065 repair does that after the merge). Returns the new record, or null when nothing changed.
 */
function mergeLocks(a: {
  rec: AnyStoredLocks | null;
  doc: LocksDoc | undefined;
  migrated: boolean;
  log: FullSyncLog;
  localDecks: Map<string, UserDeck>;
  deletedNow: Set<string>;
  cloudWonDecks: { before: UserDeck; after: UserDeck }[];
  absentMeansDeleted: boolean;
  now: Ms;
  result: MergeResult;
}): AnyStoredLocks | null {
  const { rec, doc, log, localDecks, now, result } = a;
  // Old-shape material to keep as migration input: a v1 / v2 record, or (no record yet) a live old key in the cloud.
  const oldInput = rec
    ? rec.schemaVersion !== 3
    : Object.entries(doc?.locks ?? {}).some(([key, cl]) => parseLockKey(key).shape !== 'v3' && cl?.lockedAt != null);
  const v3 = a.migrated || !oldInput;
  const isV3Key = (key: string) => parseLockKey(key).shape === 'v3';
  /** key → lockedAt (ISO) of the live locks, in the record's own key shape. */
  const locks = new Map<string, string>();
  let changed = false;
  if (rec && rec.schemaVersion === 3) {
    for (const l of rec.locks) locks.set(deckLockKey(l.deckId), l.lockedAt);
  } else if (rec && !v3) {
    for (const l of rec.locks) locks.set(rec.schemaVersion === 2 ? nameLockKey(l.deckId, (l as NameLock).cardKey) : l.deckId, l.lockedAt);
  } else if (rec) {
    // Migrated on another device: the old record is replaced by the v3 locks this device knows from the cloud.
    changed = true;
    for (const [key, e] of Object.entries(log.locks)) if (isV3Key(key) && !e.unlocked) locks.set(key, e.h);
  }
  if (v3) {
    // Old-shape entries left in the log are no lock any more: removed at the next lock write (SYNC-017).
    for (const [key, e] of Object.entries(log.locks)) {
      if (!isV3Key(key) && !e.unlocked) log.locks[key] = { t: e.t, unlocked: true, h: '' };
    }
  }

  /** A lock this merge removes: stamped as a user change and pending, so it syncs (SYNC-041 exceptions). */
  const dropLock = (key: string) => {
    locks.delete(key);
    changed = true;
    log.locks[key] = { t: nextStamp(now, log.locks[key]?.t), unlocked: true, h: '' };
    addPending(log, 'locks', key);
  };

  if (doc) {
    addCloudDoc(log, 'locks');
    for (const [key, cl] of Object.entries(doc.locks ?? {})) {
      if (!validLock(cl)) {
        result.invalid = true;
        continue;
      }
      const e = log.locks[key];
      if (isV3Key(key) !== v3) {
        if (v3) {
          // SYNC-017: an old-shape key after the migration (a stale device) is never a lock here.
          if (!log.pending.locks.includes(key)) {
            log.locks[key] = { t: Math.max(cl.updatedAt, e?.t ?? -Infinity), unlocked: true, h: '' };
          }
        } else if (cl.updatedAt >= (e?.t ?? -Infinity)) {
          // A v3 key before this device migrated: remembered in the log only (used once the migration shows up).
          log.locks[key] = { t: cl.updatedAt, unlocked: cl.lockedAt === null, h: cl.lockedAt === null ? '' : msToIso(cl.lockedAt) };
          removePending(log, 'locks', key);
        }
        continue;
      }
      if (cl.updatedAt < (e?.t ?? -Infinity)) {
        addPending(log, 'locks', key);
        continue;
      }
      const value = cl.lockedAt === null ? undefined : msToIso(cl.lockedAt);
      if (locks.get(key) !== value) {
        if (value) locks.set(key, value);
        else locks.delete(key);
        changed = true;
      }
      log.locks[key] = { t: cl.updatedAt, unlocked: !value, h: value ?? '' };
      removePending(log, 'locks', key);
      unreject(log, 'locks', key);
    }
    if (a.absentMeansDeleted) {
      for (const key of Object.keys(log.locks)) {
        if (key in (doc.locks ?? {}) || log.pending.locks.includes(key)) continue;
        if (locks.delete(key)) changed = true;
        delete log.locks[key];
      }
    }
  }

  // SYNC-071: deletion wins over a lock; the drop is written as a pending unlock tombstone. A deck this device deleted
  // whose 10 s Undo window is still open keeps its lock untouched (SYNC-035, COPY-055): it goes out with the deck
  // tombstone once the window ends (this merge, run by that window-end sync, drops it), and an Undo keeps it.
  for (const key of [...locks.keys()]) {
    const deckId = parseLockKey(key).deckId;
    if (localDecks.has(deckId) || !(a.deletedNow.has(deckId) || log.deckTombstones[deckId])) continue;
    if ((log.deckTombstones[deckId]?.pushAfter ?? 0) > now) continue;
    dropLock(key);
  }

  // SYNC-072 v0.22: a locked deck whose cards changed elsewhere keeps its lock (with the winning cards and copies);
  // the notice stays.
  const lockedBefore = new Set((rec?.locks ?? []).map((l) => l.deckId));
  for (const { after } of a.cloudWonDecks) {
    const locked = [...locks.keys()].some((k) => parseLockKey(k).deckId === after.id) || lockedBefore.has(after.id);
    if (locked) result.notices.push(`'${after.name}' changed on another device while it was locked.`);
  }

  if (!changed) return null;
  const updatedAt = msToIso(now);
  if (v3) {
    return {
      schemaVersion: 3,
      updatedAt,
      locks: [...locks].map(([key, lockedAt]) => ({ deckId: parseLockKey(key).deckId, lockedAt })),
    } satisfies StoredDeckLocks;
  }
  // Before the migration: the record keeps its old shape. A pre-v0.18 key held with v0.18 ones becomes a name lock on
  // every counted name of its deck (COPY-093 reads a v1 lock as "every name locked").
  const keys = [...locks];
  if (keys.every(([key]) => parseLockKey(key).shape === 'v1') && rec?.schemaVersion !== 2) {
    return { schemaVersion: 1, updatedAt, locks: keys.map(([deckId, lockedAt]) => ({ deckId, lockedAt })) };
  }
  const nameLocks: NameLock[] = [];
  for (const [key, lockedAt] of keys) {
    const k = parseLockKey(key);
    if (k.shape === 'v2') nameLocks.push({ deckId: k.deckId, cardKey: k.cardKey, lockedAt });
    else {
      const deck = localDecks.get(k.deckId);
      const names = new Set(deck ? deckCards(deck).map((c) => c.cardKey) : []);
      for (const cardKey of names) {
        if (!locks.has(nameLockKey(k.deckId, cardKey))) nameLocks.push({ deckId: k.deckId, cardKey, lockedAt });
      }
    }
  }
  return { schemaVersion: 2, updatedAt, locks: nameLocks };
}

/**
 * SYNC-020 / SYNC-060 (v0.22): `state/folders` merges per folder (by `updatedAt`) and per placement (by `t`), the
 * newer wins as a whole, as tags and assignments do. A placement left in a folder that is deleted after the merge is
 * taken out (a pending tombstone, like SYNC-066; *default, proposed*). `copiesMigratedAt` once set stays set (COPY-090).
 * Returns the merged record, or null when nothing changed locally. Mutates `log` and `result`.
 */
function mergeFolders(
  local: StoredFolders | null,
  doc: FoldersDoc,
  log: FullSyncLog,
  absentMeansDeleted: boolean,
  now: Ms,
  result: MergeResult,
  dirty: DirtyMarks,
): StoredFolders | null {
  const folders = new Map<string, Folder>((local?.folders ?? []).map((f) => [f.id, f]));
  // SYNC-020 v0.40 (H-1521): a placement's value is its counts and its marks.
  const places = new Map<string, { c: Record<CopyKey, number>; m?: CopyMarks }>();
  for (const [folderId, cards] of Object.entries(local?.placements ?? {})) {
    for (const [cardKey, c] of Object.entries(cards)) {
      if (!Object.keys(c).length) continue;
      const m = copyMarks(local?.placementMarks?.[folderId]?.[cardKey]);
      places.set(placementKey(folderId, cardKey), m ? { c, m } : { c });
    }
  }
  let changed = false;
  addCloudDoc(log, 'folders');

  for (const [id, cf] of Object.entries(doc.folders ?? {})) {
    if (!validFolderId(id) || !validFolder(cf)) {
      result.invalid = true;
      continue;
    }
    const e = log.folders[id];
    if (cf.updatedAt < (e?.t ?? -Infinity)) {
      addPending(log, 'folders', id);
      continue;
    }
    if (isFolderTombstone(cf)) {
      if (folders.delete(id)) changed = true;
      log.folders[id] = { t: cf.updatedAt, deleted: true, h: '' };
    } else {
      const folder: Folder = {
        id,
        name: cf.name,
        icon: cf.icon,
        useForDecks: cf.useForDecks,
        createdAt: msToIso(cf.createdAt),
        updatedAt: msToIso(cf.updatedAt),
      };
      if (canonicalJson(folders.get(id)) !== canonicalJson(folder)) {
        folders.set(id, folder);
        changed = true;
      }
      log.folders[id] = { t: cf.updatedAt, deleted: false, h: hashFolder(folder) };
    }
    removePending(log, 'folders', id);
    unreject(log, 'folders', id);
  }

  for (const [key, cp] of Object.entries(doc.placements ?? {})) {
    if (!validPlacement(key, cp)) {
      result.invalid = true;
      continue;
    }
    const e = log.placements[key];
    if (cp.t < (e?.t ?? -Infinity)) {
      keepPending(log, 'placements', key);
      continue;
    }
    const m = copyMarks(cp.m);
    const value = Object.keys(cp.c).length ? (m ? { c: { ...cp.c }, m } : { c: { ...cp.c } }) : undefined;
    if (canonicalJson(places.get(key)) !== canonicalJson(value)) {
      if (value) places.set(key, value);
      else places.delete(key);
      changed = true;
    }
    log.placements[key] = { t: cp.t, deleted: !value, h: value ? hashPlacement(value.c, value.m) : '' };
    removePending(log, 'placements', key);
    unreject(log, 'placements', key);
    if (dirty.placements.has(key)) addRelabel(log, 'placements', key); // SYNC-190 (c)
  }

  if (absentMeansDeleted) {
    for (const id of Object.keys(log.folders)) {
      if (id in (doc.folders ?? {}) || log.pending.folders.includes(id)) continue;
      if (folders.delete(id)) changed = true;
      delete log.folders[id];
    }
    for (const key of Object.keys(log.placements)) {
      if (key in (doc.placements ?? {}) || log.pending.placements.includes(key)) continue;
      if (places.delete(key)) changed = true;
      delete log.placements[key];
    }
  }

  // A placement whose folder is gone after the merge (deleted on one device while a copy moved in on another).
  for (const key of [...places.keys()]) {
    if (folders.has(parsePlacementKey(key).folderId)) continue;
    places.delete(key);
    log.placements[key] = { t: nextStamp(now, log.placements[key]?.t), deleted: true, h: '' };
    addPending(log, 'placements', key);
    changed = true;
  }

  // COPY-090: once set anywhere, `copiesMigratedAt` stays set.
  if (doc.copiesMigratedAt !== null && doc.copiesMigratedAt !== undefined) {
    log.copiesMigratedSynced = true;
    delete log.pending.copiesMigrated;
  }
  const localMigrated = local?.copiesMigratedAt ?? null;
  const cloudMigrated =
    doc.copiesMigratedAt !== null && doc.copiesMigratedAt !== undefined ? msToIso(doc.copiesMigratedAt) : null;
  const copiesMigratedAt = localMigrated ?? cloudMigrated;
  if (copiesMigratedAt !== localMigrated) changed = true;

  if (!changed && local) return null;
  const placements: StoredFolders['placements'] = {};
  const placementMarks: NonNullable<StoredFolders['placementMarks']> = {};
  for (const [key, v] of places) {
    const { folderId, cardKey } = parsePlacementKey(key);
    (placements[folderId] ??= {})[cardKey] = v.c;
    if (v.m) (placementMarks[folderId] ??= {})[cardKey] = v.m;
  }
  return {
    schemaVersion: 1,
    updatedAt: local?.updatedAt ?? msToIso(now),
    folders: [...folders.values()],
    placements,
    ...(Object.keys(placementMarks).length ? { placementMarks } : {}),
    copiesMigratedAt,
  };
}

/**
 * SYNC-172 / SYNC-041 / SYNC-060 (H-833): `state/sharing` merges per entry of each map: the newer `t` wins and a tie
 * goes to the cloud (SYNC-061). `{ h: true }` hides the item locally, `{ h: false }` (the "shown again" tombstone)
 * shows it. Merge writes keep the pulled `t` and leave the pending set (SYNC-041). Returns the merged record, or null
 * when nothing changed locally. Mutates `log` and `result`.
 */
function mergeSharingDoc(
  local: StoredSharing | null,
  doc: SharingDoc,
  log: FullSyncLog,
  absentMeansDeleted: boolean,
  now: Ms,
  result: MergeResult,
): StoredSharing | null {
  const next: StoredSharing = {
    schemaVersion: 1,
    updatedAt: local?.updatedAt ?? msToIso(now),
    hiddenDecks: { ...(local?.hiddenDecks ?? {}) },
    hiddenFolders: { ...(local?.hiddenFolders ?? {}) },
    hiddenCards: { ...(local?.hiddenCards ?? {}) },
  };
  const maps = { d: next.hiddenDecks, f: next.hiddenFolders, c: next.hiddenCards } as const;
  const cloud = { d: doc.hiddenDecks ?? {}, f: doc.hiddenFolders ?? {}, c: doc.hiddenCards ?? {} } as const;
  let changed = false;
  addCloudDoc(log, 'sharing');

  for (const kind of ['d', 'f', 'c'] as const) {
    for (const [key, ce] of Object.entries(cloud[kind])) {
      if (!validHiddenEntry(kind, key, ce)) {
        result.invalid = true;
        continue;
      }
      const lk = sharingLogKey(kind, key);
      const e = log.sharing[lk];
      if (ce.t < (e?.t ?? -Infinity)) {
        addPending(log, 'sharing', lk);
        continue;
      }
      const was = maps[kind][key]?.h === true;
      if (ce.h) {
        if (!was || maps[kind][key].t !== ce.t) changed = true;
        maps[kind][key] = { h: true, t: ce.t };
      } else if (key in maps[kind]) {
        delete maps[kind][key];
        changed = true;
      }
      log.sharing[lk] = { t: ce.t, deleted: !ce.h, h: ce.h ? SHARING_HIDDEN_HASH : '' };
      removePending(log, 'sharing', lk);
      unreject(log, 'sharing', lk);
    }
  }

  if (absentMeansDeleted) {
    // SYNC-044: an entry the cloud no longer holds (purged tombstone) and this device has not changed is forgotten.
    for (const lk of Object.keys(log.sharing)) {
      const p = parseSharingLogKey(lk);
      if (!p || p.key in cloud[p.kind] || log.pending.sharing.includes(lk)) continue;
      if (p.key in maps[p.kind]) {
        delete maps[p.kind][p.key];
        changed = true;
      }
      delete log.sharing[lk];
    }
  }

  if (!changed && local) return null;
  return next;
}

/**
 * SYNC-021 / SYNC-041 (v0.23): `state/wishlist` merges per entry (by `updatedAt`, ties to the cloud; a newer tombstone
 * removes the entry, a newer edit restores it). Then two live entries of the same choice combine into the older
 * (WISH-091); the combined entry and the newer one's tombstone are stamped `max(now, pulled + 1 ms)` and pending (a
 * SYNC-041 exception), so every device receives the result. A merge never counts copies (WISH-075). Returns the merged
 * record, or null when nothing changed locally. Mutates `log` and `result`.
 */
function mergeWishlistDoc(
  local: StoredWishlist | null,
  doc: WishlistDoc,
  log: FullSyncLog,
  absentMeansDeleted: boolean,
  now: Ms,
  result: MergeResult,
): StoredWishlist | null {
  const entries = new Map<string, WishlistEntry>((local?.entries ?? []).map((e) => [e.id, e]));
  let changed = false;
  addCloudDoc(log, 'wishlist');

  for (const [id, ce] of Object.entries(doc.entries ?? {})) {
    if (!validWishlistEntryId(id) || !validWishlistEntry(ce)) {
      result.invalid = true;
      continue;
    }
    const e = log.wishlist[id];
    if (ce.updatedAt < (e?.t ?? -Infinity)) {
      addPending(log, 'wishlist', id);
      continue;
    }
    if (isWishlistTombstone(ce)) {
      if (entries.delete(id)) changed = true;
      log.wishlist[id] = { t: ce.updatedAt, deleted: true, h: '' };
    } else {
      const entry: WishlistEntry = {
        id,
        cardKey: ce.cardKey,
        printingId: ce.printingId,
        anyPrinting: ce.anyPrinting,
        want: ce.want,
        fromDecks: { ...ce.fromDecks },
        createdAt: msToIso(ce.createdAt),
        updatedAt: msToIso(ce.updatedAt),
      };
      if (canonicalJson(entries.get(id)) !== canonicalJson(entry)) {
        entries.set(id, entry);
        changed = true;
      }
      log.wishlist[id] = { t: ce.updatedAt, deleted: false, h: hashWishlistEntry(entry) };
    }
    removePending(log, 'wishlist', id);
    unreject(log, 'wishlist', id);
  }

  if (absentMeansDeleted) {
    for (const id of Object.keys(log.wishlist)) {
      if (id in (doc.entries ?? {}) || log.pending.wishlist.includes(id)) continue;
      if (entries.delete(id)) changed = true;
      delete log.wishlist[id];
    }
  }

  // WISH-091: duplicates (made offline on two devices) combine into the older entry.
  const combined = combineDuplicates([...entries.values()], msToIso(now));
  for (const c of combined.combined) {
    const t = nextStamp(now, log.wishlist[c.keep.id]?.t);
    const keep = { ...c.keep, updatedAt: msToIso(t) };
    entries.set(keep.id, keep);
    log.wishlist[keep.id] = { t, deleted: false, h: hashWishlistEntry(keep) };
    addPending(log, 'wishlist', keep.id);
    for (const id of c.dropped) {
      entries.delete(id);
      log.wishlist[id] = { t: nextStamp(now, log.wishlist[id]?.t), deleted: true, h: '' };
      addPending(log, 'wishlist', id);
    }
    changed = true;
  }

  if (!changed && local) return null;
  return { schemaVersion: 1, updatedAt: local?.updatedAt ?? msToIso(now), entries: [...entries.values()] };
}

/** Returns the merged tags record, or null when nothing changed locally. Mutates `log` and `result`. */
function mergeTags(
  local: StoredTags | null,
  doc: TagsDoc | undefined,
  log: StoredSyncLog,
  absentMeansDeleted: boolean,
  now: Ms,
  result: MergeResult,
): StoredTags | null {
  const tags = new Map<TagId, Tag>((local?.tags ?? []).map((t) => [t.id, t]));
  const lists = new Map<string, TagId[]>(Object.entries(local?.assignments ?? {}).filter(([, a]) => a.length > 0));
  let changed = false;

  if (doc) {
    addCloudDoc(log, 'tags');
    for (const [id, ct] of Object.entries(doc.tags ?? {})) {
      if (!validTag(ct)) {
        result.invalid = true;
        continue;
      }
      const e = log.tags[id];
      if (ct.updatedAt < (e?.t ?? -Infinity)) {
        addPending(log, 'tags', id);
        continue;
      }
      if (isTagTombstone(ct)) {
        if (tags.delete(id)) changed = true;
        log.tags[id] = { t: ct.updatedAt, deleted: true, h: '' };
      } else {
        const tag: Tag = {
          id,
          label: ct.label,
          key: ct.key,
          colour: ct.colour,
          excludeFromDecks: ct.excludeFromDecks,
          createdAt: msToIso(ct.createdAt),
        };
        if (canonicalJson(tags.get(id)) !== canonicalJson(tag)) {
          tags.set(id, tag);
          changed = true;
        }
        log.tags[id] = { t: ct.updatedAt, deleted: false, h: hashTag(tag) };
      }
      removePending(log, 'tags', id);
      unreject(log, 'tags', id);
    }

    for (const [target, ca] of Object.entries(doc.assignments ?? {})) {
      if (!validAssignment(ca)) {
        result.invalid = true;
        continue;
      }
      const e = log.assignments[target];
      if (ca.t < (e?.t ?? -Infinity)) {
        addPending(log, 'assignments', target);
        continue;
      }
      takeCloudList(target, ca.a, ca.t);
    }

    if (absentMeansDeleted) {
      for (const id of Object.keys(log.tags)) {
        if (id in (doc.tags ?? {}) || log.pending.tags.includes(id)) continue;
        if (tags.delete(id)) changed = true;
        delete log.tags[id];
      }
      for (const target of Object.keys(log.assignments)) {
        if (target in (doc.assignments ?? {}) || log.pending.assignments.includes(target)) continue;
        if (lists.delete(target)) changed = true;
        delete log.assignments[target];
      }
    }
  }

  // SYNC-065: two live tags with the same key → keep the earlier createdAt (then lower id).
  const byKey = new Map<string, Tag[]>();
  for (const t of tags.values()) byKey.set(t.key, [...(byKey.get(t.key) ?? []), t]);
  for (const group of byKey.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => isoToMs(a.createdAt) - isoToMs(b.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const [keep, ...drop] = group;
    for (const d of drop) {
      for (const [target, ids] of lists) {
        if (!ids.includes(d.id)) continue;
        const moved = ids.includes(keep.id) ? ids.filter((x) => x !== d.id) : ids.map((x) => (x === d.id ? keep.id : x));
        rewriteList(target, moved);
      }
      tags.delete(d.id);
      log.tags[d.id] = { t: nextStamp(now, log.tags[d.id]?.t), deleted: true, h: '' };
      addPending(log, 'tags', d.id);
      changed = true;
    }
  }

  // SYNC-066: ids of deleted or unknown tags are removed from every list.
  for (const [target, ids] of [...lists]) {
    const kept = ids.filter((x) => tags.has(x));
    if (kept.length !== ids.length) rewriteList(target, kept);
  }

  if (!changed && (local || !doc)) return null;
  return {
    schemaVersion: 3,
    updatedAt: local?.updatedAt ?? msToIso(now),
    tags: [...tags.values()],
    assignments: Object.fromEntries(lists),
  };

  function takeCloudList(target: string, a: TagId[], t: Ms): void {
    const mine = lists.get(target) ?? [];
    if (canonicalJson(mine) !== canonicalJson(a)) {
      if (a.length) lists.set(target, [...a]);
      else lists.delete(target);
      changed = true;
    }
    log.assignments[target] = { t, deleted: a.length === 0, h: a.length ? hashAssignment(a) : '' };
    removePending(log, 'assignments', target);
    unreject(log, 'assignments', target);
  }

  /** A list rewritten by the merge to a value neither side had: stamped and pending (SYNC-041). */
  function rewriteList(target: string, ids: TagId[]): void {
    if (ids.length) lists.set(target, ids);
    else lists.delete(target);
    log.assignments[target] = {
      t: nextStamp(now, log.assignments[target]?.t),
      deleted: ids.length === 0,
      h: ids.length ? hashAssignment(ids) : '',
    };
    addPending(log, 'assignments', target);
    changed = true;
  }
}
