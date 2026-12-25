/** SPEC-022 SYM-020 (H-1793): which filter options and chips have a symbol. */
import { chipSymbols, optionSymbol } from './symbol-names';

describe('SPEC-022 symbols by name (H-1793)', () => {
  it('SYM-020: Domain and the seven Type options have one; Token, No domain, Unknown, a new name and other groups none', () => {
    expect(['Fury', 'order'].map((v) => optionSymbol('domain', v))).toEqual(['fury', 'order']);
    const types = ['legend', 'champion', 'unit', 'spell', 'gear', 'rune', 'battlefield'];
    expect(types.map((v) => optionSymbol('cat', v))).toEqual(types);
    for (const [group, value] of [['cat', 'token'], ['cat', '_unknown'], ['domain', '_none'], ['domain', '_unknown'], ['domain', 'Zeta'], ['domain', 'unit'], ['kw', 'fury'], ['type', 'unit']]) {
      expect(optionSymbol(group, value), `${group} ${value}`).toBeNull();
    }
  });

  it('SYM-020: chips: one rune per domain in order, the type, Might, any rune for Power; Energy and the rest none', () => {
    expect(chipSymbols('domain=Fury', ['Fury'])).toEqual(['fury']);
    expect(chipSymbols('domain:fits', ['Mind', 'Zeta', 'Calm'])).toEqual(['mind', 'calm']);
    expect(chipSymbols('cat=gear')).toEqual(['gear']);
    expect(chipSymbols('might=2|3')).toEqual(['might']);
    expect(chipSymbols('power=7+')).toEqual(['any']);
    for (const key of ['energy=2|3', 'cat=token', 'cat=_unknown', 'domain=_none', 'type=unit', 'rules', 'price', 'ban', 'kw:all']) {
      expect(chipSymbols(key), key).toEqual([]);
    }
  });
});
