// SPEC-019 Trades (H-880): one user's stored documents → the shared plan's `TradeUserData` (TRADE-080, TRADE-084,
// TRADE-090). Reads only, inside the caller's transaction. Times become ms; nothing is logged.
import { Timestamp, type DocumentSnapshot, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { readCardMarks, readMarks, readPlaceMarks } from '../../shared/marks';
import { readHiddenHoldings, readSharing } from '../../shared/friend-view';
import type { SharingMaps } from '../../shared/sharing';
import type { PlanCard, PlanDeck, PlanFolder, PlanPlacement, PlanWish, TradeUserData } from '../../shared/trade-plan';

/** The document schema the functions know (SPEC-010 SYNC-011). */
const KNOWN_SCHEMA = 1;
const DECK_ZONES = ['main', 'sideboard', 'runes', 'battlefields'] as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 9999;

/** A stored time (Firestore `Timestamp`, or ms for the plain `t` fields) in ms; null when it is neither. */
export function toMs(v: unknown): number | null {
  if (v instanceof Timestamp) return v.toMillis();
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

/** A copy-count map (copyKey → integer ≥ 1), or null. */
function copyCounts(v: unknown): Record<string, number> | null {
  if (!isObj(v)) return null;
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(v)) {
    if (!k || !isCount(n)) return null;
    out[k] = n;
  }
  return out;
}

/**
 * SYNC-013: `{ q, t, p, m? }` with Σ p ≤ q; null when invalid (skipped, as SYNC-047 skips it). Marks that can't be true
 * are ignored and the copies stay (SYNC-190, TRADE-090, H-1559).
 */
function card(v: unknown): PlanCard | null {
  if (!isObj(v) || typeof v['q'] !== 'number' || !Number.isInteger(v['q']) || v['q'] < 0) return null;
  const t = toMs(v['t']);
  const p = v['q'] === 0 && isObj(v['p']) && !Object.keys(v['p']).length ? {} : copyCounts(v['p']);
  if (t === null || !p) return null;
  if (Object.values(p).reduce((s, n) => s + n, 0) > v['q']) return null;
  if (v['q'] === 0) return { q: 0, t, p }; // a tombstone keeps no marks
  const m = readCardMarks(v['m'], v['q'], p).marks;
  return m ? { q: v['q'], t, p, m } : { q: v['q'], t, p };
}

function folder(v: unknown): PlanFolder | null {
  if (!isObj(v)) return null;
  if (v['deleted'] === true) return { live: false, useForDecks: false, createdAt: 0 };
  const createdAt = toMs(v['createdAt']);
  if (createdAt === null || typeof v['useForDecks'] !== 'boolean') return null;
  return { live: true, useForDecks: v['useForDecks'], createdAt };
}

function placement(v: unknown): PlanPlacement | null {
  if (!isObj(v)) return null;
  const t = toMs(v['t']);
  const c = copyCounts(v['c']);
  if (t === null || !c) return null;
  // SYNC-020 v0.40 (COPY-108, H-1521): the folder's marked copies, read by the shared rule (SYNC-190).
  const m = readMarks(v['m'], c).marks;
  return m ? { c, t, m } : { c, t };
}

function wish(v: unknown): PlanWish | null {
  if (!isObj(v)) return null;
  const updatedAt = toMs(v['updatedAt']);
  if (updatedAt === null) return null;
  if (v['deleted'] === true) return { deleted: true, updatedAt };
  const createdAt = toMs(v['createdAt']);
  const fromDecks = copyCounts(v['fromDecks'] ?? {});
  const want = v['want'];
  if (
    createdAt === null ||
    !fromDecks ||
    typeof v['cardKey'] !== 'string' ||
    typeof v['printingId'] !== 'string' ||
    typeof v['anyPrinting'] !== 'boolean' ||
    typeof want !== 'number' ||
    !Number.isInteger(want) ||
    want < 1 ||
    want > 99
  ) {
    return null;
  }
  return { cardKey: v['cardKey'], printingId: v['printingId'], anyPrinting: v['anyPrinting'], want, fromDecks, createdAt, updatedAt };
}

/** SYNC-018: `copies` as cardKey → copyKey → count, or null when it isn't one. */
function deckCopies(v: unknown): Record<string, Record<string, number>> | null {
  if (v === undefined) return {};
  if (!isObj(v)) return null;
  const out: Record<string, Record<string, number>> = {};
  for (const [k, m] of Object.entries(v)) {
    const c = copyCounts(m);
    if (!k || !c) return null;
    out[k] = c;
  }
  return out;
}

/**
 * A deck document (TRADE-090 reads it whole). Readable = `schemaVersion` 1 with the SYNC-018 fields the plan uses
 * (`name`, `createdAt`, `updatedAt`, valid `copies`, card lists). The full SYNC-047 check is the client's; a deck the
 * server can't read is never written and its copies are unavailable (TRADE-080).
 */
export function readDeck(snap: DocumentSnapshot): PlanDeck {
  const d = snap.data() ?? {};
  const live = d['deletedAt'] === null || d['deletedAt'] === undefined;
  const createdAt = toMs(d['createdAt']);
  const updatedAt = toMs(d['updatedAt']);
  const copiesUpdatedAt = d['copiesUpdatedAt'] === undefined || d['copiesUpdatedAt'] === null ? null : toMs(d['copiesUpdatedAt']);
  const copies = deckCopies(d['copies']);
  // SYNC-018 (h), SYNC-190 (H-1559): `copyMarks` over `copies`; entries that can't be true are ignored, the deck stays readable.
  const copyMarks = copies === null ? undefined : readPlaceMarks(d['copyMarks'], copies).marks;
  const need: Record<string, number> = {};
  let listsOk = true;
  const count = (e: unknown) => {
    if (e === null || e === undefined) return;
    if (!isObj(e) || typeof e['cardKey'] !== 'string' || typeof e['qty'] !== 'number' || !Number.isInteger(e['qty'])) {
      listsOk = false;
      return;
    }
    need[e['cardKey']] = (need[e['cardKey']] ?? 0) + e['qty'];
  };
  if (live) {
    count(d['legend']);
    count(d['champion']);
    for (const z of DECK_ZONES) {
      if (Array.isArray(d[z])) for (const e of d[z]) count(e);
      else listsOk = false;
    }
  }
  const readable =
    d['schemaVersion'] === KNOWN_SCHEMA &&
    createdAt !== null &&
    updatedAt !== null &&
    (!live ||
      (typeof d['name'] === 'string' &&
        copies !== null &&
        listsOk &&
        (d['copiesUpdatedAt'] === undefined || d['copiesUpdatedAt'] === null || copiesUpdatedAt !== null)));
  return {
    id: snap.id,
    readable,
    live,
    name: typeof d['name'] === 'string' ? d['name'] : '',
    createdAt: createdAt ?? 0,
    updatedAt: updatedAt ?? 0,
    copiesUpdatedAt,
    copies: copies ?? {},
    ...(copyMarks ? { copyMarks } : {}),
    need,
  };
}

/** The refs of one user's documents (SYNC-010). */
export function userRefs(db: Firestore, uid: string) {
  const user = db.collection('users').doc(uid);
  const state = user.collection('state');
  return {
    user,
    collection: state.doc('collection'),
    folders: state.doc('folders'),
    locks: state.doc('locks'),
    tags: state.doc('tags'),
    wishlist: state.doc('wishlist'),
    sharing: state.doc('sharing'),
    decks: user.collection('decks'),
    receipts: user.collection('tradeReceipts'),
  };
}

/** One user's data as the plan needs it, plus the deck snapshots (for the writes). */
export interface ReadUser {
  data: TradeUserData;
  /** The documents exist (decides `set()` vs `update()`). */
  exists: { collection: boolean; folders: boolean; wishlist: boolean };
}

const newer = (s: DocumentSnapshot) => s.exists && s.get('schemaVersion') !== KNOWN_SCHEMA;

/**
 * Reads `state/collection`, `state/folders`, `state/locks`, `state/tags`, `state/wishlist` (and `state/sharing` when
 * `withSharing`) and every deck, in the transaction. TRADE-084: `ready` is false when a needed document has a newer
 * `schemaVersion` or the wrong shape, or when the user owns cards while `state/folders` has no `copiesMigratedAt`
 * (the copies are not migrated). Old lock keys (`<deckId>`, `<deckId>|<cardKey>`) are copies-migration input only
 * (SYNC-017) and are ignored once the folders are migrated (builder reading). An unreadable `state/sharing` makes the
 * user not ready (fail closed: never offer what might be hidden, SPEC-018 FRND-064).
 */
export async function readTradeUser(tx: Transaction, db: Firestore, uid: string, withSharing = false): Promise<ReadUser> {
  const r = userRefs(db, uid);
  const refs = [r.collection, r.folders, r.locks, r.tags, r.wishlist, ...(withSharing ? [r.sharing] : [])];
  const [col, fol, lck, tag, wl, shr] = await tx.getAll(...refs);
  const deckSnap = await tx.get(r.decks);
  let ready = ![col, fol, lck, tag, wl, ...(shr ? [shr] : [])].some(newer);

  let collection: Record<string, PlanCard> | null = null;
  if (col.exists) {
    const cards = col.get('cards');
    if (!isObj(cards)) ready = false;
    collection = {};
    for (const [k, v] of Object.entries(isObj(cards) ? cards : {})) {
      const c = card(v);
      if (c) collection[k] = c;
    }
  }

  const folders: Record<string, PlanFolder> = {};
  const placements: Record<string, PlanPlacement> = {};
  let migrated = false;
  if (fol.exists) {
    const f = fol.get('folders');
    const p = fol.get('placements');
    if (!isObj(f) || !isObj(p)) ready = false;
    for (const [id, v] of Object.entries(isObj(f) ? f : {})) {
      const x = folder(v);
      if (x) folders[id] = x;
    }
    for (const [key, v] of Object.entries(isObj(p) ? p : {})) {
      const x = placement(v);
      if (x) placements[key] = x;
    }
    migrated = toMs(fol.get('copiesMigratedAt')) !== null;
  }
  const ownsCards = Object.values(collection ?? {}).some((c) => c.q > 0);
  if (ownsCards && !migrated) ready = false;

  const lockedDeckIds: string[] = [];
  if (lck.exists) {
    const locks = lck.get('locks');
    if (!isObj(locks)) ready = false;
    for (const [key, v] of Object.entries(isObj(locks) ? locks : {})) {
      if (!key.startsWith('d|') || !isObj(v)) continue;
      if (v['lockedAt'] !== null && v['lockedAt'] !== undefined) lockedDeckIds.push(key.slice(2));
    }
  }

  const excludedTargets: string[] = [];
  if (tag.exists) {
    const tags = tag.get('tags');
    const assignments = tag.get('assignments');
    if (!isObj(tags) || !isObj(assignments)) ready = false;
    const excluding = new Set(
      Object.entries(isObj(tags) ? tags : {})
        .filter(([, t]) => isObj(t) && t['deleted'] !== true && t['excludeFromDecks'] === true)
        .map(([id]) => id),
    );
    for (const [target, a] of Object.entries(isObj(assignments) ? assignments : {})) {
      const ids = isObj(a) && Array.isArray(a['a']) ? a['a'] : [];
      if (ids.some((id) => excluding.has(id as string))) excludedTargets.push(target);
    }
  }

  let wishlist: Record<string, PlanWish> | null = null;
  if (wl.exists) {
    const entries = wl.get('entries');
    if (!isObj(entries)) ready = false;
    wishlist = {};
    for (const [id, v] of Object.entries(isObj(entries) ? entries : {})) {
      const e = wish(v);
      if (e) wishlist[id] = e;
    }
  }

  let sharing: SharingMaps | null = null;
  if (shr?.exists) {
    const maps = { hiddenDecks: shr.get('hiddenDecks'), hiddenFolders: shr.get('hiddenFolders'), hiddenCards: shr.get('hiddenCards') };
    // Read as the friend view reads it: an entry this code can't read counts as hidden (FRND-064).
    const read = isObj(maps.hiddenDecks) && isObj(maps.hiddenFolders) && isObj(maps.hiddenCards) ? readSharing(shr.data()) : 'unreadable';
    if (read === 'unreadable') ready = false;
    else sharing = read;
  }

  return {
    data: {
      ready,
      collection,
      folders,
      placements,
      lockedDeckIds,
      decks: deckSnap.docs.map(readDeck),
      excludedTargets,
      wishlist,
      sharing,
      ...(sharing ? { hiddenHoldings: readHiddenHoldings(sharing, fol.data(), deckSnap.docs.map((d) => ({ id: d.id, data: d.data() }))) } : {}),
    },
    exists: { collection: col.exists, folders: fol.exists, wishlist: wl.exists },
  };
}
