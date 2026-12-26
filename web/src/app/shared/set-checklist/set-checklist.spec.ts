import { afterEach, describe, expect, it, vi } from 'vitest';
import { REAL } from '../cards/testing/stand-in-fixtures';
import { CHECKLIST_SET_KEY, CHECKLIST_TEXT, buildChecklist, findNumber, readChecklistSet, tileNumber, writeChecklistSet } from './set-checklist';
import { ION, RAD1, checklistCatalog } from './testing/checklist-fixtures';

const lines = (code: string, catalog = checklistCatalog()) => buildChecklist(catalog).sets.find((s) => s.code === code)!.tiles.map((t) => t.number);

describe('H-1101 Set checklist: sets, order, No. box, texts (SPEC-014 SEARCH-075 to SEARCH-079)', () => {
  it('SEARCH-075 (a), (c), (d) / AC 28: Radiance then Origins (newest first, not setOrder), no special set; Origins has its six printings once each, in number order', () => {
    const list = buildChecklist(checklistCatalog());
    expect(list.sets.map((s) => [s.name, s.tiles.length])).toEqual([
      ['Radiance', 1],
      ['Origins', 6],
    ]);
    expect(lines('OGN')).toEqual(['007', '007a', '007b', '012', '131', 'T01']);
    expect(list.sets[1].tiles.map((t) => t.standIn)).toEqual([false, false, true, false, false, false]);
    expect(list.sets[1].tiles.map((t) => t.landscape)).toEqual([false, false, false, false, false, true]);
    expect((list.rank.get(ION) ?? 9) < (list.rank.get(RAD1) ?? 0)).toBe(true);
  });

  it('SEARCH-075 (c) / AC 28: with the stand-in list off Origins has five; a gone stand-in and an id kept for stored copies are never listed', () => {
    expect(lines('OGN', checklistCatalog(false))).toEqual(['007', '007a', '012', '131', 'T01']);
    const catalog = checklistCatalog();
    const key = Object.keys(catalog.printings).find((k) => k.endsWith('OGN-007b')) ?? 'none';
    const changed = (over: object) => ({ ...catalog, printings: { ...catalog.printings, [key]: { ...catalog.printings[key], ...over } } });
    expect(lines('OGN', changed({ gone: true }))).not.toContain('007b');
    expect(lines('OGN', changed({ aliasOf: ION }))).not.toContain('007b');
  });

  it('SEARCH-075 (a), (c) on the card snapshot: every Riot printing is in exactly one set, no set is empty, and the sets go from new to old', () => {
    const list = buildChecklist(REAL);
    const ids = list.sets.flatMap((s) => s.tiles.map((t) => t.printingId));
    expect(ids).toHaveLength(Object.keys(REAL.printings).length);
    expect(new Set(ids).size).toBe(ids.length);
    const newest = list.sets.map((s) => s.tiles.map((t) => (REAL.printings[t.printingId] as unknown as { newUntil: string | null }).newUntil ?? '').sort().at(-1) ?? '');
    expect(newest).toEqual([...newest].sort().reverse());
    expect(list.sets.every((s) => s.tiles.length > 0)).toBe(true);
  });

  it('SEARCH-076 (b): the number without set code and size', () => {
    expect(['007/298', '007a/298', '301*/298', 'T01', 'SP1/006'].map(tileNumber)).toEqual(['007', '007a', '301*', 'T01', 'SP1']);
  });

  it('SEARCH-077 (b), (c) / AC 30: letters must match, digits are a number, a suffix counts only when typed; the first in grid order wins', () => {
    const tiles = buildChecklist(checklistCatalog()).sets[1].tiles;
    const hit = (text: string) => findNumber(tiles, text)?.number ?? null;
    expect(['7', '007', '0007', '7/298', ' 0-0 7 '].map(hit)).toEqual(['007', '007', '007', '007', '007']);
    expect(['007a', '7A', '7 a'].map(hit)).toEqual(['007a', '007a', '007a']);
    expect(['012/298', '0012', '131', 't1', 'T01'].map(hit)).toEqual(['012', '012', '131', 'T01', 'T01']);
    expect(['1', '7*', 'r1', 'OGN-007', 'OGN 7', 'a', '7aa', '', '/7'].map(hit)).toEqual(Array(9).fill(null));
    const star = [{ ...tiles[0], number: '301' }, { ...tiles[1], number: '301*' }, { ...tiles[2], number: 'SP1' }];
    expect(findNumber(star, '301')?.number).toBe('301');
    expect(findNumber(star, '301*')?.number).toBe('301*');
    expect(findNumber(star, 'sp1/006')?.number).toBe('SP1');
  });

  it('SEARCH-079 (a), (b) / SEARCH-077 (e): the button names, the match and the no-match line', () => {
    const tiles = buildChecklist(checklistCatalog()).sets[1].tiles;
    expect(tiles.map((t) => t.addLabel).slice(0, 4)).toEqual([
      "Add 1 Kai'Sa, Survivor, OGN 007",
      "Add 1 Kai'Sa, Survivor, OGN 007a, alt art",
      "Add 1 Kai'Sa, Survivor, OGN 007b, alt art, stand-in picture",
      'Add 1 Ion Arc, OGN 012',
    ]);
    expect(tiles[3].removeLabel).toBe('Remove 1 Ion Arc, OGN 012');
    expect(CHECKLIST_TEXT.found(tiles[3])).toBe('Ion Arc, OGN 012.');
    expect(CHECKLIST_TEXT.noCard('0x')).toBe('No card 0x in this set.');
  });

  describe('SEARCH-075 (b): the set last used on this device', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      localStorage.removeItem(CHECKLIST_SET_KEY);
    });

    it('is kept outside the rift. keys, so it is never synced or cleared by signing out', () => {
      expect(CHECKLIST_SET_KEY.startsWith('rift.')).toBe(false);
      expect(readChecklistSet()).toBeNull();
      writeChecklistSet('OGN');
      expect(readChecklistSet()).toBe('OGN');
    });

    it('blocked storage: nothing is remembered and nothing breaks', () => {
      const no = () => {
        throw new Error('blocked');
      };
      vi.stubGlobal('localStorage', { getItem: no, setItem: no, removeItem: () => undefined });
      expect(() => writeChecklistSet('OGN')).not.toThrow();
      expect(readChecklistSet()).toBeNull();
    });
  });
});
