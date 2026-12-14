import { displayName } from '../cards/display-names';
import { evaluateLegality, resolverFor, verdictOf } from './evaluate';
import type {
  BanListFile,
  DeckInput,
  FormatsFile,
  LegalityCatalog,
  LegalityResult,
  TeamRequest,
  TeamResult,
  TeamRuleResult,
  TeamViolation,
} from './types';
import { NOT_EVALUATED_TEXT } from './rules';

/** LEGAL-T02 / LEGAL-T03 messages and reasons (SPEC-002 v0.8 message templates). */
export const TEAM_TEXT = {
  sharedLegend: (name: string) => `Both decks use ${name} as the Legend. Teammates can't share a Champion Legend.`,
  sharedBattlefield: (name: string) => `Both decks use the battlefield ${name}. Teammates can't share a battlefield.`,
  noLegend: (deck: 'A' | 'B') => `Deck ${deck} has no Legend.`,
  /** Not in the spec: a Legend name that resolves to no single card (LEGAL-019) can't be compared either. */
  unknownLegend: (deck: 'A' | 'B', raw: string) => `Deck ${deck}'s Legend "${raw}" is not in the card data.`,
} as const;

function teamResult(ruleId: TeamRuleResult['ruleId'], title: string, pass: string, violations: TeamViolation[], reasons: string[]): TeamRuleResult {
  const status = violations.length ? 'fail' : reasons.length ? 'not_evaluated' : 'pass';
  const summary =
    status === 'pass' ? pass : status === 'not_evaluated' ? 'Not fully checked.' : violations.length === 1 ? violations[0].message : `${violations.length} problems found.`;
  const out: TeamRuleResult = { ruleId, title, status, summary, violations };
  if (reasons.length) out.notEvaluatedReason = reasons.join(' ');
  return out;
}

/**
 * SPEC-002 v0.8 LEGAL-T01…T04: the 2v2 team check over two decks, pure (same inputs, same result; no network, no
 * clock). Each deck is first evaluated alone as `2v2` (whatever format it stores), then:
 * - LEGAL-T02: the two Legends have different `cardKey`s (no `championTag` comparison); a missing Legend → not evaluated;
 * - LEGAL-T03: no battlefield `cardKey` in both decks, one violation per shared battlefield; unresolved names skipped
 *   (the rule is then not evaluated unless something is shared);
 * - LEGAL-T04: nothing else is compared (same main, sideboard or rune cards are fine).
 * The verdict is LEGAL-R04 over both decks' rules and the team rules. No screen uses it yet (LEGAL-T05 shelved).
 */
export function evaluateTeam(request: TeamRequest, catalog: LegalityCatalog, bans: BanListFile, formats: FormatsFile): TeamResult {
  const region = request.region ?? 'global';
  const alone = (deck: DeckInput): LegalityResult => evaluateLegality({ deck, format: '2v2', region, asOf: request.asOf }, catalog, bans, formats);
  const a = alone(request.deckA);
  const b = alone(request.deckB);
  const resolve = resolverFor(catalog);
  // H-1415: team texts show the display name (`Kennen, Heart of the Tempest`).
  const nameOf = (key: string, raw: string) => {
    const card = catalog.cards[key];
    return card ? displayName(card) : raw;
  };

  // LEGAL-T02
  const legendReasons: string[] = [];
  const legendKey = (deck: DeckInput, id: 'A' | 'B'): string | null => {
    if (deck.legend === null) {
      legendReasons.push(TEAM_TEXT.noLegend(id));
      return null;
    }
    const key = resolve(deck.legend);
    if (!key) legendReasons.push(TEAM_TEXT.unknownLegend(id, deck.legend));
    return key;
  };
  const la = legendKey(request.deckA, 'A');
  const lb = legendKey(request.deckB, 'B');
  const legendViolations: TeamViolation[] =
    la && lb && la === lb ? [{ ruleId: 'LEGAL-T02', message: TEAM_TEXT.sharedLegend(nameOf(la, request.deckA.legend!)), cardName: nameOf(la, request.deckA.legend!), cardKey: la }] : [];
  const t02 = teamResult('LEGAL-T02', 'Teammates use different Legends', 'The two decks use different Legends.', legendViolations, legendReasons);

  // LEGAL-T03
  const unknown: string[] = [];
  const keysOf = (deck: DeckInput): Map<string, string> => {
    const out = new Map<string, string>();
    for (const e of deck.battlefields) {
      const key = resolve(e.name);
      if (!key) unknown.push(e.name);
      else if (!out.has(key)) out.set(key, nameOf(key, e.name));
    }
    return out;
  };
  const ba = keysOf(request.deckA);
  const bb = keysOf(request.deckB);
  const fieldViolations: TeamViolation[] = [...ba]
    .filter(([key]) => bb.has(key))
    .map(([key, name]) => ({ ruleId: 'LEGAL-T03', message: TEAM_TEXT.sharedBattlefield(name), cardName: name, cardKey: key }));
  const t03 = teamResult(
    'LEGAL-T03',
    'Teammates use different battlefields',
    'The two decks share no battlefield.',
    fieldViolations,
    unknown.length ? [NOT_EVALUATED_TEXT.unknownCards([...new Set(unknown)])] : [],
  );

  const teamRules = [t02, t03];
  const deckVerdict = verdictOf([...a.rules, ...b.rules]);
  const verdict: TeamResult['verdict'] =
    deckVerdict === 'illegal' || teamRules.some((r) => r.status === 'fail')
      ? 'illegal'
      : deckVerdict === 'incomplete' || teamRules.some((r) => r.status === 'not_evaluated')
        ? 'incomplete'
        : 'legal';
  return { verdict, a, b, teamRules };
}
