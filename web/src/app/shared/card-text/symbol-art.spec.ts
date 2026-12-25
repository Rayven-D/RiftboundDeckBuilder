/** SPEC-022 SYM-026 on the real art file (H-1792): the browser tests use made-up shapes, which always fill their box. */
import { SYMBOL_ART } from './symbol-art';
import type { SymbolPath } from './symbol-art.types';

/** Numbers per command. */
const SIZES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4 };

/** The visible edges of paths of M, L, H, V, C, Q and Z commands, absolute or relative. */
function edges(paths: readonly SymbolPath[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const { d } of paths) {
    let [x, y, startX, startY] = [0, 0, 0, 0];
    for (const [, letter, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const command = letter.toUpperCase();
      if (command === 'Z') {
        [x, y] = [startX, startY];
        continue;
      }
      const size = SIZES[command];
      if (!size) throw new Error(`unknown path command ${letter}`);
      const numbers = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
      for (let i = 0; i < numbers.length; i += size) {
        const [dx, dy] = letter === command ? [0, 0] : [x, y];
        const v = numbers.slice(i, i + size);
        // The points of the curve, from where the pen is.
        const points =
          command === 'H' ? [[v[0] + dx, y]] : command === 'V' ? [[x, v[0] + dy]] : v.flatMap((n, j) => (j % 2 ? [] : [[n + dx, v[j + 1] + dy]]));
        for (let step = 1; step <= 50; step++) {
          let line = [[x, y], ...points];
          while (line.length > 1) line = line.slice(1).map((p, j) => p.map((n, axis) => line[j][axis] + ((n - line[j][axis]) * step) / 50));
          xs.push(line[0][0]);
          ys.push(line[0][1]);
        }
        [x, y] = points[points.length - 1];
        if (command === 'M' && i === 0) {
          [startX, startY] = [x, y];
          // Moving the pen draws nothing.
          xs.splice(-50, 50, x);
          ys.splice(-50, 50, y);
        }
      }
    }
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe('SPEC-022 the real art (H-1792)', () => {
  it.each(Object.entries(SYMBOL_ART))('SYM-026: the box of %s fits its visible edges, so it is as high as the symbols beside it', (_, symbol) => {
    const { paths, box } = 'mark' in symbol ? { paths: symbol.mark, box: symbol.markBox } : { paths: symbol.paths, box: symbol.viewBox };
    const [left, top, width, height] = box.split(' ').map(Number);
    const e = edges(paths);
    // At most 1% of the height is empty or cut off on any side: 0.3 px at 200% text.
    for (const gap of [e.left - left, e.top - top, left + width - e.right, top + height - e.bottom]) {
      expect(Math.abs(gap) / height).toBeLessThanOrEqual(0.01);
    }
  });
});
