#!/usr/bin/env node
// Keeps the tracked copies in brain/Agents/ and the live files in .claude/ the same (.claude/ is not in git).
//   node brain/Agents/scripts/sync-agents.js --check            list differences, change nothing (exit 1 if any)
//   node brain/Agents/scripts/sync-agents.js --save             live -> tracked, after editing .claude/
//   node brain/Agents/scripts/sync-agents.js --install          tracked -> live, on a new PC; adds missing files only
//   node brain/Agents/scripts/sync-agents.js --install --force  also overwrites live files that differ
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../../..');
const live = path.join(root, '.claude');
const tracked = path.join(root, 'brain/Agents');
const SKILLS = ['brain-curator', 'brain-upkeep', 'move-computer', 'orchestrator', 'release', 'ui-sweep', 'validate'];

const list = (dir, prefix = '') => !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? list(path.join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`]);
// [path under .claude, path under brain/Agents]; agents sit at the top of brain/Agents, as they always have.
const pairs = new Map();
const add = (l, t) => pairs.set(l, t);
for (const f of new Set([...list(path.join(live, 'agents')), ...list(tracked).filter(f => /^[^/]+\.md$/.test(f) && f !== 'README.md')])) add(`agents/${f}`, f);
for (const dir of ['commands', ...SKILLS.map(s => `skills/${s}`)]) for (const f of new Set([...list(path.join(live, dir)), ...list(path.join(tracked, dir))])) add(`${dir}/${f}`, `${dir}/${f}`);
add('scripts/trim-board.js', 'scripts/trim-board.js');

const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null;
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
const mode = ['--check', '--save', '--install'].filter(m => process.argv.includes(m));
if (mode.length !== 1) { console.error('use exactly one of --check, --save, --install'); process.exit(2); }

let open = 0;
for (const [l, t] of pairs) {
  const a = path.join(live, l), b = path.join(tracked, t);
  const inLive = read(a), inTracked = read(b);
  if (inLive === inTracked) continue;
  const state = inLive === null ? 'only in brain/Agents' : inTracked === null ? 'only in .claude' : 'differs';
  if (mode[0] === '--save' && inLive !== null) { copy(a, b); console.log(`saved ${t}`); }
  else if (mode[0] === '--install' && inTracked !== null && (inLive === null || process.argv.includes('--force'))) { copy(b, a); console.log(`installed ${l}`); }
  else { open++; console.log(`${state}: ${l}`); }
}
console.log(open ? `${open} file(s) not in sync` : 'in sync');
process.exitCode = open ? 1 : 0;
