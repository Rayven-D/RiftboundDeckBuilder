/// <reference types="node" />
/** SPEC-022 SYM-031 to SYM-033 (H-1792): the one switch, all or nothing, and no Riot logo. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { CARD_SYMBOLS, RIOT_SYMBOLS, SYMBOL_NAMES, isCompleteArt } from './card-symbols';
import { TEST_ART } from './card-text-fixtures';
import { SYMBOL_ART } from './symbol-art';

const symbolsWith = (on: boolean) => {
  TestBed.configureTestingModule({ providers: [{ provide: RIOT_SYMBOLS, useValue: on }] });
  return TestBed.inject(CARD_SYMBOLS);
};

describe('SPEC-022 card symbols switch and art (H-1792)', () => {
  it('A13 / SYM-033: nothing in the art or in web/public is named after a Riot logo', () => {
    const files = readdirSync(join(process.cwd(), 'public'), { recursive: true }).map(String);
    expect(files).toContain('favicon.svg');
    expect([...Object.keys(SYMBOL_ART), ...files].filter((name) => /logo|word-?mark|riot|riftbound|league/i.test(name))).toEqual([]);
  });

  it('A13 / SYM-030 / SYM-032: the committed art has all 16 symbols and nothing else', () => {
    expect(SYMBOL_NAMES).toHaveLength(16);
    expect(Object.keys(SYMBOL_ART).sort()).toEqual([...SYMBOL_NAMES].sort());
    expect(isCompleteArt(SYMBOL_ART)).toBe(true);
  });

  it('SYM-031: a missing or empty symbol means no art at all', () => {
    expect(isCompleteArt(TEST_ART)).toBe(true);
    expect(isCompleteArt({})).toBe(false);
    expect(isCompleteArt({ ...TEST_ART, gear: undefined })).toBe(false);
    expect(isCompleteArt({ ...TEST_ART, gear: { viewBox: '0 0 1 1', paths: [] } })).toBe(false);
    expect(isCompleteArt({ ...TEST_ART, gear: { viewBox: '0 0 1 1', paths: [{ d: ' ' }] } })).toBe(false);
  });

  it('SYM-031: switched on, the art and the energy circles load on demand', async () => {
    const symbols = symbolsWith(true);
    expect(symbols()).toBeNull();
    await vi.waitFor(() => expect(symbols()).not.toBeNull());
    expect(symbols()!.art).toBe(SYMBOL_ART);
    expect(symbols()!.energy(1).number).toMatch(/^M/);
  });

  it('SYM-031: switched off, there are never symbols', async () => {
    const symbols = symbolsWith(false);
    await Promise.all([import('./symbol-art'), import('./energy-circle')]);
    await Promise.resolve();
    expect(symbols()).toBeNull();
  });
});
