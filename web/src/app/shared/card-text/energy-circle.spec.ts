/** SPEC-022 SYM-026 (H-1792): the number is centered in the energy circle by its visible edges. */
import { energyCircle } from './energy-circle';

/** The visible edges of a path of absolute M, L, Q and Z commands. */
function edges(d: string) {
  const xs: number[] = [];
  const ys: number[] = [];
  let [cx, cy] = [0, 0];
  for (const [, command, rest] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const v = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    if (command === 'Z') continue;
    const [qx, qy, x, y] = command === 'Q' ? v : [cx, cy, ...v];
    for (let t = 0; t <= 1; t += command === 'Q' ? 0.05 : 1) {
      const u = 1 - t;
      xs.push(command === 'Q' ? u * u * cx + 2 * u * t * qx + t * t * x : x);
      ys.push(command === 'Q' ? u * u * cy + 2 * u * t * qy + t * t * y : y);
    }
    xs.push(x);
    ys.push(y);
    [cx, cy] = [x, y];
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe('SPEC-022 energy circle (H-1792)', () => {
  it('A17 / SYM-026: 0 to 99 are centered both ways; one digit is 13 high, two are at most 15.4 wide', () => {
    for (let n = 0; n < 100; n++) {
      const e = edges(energyCircle(n).number);
      expect((e.left + e.right) / 2, `${n} across`).toBeCloseTo(12, 1);
      expect((e.top + e.bottom) / 2, `${n} down`).toBeCloseTo(12, 1);
      expect(e.bottom - e.top, `${n} height`).toBeLessThanOrEqual(13.01);
      if (n < 10) expect(e.bottom - e.top, `${n} height`).toBeCloseTo(13, 1);
      else expect(e.right - e.left, `${n} width`).toBeLessThanOrEqual(15.41);
      expect(Math.max((e.bottom - e.top) / 13, (e.right - e.left) / 15.4), `${n} as large as fits`).toBeCloseTo(1, 1);
    }
  });

  it('SYM-026: every number has its own drawing', () => {
    expect(new Set(Array.from({ length: 100 }, (_, n) => energyCircle(n).number)).size).toBe(100);
  });

  it('SYM-026: the circle has the same size for every number, with the number cut out', () => {
    const circle = (n: number) => {
      const { cut, number } = energyCircle(n);
      expect(cut.endsWith(number)).toBe(true);
      return cut.slice(0, -number.length);
    };
    expect(circle(12)).toBe(circle(1));
    expect(circle(1)).toBe('M12 0A12 12 0 1 1 12 24A12 12 0 1 1 12 0Z');
  });
});
