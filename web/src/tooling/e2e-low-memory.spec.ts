// H-1845: the pure parts of `npm run e2e:emulators:low-memory`.
import packageJson from '../../package.json';
import { javaMajor, memoryWatch, ownProcesses, pickFiles } from '../../scripts/e2e-low-memory.mjs';

describe('H-1845 e2e:emulators:low-memory', () => {
  it('is an npm script', () => {
    expect(packageJson.scripts['e2e:emulators:low-memory']).toBe('node scripts/e2e-low-memory.mjs');
  });

  it('takes a test name with or without .emu.ts, and reports a name that matches no file', () => {
    const available = ['a-b.emu.ts', 'c.emu.ts'];
    expect(pickFiles(['a-b', 'c.emu.ts'], available)).toEqual({ files: available, unknown: [] });
    expect(pickFiles(['c', 'c.emu.ts'], available)).toEqual({ files: ['c.emu.ts'], unknown: [] });
    for (const bad of ['a', '', '../c', 'c & calc', 'c.e2e.ts']) {
      expect(pickFiles([bad], available)).toEqual({ files: [], unknown: [bad] });
    }
  });

  it('reads the Java version', () => {
    expect(javaMajor('openjdk version "21.0.13.1" 2026-11-17 LTS')).toBe(21);
    expect(javaMajor('openjdk version "25" 2025-09-16')).toBe(25);
    expect(javaMajor('java version "1.8.0_391"')).toBe(8);
    expect(javaMajor('')).toBe(0);
  });

  it('stops only after the memory was under the limit for the whole time in a row', () => {
    const tooLow = memoryWatch(100, 20_000);
    expect(tooLow(99, 0)).toBe(false);
    expect(tooLow(99, 19_999)).toBe(false);
    expect(tooLow(100, 20_000)).toBe(false); // enough again: starts over
    expect(tooLow(99, 21_000)).toBe(false);
    expect(tooLow(99, 40_999)).toBe(false);
    expect(tooLow(99, 41_000)).toBe(true);
  });

  it('counts as its own only what descends from a process it started, also when the parent has ended', () => {
    const known = new Map([[10, 100], [20, 100]]); // 10 has ended; pid 20 now belongs to another program
    const pids = ownProcesses(
      [
        { pid: 12, ppid: 11, start: 120 },
        { pid: 11, ppid: 10, start: 110 },
        { pid: 13, ppid: 10, start: 90 }, // older than its "parent": pid 10 was someone else's then
        { pid: 20, ppid: 1, start: 300 },
        { pid: 21, ppid: 20, start: 310 },
        { pid: 30, ppid: 1, start: 50 },
      ],
      known,
    ).map((p) => p.pid);
    expect(pids).toEqual([12, 11]);
  });
});
