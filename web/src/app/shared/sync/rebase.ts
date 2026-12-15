/**
 * SPEC-019 section H (H-881): trade receipts in the merge (TRADE-105 to TRADE-107). Pure, like the merge (SYNC-131).
 *
 * `rebasePulled()` runs before the per-item merge. For each receipt this device hasn't merged yet, a document of the
 * receipt is handled once a pull returned it **after** the receipt's write (`syncedAt` ≥ the receipt's; same commit =
 * same server time). Its items go through the shared `rebaseOnReceipt()` (TRADE-106): in cases (a) and (c) the device's
 * value plus the trade's delta replaces the local value, stamped newer than both sides and pending, so the normal merge
 * then keeps it ("local won") and the next push sends it. A document whose cursor already passed the receipt's write
 * before this pull (a log from before H-881) was merged without the receipt: nothing is added. The receipt is marked
 * merged in the device-local log once every document it wrote was handled.
 *
 * `finishRebase()` runs after the merge: the rebased records are written even when the merge itself changed nothing,
 * and a locked deck a handled trade left short is unlocked (TRADE-107, as COPY-056 / COPY-065).
 */
import {
  REBASE_KINDS,
  rebaseOnReceipt,
  type CopiesValue,
  type DeckCopiesValue,
  type RebaseCloud,
  type RebaseKind,
  type RebaseLocal,
  type RebaseLog,
  type Stamp,
  type WishValue,
} from '@shared/trade-rebase';
import { TRADE_RETENTION_MS } from '@shared/trades';
import { type CopyMarks, type PlaceMarks, copyMarks, copyPlaceMarks } from '@shared/marks';
import {
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredWishlist,
  UserDeck,
  WishlistEntry,
  deckCards,
  deckLockKey,
} from '../storage/records';
import type { LocalSnapshot, MergeInput, MergeResult } from './merge';
import { deckChangeTime, nextStamp } from './stamp';
import {
  DAY_MS,
  FullSyncLog,
  addPending,
  cloneLog,
  hashCard,
  hashPlacement,
  hashWishlistEntry,
  isRelabel,
  isoToMs,
  msToIso,
  unreject,
} from './sync-log';
import {
  KNOWN_DOC_SCHEMA,
  Ms,
  PendingReceipt,
  PulledReceipt,
  StoredSyncLog,
  cardFromCloud,
  cardToCloud,
  docChangeTime,
  isWishlistTombstone,
  parsePlacementKey,
  placementKey,
} from './sync-types';
import { validCard, validDeck, validPlacement, validWishlistEntry } from './validate';

/** TRADE-107: the COPY-065 line for a deck the rebase unlocked. */
export const rebaseUnlockedLine = (deckName: string): string => `'${deckName}' is no longer locked.`;

export interface RebasePre {
  /** The local snapshot with the rebased values. */
  local: LocalSnapshot;
  /** The log with the rebased stamps (pending) and the receipt bookkeeping. */
  log: FullSyncLog;
  touched: { collection: boolean; folders: boolean; wishlist: boolean; decks: Set<string> };
  /** Decks a receipt handled in this pull took copies from (TRADE-107 candidates). */
  shortCandidates: Set<string>;
}

/** A receipt as stored by the adapter: anything else is ignored (SYNC-047's spirit: never trust a pulled shape). */
export function validReceipt(r: unknown): r is PulledReceipt {
  if (!r || typeof r !== 'object') return false;
  const x = r as Record<string, unknown>;
  const map = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
  const d = x['deltas'] as Record<string, unknown> | undefined;
  return (
    typeof x['tradeId'] === 'string' &&
    typeof x['stamp'] === 'number' &&
    Number.isFinite(x['stamp']) &&
    typeof x['syncedAt'] === 'number' &&
    Number.isFinite(x['syncedAt']) &&
    Array.isArray(x['docs']) &&
    (x['docs'] as unknown[]).every((s) => typeof s === 'string') &&
    map(d) &&
    REBASE_KINDS.every((k) => map(d![k]))
  );
}

/** The local deck order of SPEC-005 OWN-005 (`updatedAt` descending, `createdAt` descending, then id), for WISH-043. */
function deckOrder(decks: readonly UserDeck[]): string[] {
  return [...decks]
    .sort(
      (a, b) =>
        isoToMs(b.updatedAt) - isoToMs(a.updatedAt) ||
        isoToMs(b.createdAt) - isoToMs(a.createdAt) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
    .map((d) => d.id);
}

const toWishValue = (e: WishlistEntry): WishValue => ({
  cardKey: e.cardKey,
  printingId: e.printingId,
  anyPrinting: e.anyPrinting,
  want: e.want,
  fromDecks: { ...e.fromDecks },
  createdAt: isoToMs(e.createdAt),
  updatedAt: isoToMs(e.updatedAt),
});

const logStamp = (e: { t: Ms; h: string; deleted: boolean } | undefined): Stamp | undefined =>
  e ? { t: e.t, h: e.deleted ? '' : e.h } : undefined;

export function rebasePulled(input: MergeInput): RebasePre {
  const { pulled, now } = input;
  const log = cloneLog(input.log);
  const local: LocalSnapshot = { ...input.local };
  const pre: RebasePre = {
    local,
    log,
    touched: { collection: false, folders: false, wishlist: false, decks: new Set() },
    shortCandidates: new Set(),
  };
  const book = structuredClone(log.receipts ?? { pending: {}, merged: {} });

  // TRADE-108 (b): a receipt lives 365 days; older bookkeeping is dropped (pending ones fall back to the normal merge).
  for (const [id, r] of Object.entries(book.pending)) if (r.stamp < now - TRADE_RETENTION_MS) delete book.pending[id];
  for (const [id, s] of Object.entries(book.merged)) if (s < now - TRADE_RETENTION_MS - DAY_MS) delete book.merged[id];
  const read = pulled.receipts;
  if (read && pulled.fullRead) {
    // A full read returns every receipt: a merged id it no longer holds has expired in the cloud.
    const ids = new Set(read.map((r) => r?.tradeId));
    for (const id of Object.keys(book.merged)) if (!ids.has(id)) delete book.merged[id];
  }
  for (const r of read ?? []) {
    if (!validReceipt(r) || r.tradeId in book.merged || r.tradeId in book.pending) continue;
    book.pending[r.tradeId] = { ...structuredClone(r), left: [...new Set(r.docs)] };
  }
  if (!Object.keys(book.pending).length) {
    if (log.receipts || read?.length) log.receipts = book;
    return pre;
  }

  const prior = input.log.cursors;
  const order = Object.values(book.pending).sort((a, b) => a.stamp - b.stamp || (a.tradeId < b.tradeId ? -1 : 1));
  for (const r of order) {
    const handled = new Set<string>();
    const fresh: string[] = [];
    for (const ref of r.left) {
      const isDeck = ref.startsWith('deck:');
      const cursor = isDeck ? prior.decks : prior.state;
      if (cursor !== null && cursor !== undefined && cursor >= r.syncedAt) {
        handled.add(ref); // this device already pulled that write (before it knew the receipt): normal merge only
        continue;
      }
      const doc = pulledDoc(input, ref);
      if (doc === undefined) {
        // A full read that doesn't return a deck the receipt wrote: the deck is gone (purged); nothing to rebase.
        if (pulled.fullRead && isDeck) handled.add(ref);
        continue;
      }
      if (doc === 'unusable' || doc.syncedAt < r.syncedAt) continue; // wait for a later pull (or the 365 days)
      handled.add(ref);
      fresh.push(ref);
    }
    if (fresh.length) applyReceipt(input, pre, r, fresh);
    r.left = r.left.filter((ref) => !handled.has(ref));
    if (!r.left.length) {
      delete book.pending[r.tradeId];
      book.merged[r.tradeId] = r.stamp;
    }
  }
  log.receipts = book;
  return pre;
}

/** The pulled document behind a receipt's `docs` entry, `'unusable'` when the merge won't use it, or undefined. */
function pulledDoc(input: MergeInput, ref: string): { syncedAt: Ms } | 'unusable' | undefined {
  const { pulled, local } = input;
  if (ref.startsWith('deck:')) {
    const id = ref.slice(5);
    const doc = pulled.decks[id];
    if (!doc) return undefined;
    if (local.unreadableDecks.includes(id) || doc.schemaVersion > KNOWN_DOC_SCHEMA || !validDeck(id, doc)) return 'unusable';
    return doc;
  }
  const area = ref === 'collection' ? 'collection' : ref === 'folders' ? 'folders' : ref === 'wishlist' ? 'wishlist' : null;
  if (!area) return 'unusable';
  const doc = pulled[area];
  if (!doc) return undefined;
  if ((local[area] ?? null) === 'unreadable' || doc.schemaVersion > KNOWN_DOC_SCHEMA) return 'unusable';
  return doc;
}

/** Runs the shared rule for the documents of `r` handled now and writes its result into `pre.local` and `pre.log`. */
function applyReceipt(input: MergeInput, pre: RebasePre, r: PendingReceipt, refs: string[]): void {
  const { pulled, now } = input;
  const log = pre.log;
  const local = pre.local;
  const iso = msToIso(now);

  // ---- The device's side ----
  const collection = local.collection && local.collection !== 'unreadable' ? local.collection : null;
  const folders = local.folders && local.folders !== 'unreadable' ? local.folders : null;
  const wishlist = local.wishlist && local.wishlist !== 'unreadable' ? local.wishlist : null;
  const rl: RebaseLocal = { cards: {}, placements: {}, decks: {}, wishlist: {}, deckOrder: deckOrder(local.decks) };
  for (const [k, c] of Object.entries(collection?.cards ?? {})) {
    const { q, p, m } = cardToCloud(c, 0);
    rl.cards[k] = { q, p, ...(m ? { m } : {}) };
  }
  rl.placementMarks = {};
  rl.deckMarks = {};
  for (const [folderId, cards] of Object.entries(folders?.placements ?? {})) {
    for (const [cardKey, c] of Object.entries(cards)) {
      if (!Object.keys(c).length) continue;
      const key = placementKey(folderId, cardKey);
      rl.placements[key] = { ...c };
      // TRADE-106 v0.1.22 (H-1521): the placement's marks rebase with it.
      const m = copyMarks(folders?.placementMarks?.[folderId]?.[cardKey]);
      if (m) rl.placementMarks[key] = m;
    }
  }
  for (const d of local.decks) {
    rl.decks[d.id] = structuredClone(d.copies ?? {});
    const m = copyPlaceMarks(d.copyMarks);
    if (m) rl.deckMarks[d.id] = m;
  }
  for (const e of wishlist?.entries ?? []) rl.wishlist[e.id] = toWishValue(e);
  const stampsOf = (m: Record<string, { t: Ms; h: string; deleted: boolean }>) =>
    Object.fromEntries(Object.entries(m).map(([k, e]) => [k, logStamp(e)!]));
  // SYNC-189 (e) / TRADE-106 (H-1559): an item that waits only as a mark relabel is not this device's edit.
  const edits = (list: 'cards' | 'placements' | 'decks') => log.pending[list].filter((k) => !isRelabel(log, list, k));
  const rlog: RebaseLog = {
    pending: { cards: edits('cards'), placements: edits('placements'), decks: edits('decks'), wishlist: log.pending.wishlist },
    stamps: {
      cards: stampsOf(log.cards),
      placements: stampsOf(log.placements),
      decks: Object.fromEntries(Object.entries(log.knownDecks).map(([id, t]) => [id, { t, h: '' }])),
      wishlist: stampsOf(log.wishlist),
    },
  };

  // ---- The pull's side, hashed as the log hashes ----
  const cloud: RebaseCloud = { docs: refs, stamps: { cards: {}, placements: {}, decks: {}, wishlist: {} } };
  const wanted = (kind: RebaseKind) => Object.keys(r.deltas[kind] ?? {});
  if (refs.includes('collection')) {
    for (const k of wanted('cards')) {
      const c = pulled.collection?.cards?.[k];
      if (!validCard(c)) continue;
      cloud.stamps.cards[k] = { t: c.t, h: c.q > 0 ? hashCard(cardFromCloud(c)) : '' };
    }
  }
  if (refs.includes('folders')) {
    for (const key of wanted('placements')) {
      const p = pulled.folders?.placements?.[key];
      if (!validPlacement(key, p)) continue;
      cloud.stamps.placements[key] = { t: p.t, h: Object.keys(p.c).length ? hashPlacement(p.c, p.m) : '' };
    }
  }
  if (refs.includes('wishlist')) {
    for (const id of wanted('wishlist')) {
      const e = pulled.wishlist?.entries?.[id];
      if (!validWishlistEntry(e)) continue;
      cloud.stamps.wishlist[id] = isWishlistTombstone(e)
        ? { t: e.updatedAt, h: '' }
        : {
            t: e.updatedAt,
            h: hashWishlistEntry({
              id,
              cardKey: e.cardKey,
              printingId: e.printingId,
              anyPrinting: e.anyPrinting,
              want: e.want,
              fromDecks: e.fromDecks,
              createdAt: msToIso(e.createdAt),
              updatedAt: msToIso(e.updatedAt),
            }),
          };
    }
  }
  for (const id of wanted('decks')) {
    if (!refs.includes(`deck:${id}`)) continue;
    const doc = pulled.decks[id];
    if (doc) cloud.stamps.decks[id] = { t: docChangeTime(doc), h: '' };
    // TRADE-107: a deck this trade took copies from.
    if (Object.values(r.deltas.decks[id] ?? {}).some((m) => Object.values(m).some((n) => n < 0))) pre.shortCandidates.add(id);
  }

  const out = rebaseOnReceipt(rl, cloud, rlog, r, now);

  // ---- Write the result: the device's value ⊕ delta, stamped and pending (a SYNC-041 exception) ----
  const cards = Object.entries(out.rebased.cards);
  if (cards.length) {
    const next: StoredCollection = collection
      ? { ...collection, cards: { ...collection.cards } }
      : { schemaVersion: 1, updatedAt: iso, catalogVersion: pulled.collection?.catalogVersion ?? '', cards: {} };
    for (const [k, { value, t }] of cards) {
      const v = value ? cardFromCloud(value) : null;
      if (v) next.cards[k] = v;
      else delete next.cards[k];
      log.cards[k] = { t, deleted: !v, h: v ? hashCard(v) : '' };
      addPending(log, 'cards', k);
      unreject(log, 'cards', k);
    }
    local.collection = next;
    pre.touched.collection = true;
  }

  const placements = Object.entries(out.rebased.placements);
  if (placements.length && folders) {
    const next: StoredFolders = { ...folders, placements: structuredClone(folders.placements) };
    const pm: NonNullable<StoredFolders['placementMarks']> = structuredClone(folders.placementMarks ?? {});
    for (const [key, { value, t, marks }] of placements) {
      const { folderId, cardKey } = parsePlacementKey(key);
      if (value) (next.placements[folderId] ??= {})[cardKey] = value as CopiesValue;
      else if (next.placements[folderId]) {
        delete next.placements[folderId][cardKey];
        if (!Object.keys(next.placements[folderId]).length) delete next.placements[folderId];
      }
      // TRADE-106 v0.1.22 (H-1521): the rebased placement's marks.
      const m = value ? (marks as CopyMarks | undefined) : undefined;
      if (m) (pm[folderId] ??= {})[cardKey] = m;
      else if (pm[folderId]) {
        delete pm[folderId][cardKey];
        if (!Object.keys(pm[folderId]).length) delete pm[folderId];
      }
      log.placements[key] = { t, deleted: !value, h: value ? hashPlacement(value, m) : '' };
      addPending(log, 'placements', key);
      unreject(log, 'placements', key);
    }
    local.folders = { ...next, ...(Object.keys(pm).length ? { placementMarks: pm } : {}) };
    if (!Object.keys(pm).length) delete (local.folders as StoredFolders).placementMarks;
    pre.touched.folders = true;
  }

  const decks = Object.entries(out.rebased.decks);
  if (decks.length) {
    const byId = new Map(local.decks.map((d) => [d.id, d]));
    for (const [id, { value, t, marks }] of decks) {
      const mine = byId.get(id);
      if (mine && value) {
        const copiesUpdatedAt = msToIso(Math.max(t, deckChangeTime(mine) + 1));
        const { copyMarks: _old, ...rest } = mine;
        void _old;
        const m = marks as PlaceMarks | undefined;
        byId.set(id, { ...rest, copies: value as DeckCopiesValue, ...(m ? { copyMarks: m } : {}), copiesUpdatedAt });
        log.knownDecks[id] = isoToMs(copiesUpdatedAt);
        pre.touched.decks.add(id);
      } else if (!mine && log.deckTombstones[id] && out.cases[`decks:${id}`] === 'a') {
        // A deck deleted on this device stays deleted: its pending tombstone is re-stamped so it still wins.
        log.deckTombstones[id] = { ...log.deckTombstones[id], deletedAt: t };
        log.knownDecks[id] = t;
      } else continue;
      addPending(log, 'decks', id);
      unreject(log, 'decks', id);
    }
    local.decks = [...byId.values()];
  }

  const entries = Object.entries(out.rebased.wishlist);
  if (entries.length && wishlist) {
    const byId = new Map(wishlist.entries.map((e) => [e.id, e]));
    for (const [id, { value, t }] of entries) {
      const mine = byId.get(id);
      if (!mine && out.cases[`wishlist:${id}`] !== 'a') continue; // (c) with a local tombstone: the cloud holds it already
      const v = value as WishValue | null;
      if (mine && v) {
        const e: WishlistEntry = { ...mine, want: v.want, fromDecks: { ...v.fromDecks }, updatedAt: msToIso(t) };
        byId.set(id, e);
        log.wishlist[id] = { t, deleted: false, h: hashWishlistEntry(e) };
      } else {
        byId.delete(id);
        log.wishlist[id] = { t, deleted: true, h: '' };
      }
      addPending(log, 'wishlist', id);
      unreject(log, 'wishlist', id);
    }
    local.wishlist = { ...wishlist, entries: [...byId.values()] } satisfies StoredWishlist;
    pre.touched.wishlist = true;
  }
}

/**
 * After the merge: writes the rebased records the merge left alone (it only writes an area that changed from the
 * cloud), puts the rebased decks, and unlocks every locked deck a trade handled in this pull left short (TRADE-107).
 * Mutates `result`.
 */
export function finishRebase(result: MergeResult, pre: RebasePre, input: MergeInput): void {
  const iso = msToIso(input.now);
  const log = result.log as StoredSyncLog;
  const local = pre.local;
  if (pre.touched.collection && !result.collection && local.collection && local.collection !== 'unreadable') {
    result.collection = { ...local.collection, updatedAt: iso };
    log.recordUpdatedAt.collection = iso;
  }
  if (pre.touched.folders && !result.folders && local.folders && local.folders !== 'unreadable') {
    result.folders = { ...local.folders, updatedAt: iso };
    log.recordUpdatedAt.folders = iso;
  }
  if (pre.touched.wishlist && !result.wishlist && local.wishlist && local.wishlist !== 'unreadable') {
    result.wishlist = { ...local.wishlist, updatedAt: iso };
    log.recordUpdatedAt.wishlist = iso;
  }
  for (const id of pre.touched.decks) {
    if (result.decksPut.some((d) => d.id === id) || result.decksDelete.includes(id)) continue;
    const deck = local.decks.find((d) => d.id === id);
    if (deck) result.decksPut.push(deck);
  }

  // ---- TRADE-107 ----
  if (!pre.shortCandidates.size) return;
  const rec = result.locks ?? (input.local.locks === 'unreadable' ? null : input.local.locks);
  if (!rec || rec.schemaVersion !== 3) return;
  const finalDecks = new Map(local.decks.map((d) => [d.id, d]));
  for (const d of result.decksPut) finalDecks.set(d.id, d);
  for (const id of result.decksDelete) finalDecks.delete(id);
  let locks: StoredDeckLocks = rec;
  const unlocked: string[] = [];
  for (const id of pre.shortCandidates) {
    const deck = finalDecks.get(id);
    if (!deck || !locks.locks.some((l) => l.deckId === id) || !isShort(deck)) continue;
    locks = { ...locks, updatedAt: iso, locks: locks.locks.filter((l) => l.deckId !== id) };
    const key = deckLockKey(id);
    log.locks[key] = { t: nextStamp(input.now, log.locks[key]?.t), unlocked: true, h: '' };
    addPending(log, 'locks', key);
    unreject(log, 'locks', key);
    unlocked.push(deck.name);
  }
  if (!unlocked.length) return;
  result.locks = locks;
  log.recordUpdatedAt.locks = iso;
  result.rebaseUnlocked = [...(result.rebaseUnlocked ?? []), ...unlocked];
}

/** need(D, k) > held(D, k) for some card of the deck (every zone counts, SPEC-015 / SPEC-008). */
export function isShort(deck: UserDeck): boolean {
  const need = new Map<string, number>();
  for (const c of deckCards(deck)) need.set(c.cardKey, (need.get(c.cardKey) ?? 0) + c.qty);
  for (const [k, n] of need) {
    const held = Object.values(deck.copies?.[k] ?? {}).reduce((s, x) => s + x, 0);
    if (held < n) return true;
  }
  return false;
}
