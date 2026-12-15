import type { CollectionCard, CopyKey, Folder, Tag, TagId, WishlistEntry } from '../storage/records';
import type { Ms, StoredSyncLog } from './sync-types';

export const DAY_MS = 24 * 60 * 60 * 1000;
/** SYNC-034 */
export const TOMBSTONE_TTL_MS = 30 * DAY_MS;
/** SYNC-035 / DECK-083 */
export const DECK_UNDO_MS = 10_000;

export function emptySyncLog(): StoredSyncLog {
  return {
    schemaVersion: 1,
    uid: null,
    sessionExpected: false,
    recordUpdatedAt: { collection: null, tags: null, locks: null, folders: null, wishlist: null, sharing: null },
    knownDecks: {},
    rejected: [],
    cursors: { state: null, decks: null },
    lastFullSyncAt: null,
    lastSyncAt: null,
    clockOffsetMs: null,
    cards: {},
    tags: {},
    assignments: {},
    locks: {},
    folders: {},
    placements: {},
    copiesMigratedSynced: false,
    wishlist: {},
    sharing: {},
    deckTombstones: {},
    pending: { account: false, cards: [], tags: [], assignments: [], locks: [], decks: [], folders: [], placements: [], wishlist: [], sharing: [] },
    cloudDocs: [],
    deckCreated: {},
    lastBuild: null,
    deletingUid: null,
    sessionLostUid: null,
    username: null,
    lastSeenRelease: null,
  };
}

/** A sync log with the v0.22 folder fields filled in (a log written before v0.22 has none; SYNC-020). */
export type FullSyncLog = StoredSyncLog & {
  folders: NonNullable<StoredSyncLog['folders']>;
  placements: NonNullable<StoredSyncLog['placements']>;
  wishlist: NonNullable<StoredSyncLog['wishlist']>;
  sharing: NonNullable<StoredSyncLog['sharing']>;
  pending: StoredSyncLog['pending'] & { folders: string[]; placements: string[]; wishlist: string[]; sharing: string[] };
};

/** Deep copy (the log is plain JSON). Pure functions never mutate their input log. Fills fields added since v0.22. */
export function cloneLog(log: StoredSyncLog): FullSyncLog {
  const next = structuredClone(log);
  next.folders ??= {};
  next.placements ??= {};
  next.pending.folders ??= [];
  next.pending.placements ??= [];
  next.recordUpdatedAt.folders ??= null;
  next.wishlist ??= {};
  next.pending.wishlist ??= [];
  next.recordUpdatedAt.wishlist ??= null;
  next.sharing ??= {};
  next.pending.sharing ??= [];
  next.recordUpdatedAt.sharing ??= null;
  return next as FullSyncLog;
}

/** JSON with object keys sorted, so equal values hash equally (SYNC-032). */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .filter((k) => o[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

/** 32-bit FNV-1a over the UTF-16 code units, as 8 hex digits (SYNC-032). */
export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** SYNC-013 v0.31: `m` is hashed only when the card has marks, so a card without marks hashes as before (no re-push). */
export const hashCard = (c: CollectionCard): string =>
  fnv1a(canonicalJson(c.marks ? { q: c.quantity, p: c.byPrinting, m: c.marks } : { q: c.quantity, p: c.byPrinting }));
export const hashTag = (t: Tag): string =>
  fnv1a(
    canonicalJson({ label: t.label, key: t.key, colour: t.colour, x: t.excludeFromDecks, c: Date.parse(t.createdAt) }),
  );
export const hashAssignment = (ids: readonly TagId[]): string => fnv1a(canonicalJson(ids));
/** SYNC-020: a folder's value without its `updatedAt` (the change time is the stamp). */
export const hashFolder = (f: Folder): string =>
  fnv1a(canonicalJson({ n: f.name, i: f.icon, u: f.useForDecks, c: Date.parse(f.createdAt) }));
/**
 * SYNC-020: a placement's value. v0.40 (H-1521): with its marks `m` when it has any; a placement with no marks hashes as
 * before (its counts alone), so existing log entries stay valid.
 */
export const hashPlacement = (c: Readonly<Record<CopyKey, number>>, m?: Readonly<Record<CopyKey, unknown>> | null): string =>
  m && Object.keys(m).length ? fnv1a(canonicalJson({ c, m })) : fnv1a(canonicalJson(c));

/** SYNC-021: a wishlist entry's value without its `updatedAt` (the change time is the stamp). */
export const hashWishlistEntry = (e: WishlistEntry): string =>
  fnv1a(
    canonicalJson({
      k: e.cardKey,
      p: e.printingId,
      a: e.anyPrinting,
      w: e.want,
      d: e.fromDecks,
      c: Date.parse(e.createdAt),
    }),
  );

/**
 * SYNC-172 (H-833): the sync-log key of a hide setting, one log area for the three maps of `state/sharing`
 * (`d:` deck id, `f:` folder id, `c:` cardKey; a cardKey may hold `:`, so only the first one splits).
 */
export type SharingKind = 'd' | 'f' | 'c';
export const sharingLogKey = (kind: SharingKind, key: string): string => `${kind}:${key}`;
export function parseSharingLogKey(k: string): { kind: SharingKind; key: string } | null {
  const kind = k.slice(0, 1);
  if (k.charAt(1) !== ':' || (kind !== 'd' && kind !== 'f' && kind !== 'c')) return null;
  return { kind, key: k.slice(2) };
}
/** A hidden item's value hash: every live stamp is the same value (`h: true`); the change time is the stamp. */
export const SHARING_HIDDEN_HASH = 'h';

export type PendingList = 'cards' | 'tags' | 'assignments' | 'locks' | 'decks' | 'folders' | 'placements' | 'wishlist' | 'sharing';

const pendingArray = (log: StoredSyncLog, list: PendingList): string[] => (log.pending[list] ??= []);

/** Pending as it is: an item already pending stays what it was, an edit or a mark relabel (SYNC-042, SYNC-189). */
export function keepPending(log: StoredSyncLog, list: PendingList, key: string): void {
  const a = pendingArray(log, list);
  if (!a.includes(key)) a.push(key);
}

/** Pending as a real change (SYNC-031): the item is no longer a mark relabel. */
export function addPending(log: StoredSyncLog, list: PendingList, key: string): void {
  keepPending(log, list, key);
  dropRelabel(log, list, key);
}

export function removePending(log: StoredSyncLog, list: PendingList, key: string): void {
  const a = pendingArray(log, list);
  const i = a.indexOf(key);
  if (i >= 0) a.splice(i, 1);
  dropRelabel(log, list, key);
}

/** The change time the log holds for an item (a deck: `knownDecks`, or its tombstone's). */
export function itemTime(log: StoredSyncLog, list: PendingList, key: string): Ms | undefined {
  if (list === 'decks') return log.deckTombstones[key]?.deletedAt ?? log.knownDecks[key];
  return (log[list] as Record<string, { t: Ms }> | undefined)?.[key]?.t;
}

// ---- SYNC-189 (H-1559): mark relabels, saved and sent without a new change time ----

/** The lists whose items carry foil and promo marks. */
export type MarkedList = 'cards' | 'placements' | 'decks';
const refOfRelabel = (entry: string): string => entry.slice(0, entry.lastIndexOf('@'));

function dropRelabel(log: StoredSyncLog, list: PendingList, key: string): void {
  if (!log.relabels?.length) return;
  const ref = itemRef(list, key);
  log.relabels = log.relabels.filter((r) => refOfRelabel(r) !== ref);
}

/** The item waits only because its marks were relabelled: pending, listed, and its change time is still the listed one. */
export function isRelabel(log: StoredSyncLog, list: PendingList, key: string): boolean {
  return (
    !!log.relabels?.includes(`${itemRef(list, key)}@${itemTime(log, list, key)}`) && !!log.pending[list]?.includes(key)
  );
}

/**
 * SYNC-189 (a): the item's marks were relabelled (its stamp in the log is already right and its time unchanged). It waits
 * to be sent as a relabel, unless a real edit of it is waiting: then it stays that edit. Either way it is no longer
 * rejected, because its content changed (SYNC-118).
 */
export function addRelabel(log: StoredSyncLog, list: MarkedList, key: string): void {
  unreject(log, list, key);
  if (log.pending[list]?.includes(key) && !isRelabel(log, list, key)) return;
  addPending(log, list, key);
  (log.relabels ??= []).push(`${itemRef(list, key)}@${itemTime(log, list, key)}`);
}

/**
 * SYNC-189 (b): some relabel is waiting that a push would send (so that push needs a pull first). Rejected ones count only
 * when that push retries them.
 */
export function hasRelabels(log: StoredSyncLog, retryRejected = false): boolean {
  const rejected = new Set(retryRejected ? [] : log.rejected);
  return (['cards', 'placements', 'decks'] as const).some((list) =>
    (log.pending[list] ?? []).some((k) => isRelabel(log, list, k) && !rejected.has(itemRef(list, k))),
  );
}

/** Item ref used by `rejected` (SYNC-118). */
export const itemRef = (list: PendingList, key: string): string => `${list}:${key}`;

export function unreject(log: StoredSyncLog, list: PendingList, key: string): void {
  const ref = itemRef(list, key);
  log.rejected = log.rejected.filter((r) => r !== ref);
  if (log.rejectedTooLarge) log.rejectedTooLarge = log.rejectedTooLarge.filter((r) => r !== ref);
}

/** SYNC-118 / SYNC-124 (H-1554): the rejected items still waiting, read from the stored log (so also after a reload). */
export function waitingRejected(log: StoredSyncLog): { list: PendingList; key: string; tooLarge: boolean }[] {
  const large = new Set(log.rejectedTooLarge ?? []);
  return log.rejected.flatMap((ref) => {
    const at = ref.indexOf(':');
    const list = ref.slice(0, at) as PendingList;
    const key = ref.slice(at + 1);
    return log.pending[list]?.includes(key) ? [{ list, key, tooLarge: large.has(ref) }] : [];
  });
}

/** SYNC-018: remembers a deck's `createdAt` for its tombstone. */
export function rememberCreated(log: StoredSyncLog, id: string, createdAt: number): void {
  if (Number.isFinite(createdAt)) (log.deckCreated ??= {})[id] = createdAt;
}

/** Number of pending changes shown in the status (SYNC-084). */
export function pendingCount(log: StoredSyncLog): number {
  const p = log.pending;
  return (
    p.cards.length +
    p.tags.length +
    p.assignments.length +
    p.locks.length +
    p.decks.length +
    (p.folders?.length ?? 0) +
    (p.placements?.length ?? 0) +
    (p.wishlist?.length ?? 0) +
    (p.sharing?.length ?? 0) +
    (p.copiesMigrated ? 1 : 0)
  );
}

export const msToIso = (ms: number): string => new Date(ms).toISOString();
export const isoToMs = (iso: string): number => Date.parse(iso);
