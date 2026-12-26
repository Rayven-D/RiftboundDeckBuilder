// H-1745: prints failed Playwright traces as text (actions, times, console, events, the page's last DOM), never pictures.
// The repo is public and screenshots show card art. usage: node trace-text.mjs <folder with trace.zip files>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename, dirname } from 'node:path';

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const root = process.argv[2];
const zips = existsSync(root) ? walk(root).filter((f) => basename(f) === 'trace.zip') : [];
console.log(`${zips.length} failed trace(s)`);
const short = (v, n = 220) => (typeof v === 'string' ? v : (JSON.stringify(v) ?? '')).replace(/data:[^"')\s]{40,}/g, 'data:…').replace(/\s+/g, ' ').slice(0, n);

/** A frame snapshot as an outline: tag, a few attributes, text. References to older snapshots are resolved. */
function outline(snaps, last) {
  const nodesOf = (s) => {
    if (s.nodes) return s.nodes;
    const out = [];
    const visit = (n) => {
      if (Array.isArray(n) && typeof n[0] === 'string') {
        for (let i = 2; i < n.length; i++) visit(n[i]);
        out.push(n);
      } else if (typeof n === 'string') out.push(n);
    };
    visit(s.html);
    return (s.nodes = out);
  };
  const lines = [];
  const print = (n, at, depth) => {
    if (typeof n === 'string') {
      if (n.trim()) lines.push('  '.repeat(depth) + JSON.stringify(short(n, 90)));
      return;
    }
    if (Array.isArray(n) && Array.isArray(n[0])) {
      const [back, id] = n[0];
      const from = at - back;
      if (snaps[from]) print(nodesOf(snaps[from])[id] ?? '', from, depth);
      return;
    }
    if (!Array.isArray(n) || typeof n[0] !== 'string' || /^(STYLE|SCRIPT|LINK|META|HEAD|svg|path|template)$/i.test(n[0])) return;
    const keep = Object.entries(n[1] ?? {}).filter(([k]) => /^(id|class|role|style|open|hidden|inert|aria-(label|hidden|modal|busy)|__playwright_(scroll|value|checked)\w*)$/i.test(k));
    lines.push('  '.repeat(depth) + n[0].toLowerCase() + keep.map(([k, v]) => ` ${k}="${short(v, 110)}"`).join(''));
    for (let i = 2; i < n.length; i++) print(n[i], at, depth + 1);
  };
  print(last.html, snaps.indexOf(last), 0);
  return lines;
}

for (const zip of zips) {
  const dir = mkdtempSync(join(tmpdir(), 'trace-'));
  execFileSync('unzip', ['-qq', '-o', zip, '*.trace', '-d', dir]);
  console.log(`\n######## TRACE ${basename(dirname(zip))}`);
  for (const file of walk(dir).filter((f) => f.endsWith('.trace')).sort()) {
    const events = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const t0 = events.find((e) => e.type === 'context-options')?.monotonicTime ?? 0;
    const at = (t) => (t === undefined ? '' : (t - t0).toFixed(0).padStart(7) + ' ms');
    console.log(`\n== ${basename(file)}`);
    const ends = new Map(events.filter((e) => e.type === 'after').map((e) => [e.callId, e]));
    for (const e of events) {
      if (e.type === 'before') {
        if (/^Route\.|^Route$/.test(`${e.class}.${e.method}`)) continue;
        const end = ends.get(e.callId);
        console.log(`${at(e.startTime)} ${e.title ?? `${e.class}.${e.method}`} ${short(e.params)} (${end ? (end.endTime - e.startTime).toFixed(0) + ' ms' : 'not ended'})${end?.error ? ' ERROR ' + short(end.error.message, 500) : ''}`);
      } else if (e.type === 'input' && e.point) console.log(`        pressed at x=${Math.round(e.point.x)} y=${Math.round(e.point.y)}`);
      else if (e.type === 'console') console.log(`${at(e.time)} console.${e.messageType} ${short(e.text, 400)}`);
      else if (e.type === 'event') console.log(`${at(e.time)} event ${e.class}.${e.method} ${short(e.params, 300)}`);
      else if (e.type === 'error') console.log(`error ${short(e.message, 600)}`);
    }
    const byFrame = new Map();
    for (const e of events) if (e.type === 'frame-snapshot') byFrame.set(e.snapshot.frameId, [...(byFrame.get(e.snapshot.frameId) ?? []), e.snapshot]);
    for (const snaps of byFrame.values()) {
      console.log('\n-- the open sheet or dialog in each snapshot, when it changes');
      let before = '';
      for (const s of snaps) {
        const now = outline(snaps, s).filter((l) => /cdk-overlay-pane|mat-dialog-container|dialog-sheet|dialog__surface/.test(l)).map((l) => l.trim()).join('\n             ');
        if (now !== before) console.log(`${at(s.timestamp)} ${s.snapshotName ?? ''} ${now || '(none)'}`);
        before = now;
      }
      const last = snaps.at(-1);
      const lines = outline(snaps, last);
      // The dialog and what surrounds it matter; the page behind it is cut.
      const i = lines.findIndex((l) => /cdk-overlay-container/.test(l));
      console.log(`\n-- last DOM, ${last.snapshotName ?? ''} at ${at(last.timestamp)}, viewport ${short(last.viewport)}, ${lines.length} lines${i >= 0 ? ', from the overlay container on' : ''}`);
      console.log(lines.slice(Math.max(0, i), Math.max(0, i) + 250).join('\n'));
    }
  }
}
