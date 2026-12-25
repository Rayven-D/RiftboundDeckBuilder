import type { RuneSymbol, SingleSymbol, SymbolArt } from './symbol-art.types';

/**
 * PLACEHOLDER: made-up squares and triangles, shown only if the switch (symbol-switch.ts) is turned on before the real
 * file is generated over this one. Loaded on demand (card-symbols.ts): never import it statically.
 */
const triangle: SingleSymbol = { viewBox: '0 0 20 20', paths: [{ d: 'M10 0L20 20H0Z' }] };
const rune = (disc: string): RuneSymbol => ({ disc, mark: [{ d: 'M7 7H17V17H7Z' }], markBox: '7 7 10 10' });

export const SYMBOL_ART: SymbolArt = {
  fury: rune('#803030'),
  calm: rune('#308030'),
  mind: rune('#303080'),
  body: rune('#805030'),
  chaos: rune('#603080'),
  order: rune('#707030'),
  any: {
    viewBox: '0 0 20 20',
    stops: [
      { offset: 0, color: '#803030' },
      { offset: 0.25, color: '#805030' },
      { offset: 0.5, color: '#707030' },
      { offset: 0.75, color: '#308030' },
      { offset: 1, color: '#303080' },
    ],
    vectors: [
      { x1: 0, y1: 0, x2: 20, y2: 0 },
      { x1: 0, y1: 20, x2: 20, y2: 20 },
    ],
    paths: [
      { d: 'M0 0H20V9H0Z', vector: 0 },
      { d: 'M0 11H20V20H0Z', vector: 1 },
    ],
  },
  legend: triangle,
  champion: triangle,
  unit: triangle,
  spell: triangle,
  gear: triangle,
  rune: triangle,
  battlefield: triangle,
  might: triangle,
  exhaust: triangle,
};
