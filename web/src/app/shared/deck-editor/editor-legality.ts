/**
 * SPEC-006 DECK-117 / DECK-118 (H-711): the deck editor's live legality, pure. SPEC-002 runs on the draft with the
 * draft's format, region `global`, `asOf` = the local today; a format with no SPEC-002 format definition yet (2v2 until
 * H-720) is "Not fully checked" (LEGAL-R05, DECK-052: never shown as legal). Nothing here blocks Save (DECK-050).
 */
import type { CollectionCatalogView, DeckZone } from '../../core/decks';
import { verdictLabel } from '../../core/decks';
import { evaluateLegality, legalityCatalog, supportedFormat, toDeckInput } from '../../core/legality/evaluate';
import type { LegalityData, LegalityFormatId, LegalityResult } from '../../core/legality/types';
import { DECK_FORMATS, formatName, type DraftZones } from './editor-draft';

export type EditorVerdict = LegalityResult['verdict'];

export interface EditorProblem {
  readonly text: string;
  /** The entry the problem names (DECK-117 "points to its entry"); null = a deck-wide problem. */
  readonly cardKey: string | null;
  readonly zone: DeckZone | null;
}

export interface EditorLegality {
  readonly verdict: EditorVerdict;
  /** OWN-004 / DECK-051 label: "Legal in Standard as of …", "Not legal in Standard today", "Not fully checked". */
  readonly label: string;
  readonly problems: readonly EditorProblem[];
  /** DECK-052: reasons a rule could not be checked. */
  readonly notChecked: readonly string[];
}

/** DECK-118: the status chip of another deck format, "2v2: legal" (information only). */
export interface FormatChip {
  readonly format: string;
  readonly text: string;
  readonly verdict: EditorVerdict;
}

const CHIP_WORD: Record<EditorVerdict, string> = { legal: 'legal', illegal: 'not legal', incomplete: 'not checked' };

/** DECK-117: SPEC-002 on the draft in `format`; null data (the files failed to load) or no format definition → not checked. */
export function editorLegality(
  data: LegalityData | null,
  catalog: CollectionCatalogView | null,
  draft: DraftZones,
  format: string,
  asOf: string,
): EditorLegality {
  const notChecked = (reason: string): EditorLegality => ({ verdict: 'incomplete', label: verdictLabel(null, ''), problems: [], notChecked: [reason] });
  if (!data || !catalog) return notChecked('The rules could not be checked: the card data or the rules data is not loaded.');
  const def = supportedFormat(data.formats, format);
  if (!def) return notChecked(`The ${formatName(format)} rules are not available yet.`);
  const result = evaluateLegality(
    { deck: toDeckInput(draft), format: def.id as LegalityFormatId, region: 'global', asOf },
    legalityCatalog(catalog),
    data.bans,
    data.formats,
  );
  const problems: EditorProblem[] = result.rules.flatMap((r) =>
    r.violations
      .filter((v) => v.severity === 'error')
      .map((v) => ({ text: v.message, cardKey: v.cardKey ?? null, zone: (v.zone as DeckZone | undefined) ?? null })),
  );
  const reasons = [...new Set(result.rules.flatMap((r) => (r.status === 'not_evaluated' && r.notEvaluatedReason ? [r.notEvaluatedReason] : [])))];
  return { verdict: result.verdict, label: verdictLabel(result, formatName(format)), problems, notChecked: reasons };
}

/** DECK-118: one chip per other deck format ("2v2: legal" / "2v2: not legal" / "2v2: not checked"). */
export function otherFormatChips(
  data: LegalityData | null,
  catalog: CollectionCatalogView | null,
  draft: DraftZones,
  format: string,
  asOf: string,
): FormatChip[] {
  return DECK_FORMATS.filter((f) => f.id !== format).map((f) => {
    const v = editorLegality(data, catalog, draft, f.id, asOf).verdict;
    return { format: f.id, text: `${f.name}: ${CHIP_WORD[v]}`, verdict: v };
  });
}

/** Brief H-706 B4 verdict line: the label, plus " · n problems" when not legal. */
export function verdictLine(l: EditorLegality): string {
  const n = l.problems.length;
  return l.verdict === 'illegal' && n > 0 ? `${l.label} · ${n} ${n === 1 ? 'problem' : 'problems'}` : l.label;
}
