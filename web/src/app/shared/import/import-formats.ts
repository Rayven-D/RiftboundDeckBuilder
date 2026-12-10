/**
 * SPEC-003 Part A token formats (H-047), shared with SPEC-006: Piltover Archive deck codes (IMP-031…035) and
 * Tabletop Simulator tokens (IMP-036…039). Pure: no catalog, no Angular. Each decoded card or token becomes a code-only
 * entry with a printing hint, which the import then resolves like a printing code on a text line (IMP-067…070).
 *
 * Deck codes follow the reading of the Apache-2.0 `@piltoverarchive/riftbound-deck-codes` library, npm 1.5.0
 * (2026-09-19; **community** source, [[Collection Import Formats]] fact 7): base32 (`A–Z2–7`, case-insensitive) over
 * bytes; byte 0 = format (high nibble, 1) and version (low nibble, 1…6); then the main deck and (V2+) the sideboard as
 * set/variant groups per copy count (V1–V4: every count from 12 (main) / 3 (sideboard) down to 1; V5+: only the counts
 * that occur), each group `[cards] [set] [variant]` then its card numbers as LEB128 varints, with a per-card flag byte
 * (`0` normal, `1` rune `R`, `2` special `SP`) on V4, and on V5+ when the deck-level prefix byte is 1; V3+ a chosen
 * champion trailer (`0` / `1` + card reference); V6 a count of additional legends, each a card reference.
 */

/** IMP-032: set index → set code (npm 1.5.0 table, community). */
export const PILTOVER_SETS: readonly string[] = ['OGN', 'OGS', 'ARC', 'SFD', 'UNL', 'VEN', 'RAD'];
/** IMP-033: variant byte → letter (npm 1.5.0: 0 base, 1 `a`, 2 signed `s` / `*`, 3 `b`). */
const VARIANT_LETTERS: readonly string[] = ['', 'a', 's', 'b'];
/** IMP-031: the highest code version the npm 1.5.0 library writes. */
export const MAX_DECK_CODE_VERSION = 6;
const FORMAT = 1;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Which part of the code a group came from. The section a V3…V6 part gets is BLOCKED (IMP-031, DECK-039). */
export type DeckCodePart = 'main' | 'sideboard' | 'legends';

/** One set/variant card group (IMP-035: `token` = its zero-based index in the code). */
export interface DeckCodeGroup {
  readonly index: number;
  readonly part: DeckCodePart;
  /** Copies of each card in the group. */
  readonly count: number;
  readonly setIndex: number;
  /** IMP-032; null for an index the table doesn't have (`UNKNOWN_SET_INDEX`). */
  readonly setCode: string | null;
  /** IMP-033: `''`, `a`, `b`, or `s` (signed). */
  readonly variant: string;
  /** As the library writes them: `007`, `R01`, `SP1`. */
  readonly numbers: readonly string[];
}

export interface DecodedDeckCode {
  readonly version: number;
  readonly groups: readonly DeckCodeGroup[];
  /**
   * V3+: the chosen champion, a label that points at a card of the main deck (library changelog 1.1.0), so it is not
   * a copy of its own and the import does not count it.
   */
  readonly chosenChampion: string | null;
}

class DecodeError extends Error {}

/** IMP-031: decodes a deck code, or returns null when it doesn't decode (bad alphabet, truncated, unknown version). */
export function decodeDeckCode(code: string): DecodedDeckCode | null {
  try {
    return decode(code);
  } catch (e) {
    if (e instanceof DecodeError) return null;
    throw e;
  }
}

/** True for a whitespace-free token of the base32 alphabet (IMP-011 (2), before decoding). */
export function isBase32Token(token: string): boolean {
  return /^[A-Za-z2-7]+$/.test(token);
}

function base32Bytes(code: string): number[] {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of code.toUpperCase()) {
    const value = BASE32.indexOf(ch);
    if (value < 0) throw new DecodeError('alphabet');
    buffer = ((buffer << 5) | value) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return bytes;
}

class Reader {
  private at = 0;
  constructor(private readonly bytes: readonly number[]) {}
  byte(): number {
    if (this.at >= this.bytes.length) throw new DecodeError('truncated');
    return this.bytes[this.at++];
  }
  varint(): number {
    let result = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const b = this.byte();
      result += (b & 0x7f) * 2 ** shift;
      if ((b & 0x80) === 0) return result;
    }
    throw new DecodeError('varint');
  }
  get done(): boolean {
    return this.at >= this.bytes.length;
  }
}

function decode(code: string): DecodedDeckCode {
  const r = new Reader(base32Bytes(code.trim()));
  const head = r.byte();
  const version = head & 0x0f;
  if (head >> 4 !== FORMAT || version < 1 || version > MAX_DECK_CODE_VERSION) throw new DecodeError('version');
  const flagged = version >= 5 ? flagByte(r.byte()) : version >= 4;
  const groups: DeckCodeGroup[] = [];

  const number = (): string => {
    if (!flagged) return String(r.varint()).padStart(3, '0');
    const prefix = r.byte();
    const n = r.varint();
    if (prefix === 0) return String(n).padStart(3, '0');
    if (prefix === 1) return `R${String(n).padStart(2, '0')}`;
    if (prefix === 2) return `SP${n}`;
    throw new DecodeError('prefix');
  };
  const group = (part: DeckCodePart, count: number): void => {
    const cards = r.varint();
    const setIndex = r.byte();
    const variant = variantLetter(r.byte());
    const numbers: string[] = [];
    for (let i = 0; i < cards; i++) numbers.push(number());
    const setCode = PILTOVER_SETS[setIndex] ?? null;
    groups.push({ index: groups.length, part, count, setIndex, setCode, variant, numbers });
  };
  const section = (part: DeckCodePart, max: number): void => {
    if (version >= 5) {
      const counts = r.varint();
      for (let c = 0; c < counts; c++) {
        const count = r.varint();
        const n = r.varint();
        for (let g = 0; g < n; g++) group(part, count);
      }
      return;
    }
    for (let count = max; count >= 1; count--) {
      const n = r.varint();
      for (let g = 0; g < n; g++) group(part, count);
    }
  };
  const cardRef = (): { setIndex: number; variant: string; number: string } => {
    const setIndex = r.byte();
    const variant = variantLetter(r.byte());
    return { setIndex, variant, number: number() };
  };

  section('main', 12);
  if (version >= 2) section('sideboard', 3);
  let chosenChampion: string | null = null;
  if (version >= 3 && r.byte() === 1) {
    const c = cardRef();
    chosenChampion = `${PILTOVER_SETS[c.setIndex] ?? `#${c.setIndex}`}-${c.number}${c.variant}`;
  }
  if (version >= 6) {
    const legends = r.varint();
    for (let i = 0; i < legends; i++) {
      const c = cardRef();
      const setCode = PILTOVER_SETS[c.setIndex] ?? null;
      groups.push({ index: groups.length, part: 'legends', count: 1, setIndex: c.setIndex, setCode, variant: c.variant, numbers: [c.number] });
    }
  }
  // The library ignores bytes after the code; requiring none left keeps short words from reading as codes (IMP-011).
  if (!r.done || groups.length === 0) throw new DecodeError('trailing');
  return { version, groups, chosenChampion };
}

function flagByte(b: number): boolean {
  if (b > 1) throw new DecodeError('prefix bit');
  return b === 1;
}

function variantLetter(b: number): string {
  const letter = VARIANT_LETTERS[b];
  if (letter === undefined) throw new DecodeError('variant'); // the library refuses unknown variants too
  return letter;
}

/** IMP-036 / IMP-011 (3): `SET-NUMBER-ART`; groups: set, number (digits + optional letter), art number. */
export const TTS_TOKEN_RE = /^([A-Za-z]{2,4})-(\d{1,3}[a-z]?)-(\d+)$/;

export interface TtsPrinting {
  readonly setCode: string;
  /** The number the lookup gets: as written, plus the suffix hint `a` for art 2 on a number without a letter. */
  readonly collectorNumber: string;
  /** IMP-036a: art 3 or more (or 0), or art above 1 on a lettered number, has no mapping. */
  readonly variantUnmapped: boolean;
}

/** IMP-036a: a TTS token's printing hint, or null when it isn't a TTS token (IMP-039). */
export function ttsPrinting(token: string): TtsPrinting | null {
  const m = TTS_TOKEN_RE.exec(token);
  if (!m) return null;
  const [, set, number, artText] = m;
  const art = Number(artText);
  const lettered = /[a-z]$/.test(number);
  if (art === 1) return { setCode: set.toUpperCase(), collectorNumber: number, variantUnmapped: false };
  if (art === 2 && !lettered) return { setCode: set.toUpperCase(), collectorNumber: `${number}a`, variantUnmapped: false };
  return { setCode: set.toUpperCase(), collectorNumber: number, variantUnmapped: true };
}
