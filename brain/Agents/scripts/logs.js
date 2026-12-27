// Watches a folder's *.txt/*.log test logs: new failures, run ends, and a stall. Usage: node logs.js <dir> [stallMin]
const fs = require('fs'), path = require('path');
const dir = process.argv[2], stallMs = (Number(process.argv[3]) || 12) * 60000;
const pos = new Map();
const re = /^\s*(x|✘)\s+\d+|^\s*\d+ (failed|flaky|passed|did not run)\b|^\s*(Tests|Test Files)\s+.*(passed|failed)|^(==|DONE|warm-up:)|ENOSPC|out of memory|ECONNREFUSED|Cannot find|npm error|error TS\d+|exceeded maximum budget|\[ERROR\]/i;
let lastWrite = Date.now(), stalled = false, first = true;
function scan() {
  let files;
  try { files = fs.readdirSync(dir).filter(f => /\.(txt|log)$/.test(f)); } catch (e) { return console.log('LOG FOLDER UNREADABLE: ' + e.code); }
  for (const f of files) {
    try {
      const p = path.join(dir, f), size = fs.statSync(p).size;
      if (first) { pos.set(f, size); continue; }
      let from = pos.get(f) || 0;
      if (size === from) continue;
      if (size < from) from = 0;
      lastWrite = Date.now(); stalled = false;
      const fd = fs.openSync(p, 'r'), b = Buffer.alloc(size - from);
      fs.readSync(fd, b, 0, b.length, from); fs.closeSync(fd);
      const text = b.toString('utf8'), end = text.lastIndexOf('\n') + 1;
      pos.set(f, from + Buffer.byteLength(text.slice(0, end)));
      const hits = text.slice(0, end).replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/).filter(l => re.test(l) && !(f.startsWith('probe-') && /^\s*(x|✘)/.test(l)));
      for (const l of hits.slice(0, 8)) console.log(`${f}: ${l.trim().slice(0, 170)}`);
      if (hits.length > 8) console.log(`${f}: ...and ${hits.length - 8} more`);
    } catch { /* file being replaced; next pass */ }
  }
  first = false;
  if (!stalled && Date.now() - lastWrite > stallMs) { stalled = true; console.log(`STALL: no log written for ${Math.round(stallMs / 60000)} min`); }
}
scan(); setInterval(scan, 10000);
