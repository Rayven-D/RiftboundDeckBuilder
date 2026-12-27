/**
 * SPEC-003 Owned Cards Import commit (H-158): resolving the parsed list against the card catalog, the Add / Replace
 * result (IMP-047…050), the Replace confirmation text (IMP-050), the commit notice (IMP-073) and the Undo checks
 * (IMP-075, COLL-058). Pure: no Angular, no storage; `core/import/collection-import.ts` does the writes.
 *
 * Resolution: a name through the SPEC-001 name lookup (IMP-025: exact `nameKey`, then the optional leading "a" /
 * "the" of CARD-034), a printing code through `lookupPrinting` (CARD-036, IMP-067…069). H-272: a line that needs the
 * user's pick (a name several cards share, IMP-025 / IMP-029; a near-miss name, IMP-026 / IMP-028; a code and a name
 * that name two cards, IMP-068 (b); a code several cards share, IMP-067) is listed in `toPick` with its suggestions and
 * counts only once the user picks one (`applyPicks`, IMP-027); a name with no suggestion is left out (IMP-030).
 * The IMP-067 guard and IMP-068 compare names exactly, as those rows say.
 */
import { displayName } from '../../core/cards/display-names';
import { type CopyMarks, MARK_KINDS, type MarkKind, addMark, addMarks, copyMarks, markOf } from '@shared/marks';
import { legendAliases, nameKey, nameLookup } from '../../core/cards/name-key';
import { codedPrintings, sameAsId } from '../../core/decks/printing-of';
import type { CollectionCatalogView, Printing } from '../../core/decks/types';
import { countLine } from '../collection/collection-view';
import { collectorKey, makePrintingComparator } from '../collection/printing-sort';
import type { CardKey, CollectionCard, PrintingId, StoredCollection } from '../storage/records';
import { type CatalogName, MAX_SUGGESTIONS, type Suggestion, fuzzySuggestions, sharedPrefixCards } from './fuzzy-match';
import type { ParseResult, ParsedEntry, PrintingHint } from './parse-card-list';
import type { AskFill } from './fill-step';

export type { Suggestion } from './fuzzy-match';

export type CommitMode = 'add' | 'replace';

/** A line that is not imported, or one imported with a note, shown in the dialog's review step. */
export interface ReviewLine {
  readonly line: number;
  readonly message: string;
  /** SPEC-003 `IssueCode` of the note or error (H-057). */
  readonly code?: ResolutionIssueCode;
  /** IMP-035: zero-based deck-code card group index. */
  readonly token?: number;
}

/** SPEC-003 `IssueCode`s that resolution against the catalog adds (IMP-025…030, IMP-067…069). */
export type ResolutionIssueCode =
  | 'UNKNOWN_CARD'
  | 'AMBIGUOUS_NAME'
  | 'FUZZY_MATCH'
  | 'UNKNOWN_PRINTING'
  | 'VARIANT_UNMAPPED'
  | 'PRINTING_NAME_MISMATCH'
  | 'AMBIGUOUS_PRINTING';

/**
 * SPEC-003 `ParsedLine` after resolution (H-057): status, how it resolved, and its resolution issues. `printing` is the
 * entry's hint, or null when the exact-name guard resolved the line by name (IMP-067).
 */
export interface ResolvedLine {
  readonly line: number;
  readonly token?: number;
  readonly quantity: number;
  /** Absent for a code-only line or deck-code card (IMP-066). */
  readonly inputName?: string;
  readonly printing: PrintingHint | null;
  readonly status: 'resolved' | 'needs-review' | 'error';
  readonly resolved?: {
    readonly cardKey: CardKey;
    readonly displayName: string;
    /** Only when resolved by code (IMP-048, IMP-067). */
    readonly printingId?: PrintingId;
    readonly method: 'exact' | 'article' | 'legend' | 'printing';
    readonly confidence: 1;
  };
  readonly issues: readonly { readonly code: ResolutionIssueCode; readonly severity: 'error' | 'warning' }[];
}

/** Why a line waits for the user's pick (SPEC-003 `IssueCode`). */
export type PickReason = 'FUZZY_MATCH' | 'AMBIGUOUS_NAME' | 'PRINTING_NAME_MISMATCH' | 'AMBIGUOUS_PRINTING';

/** A `needs-review` line (IMP-027): not counted until the user picks one of its suggestions. */
export interface PickLine {
  readonly line: number;
  readonly quantity: number;
  readonly code: PickReason;
  readonly message: string;
  /** At most 3 (IMP-026, IMP-029); IMP-068 (b) lists the code's card first, then the name's card. */
  readonly suggestions: readonly Suggestion[];
  /** IMP-029: how many more cards share the name than the suggestions show ("+N more"). */
  readonly more: number;
  /** IMP-067 (4), IMP-083 (d) (SPEC-003 0.28): the mark the line's copies get once picked; never shown. */
  readonly mark?: MarkKind;
}

/** The user's picks: index in `toPick` → the picked suggestion's `cardKey`. */
export type Picks = ReadonlyMap<number, CardKey>;

export interface ResolvedCollectionImport {
  /** The import merged by `cardKey` (IMP-047), with per-printing counts where a code resolved (IMP-048). */
  readonly cards: Readonly<Record<CardKey, CollectionCard>>;
  /** Sum of the merged quantities (IMP-073 `<copies>`). */
  readonly copies: number;
  /** Distinct `cardKey`s in the import (IMP-073 `<cards>`). */
  readonly cardCount: number;
  /** Lines not imported (no card name close enough, IMP-030; code-only line with an unknown code, IMP-069 b). */
  readonly leftOut: readonly ReviewLine[];
  /** H-272: lines that wait for the user's pick (IMP-027); `cards` above holds none of them. */
  readonly toPick: readonly PickLine[];
  /** Lines imported with a warning (IMP-068 c, IMP-069 a). */
  readonly notes: readonly ReviewLine[];
  /**
   * Every entry, in order, as SPEC-003 `ParsedLine` status / resolved / issues (H-057). Absent when the import was not
   * resolved from parsed text (the Add list, IMP-082 (c)).
   */
  readonly lines?: readonly ResolvedLine[];
  /** SPEC-003 `summary.resolvedExact` / `needsReview`: lines resolved with no user action / waiting for a pick. */
  readonly resolvedExact?: number;
  readonly needsReview?: number;
  readonly catalogVersion: string;
}

/** The dialog's review step (IMP-051 summary): what would be committed, or why it can't be. */
export interface PreparedOk {
  readonly status: 'ok';
  readonly resolved: ResolvedCollectionImport;
  readonly catalog: CollectionCatalogView;
}
export type PreparedImport = PreparedOk | { status: 'error'; message: string };

export interface CommitHooks {
  readonly confirmed?: () => void;
  /**
   * SPEC-003 IMP-081 (H-960): shows the "Fill your decks?" step and resolves with the user's answer. Without it the
   * commit writes no fill (every added copy stays in Card Inbox, as a skip).
   */
  readonly askFill?: AskFill;
}

export type CommitOutcome = { status: 'written' } | { status: 'cancelled' } | { status: 'error'; message: string };

/**
 * The seam between the shared import dialog and a save (H-158 Owned Cards; H-253 Deck Import): the dialog calls
 * `prepare` on Continue and `commit` on its action, and closes only on `written`. `P` is what the review step shows,
 * `C` what its action passes (Owned Cards: Add / Replace; Deck Import: the deck to save). `text` is the text box as
 * parsed, for a save that keeps lines as written (DECK-042).
 */
export interface ImportCommitter<P extends { readonly status: 'ok' } = PreparedOk, C = CommitMode> {
  prepare(result: ParseResult, text: string): Promise<P | { status: 'error'; message: string }>;
  /** H-764: `hooks.confirmed` is called once a confirmation the commit asks for (Replace) is answered yes. */
  commit(prepared: P, choice: C, hooks?: CommitHooks): Promise<CommitOutcome>;
}

export type PrintingLookup =
  | { status: 'found'; cardKey: CardKey; printingId: PrintingId; variantUnmapped?: true }
  | { status: 'not-found' }
  | { status: 'ambiguous'; choices: readonly { cardKey: CardKey; printingId: PrintingId }[] };

/** CARD-036 `lookupPrinting` over the browser catalog view (same rules as `services/src/domain/lookup.ts`). */
export function printingLookup(
  catalog: CollectionCatalogView,
): (setCode: string, collectorNumber: string) => PrintingLookup {
  const byCollector = new Map<string, Printing[]>();
  for (const p of codedPrintings(catalog)) {
    const k = `${p.setCode.toUpperCase()}\u0000${collectorKey(p.collectorNumber).key}`;
    const list = byCollector.get(k);
    if (list) list.push(p);
    else byCollector.set(k, [p]);
  }
  const compare = makePrintingComparator(catalog.sets);
  return (setCode, collectorNumber) => {
    const wanted = collectorKey(collectorNumber.replace(/\s*\/\s*/gu, '/'));
    const all = byCollector.get(`${setCode.normalize('NFKC').trim().toUpperCase()}\u0000${wanted.key}`) ?? [];
    if (all.length === 0) return { status: 'not-found' };
    const suffix = (p: Printing) => collectorKey(p.collectorNumber).suffix;
    // CARD-089 (H-1764): Riot printings answer first; stand-ins answer for a suffix no Riot printing has, or where
    // Riot has no printing of that number.
    const riot = all.filter((p) => !p.standIn);
    const own = wanted.suffix !== null && !riot.some((p) => suffix(p) === wanted.suffix) ? all.filter((p) => p.standIn && suffix(p) === wanted.suffix) : [];
    const matches = own.length > 0 ? own : riot.length > 0 ? riot : all;
    // IMP-067 `VARIANT_UNMAPPED`: a suffix no printing has falls back to the base printing.
    const unmapped = wanted.suffix !== null && !matches.some((p) => suffix(p) === wanted.suffix);
    const rank = (p: Printing) =>
      wanted.suffix !== null && !unmapped
        ? suffix(p) === wanted.suffix ? 0 : 1
        : suffix(p) === null || p.variant.kind === 'base' ? 0 : 1;
    const sorted = [...matches].sort((a, b) => rank(a) - rank(b) || compare(a, b));
    // IMP-067 `ambiguous`: each card with its first printing for this code, in card key order.
    const firstByCard = new Map<CardKey, PrintingId>();
    for (const p of sorted) if (!firstByCard.has(p.cardKey)) firstByCard.set(p.cardKey, p.printingId);
    if (firstByCard.size > 1) {
      const choices = [...firstByCard].map(([cardKey, printingId]) => ({ cardKey, printingId })).sort((a, b) => (a.cardKey < b.cardKey ? -1 : 1));
      return { status: 'ambiguous', choices };
    }
    const hit = { status: 'found' as const, cardKey: sorted[0].cardKey, printingId: sorted[0].printingId };
    return unmapped ? { ...hit, variantUnmapped: true } : hit;
  };
}

/**
 * CARD-036 for an entry's printing hint: IMP-033 tries the other signed spelling (`s` / `*`) when no printing has the
 * first; IMP-067 (SPEC-003 0.27) does the same for a text code (`S` ↔ `*`), looks `-STAR` up as `*`, and looks every
 * suffix word up without the word (it is not part of the number).
 */
export function lookupHint(
  lookup: (setCode: string, collectorNumber: string) => PrintingLookup,
  hint: PrintingHint,
): PrintingLookup {
  const number = hint.suffixWord === 'star' ? withSuffix(hint.collectorNumber, '*') : hint.collectorNumber;
  let found = lookup(hint.setCode, number);
  const altNumber = hint.altCollectorNumber ?? signedAlternative(number);
  if (altNumber && found.status === 'found' && found.variantUnmapped) {
    const alt = lookup(hint.setCode, altNumber);
    // Two cards' stand-ins can share the signed number (CARD-089 (b)): then the name decides, or the user picks.
    if (alt.status === 'ambiguous' || (alt.status === 'found' && !alt.variantUnmapped)) found = alt;
  }
  return found;
}

/**
 * IMP-083 (d) (SPEC-003 0.28 Data contract): the mark a resolved line gives its copies: foil = `hint.foil`, promo = a
 * promo suffix word; null for a line with no hint.
 */
export function lineMark(hint: PrintingHint | null): MarkKind | null {
  return hint ? markOf(hint.foil === true, isPromo(hint)) : null;
}

/** IMP-067 (1): `-p`, `-Nexus`, `-Worlds` name a promo the card data doesn't have. */
export function isPromo(hint: PrintingHint | null): boolean {
  return hint?.suffixWord === 'p' || hint?.suffixWord === 'nexus' || hint?.suffixWord === 'worlds';
}

/** The number with its trailing variant letters (before a fraction's `/`, else at the end) replaced by `suffix`. */
function withSuffix(collectorNumber: string, suffix: string): string {
  const n = collectorNumber.replace(/\s*\/\s*/gu, '/');
  const fraction = /^(\d+)[A-Za-z*]*(\/\d+)$/u.exec(n);
  if (fraction) return `${fraction[1]}${suffix}${fraction[2]}`;
  return n.replace(/[A-Za-z*]*$/u, suffix);
}

/** IMP-067 (2): a signed hint `S` is tried as `*`, and `*` as `S`; null for any other number. */
function signedAlternative(collectorNumber: string): string | null {
  const suffix = collectorKey(collectorNumber.replace(/\s*\/\s*/gu, '/')).suffix;
  if (suffix === 'S') return withSuffix(collectorNumber, '*');
  if (suffix === '*') return withSuffix(collectorNumber, 'S');
  return null;
}

const quoted = (s: string) => `"${s}"`;

/** REVIEW_TEXT-style strings of the H-272 pick lines (SPEC-003 words them where it can; see each). */
export const PICK_TEXT = {
  /** IMP-025 / IMP-029 `AMBIGUOUS_NAME` (spec wording). */
  ambiguousName: (input: string) => `${quoted(input)} matches more than one card. Pick one.`,
  /** IMP-026 `FUZZY_MATCH`: the spec gives no wording (default, proposed). */
  fuzzy: (input: string) => `No card is named ${quoted(input)}. Pick the card you meant.`,
  /** IMP-030 `UNKNOWN_CARD` (H-158 wording). */
  unknown: (input: string) => `No card named ${quoted(input)} in the card data.`,
  /** IMP-068 (b) (spec wording). */
  mismatch: (code: string, codeCard: string, nameCard: string) =>
    `${code} is ${codeCard}, but the line says ${nameCard}. Pick one.`,
  /** IMP-068 (c) (spec wording, AC 31). */
  codeUsed: (code: string) => `Used code ${code}.`,
  /** IMP-067 `AMBIGUOUS_PRINTING` (spec wording). */
  ambiguousCode: (code: string) => `${code} matches more than one card. Pick one.`,
  /** IMP-067 `VARIANT_UNMAPPED` (SPEC-003 0.26 wording, H-1148). */
  variantUnmapped: (code: string) => `${code} isn't in the card data, so the closest printing was used.`,
  /** IMP-069 (a) (spec wording). */
  unknownCodeNameUsed: (code: string) => `${code} isn't in the card data, so the card name was used.`,
  /** IMP-069 (b) (spec wording). */
  unknownCode: (code: string) => `${code} isn't in the card data. Add the card name or fix the code.`,
  /** IMP-067 (1) promo suffix word (SPEC-003 0.27 wording, default, proposed). */
  promo: (code: string, card: string) => `${code} added as ${card}, no printing.`,
} as const;

/** IMP-025 (exact and article, CARD-034), IMP-026…030, IMP-067…069 and IMP-047 / IMP-048 merge. */
export function resolveCollectionImport(
  result: ParseResult,
  catalog: CollectionCatalogView,
): ResolvedCollectionImport {
  const lookup = printingLookup(catalog);
  const aliases = legendAliases(Object.values(catalog.cards));
  const byName = nameLookup(Object.keys(catalog.cards), aliases);
  const byAlias = nameLookup([], aliases);
  // H-1412: fuzzy suggestions are labelled with the shown name (a Legend's "<champion>, <name>").
  const names: CatalogName[] = Object.values(catalog.cards).map((c) => ({ cardKey: c.cardKey, name: displayName(c) }));
  // IMP-029 (SPEC-003 0.31): the prefix check uses the canonical `name` only, never `friendlyName` (H-1414).
  const canonicalNames: CatalogName[] = Object.values(catalog.cards).map((c) => ({ cardKey: c.cardKey, name: c.name }));
  const cards: Record<CardKey, CollectionCard> = {};
  const leftOut: ReviewLine[] = [];
  const notes: ReviewLine[] = [];
  const toPick: PickLine[] = [];
  const nameOf = (key: CardKey) => {
    const c = catalog.cards[key];
    return c ? displayName(c) : key;
  };
  /** A "pick one" suggestion: an exact identification, so similarity 1 and `high`, never pre-selected. */
  const exactChoice = (cardKey: CardKey, printingId: PrintingId | null = null): Suggestion => ({
    cardKey,
    displayName: nameOf(cardKey),
    similarity: 1,
    confidence: 'high',
    preselected: false,
    printingId,
  });

  const lines: ResolvedLine[] = [];
  type Draft = { -readonly [K in keyof ResolvedLine]: ResolvedLine[K] } & { issues: ResolvedLine['issues'][number][] };
  let cur: Draft | null = null;
  const where = (e: ParsedEntry) => ({ line: e.line, ...(e.token === undefined ? {} : { token: e.token }) });
  const note = (e: ParsedEntry, code: ResolutionIssueCode, message: string) => {
    notes.push({ ...where(e), message, code });
    cur?.issues.push({ code, severity: 'warning' });
  };
  const drop = (e: ParsedEntry, code: ResolutionIssueCode, message: string) => {
    leftOut.push({ ...where(e), message, code });
    if (cur) cur.status = 'error';
    cur?.issues.push({ code, severity: 'error' });
  };
  const add = (key: CardKey, qty: number, printingId: PrintingId | null, method: NonNullable<ResolvedLine['resolved']>['method']) => {
    const c = (cards[key] ??= { quantity: 0, byPrinting: {} });
    c.quantity += qty;
    if (printingId) c.byPrinting[printingId] = (c.byPrinting[printingId] ?? 0) + qty;
    // IMP-083 (d), (e): the line's marks, added per copy key; the exact-name guard dropped the hint (no mark).
    const marks = addMark(c.marks, printingId ?? 'u', lineMark(cur?.printing ?? null), qty);
    if (marks) c.marks = marks;
    if (cur) {
      const displayName = nameOf(key);
      cur.resolved = { cardKey: key, displayName, ...(printingId ? { printingId } : {}), method, confidence: 1 };
    }
  };
  const exact = (name: string): CardKey | null => {
    const key = nameKey(name);
    return key && catalog.cards[key] ? key : null;
  };
  const ask = (e: ParsedEntry, code: PickReason, message: string, all: readonly Suggestion[]) => {
    if (cur) cur.status = 'needs-review';
    // IMP-067 / IMP-068: the printing issues are warnings; the status says the line waits (Data contract).
    const severity = code === 'PRINTING_NAME_MISMATCH' || code === 'AMBIGUOUS_PRINTING' ? 'warning' : 'error';
    cur?.issues.push({ code, severity });
    return toPick.push({
      line: e.line,
      quantity: e.quantity,
      code,
      message,
      suggestions: all.slice(0, MAX_SUGGESTIONS),
      more: Math.max(0, all.length - MAX_SUGGESTIONS),
      ...(lineMark(e.printing) ? { mark: lineMark(e.printing)! } : {}),
    });
  };

  /**
   * IMP-025 (exact, then CARD-034), IMP-029 (shared prefix), IMP-026 (fuzzy), IMP-030 (nothing close). `before` is
   * a sentence about the line's code put in front of the message (IMP-069 a).
   */
  const addByName = (e: ParsedEntry, before: string | null = null): void => {
    const lead = (m: string) => (before ? `${before} ${m}` : m);
    const found = byName(e.name);
    if (before) cur?.issues.push({ code: 'UNKNOWN_PRINTING', severity: 'warning' }); // IMP-069 (a)
    if (found.status === 'found') {
      if (before) notes.push({ ...where(e), message: before, code: 'UNKNOWN_PRINTING' });
      return add(found.cardKey, e.quantity, null, found.method);
    }
    if (found.status === 'ambiguous') {
      const all = [...found.cardKeys].sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map((k) => exactChoice(k));
      return void ask(e, 'AMBIGUOUS_NAME', lead(PICK_TEXT.ambiguousName(e.name)), all);
    }
    const shared = sharedPrefixCards(e.name, canonicalNames);
    if (shared.length > 1) {
      return void ask(e, 'AMBIGUOUS_NAME', lead(PICK_TEXT.ambiguousName(e.name)), shared.map((c) => exactChoice(c.cardKey)));
    }
    const fuzzy = fuzzySuggestions(e.name, names);
    if (fuzzy.length) return void ask(e, 'FUZZY_MATCH', lead(PICK_TEXT.fuzzy(e.name)), fuzzy);
    drop(e, 'UNKNOWN_CARD', lead(PICK_TEXT.unknown(e.name)));
  };

  const resolve = (e: ParsedEntry): void => {
    if (e.quantity <= 0) return; // ZERO_QUANTITY lines add nothing (IMP-008)
    if (!e.printing) return addByName(e);
    // IMP-067 exact-name guard: the card part as typed (name and code together) is itself a card name.
    if (e.name) {
      const whole = exact(`${e.name} ${e.printing.text}`) ?? exact(`${e.printing.text} ${e.name}`);
      if (whole) {
        if (cur) cur.printing = null;
        return add(whole, e.quantity, null, 'exact');
      }
    }
    const code = e.printing.text;
    const found = lookupHint(lookup, e.printing);
    // IMP-067 (1) (SPEC-003 0.27): a promo suffix word gives the card only, never a printing.
    const promo = isPromo(e.printing);
    if (found.status === 'found') {
      const printingId = promo ? null : found.printingId;
      if (found.variantUnmapped && !promo) note(e, 'VARIANT_UNMAPPED', PICK_TEXT.variantUnmapped(code));
      // IMP-068 (a): the name is the code's card, or finds it through the CARD-039 Legend alias (0.27).
      const alias = e.name ? byAlias(e.name) : null;
      const aliasCards = alias?.status === 'found' ? [alias.cardKey] : alias?.status === 'ambiguous' ? alias.cardKeys : [];
      if (!e.name || nameKey(e.name) === found.cardKey || aliasCards.includes(found.cardKey)) {
        if (promo) note(e, 'UNKNOWN_PRINTING', PICK_TEXT.promo(code, nameOf(found.cardKey)));
        return add(found.cardKey, e.quantity, printingId, 'printing');
      }
      const named = exact(e.name) ?? (aliasCards.length === 1 ? aliasCards[0] : null);
      if (named) {
        // IMP-068 (b): the user picks the code's card (its printing) or the name's card; nothing counts until then.
        return void ask(e, 'PRINTING_NAME_MISMATCH', PICK_TEXT.mismatch(code, nameOf(found.cardKey), nameOf(named)), [
          exactChoice(found.cardKey, printingId),
          exactChoice(named),
        ]);
      }
      // IMP-068 (c): the code's card, with a warning (a promo lists both warnings).
      if (promo) note(e, 'UNKNOWN_PRINTING', PICK_TEXT.promo(code, nameOf(found.cardKey)));
      note(e, 'PRINTING_NAME_MISMATCH', PICK_TEXT.codeUsed(code));
      return add(found.cardKey, e.quantity, printingId, 'printing');
    }
    if (found.status === 'ambiguous') {
      // IMP-067: a name that is exactly one of the code's cards settles it; otherwise the user picks.
      // The shown name counts as well (H-1412): "Jarvan IV, Exemplar of Demacia" on RAD 179*, as the export writes it.
      const key = nameKey(e.name);
      const named = e.name
        ? (found.choices.find((c) => c.cardKey === key) ?? found.choices.find((c) => nameKey(nameOf(c.cardKey)) === key))
        : undefined;
      if (named) {
        if (promo) note(e, 'UNKNOWN_PRINTING', PICK_TEXT.promo(code, nameOf(named.cardKey)));
        return add(named.cardKey, e.quantity, promo ? null : named.printingId, 'printing');
      }
      const all = [...found.choices]
        .sort((a, b) => nameOf(a.cardKey).localeCompare(nameOf(b.cardKey)))
        .map((c) => exactChoice(c.cardKey, promo ? null : c.printingId));
      return void ask(e, 'AMBIGUOUS_PRINTING', PICK_TEXT.ambiguousCode(code), all);
    }
    // IMP-069
    if (!e.name) return drop(e, 'UNKNOWN_PRINTING', PICK_TEXT.unknownCode(code));
    addByName(e, PICK_TEXT.unknownCodeNameUsed(code));
  };

  for (const e of result.entries) {
    if (e.quantity <= 0) continue;
    cur = {
      ...where(e),
      quantity: e.quantity,
      ...(e.inputName ? { inputName: e.inputName } : {}),
      printing: e.printing,
      status: 'resolved',
      issues: [],
    };
    resolve(e);
    lines.push(cur);
    cur = null;
  }
  return totals(cards, { leftOut, notes, toPick, lines, catalogVersion: catalog.catalogVersion });
}

function totals(
  cards: Record<CardKey, CollectionCard>,
  rest: Pick<ResolvedCollectionImport, 'leftOut' | 'notes' | 'toPick' | 'lines' | 'catalogVersion'>,
): ResolvedCollectionImport {
  const copies = Object.values(cards).reduce((s, c) => s + c.quantity, 0);
  const { leftOut, notes, toPick, catalogVersion } = rest;
  const lines = rest.lines ?? [];
  const resolvedExact = lines.filter((l) => l.status === 'resolved').length;
  const needsReview = lines.filter((l) => l.status === 'needs-review').length;
  return { cards, copies, cardCount: Object.keys(cards).length, leftOut, notes, toPick, lines, resolvedExact, needsReview, catalogVersion };
}

/**
 * IMP-027 / AC 5: the import with the user's picks counted. A picked line adds its quantity to the picked card, on
 * the suggestion's printing when it has one (IMP-068 b, AC 31; IMP-067 `ambiguous`). A pick that names no suggestion
 * of its line is ignored; unpicked lines stay out. Pure: `resolved` is not changed.
 */
export function applyPicks(resolved: ResolvedCollectionImport, picks: Picks): ResolvedCollectionImport {
  const cards: Record<CardKey, CollectionCard> = {};
  for (const [k, c] of Object.entries(resolved.cards)) cards[k] = cloneCard(c);
  resolved.toPick.forEach((l, i) => {
    const chosen = l.suggestions.find((s) => s.cardKey === picks.get(i));
    if (!chosen) return;
    const c = (cards[chosen.cardKey] ??= { quantity: 0, byPrinting: {} });
    c.quantity += l.quantity;
    if (chosen.printingId) c.byPrinting[chosen.printingId] = (c.byPrinting[chosen.printingId] ?? 0) + l.quantity;
    // IMP-067 (4): a user pick keeps the line's marks, on the picked printing (or `u`).
    const marks = addMark(c.marks, chosen.printingId ?? 'u', l.mark ?? null, l.quantity);
    if (marks) c.marks = marks;
  });
  return totals(cards, resolved);
}

/**
 * IMP-028 "Accept all pre-selected", one explicit action: every line with a pre-selected suggestion and no pick yet
 * gets that suggestion; picks the user already made are kept.
 */
export function pickAllPreselected(toPick: readonly PickLine[], picks: Picks): Map<number, CardKey> {
  const next = new Map(picks);
  toPick.forEach((l, i) => {
    const top = l.suggestions.find((s) => s.preselected);
    if (top && !next.has(i)) next.set(i, top.cardKey);
  });
  return next;
}

/** An ISO time later than `previous` (DECK-074-style monotonic `updatedAt`, so a later write never looks older). */
export function nextUpdatedAt(now: number, previous: string | null | undefined): string {
  const prev = previous ? Date.parse(previous) : NaN;
  return new Date(Number.isFinite(prev) && prev >= now ? prev + 1 : now).toISOString();
}

/** A copy of a collection card; `marks` only when it has one (IMP-083 (b): an empty map is absent). */
export function cloneCard(c: CollectionCard): CollectionCard {
  const marks = copyMarks(c.marks);
  return { quantity: c.quantity, byPrinting: { ...c.byPrinting }, ...(marks ? { marks } : {}) };
}

/** IMP-049 Add: owned += imported, per `cardKey` and per printing; IMP-083 (f): the import's marks are added. */
export function addToCollection(
  before: StoredCollection | null,
  imp: ResolvedCollectionImport,
  updatedAt: string,
): StoredCollection {
  const cards: Record<CardKey, CollectionCard> = {};
  for (const [k, c] of Object.entries(before?.cards ?? {})) cards[k] = cloneCard(c);
  for (const [k, c] of Object.entries(imp.cards)) {
    const cur = (cards[k] ??= { quantity: 0, byPrinting: {} });
    cur.quantity += c.quantity;
    for (const [p, n] of Object.entries(c.byPrinting)) cur.byPrinting[p] = (cur.byPrinting[p] ?? 0) + n;
    const marks = addMarks(cur.marks, c.marks);
    if (marks) cur.marks = marks;
  }
  return { schemaVersion: 1, updatedAt, catalogVersion: imp.catalogVersion, cards };
}

/**
 * IMP-049 Replace: the collection becomes exactly the imported set; IMP-083 (f): marks too (none kept from before).
 * With `before` and `catalog`, copies stay under the ids the user already has for the same printing (IMP-055).
 */
export function replaceCollection(
  imp: ResolvedCollectionImport,
  updatedAt: string,
  before: StoredCollection | null = null,
  catalog: CollectionCatalogView | null = null,
): StoredCollection {
  const cards: Record<CardKey, CollectionCard> = {};
  for (const [k, c] of Object.entries(imp.cards)) cards[k] = keepHeldIds(k, cloneCard(c), before?.cards[k], catalog);
  return { schemaVersion: 1, updatedAt, catalogVersion: imp.catalogVersion, cards };
}

/**
 * IMP-055, CARD-088: a file names a printing by Riot's id, but the user's copies (and their folders, decks and tags) can
 * be stored under a stand-in id of that printing. Each held id keeps up to the copies it has now; the rest go under the
 * imported id. The copies per printing and the file's marks per kind stay the same.
 */
function keepHeldIds(cardKey: CardKey, c: CollectionCard, held: CollectionCard | undefined, catalog: CollectionCatalogView | null): CollectionCard {
  const rest = new Map(Object.entries(c.byPrinting));
  const left = new Map(Object.entries(held?.byPrinting ?? {}));
  const parts: { from: PrintingId; id: PrintingId; n: number }[] = [];
  const keep = (from: PrintingId, id: PrintingId) => {
    const n = Math.min(rest.get(from) ?? 0, left.get(id) ?? 0);
    if (n < 1) return;
    parts.push({ from, id, n });
    rest.set(from, rest.get(from)! - n);
    left.set(id, left.get(id)! - n);
  };
  for (const from of rest.keys()) keep(from, from);
  for (const from of rest.keys()) {
    const same = sameAsId(catalog, cardKey, from);
    for (const id of left.keys()) if (id !== from && sameAsId(catalog, cardKey, id) === same) keep(from, id);
  }
  if (parts.every((p) => p.id === p.from)) return c;
  for (const [from, n] of rest) if (n > 0) parts.push({ from, id: from, n });

  const byPrinting: Record<PrintingId, number> = {};
  for (const p of parts) byPrinting[p.id] = (byPrinting[p.id] ?? 0) + p.n;
  let marks: CopyMarks | undefined;
  for (const [from, counts] of Object.entries(c.marks ?? {})) {
    const own = parts.filter((p) => p.from === from).map((p) => ({ id: p.id, room: p.n }));
    if (!own.length) own.push({ id: from, room: Infinity }); // the unassigned copies (`u`)
    const want = { ...counts };
    // First where that id has copies of the kind now, then anywhere.
    for (const limit of [(id: string, k: MarkKind) => held?.marks?.[id]?.[k] ?? 0, () => Infinity]) {
      for (const k of MARK_KINDS) {
        for (const p of own) {
          const n = Math.min(want[k] ?? 0, p.room, limit(p.id, k));
          if (n < 1) continue;
          marks = addMark(marks, p.id, k, n);
          want[k] = want[k]! - n;
          p.room -= n;
        }
      }
    }
  }
  return { quantity: c.quantity, byPrinting, ...(marks ? { marks } : {}) };
}

export interface ReplaceChanges {
  readonly removed: readonly string[];
  readonly changed: readonly { name: string; before: number; after: number }[];
}

/** IMP-050: names removed and names whose total changes, by display name (catalog name, else the key). */
export function replaceChanges(
  before: StoredCollection | null,
  after: StoredCollection,
  nameOf: (key: CardKey) => string,
): ReplaceChanges {
  const removed: string[] = [];
  const changed: { name: string; before: number; after: number }[] = [];
  for (const [k, c] of Object.entries(before?.cards ?? {})) {
    const a = after.cards[k]?.quantity ?? 0;
    if (a === 0) removed.push(nameOf(k));
    else if (a !== c.quantity) changed.push({ name: nameOf(k), before: c.quantity, after: a });
  }
  const byName = (x: string, y: string) => x.localeCompare(y);
  removed.sort(byName);
  changed.sort((x, y) => byName(x.name, y.name));
  return { removed, changed };
}

const LIST_MAX = 5;
const n = (v: number) => v.toLocaleString('en-US');
function listed(items: readonly string[]): string {
  const shown = items.slice(0, LIST_MAX).join(', ');
  return items.length > LIST_MAX ? `${shown}, +${n(items.length - LIST_MAX)} more` : shown;
}

/** IMP-050 / AC 19: "1 name removed (Abandon), 1 changed (Gust 2 → 1)." */
export function replaceConfirmText(ch: ReplaceChanges): string {
  const parts: string[] = [];
  if (ch.removed.length)
    parts.push(`${n(ch.removed.length)} ${ch.removed.length === 1 ? 'name' : 'names'} removed (${listed(ch.removed)})`);
  if (ch.changed.length)
    parts.push(`${n(ch.changed.length)} changed (${listed(ch.changed.map((c) => `${c.name} ${n(c.before)} → ${n(c.after)}`))})`);
  return parts.length ? `${parts.join(', ')}.` : 'No card you have now is removed or changed.';
}

const cardsText = (c: number) => `${n(c)} ${c === 1 ? 'card' : 'cards'}`;

/** IMP-073: "Added 42 copies of 30 cards." / "Collection replaced: 412 cards." */
export function commitNotice(mode: CommitMode, imp: ResolvedCollectionImport, written: StoredCollection): string {
  return mode === 'add'
    ? `Added ${countLine(imp.copies, imp.cardCount)}.`
    : `Collection replaced: ${cardsText(Object.keys(written.cards).length)}.`;
}

export const UNDO_TEXT = {
  action: 'Undo',
  undone: 'Import undone.',
  nothing: 'Nothing to undo.',
  failed: "Couldn't undo the import. Nothing was changed.",
  confirmTitle: 'Undo the import?',
  /** COLL-058: quantities changed after the import (manual edit, another tab or device). */
  changedSince: 'Undo also reverts later changes.',
  confirm: 'Undo import',
} as const;

export { EMPTY_SNAPSHOT_AT } from '../storage/records';

/**
 * IMP-075 (a) / COLL-058: the stored quantities changed after the commit when the stored record is not the one the
 * commit wrote. Compared by `updatedAt` inequality (not only "later"), so a write from a device with a slow clock
 * still counts as a change.
 */
export function changedSinceCommit(current: StoredCollection | null, commitUpdatedAt: string): boolean {
  return current?.updatedAt !== commitUpdatedAt;
}

/** IMP-075 (d): the stored snapshot is still the one this commit kept (not cleared, not replaced by a later commit). */
export function snapshotIsOurs(snapshot: StoredCollection | null, snapshotUpdatedAt: string): boolean {
  return snapshot !== null && snapshot.updatedAt === snapshotUpdatedAt;
}
