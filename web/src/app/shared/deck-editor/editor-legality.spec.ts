/**
 * SPEC-006 DECK-117 / DECK-118 (H-711): the editor's live legality on the draft with the shipped SPEC-002 data, the
 * verdict line and the other format's status chip. Never blocking (the functions only report).
 */
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { makeCatalog, makeDeck } from '../../core/decks/engine-fixtures';
import type { BanListFile, FormatsFile, LegalityData } from '../../core/legality/types';
import { editorLegality, otherFormatChips, verdictLine } from './editor-legality';

const DATA: LegalityData = { bans: banlistJson as unknown as BanListFile, formats: formatsJson as unknown as FormatsFile };
const CATALOG = makeCatalog([{ name: 'Kennen, Heart of the Tempest', category: 'legend' }, 'Lightning Rush', 'Gust']);
const deck = (rush: number) =>
  makeDeck('0b7c0000-0000-4000-8000-0000000000e2', 'K', { legend: [['Kennen, Heart of the Tempest', 1]], main: [['Lightning Rush', rush]] });

describe('Deck editor legality (SPEC-006 DECK-117, DECK-118)', () => {
  it('DECK-117 AC 44 a 4th Lightning Rush: "Not legal in Standard today" with a problem naming Lightning Rush', () => {
    const l = editorLegality(DATA, CATALOG, deck(4), 'standard', '2026-11-29');
    expect(l.verdict).toBe('illegal');
    expect(l.label).toBe('Not legal in Standard today');
    const named = l.problems.filter((p) => p.cardKey === 'lightning rush' || p.text.includes('Lightning Rush'));
    expect(named.length).toBeGreaterThan(0);
    expect(verdictLine(l)).toMatch(/^Not legal in Standard today · \d+ problems?$/);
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
    expect(two).toEqual([{ format: 'standard', text: 'Standard: not legal', verdict: 'illegal' }]);
  });

  it('DECK-118 AC 51 the verdict re-runs under 2v2; with no 2v2 format data yet (H-720) it is "Not fully checked", never legal', () => {
    const l = editorLegality(DATA, CATALOG, deck(3), '2v2', '2026-11-29');
    if (!DATA.formats.formats.some((f) => f.id === '2v2' && f.supported)) {
      expect(l.verdict).toBe('incomplete');
      expect(l.label).toBe('Not fully checked');
      expect(l.notChecked).toEqual(['The 2v2 rules are not available yet.']);
    } else {
      expect(l.label).toMatch(/2v2/);
    }
  });

  it('DECK-052 no card or rules data → "Not fully checked"', () => {
    expect(editorLegality(null, CATALOG, deck(3), 'standard', '2026-11-29').label).toBe('Not fully checked');
    expect(editorLegality(DATA, null, deck(3), 'standard', '2026-11-29').verdict).toBe('incomplete');
  });
});
