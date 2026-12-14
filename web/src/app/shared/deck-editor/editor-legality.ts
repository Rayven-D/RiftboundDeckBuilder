/**
 * SPEC-006 DECK-117 / DECK-118 (H-711, H-720): the deck editor's live legality, pure. SPEC-002 runs on the draft with
 * the draft's format (Standard or 2v2, LEGAL-F01), region `global`, `asOf` = the local today; a format with no usable
 * SPEC-002 format definition is "Not fully checked" (LEGAL-R05, DECK-052: never shown as legal). Nothing here blocks
 * Save (DECK-050).
 */
import type { CollectionCatalogView, DeckZone } from '../../core/decks';
import { verdictLabel } from '../../core/decks';
import { evaluateLegality, legalityCatalog, supportedFormat, toDeckInput } from '../../core/legality/evaluate';
import type { LegalityData, LegalityFormatId, LegalityResult } from '../../core/legality/types';
import { formatName, type DraftZones } from './editor-draft';
import { deckFormats, type DeckFormatChip } from '../deck-detail/format-legality';
import { notCheckedLines } from '../deck-detail/not-checked-list';

/** I4 (H-1422, RJ 2026-12-13): the line when the card data or the rules data is not loaded. */
export const EDITOR_LEGALITY_TEXT = { notLoaded: "Rules couldn't be checked." } as const;

export type EditorVerdict = LegalityResult['verdict'];

export interface EditorProblem {
  readonly text: string;
  /** The entry the problem names (DECK-117 "points to its entry"); null = a deck-wide problem. */
  readonly cardKey: string | null;
  readonly zone: DeckZone | null;
}

export interface EditorLegality {
  readonly verdict: EditorVerdict;
  /** OWN-004 / DECK-051 label: "Legal in Standard", "Not legal in Standard", "Not fully checked". */
  readonly label: string;
  readonly problems: readonly EditorProblem[];
  /** DECK-052: what was not checked, one line per rule as the Rule check shows it (H-1422 DECK-C11). */
  readonly notChecked: readonly string[];
}

/** DECK-118: the status chip of another deck format, "2v2: legal" (information only; shared with Deck detail). */
export type FormatChip = DeckFormatChip;

/** DECK-117: SPEC-002 on the draft in `format`; null data (the files failed to load) or no format definition → not checked. */
export function editorLegality(
  data: LegalityData | null,
  catalog: CollectionCatalogView | null,
  draft: DraftZones,
  format: string,
  asOf: string,
): EditorLegality {
  const notChecked = (reason: string): EditorLegality => ({ verdict: 'incomplete', label: verdictLabel(null, ''), problems: [], notChecked: [reason] });
  if (!data || !catalog) return notChecked(EDITOR_LEGALITY_TEXT.notLoaded);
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
  const items = result.rules.flatMap((r) => (r.status === 'not_evaluated' ? (r.notEvaluatedItems ?? []) : []));
  const reasons = notCheckedLines(items).map((l) => l.text);
  return { verdict: result.verdict, label: verdictLabel(result, formatName(format)), problems, notChecked: reasons };
}

/**
 * DECK-118 / LEGAL-F08: one chip per other deck format ("2v2: legal" / "2v2: not legal" / "2v2: not checked"); a
 * failing chip carries that format's Rule check (Brief H-706 B4, OWN-149 (c) reading).
 */
export function otherFormatChips(
  data: LegalityData | null,
  catalog: CollectionCatalogView | null,
  draft: DraftZones,
  format: LegalityFormatId,
  asOf: string,
): readonly FormatChip[] {
  return deckFormats(data, catalog, draft, format, asOf).chips;
}

/** Brief H-706 B4 verdict line as plain text (OWN-170 B6): the label, plus ", n problems" when not legal. On screen the
 *  count is a chip (DECK-117 v0.36). */
export function verdictLine(l: EditorLegality): string {
  const n = l.problems.length;
  return l.verdict === 'illegal' && n > 0 ? `${l.label}, ${n} ${n === 1 ? 'problem' : 'problems'}` : l.label;
}
