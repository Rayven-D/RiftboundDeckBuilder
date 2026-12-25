/**
 * SYM-041 / Brief H-1790 §3: a keyword tag's color, from a small hand-kept list (Riot's data has no colors). The fills
 * are the same in both themes and carry white text at 4.5:1 or more (SYM-042); there is almost no room, so recompute
 * the contrast before changing one. They live here, not in styles.scss: only the tag uses them, and it loads on demand.
 */
export const KEYWORD_FILLS = {
  timing: '#0b836b',
  combat: '#ce3b74',
  ongoing: '#697d00',
  other: '#6d7580',
} as const;

export type KeywordGroup = keyof typeof KEYWORD_FILLS;

/** By `keywordId` (`keywordKey`: lower case, value removed). */
const GROUPS: readonly [KeywordGroup, readonly string[]][] = [
  ['timing', ['accelerate', 'action', 'ambush', 'deploy', 'flow', 'hidden', 'legion', 'quick-draw', 'reaction', 'repeat', 'show off']],
  ['combat', ['assault', 'backline', 'disarm', 'shield', 'tank']],
  ['ongoing', ['deathknell', 'deflect', 'empowered', 'ganking', 'hunt', 'level', 'temporary']],
];

/** A keyword that is not in the list is grey (`other`), a new one included. */
export function keywordGroup(keywordId: string): KeywordGroup {
  return GROUPS.find(([, ids]) => ids.includes(keywordId))?.[0] ?? 'other';
}
