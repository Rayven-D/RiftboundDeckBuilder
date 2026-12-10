/**
 * SPEC-003 IMP-011…015 and IMP-031…039 in the shared parser (H-047): format detection, its reason and the user's
 * override, TTS tokens and Piltover Archive deck codes, and SPEC-006 DECK-012 (one deck code per deck). Catalog-free;
 * resolution on fixture F1 is in `collection-import-formats-f1.spec.ts` and `deck-import-f1.spec.ts`.
 *
 * No real deck code with known contents is in the brain (SPEC-003 ACs 16 and 48 are BLOCKED on one). The decoder is
 * checked against codes the npm 1.5.0 library itself wrote (community reference implementation, IMP-031) and against
 * codes written from its documented layout (`testing/deck-code.ts`).
 */
import { PILTOVER_SETS, decodeDeckCode, ttsPrinting } from './import-formats';
import { parseCardText } from './parse-card-list';
import { encodeTestDeckCode } from './testing/deck-code';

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
  /** The library README's decoding example (21 main-deck cards, 8 sideboard cards). */
  readme: 'CIAAAAAAAAAQCAAAA4AACAIAABMQAAILAAAAICIMDMOVOX3AM5UHIAIDAAACO6XYAEAQKAAABX3QDGACUABKIAQAAEBQAAAWDBOQCAQAABMHE',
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

  it('IMP-031: decodes the README example: 21 main-deck cards with 7× OGN-007 and 5× OGN-089, and the documented sideboard', () => {
    const c = cardsOf(LIBRARY.readme);
    expect(c['main']).toHaveLength(21);
    expect(c['main'].slice(0, 2)).toEqual(['OGN-007 x7', 'OGN-089 x5']);
    expect(c['sideboard']).toEqual(['OGN-022 x2', 'OGN-024 x2', 'OGN-093 x2', 'OGN-088 x1', 'OGN-114 x1']);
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

  it('AC 48 / IMP-032 (table part; the real-code part is BLOCKED: no real code with known contents): set indexes 6 and 0…5 read RAD, OGN, OGS, ARC, SFD, UNL, VEN', () => {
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
    expect([r.format, r.formatDetected, r.formatReason]).toEqual(['piltover-code', true, 'the input is a Piltover Archive deck code (version 3)']);
  });

  it('IMP-011 (3) / IMP-012: every word a SET-NUMBER-ART token is tts, across lines', () => {
    const r = parseCardText('OGN-265-1 OGN-265-1\nogn-265-1');
    expect(r.format).toBe('tts');
    expect(r.formatReason).toBe('every word is a Tabletop Simulator token (SET-NUMBER-ART), like OGN-265-1');
  });

  it('IMP-011 order: csv by upload beats a token-looking text; labels make riot-text; otherwise plain-text', () => {
    const upload = { fileName: 'owned.csv', fileType: 'csv' as const };
    expect(parseCardText('OGN-265-1', { upload }).format).toBe('csv');
    expect(parseCardText('Main Deck:\n3 Gust').format).toBe('riot-text');
    expect(parseCardText('3 Gust').format).toBe('plain-text');
    expect(parseCardText('GUST').format).toBe('plain-text');
  });

  it('IMP-014: mostly TTS tokens but not all → plain-text with info FORMAT_AMBIGUOUS naming Tabletop Simulator', () => {
    const r = parseCardText('OGN-265-1 OGN-265-1 OGN-265-1 Gust');
    expect(r.format).toBe('plain-text');
    expect(r.issues.find((i) => i.code === 'FORMAT_AMBIGUOUS')).toEqual({
      line: 0,
      raw: '',
      code: 'FORMAT_AMBIGUOUS',
      severity: 'info',
      message: 'Some of this looks like Tabletop Simulator, but not all of it, so it was read as plain text.',
    });
    expect(r.summary.errors).toBe(1); // the line itself has no leading quantity; the info is not counted
  });

  it('IMP-014: one long base32 word that does not decode → plain-text with info FORMAT_AMBIGUOUS naming the deck code', () => {
    const r = parseCardText(LIBRARY.v3.slice(0, 20));
    expect(r.format).toBe('plain-text');
    expect(r.issues.find((i) => i.code === 'FORMAT_AMBIGUOUS')?.message).toContain('Piltover Archive deck code');
  });
});

describe('IMP-013 format override', () => {
  it('AC 22 / IMP-013: OGN-265-1 detected as tts; forced plain-text it is re-parsed as a text line: MISSING_QUANTITY, left out', () => {
    expect(parseCardText('OGN-265-1').format).toBe('tts');
    const r = parseCardText('OGN-265-1', { format: 'plain-text' });
    expect([r.format, r.formatDetected, r.formatReason]).toEqual(['plain-text', false, 'you chose Plain text']);
    expect(r.entries).toEqual([]);
    expect(r.issues.map((i) => [i.line, i.code])).toEqual([[1, 'MISSING_QUANTITY']]);
  });

  it('IMP-013 / IMP-039: forced tts makes every other word UNPARSEABLE_TOKEN at its token index (no art number, a letter art number)', () => {
    const r = parseCardText('OGN-007 OGN-265-x\nOGN-265-1', { format: 'tts' });
    expect(r.format).toBe('tts');
    expect(r.issues.map((i) => [i.code, i.line, i.token, i.raw])).toEqual([
      ['UNPARSEABLE_TOKEN', 1, 0, 'OGN-007'],
      ['UNPARSEABLE_TOKEN', 1, 1, 'OGN-265-x'],
    ]);
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ line: 2, token: 2 });
  });

  it('IMP-034 / AC 48 (version part): a version-7 code forced as piltover-code is DECK_CODE_INVALID; nothing imports', () => {
    const v7 = encodeTestDeckCode({ version: 7, main: [{ set: 0, number: '7', count: 1 }] });
    expect(parseCardText(v7).format).toBe('plain-text'); // detection needs a decode
    const r = parseCardText(v7, { format: 'piltover-code' });
    expect(r.entries).toEqual([]);
    expect(r.issues.map((i) => [i.code, i.severity, i.line])).toEqual([['DECK_CODE_INVALID', 'error', 1]]);
  });
});

describe('IMP-036…038 TTS tokens', () => {
  it('AC 11 / IMP-036 / IMP-038: OGN-265-1 OGN-265-1 ogn-265-1 is one code-only entry OGN-265 ×3 (one copy per token), no name', () => {
    const r = parseCardText('OGN-265-1 OGN-265-1 ogn-265-1');
    expect(r.entries).toEqual([
      { line: 1, token: 0, quantity: 3, name: '', printing: { setCode: 'OGN', collectorNumber: '265', text: 'OGN-265-1' }, section: null },
    ]);
    expect(r.entries[0].inputName).toBeUndefined();
    expect(r.summary).toMatchObject({ entriesParsed: 1, totalCopies: 3, errors: 0 });
  });

  it('AC 47 / IMP-036 / IMP-036a: OGN-007-1 OGN-007-1 OGN-007-2 is 3 copies, not 1 + 1 + 2; art 2 is the suffix hint a', () => {
    const r = parseCardText('OGN-007-1 OGN-007-1 OGN-007-2');
    expect(r.format).toBe('tts');
    expect(r.summary.totalCopies).toBe(3);
    expect(r.entries.map((e) => [e.token, e.quantity, e.printing?.collectorNumber, e.printing?.variantUnmapped])).toEqual([
      [0, 2, '007', undefined],
      [2, 1, '007a', undefined],
    ]);
  });

  it('IMP-036a: art 3 or more, and art above 1 on a lettered number, keep the number as written and are marked VARIANT_UNMAPPED', () => {
    expect(ttsPrinting('OGN-007-3')).toEqual({ setCode: 'OGN', collectorNumber: '007', variantUnmapped: true });
    expect(ttsPrinting('OGN-007a-2')).toEqual({ setCode: 'OGN', collectorNumber: '007a', variantUnmapped: true });
    expect(ttsPrinting('OGN-007a-1')).toEqual({ setCode: 'OGN', collectorNumber: '007a', variantUnmapped: false });
    expect(ttsPrinting('OGN-007')).toBeNull();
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
    expect(r.formatReason).toBe('2 lines are Piltover Archive deck codes');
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
