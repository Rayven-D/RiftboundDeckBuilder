// H-1102 spike: turn raw OCR text into a known printing code. Pure functions, no DOM,
// so `node spikes/card-scan/test-snap.mjs` can run them too.

// Characters OCR mixes up. In the set letters we want letters; in numbers we want digits.
const TO_LETTER = { 0: 'O', 1: 'I', 2: 'Z', 4: 'A', 5: 'S', 6: 'G', 8: 'B' };
const TO_DIGIT = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', '|': '1', '!': '1', J: '1', T: '7', S: '5', B: '8', Z: '2', G: '6', A: '4' };
// Confusable pairs cost less than a plain substitution in the edit distance.
const CHEAP_PAIRS = ['O0', 'Q0', 'D0', 'I1', 'L1', 'S5', 'B8', 'G6', 'Z2', 'A4', 'T7'];
const CHEAP = new Set(CHEAP_PAIRS.flatMap(([a, b]) => [a + b, b + a]));
const CHEAP_COST = 0.3;

const toLetters = (s) => [...s.toUpperCase()].map((ch) => TO_LETTER[ch] ?? ch).join('');
const toDigits = (s) => [...s].map((ch) => (ch === 'g' || ch === 'q' ? '9' : TO_DIGIT[ch.toUpperCase()] ?? ch.toUpperCase())).join('');

/**
 * Lenient parse of the bottom-left code strip, e.g. "OGN • 030a/298", "0GN 3O0a/298",
 * "OGN • 299* / 298", "RAD • R01". Returns null when nothing code-like is found.
 */
export function parseCode(raw) {
  if (!raw) return null;
  const text = raw.replace(/[•·∙●◦°]/g, ' ').replace(/\s+/g, ' ').trim();
  const re = /([A-Za-z0-9]{3})[\s.,:;_\-'"`~]*([A-Za-z0-9|!]{1,4}\*?)(?:\s*[\/\\]\s*([A-Za-z0-9|!]{2,3}))?/g;
  let best = null;
  for (const m of text.matchAll(re)) {
    best ??= m;
    if (m[3]) { best = m; break; } // prefer a match that has the "/set size" part
  }
  if (!best) return null;
  const set = toLetters(best[1]);
  const num = normaliseNumber(best[2]);
  const size = best[3] ? toDigits(best[3]) : null;
  return { set, num, size, code: `${set}-${num}${size ? '/' + size : ''}` };
}

function normaliseNumber(n) {
  let s = n.replace(/[|!]/g, '1');
  // Runes, tokens and specials: R01, T01, SP1 (letters lead, then one or two digits).
  const lead = /^(SP|R|T)(?=[0-9OIlSBZ]{1,2}[aA]?$)/i.exec(s);
  if (lead) {
    const rest = s.slice(lead[1].length);
    const alt = /[aA]$/.test(rest) && rest.length > 1 ? 'A' : '';
    return lead[1].toUpperCase() + toDigits(alt ? rest.slice(0, -1) : rest) + alt;
  }
  // Base / alt-art / overnumber: three digits, then an optional "a" or "*".
  let suffix = '';
  if (s.endsWith('*')) { suffix = '*'; s = s.slice(0, -1); }
  // A trailing lowercase "a" is always the alt-art suffix; another letter only after three characters.
  else if ((s.length >= 2 && s.endsWith('a')) || (s.length === 4 && /[a-zA-Z]$/.test(s))) { suffix = 'A'; s = s.slice(0, -1); }
  return toDigits(s).padStart(3, '0') + suffix; // "30a" typed by hand -> "030A"
}

/** Edit distance where confusable pairs (O/0, I/1, S/5, B/8, ...) cost CHEAP_COST. */
export function editDistance(a, b) {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const x = a[i - 1], y = b[j - 1];
      const sub = x === y ? 0 : CHEAP.has(x + y) ? CHEAP_COST : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + sub);
    }
    prev = cur;
  }
  return prev[n];
}

/** Build a lookup index once from printings.json entries ({ code, ... }). */
export function buildIndex(printings) {
  return printings.map((p) => {
    const up = p.code.toUpperCase();
    return { p, full: up, short: up.replace(/\/.*$/, '') };
  });
}

/**
 * Snap raw OCR text to the nearest known code.
 * Returns { parsed, printing, dist, runnerUp } or { parsed, printing: null, reason }.
 */
export function snapCode(raw, index, maxDist = 2) {
  const parsed = parseCode(raw);
  if (!parsed) return { parsed: null, printing: null, reason: 'no code-like text' };
  const read = parsed.code.toUpperCase();
  const readShort = read.replace(/\/.*$/, '');
  let best = null, bestD = Infinity, second = Infinity;
  for (const e of index) {
    // Compare with the set size when OCR read one; without it, compare the short form.
    const d = parsed.size ? editDistance(read, e.full) : editDistance(readShort, e.short);
    if (d < bestD) { second = bestD; bestD = d; best = e; }
    else if (d < second) second = d;
  }
  const dist = round(bestD), runnerUp = round(second);
  if (bestD > maxDist) return { parsed, printing: null, dist, runnerUp, reason: `too far (${dist} > ${maxDist})` };
  if (second - bestD < 0.01) return { parsed, printing: null, dist, runnerUp, reason: 'tie between codes' };
  return { parsed, printing: best.p, dist, runnerUp };
}

const round = (x) => Math.round(x * 100) / 100;

// ---------- name cross-check ----------

const normName = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

function similarity(a, b) {
  if (!a || !b) return 0;
  return 1 - editDistance(a, b) / Math.max(a.length, b.length);
}

/** 0..1: how well the OCR'd name area matches a printing's printed name. */
export function nameScore(rawName, printing) {
  if (!rawName || !printing) return 0;
  const targets = [printing.riotName, printing.name, printing.subtitle].map(normName).filter((t) => t.length >= 3);
  const whole = normName(rawName);
  const lines = rawName.split(/\n+/).map(normName).filter((l) => l.length >= 2);
  let best = 0;
  for (const t of targets) {
    if (t.length >= 4 && whole.includes(t)) return 1;
    for (const l of lines) best = Math.max(best, similarity(l, t));
  }
  return round(best);
}

/** Best printing by name alone, for the "code and name disagree" flag. */
export function bestByName(rawName, printings) {
  let best = null, score = 0;
  const seen = new Set();
  for (const p of printings) {
    if (seen.has(p.name)) continue;
    seen.add(p.name);
    const s = nameScore(rawName, p);
    if (s > score) { score = s; best = p; }
  }
  return best ? { printing: best, score } : null;
}
