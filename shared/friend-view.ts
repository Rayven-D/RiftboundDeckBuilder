// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-018 Friends and Visibility 0.2, sections E and F (H-860): what a friend sees. `buildFriendView()` applies the
// owner's hide settings (FRND-050…057) and returns only the friend view; `readFriendViewInput()` turns the owner's
// Firestore documents (times already converted to ms) into its input, leaving out what it can't read (FRND-064).
// The callable `getFriendView` (functions/src/friend-view.ts) runs both on the server, so hidden items never leave it
// (FRND-063, ADR-0012 section 4).
import { hiddenSets, type HiddenEntry, type SharingMaps } from './sharing';

/** The callable's name (ADR-0012 section 2; region us-south1 like the others). */
export const GET_FRIEND_VIEW = 'getFriendView';

// ---- Input: structural subsets of the web/ stored records (StoredCollection, StoredFolders, UserDeck, …) ----
// web/'s own records are assignable to these, so the browser can run the same function in tests.

/** cardKey → copy key (printing id or `u`) → copies (≥ 1; absent = 0). SPEC-015 `CopyCounts`. */
export type CopyCounts = Record<string, Record<string, number>>;

export interface FriendDeckCard {
  cardKey: string;
  name: string;
  qty: number;
}

export interface FriendViewInput {
  uid: string;
  username: string;
  /** SPEC-003 `StoredCollection.cards`: quantity (all printings and `u`) and the per-printing counts. */
  collection: { cards: Record<string, { quantity: number; byPrinting: Record<string, number> }> };
  /** SPEC-015 `StoredFolders` (live folders; `createdAt` ISO for COPY-014's order). */
  folders: {
    folders: { id: string; name: string; icon: FolderIconId; createdAt: string }[];
    placements: Record<string, CopyCounts>;
  };
  /** Live decks only (SPEC-006 `UserDeck`; `updatedAt` / `createdAt` ISO for OWN-005's order). */
  decks: FriendViewInputDeck[];
  /** SPEC-015 `StoredDeckLocks` v3: one lock per locked deck. */
  locks: { locks: { deckId: string }[] };
  /** SPEC-016 `StoredWishlist`. */
  wishlist: { entries: FriendViewInputWish[] };
  /** FRND-040; null = no sharing document (everything visible, FRND-041). */
  sharing: SharingMaps | null;
  /** FRND-084: the owner's `profile/cards` document as stored, unchecked; missing or null = no picks. */
  profile?: unknown;
  /** FRND-050 / FRND-064: what the hidden decks and folders hold (`readHiddenHoldings()`); absent = as `decks` and `folders` say. */
  hiddenHoldings?: HiddenHoldings;
}

/** The copies in an owner's hidden decks and folders, read from the documents as stored. */
export interface HiddenHoldings {
  /** cardKey → copy key → copies, over every hidden deck and folder. */
  copies: ReadonlyMap<string, ReadonlyMap<string, number>>;
  /** Cards of which a hidden place holds a number that can't be read: none of their copies are shown. */
  unknownCards: ReadonlySet<string>;
  /** What a hidden place holds can't be read at all: no copies are shown. */
  unknown: boolean;
}

export type FolderIconId = 'binder' | 'box' | 'topLoader';

export interface FriendViewInputDeck {
  id: string;
  name: string;
  format: 'standard' | '2v2';
  createdAt: string;
  updatedAt: string;
  legend: FriendDeckCard | null;
  champion: FriendDeckCard | null;
  main: FriendDeckCard[];
  sideboard: FriendDeckCard[];
  runes: FriendDeckCard[];
  battlefields: FriendDeckCard[];
  copies?: CopyCounts;
}

export interface FriendViewInputWish {
  id: string;
  cardKey: string;
  printingId: string;
  anyPrinting: boolean;
  want: number;
  createdAt: string;
}

// ---- Output: the data contract of FRND-062 (nothing else is ever sent, FRND-057) ----

export interface FriendView {
  uid: string;
  username: string;
  /** FRND-050: visible copies per card and copy key. */
  collection: CopyCounts;
  /** FRND-051: visible folders in folder order (COPY-014). */
  folders: FriendFolderView[];
  /** FRND-052: visible live decks in Decks-list order (OWN-005). */
  decks: FriendDeckView[];
  /** FRND-055: entries of cards not hidden, in the owner's default (Recently added) order. */
  wishlist: FriendWishlistEntry[];
  /** FRND-084 (b): 1 to 3 cards the owner picked to show, in their order; absent when there are none. */
  profileCards?: ProfileCard[];
  /** FRND-064: some of the owner's data couldn't be read and was left out. */
  partial: boolean;
  /** ISO, server time of the read. */
  asOf: string;
}

export interface FriendFolderView {
  id: string;
  name: string;
  icon: FolderIconId;
  placements: CopyCounts;
}

export interface FriendDeckView {
  id: string;
  name: string;
  format: 'standard' | '2v2';
  legend: FriendDeckCard | null;
  champion: FriendDeckCard | null;
  main: FriendDeckCard[];
  sideboard: FriendDeckCard[];
  runes: FriendDeckCard[];
  battlefields: FriendDeckCard[];
  /** Copies the deck holds, hidden cards removed (SPEC-015 `copies`). */
  copies: CopyCounts;
  locked: boolean;
  /** FRND-053 X: listed copies (Σ qty over every counted zone) of hidden cards. */
  hiddenCount: number;
}

export interface FriendWishlistEntry {
  id: string;
  cardKey: string;
  printingId: string;
  anyPrinting: boolean;
  want: number;
}

/** FRND-084: one picked card, a printing the owner has. */
export interface ProfileCard {
  cardKey: string;
  printingId: string;
}

/** FRND-080: never more than this many picked cards. */
export const PROFILE_CARDS_MAX = 3;

/** FRND-061 / FRND-064 / FRND-067: the `reason` of a refused call. */
export type FriendViewError = 'unauthenticated' | 'invalid-argument' | 'no-username' | 'not-friends' | 'sharing-unreadable';

export interface GetFriendViewRequest {
  friendUid: string;
}

// ---- buildFriendView (FRND-050…057) ----

const DECK_LIST_ZONES = ['main', 'sideboard', 'runes', 'battlefields'] as const;

const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** COPY-014: folders in creation order, then id. */
const folderOrder = <T extends { id: string; createdAt: string }>(fs: readonly T[]): T[] =>
  [...fs].sort((a, b) => cmp(a.createdAt, b.createdAt) || cmp(a.id, b.id));

/** OWN-005: `updatedAt` descending, then `createdAt` descending, then id. */
const deckOrder = <T extends { id: string; createdAt: string; updatedAt: string }>(ds: readonly T[]): T[] =>
  [...ds].sort((a, b) => cmp(b.updatedAt, a.updatedAt) || cmp(b.createdAt, a.createdAt) || cmp(a.id, b.id));

/** SPEC-016 WISH-006 default (Recently added): `createdAt` descending, then id. */
const wishOrder = <T extends { id: string; createdAt: string }>(es: readonly T[]): T[] =>
  [...es].sort((a, b) => cmp(b.createdAt, a.createdAt) || cmp(a.id, b.id));

/** A copy of `counts` with only cards not in `hidden` and only positive integers (fresh objects: nothing shared). */
function visibleCounts(counts: CopyCounts | undefined, hidden: ReadonlySet<string>): CopyCounts {
  const out: CopyCounts = {};
  for (const [k, byKey] of Object.entries(counts ?? {})) {
    if (hidden.has(k)) continue;
    const row: Record<string, number> = {};
    for (const [c, n] of Object.entries(byKey ?? {})) {
      if (typeof n === 'number' && Number.isFinite(n) && n >= 1) row[c] = Math.floor(n);
    }
    if (Object.keys(row).length) out[k] = row;
  }
  return out;
}

const card = (c: FriendDeckCard): FriendDeckCard => ({ cardKey: c.cardKey, name: c.name, qty: c.qty });

/**
 * SPEC-018 FRND-050…057: the friend view of `input`. A hidden card (H_C) appears nowhere; a hidden deck (H_D) or
 * folder (H_F) is left out with no trace, and its copies don't count in the collection; a visible deck keeps its lock
 * state and held copies, loses the entries of hidden cards and reports how many listed copies they were. Only the
 * fields of the FRND-062 contract are copied into fresh objects (no spread of an input record), so nothing listed in
 * FRND-057 (notes, source, history, tags, timestamps, `fromDecks`, `useForDecks`, the sharing maps) can leak.
 */
export function buildFriendView(input: FriendViewInput, asOf: string, partial = false): FriendView {
  const H = hiddenSets(input.sharing);
  const liveFolderIds = new Set(input.folders.folders.map((f) => f.id));
  const hiddenDeckList = input.decks.filter((d) => H.decks.has(d.id));
  const hiddenFolderIds = [...H.folders].filter((id) => liveFolderIds.has(id));
  const held = input.hiddenHoldings;

  // FRND-050: visible(k, c) = owned(k, c) − Σ hidden decks − Σ hidden folders, floored at 0; zeros left out.
  // FRND-064: a card whose hidden copies can't be told is left out.
  const collection: CopyCounts = {};
  for (const [k, entry] of Object.entries(input.collection.cards)) {
    if (H.cards.has(k) || held?.unknown || held?.unknownCards.has(k)) continue;
    const owned: Record<string, number> = {};
    let assigned = 0;
    for (const [p, n] of Object.entries(entry.byPrinting ?? {})) {
      if (n >= 1) {
        owned[p] = n;
        assigned += n;
      }
    }
    const u = (entry.quantity ?? 0) - assigned;
    if (u >= 1) owned['u'] = u;
    const minus = (counts: Iterable<[string, number]>) => {
      for (const [c, n] of counts) if (owned[c] !== undefined) owned[c] -= n;
    };
    if (held) minus(held.copies.get(k) ?? []);
    else {
      for (const d of hiddenDeckList) minus(Object.entries(d.copies?.[k] ?? {}));
      for (const id of hiddenFolderIds) minus(Object.entries(input.folders.placements[id]?.[k] ?? {}));
    }
    const row: Record<string, number> = {};
    for (const [c, n] of Object.entries(owned)) if (n >= 1) row[c] = n;
    if (Object.keys(row).length) collection[k] = row;
  }

  // FRND-051: visible folders in folder order, placements of visible cards only; `useForDecks` is never sent.
  const folders: FriendFolderView[] = folderOrder(input.folders.folders)
    .filter((f) => !H.folders.has(f.id))
    .map((f) => ({ id: f.id, name: f.name, icon: f.icon, placements: visibleCounts(input.folders.placements[f.id], H.cards) }));

  // FRND-052 / FRND-053: visible decks, hidden cards removed from every zone; X = their listed copies.
  const locked = new Set(input.locks.locks.map((l) => l.deckId));
  const decks: FriendDeckView[] = deckOrder(input.decks.filter((d) => !H.decks.has(d.id))).map((d) => {
    let hiddenCount = 0;
    const keep = (c: FriendDeckCard | null): FriendDeckCard | null => {
      if (!c) return null;
      if (H.cards.has(c.cardKey)) {
        hiddenCount += c.qty;
        return null;
      }
      return card(c);
    };
    const list = (cs: readonly FriendDeckCard[]) => cs.map(keep).filter((c): c is FriendDeckCard => c !== null);
    const view: FriendDeckView = {
      id: d.id,
      name: d.name,
      format: d.format,
      legend: keep(d.legend),
      champion: keep(d.champion),
      main: list(d.main),
      sideboard: list(d.sideboard),
      runes: list(d.runes),
      battlefields: list(d.battlefields),
      copies: visibleCounts(d.copies, H.cards),
      locked: locked.has(d.id),
      hiddenCount,
    };
    return view;
  });

  // FRND-055: entries of hidden cards left out; `fromDecks` and dates are never sent.
  const wishlist: FriendWishlistEntry[] = wishOrder(input.wishlist.entries)
    .filter((e) => !H.cards.has(e.cardKey))
    .map((e) => ({ id: e.id, cardKey: e.cardKey, printingId: e.printingId, anyPrinting: e.anyPrinting, want: e.want }));

  // FRND-084 (b): only picks whose printing the friend sees in the collection above; the rest leave no trace.
  const profileCards = (readProfileCards(input.profile) ?? [])
    .filter((c) => Object.hasOwn(collection, c.cardKey) && Object.hasOwn(collection[c.cardKey], c.printingId))
    .slice(0, PROFILE_CARDS_MAX);

  return {
    uid: input.uid,
    username: input.username,
    collection,
    folders,
    decks,
    wishlist,
    ...(profileCards.length ? { profileCards } : {}),
    partial,
    asOf,
  };
}

// ---- readFriendViewInput: the owner's Firestore documents → FriendViewInput (FRND-063, FRND-064) ----

/** The owner's documents as the callable read them; Firestore timestamps already converted to ms. null = missing. */
export interface FriendViewSource {
  uid: string;
  username: string;
  collection: unknown;
  folders: unknown;
  locks: unknown;
  wishlist: unknown;
  sharing: unknown;
  /** FRND-084: `profile/cards`; null or absent when missing or not readable. */
  profile?: unknown;
  /** The live deck documents (`deletedAt == null`). */
  decks: { id: string; data: unknown }[];
}

export type FriendViewRead = { ok: true; input: FriendViewInput; partial: boolean } | { ok: false; reason: 'sharing-unreadable' };

/** The `schemaVersion` every state and deck document has today (SPEC-010 SYNC-011). */
const KNOWN_SCHEMA = 1;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1;
const iso = (v: unknown): string => (typeof v === 'number' && Number.isFinite(v) ? new Date(v).toISOString() : '');
const FOLDER_ICON_IDS: readonly FolderIconId[] = ['binder', 'box', 'topLoader'];

/** A document missing (null / undefined) → empty and fine; another schema or not an object → empty and partial. */
function known(doc: unknown): 'missing' | 'ok' | 'unreadable' {
  if (doc === null || doc === undefined) return 'missing';
  return isObj(doc) && doc['schemaVersion'] === KNOWN_SCHEMA ? 'ok' : 'unreadable';
}

/**
 * FRND-064 (fail closed): an unreadable `state/sharing` (another schema, not an object, or a map that isn't a map)
 * returns `null` so the whole call fails. An entry that isn't `{ h: false, … }` counts as hidden: a hide setting the
 * code can't read never shows the item.
 */
export function readSharing(doc: unknown): SharingMaps | null | 'unreadable' {
  const state = known(doc);
  if (state === 'missing') return null;
  if (state === 'unreadable') return 'unreadable';
  const d = doc as Record<string, unknown>;
  const maps: SharingMaps = { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: {} };
  for (const name of ['hiddenDecks', 'hiddenFolders', 'hiddenCards'] as const) {
    const m = d[name];
    if (m === undefined) continue;
    if (!isObj(m)) return 'unreadable';
    for (const [k, v] of Object.entries(m)) {
      const shown = isObj(v) && v['h'] === false;
      const t = isObj(v) && typeof v['t'] === 'number' ? v['t'] : 0;
      maps[name][k] = { h: !shown, t } satisfies HiddenEntry;
    }
  }
  return maps;
}

/**
 * FRND-084: the picks in a `profile/cards` document, in stored order, without malformed entries, copies with no printing
 * (`u`) and repeats. Not limited to three and not checked against the collection. Null when the document is missing,
 * has another schema or isn't one: that never makes the view `partial`.
 */
export function readProfileCards(doc: unknown): ProfileCard[] | null {
  if (known(doc) !== 'ok') return null;
  const cards = (doc as Record<string, unknown>)['cards'];
  if (!Array.isArray(cards)) return null;
  const isId = (v: unknown, max: number): v is string => typeof v === 'string' && v.length >= 1 && v.length <= max;
  const out: ProfileCard[] = [];
  for (const c of cards as unknown[]) {
    if (!isObj(c)) continue;
    const { cardKey, printingId } = c;
    if (!isId(cardKey, 200) || !isId(printingId, 40) || printingId === 'u') continue;
    if (!out.some((o) => o.cardKey === cardKey && o.printingId === printingId)) out.push({ cardKey, printingId });
  }
  return out;
}

function readDeckCard(v: unknown): FriendDeckCard | null | 'bad' {
  if (v === null) return null;
  if (!isObj(v) || typeof v['cardKey'] !== 'string' || !v['cardKey'] || typeof v['name'] !== 'string' || !isCount(v['qty'])) {
    return 'bad';
  }
  return { cardKey: v['cardKey'], name: v['name'], qty: v['qty'] };
}

function readCopyCounts(v: unknown): CopyCounts | 'bad' {
  if (v === undefined) return {};
  if (!isObj(v)) return 'bad';
  const out: CopyCounts = {};
  for (const [k, byKey] of Object.entries(v)) {
    if (!isObj(byKey)) return 'bad';
    const row: Record<string, number> = {};
    for (const [c, n] of Object.entries(byKey)) if (isCount(n)) row[c] = n;
    out[k] = row;
  }
  return out;
}

/**
 * FRND-050 / FRND-064: what the hidden live decks and folders hold, from the documents as stored, so that a hidden deck
 * or folder that is otherwise unreadable (a newer schema, a name or an icon this code doesn't know) still has its copies
 * taken off. A number that can't be read makes its card unknown; a deck's `copies` or the placements that can't be read
 * at all make everything unknown. *Default, proposed.* The friend view and the trades (TRADE-081) both use it.
 */
export function readHiddenHoldings(sharing: SharingMaps | null, foldersDoc: unknown, decks: readonly { id: string; data: unknown }[]): HiddenHoldings {
  const H = hiddenSets(sharing);
  const copies = new Map<string, Map<string, number>>();
  const unknownCards = new Set<string>();
  let unknown = false;
  const add = (k: string, counts: unknown) => {
    if (!isObj(counts)) {
      unknownCards.add(k);
      return;
    }
    const row = copies.get(k) ?? new Map<string, number>();
    for (const [c, n] of Object.entries(counts)) {
      if (isCount(n)) row.set(c, (row.get(c) ?? 0) + n);
      else if (n !== 0) unknownCards.add(k);
    }
    copies.set(k, row);
  };
  // The map, or null when it can't be read. A missing one is empty only in the schema this code knows.
  const mapOf = (doc: Record<string, unknown>, field: string): Record<string, unknown> | null => {
    const m = doc[field];
    if (m === undefined && doc['schemaVersion'] === KNOWN_SCHEMA) return {};
    return isObj(m) ? m : null;
  };

  for (const { id, data } of decks) {
    if (!H.decks.has(id)) continue;
    const doc = isObj(data) ? data : {};
    if (doc['deletedAt'] !== null && doc['deletedAt'] !== undefined) continue; // a tombstone holds nothing
    const held = mapOf(doc, 'copies');
    if (!held) unknown = true;
    else for (const [k, counts] of Object.entries(held)) add(k, counts);
  }

  if (H.folders.size && foldersDoc !== null && foldersDoc !== undefined) {
    const doc = isObj(foldersDoc) ? foldersDoc : {};
    const all = doc['folders'];
    // Every hidden folder that isn't known to be deleted.
    const live = new Set(
      [...H.folders].filter((id) => {
        if (!isObj(all)) return true;
        const f = Object.hasOwn(all, id) ? all[id] : undefined;
        return f !== undefined && !(isObj(f) && f['deleted'] === true);
      }),
    );
    const placements = mapOf(doc, 'placements');
    if (!placements) unknown ||= live.size > 0;
    else {
      for (const [key, v] of Object.entries(placements)) {
        const i = key.indexOf('|');
        if (i < 1 || !live.has(key.slice(0, i))) continue;
        add(key.slice(i + 1), isObj(v) ? v['c'] : undefined);
      }
    }
  }
  return { copies, unknownCards, unknown };
}

/** One live deck document, or null when it can't be read (another schema, a bad field): it is then left out. */
export function readDeck(id: string, doc: unknown): FriendViewInputDeck | null {
  if (!isObj(doc) || doc['schemaVersion'] !== KNOWN_SCHEMA || (doc['deletedAt'] !== null && doc['deletedAt'] !== undefined)) return null;
  if (typeof doc['name'] !== 'string' || (doc['format'] !== 'standard' && doc['format'] !== '2v2')) return null;
  const legend = readDeckCard(doc['legend'] ?? null);
  const champion = readDeckCard(doc['champion'] ?? null);
  if (legend === 'bad' || champion === 'bad') return null;
  const lists: Partial<Record<(typeof DECK_LIST_ZONES)[number], FriendDeckCard[]>> = {};
  for (const z of DECK_LIST_ZONES) {
    const raw = doc[z] ?? [];
    if (!Array.isArray(raw)) return null;
    const cards: FriendDeckCard[] = [];
    for (const c of raw) {
      const r = readDeckCard(c);
      if (r === 'bad' || r === null) return null;
      cards.push(r);
    }
    lists[z] = cards;
  }
  const copies = readCopyCounts(doc['copies']);
  if (copies === 'bad') return null;
  return {
    id,
    name: doc['name'],
    format: doc['format'],
    createdAt: iso(doc['createdAt']),
    updatedAt: iso(doc['updatedAt']),
    legend,
    champion,
    main: lists.main!,
    sideboard: lists.sideboard!,
    runes: lists.runes!,
    battlefields: lists.battlefields!,
    copies,
  };
}

/**
 * FRND-063 / FRND-064: the input of `buildFriendView` from the owner's documents (SPEC-010 SYNC-010…021 cloud shapes:
 * `cards` map `{ q, p }`, folders and placements maps, `locks` keys `d|<deckId>`, wishlist entries map, tombstones
 * skipped). A document of another schema or that fails to parse is left out and marks the view `partial`; an
 * unreadable `state/sharing` fails the whole read. Copies in a hidden deck or folder that is left out still don't show
 * (`readHiddenHoldings()`).
 */
export function readFriendViewInput(src: FriendViewSource): FriendViewRead {
  const sharing = readSharing(src.sharing);
  if (sharing === 'unreadable') return { ok: false, reason: 'sharing-unreadable' };
  let partial = false;

  // state/collection: cards map cardKey → { q, t, p }; q 0 is a tombstone.
  const collection: FriendViewInput['collection'] = { cards: {} };
  const cs = known(src.collection);
  if (cs === 'unreadable') partial = true;
  else if (cs === 'ok') {
    const cards = (src.collection as Record<string, unknown>)['cards'];
    if (!isObj(cards)) partial = true;
    else {
      for (const [k, v] of Object.entries(cards)) {
        if (!isObj(v) || typeof v['q'] !== 'number' || !Number.isInteger(v['q']) || v['q'] < 0 || !isObj(v['p'])) {
          partial = true;
          continue;
        }
        if (v['q'] === 0) continue;
        const byPrinting: Record<string, number> = {};
        for (const [p, n] of Object.entries(v['p'])) if (isCount(n)) byPrinting[p] = n;
        collection.cards[k] = { quantity: v['q'], byPrinting };
      }
    }
  }

  // state/folders: folders map id → live folder or { deleted: true }; placements `<folderId>|<cardKey>` → { c, t }.
  const folders: FriendViewInput['folders'] = { folders: [], placements: {} };
  const fs = known(src.folders);
  if (fs === 'unreadable') partial = true;
  else if (fs === 'ok') {
    const d = src.folders as Record<string, unknown>;
    const fmap = d['folders'];
    const pmap = d['placements'];
    if (!isObj(fmap) || (pmap !== undefined && !isObj(pmap))) partial = true;
    else {
      for (const [id, v] of Object.entries(fmap)) {
        if (isObj(v) && v['deleted'] === true) continue;
        if (!isObj(v) || typeof v['name'] !== 'string' || !FOLDER_ICON_IDS.includes(v['icon'] as FolderIconId)) {
          partial = true;
          continue;
        }
        folders.folders.push({ id, name: v['name'], icon: v['icon'] as FolderIconId, createdAt: iso(v['createdAt']) });
      }
      const live = new Set(folders.folders.map((f) => f.id));
      for (const [key, v] of Object.entries(pmap ?? {})) {
        const i = key.indexOf('|');
        if (i < 1 || !isObj(v) || !isObj(v['c'])) continue;
        const fid = key.slice(0, i);
        const cardKey = key.slice(i + 1);
        if (!live.has(fid) || !cardKey) continue;
        const row: Record<string, number> = {};
        for (const [c, n] of Object.entries(v['c'])) if (isCount(n)) row[c] = n;
        if (!Object.keys(row).length) continue;
        (folders.placements[fid] ??= {})[cardKey] = row;
      }
    }
  }

  // state/locks: v3 keys `d|<deckId>` → { lockedAt: ms | null }; older shapes are migration input only (COPY-093).
  const locks: FriendViewInput['locks'] = { locks: [] };
  const ls = known(src.locks);
  if (ls === 'unreadable') partial = true;
  else if (ls === 'ok') {
    const lmap = (src.locks as Record<string, unknown>)['locks'];
    if (!isObj(lmap)) partial = true;
    else {
      for (const [key, v] of Object.entries(lmap)) {
        if (!key.startsWith('d|') || !isObj(v) || v['lockedAt'] === null || v['lockedAt'] === undefined) continue;
        locks.locks.push({ deckId: key.slice(2) });
      }
    }
  }

  // state/wishlist: entries map id → live entry or { deleted: true }.
  const wishlist: FriendViewInput['wishlist'] = { entries: [] };
  const ws = known(src.wishlist);
  if (ws === 'unreadable') partial = true;
  else if (ws === 'ok') {
    const emap = (src.wishlist as Record<string, unknown>)['entries'];
    if (!isObj(emap)) partial = true;
    else {
      for (const [id, v] of Object.entries(emap)) {
        if (!isObj(v) || v['deleted'] === true) continue;
        if (
          typeof v['cardKey'] !== 'string' ||
          typeof v['printingId'] !== 'string' ||
          typeof v['anyPrinting'] !== 'boolean' ||
          !isCount(v['want'])
        ) {
          partial = true;
          continue;
        }
        wishlist.entries.push({
          id,
          cardKey: v['cardKey'],
          printingId: v['printingId'],
          anyPrinting: v['anyPrinting'],
          want: v['want'],
          createdAt: iso(v['createdAt']),
        });
      }
    }
  }

  // decks: each live deck document; one that can't be read is skipped (FRND-064 "that deck skipped").
  const decks: FriendViewInputDeck[] = [];
  for (const { id, data } of src.decks) {
    const d = readDeck(id, data);
    if (d) decks.push(d);
    else partial = true;
  }

  const hiddenHoldings = readHiddenHoldings(sharing, src.folders, src.decks);
  if (hiddenHoldings.unknown || hiddenHoldings.unknownCards.size) partial = true;

  return {
    ok: true,
    partial,
    input: { uid: src.uid, username: src.username, collection, folders, decks, locks, wishlist, sharing, profile: src.profile, hiddenHoldings },
  };
}

/** Friend view text shared by the server log and the client (no names, no card data). */
export const friendViewCounts = (v: FriendView): { cards: number; folders: number; decks: number; wishlist: number } => ({
  cards: Object.keys(v.collection).length,
  folders: v.folders.length,
  decks: v.decks.length,
  wishlist: v.wishlist.length,
});
