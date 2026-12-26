#!/usr/bin/env node
// Bookkeeping check that runs before the validator. No dependencies; read-only unless --fix-pins.
//   node brain/Agents/scripts/precheck.js [H-IDs...] [--base <ref>] [--root <path>] [--fix-pins]
// --fix-pins first writes every spec's live version into the `pins:` lines and the Spec Index version cells.
// FAIL = objectively wrong, fix it before /validate. WARN = fix it, or explain it in one line.
// Compares the working tree (committed or not) with the merge base of HEAD and origin/dev.
// Exit code: 0 no FAIL, 1 at least one FAIL, 2 the script could not run.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const args = process.argv.slice(2);
const opt = name => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const [, value] = args.splice(i, 2);
  if (!value) die(`${name} needs a value`);
  return value;
};
function die(message) { console.error(`precheck: ${message}`); process.exit(2); }

const fixPins = args.includes('--fix-pins');
if (fixPins) args.splice(args.indexOf('--fix-pins'), 1);
const rootArg = opt('--root');
const baseArg = opt('--base');
const unknown = args.filter(a => !/^H-\d+$/.test(a));
if (unknown.length) die(`unknown argument: ${unknown.join(' ')}`);
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });

let root, base;
try {
  root = git(rootArg || process.cwd(), 'rev-parse', '--show-toplevel').trim();
  base = baseArg ? git(root, 'rev-parse', '--verify', `${baseArg}^{commit}`).trim() : git(root, 'merge-base', 'HEAD', 'origin/dev').trim();
} catch (e) { die(`git: ${(e.stderr || e.message).toString().trim()}`); }

const findings = [];
const seen = new Set();
const add = (level, check, where, message) => {
  const key = [level, check, where, message].join('|');
  if (!seen.has(key)) { seen.add(key); findings.push({ level, check, where, message }); }
};
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const baseCache = new Map();
const readBase = f => {
  if (!baseCache.has(f)) {
    let text = '';
    try { text = git(root, 'show', `${base}:${f}`).replace(/\r\n/g, '\n'); } catch { /* new file */ }
    baseCache.set(f, text);
  }
  return baseCache.get(f);
};

// What changed: tracked changes against the base, plus untracked files.
const changed = new Map();
const diffNames = git(root, 'diff', '--name-status', '--no-renames', '-z', base).split('\0');
for (let i = 0; i + 1 < diffNames.length; i += 2) changed.set(diffNames[i + 1], diffNames[i]);
for (const f of git(root, 'ls-files', '--others', '--exclude-standard', '-z').split('\0')) if (f) changed.set(f, 'A');
const live = f => f.startsWith('brain/') && f.endsWith('.md') && !/^brain\/(Archive|Agents)\//.test(f);
const changedNotes = [...changed].filter(([f, s]) => live(f) && s !== 'D').map(([f]) => f);
const addedLines = new Map();
for (const f of changedNotes) {
  const before = new Set(readBase(f).split('\n'));
  addedLines.set(f, read(f).split('\n').map((text, i) => ({ text, n: i + 1 })).filter(l => l.text.trim() && !before.has(l.text)));
}

const walk = (dir, out = []) => {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return out;
  for (const e of fs.readdirSync(full, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.angular', 'test-results'].includes(e.name)) continue;
    const f = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(f, out); else out.push(f);
  }
  return out;
};
const brainFiles = walk('brain');

// Specs, their versions, and the pins that cite them.
const specOf = (file, text) => {
  const id = /^id:\s*(SPEC-[\w-]+)/m.exec(text)?.[1];
  const version = /^version:\s*"?([\d.]+)/m.exec(text)?.[1];
  const status = /^status:\s*(\w+)/m.exec(text)?.[1];
  return id && version ? { file, id, version, status, name: path.basename(file, '.md'), text } : null;
};
const loadSpecs = () => brainFiles.filter(f => /^brain\/02-Specs\/[^/]+\.md$/.test(f)).map(f => specOf(f, read(f))).filter(Boolean);
if (fixPins) {
  const versions = new Map(loadSpecs().map(s => [s.id, s.version]));
  const write = (file, edit) => {
    const before = fs.readFileSync(path.join(root, file), 'utf8');
    const after = edit(before);
    if (after === before) return;
    fs.writeFileSync(path.join(root, file), after);
    console.log(`FIXED | pins | ${path.basename(file, '.md')}`);
    if (!changed.has(file)) changed.set(file, 'M');
  };
  for (const s of loadSpecs()) if (!['superseded', 'withdrawn'].includes(s.status)) write(s.file, t => t.replace(/^pins:.*$/m, line => line.replace(/(SPEC-\d{3}(?:-NOTICE)?) [\d.]+\d/g, (all, id) => versions.has(id) ? `${id} ${versions.get(id)}` : all)));
  write('brain/02-Specs/Spec Index.md', t => t.replace(/^(\| (SPEC-[\w-]+) \|[^|]*(?:\\\|[^|]*)*\| )[\d.]+( \|)/gm, (all, head, id, tail) => versions.has(id) ? head + versions.get(id) + tail : all));
}
const specs = loadSpecs();
const byRef = new Map(specs.flatMap(s => [[s.id, s], [s.name, s]]));
const bumped = new Set(specs.filter(s => changed.has(s.file) && specOf(s.file, readBase(s.file))?.version !== s.version).map(s => s.id));
const retired = s => ['superseded', 'withdrawn'].includes(s.status);

// Every version written after a spec's name. Pins carry their history in brackets, so a spec counts as
// stale only when its live version is not among them.
const pinsIn = text => {
  const pins = new Map();
  for (const m of text.matchAll(/(?:\[\[([^\]|#]+)[^\]]*\]\]|(SPEC-\d{3}(?:-NOTICE)?))\s*(?:\(SPEC-\d{3}\)\s*)?v?(\d+\.\d+(?:\.\d+)*)/g)) {
    const spec = byRef.get(m[1] || m[2]);
    if (spec) pins.set(spec.id, [...(pins.get(spec.id) || []), m[3]]);
  }
  return pins;
};
const checkPins = (text, where, ownerChanged, alsoIn = '') => {
  const elsewhere = pinsIn(alsoIn);
  for (const [id, versions] of pinsIn(text)) {
    const spec = [...byRef.values()].find(s => s.id === id);
    if (retired(spec) || versions.includes(spec.version)) continue;
    const mine = (ownerChanged || bumped.has(id)) && !elsewhere.get(id)?.includes(spec.version);
    add(mine ? 'FAIL' : 'WARN', 'pins', where, `cites ${id} ${versions[0]}, live version is ${spec.version}${mine ? '' : elsewhere.has(id) ? ' (its pins: line is right)' : ' (already stale before this change)'}`);
  }
};
const dependsBlock = text => {
  const lines = text.split('\n');
  const start = lines.findIndex(l => /^(?:- )?\*\*Depends on/.test(l));
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && lines[end].trim() && !/^(#|- |\*\*)/.test(lines[end])) end++;
  return { text: lines.slice(start, end).join(' ').split('**Consumers')[0], line: start + 1 };
};
const balance = text => (text.match(/\(/g) || []).length - (text.match(/\)/g) || []).length;
for (const spec of specs) {
  if (retired(spec)) continue;
  const isChanged = changed.has(spec.file);
  const frontPins = /^pins:.*$/m.exec(spec.text);
  if (frontPins) checkPins(frontPins[0], `${spec.name} (pins:)`, isChanged);
  // "[[Name]] (pinned at 0.48 above)": prose that repeats a pin.
  spec.text.split('\n').forEach((line, i) => {
    if (/^- \d+\.\d+/.test(line)) return; // changelog entry
    for (const m of line.matchAll(/(?:\[\[([^\]|#]+)[^\]]*\]\]|(SPEC-\d{3}))\s*\(?pinned at v?(\d+(?:\.\d+)+)/g)) {
      const cited = byRef.get(m[1] || m[2]);
      if (cited && !retired(cited) && m[3] !== cited.version) add(isChanged || bumped.has(cited.id) ? 'FAIL' : 'WARN', 'pins', `${spec.name}:${i + 1}`, `says ${cited.id} is "pinned at ${m[3]}", live version is ${cited.version}`);
    }
  });
  const block = dependsBlock(spec.text);
  if (!block) continue;
  checkPins(block.text, `${spec.name}:${block.line} (Depends on)`, isChanged, frontPins?.[0]);
  if (isChanged && balance(block.text) !== 0) {
    const old = dependsBlock(readBase(spec.file));
    if (!old || balance(old.text) !== balance(block.text)) add('FAIL', 'docs', `${spec.name}:${block.line}`, 'unbalanced parentheses in Depends on');
  }
}

// Spec Index cells.
const indexFile = 'brain/02-Specs/Spec Index.md';
if (fs.existsSync(path.join(root, indexFile))) {
  const rows = read(indexFile).split('\n').filter(l => /^\| SPEC-/.test(l)).map(l => l.split('|').map(c => c.trim()));
  for (const spec of specs) {
    const row = rows.find(r => r[1] === spec.id);
    if (!row) { if (!spec.id.endsWith('-NOTICE')) add('FAIL', 'pins', 'Spec Index', `no row for ${spec.id}`); continue; }
    if (row[3] !== spec.version) add('FAIL', 'pins', 'Spec Index', `${spec.id} says ${row[3]}, the spec is ${spec.version}`);
    if (!retired(spec)) checkPins(row.slice(5).join('|'), `Spec Index ${spec.id} (Depends-on cell)`, false);
  }
}

// Handoff Board: "Current pins" blocks, and the rows for the IDs given.
const boardFile = 'brain/05-Handoffs/Handoff Board.md';
const boardRows = fs.existsSync(path.join(root, boardFile)) ? read(boardFile).split('\n').filter(l => /^\| H-\d+ /.test(l)) : [];
const cells = row => row.split('|').map(c => c.trim());
for (const row of boardRows) {
  const [, id, , , status] = cells(row);
  const at = row.search(/current pins/i);
  if (at >= 0 && status !== 'done') checkPins(row.slice(at), `Handoff Board ${id} (Current pins)`, false);
}

// Links written or edited by this change.
const targets = new Set(brainFiles.flatMap(f => [path.basename(f), path.basename(f, '.md'), f.slice(6), f.slice(6).replace(/\.md$/, '')]).map(t => t.toLowerCase()));
for (const [file, lines] of addedLines) {
  for (const { text, n } of lines) {
    for (const m of text.replace(/`[^`]*`/g, '').matchAll(/\[\[([^\]|#\\]+)/g)) {
      if (!targets.has(m[1].trim().toLowerCase())) add('FAIL', 'docs', `${path.basename(file)}:${n}`, `link to a missing note: [[${m[1].trim()}]]`);
    }
  }
}

// Quotes: a quote that almost matches one already in the brain was probably altered.
const quotesIn = text => [...text.matchAll(/(?<=^|[\s(:*])"(?=[\w*`'])([^"\n]{25,400})"|“([^”\n]{25,400})”/g)].map(m => m[1] || m[2]);
const plain = q => q.toLowerCase().replace(/[^a-z0-9]+/g, '');
const trimEnd = q => q.replace(/[\s.,;:…]+$/, '');
const distance = (a, b, max) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...row) > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
};
const newQuotes = [];
for (const [file, lines] of addedLines) {
  if (!/02-Specs|03-Decisions|05-Handoffs/.test(file)) continue;
  const old = new Set(quotesIn(readBase(file)));
  for (const { text, n } of lines) if (/\bRJ\b/.test(text)) for (const q of quotesIn(text)) if (!old.has(q) && !q.includes('default, proposed')) newQuotes.push({ q, where: `${path.basename(file)}:${n}` });
}
if (newQuotes.length) {
  const known = new Map();
  for (const f of git(root, 'grep', '-lE', '\\bRJ\\b', base, '--', 'brain/').split('\n').filter(Boolean)) {
    const file = f.slice(base.length + 1);
    if (!file.endsWith('.md')) continue;
    for (const line of readBase(file).split('\n')) if (/\bRJ\b/.test(line)) for (const q of quotesIn(line)) if (!known.has(q)) known.set(q, path.basename(file));
  }
  for (const { q, where } of newQuotes) {
    if (known.has(q)) continue;
    const p = plain(q);
    for (const [k, source] of known) {
      const kp = plain(k);
      if (Math.abs(kp.length - p.length) > 3 || trimEnd(k) === trimEnd(q) || (kp !== p && distance(p, kp, 3) > 3)) continue;
      add('WARN', 'over-claim', where, `quote differs slightly from ${source}: "${q.slice(0, 70)}" vs "${k.slice(0, 70)}"`);
      break;
    }
  }
}

// Past changelog entries must not be rewritten.
const changelog = text => (text.split(/\n(?=## )/).find(s => /^## Changelog/.test(s)) || '').split('\n').slice(1).filter(l => l.trim());
for (const spec of specs) {
  if (!changed.has(spec.file)) continue;
  const archived = brainFiles.find(f => f === `brain/Archive/Spec-Changelogs/${spec.name} changelog.md`);
  const now = new Set([...changelog(spec.text), ...(archived ? read(archived).split('\n') : [])]);
  const lost = changelog(readBase(spec.file)).filter(l => !now.has(l));
  if (lost.length) add('WARN', 'docs', spec.name, `${lost.length} past changelog line(s) changed or removed: ${lost[0].slice(0, 80)}`);
}

// API Contracts: one new version number per change.
const contracts = 'brain/05-Services/API Contracts.md';
if (changed.has(contracts) && changed.get(contracts) !== 'D') {
  const version = t => /^version:\s*"?([\d.]+)/m.exec(t)?.[1];
  const now = version(read(contracts)), was = version(readBase(contracts));
  if (now === was) add('WARN', 'docs', 'API Contracts', `changed, but the version is still ${now}`);
  else if (!changelog(read(contracts)).some(l => l.includes(now))) add('FAIL', 'docs', 'API Contracts', `version ${now} has no changelog entry`);
}

// Test names: requirement IDs the items name, and requirements or ACs this change adds.
const builderRows = args.map(id => boardRows.find(r => cells(r)[1] === id)).filter(r => r && cells(r)[3] === 'builder');
for (const id of args) if (!boardRows.some(r => cells(r)[1] === id)) add('WARN', 'scope', id, 'no row on the live Handoff Board, so its test names were not checked');
const codeChanged = [...changed.keys()].some(f => /^(web|services|functions|shared)\//.test(f));
if (builderRows.length || codeChanged) {
  const tests = ['web/src', 'web/e2e', 'web/rules-tests', 'services', 'functions', 'shared'].flatMap(d => walk(d)).filter(f => /\.(spec|test|e2e|emu)\.m?ts$/.test(f)).map(f => {
    const text = read(f);
    const list = [...text.matchAll(/\b(?:it|test|describe)(?:\.\w+)*\s*(?:\([^()]*\)\s*)?\(\s*(['"`])([\s\S]*?)(?<!\\)\1/g)].map(m => ({
      title: m[2], group: /^(?:test\.)?describe\b/.test(m[0]), indent: m.index - text.lastIndexOf('\n', m.index) - 1,
    }));
    return { text, list };
  });
  const titles = tests.flatMap(t => t.list.map(l => l.title)).join('\n');
  // Expand shorthand in titles: "CARD-012/013" and "SCAN-040 to SCAN-043".
  const expand = text => {
    const ids = new Set(text.match(/\b[A-Z]{2,6}-\d{2,3}[a-z]?\b/g) || []);
    for (const m of text.matchAll(/\b([A-Z]{2,6})-(\d{2,3})((?:\/\d{2,3})+)/g)) for (const n of m[3].split('/').filter(Boolean)) ids.add(`${m[1]}-${n}`);
    for (const m of text.matchAll(/\b([A-Z]{2,6})-(\d{2,3})\s*(?:to|…|–)\s*(?:\1-)?(\d{2,3})\b/g)) for (let n = +m[2]; n <= +m[3] && n - m[2] < 60; n++) ids.add(`${m[1]}-${String(n).padStart(m[2].length, '0')}`);
    return ids;
  };
  const tested = expand(titles);
  // Several specs have an AC 38, so each AC number in a title belongs to a spec (H-1907): the one written right before it
  // ("SPEC-020 AC 45, AC 46"), else every spec the title names (SCAN-004 names SPEC-020), else those of the describe
  // around it, else those of the file's opening comment.
  const prefixes = new Map(specs.flatMap(s => [...s.text.matchAll(/^\| \**([A-Z]{2,6})-\d{2,3}[a-z]?\** \|/gm)].map(m => [m[1], s.id])));
  const specsIn = text => new Set([...text.matchAll(/\bSPEC-\d{3}\b|\b([A-Z]{2,6})-\d{2,3}/g)].map(m => m[0].startsWith('SPEC-') ? m[0] : prefixes.get(m[1])).filter(Boolean));
  const testedAcs = new Set();
  for (const { text, list } of tests) {
    const header = specsIn(/^\s*((?:\/\*[\s\S]*?\*\/\s*|\/\/.*\n\s*)+)/.exec(text)?.[1] || '');
    const groups = [];
    for (const { title, group, indent } of list) {
      while (groups.length && groups[groups.length - 1].indent >= indent) groups.pop();
      const named = specsIn(title);
      const around = named.size ? named : groups[groups.length - 1]?.owners || header;
      for (const m of title.matchAll(/(?:\b(SPEC-\d{3})(?: v?\d+(?:\.\d+)+)?[ :,]+)?(\bACs? \d+[a-z]?(?:(?:, and |, | and | to |…|–| ?\/ ?)(?:ACs? )?\d+[a-z]?\b)*)/g)) {
        const numbers = new Set(m[2].match(/\d+[a-z]?/g));
        for (const r of m[2].matchAll(/(\d+)(?: to (?:ACs? )?|…|–)(\d+)/g)) for (let n = +r[1]; n <= +r[2] && n - r[1] < 60; n++) numbers.add(String(n));
        for (const id of m[1] ? [m[1]] : around) for (const n of numbers) testedAcs.add(`${id} ${n}`);
      }
      if (group) groups.push({ indent, owners: around });
    }
  }
  const must = new Map(specs.filter(s => !retired(s)).flatMap(s => [...s.text.matchAll(/^\| \**([A-Z]{2,6}-\d{2,3}[a-z]?)\** \| \**MUST/gm)].map(m => [m[1], s])));
  for (const row of builderRows) {
    const c = cells(row);
    for (const id of expand(c.slice(7).join(' '))) if (must.has(id) && !tested.has(id)) add('WARN', 'traceability', c[1], `names ${id}, but no test title does`);
  }
  if (codeChanged) for (const spec of specs) {
    if (!changed.has(spec.file) || retired(spec)) continue;
    const before = readBase(spec.file);
    for (const [id, s] of must) if (s === spec && !before.includes(`| ${id} |`) && !before.includes(`**${id}**`) && !tested.has(id)) add('WARN', 'traceability', spec.name, `new MUST ${id} has no test title`);
    const acs = t => new Set([...(t.split(/\n(?=## )/).find(s => /^## Acceptance/.test(s)) || '').matchAll(/^(\d+[a-z]?)\. /gm)].map(m => m[1]));
    const old = acs(before);
    for (const n of acs(spec.text)) if (!old.has(n) && !testedAcs.has(`${spec.id} ${n}`)) add('WARN', 'traceability', spec.name, `new AC ${n} has no test title`);
  }
}

// Evidence pictures a local browser run rewrote.
const pngs = [...changed].filter(([f, s]) => s === 'M' && /^brain\/.*\.(png|jpe?g)$/.test(f)).map(([f]) => f);
if (pngs.length) add('WARN', 'docs', 'evidence images', `${pngs.length} existing picture(s) rewritten, restore them unless intended: ${pngs.slice(0, 3).join(', ')}`);

const count = level => findings.filter(f => f.level === level).length;
for (const level of ['FAIL', 'WARN']) for (const f of findings.filter(x => x.level === level)) console.log(`${f.level} | ${f.check} | ${f.where} | ${f.message}`);
if (bumped.size) {
  // A new version can make a consumer's text wrong even when its pin is right.
  for (const id of bumped) {
    const users = specs.filter(s => !retired(s) && s.id !== id && pinsIn(/^pins:.*$/m.exec(s.text)?.[0] || '').has(id)).map(s => s.name);
    if (users.length) console.log(`CHECK | consumers | ${id} was bumped | reread what these specs say about the changed requirements: ${users.join(', ')}`);
  }
}
console.log(`PRECHECK ${count('FAIL') ? 'FAIL' : 'PASS'}: ${count('FAIL')} fail, ${count('WARN')} warn (${changed.size} files changed since ${base.slice(0, 8)})`);
process.exitCode = count('FAIL') ? 1 : 0;
