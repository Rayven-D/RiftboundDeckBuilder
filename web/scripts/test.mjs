#!/usr/bin/env node
// `npm test` (H-1735): the unit tests, then the speed tests (*.timing.spec.ts, angular.json test configuration `timing`).
// `ng test` alone leaves the speed tests out: in one worker with many other spec files they run several times slower.
//   npm test                          -> both parts, once; fails if either fails
//   npm test -- --include=<file>      -> only that, as `ng test` (also --filter, --configuration, --watch and the like)
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ng = createRequire(import.meta.url).resolve('@angular/cli/bin/ng.js');

function ngTest(args, env = {}) {
  const r = spawnSync(process.execPath, [ng, 'test', ...args], { cwd: webDir, stdio: 'inherit', env: { ...process.env, ...env } });
  return r.status ?? 1;
}

const args = process.argv.slice(2).filter((a) => a !== '--watch=false' && a !== '--no-watch');
const ownRun = args.some((a) => /^(-c|--(include|exclude|filter|configuration|watch|ui|debug|list-tests))(=|$)/.test(a));
if (ownRun) {
  const watch = args.some((a) => /^--(watch|ui|debug)(=|$)/.test(a));
  process.exit(ngTest(watch ? args : ['--watch=false', ...args]));
}

console.log('test: unit tests');
const unit = ngTest(['--watch=false', ...args]);
console.log('test: speed tests (*.timing.spec.ts)');
// One worker: the two files don't slow each other either.
const timing = ngTest(['--configuration', 'timing', '--watch=false', ...args], { VITEST_MAX_WORKERS: '1' });
console.log(`test: unit tests ${unit === 0 ? 'passed' : 'FAILED'}, speed tests ${timing === 0 ? 'passed' : 'FAILED'}`);
process.exit(unit || timing);
