import { readCardMarks, readMarks, readPlaceMarks } from '@shared/marks';
import type { StoredCollection, StoredFolders, UserDeck } from '../storage/records';
import { reconcileCollection, reconcileFolders } from './stamp';
import { addRelabel, cloneLog, hashCard, hashPlacement, isRelabel } from './sync-log';
import type { FullSyncLog, MarkedList } from './sync-log';
import { placementKey } from './sync-types';
import { KNOWN_DOC_SCHEMA } from './sync-types';
import type { CloudCard, CloudPlacement, DeckDoc, DeckDocLive, ItemStamp, StoredSyncLog } from './sync-types';
import type { PulledDocs } from './merge';
import { validCard, validDeck, validPlacement } from './validate';

/**
 * SPEC-010 SYNC-189 / SYNC-190, SPEC-015 COPY-109 (H-1559; *default, proposed*): stored foil and promo marks.
 *
 * - **Cleaning:** marks that can't be true are ignored (the shared `readMarks` rule) and the copies stay. A record is
 *   returned as the same object when nothing had to go.
 * - **Relabelling:** a write that only places, repairs or cleans marks is no user change. Every item keeps its change time,
 *   its record keeps its `updatedAt`, and the item is pending as a relabel. Only marks are ever taken from the caller: no
 *   copy, count, card list or time can change here.
 *
 * Pure: the callers (the tracked stores and the sync engine) save the **log first**, then the records (SYNC-189 (a)).
 */

type FolderMarks = NonNullable<StoredFolders['placementMarks']>;

/** The collection without marks that can't be true. */
export function cleanCollection(c: StoredCollection): StoredCollection {
  let cards: StoredCollection['cards'] | null = null;
  for (const [k, v] of Object.entries(c.cards)) {
    if (v?.marks === undefined) continue;
    const r = readCardMarks(v.marks, v.quantity, v.byPrinting ?? {});
    if (!r.ignored) continue;
    const { marks: _old, ...rest } = v;
    void _old;
    (cards ??= { ...c.cards })[k] = r.marks ? { ...rest, marks: r.marks } : rest;
  }
  return cards ? { ...c, cards } : c;
}

/** The folders record without marks that can't be true (a folder or placement that is gone included). */
export function cleanFolders(f: StoredFolders): StoredFolders {
  if (f.placementMarks === undefined) return f;
  const raw: unknown = f.placementMarks;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return withFolderMarks(f, {});
  const marks: FolderMarks = {};
  let ignored = false;
  for (const [id, m] of Object.entries(raw)) {
    const r = readPlaceMarks(m, f.placements[id]);
    if (r.marks) marks[id] = r.marks;
    if (r.ignored) ignored = true;
  }
  return ignored || !Object.keys(marks).length ? withFolderMarks(f, marks) : f;
}

/** The deck without `copyMarks` that can't be true. */
export function cleanDeck(d: UserDeck): UserDeck {
  if (d.copyMarks === undefined) return d;
  const r = readPlaceMarks(d.copyMarks, d.copies);
  return r.ignored ? withDeckMarks(d, r.marks) : d;
}

/** The pulled items whose marks can't all be true, per list. */
export type DirtyMarks = Record<MarkedList, Set<string>>;

/**
 * SYNC-190 (H-1559): the pulled documents without marks that can't be true, read once, before the receipts' rebase and the
 * merge, so both see the same values. `dirty` names the items that had some: when the cloud's copy wins, the cleaned value
 * is stored and waits as a relabel (same change time). An otherwise invalid item is left for SYNC-047.
 */
export function cleanPulled(pulled: PulledDocs): { pulled: PulledDocs; dirty: DirtyMarks } {
  const dirty: DirtyMarks = { cards: new Set(), placements: new Set(), decks: new Set() };
  const next: PulledDocs = { ...pulled };
  if (pulled.collection && pulled.collection.schemaVersion <= KNOWN_DOC_SCHEMA) {
    const cards: Record<string, CloudCard> = { ...(pulled.collection.cards ?? {}) };
    for (const [k, c] of Object.entries(cards)) {
      if (!validCard(c)) continue;
      const r = readCardMarks(c.m, c.q, c.p);
      if (!r.ignored) continue;
      cards[k] = { q: c.q, t: c.t, p: c.p, ...(r.marks ? { m: r.marks } : {}) };
      dirty.cards.add(k);
    }
    if (dirty.cards.size) next.collection = { ...pulled.collection, cards };
  }
  if (pulled.folders && pulled.folders.schemaVersion <= KNOWN_DOC_SCHEMA) {
    const placements: Record<string, CloudPlacement> = { ...(pulled.folders.placements ?? {}) };
    for (const [key, p] of Object.entries(placements)) {
      if (!validPlacement(key, p)) continue;
      const r = readMarks(p.m, p.c);
      if (!r.ignored) continue;
      placements[key] = { c: p.c, t: p.t, ...(r.marks ? { m: r.marks } : {}) };
      dirty.placements.add(key);
    }
    if (dirty.placements.size) next.folders = { ...pulled.folders, placements };
  }
  const decks: Record<string, DeckDoc> = { ...pulled.decks };
  for (const [id, d] of Object.entries(decks)) {
    if (d.schemaVersion > KNOWN_DOC_SCHEMA || d.deletedAt !== null || !validDeck(id, d)) continue;
    const r = readPlaceMarks((d as DeckDocLive).copyMarks, (d as DeckDocLive).copies);
    if (!r.ignored) continue;
    const { copyMarks: _old, ...rest } = d as DeckDocLive;
    void _old;
    decks[id] = r.marks ? { ...rest, copyMarks: r.marks } : rest;
    dirty.decks.add(id);
  }
  if (dirty.decks.size) next.decks = decks;
  return { pulled: next, dirty };
}

/** `f` with these marks and nothing else changed (never `{}`). */
export function withFolderMarks(f: StoredFolders, marks: FolderMarks | undefined): StoredFolders {
  const { placementMarks: _old, ...rest } = f;
  void _old;
  return marks && Object.keys(marks).length ? { ...rest, placementMarks: marks } : rest;
}

/** `d` with these marks and nothing else changed (never `{}`). */
export function withDeckMarks(d: UserDeck, marks: UserDeck['copyMarks']): UserDeck {
  const { copyMarks: _old, ...rest } = d;
  void _old;
  return marks && Object.keys(marks).length ? { ...rest, copyMarks: marks } : rest;
}

/**
 * Brings the log's hashes in line with a record whose `updatedAt` is the one the log knows. With that time unchanged a
 * differing hash is never a user change (a user save moves it): it is a mark relabel, one whose record save was lost, or
 * an older build's log, which hashes without marks. The item keeps its time and waits as a relabel. Only items that have
 * marks or are listed are looked at. Returns `log` itself when nothing differs.
 */
function alignHashes(log: StoredSyncLog, list: 'cards' | 'placements', marked: Iterable<string>, hashOf: (key: string) => string | null): StoredSyncLog {
  const keys = new Set(marked);
  for (const k of log.pending[list] ?? []) if (isRelabel(log, list, k)) keys.add(k);
  let next: FullSyncLog | null = null;
  for (const key of keys) {
    const e = (log[list] as Record<string, ItemStamp> | undefined)?.[key];
    const h = hashOf(key);
    if (!e || e.deleted || h === null || e.h === h) continue;
    next ??= cloneLog(log);
    next[list][key] = { ...e, h };
    addRelabel(next, list, key);
  }
  return next ?? log;
}

const alignCollection = (log: StoredSyncLog, rec: StoredCollection, also: Iterable<string> = []): StoredSyncLog =>
  alignHashes(
    log,
    'cards',
    [...Object.keys(rec.cards).filter((k) => rec.cards[k].marks), ...also],
    (k) => (rec.cards[k] ? hashCard(rec.cards[k]) : null),
  );

const markedPlacements = (f: StoredFolders): string[] =>
  Object.entries(f.placementMarks ?? {}).flatMap(([id, cards]) => Object.keys(cards).map((k) => placementKey(id, k)));

const alignFolders = (log: StoredSyncLog, rec: StoredFolders, also: Iterable<string> = []): StoredSyncLog =>
  alignHashes(log, 'placements', [...markedPlacements(rec), ...also], (key) => {
    const c = rec.placements[key.slice(0, 8)]?.[key.slice(9)];
    return c && Object.keys(c).length ? hashPlacement(c, rec.placementMarks?.[key.slice(0, 8)]?.[key.slice(9)]) : null;
  });

/** A stored record read for use: cleaned, with the log reconciled (SYNC-032) and its marks in line (SYNC-190 (c)). */
export interface Settled<T> {
  log: StoredSyncLog;
  record: T;
}

export function settleCollection(log: StoredSyncLog, raw: StoredCollection): Settled<StoredCollection> {
  const record = cleanCollection(raw);
  const dirty = record === raw ? [] : Object.keys(raw.cards).filter((k) => raw.cards[k] !== record.cards[k]);
  return { record, log: alignCollection(reconcileCollection(log, record), record, dirty) };
}

export function settleFolders(log: StoredSyncLog, raw: StoredFolders): Settled<StoredFolders> {
  const record = cleanFolders(raw);
  // Cleaned placements are looked at too: their new value may carry no marks at all.
  return { record, log: alignFolders(reconcileFolders(log, record), record, record === raw ? [] : safeMarked(raw)) };
}

const safeMarked = (f: StoredFolders): string[] => {
  const raw: unknown = f.placementMarks;
  if (typeof raw !== 'object' || raw === null) return [];
  return Object.entries(raw).flatMap(([id, cards]) =>
    typeof cards === 'object' && cards !== null ? Object.keys(cards).map((k) => placementKey(id, k)) : [],
  );
};

/** Decks have no value hash in the log: each deck that had to be cleaned is a relabel. Call after `reconcileDecks`. */
export function settleDecks(log: StoredSyncLog, raw: readonly UserDeck[]): { log: StoredSyncLog; decks: UserDeck[]; cleaned: UserDeck[] } {
  const decks = raw.map(cleanDeck);
  const cleaned = decks.filter((d, i) => d !== raw[i]);
  return { log: relabelItems(log, 'decks', cleaned.map((d) => d.id)), decks, cleaned };
}

function relabelItems(log: StoredSyncLog, list: MarkedList, keys: readonly string[]): StoredSyncLog {
  if (!keys.length) return log;
  const next = cloneLog(log);
  for (const k of keys) addRelabel(next, list, k);
  return next;
}

/** What COPY-109 wants written: the folders record and the decks whose marks change (only their marks are used). */
export interface MarkRelabels {
  folders?: StoredFolders | null;
  decks?: readonly UserDeck[];
}

/**
 * SYNC-189 (a): puts the marks of `marks` on the stored records. `folders` and `decks` are settled (see above), so every
 * item has its log entry. Returns the new log and only the records that changed, null when none did.
 */
export function relabelRecords(
  log: StoredSyncLog,
  stored: { folders: StoredFolders | null; decks: readonly UserDeck[] },
  marks: MarkRelabels,
): { log: StoredSyncLog; folders: StoredFolders | null; decks: UserDeck[] } | null {
  let folders: StoredFolders | null = null;
  let next = log;
  if (stored.folders && marks.folders) {
    folders = cleanFolders(withFolderMarks(stored.folders, marks.folders.placementMarks));
    next = alignFolders(next, folders, markedPlacements(stored.folders));
    if (next === log) folders = null;
  }
  const decks: UserDeck[] = [];
  for (const m of marks.decks ?? []) {
    const mine = stored.decks.find((d) => d.id === m.id);
    if (mine) decks.push(cleanDeck(withDeckMarks(mine, m.copyMarks)));
  }
  next = relabelItems(next, 'decks', decks.map((d) => d.id));
  return folders || decks.length ? { log: next, folders, decks } : null;
}
