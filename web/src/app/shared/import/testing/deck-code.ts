/**
 * Test-only Piltover Archive deck-code writer (H-047), for the *.spec.ts files. It writes the byte layout the npm 1.5.0
 * library documents in its README (community source; SPEC-003 IMP-031). The README holds one real code (SPEC-003 AC 16,
 * `README_DECK_CODE` below); every other case is tested on codes written from that layout (AC 48).
 * Unlike the library it takes raw set and variant bytes, so a test can write a set index the table lacks (AC 17) or a
 * version above 6 (AC 48).
 */

export interface TestCard {
  /** Set index (IMP-032: 0 OGN … 6 RAD). */
  readonly set: number;
  /** Variant byte (IMP-033: 0 base, 1 a, 2 signed, 3 b). */
  readonly variant?: number;
  /** `7`, `R1` (rune) or `SP1` (special). */
  readonly number: string;
  readonly count: number;
}

export interface TestDeck {
  readonly version: number;
  readonly main: readonly TestCard[];
  readonly sideboard?: readonly TestCard[];
  readonly champion?: TestCard;
  readonly legends?: readonly TestCard[];
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32(bytes: readonly number[]): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const b of bytes) {
    buffer = (buffer << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32[(buffer >> bits) & 0x1f];
    }
  }
  if (bits > 0) out += BASE32[(buffer << (5 - bits)) & 0x1f];
  return out;
}

export function varint(n: number): number[] {
  const out: number[] = [];
  do {
    let b = n & 0x7f;
    n >>>= 7;
    if (n) b |= 0x80;
    out.push(b);
  } while (n);
  return out;
}

const prefixed = (c: TestCard) => /^(R|SP)/.test(c.number);

function writeNumber(c: TestCard, flagged: boolean): number[] {
  const digits = Number(c.number.replace(/^(SP|R)/, ''));
  if (!flagged) return varint(digits);
  const flag = c.number.startsWith('SP') ? 2 : c.number.startsWith('R') ? 1 : 0;
  return [flag, ...varint(digits)];
}

function groups(cards: readonly TestCard[]): TestCard[][] {
  const map = new Map<string, TestCard[]>();
  for (const c of cards) {
    const key = `${c.set}/${c.variant ?? 0}`;
    map.set(key, [...(map.get(key) ?? []), c]);
  }
  return [...map.values()].sort((a, b) => a[0].set - b[0].set || (a[0].variant ?? 0) - (b[0].variant ?? 0));
}

function writeGroups(cards: readonly TestCard[], flagged: boolean): number[] {
  const out: number[] = [...varint(groups(cards).length)];
  for (const g of groups(cards)) {
    out.push(...varint(g.length), g[0].set, g[0].variant ?? 0);
    for (const c of g) out.push(...writeNumber(c, flagged));
  }
  return out;
}

function section(cards: readonly TestCard[], max: number, version: number, flagged: boolean): number[] {
  const out: number[] = [];
  if (version >= 5) {
    const counts = [...new Set(cards.map((c) => c.count))].sort((a, b) => b - a);
    out.push(...varint(counts.length));
    for (const n of counts) out.push(...varint(n), ...writeGroups(cards.filter((c) => c.count === n), flagged));
    return out;
  }
  for (let n = max; n >= 1; n--) out.push(...writeGroups(cards.filter((c) => c.count === n), flagged));
  return out;
}

function ref(c: TestCard, flagged: boolean): number[] {
  return [c.set, c.variant ?? 0, ...writeNumber(c, flagged)];
}

/** Writes a deck code in the documented layout of `version` (the header nibble is written as given, even above 6). */
export function encodeTestDeckCode(d: TestDeck): string {
  const all = [...d.main, ...(d.sideboard ?? []), ...(d.champion ? [d.champion] : []), ...(d.legends ?? [])];
  const flagged = d.version >= 5 ? all.some(prefixed) : d.version >= 4;
  const bytes: number[] = [0x10 | d.version];
  if (d.version >= 5) bytes.push(flagged ? 1 : 0);
  bytes.push(...section(d.main, 12, d.version, flagged));
  if (d.version >= 2) bytes.push(...section(d.sideboard ?? [], 3, d.version, flagged));
  if (d.version >= 3) bytes.push(...(d.champion ? [1, ...ref(d.champion, flagged)] : [0]));
  if (d.version >= 6) {
    bytes.push(...varint(d.legends?.length ?? 0));
    for (const l of d.legends ?? []) bytes.push(...ref(l, flagged));
  }
  return base32(bytes);
}

/**
 * SPEC-003 AC 16 / AC 48 fixture: the example code in the README of `@piltoverarchive/riftbound-deck-codes` 1.5.0 (npm,
 * 2026-09-19; the Kai'Sa deck with sideboard; community source, read on unpkg 2026-12-10). A V2 code: main deck 21
 * distinct cards = 56 copies, sideboard 8 copies over 5 numbers (OGN-022 ×2, OGN-024 ×2, OGN-093 ×2, OGN-088, OGN-114).
 */
export const README_DECK_CODE =
  'CIAAAAAAAAAQCAAAA4AACAIAABMQAAILAAAAICIMDMOVOX3AM5UHIAIDAAACO6XYAEAQKAAABX3QDGACUABKIAQAAEBQAAAWDBOQCAQAABMHE';
