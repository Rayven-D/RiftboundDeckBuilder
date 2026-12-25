/** SPEC-022 SYM-041, SYM-042 (H-1790): the four tag colors. */
import { KEYWORD_FILLS, keywordGroup } from './keyword-colors';

/** WCAG 2 relative luminance of `#rrggbb`. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe('SPEC-022 keyword colors (H-1790)', () => {
  it('A12 / SYM-041: Hidden, Shield, Deflect and Stun are in the four groups', () => {
    expect(['hidden', 'shield', 'deflect', 'stun'].map(keywordGroup)).toEqual(['timing', 'combat', 'ongoing', 'other']);
  });

  it('SYM-041: every id of the three colored groups, as in the research note', () => {
    const inGroup = (group: string, ids: string) => expect(ids.split(', ').filter((id) => keywordGroup(id) !== group), group).toEqual([]);
    inGroup('timing', 'accelerate, action, ambush, deploy, flow, hidden, legion, quick-draw, reaction, repeat, show off');
    inGroup('combat', 'assault, backline, disarm, shield, tank');
    inGroup('ongoing', 'deathknell, deflect, empowered, ganking, hunt, level, temporary');
  });

  it('SYM-041: ids with a hyphen or space are found; empower and empowered differ; an unknown keyword is grey', () => {
    expect(['quick-draw', 'show off', 'empower', 'empowered', 'newword', ''].map(keywordGroup)).toEqual(['timing', 'timing', 'other', 'ongoing', 'other', 'other']);
  });

  it.each(Object.entries(KEYWORD_FILLS))('A12 / SYM-042: white on %s (%s) is at least 4.5:1', (_, fill) => {
    expect(1.05 / (luminance(fill) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
