/**
 * SPEC-010 SYNC-047 for the deck version history (SPEC-006 DECK-137) and `forkedFrom` (DECK-143): the client's own
 * check of a pulled deck's `history` and `forkedFrom`, because the rules check only `history.current` (they cannot
 * loop over `older` or a delta, SYNC-112). Pure, no imports beyond the record types.
 */
import { LIMITS } from '../storage/records';
import type { DeckForkedFrom, DeckHistory, DeckVersionKind, DeckVersionMeta } from '../storage/records';

export const VERSION_KINDS: readonly DeckVersionKind[] = [
  'imported',
  'added',
  'created',
  'duplicated',
  'forked',
  'baseline',
  'edit',
  'restore',
];
const ZONES = ['legend', 'champion', 'main', 'sideboard', 'runes', 'battlefields'];
/** DECK-137 (a): 15 versions, the current one included. */
export const HISTORY_WINDOW = 15;
/** DECK-143 / SYNC-112: `fromName` is at most 80 characters (the deck name limit). */
export const MAX_FROM_NAME = 80;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function validMeta(v: unknown): boolean {
  if (!isObj(v)) return false;
  if (!isInt(v['n'], 1, Number.MAX_SAFE_INTEGER) || typeof v['savedAt'] !== 'string') return false;
  if (!VERSION_KINDS.includes(v['kind'] as DeckVersionKind)) return false;
  if (v['restoredFrom'] !== undefined && !isInt(v['restoredFrom'], 1, Number.MAX_SAFE_INTEGER)) return false;
  if (v['fromName'] !== undefined && (typeof v['fromName'] !== 'string' || v['fromName'].length > MAX_FROM_NAME)) return false;
  return true;
}

function validDelta(v: unknown): boolean {
  return (
    isObj(v) &&
    typeof v['cardKey'] === 'string' &&
    v['cardKey'].length >= 1 &&
    v['cardKey'].length <= 500 &&
    ZONES.includes(v['zone'] as string) &&
    isInt(v['oldQty'], 0, LIMITS.maxDeckQty) &&
    isInt(v['newQty'], 0, LIMITS.maxDeckQty) &&
    v['oldQty'] !== v['newQty'] &&
    typeof v['name'] === 'string'
  );
}

/** DECK-137: `{ current, older }`, `older` at most 14 entries, each a valid meta with a list of delta entries. */
export function validHistory(v: unknown): v is DeckHistory {
  if (!isObj(v) || !validMeta(v['current']) || !Array.isArray(v['older'])) return false;
  const older = v['older'] as unknown[];
  if (older.length > HISTORY_WINDOW - 1) return false;
  return older.every((o) => isObj(o) && validMeta(o['meta']) && Array.isArray(o['toNext']) && o['toNext'].every(validDelta));
}

/** DECK-143: `{ deckId, version }`, deckId at most 36 characters, version an integer ≥ 1. */
export function validForkedFrom(v: unknown): v is DeckForkedFrom {
  return (
    isObj(v) &&
    typeof v['deckId'] === 'string' &&
    v['deckId'].length <= 36 &&
    isInt(v['version'], 1, Number.MAX_SAFE_INTEGER)
  );
}

/** DECK-136: version 1 of a new deck (Imported, Added from, Created, Duplicated from, Forked from). */
export function initialHistory(kind: DeckVersionKind, savedAt: string, fromName?: string): DeckHistory {
  const current: DeckVersionMeta = { n: 1, savedAt, kind };
  if (fromName !== undefined) current.fromName = fromName.slice(0, MAX_FROM_NAME);
  return { current, older: [] };
}

