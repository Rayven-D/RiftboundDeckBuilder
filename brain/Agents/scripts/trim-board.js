// Usage: node trim-board.js <repoRoot> <date>
// Moves `done` rows from the board's Open table and every Done-section row into
// brain/Archive/Board/Completed Items Handoff Board.md (appended, never deleted).
const fs = require('fs');
const path = require('path');
const [root, date] = process.argv.slice(2);
const boardPath = path.join(root, 'brain/05-Handoffs/Handoff Board.md');
const archPath = path.join(root, 'brain/Archive/Board/Completed Items Handoff Board.md');

const text = fs.readFileSync(boardPath, 'utf8');
const eol = text.includes('\r\n') ? '\r\n' : '\n';
const lines = text.split(/\r?\n/);
const openIdx = lines.findIndex(l => l.startsWith('## Open'));
const doneIdx = lines.findIndex(l => l.startsWith('## Done'));
if (openIdx < 0 || doneIdx < 0) throw new Error('sections not found');

const status = l => (l.split('|')[4] || '').trim();
const isRow = l => /^\| H-\d+/.test(l);

const keep = [], movedOpen = [];
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  if (i > openIdx && i < doneIdx && isRow(l) && status(l) === 'done') movedOpen.push(l);
  else if (i <= doneIdx) keep.push(l);
}
const doneRows = lines.slice(doneIdx + 1).filter(isRow);
const afterDone = lines.slice(doneIdx + 1).filter(l => !isRow(l) && !/^\|/.test(l) && !/^Latest 10 only/.test(l) && !/^Finished items live in/.test(l));

const out = [
  ...keep,
  'Finished items live in [[Completed Items Handoff Board]] (archived; full rows, each move appended under its date). The board holds open items only: every run moves `done` rows there.',
  ...afterDone.filter(l => l.trim() !== ''),
  '',
];
// Strip column-alignment padding: one aligned 5 KB row once padded every row (2026-12-01, 31 KB -> 175 KB).
const compact = l => {
  if (!/^\|/.test(l)) return l;
  const cells = l.split('|').slice(1, -1).map(c => c.trim());
  const sep = cells.every(c => /^:?-+:?$/.test(c));
  return '| ' + cells.map(c => (sep ? '---' : c)).join(' | ') + ' |';
};
fs.writeFileSync(boardPath, out.map(compact).join(eol));

const openHeader = '| ID | Pri | Owner | Status | Depends | From | Request | Accept | Tries | Link |';
const openSep = '|---|---|---|---|---|---|---|---|---|---|';
const doneHeader = '| ID | Owner | Request | Result |';
const doneSep = '|---|---|---|---|';
let arch;
if (fs.existsSync(archPath)) {
  arch = fs.readFileSync(archPath, 'utf8').replace(/\r?\n$/, '');
} else {
  arch = ['---', 'tags: [archive, handoffs]', 'archived: true', `archived_on: ${date}`,
    'reason: finished Handoff Board items, moved off the live board to keep it light', '---',
    '# Completed Items Handoff Board (archived)', '',
    'Every `done` item from [[Handoff Board]], moved here whole. Search by ID. Older summaries: [[Board Done 2026-11-24]], [[Board Done 2026-11-23]].'].join('\n');
}
const parts = [arch, '', `## Moved ${date}`];
if (movedOpen.length) parts.push('', openHeader, openSep, ...movedOpen);
if (doneRows.length) parts.push('', 'From the Done summary table:', '', doneHeader, doneSep, ...doneRows);
parts.push('');
fs.writeFileSync(archPath, parts.join('\n'));
console.log(`moved ${movedOpen.length} open-table done rows, ${doneRows.length} Done-section rows`);
