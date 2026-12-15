import { parseLockKey } from '../storage/records';
import type { StoredCollection, StoredDeckLocks, StoredFolders, StoredTags, StoredWishlist } from '../storage/records';
import type { LocalSnapshot } from './merge';
import { deckToDoc } from './merge';
import { deckChangeTime } from './stamp';
import { PendingList, TOMBSTONE_TTL_MS, addRelabel, canonicalJson, cloneLog, isRelabel, isoToMs, itemRef, itemTime, parseSharingLogKey, removePending, unreject } from './sync-log';
import type { MarkedList, SharingKind } from './sync-log';
import { SHARING_CAPS } from '@shared/sharing';
import { copyMarks } from '@shared/marks';
import type { HiddenEntry } from '@shared/sharing';
import { cardToCloud, parsePlacementKey } from './sync-types';
import type {
  CloudAssignment,
  CloudCard,
  CloudFolder,
  CloudLock,
  CloudPlacement,
  CloudTag,
  CloudWishlistEntry,
  DeckDoc,
  ItemStamp,
  Ms,
  PushChanges,
  PushOutcome,
  StoredSyncLog,
} from './sync-types';

/**
 * SYNC-112 map caps (design decision 7; `locks` stays 6000 while old keys may exist, SYNC-017 v0.22; v0.22 SYNC-020:
 * `folders` 200 entries with tombstones, `placements` 6000).
 */
export const MAP_CAPS = {
  cards: 6000,
  tags: 400,
  assignments: 6000,
  locks: 6000,
  folders: 200,
  placements: 6000,
  /** SYNC-021 / SYNC-112 (v0.23): the `entries` map, tombstones included; live entries never pass it (WISH-015). */
  wishlist: 2000,
} as const;
/** COPY-016 / SYNC-020: live folders; more is never sent (SYNC-119 -> SYNC-124). */
export const LIVE_FOLDER_CAP = 100;

/** SYNC-017 v0.22: a `state/locks` key of an older shape (v0.18 `<deckId>|<cardKey>` or pre-v0.18 `<deckId>`). */
const oldLockKey = (key: string) => parseLockKey(key).shape !== 'v3';

type MapDoc = 'collection' | 'tags' | 'locks' | 'folders' | 'wishlist' | 'sharing';

export interface PlannedItem {
  list: PendingList;
  key: string;
  /** Stamp at plan time: the item leaves the pending set only if it did not change meanwhile. */
  t: Ms;
}

export interface PushPlan {
  changes: PushChanges;
  /** Items carried by each document write ('collection' | 'tags' | 'locks' | 'folders' | 'deck:<id>'). */
  items: Record<string, PlannedItem[]>;
  /** Tombstones removed with `deleteField()` per document (SYNC-034, SYNC-119). */
  purged: Record<MapDoc, PlannedItem[]>;
  /** SYNC-020: the folders write carries the pending `copiesMigratedAt`. */
  copiesMigrated?: boolean;
  /** Documents not sent because their live items alone exceed the cap (SYNC-119 → SYNC-124). */
  tooLarge: string[];
  empty: boolean;
  /**
   * SYNC-123: estimated size in bytes of the whole `state/collection` document after this push (every card
   * the log tracks, tombstones included). Set only when the push writes the collection.
   */
  collectionBytes?: number;
}

export interface PlanOptions {
  now: Ms;
  /** Areas not to write: newer cloud schema (SYNC-046), e.g. 'collection' or 'deck:<id>'. */
  readOnly: readonly string[];
  /** Account write (SYNC-012): `update()` of `lastClientVersion` when this device's build changed. */
  account?: PushChanges['account'];
  /** SYNC-118 (H-1554): the user pressed Sync now, or the one retry of a page load: rejected items are sent too. */
  retryRejected?: boolean;
  /** SYNC-189 (b) (H-1559): this pass did not pull first, so mark relabels wait for one that does. */
  skipRelabels?: boolean;
}

const rec = <T>(a: T | null | 'unreadable'): T | null => (a && a !== 'unreadable' ? a : null);

/**
 * Builds one push from the pending set (SYNC-043). Pure. Rejected items (SYNC-118), unreadable areas
 * (SYNC-033), newer-schema areas (SYNC-046) and deck deletions still inside the Undo window
 * (SYNC-035) are left out and stay pending.
 */
export function planPush(local: LocalSnapshot, log: StoredSyncLog, opts: PlanOptions): PushPlan {
  const { now } = opts;
  const plan: PushPlan = {
    changes: {},
    items: {},
    purged: { collection: [], tags: [], locks: [], folders: [], wishlist: [], sharing: [] },
    tooLarge: [],
    empty: true,
  };
  const rejected = new Set(opts.retryRejected ? [] : log.rejected);
  const pendingOf = (list: PendingList) =>
    (log.pending[list] ?? []).filter((k) => !rejected.has(itemRef(list, k)) && !(opts.skipRelabels && isRelabel(log, list, k)));
  const expired = (t: Ms) => t < now - TOMBSTONE_TTL_MS;
  const ro = new Set(opts.readOnly);

  if (opts.account) {
    plan.changes.account = opts.account;
    plan.empty = false;
  }

  // ---- Decks first: a lock is pushed only with (or after) its deck (SYNC-076) ----
  const decks = new Map((local.decks ?? []).map((d) => [d.id, d]));
  const deckDocs: Record<string, DeckDoc> = {};
  for (const id of pendingOf('decks')) {
    if (local.unreadableDecks.includes(id) || ro.has(`deck:${id}`)) continue;
    const tomb = log.deckTombstones[id];
    const deck = decks.get(id);
    if (tomb && !deck) {
      if (tomb.pushAfter > now) continue; // SYNC-035 Undo window
      deckDocs[id] = {
        schemaVersion: 1,
        createdAt: tomb.createdAt,
        updatedAt: tomb.deletedAt,
        deletedAt: tomb.deletedAt,
        syncedAt: 0,
      };
      plan.items[`deck:${id}`] = [{ list: 'decks', key: id, t: tomb.deletedAt }];
    } else if (deck) {
      deckDocs[id] = deckToDoc(deck);
      // SYNC-018 (d): the change time, max(updatedAt, copiesUpdatedAt), is what `knownDecks` holds.
      plan.items[`deck:${id}`] = [{ list: 'decks', key: id, t: deckChangeTime(deck) }];
    }
  }
  const hardDelete = Object.entries(log.deckTombstones)
    .filter(([id, t]) => expired(t.deletedAt) && !log.pending.decks.includes(id) && log.cloudDocs.includes(`deck:${id}`))
    .map(([id]) => id);
  if (Object.keys(deckDocs).length) {
    plan.changes.decks = deckDocs;
    plan.empty = false;
  }
  if (hardDelete.length) {
    plan.changes.hardDelete = hardDelete;
    plan.empty = false;
  }

  // ---- Collection (SYNC-013, SYNC-014) ----
  const collection = rec(local.collection);
  if (local.collection !== 'unreadable' && !ro.has('collection')) {
    const keys = pendingOf('cards');
    const replace = !!log.pending.collectionReplace || !log.cloudDocs.includes('collection');
    // SYNC-118: a refused Replace waits with its cards, like any rejected item.
    if (keys.length || (log.pending.collectionReplace && !log.pending.cards.length)) {
      const area = planMap('collection', 'cards', log.cards, replace ? Object.keys(log.cards) : keys, MAP_CAPS.cards, now, plan, (k, e) =>
        cardValue(collection, k, e),
      );
      if (area) {
        plan.collectionBytes = collectionDocBytes(collection, log);
        plan.changes.collection = {
          replace,
          updatedAt: area.updatedAt,
          cards: area.values as Record<string, CloudCard>,
          purge: area.purge,
          catalogVersion: collection?.catalogVersion ?? '',
        };
        plan.empty = false;
      }
    }
  }

  // ---- Tags (SYNC-015) ----
  const tagsRec = rec(local.tags);
  if (local.tags !== 'unreadable' && !ro.has('tags')) {
    const tagKeys = pendingOf('tags');
    const targetKeys = pendingOf('assignments');
    if (tagKeys.length || targetKeys.length) {
      const replace = !log.cloudDocs.includes('tags');
      const t = planMap('tags', 'tags', log.tags, replace ? Object.keys(log.tags) : tagKeys, MAP_CAPS.tags, now, plan, (k, e) =>
        tagValue(tagsRec, k, e),
      );
      const a = planMap(
        'tags',
        'assignments',
        log.assignments,
        replace ? Object.keys(log.assignments) : targetKeys,
        MAP_CAPS.assignments,
        now,
        plan,
        (k, e) => assignmentValue(tagsRec, k, e),
      );
      if (t || a) {
        plan.changes.tags = {
          replace,
          updatedAt: Math.max(t?.updatedAt ?? 0, a?.updatedAt ?? 0),
          tags: (t?.values ?? {}) as Record<string, CloudTag>,
          assignments: (a?.values ?? {}) as Record<string, CloudAssignment>,
          purgeTags: t?.purge ?? [],
          purgeAssignments: a?.purge ?? [],
        };
        plan.empty = false;
      }
    }
  }

  // ---- Locks (SYNC-017 v0.22: per deck, `d|<deckId>`) ----
  // A v1 / v2 record is the copies-migration input (COPY-093): nothing is pushed for it until the migration wrote v3.
  const locksRec = rec(local.locks);
  if (local.locks !== 'unreadable' && !ro.has('locks') && (!locksRec || locksRec.schemaVersion === 3)) {
    const deckInCloud = (id: string) => log.cloudDocs.includes(`deck:${id}`) || (id in deckDocs && deckDocs[id].deletedAt === null);
    const replace = !log.cloudDocs.includes('locks');
    const keys = (replace ? Object.keys(log.locks) : pendingOf('locks')).filter(
      (key) => log.locks[key]?.unlocked || deckInCloud(parseLockKey(key).deckId),
    );
    if (keys.length && (!replace || pendingOf('locks').length > 0)) {
      const lockEntries = Object.fromEntries(
        Object.entries(log.locks).map(([k, e]) => [k, { t: e.t, deleted: e.unlocked, h: e.h }]),
      );
      // SYNC-017: an old-shape key is removed (`deleteField`) in the same update(), never written as a tombstone.
      const area = planMap(
        'locks',
        'locks',
        lockEntries,
        keys,
        MAP_CAPS.locks,
        now,
        plan,
        (k, e) => lockValue(locksRec as StoredDeckLocks | null, k, e),
        (k, e) => e.deleted && oldLockKey(k),
      );
      if (area) {
        plan.changes.locks = { replace, updatedAt: area.updatedAt, locks: area.values as Record<string, CloudLock>, purge: area.purge };
        plan.empty = false;
      }
    }
  }

  // ---- Folders and placements (SYNC-020, v0.22) ----
  const foldersArea = local.folders ?? null;
  const foldersRec = rec(foldersArea);
  if (foldersArea !== 'unreadable' && !ro.has('folders')) {
    const folderKeys = pendingOf('folders');
    const placementKeys = pendingOf('placements');
    const migratedAt = foldersRec?.copiesMigratedAt ? isoToMs(foldersRec.copiesMigratedAt) : undefined;
    const migratedPending = !!log.pending.copiesMigrated && migratedAt !== undefined;
    if (folderKeys.length || placementKeys.length || migratedPending) {
      const replace = !log.cloudDocs.includes('folders');
      const folderLog = log.folders ?? {};
      const placementLog = log.placements ?? {};
      const f = planMap(
        'folders',
        'folders',
        folderLog,
        replace ? Object.keys(folderLog) : folderKeys,
        MAP_CAPS.folders,
        now,
        plan,
        (k, e) => folderValue(foldersRec, k, e),
        undefined,
        LIVE_FOLDER_CAP,
      );
      const p = planMap(
        'folders',
        'placements',
        placementLog,
        replace ? Object.keys(placementLog) : placementKeys,
        MAP_CAPS.placements,
        now,
        plan,
        (k, e) => placementValue(foldersRec, k, e),
      );
      if (plan.tooLarge.includes('folders')) {
        // SYNC-119 -> SYNC-124: the whole document waits; nothing of it is sent.
        delete plan.items['folders'];
        plan.purged.folders = [];
      } else if (f || p || migratedPending) {
        plan.changes.folders = {
          replace,
          updatedAt: Math.max(f?.updatedAt ?? 0, p?.updatedAt ?? 0) || now,
          folders: (f?.values ?? {}) as Record<string, CloudFolder>,
          placements: (p?.values ?? {}) as Record<string, CloudPlacement>,
          purgeFolders: f?.purge ?? [],
          purgePlacements: p?.purge ?? [],
          ...(migratedAt !== undefined ? { copiesMigratedAt: migratedAt } : {}),
        };
        plan.items['folders'] ??= [];
        if (migratedPending) plan.copiesMigrated = true;
        plan.empty = false;
      }
    }
  }

  // ---- Wishlist (SYNC-021, v0.23): one FieldPath per changed entry ----
  const wishlistArea = local.wishlist ?? null;
  const wishlistRec = rec(wishlistArea);
  if (wishlistArea !== 'unreadable' && !ro.has('wishlist')) {
    const keys = pendingOf('wishlist');
    if (keys.length) {
      const replace = !log.cloudDocs.includes('wishlist');
      const entryLog = log.wishlist ?? {};
      const w = planMap('wishlist', 'wishlist', entryLog, replace ? Object.keys(entryLog) : keys, MAP_CAPS.wishlist, now, plan, (k, e) =>
        wishlistValue(wishlistRec, k, e),
      );
      if (w) {
        plan.changes.wishlist = {
          replace,
          updatedAt: w.updatedAt,
          entries: w.values as Record<string, CloudWishlistEntry>,
          purge: w.purge,
        };
        plan.empty = false;
      }
    }
  }

  // ---- Sharing (SYNC-172, H-833): one FieldPath per changed hide setting, in three maps of one document ----
  const sharingArea = local.sharing ?? null;
  if (sharingArea !== 'unreadable' && !ro.has('sharing')) {
    const keys = pendingOf('sharing');
    if (keys.length) {
      const replace = !log.cloudDocs.includes('sharing');
      const all = log.sharing ?? {};
      const part = (kind: SharingKind) => {
        const entries = Object.fromEntries(Object.entries(all).filter(([k]) => parseSharingLogKey(k)?.kind === kind));
        const ks = replace ? Object.keys(entries) : keys.filter((k) => k in entries);
        return { entries, ks };
      };
      const value = (_k: string, e: ItemStamp): HiddenEntry => ({ h: !e.deleted, t: e.t });
      // A tombstone (`h: false`) is a value here, not a deletion: an expired one is purged with deleteField().
      const plans = (['d', 'f', 'c'] as const).map((kind) => {
        const { entries, ks } = part(kind);
        const cap = SHARING_CAPS[kind === 'd' ? 'hiddenDecks' : kind === 'f' ? 'hiddenFolders' : 'hiddenCards'];
        return planMap('sharing', 'sharing', entries, ks, cap, now, plan, value);
      });
      const strip = (o: Record<string, unknown> | undefined) =>
        Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k.slice(2), v])) as Record<string, HiddenEntry>;
      const stripKeys = (ks: string[] | undefined) => (ks ?? []).map((k) => k.slice(2));
      if (plans.some((p) => p)) {
        plan.changes.sharing = {
          replace,
          updatedAt: Math.max(0, ...plans.map((p) => p?.updatedAt ?? 0)) || now,
          hiddenDecks: strip(plans[0]?.values),
          hiddenFolders: strip(plans[1]?.values),
          hiddenCards: strip(plans[2]?.values),
          purgeDecks: replace ? [] : stripKeys(plans[0]?.purge),
          purgeFolders: replace ? [] : stripKeys(plans[1]?.purge),
          purgeCards: replace ? [] : stripKeys(plans[2]?.purge),
        };
        plan.empty = false;
      }
    }
  }


  return plan;
}

/**
 * The first-sign-in flow's only write (SYNC-048, SYNC-050): the account `set()` (case a) or `update()`
 * (cases c / e when this build differs). Nothing else is sent, even if the download left an item pending
 * or an expired deck tombstone to purge: those wait for the first regular push.
 */
export function planAccountPush(account: NonNullable<PushChanges['account']>): PushPlan {
  return {
    changes: { account },
    items: {},
    purged: { collection: [], tags: [], locks: [], folders: [], wishlist: [], sharing: [] },
    tooLarge: [],
    empty: false,
  };
}

/**
 * One map of one document: values for `keys`, expired tombstones purged (SYNC-034), and the oldest
 * tombstones dropped early when the map would pass its cap (SYNC-119). Null when nothing is sent.
 */
function planMap(
  doc: MapDoc,
  list: PendingList,
  entries: Record<string, ItemStamp>,
  keys: string[],
  cap: number,
  now: Ms,
  plan: PushPlan,
  value: (key: string, e: ItemStamp) => unknown,
  forcePurge: (key: string, e: ItemStamp) => boolean = () => false,
  liveCap = cap,
): { values: Record<string, unknown>; purge: string[]; updatedAt: Ms } | null {
  const all = Object.entries(entries);
  const tombs = all.filter(([, e]) => e.deleted).sort((a, b) => a[1].t - b[1].t);
  const purge = new Set(tombs.filter(([k, e]) => e.t < now - TOMBSTONE_TTL_MS || forcePurge(k, e)).map(([k]) => k));
  const live = all.length - tombs.length;
  if (live > Math.min(cap, liveCap)) {
    if (!plan.tooLarge.includes(doc)) plan.tooLarge.push(doc);
    return null;
  }
  for (const [k] of tombs) {
    if (all.length - purge.size <= cap) break;
    purge.add(k);
  }
  const values: Record<string, unknown> = {};
  let updatedAt = 0;
  const items = (plan.items[doc] ??= []);
  for (const k of keys) {
    const e = entries[k];
    if (!e) continue;
    if (purge.has(k)) continue;
    const v = value(k, e);
    if (v === undefined) continue;
    values[k] = v;
    updatedAt = Math.max(updatedAt, e.t);
    items.push({ list, key: k, t: e.t });
  }
  for (const k of purge) {
    // A purged tombstone is settled by the same write: the key is gone from the cloud map.
    plan.purged[doc].push({ list, key: k, t: entries[k].t });
    items.push({ list, key: k, t: entries[k].t });
  }
  if (!Object.keys(values).length && !purge.size) return null;
  return { values, purge: [...purge], updatedAt: updatedAt || now };
}

/** SYNC-123 (SHOULD): above this the app logs a warning for RJ (the 8-bucket split is the migration path). */
export const COLLECTION_WARN_BYTES = 700 * 1024;

const utf8Bytes = (s: string) => new TextEncoder().encode(s).length;

/**
 * Firestore's storage size of a value (its documented rules: a string is its UTF-8 bytes + 1, a number 8,
 * a boolean or null 1, a map the sum of its keys (UTF-8 + 1) and values, an array the sum of its values).
 */
export function firestoreValueBytes(v: unknown): number {
  if (typeof v === 'string') return utf8Bytes(v) + 1;
  if (typeof v === 'number') return 8;
  if (typeof v === 'boolean' || v === null || v === undefined) return 1;
  if (Array.isArray(v)) return v.reduce((n: number, x) => n + firestoreValueBytes(x), 0);
  if (typeof v === 'object') {
    let n = 0;
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) n += utf8Bytes(k) + 1 + firestoreValueBytes(x);
    return n;
  }
  return 0;
}

/**
 * SYNC-123: estimated size of `users/{uid}/state/collection`: the document name (`users`, a 28-character uid,
 * `state`, `collection`, + 16), the 32-byte document overhead, and its fields as this device would leave them.
 */
export function collectionDocBytes(c: StoredCollection | null, log: StoredSyncLog): number {
  const cards: Record<string, CloudCard> = {};
  for (const [k, e] of Object.entries(log.cards)) {
    const v = cardValue(c, k, e);
    if (v) cards[k] = v;
  }
  const name = 6 + 29 + 6 + 11 + 16;
  return name + 32 + firestoreValueBytes({ schemaVersion: 1, updatedAt: 0, catalogVersion: c?.catalogVersion ?? '', cards });
}

function cardValue(c: StoredCollection | null, k: string, e: ItemStamp): CloudCard | undefined {
  if (e.deleted) return { q: 0, t: e.t, p: {} };
  const card = c?.cards[k];
  return card ? cardToCloud(card, e.t) : undefined;
}

function tagValue(tags: StoredTags | null, id: string, e: ItemStamp): CloudTag | undefined {
  if (e.deleted) return { deleted: true, updatedAt: e.t };
  const t = tags?.tags.find((x) => x.id === id);
  return t
    ? {
        label: t.label,
        key: t.key,
        colour: t.colour,
        excludeFromDecks: t.excludeFromDecks,
        createdAt: isoToMs(t.createdAt),
        updatedAt: e.t,
      }
    : undefined;
}

function assignmentValue(tags: StoredTags | null, target: string, e: ItemStamp): CloudAssignment | undefined {
  if (e.deleted) return { a: [], t: e.t };
  const a = tags?.assignments[target];
  return a && a.length ? { a: [...a], t: e.t } : undefined;
}

function lockValue(locks: StoredDeckLocks | null, key: string, e: ItemStamp): CloudLock | undefined {
  if (e.deleted) return { lockedAt: null, updatedAt: e.t };
  const k = parseLockKey(key);
  if (k.shape !== 'v3') return undefined; // never written again (SYNC-017 v0.22)
  const l = locks?.locks.find((x) => x.deckId === k.deckId);
  return l ? { lockedAt: isoToMs(l.lockedAt), updatedAt: e.t } : undefined;
}

function folderValue(rec: StoredFolders | null, id: string, e: ItemStamp): CloudFolder | undefined {
  if (e.deleted) return { deleted: true, updatedAt: e.t };
  const f = rec?.folders.find((x) => x.id === id);
  return f
    ? { name: f.name, icon: f.icon, useForDecks: f.useForDecks, createdAt: isoToMs(f.createdAt), updatedAt: e.t }
    : undefined;
}

function placementValue(rec: StoredFolders | null, key: string, e: ItemStamp): CloudPlacement | undefined {
  if (e.deleted) return { c: {}, t: e.t };
  const { folderId, cardKey } = parsePlacementKey(key);
  const c = rec?.placements[folderId]?.[cardKey];
  if (!c || !Object.keys(c).length) return undefined;
  // SYNC-020 v0.40 (H-1521): the folder's marked copies ride on the placement; never `{}`.
  const m = copyMarks(rec?.placementMarks?.[folderId]?.[cardKey]);
  return m ? { c: { ...c }, t: e.t, m } : { c: { ...c }, t: e.t };
}

function wishlistValue(rec: StoredWishlist | null, id: string, e: ItemStamp): CloudWishlistEntry | undefined {
  if (e.deleted) return { deleted: true, updatedAt: e.t };
  const w = rec?.entries.find((x) => x.id === id);
  return w
    ? {
        cardKey: w.cardKey,
        printingId: w.printingId,
        anyPrinting: w.anyPrinting,
        want: w.want,
        fromDecks: { ...w.fromDecks },
        createdAt: isoToMs(w.createdAt),
        updatedAt: e.t,
      }
    : undefined;
}

/** Current stamp of an item in the log (decks: knownDecks). */
const currentStamp = (log: StoredSyncLog, item: PlannedItem): Ms | undefined => itemTime(log, item.list, item.key);

/**
 * SYNC-189 (b) (H-1559): the value a push sent is still the stored one. A relabel keeps the change time, so for the items
 * that carry marks an equal time alone doesn't say so.
 */
function stillStored(local: LocalSnapshot, log: StoredSyncLog, plan: PushPlan, item: PlannedItem): boolean {
  const same = (sent: unknown, now: unknown) => sent === undefined || canonicalJson(sent) === canonicalJson(now ?? null);
  if (item.list === 'cards') {
    const e = log.cards[item.key];
    return same(plan.changes.collection?.cards[item.key], e && cardValue(rec(local.collection), item.key, e));
  }
  if (item.list === 'placements') {
    const e = log.placements?.[item.key];
    return same(plan.changes.folders?.placements[item.key], e && placementValue(rec(local.folders ?? null), item.key, e));
  }
  if (item.list === 'decks') {
    const sent = plan.changes.decks?.[item.key];
    const deck = local.decks.find((d) => d.id === item.key);
    return !sent || sent.deletedAt !== null || same(sent, deck && deckToDoc(deck));
  }
  return true;
}

/**
 * Applies the successful documents of a push to the log (pure): their items leave the pending set
 * unless they changed during the push, purged tombstones leave the log, and the documents are
 * known to exist in the cloud. Failed documents are untouched (they stay pending). `local` is the device as it is now
 * (SYNC-189 (b)): an item whose marks were relabelled during the push was sent with its old marks, so it goes on waiting,
 * as a relabel.
 */
export function applyPushSuccess(log: StoredSyncLog, plan: PushPlan, outcome: PushOutcome, local?: LocalSnapshot): StoredSyncLog {
  const next = cloneLog(log);
  const ok = (ref: string) => outcome[ref] === 'ok';
  for (const [ref, items] of Object.entries(plan.items)) {
    if (!ok(ref)) continue;
    if (!next.cloudDocs.includes(ref)) next.cloudDocs.push(ref);
    for (const item of items) {
      if (currentStamp(next, item) !== item.t) continue;
      const relabelled = local && !stillStored(local, next, plan, item);
      removePending(next, item.list, item.key);
      unreject(next, item.list, item.key);
      if (relabelled) addRelabel(next, item.list as MarkedList, item.key);
    }
    if (ref === 'collection') delete next.pending.collectionReplace;
  }
  for (const doc of ['collection', 'tags', 'locks', 'folders', 'wishlist', 'sharing'] as const) {
    if (!ok(doc)) continue;
    for (const item of plan.purged[doc]) {
      if (currentStamp(next, item) !== item.t) continue;
      if (item.list === 'locks') delete next.locks[item.key];
      else if (item.list !== 'decks') delete (next[item.list] as Record<string, ItemStamp>)[item.key];
      removePending(next, item.list, item.key);
    }
  }
  if (plan.changes.folders?.copiesMigratedAt !== undefined && ok('folders')) {
    next.copiesMigratedSynced = true;
    delete next.pending.copiesMigrated;
  }
  for (const id of plan.changes.hardDelete ?? []) {
    if (!ok(`delete:${id}`)) continue;
    delete next.deckTombstones[id];
    delete next.knownDecks[id];
    delete next.deckCreated?.[id];
    next.cloudDocs = next.cloudDocs.filter((r) => r !== `deck:${id}`);
  }
  const account = plan.changes.account;
  if (account && ok('account')) {
    if (account.lastClientVersion !== undefined) next.pending.account = false;
    // SYNC-188 (d): the dismissal reached the cloud (unless a newer one was recorded meanwhile).
    if (account.lastSeenRelease !== undefined && account.lastSeenRelease === next.lastSeenRelease) {
      delete next.lastSeenReleasePending;
    }
  }
  return next;
}

