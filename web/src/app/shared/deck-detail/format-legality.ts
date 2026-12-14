/**
 * SPEC-002 v0.8.1 LEGAL-F08, SPEC-005 OWN-149…151, SPEC-006 DECK-118 (H-720): a deck's legality per deck format, pure.
 * The main format (`deck.format`) gives the deck's verdict; every other offered format gives an information-only status
 * chip ("2v2: legal" / "2v2: not legal" / "2v2: not checked") from a separate evaluation of the same deck (region
 * `global`, the same `asOf`). A chip never changes `deck.format`, never blocks Save and is not a version.
 * Used by Deck detail and the deck editor. No Angular, no storage, no clock (the caller passes `asOf`).
 */
import { ZONE_ORDER, banStatus, verdictLabel, zoneEntries } from '../../core/decks';
import type { CollectionCatalogView, DeckZone, UserDeck } from '../../core/decks';
import { chipText } from '../../core/legality/chips';
import { displayName } from '../../core/cards/display-names';
import { nameKey } from '../../core/cards/name-key';
import { evaluateLegality, legalityCatalog, resolverFor, supportedFormat, toDeckInput } from '../../core/legality/evaluate';
import type { DeckRules, LegalityData, LegalityFormatId, LegalityResult, NotEvaluatedItem } from '../../core/legality/types';
import { FORMAT_IDS } from '../storage/records';
import { BAN_LINE_TEXT, RULE_CHECK_TEXT, RULE_CHECK_WORDS, ZONE_LABEL, type RuleCheckContent } from './detail-view';

export type DeckZones = Pick<UserDeck, 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields'>;
export type FormatVerdict = LegalityResult['verdict'];

/** LEGAL-R08 display names of the offered deck formats (LEGAL-F01), used when the format data is not loaded. */
export const FORMAT_NAMES: Readonly<Record<LegalityFormatId, string>> = { standard: 'Standard', '2v2': '2v2' };

export const formatDisplayName = (id: string): string => FORMAT_NAMES[id as LegalityFormatId] ?? id;

/** One format's evaluation of a deck, with what its Rule check dialog shows (OWN-151). */
export interface FormatLegality {
  readonly format: LegalityFormatId;
  readonly name: string;
  readonly verdict: FormatVerdict;
  /** OWN-004 label: "Legal in 2v2 as of Nov 28, 2026" / "Not legal in Standard today" / "Not fully checked". */
  readonly label: string;
  /** null = legality could not be computed (no data, no catalog, or no `FormatDef`; OWN-149 (d)). */
  readonly result: LegalityResult | null;
  readonly ruleCheck: RuleCheckContent;
}

/** "Not checked" reason when a format has no usable `FormatDef` (not in the spec; LEGAL-R05, DECK-052). */
export const FORMAT_TEXT = {
  noRules: (name: string) => `The ${name} rules are not available yet.`,
} as const;

/** Distinct (zone, cardKey) entries in Riot zone order, for the ban lines. */
function zoneCards(deck: DeckZones): { zone: DeckZone; cardKey: string; name: string }[] {
  const out: { zone: DeckZone; cardKey: string; name: string }[] = [];
  const seen = new Set<string>();
  for (const zone of ZONE_ORDER) {
    for (const c of zoneEntries(deck as UserDeck, zone)) {
      const key = `${zone}|${c.cardKey}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ zone, cardKey: c.cardKey, name: c.name });
    }
  }
  return out;
}

function notComputed(format: LegalityFormatId, name: string, reason: string): FormatLegality {
  const label = verdictLabel(null, '');
  return {
    format,
    name,
    verdict: 'incomplete',
    label,
    result: null,
    ruleCheck: { title: RULE_CHECK_WORDS.titleFor(name), label, verdict: 'incomplete', failed: [], notChecked: [reason], notCheckedItems: [{ text: reason }], banned: [], notices: [] },
  };
}

/**
 * SPEC-002 on the deck in `format` (region `global`, `asOf`), with the Rule check content for that format: the failed
 * rules (error messages, rule order), what was not checked (LEGAL-R09 items), the cards banned or soon banned in that
 * format's list (an `unknown` status, e.g. 2v2 before its coverage, gives no line; LEGAL-F05) and `notices`.
 */
export function formatLegality(
  data: LegalityData | null,
  catalog: CollectionCatalogView | null,
  deck: DeckZones,
  format: LegalityFormatId,
  asOf: string,
): FormatLegality {
  const def = data ? supportedFormat(data.formats, format) : null;
  const name = def?.name ?? formatDisplayName(format);
  if (!data) return notComputed(format, name, RULE_CHECK_TEXT.noBans);
  if (!catalog) return notComputed(format, name, RULE_CHECK_TEXT.noCatalog);
  if (!def) return notComputed(format, name, FORMAT_TEXT.noRules(name));
  const result = evaluateLegality({ deck: toDeckInput(deck), format, region: 'global', asOf }, legalityCatalog(catalog), data.bans, data.formats);
  const label = verdictLabel(result, name);
  const failed = result.rules.flatMap((r) => r.violations.filter((v) => v.severity === 'error').map((v) => v.message));
  const notChecked = [...new Set(result.rules.flatMap((r) => (r.status === 'not_evaluated' && r.notEvaluatedReason ? [r.notEvaluatedReason] : [])))];
  const items = new Map<string, NotEvaluatedItem>();
  for (const r of result.rules) for (const i of r.notEvaluatedItems ?? []) if (!items.has(i.text)) items.set(i.text, i);
  const banned: RuleCheckContent['banned'] = [];
  // H-1119: ban entries match through the full SPEC-001 lookup, as LEGAL-016 does (LEGAL-019a).
  const resolve = resolverFor(legalityCatalog(catalog));
  const banKey = (n: string) => resolve(n) ?? nameKey(n);
  // H-1415: the line shows the card's display name (a Legend's friendlyName), as the rule message does.
  const shown = (c: { cardKey: string; name: string }) => {
    const card = catalog.cards[c.cardKey];
    return card ? displayName(card) : c.name;
  };
  for (const c of zoneCards(deck)) {
    const b = banStatus(data.bans, c.cardKey, format, 'global', asOf, banKey);
    if (b.status === 'banned') banned.push({ text: BAN_LINE_TEXT.banned(shown(c), b.bannedSince), zone: ZONE_LABEL[c.zone], upcoming: false });
    if (b.status === 'upcoming') banned.push({ text: BAN_LINE_TEXT.upcoming(shown(c), b.effective), zone: ZONE_LABEL[c.zone], upcoming: true });
  }
  return {
    format,
    name,
    verdict: result.verdict,
    label,
    result,
    ruleCheck: {
      title: RULE_CHECK_WORDS.titleFor(name),
      label,
      verdict: result.verdict,
      failed,
      notChecked,
      notCheckedItems: [...items.values()],
      banned,
      notices: [...result.notices],
    },
  };
}

/** LEGAL-F08 / OWN-149: one other format's status chip. */
export interface DeckFormatChip {
  readonly format: LegalityFormatId;
  readonly name: string;
  readonly verdict: FormatVerdict;
  /** "2v2: legal" / "2v2: not legal" / "2v2: not checked". */
  readonly text: string;
  /**
   * OWN-149 (c), (d): a failing chip (`illegal` or `incomplete`) whose legality was computed is a button that opens
   * that format's Rule check; null = plain text (a `legal` chip, or one that could not be computed).
   */
  readonly ruleCheck: RuleCheckContent | null;
  /** OWN-149 (c): "2v2: not legal. Open rule check for 2v2"; null for plain text. */
  readonly buttonLabel: string | null;
}

export function formatChip(l: FormatLegality): DeckFormatChip {
  const text = chipText(l.name, l.verdict);
  const opens = l.verdict !== 'legal' && l.result !== null;
  return { format: l.format, name: l.name, verdict: l.verdict, text, ruleCheck: opens ? l.ruleCheck : null, buttonLabel: opens ? `${text}. Open rule check for ${l.name}` : null };
}

/** The deck's legality in its main format plus one chip per other offered format (LEGAL-F01 order). */
export interface DeckFormats {
  readonly main: FormatLegality;
  readonly chips: readonly DeckFormatChip[];
}

export function deckFormats(
  data: LegalityData | null,
  catalog: CollectionCatalogView | null,
  deck: DeckZones,
  mainFormat: LegalityFormatId,
  asOf: string,
): DeckFormats {
  return {
    main: formatLegality(data, catalog, deck, mainFormat, asOf),
    chips: FORMAT_IDS.filter((f) => f !== mainFormat).map((f) => formatChip(formatLegality(data, catalog, deck, f, asOf))),
  };
}

/**
 * DECK-117 / Brief H-706 B3 (H-720): a zone heading's target from the format's `deckRules` only, never hard-coded:
 * Main Deck "/ 40" (`mainDeckSize`, the Chosen Champion counted in, LEGAL-003), Runes "/ 12", Battlefields "/ 3",
 * Sideboard "/ 10" (a maximum). The Legend and Chosen Champion slots have no target. null = no target to show.
 */
export function zoneTarget(rules: DeckRules | null, zone: DeckZone): string | null {
  if (!rules) return null;
  switch (zone) {
    case 'main':
      return `${rules.mainDeckSize}${rules.mainDeckSizeMode === 'minimum' ? '+' : ''}`;
    case 'runes':
      return String(rules.runeDeckSize);
    case 'battlefields':
      return String(rules.battlefieldCount);
    case 'sideboard':
      return String(rules.sideboardMax);
    default:
      return null;
  }
}

/** The format's deck rules (LEGAL-F02: 2v2's equal Standard's), or null when the data or format is missing. */
export function deckRulesOf(data: LegalityData | null, format: string): DeckRules | null {
  return (data && supportedFormat(data.formats, format)?.deckRules) ?? null;
}
