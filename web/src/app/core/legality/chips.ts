import { evaluateLegality, supportedFormat } from './evaluate';
import type { BanListFile, FormatChip, FormatsFile, LegalityCatalog, LegalityFormatId, LegalityRequest, LegalityResult } from './types';

/** SPEC-002 v0.8 LEGAL-F01: the offered deck formats, in selector and chip order. */
export const OFFERED_FORMATS: readonly LegalityFormatId[] = ['standard', '2v2'];

/** LEGAL-F08 (b) chip words: `legal` → "legal", `illegal` → "not legal", `incomplete` → "not checked". */
const CHIP_WORD: Readonly<Record<LegalityResult['verdict'], string>> = { legal: 'legal', illegal: 'not legal', incomplete: 'not checked' };

/** LEGAL-F08 (b): "{Format}: legal" / "{Format}: not legal" / "{Format}: not checked". */
export function chipText(formatName: string, verdict: LegalityResult['verdict']): string {
  return `${formatName}: ${CHIP_WORD[verdict]}`;
}

/**
 * LEGAL-F08: one chip per offered format other than the deck's main format, each from a separate evaluation of the same
 * deck (same region, `asOf` and inputs). Information only: the main format's result stays the deck's verdict.
 */
export function otherFormatChips(
  request: LegalityRequest,
  catalog: LegalityCatalog,
  bans: BanListFile,
  formats: FormatsFile,
): FormatChip[] {
  return OFFERED_FORMATS.filter((f) => f !== request.format).map((format) => {
    const name = supportedFormat(formats, format)?.name ?? format;
    const { verdict } = evaluateLegality({ ...request, format }, catalog, bans, formats);
    return { format, verdict, text: chipText(name, verdict) };
  });
}
