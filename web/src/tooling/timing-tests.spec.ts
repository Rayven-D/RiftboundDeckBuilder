/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';

// ng test runs from web/, so the paths are relative to the package root.
const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

describe('H-1735: the speed tests run apart from the unit tests, and `npm test` runs both', () => {
  it('the normal run leaves *.timing.spec.ts out; the `timing` configuration runs only those, each in its own worker', () => {
    const test = json('angular.json').projects.web.architect.test;
    expect(test.options.exclude).toEqual(['**/*.timing.spec.ts']);
    expect(test.configurations.timing).toEqual({ include: ['**/*.timing.spec.ts'], exclude: [], isolate: true });
  });

  it('`npm test` starts both parts and fails when either fails', () => {
    expect(json('package.json').scripts.test).toBe('node scripts/test.mjs');
    const script = readFileSync('scripts/test.mjs', 'utf8');
    expect(script).toContain("'--configuration', 'timing'");
    expect(script).toContain('process.exit(unit || timing)');
  });

  it('WISH-095 and COPY-107 are in timing files', () => {
    const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.timing.spec.ts'));
    const text = files.map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');
    for (const id of ['WISH-095', 'COPY-107']) expect(text).toMatch(new RegExp(`it\\('${id}`));
  });
});
