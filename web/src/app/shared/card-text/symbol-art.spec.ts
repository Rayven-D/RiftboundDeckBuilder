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

/**
 * Drawn height inside a tag, as a part of the energy circle's (SYM-026). RJ chose this for Order and Body, 2026-12-24:
 * "smaller than the number"; Fury and the numbers are default, proposed. The others are as high as the circle.
 */
const LOWER: Record<string, number> = { fury: 0.941, body: 0.818, order: 0.756 };

describe('SPEC-022 the real art (H-1792)', () => {
  it.each(Object.entries(SYMBOL_ART))('SYM-026: %s has its intended height, centered, and fills the width of its box', (name, symbol) => {
    const { paths, box } = 'mark' in symbol ? { paths: symbol.mark, box: symbol.markBox } : { paths: symbol.paths, box: symbol.viewBox };
    const [left, top, width, height] = box.split(' ').map(Number);
    const e = edges(paths);
    // Off by at most 1% of the height: 0.15 px in a tag at 14 px text.
    const near = (a: number, b: number, what: string) => expect(Math.abs(a - b) / height, what).toBeLessThanOrEqual(0.01);
    near(e.bottom - e.top, (LOWER[name] ?? 1) * height, 'height');
    near((e.top + e.bottom) / 2, top + height / 2, 'middle');
    near(e.left, left, 'left');
    near(e.right, left + width, 'right');
  });
});
