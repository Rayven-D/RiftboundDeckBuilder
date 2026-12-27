import type { CardSymbolSet } from './card-symbols';
import { energyCircle } from './energy-circle';
import type { RuneSymbol, SingleSymbol, SymbolArt } from './symbol-art.types';

/** Made-up shapes for tests (SYM-036): blocks and triangles, never real art. Each has its own size and color; Unit is narrow and Spell wide, as in the real art. */
const square = (size: number): SingleSymbol => ({ viewBox: `0 0 ${size} ${size}`, paths: [{ d: `M0 0H${size}V${size}H0Z` }] });
const block = (width: number): SingleSymbol => ({ viewBox: `0 0 ${width} 20`, paths: [{ d: `M0 0H${width}V20H0Z` }] });
const triangle = (width: number): SingleSymbol => ({ viewBox: `0 0 ${width} 20`, paths: [{ d: `M${width / 2} 0L${width} 20H0Z` }] });
const rune = (disc: string): RuneSymbol => ({ disc, mark: [{ d: 'M12 6L18 18H6Z' }], markBox: '6 6 12 12' });

export const TEST_ART: SymbolArt = {
  fury: rune('#110000'),
  calm: rune('#001100'),
  mind: rune('#000011'),
  body: rune('#111100'),
  chaos: rune('#110011'),
  order: rune('#001111'),
  any: {
    viewBox: '0 0 20 20',
    stops: ['#aa0000', '#aa5500', '#aaaa00', '#00aa00', '#0000aa'].map((color, i) => ({ offset: i / 4, color })),
    vectors: [
      { x1: 0, y1: 0, x2: 20, y2: 0 },
      { x1: 0, y1: 20, x2: 20, y2: 20 },
    ],
    paths: [
      { d: 'M0 0H20V9H0Z', vector: 0 },
      { d: 'M0 11H20V20H0Z', vector: 1 },
    ],
  },
  legend: square(10),
  champion: square(12),
  unit: block(14),
  spell: block(22),
  gear: square(18),
  rune: square(20),
  battlefield: square(22),
  might: triangle(16),
  exhaust: triangle(22),
};

/** What `CARD_SYMBOLS` holds with the switch on, with the made-up shapes. */
export const TEST_SYMBOLS: CardSymbolSet = { art: TEST_ART, energy: energyCircle };
