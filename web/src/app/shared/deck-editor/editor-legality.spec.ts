/**
 * SPEC-006 DECK-117 / DECK-118 (H-711): the editor's live legality on the draft with the shipped SPEC-002 data, the
 * verdict line and the other format's status chip. Never blocking (the functions only report).
 */
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { makeCatalog, makeDeck } from '../../core/decks/engine-fixtures';
import type { BanListFile, FormatsFile, LegalityData } from '../../core/legality/types';
import { editorLegality, otherFormatChips, verdictLine } from './editor-legality';
import { FORMAT_CATALOG, FORMAT_DATA, FORMAT_DECK, FORMAT_FOF_2V2_BANNED, FORMAT_TODAY } from '../deck-detail/format-fixtures';

const DATA: LegalityData = { bans: banlistJson as unknown as BanListFile, formats: formatsJson as unknown as FormatsFile };
const CATALOG = makeCatalog([{ name: 'Kennen, Heart of the Tempest', category: 'legend' }, 'Lightning Rush', 'Gust']);
const deck = (rush: number) =>
  makeDeck('0b7c0000-0000-4000-8000-0000000000e2', 'K', { legend: [['Kennen, Heart of the Tempest', 1]], main: [['Lightning Rush', rush]] });

describe('Deck editor legality (SPEC-006 DECK-117, DECK-118)', () => {
  it('DECK-117 AC 44 a 4th Lightning Rush: "Not legal in Standard" with a problem naming Lightning Rush', () => {
    const l = editorLegality(DATA, CATALOG, deck(4), 'standard', '2026-11-29');
    expect(l.verdict).toBe('illegal');
    expect(l.label).toBe('Not legal in Standard');
    const named = l.problems.filter((p) => p.cardKey === 'lightning rush' || p.text.includes('Lightning Rush'));
    expect(named.length).toBeGreaterThan(0);
    expect(verdictLine(l)).toMatch(/^Not legal in Standard, \d+ problems?$/);
  });

  it('DECK-117 the copy problem goes away at 3 (re-run on every draft change)', () => {
    const at3 = editorLegality(DATA, CATALOG, deck(3), 'standard', '2026-11-29');
    expect(at3.problems.some((p) => p.cardKey === 'lightning rush' && /cop/i.test(p.text))).toBe(false);
  });

  it('DECK-118 AC 51 Standard shows one other-format chip for 2v2; a 2v2 deck shows "Standard: …"', () => {
    const std = otherFormatChips(DATA, CATALOG, deck(4), 'standard', '2026-11-29');
    expect(std.map((c) => c.format)).toEqual(['2v2']);
    expect(std[0].text).toMatch(/^2v2: (legal|not legal|not checked)$/);
    const two = otherFormatChips(DATA, CATALOG, deck(4), '2v2', '2026-11-29');
    expect(two).toMatchObject([{ format: 'standard', text: 'Standard: not legal', verdict: 'illegal', buttonLabel: 'Standard: not legal. Open rule check for Standard' }]);
    expect(two[0].ruleCheck?.title).toBe('Rule check: Standard');
  });

  it('SPEC-006 AC 51 (DECK-118, H-720): as of 2026-11-28 a Standard deck with Fight or Flight: "2v2: legal" (plain text); under 2v2 legal, chip "Standard: not legal" (a button); as of 2026-12-26 it is not legal in 2v2 either', () => {
    const std = editorLegality(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, 'standard', FORMAT_TODAY);
    expect(std.label).toBe('Not legal in Standard');
    expect(otherFormatChips(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, 'standard', FORMAT_TODAY)).toMatchObject([{ text: '2v2: legal', buttonLabel: null, ruleCheck: null }]);
    const two = editorLegality(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, '2v2', FORMAT_TODAY);
    expect(two.verdict).toBe('legal');
    expect(two.label).toBe('Legal in 2v2');
    const chip = otherFormatChips(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, '2v2', FORMAT_TODAY)[0];
    expect(chip.text).toBe('Standard: not legal');
    expect(chip.ruleCheck?.banned.map((b) => b.text)).toEqual(['Fight or Flight, banned since Mar 31, 2026']);
    expect(otherFormatChips(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, 'standard', FORMAT_FOF_2V2_BANNED)[0].text).toBe('2v2: not legal');
    expect(editorLegality(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, '2v2', FORMAT_FOF_2V2_BANNED).label).toBe('Not legal in 2v2');
  });

  it('DECK-118 AC 51 the verdict re-runs under 2v2 (H-720); without a usable 2v2 format definition it is "Not fully checked", never legal', () => {
    expect(editorLegality(DATA, CATALOG, deck(3), '2v2', '2026-11-29').label).toBe('Not legal in 2v2');
    const no2v2 = { ...DATA, formats: { ...DATA.formats, formats: DATA.formats.formats.filter((f) => f.id !== '2v2') } };
    const l = editorLegality(no2v2, CATALOG, deck(3), '2v2', '2026-11-29');
    expect(l.verdict).toBe('incomplete');
    expect(l.label).toBe('Not fully checked');
    expect(l.notChecked).toEqual(['The 2v2 rules are not available yet.']);
  });

  it('DECK-052 no card or rules data → "Not fully checked"', () => {
    expect(editorLegality(null, CATALOG, deck(3), 'standard', '2026-11-29').label).toBe('Not fully checked');
    expect(editorLegality(DATA, null, deck(3), 'standard', '2026-11-29').verdict).toBe('incomplete');
  });
});
