/**
 * SPEC-020 SCAN-020 to SCAN-026 (H-1229): turn the reader's raw text into a known printing. A typed port of the spike's
 * `spikes/card-scan/public/js/snap.js` (the reference behaviour, tuned on RJ's phone through six rounds; not imported).
 * Pure functions: no DOM, no Angular, no storage.
 *
 * - `parseCodes` finds every code-like candidate in a read ("OGN • 030a/298", "0GN 3O0a/298", "RAD • R01", ...).
 * - `snapCode` matches the candidates to the nearest known code by an edit distance where confusable pairs (O/0, I/1,
 *   S/5, B/8, G/6, Z/2, A/4, T/7) cost 0.3; a tie is no match; a cut-short or missing size is a **partial** read that
 *   is compared only with the start of sized codes and never locks alone (SCAN-023).
 * - A star after the number is kept in every form it is read in (SCAN-182, H-1900). A read that shows one is never matched to the `*`
 *   print of another number (SCAN-185); one that shows it only as a bullet is matched without it (`StarRead`).
 * - `matchNames` compares each read line, and each pair of neighbouring lines, with every card's name (SCAN-024).
 */
import { SCAN_TUNING } from './scan-tuning';
import type { ScanPrinting } from './scan-catalog';

// Characters OCR mixes up. In the set letters we want letters; in numbers we want digits.
const TO_LETTER: Readonly<Record<string, string>> = { 0: 'O', 1: 'I', 2: 'Z', 4: 'A', 5: 'S', 6: 'G', 8: 'B' };
const TO_DIGIT: Readonly<Record<string, string>> = {
  O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', '|': '1', '!': '1', J: '1', T: '7', S: '5', B: '8', Z: '2', G: '6', A: '4',
};
/** SCAN-020: the confusable pairs; each costs `SCAN_TUNING.confusableCost` instead of 1. */
export const CONFUSABLE_PAIRS = ['O0', 'Q0', 'D0', 'I1', 'L1', 'S5', 'B8', 'G6', 'Z2', 'A4', 'T7'] as const;
const CHEAP = new Set(CONFUSABLE_PAIRS.flatMap(([a, b]) => [a + b, b + a]));

/** SCAN-179 (b): the set codes that hold a digit; they are compared as printed. */
const DIGIT_SETS: ReadonlySet<string> = new Set(['T1A', 'T1S']);

const toLetters = (s: string) => {
  const up = s.toUpperCase();
  return DIGIT_SETS.has(up) ? up : [...up].map((ch) => TO_LETTER[ch] ?? ch).join('');
};
const toDigits = (s: string) =>
  [...s].map((ch) => (ch === 'g' || ch === 'q' ? '9' : (TO_DIGIT[ch.toUpperCase()] ?? ch.toUpperCase()))).join('');

/** One code-like candidate in a read. */
export interface ParsedCode {
  readonly set: string;
  readonly num: string;
  /** The size after the slash; cut short ("2") or null when there is no size. */
  readonly size: string | null;
  readonly slash: boolean;
  /** A rune, token or special number (R01, T03, SP1). */
  readonly special: boolean;
  /** The normalised read, 'OGN-030A/298', 'SFD-203/2', 'SFD-203'. */
  readonly code: string;
  /** SCAN-182 (d): the star in `num` and `code` was read as a bullet between the number and the slash. */
  readonly bullet?: boolean;
}

const BULLETS = /[•·∙●◦°]/g;
/** SCAN-182: one or more stars or bullets between the number and the slash, with or without spaces. */
const STAR_FORMS = /(?<=[A-Za-z0-9|!])\s*[*•·∙●◦°](?:\s*[*•·∙●◦°])*\s*(?=[/\\])/g;
/** Stands for a star read only as a bullet, until the number is parsed. */
const BULLET_STAR = '⁂';

/**
 * A lenient parse of text that holds the bottom-left code somewhere, possibly among other lines (flavour text, artist,
 * copyright). Every code-like candidate, best-looking first (a full "/size" first, then a slash, then none).
 */
export function parseCodes(raw: string | null | undefined): ParsedCode[] {
  if (!raw) return [];
  const out: ParsedCode[] = [];
  // Each line, and all lines joined (sparse text can put "SFD" and "240/221" on separate lines).
  const lines = [...raw.split(/[\r\n]+/), raw.replace(/\s+/g, ' ')];
  // m[3] = the slash, m[4] = the set size, which a read may cut short ("SFD 203/2") or drop.
  const re = /(?<![A-Za-z0-9])([A-Za-z0-9]{3})[\s.,:;_\-'"`~*]*([A-Za-z0-9|!]{1,4}[*⁂]?)(?:\s*([/\\])\s*([A-Za-z0-9|!]{0,3}))?/g;
  const seen = new Set<string>();
  for (const line of lines) {
    const text = line.replace(STAR_FORMS, (star) => (star.includes('*') ? '*' : BULLET_STAR)).replace(BULLETS, ' ').replace(/\s+/g, ' ').trim();
    for (const m of text.matchAll(re)) {
      // A real digit in the number, or the "/size" part; plain words are not codes.
      if (!/[0-9]/.test(m[2]) && !m[4]) continue;
      const set = toLetters(m[1]);
      // A bullet after a number that has its letter already ("030a • /298") is no star.
      const bullet = m[2].endsWith(BULLET_STAR) && m[2].length <= 4;
      const num = normaliseNumber(m[2].replace(BULLET_STAR, bullet ? '*' : ''));
      const size = m[4] ? toDigits(m[4]) : null;
      const code = `${set}-${num}${m[3] ? '/' + (size ?? '') : ''}`;
      if (seen.has(code)) continue;
      seen.add(code);
      out.push({ set, num, size, slash: !!m[3], special: /^(SP|R|T)/.test(num), code, ...(bullet && { bullet }) });
    }
  }
  const rank = (p: ParsedCode) => ((p.size?.length ?? 0) >= 3 ? 2 : p.slash ? 1 : 0);
  return out.sort((a, b) => rank(b) - rank(a)).slice(0, 12);
}

/** What may follow a number on its line: its size, or nothing after a rune's or token's; then, by itself, the P, before or after the language. */
const PROMO_P = /(?:[/\\] ?[A-Za-z0-9|!]{2,3}|\b[RT][0-9O]{2}[abc]?) (?:EN )?P(?![A-Za-z0-9])/;

/**
 * SPEC-020 SCAN-187 (a) (H-1768): the promo mark is a `P` by itself after the number of `code`, on its line ("UNL • 016/219 • P",
 * "VEN • R06b • EN • P"). Another card's line in the same read says nothing.
 */
export function showsPromo(raw: string, code: string): boolean {
  const num = parseCodes(code)[0]?.num;
  return raw.split(/[\r\n]+/).some((line) => PROMO_P.test(line.replace(/[•·∙●◦°*.,:;_\-'"`~\s]+/g, ' ')) && parseCodes(line).some((c) => c.num === num));
}

function normaliseNumber(n: string): string {
  let s = n.replace(/[|!]/g, '1');
  // Runes, tokens and specials: R01, T01, SP1 (letters lead, then one or two digits).
  const lead = /^(SP|R|T)(?=[0-9OIlSBZ]{1,2}[aA]?$)/i.exec(s) ?? /^(R)(?=[0-9OIlSBZ]{2}[bc]$)/i.exec(s);
  if (lead) {
    const rest = s.slice(lead[1].length);
    // SCAN-179 (a): a `b` or `c` only after both digits of a rune ("R01c"; "R0B" is R08).
    const alt = /[aA]$/.test(rest) && rest.length > 1 ? 'A' : rest.length === 3 ? rest[2].toUpperCase() : '';
    return lead[1].toUpperCase() + toDigits(alt ? rest.slice(0, -1) : rest) + alt;
  }
  // Base / alt-art / overnumber: three digits, then an optional "a", "b", "c" or "*".
  let suffix = '';
  if (s.endsWith('*')) {
    suffix = '*';
    s = s.slice(0, -1);
  } else if ((s.length >= 2 && s.endsWith('a')) || (s.length === 4 && /[a-zA-Z]$/.test(s))) {
    // A trailing lowercase "a" is always the alt-art suffix; another letter only after three characters: a `b` or `c` as read
    // (SCAN-179 (a); `knownSuffix` looks whether such a print exists), anything else a misread "a".
    suffix = s.length === 4 && /[bc]$/i.test(s) ? s.slice(-1).toUpperCase() : 'A';
    s = s.slice(0, -1);
  }
  return toDigits(s).padStart(3, '0') + suffix; // "30a" typed by hand -> "030A"
}

/** SCAN-020: edit distance where a confusable pair costs `SCAN_TUNING.confusableCost` and anything else 1. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const x = a[i - 1];
      const y = b[j - 1];
      const sub = x === y ? 0 : CHEAP.has(x + y) ? SCAN_TUNING.confusableCost : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + sub);
    }
    prev = cur;
  }
  return prev[n];
}

/**
 * H-1604: the printed code without the `a` or `*` after its number: an alt art or signed card and its plain print share it
 * ('UNL-113a/219' and 'UNL-113/219', 'RAD-R01a' and 'RAD-R01').
 */
export function plainCode(code: string): string {
  return code.replace(/[a*](?=\/|$)/i, '');
}

/**
 * H-1604: the read's number has one character more than `plain`'s. The reader often takes the small `a` for a digit
 * ('UNL 1132/219'), but reads no extra one on a plain card. Without a slash only an `a` or `*` counts: a digit may be the slash
 * or the size run into the number ('RAD 1144', 'SFD 230221'). A `b` or `c` names its own print (SCAN-179 (d)).
 */
export function hasAddedCharacter(read: ParsedCode | null, plain: string): boolean {
  const number = /-([^/]+)/.exec(plain)?.[1];
  return !!read && !!number && read.num.length === number.length + 1 && !/[BC]$/.test(read.num) && (read.slash || /[A*]$/.test(read.num));
}

/** SCAN-183 (a) (2): a number without a letter or a star, above the size after the slash. */
export function aboveSize(code: string): boolean {
  const [, number, size] = /-(\d+)\/(\d+)$/.exec(code) ?? [];
  return !!size && Number(number) > Number(size);
}

/** One entry of the code index: a printing, its code upper-cased, and the code without "/size". */
export interface CodeIndexEntry {
  readonly p: ScanPrinting;
  readonly full: string;
  readonly short: string;
}

export type CodeIndex = readonly CodeIndexEntry[];

/** Builds the code lookup once from the scan catalog's printings. */
export function buildCodeIndex(printings: readonly ScanPrinting[]): CodeIndex {
  return printings.map((p) => {
    const up = p.code.toUpperCase();
    return { p, full: up, short: up.replace(/\/.*$/, '') };
  });
}

/** SPEC-020 Data contract: the result of matching a read. */
export interface Snap {
  readonly parsed: ParsedCode | null;
  /** Null when there is no match or a tie. */
  readonly printing: ScanPrinting | null;
  readonly dist?: number;
  readonly runnerUp?: number;
  /** SCAN-023: a cut-short or missing size; never locks alone. */
  readonly partial?: boolean;
  /**
   * SCAN-178 (b): `printing` is null because one code is on two or more cards, all stand-ins, and is the nearest at 0.3 or
   * less: their printings, by printing id. The card's name says which it is, else the picker.
   */
  readonly shared?: readonly ScanPrinting[];
  /** The nearest 5 Riot printings and the nearest 5 stand-ins, best first, Riot's first at one distance (SCAN-178 (c)). */
  readonly top: readonly { readonly printing: ScanPrinting; readonly dist: number }[];
  readonly reason?: string;
  /** SCAN-182: the read shows a star after the number, and the code without it matches a printing. */
  readonly star?: StarRead;
  /** SCAN-183 (a) (1): the `*` prints of the set and number of `printing`, or of the read when it shows a star. */
  readonly starPrints?: readonly ScanPrinting[];
}

/** SCAN-182, SCAN-184: a star in a read. */
export interface StarRead {
  /** The printing of the code without the star, Riot's before a stand-in, and how far that code is. */
  readonly plain: ScanPrinting;
  readonly dist: number;
  /** SCAN-182 (d): read only as a bullet: the match above is the plain code's, and this is the match with the star, once it counts. */
  readonly taken?: Snap;
}

/** The printing a read matched, or those that share its code (SCAN-178 (b)); none for no match. */
export const printingsRead = (s: Snap): readonly ScanPrinting[] => (s.printing ? [s.printing] : (s.shared ?? []));

interface SnapOne {
  readonly parsed: ParsedCode;
  /** The nearest entry; null when there is nothing to compare with. */
  readonly e: CodeIndexEntry | null;
  readonly d: number;
  readonly second: number;
  readonly shared?: readonly ScanPrinting[];
  readonly top: readonly { readonly e: CodeIndexEntry; readonly d: number }[];
  readonly partial: boolean;
}

/** SCAN-051: the nearest codes a picker lists: 5, stand-ins included. */
export const nearestOf = (top: readonly { readonly printing: ScanPrinting }[]): ScanPrinting[] => top.slice(0, SCAN_TUNING.pickerCodeCandidates).map((t) => t.printing);

/** Two codes are at the same distance. */
const TIE = 0.01;

const round = (x: number) => Math.round(x * 100) / 100;

/**
 * SCAN-020 to SCAN-023: snap a read to the nearest known code. Every code-like candidate in the text is tried; the
 * closest wins (at an equal distance a full read beats a partial one). More than `maxDist` away, or a tie, is no match.
 * `allowShort` (the picker's search step, "ogn 30a") compares the short form with every code and is never partial.
 */
export function snapCode(raw: string | null | undefined, index: CodeIndex, maxDist: number = SCAN_TUNING.maxDist, opts: { readonly allowShort?: boolean } = {}): Snap {
  const cands = parseCodes(raw);
  // SCAN-182: a bullet in the star's place neither chooses nor rules out a print: the code is matched without it.
  const bullet = opts.allowShort ? undefined : cands.find((c) => c.bullet);
  if (!bullet) return snapParsed(cands, index, maxDist, opts.allowShort ?? false);
  const plain = snapParsed(cands.map((c) => (c.bullet ? starless(c) : c)), index, maxDist, false);
  const [p] = printingsRead(plain);
  if (!p || plain.parsed?.code !== starless(bullet).code) return plain;
  const taken = snapParsed([{ ...bullet, bullet: false }], index, maxDist, false);
  return { ...plain, starPrints: taken.starPrints, star: { plain: p, dist: plain.dist ?? 0, taken } };
}

/** The read without its star. */
const starless = (p: ParsedCode): ParsedCode => ({ ...p, num: p.num.replace('*', ''), code: p.code.replace('*', ''), bullet: false });

/** The `*` prints of the set and number of `code` ('RAD-176*\/167', 'OGN-299/298'), look-alike characters mapped (SCAN-020, SCAN-185). */
function starPrintsOf(code: string, index: CodeIndex): ScanPrinting[] {
  const short = `${plainCode(code.toUpperCase()).replace(/\/.*/, '')}*`;
  return index.filter((x) => x.short.endsWith('*') && editDistance(short, x.short) <= SCAN_TUNING.exactDist).map((x) => x.p);
}

function snapParsed(cands: readonly ParsedCode[], index: CodeIndex, maxDist: number, allowShort: boolean): Snap {
  if (!cands.length) return { parsed: null, printing: null, reason: 'no code-like text', top: [] };
  let best: SnapOne | null = null;
  for (const parsed of cands) {
    const r = snapOne(parsed, index, allowShort);
    if (r.e && (!best || r.d + (r.partial ? 0.01 : 0) < best.d + (best.partial ? 0.01 : 0))) best = r;
  }
  if (!best || !best.e) return { parsed: cands[0], printing: null, reason: 'nothing to compare with', top: [] };
  const { parsed, e, d, second, shared, top, partial } = best;
  const dist = round(d);
  const runnerUp = round(second);
  const topList = top.map((x) => ({ printing: x.e.p, dist: round(x.d) }));
  const starred = !allowShort && /\d\*$/.test(parsed.num);
  const without = starred ? snapOne(starless(parsed), index, false) : null;
  const plain = without && without.d <= maxDist && (without.shared?.[0] ?? (without.second - without.d < TIE ? null : without.e?.p));
  const found = {
    parsed,
    dist,
    runnerUp,
    partial,
    top: topList,
    ...(without && plain && { star: { plain, dist: round(without.d) } }),
  };
  const starPrints = starred ? starPrintsOf(parsed.code, index) : [];
  if (d > maxDist) return { ...found, starPrints, printing: null, reason: `too far (${dist} > ${maxDist})` };
  if (shared) return { ...found, starPrints, printing: null, shared, reason: 'one code on more than one card' };
  if (second - d < TIE) return { ...found, starPrints, printing: null, reason: 'tie between codes' };
  return { ...found, starPrints: starred ? starPrints : starPrintsOf(e.p.code, index), printing: e.p };
}

// How a read is compared (SCAN-023):
//  - with a full "/size" (3 digits): against full codes;
//  - with a cut-short size ("SFD 203/2") or none ("SFD 203") and a plain number: against the start of sized codes, as a
//    PARTIAL read, which never locks on its own (RJ's log 2026-12-11: "SFD 203" went to the token SFD-T03 when only
//    size-less codes counted);
//  - a T/R/SP-looking number without a size ("SFD T03", "RAD R01"): against size-less codes (tokens, runes) only.
function snapOne(asRead: ParsedCode, index: CodeIndex, allowShort: boolean): SnapOne {
  const parsed = knownSuffix(asRead, index);
  const read = parsed.code.toUpperCase();
  const readShort = read.replace(/\/.*$/, '');
  const full = (parsed.size?.length ?? 0) >= 3;
  const partial = !allowShort && !full && !(parsed.special && !parsed.slash);
  const keep = SCAN_TUNING.pickerCodeCandidates;
  // SCAN-177 (f), SCAN-178 (a): stand-ins are ranked beside Riot's printings, so they push none of those out.
  const riot: { e: CodeIndexEntry; d: number }[] = [];
  const standIns: { e: CodeIndexEntry; d: number }[] = [];
  // SCAN-185: a read with a star is compared with no `*` print of another set or number, whatever else is near.
  const own = !allowShort && /\d\*$/.test(parsed.num) ? new Set(starPrintsOf(parsed.code, index)) : null;
  for (const x of index) {
    if (own && x.short.endsWith('*') && !own.has(x.p)) continue;
    const sized = x.full !== x.short;
    let dx: number;
    if (allowShort) dx = editDistance(readShort, x.short);
    else if (full) dx = editDistance(read, x.full);
    else if (partial) {
      if (!sized) continue;
      dx = parsed.slash ? editDistance(read, x.full.slice(0, x.short.length + 1 + (parsed.size?.length ?? 0))) : editDistance(readShort, x.short);
    } else {
      if (sized) continue;
      dx = editDistance(readShort, x.short);
    }
    const top = x.p.standIn ? standIns : riot;
    if (top.length < keep || dx < top[top.length - 1].d) {
      top.push({ e: x, d: dx });
      top.sort((a, b) => a.d - b.d);
      if (top.length > keep) top.pop();
    }
  }
  const top = [...riot, ...standIns].sort((a, b) => a.d - b.d);
  const base = { parsed, e: top[0]?.e ?? null, d: top[0]?.d ?? Infinity, second: top[1]?.d ?? Infinity, top, partial };
  const near = top.filter((x) => x.d - base.d < TIE);
  if (near.length < 2) return base;
  const ofRiot = near.filter((x) => !x.e.p.standIn);
  // SCAN-178 (a): one Riot printing and otherwise only stand-ins at the nearest distance: Riot's.
  if (ofRiot.length === 1) return { ...base, e: ofRiot[0].e, second: top[near.length]?.d ?? Infinity };
  // SCAN-178 (b): one code on more than one card, none of them Riot's.
  if (!ofRiot.length && base.d <= SCAN_TUNING.exactDist && near.every((x) => x.e.full === near[0].e.full) && new Set(near.map((x) => x.e.p.cardKey)).size > 1) {
    return { ...base, shared: near.map((x) => x.e.p).sort((a, b) => (a.printingId < b.printingId ? -1 : 1)) };
  }
  return base;
}

/**
 * SCAN-179 (a): a `b` or `c` read after the number is kept only where a print has practically this code (0.3 or less away);
 * anywhere else it is a misread `a`, as before stand-ins, also one number away from such a print ('027b' beside 007b).
 */
function knownSuffix(parsed: ParsedCode, index: CodeIndex): ParsedCode {
  const suffix = /[BC]$/.exec(parsed.num)?.[0];
  if (!suffix) return parsed;
  const short = `${parsed.set}-${parsed.num}`;
  if (index.some((x) => x.short.endsWith(suffix) && editDistance(short, x.short) <= SCAN_TUNING.exactDist)) return parsed;
  const num = `${parsed.num.slice(0, -1)}A`;
  return { ...parsed, num, code: `${parsed.set}-${num}${parsed.code.slice(short.length)}` };
}

// ---------------------------------------------------------------- names (SCAN-024)

const normName = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/** 0..1, one minus the edit distance over the longer length. */
export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  return 1 - editDistance(a, b) / Math.max(a.length, b.length);
}

/** 0..1: how well a read of the name area matches one printing's printed name (SCAN-027's check). */
export function nameScore(rawName: string | null | undefined, printing: ScanPrinting | null): number {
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

/** One card name and its printings, with the normalised names a read can match. */
export interface NameEntry {
  readonly name: string;
  readonly cardKey: string;
  readonly printings: readonly ScanPrinting[];
  readonly targets: readonly string[];
}

export type NameIndex = readonly NameEntry[];

/**
 * One entry per card name. A bare champion name ("Sivir") is shared by several cards and is also printed on Legends'
 * type line ("LEGEND • SIVIR"), so a card with a subtitle only matches on name plus subtitle (SCAN-024).
 */
export function buildNameIndex(printings: readonly ScanPrinting[]): NameIndex {
  const byName = new Map<string, { name: string; cardKey: string; printings: ScanPrinting[]; targets: string[] }>();
  for (const p of printings) {
    let c = byName.get(p.name);
    if (!c) {
      const raw = p.subtitle ? [p.name, `${p.riotName} ${p.subtitle}`] : [p.name, p.riotName];
      const targets = [...new Set(raw.map(normName).filter((x) => x.length >= 3))];
      c = { name: p.name, cardKey: p.cardKey, printings: [], targets };
      byName.set(p.name, c);
    }
    c.printings.push(p);
  }
  return [...byName.values()];
}

export interface NameMatch {
  readonly card: NameEntry;
  readonly score: number;
  readonly line: string;
}

/** SCAN-024: every read line, and each pair of neighbouring lines, against every card name; the best `k`, best first. */
export function matchNames(raw: string | null | undefined, nameIndex: NameIndex, k = 5): NameMatch[] {
  const lines = (raw ?? '').split(/\n+/).map(normName).filter((l) => l.length >= 3);
  const probes = [...lines, ...lines.slice(1).map((l, i) => lines[i] + l)];
  const scored: NameMatch[] = [];
  for (const c of nameIndex) {
    let best = 0;
    let bestLine = '';
    for (const t of c.targets) {
      for (const l of probes) {
        if (Math.abs(l.length - t.length) > Math.max(3, t.length * 0.5)) continue;
        const s = similarity(l, t);
        if (s > best) {
          best = s;
          bestLine = l;
        }
      }
    }
    if (best > 0.5) scored.push({ card: c, score: round(best), line: bestLine });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, k);
}
