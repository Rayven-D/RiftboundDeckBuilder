/**
 * SPEC-022 SYM-001 to SYM-009, SYM-043: a card's `text` or a keyword reminder as pieces: plain text, keyword tags and
 * runs of symbols. Pure, no Angular. The `raw` of all pieces joined is the exact original text, so nothing is dropped.
 */
import { domainDisplayName } from '../../core/cards/display-names';
import { type TextKeyword, textKeywords } from '../../core/cards/keywords';
import type { RuneName, SymbolName } from './symbol-art.types';

/** One token, e.g. `[1]` or `[C]` (SYM-003). */
export interface CardSymbol {
  raw: string;
  /** What to draw: a symbol, or an energy number in a circle. Null: always the token text (`[C]` with no known domain). */
  draw: SymbolName | number | null;
  /** SYM-010: the hidden word, e.g. "1 Fury Power"; the token itself when nothing is drawn. */
  word: string;
}

export interface TextPiece {
  kind: 'text';
  raw: string;
}

/** Symbols with nothing between them: they stay on one line. */
export interface SymbolsPiece {
  kind: 'symbols';
  raw: string;
  symbols: CardSymbol[];
}

export interface TagPiece {
  kind: 'tag';
  /** The term's bracket plus the marks and costs the tag takes in. */
  raw: string;
  /** The term as printed, value included: "Assault 2". */
  label: string;
  keywordId: string;
  /** SYM-005: the costs drawn inside the tag. */
  costs: CardSymbol[];
  /** SYM-006 `[>]`: a pointed end. */
  point: boolean;
  /** SYM-006 `[>>]`: joined to the tag after it. */
  joined: boolean;
  /** Joined to the tag before it. */
  after: boolean;
}

export type CardTextPiece = TextPiece | SymbolsPiece | TagPiece;

type Domains = readonly string[] | null | undefined;

const BRACKET = /\[([^[\]\n]*)\]/uy;
const ENERGY = /^(?:0|[1-9][0-9]?)$/;
const RUNE_TOKENS: ReadonlyMap<string, RuneName> = new Map([
  ['R', 'fury'],
  ['G', 'calm'],
  ['B', 'mind'],
  ['O', 'body'],
  ['P', 'chaos'],
  ['Y', 'order'],
]);
const RUNES: ReadonlySet<string> = new Set(RUNE_TOKENS.values());
/** SYM-005: the keywords that take a cost inside their tag. */
const COST_KEYWORDS: ReadonlySet<string> = new Set(['equip', 'empower', 'repeat', 'flow']);

/** The bracket that starts at `at`, content only; null when there is none. */
function bracketAt(text: string, at: number): string | null {
  BRACKET.lastIndex = at;
  return BRACKET.exec(text)?.[1] ?? null;
}

/** The keyword whose bracket starts at `at`: SPEC-011's own reading of one bracket (KW-004). */
function termAt(text: string, at: number): TextKeyword | null {
  const inner = bracketAt(text, at);
  return inner === null ? null : (textKeywords(`[${inner}]`)[0] ?? null);
}

/** SYM-004: `[C]` follows the open card's domains. */
function ownRune(domains: Domains): SymbolName | null {
  if (!domains?.length) return null;
  if (domains.length > 1) return 'any';
  const domain = domains[0].toLowerCase();
  return RUNES.has(domain) ? (domain as RuneName) : null;
}

function cardSymbol(token: string, domains: Domains): CardSymbol | null {
  const raw = `[${token}]`;
  if (ENERGY.test(token)) return { raw, draw: Number(token), word: `${token} energy` };
  if (token === 'S' || token === 'M') return { raw, draw: 'might', word: 'Might' };
  if (token === 'T' || token === 'E') return { raw, draw: 'exhaust', word: 'exhaust' };
  const rune = token === 'A' ? 'any' : token === 'C' ? ownRune(domains) : RUNE_TOKENS.get(token);
  if (rune === undefined) return null;
  if (rune === null) return { raw, draw: null, word: raw };
  return { raw, draw: rune, word: rune === 'any' ? '1 Power of any domain' : `1 ${domainDisplayName(rune)} Power` };
}

/** The symbols from `at` on, with nothing between them. */
function symbolsAt(text: string, at: number, domains: Domains): SymbolsPiece | null {
  const symbols: CardSymbol[] = [];
  let end = at;
  for (;;) {
    const token = bracketAt(text, end);
    const symbol = token === null ? null : cardSymbol(token, domains);
    if (!symbol) break;
    symbols.push(symbol);
    end += symbol.raw.length;
  }
  return symbols.length ? { kind: 'symbols', raw: text.slice(at, end), symbols } : null;
}

function tagAt(text: string, at: number, domains: Domains): TagPiece | null {
  const term = termAt(text, at);
  if (!term) return null;
  let end = text.indexOf(']', at) + 1;
  let costs: CardSymbol[] = [];
  let joined = false;
  const point = text.startsWith('[>]', end);
  if (point) {
    end += 3;
    const join = /^ *\[>>\] */.exec(text.slice(end));
    if (join && termAt(text, end + join[0].length)) {
      joined = true;
      end += join[0].length;
    }
  } else if (COST_KEYWORDS.has(term.keywordId)) {
    const from = text[end] === ' ' ? end + 1 : end;
    const run = symbolsAt(text, from, domains);
    if (run) {
      costs = run.symbols;
      end = from + run.raw.length;
    }
  }
  return { kind: 'tag', raw: text.slice(at, end), label: term.raw, keywordId: term.keywordId, costs, point, joined, after: false };
}

/** `domains`: the open card's, also for a reminder borrowed from another card (SYM-004). */
export function cardTextPieces(text: string | null | undefined, domains: Domains): CardTextPiece[] {
  const out: CardTextPiece[] = [];
  if (!text) return out;
  /** Where the plain text not yet in `out` starts. */
  let from = 0;
  let at = text.indexOf('[');
  while (at >= 0) {
    const piece = tagAt(text, at, domains) ?? symbolsAt(text, at, domains);
    if (piece) {
      if (at > from) out.push({ kind: 'text', raw: text.slice(from, at) });
      const before = out.at(-1);
      if (piece.kind === 'tag') piece.after = before?.kind === 'tag' && before.joined;
      out.push(piece);
      from = at + piece.raw.length;
    }
    at = text.indexOf('[', piece ? from : at + 1);
  }
  if (from < text.length) out.push({ kind: 'text', raw: text.slice(from) });
  return out;
}
