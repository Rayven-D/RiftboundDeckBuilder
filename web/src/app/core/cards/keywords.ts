/**
 * SPEC-011 Keyword Explanations (0.3.6, ADR-0008 option A2): keywords and their definitions come from the reminder
 * text Riot prints in the card `text` (KW-002, KW-003). Tier 1 is the card's own reminder; tier 2 is the reminder
 * index's canonical wording for a keyword the card prints bare (KW-012, KW-013). The index is derived from the card
 * snapshot (KW-010; in the app: once, when the snapshot loads, see `KEYWORD_INDEX`), never from a hand-written file.
 *
 * Pure, no Angular and no runtime imports, so `web/scripts/keyword-report.mjs` can run it on `data/cards.json` with
 * Node's type stripping (the KW-035 report). Only `text` and `effect` are read, never `altText` or `extra.watcherText`
 * (KW-005).
 */

// --- Contract (SPEC-011 "Data contract")

export interface ReminderIndex {
  /** ISO date part of the snapshot's `lastUpdated` (KW-051); '' when unknown. */
  asOf: string;
  /**
   * One per `keywordId` and valued flag (KW-012; no `objectPhrase`), and for an object keyword one per object phrase
   * too (KW-012a). Sorted by `keywordId`, value-less first, the KW-012 entry first, then the object phrase entries by
   * KW-012's rank (most cards, then lowest first printing id).
   */
  entries: ReminderEntry[];
}

export interface ReminderEntry {
  /** `keywordKey(term)` (KW-033). */
  keywordId: string;
  /** The term's spelling on the source card, value split off (e.g. "Assault"). */
  displayName: string;
  /** The keyword is printed with a value, e.g. Assault 2. */
  valued: boolean;
  /**
   * KW-012a (0.3.6): the normalised object phrase (lower-case, whitespace collapsed, e.g. "a gear") of the object-shape
   * reminders this entry stands for. Only on an object keyword's per-phrase entries; absent otherwise.
   */
  objectPhrase?: string;
  /** Reminder text, outer parentheses removed; `{N}` marks the value (KW-012). */
  template: string;
  /** Cards carrying exactly this wording. */
  cardCount: number;
  /** The card whose text is the source (KW-012 tie-break). */
  sourceCardKey: string;
  /** That card's name, shown in the source line (KW-050). */
  sourceName: string;
}

/** What the dialog gets per card (derived, not stored). Only shown rows are returned. */
export interface CardKeyword {
  keywordId: string;
  /** Term spelling + distinct values, e.g. "Assault 2", "Level 6, 11" (KW-034). */
  label: string;
  /** Distinct values in first-appearance order; [] when none. */
  values: number[];
  /** Verbatim; `{N}` filled with the card's own value for tier 2 (KW-013). */
  reminder: string;
  tier: 1 | 2;
  /** This card for tier 1, the index's source card for tier 2. */
  sourceCardKey: string;
  sourceName: string;
}

export interface KeywordReportRow {
  code: 'keyword-mixed-value' | 'keyword-no-reminder' | 'keyword-wording-variants';
  keywordId: string;
  /** keyword-no-reminder only. */
  reason?: 'no-reminder-anywhere' | 'no-entry-for-kind';
  /**
   * The raw strings seen (term as printed, e.g. "Empowered"). For `keyword-wording-variants`: the wordings (templates),
   * the winning one first, then by card count (most first), then by their lowest first printing id.
   */
  rawStrings: string[];
  /** keyword-wording-variants only: the card count of each wording in `rawStrings`, same order. */
  wordingCounts?: number[];
  cardCount: number;
  /** At most 20, in card order. */
  cardKeys: string[];
}

/** A card as this module needs it: any `PlayableCard` fits. */
export interface KeywordCard {
  readonly cardKey: string;
  readonly name: string;
  /** H-1412: a Legend's "<champion>, <name>"; the shown name is `friendlyName || name` (`displayName`). */
  readonly friendlyName?: string | null;
  readonly text?: string | null;
  /** KW-005 (H-1799): a gear's second text, read after `text`. */
  readonly effect?: string | null;
  readonly keywords?: readonly string[] | null;
  readonly printingIds?: readonly string[] | null;
}

/** The snapshot fields the index reads (any `CardSnapshotFile` fits). */
export interface KeywordSnapshot {
  readonly source?: { readonly lastUpdated?: string | null } | null;
  readonly cards?: readonly KeywordCard[] | null;
}

/**
 * KW-003: tier 2 (another card's reminder for a keyword printed bare) can be switched off on its own; tier 1 stays.
 * On while ADR-0008 is read as A2 with both tiers (H-1019 asks Riot whether tier 2 is allowed).
 */
export const KEYWORD_TIER_2 = true;

/** KW-056: no snapshot, no index, no section. */
export const EMPTY_REMINDER_INDEX: ReminderIndex = { asOf: '', entries: [] };

const REPORT_CARD_KEYS = 20;

// --- Terms and values (KW-032, KW-033)

/** KW-033 steps before the value split: NFKC, lower-case, collapse whitespace, trim, one enclosing `[...]`, trailing `.,:;`. */
function normalize(raw: string): string {
  let s = raw.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
  if (s.length >= 2 && s.startsWith('[') && s.endsWith(']') && s.indexOf(']') === s.length - 1) s = s.slice(1, -1).trim();
  return s.replace(/[.,:;]+$/u, '').trim();
}

/**
 * KW-032 / KW-033: split a keyword string into its id and value. A trailing run of spaces plus ASCII digits is the
 * value; there is no default value (no "omitted = 1"). Null for a blank string (KW-030).
 */
export function parseKeyword(raw: string): { keywordId: string; value: number | null } | null {
  const s = normalize(raw);
  const m = /^(.*\S) +([0-9]+)$/u.exec(s);
  const keywordId = (m ? m[1] : s).trim();
  if (!keywordId) return null;
  return { keywordId, value: m ? Number(m[2]) : null };
}

/** KW-033 `keywordKey(term)`: the normalized id used for matching. Inner spaces and hyphens are kept. */
export function keywordKey(term: string): string {
  return parseKeyword(term)?.keywordId ?? '';
}

/** The term as printed, value split off ("Assault 2" -> "Assault"): the chip's spelling (KW-034). */
function spelling(raw: string): string {
  return raw.replace(/\s+/gu, ' ').trim().replace(/ +[0-9]+$/u, '');
}

// --- Reading card text (KW-004)

/** KW-004: a bracketed term starts with a letter and has at least 2 characters (letters, digits, spaces, `-`, `'`). */
const TERM = /^\p{L}[\p{L}\p{N} '’-]+$/u;
const isTerm = (inner: string) => TERM.test(inner);
/** KW-004: a cost token is a bracketed symbol of 1 to 3 characters that is not a term (`[1]`, `[C]`, `[>]`). */
const isCostToken = (inner: string) => inner.length >= 1 && inner.length <= 3 && !isTerm(inner);

/** One bracketed term in a card's text. */
export interface TextKeyword {
  /** The bracket content as printed, e.g. "Assault 2". */
  raw: string;
  keywordId: string;
  value: number | null;
  /** The reminder text (outer parentheses removed), or null for a bare term. */
  reminder: string | null;
  /**
   * KW-012a (0.3.5): the term's object phrase, normalised, when its line has the object shape (first term on its line,
   * one space and a plain word after `]`, then `. (`); absent otherwise. Set whether or not the term took the parenthesis.
   */
  objectPhrase?: string;
}

interface Bracket {
  start: number;
  end: number; // index after ']'
  inner: string;
}

function brackets(text: string): Bracket[] {
  const out: Bracket[] = [];
  const re = /\[([^[\]\n]*)\]/gu;
  for (let m = re.exec(text); m; m = re.exec(text)) out.push({ start: m.index, end: m.index + m[0].length, inner: m[1] });
  return out;
}

/** Index of the `)` closing the `(` at `open`, nested pairs counted; -1 when unbalanced (KW-004). */
function closingParen(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return i;
  }
  return -1;
}

/**
 * KW-004 direct shape: after `]`, an optional `.`, cost tokens (single spaces allowed between), an optional single
 * space, then `(`. Returns the index of `(`, or -1.
 */
function directParen(text: string, from: number): number {
  let i = from;
  if (text[i] === '.') i++;
  for (;;) {
    const j = text[i] === ' ' && text[i + 1] === '[' ? i + 1 : i;
    if (text[j] !== '[') break;
    const close = text.indexOf(']', j);
    if (close < 0 || !isCostToken(text.slice(j + 1, close))) break;
    i = close + 1;
  }
  if (text[i] === ' ') i++;
  return text[i] === '(' ? i : -1;
}

/**
 * KW-004 trailing shape (0.3.2): the index of the `(` a term with no direct reminder takes, or -1. The parenthesis is
 * the first `(` after the term on its line, balanced inside the line and not taken by another term, and the term is
 * the first bracketed term on its line. Then one of two shapes:
 * - opener: `[>]` or ` — ` right after the term's `]`, no other term before the `(`, and the `(` follows `. `; a ` — `
 *   opener needs no period (the `(` follows one space);
 * - object: not an opener, one space and a plain word (a letter) right after `]`, the `(` follows `. `, and the
 *   character before that period does not close a symbol token (other terms and tokens may lie in between).
 */
function trailingParen(text: string, b: Bracket, all: readonly Bracket[], tokens: readonly Bracket[], taken: ReadonlySet<number>): number {
  const lineStart = text.lastIndexOf('\n', b.start - 1) + 1;
  const nl = text.indexOf('\n', b.end);
  const lineEnd = nl < 0 ? text.length : nl;
  if (all.some((o) => o.start >= lineStart && o.start < b.start)) return -1; // not the first term on its line
  const open = text.indexOf('(', b.end);
  if (open < 0 || open >= lineEnd || taken.has(open)) return -1;
  const close = closingParen(text, open);
  if (close < 0 || close >= lineEnd) return -1;
  const afterPeriod = text.slice(open - 2, open) === '. ';
  const dash = text.startsWith(' — ', b.end);
  if (dash || text.startsWith('[>]', b.end)) {
    const between = all.some((o) => o.start > b.start && o.start < open);
    return !between && (afterPeriod || (dash && text[open - 1] === ' ')) ? open : -1;
  }
  if (text[b.end] !== ' ' || !/\p{L}/u.test(text[b.end + 1] ?? '') || !afterPeriod) return -1;
  return tokens.some((t) => t.end === open - 2) ? -1 : open;
}

/** KW-012a: trimmed, whitespace collapsed, lower-case (phrases are compared case-insensitively). */
const normalizePhrase = (s: string) => s.replace(/\s+/gu, ' ').trim().toLowerCase();

/**
 * KW-012a (0.3.6): the clause-initial lead-in. The text before the term on its line is empty or ends with `: `, `, `,
 * `- `, `→ `, `— `, `. ` or the word `to `, so the term is the verb of its clause; a grant line
 * (`Give a unit [Assault 3] this turn. (`) is not.
 */
const LEAD_IN = /(?:^|: |, |- |→ |— |\. |(?:^|\s)to )$/u;

/**
 * KW-012a (0.3.6): the object phrase of `b`, read the way KW-004's object shape reads it: `b` is the first term on its
 * line, not an opener, the verb of its clause (LEAD_IN), one space and a plain word follow its `]`, and the first `(`
 * after it on the line follows `. ` with no symbol token right before that period. The phrase is the text between `]`
 * and the `. (`. Null otherwise (also when the line has no `. (`, KW-012a step 3).
 */
function objectPhraseOf(text: string, b: Bracket, all: readonly Bracket[], tokens: readonly Bracket[]): string | null {
  const lineStart = text.lastIndexOf('\n', b.start - 1) + 1;
  const nl = text.indexOf('\n', b.end);
  const lineEnd = nl < 0 ? text.length : nl;
  if (all.some((o) => o.start >= lineStart && o.start < b.start)) return null;
  if (!LEAD_IN.test(text.slice(lineStart, b.start))) return null;
  if (text[b.end] !== ' ' || !/\p{L}/u.test(text[b.end + 1] ?? '')) return null;
  const open = text.indexOf('(', b.end);
  if (open < 0 || open >= lineEnd || text.slice(open - 2, open) !== '. ') return null;
  if (tokens.some((t) => t.end === open - 2)) return null;
  const phrase = normalizePhrase(text.slice(b.end, open - 2));
  return phrase || null;
}

/**
 * KW-004 rule 1 (0.3.3): a parenthesis that contains the term itself in brackets (same keyword id) is never that
 * term's reminder, in either shape (Mystic Vortex's `(Hidden cards have [Reaction].)`).
 */
function namesItself(text: string, open: number, keywordId: string): boolean {
  const close = closingParen(text, open);
  if (close < 0) return false;
  return brackets(text.slice(open + 1, close)).some((i) => parseKeyword(i.inner)?.keywordId === keywordId);
}

/** The direct reminder's `(` for `b`, or -1 (KW-004 direct shape and rule 1). */
function directFor(text: string, b: Bracket): number {
  const open = directParen(text, b.end);
  const id = parseKeyword(b.inner)?.keywordId;
  return open >= 0 && !(id && namesItself(text, open, id)) ? open : -1;
}

/**
 * KW-004: every bracketed term in `text`, in order, with its reminder (direct, else trailing, else null). Terms inside
 * a recognised reminder are part of that explanation, not keywords of the card, and are skipped (builder's choice,
 * H-1001). Symbol tokens are never terms. A parenthesis belongs to one term only: direct reminders first, then each
 * trailing one as it is taken (0.3.1, 0.3.2). A parenthesis holding the term itself is never its reminder (0.3.3).
 */
export function textKeywords(text: string | null | undefined): TextKeyword[] {
  if (typeof text !== 'string' || !text) return [];
  const every = brackets(text);
  const all = every.filter((b) => isTerm(b.inner));
  const tokens = every.filter((b) => !isTerm(b.inner));
  /** Parentheses already taken: every term's direct reminder, then each trailing one as it is taken. */
  const taken = new Set<number>();
  for (const b of all) {
    const open = directFor(text, b);
    if (open >= 0) taken.add(open);
  }
  const out: TextKeyword[] = [];
  /** `all` index -> `out` index, for the merged-parenthesis split (KW-034). */
  const outOf = new Map<number, number>();
  /** The parentheses taken, by owner (`all` index) and `(` position. */
  const claims: { owner: number; open: number }[] = [];
  /** Recognised reminders as [open, close]: terms inside one are skipped (terms between a term and its trailing
   * reminder are not, they are keywords of the card in their own right, 0.3.2). */
  const reminders: [number, number][] = [];
  all.forEach((b, bi) => {
    if (reminders.some(([o, c]) => b.start > o && b.start < c)) return;
    const parsed = parseKeyword(b.inner);
    if (!parsed) return;
    let reminder: string | null = null;
    const open = directFor(text, b);
    if (open >= 0) {
      const close = closingParen(text, open);
      if (close >= 0) {
        reminder = text.slice(open + 1, close);
        reminders.push([open, close]);
        claims.push({ owner: bi, open });
      }
    } else {
      const first = trailingParen(text, b, all, tokens, taken);
      if (first >= 0 && !namesItself(text, first, parsed.keywordId)) {
        const close = closingParen(text, first);
        reminder = text.slice(first + 1, close);
        reminders.push([first, close]);
        taken.add(first);
        claims.push({ owner: bi, open: first });
      }
    }
    const objectPhrase = objectPhraseOf(text, b, all, tokens);
    outOf.set(bi, out.length);
    out.push({ raw: b.inner.trim(), keywordId: parsed.keywordId, value: parsed.value, reminder, ...(objectPhrase ? { objectPhrase } : {}) });
  });
  for (const { owner, open } of claims) splitMerged(text, all, owner, open, outOf, out);
  return out;
}

/** KW-005 (H-1799): a card's terms, `text` first, then `effect`; a reminder never reaches from one into the other. */
function keywordsOf(card: KeywordCard): TextKeyword[] {
  return [...textKeywords(card.text), ...textKeywords(card.effect)];
}

/** KW-034 (0.4.0): the connectors of an English list of terms: `[A] and [B]`, `[A], [B], and [C]`. */
const LIST_JOIN = new Set([' and ', ', ', ', and ']);

/** KW-034 (0.4.0): a reminder's sentences (`.`, `!` or `?` ends one; a missing space after it still splits). */
function sentences(reminder: string): string[] {
  return (reminder.match(/[^.!?]*[.!?]+|[^.!?]+$/gu) ?? []).map((s) => s.trim()).filter((s) => s !== '');
}

/**
 * KW-034 (0.4.0, H-1421; the split rule is *default, proposed*): a parenthesis that follows several terms written as
 * one list (`I have [Deflect] and [Assault 2]. (S1. S2.)`) is split into its sentences, matched to the terms in order
 * of appearance, so each term keeps only its own sentence. If the counts differ, no term keeps the merged text (each
 * falls back to tier 2). The list is the run of terms around the owner joined only by `, `, ` and ` or `, and `, with no
 * other term between its last term and the `(`. With no "and" it is a list only when it starts its line (H-1441):
 * `[Assault 2], [Shield 2] (...)` is one, `When I become [Empowered], [Predict 2]. (...)` is not.
 */
function splitMerged(text: string, all: readonly Bracket[], owner: number, open: number, outOf: ReadonlyMap<number, number>, out: TextKeyword[]): void {
  const join = (i: number) => text.slice(all[i].end, all[i + 1].start);
  let lo = owner;
  while (lo > 0 && LIST_JOIN.has(join(lo - 1))) lo--;
  let hi = owner;
  while (hi + 1 < all.length && all[hi + 1].start < open && LIST_JOIN.has(join(hi))) hi++;
  if (hi === lo) return splitActions(text, all, owner, open, outOf, out);
  if (hi + 1 < all.length && all[hi + 1].start < open) return; // another term before the `(`
  const joins = Array.from({ length: hi - lo }, (_, k) => join(lo + k));
  if (!joins.some((j) => j.includes('and')) && !startsLine(text, all[lo])) return;
  const members = Array.from({ length: hi - lo + 1 }, (_, k) => outOf.get(lo + k));
  if (members.some((m) => m === undefined)) return;
  const merged = out[outOf.get(owner)!].reminder;
  if (merged === null) return;
  const parts = sentences(merged);
  members.forEach((m, k) => (out[m!].reminder = parts.length === members.length ? parts[k] : null));
}

const startsLine = (text: string, b: Bracket) => b.start === 0 || text[b.start - 1] === '\n';

/** KW-034 (H-1441): what stands between two actions of one sentence: ` a friendly unit and `. */
const ACTION_JOIN = /^ \p{L}[^.!?()\n]*(?: and |, )$/u;

/**
 * KW-034 (H-1441, *default, proposed*): one sentence that starts its line with a term and names an action per term
 * (`[Buff] a friendly unit and [Stun] an enemy unit. (S1. S2.)`). As many sentences as terms: each takes its own. Any
 * other count changes nothing.
 */
function splitActions(text: string, all: readonly Bracket[], owner: number, open: number, outOf: ReadonlyMap<number, number>, out: TextKeyword[]): void {
  if (!startsLine(text, all[owner])) return;
  const members = [outOf.get(owner)!];
  for (let i = owner + 1; i < all.length && all[i].start < open; i++) {
    const m = outOf.get(i);
    if (m === undefined || !ACTION_JOIN.test(text.slice(all[i - 1].end, all[i].start))) return;
    members.push(m);
  }
  const parts = sentences(out[members[0]].reminder ?? '');
  if (members.length < 2 || parts.length !== members.length) return;
  members.forEach((m, k) => (out[m].reminder = parts[k]));
}

// --- The reminder index (KW-010 to KW-014)

/** KW-012: the card's own value becomes `{N}` (every maximal run of ASCII digits equal to the value). */
function toTemplate(reminder: string, value: number | null): string {
  if (value === null) return reminder;
  const v = String(value);
  return reminder.replace(/[0-9]+/gu, (d) => (d === v ? '{N}' : d));
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const firstPrinting = (c: KeywordCard) => c.printingIds?.[0] ?? '￿';
const groupKey = (id: string, valued: boolean) => `${id}\u0000${valued ? 1 : 0}`;

interface Wording {
  template: string;
  /** Cards carrying it, in card order, with the spelling each prints and the object phrase of the reminder (KW-012a). */
  cards: { card: KeywordCard; spelling: string; phrase: string | null }[];
  /** Lowest first printing id among those cards. */
  lowest: string;
}

interface ReminderGroup {
  keywordId: string;
  valued: boolean;
  wordings: Wording[];
}

/** KW-011: every card's tier 1 reminders, one per card per (keywordId, valued), grouped by wording. */
function collect(cards: readonly KeywordCard[]): Map<string, ReminderGroup> {
  const groups = new Map<string, ReminderGroup>();
  for (const card of cards) {
    const seen = new Set<string>();
    for (const k of keywordsOf(card)) {
      if (k.reminder === null) continue;
      const key = groupKey(k.keywordId, k.value !== null);
      if (seen.has(key)) continue;
      seen.add(key);
      let g = groups.get(key);
      if (!g) {
        g = { keywordId: k.keywordId, valued: k.value !== null, wordings: [] };
        groups.set(key, g);
      }
      const template = toTemplate(k.reminder, k.value);
      let w = g.wordings.find((x) => x.template === template);
      if (!w) {
        w = { template, cards: [], lowest: firstPrinting(card) };
        g.wordings.push(w);
      }
      // A phrase only counts when the reminder came through the object shape: a term with a direct or opener
      // reminder never has one (KW-004), so `objectPhrase` with a reminder means the object shape.
      w.cards.push({ card, spelling: spelling(k.raw), phrase: k.objectPhrase ?? null });
      if (cmp(firstPrinting(card), w.lowest) < 0) w.lowest = firstPrinting(card);
    }
  }
  return groups;
}

/** KW-012 order: most cards first; on a tie the lowest first printing id (plain string comparison). */
const byRank = (a: Wording, b: Wording) => b.cards.length - a.cards.length || cmp(a.lowest, b.lowest);

/** KW-032a: a wording that begins with a bracketed token would show another card's cost; never used for tier 2. */
const usableForTier2 = (w: Wording) => !w.template.startsWith('[');

function entryOf(g: ReminderGroup): ReminderEntry | null {
  return rankedEntryOf(g)?.entry ?? null;
}

/** KW-012's winner of a group as an entry, with the wording's rank kept for ordering per-phrase entries. */
function rankedEntryOf(g: ReminderGroup, objectPhrase?: string): { entry: ReminderEntry; win: Wording } | null {
  const win = g.wordings.filter(usableForTier2).sort(byRank)[0];
  if (!win) return null;
  const source = win.cards.reduce((a, b) => (cmp(firstPrinting(b.card), firstPrinting(a.card)) < 0 ? b : a));
  const entry: ReminderEntry = {
    keywordId: g.keywordId,
    displayName: source.spelling,
    valued: g.valued,
    ...(objectPhrase !== undefined ? { objectPhrase } : {}),
    template: win.template,
    cardCount: win.cards.length,
    sourceCardKey: source.card.cardKey,
    sourceName: source.card.friendlyName || source.card.name,
  };
  return { entry, win };
}

/** KW-012a: the group's reminders split by object phrase, one KW-012 winner per phrase (in rank order). */
function phraseEntriesOf(g: ReminderGroup): ReminderEntry[] {
  const phrases: string[] = [];
  for (const w of g.wordings) for (const c of w.cards) if (c.phrase !== null && !phrases.includes(c.phrase)) phrases.push(c.phrase);
  const ranked: { entry: ReminderEntry; win: Wording }[] = [];
  for (const phrase of phrases) {
    const wordings: Wording[] = [];
    for (const w of g.wordings) {
      const cards = w.cards.filter((c) => c.phrase === phrase);
      if (cards.length) wordings.push({ template: w.template, cards, lowest: cards.map((c) => firstPrinting(c.card)).sort(cmp)[0] });
    }
    const r = rankedEntryOf({ ...g, wordings }, phrase);
    if (r) ranked.push(r);
  }
  return ranked.sort((a, b) => byRank(a.win, b.win)).map((r) => r.entry);
}

/** KW-012 entries plus, for an object keyword (at least two distinct object phrases among its entries), KW-012a's. */
function indexEntries(groups: Iterable<ReminderGroup>): ReminderEntry[] {
  const plain: ReminderEntry[] = [];
  const byPhrase = new Map<string, ReminderEntry[]>();
  for (const g of groups) {
    const e = entryOf(g);
    if (e) plain.push(e);
    const list = byPhrase.get(g.keywordId) ?? [];
    list.push(...phraseEntriesOf(g));
    byPhrase.set(g.keywordId, list);
  }
  const object = [...byPhrase.values()].filter((list) => new Set(list.map((e) => e.objectPhrase)).size >= 2).flat();
  // Stable sort: within one keyword and kind the KW-012 entry stays first, the phrase entries keep their rank order.
  return [...plain, ...object].sort(
    (a, b) =>
      cmp(a.keywordId, b.keywordId) ||
      Number(a.valued) - Number(b.valued) ||
      Number(a.objectPhrase !== undefined) - Number(b.objectPhrase !== undefined),
  );
}

function cardsOf(snapshot: KeywordSnapshot | null | undefined): readonly KeywordCard[] {
  return Array.isArray(snapshot?.cards) ? snapshot.cards : [];
}

/**
 * KW-010 to KW-014: the reminder index of a snapshot. Deterministic (same snapshot, same index and source cards); a
 * missing snapshot gives the empty index (KW-056).
 */
export function buildReminderIndex(snapshot: KeywordSnapshot | null | undefined): ReminderIndex {
  const cards = cardsOf(snapshot);
  if (cards.length === 0) return EMPTY_REMINDER_INDEX;
  const entries = indexEntries(collect(cards).values());
  const lastUpdated = snapshot?.source?.lastUpdated ?? '';
  const asOf = /^\d{4}-\d{2}-\d{2}/u.exec(lastUpdated)?.[0] ?? '';
  return { asOf, entries };
}

/** KW-013: the KW-012 index entry a bare keyword of this kind takes, or undefined. */
function entryFor(index: ReminderIndex, keywordId: string, valued: boolean): ReminderEntry | undefined {
  return index.entries.find((e) => e.keywordId === keywordId && e.valued === valued && e.objectPhrase === undefined);
}

/** KW-012a: `p` is a whole-word prefix of `q` (equal, or `q` goes on with a space right after `p`). */
const wholeWordPrefix = (p: string, q: string) => q === p || (q.startsWith(p) && q[p.length] === ' ');

/**
 * KW-012a (0.3.5): tier 2 for a bare keyword. For an object keyword (the index holds per-phrase entries for this kind)
 * the wording follows the card's own object phrase: (1) the entry with the same phrase; (2) else the entry whose phrase
 * is the longest whole-word prefix of it; (3) else (no own phrase, or no prefix) the generic phrase's entry, the phrase
 * that is a whole-word prefix of the most other phrases (tie: KW-012's rank, the index order); if no phrase is a prefix
 * of another, KW-012's plain winner. Every other keyword takes the KW-012 entry (KW-013).
 */
function tier2EntryFor(index: ReminderIndex, keywordId: string, valued: boolean, ownPhrase: string | null): ReminderEntry | undefined {
  const plain = entryFor(index, keywordId, valued);
  const phrased = index.entries.filter((e) => e.keywordId === keywordId && e.valued === valued && e.objectPhrase !== undefined);
  if (phrased.length === 0) return plain;
  const phraseOf = (e: ReminderEntry) => e.objectPhrase!;
  if (ownPhrase !== null) {
    const same = phrased.find((e) => phraseOf(e) === ownPhrase);
    if (same) return same;
    const prefixes = phrased.filter((e) => wholeWordPrefix(phraseOf(e), ownPhrase));
    if (prefixes.length) return prefixes.reduce((a, b) => (phraseOf(b).length > phraseOf(a).length ? b : a));
  }
  const prefixCount = (e: ReminderEntry) => phrased.filter((o) => o !== e && wholeWordPrefix(phraseOf(e), phraseOf(o))).length;
  const generic = phrased.reduce((a, b) => (prefixCount(b) > prefixCount(a) ? b : a));
  return prefixCount(generic) > 0 ? generic : plain;
}

// --- A card's keywords (KW-030 to KW-036)

interface Instance {
  raw: string;
  keywordId: string;
  value: number | null;
  reminder: string | null;
  objectPhrase?: string;
}

interface CardGroup {
  keywordId: string;
  spelling: string;
  values: number[];
  hasValueless: boolean;
  raw: string[];
  /** The first tier 1 reminder of the id in the card's text (KW-034). */
  ownReminder: string | null;
  /** The first instance's value: which tier 2 entry kind it takes (KW-013). */
  firstValue: number | null;
  /** The first object phrase of the id in the card's text (KW-012a), or null. */
  ownPhrase: string | null;
}

/**
 * KW-030 / KW-031 / KW-031a: the card's keyword instances. A non-empty `keywords[]` wins (its own reminders still
 * come from `text`); otherwise the text's terms with a reminder, and bare terms whose id has a reminder somewhere in
 * the snapshot (`known`). Grouped per id in first-appearance order (KW-034, KW-036).
 */
function cardGroups(card: KeywordCard, known: (id: string) => boolean): CardGroup[] {
  const fromText = keywordsOf(card);
  const listed = (card.keywords ?? []).filter((k): k is string => typeof k === 'string' && k.trim() !== '');
  let instances: Instance[];
  if (listed.length > 0) {
    instances = [];
    for (const raw of listed) {
      const p = parseKeyword(raw);
      if (!p) continue;
      const own = fromText.find((t) => t.keywordId === p.keywordId && t.reminder !== null);
      const phrase = fromText.find((t) => t.keywordId === p.keywordId && t.objectPhrase !== undefined)?.objectPhrase;
      instances.push({ raw: normalizeListed(raw), keywordId: p.keywordId, value: p.value, reminder: own?.reminder ?? null, objectPhrase: phrase });
    }
  } else {
    instances = fromText.filter((t) => t.reminder !== null || known(t.keywordId));
  }
  const groups = new Map<string, CardGroup>();
  for (const i of instances) {
    let g = groups.get(i.keywordId);
    if (!g) {
      g = { keywordId: i.keywordId, spelling: spelling(i.raw), values: [], hasValueless: false, raw: [], ownReminder: null, firstValue: i.value, ownPhrase: null };
      groups.set(i.keywordId, g);
    }
    if (!g.raw.includes(i.raw)) g.raw.push(i.raw);
    if (i.value === null) g.hasValueless = true;
    else if (!g.values.includes(i.value)) g.values.push(i.value);
    if (g.ownReminder === null && i.reminder !== null) g.ownReminder = i.reminder;
    if (g.ownPhrase === null && i.objectPhrase !== undefined) g.ownPhrase = i.objectPhrase;
  }
  return [...groups.values()];
}

/** A `keywords[]` entry may carry one pair of brackets (KW-033). */
function normalizeListed(raw: string): string {
  const s = raw.trim();
  return s.startsWith('[') && s.endsWith(']') && s.indexOf(']') === s.length - 1 ? s.slice(1, -1).trim() : s;
}

/**
 * KW-030 to KW-036, KW-052: the shown rows for one card (tier 2 per KW-013 and KW-012a). A keyword with no reminder to show is left out; an empty
 * result hides the section and its heading (KW-053). `tier2: false` switches tier 2 off (KW-003).
 */
export function cardKeywords(
  card: KeywordCard | null | undefined,
  index: ReminderIndex,
  opts: { tier2?: boolean } = {},
): CardKeyword[] {
  if (!card || index.entries.length === 0) return [];
  const tier2 = opts.tier2 ?? KEYWORD_TIER_2;
  const known = new Set(index.entries.map((e) => e.keywordId));
  const rows: CardKeyword[] = [];
  for (const g of cardGroups(card, (id) => known.has(id))) {
    const label = g.values.length ? `${g.spelling} ${g.values.join(', ')}` : g.spelling;
    const base = { keywordId: g.keywordId, label, values: g.values };
    if (g.ownReminder !== null) {
      rows.push({ ...base, reminder: g.ownReminder, tier: 1, sourceCardKey: card.cardKey, sourceName: card.friendlyName || card.name });
      continue;
    }
    if (!tier2) continue;
    const entry = tier2EntryFor(index, g.keywordId, g.firstValue !== null, g.ownPhrase);
    if (!entry) continue;
    const reminder = g.firstValue === null ? entry.template : entry.template.replaceAll('{N}', String(g.firstValue));
    rows.push({ ...base, reminder, tier: 2, sourceCardKey: entry.sourceCardKey, sourceName: entry.sourceName });
  }
  return rows;
}

// --- The build report (KW-034, KW-035, KW-038)

/**
 * KW-035 / KW-038: the card-data keyword report (next to SPEC-001 CARD-065; `npm run report:keywords` in `web/`).
 * One row per (code, keywordId), sorted by code then id (plain comparison).
 */
export function keywordReport(snapshot: KeywordSnapshot | null | undefined): KeywordReportRow[] {
  const cards = cardsOf(snapshot);
  const groups = collect(cards);
  const index = buildReminderIndex(snapshot);
  const withReminder = new Set([...groups.values()].map((g) => g.keywordId));
  const order = new Map(cards.map((c, i) => [c.cardKey, i]));
  const rows = new Map<string, KeywordReportRow>();
  const seen = new Map<KeywordReportRow, Set<string>>();
  const row = (code: KeywordReportRow['code'], keywordId: string, reason?: KeywordReportRow['reason']) => {
    const k = `${code}\u0000${keywordId}`;
    let r = rows.get(k);
    if (!r) {
      r = { code, keywordId, ...(reason ? { reason } : {}), rawStrings: [], cardCount: 0, cardKeys: [] };
      rows.set(k, r);
      seen.set(r, new Set());
    }
    return r;
  };
  const count = (r: KeywordReportRow, cardKey: string) => {
    const keys = seen.get(r)!;
    if (keys.has(cardKey)) return;
    keys.add(cardKey);
    r.cardCount++;
  };
  const add = (
    code: KeywordReportRow['code'],
    keywordId: string,
    cardKey: string,
    raw: readonly string[],
    reason?: KeywordReportRow['reason'],
  ) => {
    const r = row(code, keywordId, reason);
    for (const s of raw) if (!r.rawStrings.includes(s)) r.rawStrings.push(s);
    count(r, cardKey);
  };

  for (const card of cards) {
    // Every bare term counts here (not only ids in the index), so the report sees what is never explained.
    for (const g of cardGroups(card, () => true)) {
      if (g.hasValueless && g.values.length) add('keyword-mixed-value', g.keywordId, card.cardKey, g.raw);
      if (g.ownReminder !== null) continue;
      if (!withReminder.has(g.keywordId)) add('keyword-no-reminder', g.keywordId, card.cardKey, g.raw, 'no-reminder-anywhere');
      else if (!entryFor(index, g.keywordId, g.firstValue !== null))
        add('keyword-no-reminder', g.keywordId, card.cardKey, g.raw, 'no-entry-for-kind');
    }
  }

  // KW-035 (d): keywords whose reminders have more than one wording, the winner first.
  for (const g of groups.values()) {
    if (g.wordings.length < 2) continue;
    const winner = entryOf(g)?.template;
    const ordered = [...g.wordings].sort((a, b) => Number(b.template === winner) - Number(a.template === winner) || byRank(a, b));
    const r = row('keyword-wording-variants', g.keywordId);
    r.wordingCounts ??= [];
    for (const w of ordered) {
      r.rawStrings.push(w.template);
      r.wordingCounts.push(w.cards.length);
      for (const { card } of w.cards) count(r, card.cardKey);
    }
  }
  // KW-038: cardKeys in card order, each card once, at most 20.
  for (const [r, keys] of seen) {
    r.cardKeys = [...keys].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)).slice(0, REPORT_CARD_KEYS);
  }
  return [...rows.values()].sort((a, b) => cmp(a.code, b.code) || cmp(a.keywordId, b.keywordId));
}
