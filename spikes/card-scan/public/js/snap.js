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
 * Lenient parse of OCR text that contains the bottom-left code somewhere, e.g. "OGN • 030a/298",
 * "0GN 3O0a/298", "OGN • 299* / 298", "RAD • R01", possibly among other lines (flavour text,
 * artist). Returns every code-like candidate, best-looking first (with a "/size" part first).
 */
export function parseCodes(raw) {
  if (!raw) return [];
  const out = [];
  const lines = raw.split(/[\r\n]+/);
  const re = /(?<![A-Za-z0-9])([A-Za-z0-9]{3})[\s.,:;_\-'"`~*]*([A-Za-z0-9|!]{1,4}\*?)(?:\s*[\/\\]\s*([A-Za-z0-9|!]{2,3}))?/g;
  for (const line of lines) {
    const text = line.replace(/[•·∙●◦°]/g, ' ').replace(/\s+/g, ' ').trim();
    for (const m of text.matchAll(re)) {
      // Needs a real digit in the number, or the "/size" part; plain words are not codes.
      if (!/[0-9]/.test(m[2]) && !m[3]) continue;
      const set = toLetters(m[1]);
      const num = normaliseNumber(m[2]);
      const size = m[3] ? toDigits(m[3]) : null;
      out.push({ set, num, size, code: `${set}-${num}${size ? '/' + size : ''}` });
    }
  }
  return out.sort((a, b) => (b.size ? 1 : 0) - (a.size ? 1 : 0)).slice(0, 12);
}

/** The best-looking candidate, or null. */
export function parseCode(raw) {
  return parseCodes(raw)[0] ?? null;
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
 * Snap raw OCR text to the nearest known code. Every code-like candidate in the text is tried;
 * the closest one wins. Returns { parsed, printing, dist, runnerUp } or { ..., printing: null, reason }.
 */
export function snapCode(raw, index, maxDist = 2) {
  const cands = parseCodes(raw);
  if (!cands.length) return { parsed: null, printing: null, reason: 'no code-like text' };
  let best = null;
  for (const parsed of cands) {
    const r = snapOne(parsed, index);
    if (!best || r.d < best.d) best = r;
  }
  const { parsed, e, d, second } = best;
  const dist = round(d), runnerUp = round(second);
  if (d > maxDist) return { parsed, printing: null, dist, runnerUp, reason: `too far (${dist} > ${maxDist})` };
  if (second - d < 0.01) return { parsed, printing: null, dist, runnerUp, reason: 'tie between codes' };
  return { parsed, printing: e.p, dist, runnerUp };
}

function snapOne(parsed, index) {
  const read = parsed.code.toUpperCase();
  const readShort = read.replace(/\/.*$/, '');
  let e = null, d = Infinity, second = Infinity;
  for (const x of index) {
    // Compare with the set size when OCR read one; without it, compare the short form.
    const dx = parsed.size ? editDistance(read, x.full) : editDistance(readShort, x.short);
    if (dx < d) { second = d; d = dx; e = x; }
    else if (dx < second) second = dx;
  }
  return { parsed, e, d, second };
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
