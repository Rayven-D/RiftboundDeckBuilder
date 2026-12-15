import {
  DECK_ID_PATTERN,
  DECK_LIST_ZONES,
  DECK_SOURCE_FORMATS,
  FOLDER_ICONS,
  FOLDER_ID_PATTERN,
  FORMAT_IDS,
  LIMITS,
  TAG_COLOURS,
  WISHLIST_ENTRY_ID_PATTERN,
  deckCards,
} from '../storage/records';
import { validCountMarks, validMarks, validPlaceMarks } from '@shared/marks';
import { validForkedFrom, validHistory } from '../deck-history/history-shape';
import type {
  CloudAssignment,
  CloudCard,
  CloudFolder,
  CloudLock,
  CloudPlacement,
  CloudTag,
  CloudWishlistEntry,
  DeckDoc,
} from './sync-types';

/**
 * SYNC-047: the client checks each pulled item against SYNC-013…018 and the SPEC-003/006/007 limits,
 * because the rules cannot check map entries (SYNC-112). Invalid items are skipped by the merge.
 */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isStr = (v: unknown, min: number, max: number): v is string =>
  typeof v === 'string' && v.length >= min && v.length <= max;

export function validCard(v: unknown): v is CloudCard {
  if (!isObj(v) || !isInt(v['q'], 0, LIMITS.maxCardQuantity) || !isTime(v['t']) || !isObj(v['p'])) return false;
  const counts = Object.values(v['p']);
  if (!counts.every((n) => isInt(n, 1, LIMITS.maxCardQuantity))) return false;
  const sum = (counts as number[]).reduce((s, n) => s + n, 0);
  if (v['q'] === 0) return counts.length === 0 && v['m'] === undefined; // a tombstone has no `m`
  // SYNC-013 / SYNC-047 v0.31: `m` (SPEC-003 IMP-083 marks) has only f / p / fp of 1…9999 per copy key, within its count.
  return sum <= v['q'] && validMarks(v['m'], v['q'], v['p'] as Record<string, number>, LIMITS.maxCardQuantity); // COLL-002
}

export function validTag(v: unknown): v is CloudTag {
  if (!isObj(v) || !isTime(v['updatedAt'])) return false;
  if (v['deleted'] === true) return Object.keys(v).length === 2;
  return (
    isStr(v['label'], 1, LIMITS.maxTagLabel) &&
    isStr(v['key'], 1, 200) &&
    (v['colour'] === null || TAG_COLOURS.includes(v['colour'] as never)) &&
    typeof v['excludeFromDecks'] === 'boolean' &&
    isTime(v['createdAt'])
  );
}

export function validAssignment(v: unknown): v is CloudAssignment {
  return (
    isObj(v) &&
    isTime(v['t']) &&
    Array.isArray(v['a']) &&
    v['a'].length <= LIMITS.maxTagsPerTarget &&
    v['a'].every((x) => typeof x === 'string') &&
    new Set(v['a']).size === v['a'].length
  );
}

export function validLock(v: unknown): v is CloudLock {
  return isObj(v) && isTime(v['updatedAt']) && (v['lockedAt'] === null || isTime(v['lockedAt']));
}

/** SYNC-020 / SYNC-047: a folder id key of `state/folders` (`f_` + 6 characters, COPY-100). */
export const validFolderId = (id: string): boolean => FOLDER_ID_PATTERN.test(id);

export function validFolder(v: unknown): v is CloudFolder {
  if (!isObj(v) || !isTime(v['updatedAt'])) return false;
  if (v['deleted'] === true) return Object.keys(v).length === 2;
  return (
    typeof v['name'] === 'string' &&
    v['name'].trim().length >= 1 &&
    v['name'].length <= LIMITS.maxFolderName &&
    FOLDER_ICONS.includes(v['icon'] as never) &&
    typeof v['useForDecks'] === 'boolean' &&
    isTime(v['createdAt'])
  );
}

/** A copy-count map (`CopyKey` → integer ≥ 1), as in a placement's `c` and a deck's `copies` entry (COPY-004). */
const validCopyCounts = (v: unknown): boolean =>
  isObj(v) && Object.entries(v).every(([k, n]) => k.length > 0 && isInt(n, 1, LIMITS.maxCardQuantity));

/** SYNC-020: a placement key `<folderId>|<cardKey>` and its value `{ c, t }` (`c: {}` = the tombstone). */
export function validPlacement(key: string, v: unknown): v is CloudPlacement {
  if (!validFolderId(key.slice(0, 8)) || key[8] !== '|' || key.length < 10) return false;
  if (!isObj(v) || !isTime(v['t']) || !validCopyCounts(v['c'])) return false;
  // SYNC-020 v0.40 / SYNC-047 (H-1521): `m` keys are keys of `c`, f + p + fp ≤ c[key]; a tombstone carries none.
  const c = v['c'] as Record<string, number>;
  if (v['m'] !== undefined && !Object.keys(c).length) return false;
  return validCountMarks(v['m'], c, LIMITS.maxCardQuantity);
}

/** SYNC-021 / SYNC-047: an entry id key of `state/wishlist` (`w_` + 6 characters, WISH-090). */
export const validWishlistEntryId = (id: string): boolean => WISHLIST_ENTRY_ID_PATTERN.test(id);

/**
 * SYNC-021 / SYNC-047: a wishlist entry (`want` 1..99, `fromDecks` deckId → integer ≥ 1 with Σ ≤ want) or the
 * tombstone `{ deleted: true, updatedAt }`.
 */
export function validWishlistEntry(v: unknown): v is CloudWishlistEntry {
  if (!isObj(v) || !isTime(v['updatedAt'])) return false;
  if (v['deleted'] === true) return Object.keys(v).length === 2;
  const from = v['fromDecks'];
  if (!isObj(from) || !Object.values(from).every((n) => isInt(n, 1, 99))) return false;
  const fromSum = (Object.values(from) as number[]).reduce((s, n) => s + n, 0);
  return (
    isStr(v['cardKey'], 1, 500) &&
    isStr(v['printingId'], 1, 200) &&
    typeof v['anyPrinting'] === 'boolean' &&
    isInt(v['want'], 1, 99) &&
    fromSum <= (v['want'] as number) &&
    isTime(v['createdAt'])
  );
}

function validDeckCard(v: unknown): boolean {
  return isObj(v) && isStr(v['cardKey'], 1, 500) && typeof v['name'] === 'string' && isInt(v['qty'], 1, LIMITS.maxDeckQty);
}

export function validDeck(id: string, v: unknown): v is DeckDoc {
  if (!DECK_ID_PATTERN.test(id) || !isObj(v)) return false;
  if (!isTime(v['createdAt']) || !isTime(v['updatedAt'])) return false;
  if (v['deletedAt'] !== null) return isTime(v['deletedAt']);
  const src = v['source'];
  if (!isObj(src) || (src['kind'] !== 'user' && src['kind'] !== 'tournament')) return false;
  if (
    !isStr(v['name'], 1, LIMITS.maxDeckName) ||
    !FORMAT_IDS.includes(v['format'] as never) ||
    !DECK_SOURCE_FORMATS.includes(v['sourceFormat'] as never) ||
    !isStr(v['notes'], 0, LIMITS.maxDeckNotes) ||
    typeof v['catalogVersion'] !== 'string'
  )
    return false;
  for (const slot of ['legend', 'champion'] as const) {
    if (v[slot] !== null && !validDeckCard(v[slot])) return false;
  }
  for (const z of DECK_LIST_ZONES) {
    const list = v[z];
    if (!Array.isArray(list) || list.length > LIMITS.maxDeckEntries || !list.every(validDeckCard)) return false;
  }
  if (v['duplicatedFrom'] !== undefined && typeof v['duplicatedFrom'] !== 'string') return false;
  if (v['cardsEditedAt'] !== undefined && !isTime(v['cardsEditedAt'])) return false;
  // H-712: SYNC-047 checks what the rules can't (SYNC-112: they check only history.current).
  if (v['forkedFrom'] !== undefined && !validForkedFrom(v['forkedFrom'])) return false;
  if (v['history'] !== undefined && !validHistory(v['history'])) return false;
  // SYNC-018 (a) v0.22: COPY-101 copies (cardKey → CopyKey → integer ≥ 1) and their change time.
  const copies = v['copies'];
  if (copies !== undefined && (!isObj(copies) || !Object.values(copies).every(validCopyCounts))) return false;
  // SYNC-018 (h) v0.40 (H-1521): `copyMarks` within `copies` (f + p + fp ≤ copies[k][c]).
  if (!validPlaceMarks(v['copyMarks'], copies as Record<string, Record<string, number>> | undefined, LIMITS.maxCardQuantity)) return false;
  if (v['copiesUpdatedAt'] !== undefined && !isTime(v['copiesUpdatedAt'])) return false;
  const removed = v['importRemovedLines'];
  if (removed !== undefined && (!Array.isArray(removed) || !removed.every((x) => typeof x === 'string'))) return false;
  const cards = deckCards(v as unknown as Parameters<typeof deckCards>[0]);
  return cards.length <= LIMITS.maxDeckEntries && cards.reduce((s, c) => s + c.qty, 0) <= LIMITS.maxDeckCopies;
}

/**
 * SYNC-047 / SYNC-172 (H-833): an entry of a `state/sharing` map: exactly `{ h: boolean, t: ms }`, under a key of the
 * map's kind (a deck UUID, a folder id, or a non-empty cardKey of at most 500 characters).
 */
export function validHiddenEntry(kind: 'd' | 'f' | 'c', key: string, v: unknown): v is { h: boolean; t: number } {
  const keyOk = kind === 'd' ? DECK_ID_PATTERN.test(key) : kind === 'f' ? validFolderId(key) : isStr(key, 1, 500);
  return keyOk && isObj(v) && Object.keys(v).length === 2 && typeof v['h'] === 'boolean' && isTime(v['t']);
}
