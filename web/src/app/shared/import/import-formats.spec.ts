/**
 * SPEC-003 IMP-011…015 and IMP-031…039 in the shared parser (H-047): format detection, its reason and the user's
 * override, Piltover Archive deck codes, and SPEC-006 DECK-012 (one deck code per deck). Catalog-free; resolution on
 * fixture F1 is in `collection-import-formats-f1.spec.ts` and `deck-import-f1.spec.ts`.
 *
 * The real code of SPEC-003 ACs 16 and 48 is the npm 1.5.0 README example (`README_DECK_CODE`). The decoder is also
 * checked against codes the npm 1.5.0 library itself wrote (community reference implementation, IMP-031) and against
 * codes written from its documented layout (`testing/deck-code.ts`).
 */
import { PILTOVER_SETS, decodeDeckCode } from './import-formats';
import { FORMAT_LABELS, OVERRIDE_FORMATS, parseCardText } from './parse-card-list';
import { README_DECK_CODE, encodeTestDeckCode } from './testing/deck-code';

/** Written by `getCodeFromDeck` of @piltoverarchive/riftbound-deck-codes 1.5.0 (decks given in each test). */
const LIBRARY = {
  /** main OGN-007 ×2, OGN-007a ×1, VEN-197s ×1; sideboard OGN-169 ×2 (V3, no champion). */
  v3: 'CMAAAAAAAAAAAAAAAAAQCAAAA4BACAABA4AQKAWFAEAACAIAACUQCAAA',
  /** main VEN-113 ×3; chosen champion VEN-113. */
  v3champ: 'CMAAAAAAAAAAAAAAAEAQKADRAAAAAAAAAECQA4I',
  /** main RAD-R01 ×6, OGN-007 ×1 (V4 rune flag). */
  v4rune: 'CQAAAAAAAAAACAIGAAAQCAAAAAAACAIAAAAAOAAAAAAA',
  /** main VEN-SP1a ×1, OGN-169 ×3; sideboard OGN-009 ×1 (V5, SP prefix). */
  v5sp: 'CUAQEAYBAEAAAAFJAEAQCAIFAEBACAIBAEAQAAAABEAA',
  /** main OGN-169 ×1; additional legends VEN-155, OGN-009 (V6). */
  v6: 'CYAACAIBAEAABKIBAAAAEBIATMAQAAAJ',
  /** The library README's decoding example (SPEC-003 AC 16). */
  readme: README_DECK_CODE,
};

/** Decoded cards as `SET-NUMBERletter ×count` per part, like the library's `getDeckFromCode`. */
function cardsOf(code: string): Record<string, string[]> {
  const d = decodeDeckCode(code);
  if (!d) throw new Error('did not decode');
  const out: Record<string, string[]> = {};
  for (const g of d.groups) for (const n of g.numbers) (out[g.part] ??= []).push(`${g.setCode}-${n}${g.variant} x${g.count}`);
  return out;
}

describe('IMP-031 Piltover deck code decoder (npm 1.5.0 reading, community)', () => {
  it('IMP-031 / IMP-033: decodes the codes the library wrote, V3 to V6, as the library reads them', () => {
    expect(cardsOf(LIBRARY.v3)).toEqual({ main: ['OGN-007 x2', 'OGN-007a x1', 'VEN-197s x1'], sideboard: ['OGN-169 x2'] });
    expect(decodeDeckCode(LIBRARY.v3champ)).toMatchObject({ version: 3, chosenChampion: 'VEN-113' });
    expect(cardsOf(LIBRARY.v3champ)).toEqual({ main: ['VEN-113 x3'] });
    expect(cardsOf(LIBRARY.v4rune)).toEqual({ main: ['RAD-R01 x6', 'OGN-007 x1'] });
    expect(cardsOf(LIBRARY.v5sp)).toEqual({ main: ['OGN-169 x3', 'VEN-SP1a x1'], sideboard: ['OGN-009 x1'] });
    expect(cardsOf(LIBRARY.v6)).toEqual({ main: ['OGN-169 x1'], legends: ['VEN-155 x1', 'OGN-009 x1'] });
    expect([3, 3, 4, 5, 6].map((v, i) => decodeDeckCode(Object.values(LIBRARY)[i])?.version)).toEqual([3, 3, 4, 5, 6]);
  });

  it('AC 48 / IMP-031 / IMP-032 (real-code part, npm 1.5.0 README example): version 2, every group set index 0 (OGN), sideboard 8 copies', () => {
    const d = decodeDeckCode(LIBRARY.readme)!;
    expect(d.version).toBe(2);
    expect(d.groups.every((g) => g.setIndex === 0 && g.setCode === 'OGN')).toBe(true);
    const side = d.groups.filter((g) => g.part === 'sideboard');
    expect(side.reduce((n, g) => n + g.count * g.numbers.length, 0)).toBe(8);
    const c = cardsOf(LIBRARY.readme);
    expect(c['main']).toHaveLength(21);
    expect(c['main'].slice(0, 2)).toEqual(['OGN-007 x7', 'OGN-089 x5']);
    expect(c['sideboard']).toEqual(['OGN-022 x2', 'OGN-024 x2', 'OGN-093 x2', 'OGN-088 x1', 'OGN-114 x1']);
  });

  it('AC 16 / IMP-031 / IMP-032 (source: npm 1.5.0 README example): piltover-code "the input is a deck code (version 2)"; 21 unsectioned entries = 56 copies, 5 sideboard entries = 8 copies; no UNKNOWN_SET_INDEX', () => {
    const r = parseCardText(LIBRARY.readme);
    expect([r.format, r.formatReason]).toEqual(['piltover-code', 'the input is a deck code (version 2)']);
    expect(r.issues.map((i) => i.code)).not.toContain('UNKNOWN_SET_INDEX');
    expect(r.entries.every((e) => e.printing?.setCode === 'OGN')).toBe(true);
    const main = r.entries.filter((e) => e.section === null);
    const side = r.entries.filter((e) => e.section === 'sideboard');
    expect([main.length, main.reduce((n, e) => n + e.quantity, 0)]).toEqual([21, 56]);
    expect([side.length, side.reduce((n, e) => n + e.quantity, 0)]).toEqual([5, 8]);
    expect(side.map((e) => [e.printing?.text, e.quantity])).toEqual([
      ['OGN-022', 2], ['OGN-024', 2], ['OGN-093', 2], ['OGN-088', 1], ['OGN-114', 1],
    ]);
    expect(main.map((e) => e.quantity).sort((a, b) => b - a)).toEqual([7, 5, ...Array(11).fill(3), 2, 2, 2, 1, 1, 1, 1, 1]);
  });

  it('IMP-031: the test writer gives the same bytes as the library for the same decks', () => {
    expect(
      encodeTestDeckCode({
        version: 3,
        main: [
          { set: 0, number: '7', count: 2 },
          { set: 0, variant: 1, number: '7', count: 1 },
          { set: 5, variant: 2, number: '197', count: 1 },
        ],
        sideboard: [{ set: 0, number: '169', count: 2 }],
      }),
    ).toBe(LIBRARY.v3);
    expect(
      encodeTestDeckCode({ version: 6, main: [{ set: 0, number: '169', count: 1 }], legends: [{ set: 5, number: '155', count: 1 }, { set: 0, number: '9', count: 1 }] }),
    ).toBe(LIBRARY.v6);
  });

  it('AC 48 / IMP-032 (table part, written codes): set indexes 6 and 0…5 read RAD, OGN, OGS, ARC, SFD, UNL, VEN', () => {
    const code = encodeTestDeckCode({ version: 2, main: [6, 0, 1, 2, 3, 4, 5].map((set) => ({ set, number: '1', count: 1 })) });
    const sets = decodeDeckCode(code)!.groups.map((g) => [g.setIndex, g.setCode]);
    expect(sets).toEqual([[0, 'OGN'], [1, 'OGS'], [2, 'ARC'], [3, 'SFD'], [4, 'UNL'], [5, 'VEN'], [6, 'RAD']]);
    expect(PILTOVER_SETS).toEqual(['OGN', 'OGS', 'ARC', 'SFD', 'UNL', 'VEN', 'RAD']);
  });

  it('IMP-031 / IMP-034: no decode for a version above 6, a wrong format nibble, a truncated code, bytes left over, or a letter outside base32', () => {
    expect(decodeDeckCode(encodeTestDeckCode({ version: 7, main: [{ set: 0, number: '1', count: 1 }] }))).toBeNull();
    expect(decodeDeckCode(LIBRARY.v3.slice(0, 20))).toBeNull();
    expect(decodeDeckCode(`${LIBRARY.v6}AAAA`)).toBeNull();
    expect(decodeDeckCode('CMAAAAAAAAAAAAAAAAAQCAAAA4BACAABA4AQKAWFAEAACAIAACUQCAA1')).toBeNull();
    expect(decodeDeckCode('GUST')).toBeNull();
    expect(decodeDeckCode(LIBRARY.v3.toLowerCase())).not.toBeNull(); // case-insensitive
  });
});

describe('IMP-011 / IMP-012 format detection and reason', () => {
  it('IMP-011 (2) / IMP-012: one deck code is piltover-code, with the reason', () => {
    const r = parseCardText(`  ${LIBRARY.v3}  `);
    expect([r.format, r.formatDetected, r.formatReason]).toEqual(['piltover-code', true, 'the input is a deck code (version 3)']);
  });

  it('AC 22 / IMP-012: reasons "found section label Main Deck on line 2" and "no section labels found"; an upload names its file', () => {
    expect(parseCardText('3 Gust\nMain Deck:').formatReason).toBe('found section label Main Deck on line 2');
    expect(parseCardText('3 Gust').formatReason).toBe('no section labels found');
    expect(parseCardText('3 Gust', { upload: { fileName: 'owned.csv', fileType: 'csv' } }).formatReason).toBe('uploaded file owned.csv');
  });

  it('IMP-012 / IMP-013: the labels are Plain text, Section list, Deck code (CSV or Excel rows for uploads); the menu offers the first three', () => {
    expect(FORMAT_LABELS).toEqual({ 'plain-text': 'Plain text', 'riot-text': 'Section list', 'piltover-code': 'Deck code', csv: 'CSV or Excel rows' });
    expect(OVERRIDE_FORMATS.map((f) => FORMAT_LABELS[f])).toEqual(['Plain text', 'Section list', 'Deck code']);
  });

  it('IMP-011 order: csv by upload beats a token-looking text; labels make riot-text; otherwise plain-text', () => {
    const upload = { fileName: 'owned.csv', fileType: 'csv' as const };
    expect(parseCardText('OGN-265-1', { upload }).format).toBe('csv');
    expect(parseCardText('Main Deck:\n3 Gust').format).toBe('riot-text');
    expect(parseCardText('3 Gust').format).toBe('plain-text');
    expect(parseCardText('GUST').format).toBe('plain-text');
  });

  it('IMP-014: one base32 word of 16+ letters that does not decode → plain-text with the one FORMAT_AMBIGUOUS info, not counted as an error', () => {
    const r = parseCardText(LIBRARY.v3.slice(0, 20));
    expect(r.format).toBe('plain-text');
    expect(r.issues.find((i) => i.code === 'FORMAT_AMBIGUOUS')).toEqual({
      line: 0,
      raw: '',
      code: 'FORMAT_AMBIGUOUS',
      severity: 'info',
      message: 'Some of this looks like a deck code, but not all of it, so it was read as plain text.',
    });
    expect(r.summary.errors).toBe(1); // the line itself has no leading quantity; the info is not counted
  });

  it('IMP-014 (a): no FORMAT_AMBIGUOUS under 16 letters, with a section label, or for several words', () => {
    const codes = (t: string) => parseCardText(t).issues.map((i) => i.code);
    expect(codes('GUSTGUSTGUSTGUS')).not.toContain('FORMAT_AMBIGUOUS');
    expect(codes(`Main Deck:\n${LIBRARY.v3.slice(0, 20)}`)).not.toContain('FORMAT_AMBIGUOUS');
    expect(codes(`${LIBRARY.v3.slice(0, 20)} Gust`)).not.toContain('FORMAT_AMBIGUOUS');
  });
});

describe('IMP-013 format override', () => {
  it('AC 22 / IMP-011: OGN-265-1 is read as plain text (MISSING_QUANTITY, left out), with no other format detected', () => {
    const r = parseCardText('OGN-265-1');
    expect([r.format, r.formatReason]).toEqual(['plain-text', 'no section labels found']);
    expect(r.entries).toEqual([]);
    expect(r.issues.map((i) => [i.line, i.code])).toEqual([[1, 'MISSING_QUANTITY']]);
  });

  it('AC 22 / IMP-013: the AC 16 deck code forced as Plain text is re-read as a text line: MISSING_QUANTITY, "you chose Plain text"', () => {
    const r = parseCardText(LIBRARY.readme, { format: 'plain-text' });
    expect([r.format, r.formatDetected, r.formatReason]).toEqual(['plain-text', false, 'you chose Plain text']);
    expect(r.entries).toEqual([]);
    expect(r.issues.map((i) => [i.line, i.code])).toEqual([[1, 'MISSING_QUANTITY']]);
  });

  it('IMP-013: forced Section list and Deck code give "you chose <label>"; a deck code forced as Deck code still decodes', () => {
    expect(parseCardText('3 Gust', { format: 'riot-text' }).formatReason).toBe('you chose Section list');
    const r = parseCardText(LIBRARY.readme, { format: 'piltover-code' });
    expect([r.format, r.formatDetected, r.formatReason, r.summary.totalCopies]).toEqual(['piltover-code', false, 'you chose Deck code', 64]);
  });

  it('IMP-034 / AC 48 (version part): a version-7 code forced as piltover-code is DECK_CODE_INVALID; nothing imports', () => {
    const v7 = encodeTestDeckCode({ version: 7, main: [{ set: 0, number: '7', count: 1 }] });
    expect(parseCardText(v7).format).toBe('plain-text'); // detection needs a decode
    const r = parseCardText(v7, { format: 'piltover-code' });
    expect(r.entries).toEqual([]);
    expect(r.issues.map((i) => [i.code, i.severity, i.line])).toEqual([['DECK_CODE_INVALID', 'error', 1]]);
  });
});

describe('IMP-015 / DECK-012 several deck codes; IMP-031…035 entries', () => {
  it('IMP-031 / IMP-033 / IMP-035: each decoded card is a code-only entry at {line, token: group index}; sideboard keeps its section, the main deck has none (DECK-039)', () => {
    const r = parseCardText(LIBRARY.v3);
    expect(r.entries.map((e) => [e.token, e.quantity, e.printing?.text, e.printing?.collectorNumber, e.printing?.altCollectorNumber, e.section])).toEqual([
      [0, 2, 'OGN-007', '007', undefined, null],
      [1, 1, 'OGN-007a', '007a', undefined, null],
      [2, 1, 'VEN-197s', '197s', '197*', null],
      [3, 2, 'OGN-169', '169', undefined, 'sideboard'],
    ]);
    expect(r.entries.every((e) => e.line === 1 && e.name === '' && e.inputName === undefined)).toBe(true);
  });

  it('IMP-031: the chosen champion points at a main-deck card and is not counted again; V6 additional legends count one each', () => {
    expect(parseCardText(LIBRARY.v3champ).summary.totalCopies).toBe(3);
    expect(parseCardText(LIBRARY.v6).summary.totalCopies).toBe(3);
  });

  it('AC 17 / IMP-032 / IMP-035: a card group with set index 7 → UNKNOWN_SET_INDEX at {line: 1, token: <group index>}; other groups import', () => {
    const code = encodeTestDeckCode({
      version: 2,
      main: [
        { set: 0, number: '7', count: 3 },
        { set: 7, number: '1', count: 2 },
      ],
    });
    const r = parseCardText(code);
    expect(r.format).toBe('piltover-code');
    expect(r.issues.map((i) => [i.code, i.severity, i.line, i.token])).toEqual([['UNKNOWN_SET_INDEX', 'error', 1, 1]]);
    expect(r.entries.map((e) => [e.printing?.text, e.quantity])).toEqual([['OGN-007', 3]]);
  });

  it('IMP-015: several deck codes, one per line, are one piltover-code import for owned cards', () => {
    const r = parseCardText(`${LIBRARY.v3}\n\n${LIBRARY.v4rune}`);
    expect(r.format).toBe('piltover-code');
    expect(r.formatReason).toBe('2 lines are deck codes');
    expect(r.entries.filter((e) => e.line === 3).map((e) => e.printing?.text)).toEqual(['RAD-R01', 'OGN-007']);
  });

  it('SPEC-006 AC 16 (codes part) / DECK-012: two Piltover codes on two lines in a deck import → input-level MULTIPLE_DECKS, nothing parsed', () => {
    const r = parseCardText(`${LIBRARY.v3}\n${LIBRARY.v5sp}`, { deck: true });
    expect(r.format).toBe('piltover-code');
    expect(r.entries).toEqual([]);
    expect(r.issues).toEqual([{ line: 0, raw: '', code: 'MULTIPLE_DECKS', severity: 'error', message: 'Paste one deck at a time.' }]);
    expect(parseCardText(LIBRARY.v3, { deck: true }).entries).toHaveLength(4);
  });
});
