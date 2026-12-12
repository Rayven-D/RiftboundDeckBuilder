// CARD-024: Riot `cardTypeIds` + `superTypeIds` → normalized category. Mapping table version 2 (SPEC-001 0.5).
import type { CardCategory } from './types.ts';

export const CATEGORY_MAPPING_VERSION = '2';

const TYPE_TO_CATEGORY: Readonly<Record<string, CardCategory>> = {
  unit: 'unit',
  spell: 'spell',
  gear: 'gear',
  legend: 'legend',
  battlefield: 'battlefield',
  rune: 'rune',
};

/** `token` in `superTypeIds` wins whatever `cardTypeIds` says; empty or unmapped `cardTypeIds[0]` → 'unknown'. */
export function categoryOf(typeIds: readonly string[], superTypeIds: readonly string[]): CardCategory {
  if (superTypeIds.includes('token')) return 'token';
  const first = typeIds[0];
  return first !== undefined && Object.hasOwn(TYPE_TO_CATEGORY, first) ? (TYPE_TO_CATEGORY[first] as CardCategory) : 'unknown';
}

/** CARD-024 (0.6.11): is this one of the type words the mapping table knows? */
export const isKnownType = (word: string): boolean => Object.hasOwn(TYPE_TO_CATEGORY, word);
