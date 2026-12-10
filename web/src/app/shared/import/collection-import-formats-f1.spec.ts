/**
 * SPEC-003 on fixture F1 (live ids) for H-057 and H-047: the `ParsedLine` result of resolution (status, `method`,
 * `printingId`, `confidence`, issue codes; IMP-066…069, ACs 29 to 32) and TTS tokens and deck codes resolved by
 * CARD-036 (IMP-033, IMP-036a, IMP-037; ACs 11, 12, 16, 47, 48, 49).
 *
 * ACs 16 and 48 need a real deck code with known contents, which research doesn't have yet: those parts stay BLOCKED
 * and the tests below use codes written from the library's documented layout (`testing/deck-code.ts`).
 */
import type { CollectionCatalogView } from '../../core/decks/types';
import { addToCollection, resolveCollectionImport } from './collection-commit';
import { type ParseOptions, parseCardText } from './parse-card-list';
import { encodeTestDeckCode } from './testing/deck-code';
import { F1_EXTRA, fixtureF1 } from './testing/fixture-f1';

const AT = '2026-12-10T12:00:00.000Z';
/** F1 plus `Herald of the Arcane` (live `OGN-265/298`), the card behind AC 11 and AC 12's `OGN-265`. */
const WITH_265 = { 'herald of the arcane': ['OGN-265/298'] };

const resolve = (text: string, catalog: CollectionCatalogView = fixtureF1(), options: ParseOptions = {}) =>
  resolveCollectionImport(parseCardText(text, options), catalog);

describe('H-057: ParsedLine after resolution on F1 (IMP-066 to IMP-069)', () => {
  it('AC 30 / IMP-067: "3 Fury Rune OGN 007/298" is resolved, method printing, printingId OGN-007/298, confidence 1, no issue', () => {
    const r = resolve('3 Fury Rune OGN 007/298');
    expect(r.lines).toEqual([
      {
        line: 1,
        quantity: 3,
        inputName: 'Fury Rune',
        printing: { setCode: 'OGN', collectorNumber: '007/298', text: 'OGN 007/298' },
        status: 'resolved',
        resolved: { cardKey: 'fury rune', displayName: 'Fury Rune', printingId: 'OGN-007/298', method: 'printing', confidence: 1 },
        issues: [],
      },
    ]);
    expect([r.resolvedExact, r.needsReview]).toEqual([1, 0]);
  });

  it('AC 30 / IMP-066 (ParsedLine contract): the code-only line "3 OGN 007/298" has no inputName, before and after resolution', () => {
    const parsed = parseCardText('3 OGN 007/298');
    expect('inputName' in parsed.entries[0]).toBe(false);
    const r = resolveCollectionImport(parsed, fixtureF1());
    expect('inputName' in r.lines![0]).toBe(false);
    expect(r.lines![0].resolved).toMatchObject({ cardKey: 'fury rune', printingId: 'OGN-007/298', method: 'printing' });
  });

  it('AC 29 / IMP-067 exact-name guard: "1 Ion Arc 2" resolves by name (method exact), printing null, no printing issue', () => {
    const r = resolve('1 Ion Arc 2');
    expect(r.lines![0]).toMatchObject({ status: 'resolved', printing: null, issues: [] });
    expect(r.lines![0].resolved).toEqual({ cardKey: 'ion arc 2', displayName: 'Ion Arc 2', method: 'exact', confidence: 1 });
    expect(parseCardText('1 Ion Arc 2').entries[0].printing).toMatchObject({ setCode: 'ARC', collectorNumber: '2' });
  });

  it('AC 31 / IMP-068: (b) a code and a name of two cards → needs-review, warning PRINTING_NAME_MISMATCH; (c) a name that is no card → resolved by printing, same warning', () => {
    const b = resolve('3 Hextech Ray OGN 007/298');
    expect(b.lines![0]).toMatchObject({ status: 'needs-review', issues: [{ code: 'PRINTING_NAME_MISMATCH', severity: 'warning' }] });
    expect(b.lines![0].resolved).toBeUndefined();
    expect(b.needsReview).toBe(1);
    const c = resolve('3 Fury Rnue OGN 007/298');
    expect(c.lines![0]).toMatchObject({
      status: 'resolved',
      resolved: { cardKey: 'fury rune', printingId: 'OGN-007/298', method: 'printing', confidence: 1 },
      issues: [{ code: 'PRINTING_NAME_MISMATCH', severity: 'warning' }],
    });
  });

  it('AC 32 / IMP-069 / IMP-067: UNKNOWN_PRINTING warning with the name used, error for code-only; VARIANT_UNMAPPED on the base printing', () => {
    const r = resolve('3 Fury Rune OGN 999\n2 OGN 999\n1 OGN-007z Fury Rune');
    expect(r.lines!.map((l) => [l.line, l.status, l.resolved?.method, l.resolved?.printingId, l.issues])).toEqual([
      [1, 'resolved', 'exact', undefined, [{ code: 'UNKNOWN_PRINTING', severity: 'warning' }]],
      [2, 'error', undefined, undefined, [{ code: 'UNKNOWN_PRINTING', severity: 'error' }]],
      [3, 'resolved', 'printing', 'OGN-007/298', [{ code: 'VARIANT_UNMAPPED', severity: 'warning' }]],
    ]);
  });
});

describe('H-047: TTS tokens resolved on F1 (IMP-036, IMP-036a, IMP-037, IMP-038)', () => {
  it('AC 11: OGN-265-1 OGN-265-1 ogn-265-1 → tts, one printing OGN-265 ×3 on the cardKey CARD-036 gives, byPrinting[OGN-265/298] = 3', () => {
    const parsed = parseCardText('OGN-265-1 OGN-265-1 ogn-265-1');
    expect(parsed.format).toBe('tts');
    expect(parsed.entries).toHaveLength(1);
    const r = resolveCollectionImport(parsed, fixtureF1(WITH_265));
    expect(r.cards).toEqual({ 'herald of the arcane': { quantity: 3, byPrinting: { 'OGN-265/298': 3 } } });
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
  });

  it('AC 12 / IMP-037: OGN-265-1 OGN-999-1 → token 1 is UNKNOWN_PRINTING at {line: 1, token: 1}; OGN-265 still imports ×1', () => {
    const r = resolve('OGN-265-1 OGN-999-1', fixtureF1(WITH_265));
    expect(r.cards).toEqual({ 'herald of the arcane': { quantity: 1, byPrinting: { 'OGN-265/298': 1 } } });
    expect(r.leftOut).toEqual([
      { line: 1, token: 1, code: 'UNKNOWN_PRINTING', message: "OGN-999-1 isn't in the card data. Add the card name or fix the code." },
    ]);
    expect(r.lines![1]).toMatchObject({ line: 1, token: 1, status: 'error', issues: [{ code: 'UNKNOWN_PRINTING', severity: 'error' }] });
  });

  it('AC 47: OGN-007-1 OGN-007-1 OGN-007-2 → 3 copies; Fury Rune ×3 with OGN-007/298 = 2 and OGN-007a/298 = 1', () => {
    const r = resolve('OGN-007-1 OGN-007-1 OGN-007-2');
    expect(r.cards).toEqual({ 'fury rune': { quantity: 3, byPrinting: { 'OGN-007/298': 2, 'OGN-007a/298': 1 } } });
    expect(r.notes).toEqual([]);
  });

  it('AC 47: OGN-007-3 → base printing with VARIANT_UNMAPPED at {line: 1, token: 0}, counts 1', () => {
    const r = resolve('OGN-007-3');
    expect(r.cards).toEqual({ 'fury rune': { quantity: 1, byPrinting: { 'OGN-007/298': 1 } } });
    expect(r.notes).toEqual([
      { line: 1, token: 0, code: 'VARIANT_UNMAPPED', message: "OGN-007-3 isn't in the card data, so the base printing was used." },
    ]);
  });

  it('AC 47: OGN-007a-2 → OGN-007a/298 (letter as written) with VARIANT_UNMAPPED', () => {
    const r = resolve('OGN-007a-2');
    expect(r.cards).toEqual({ 'fury rune': { quantity: 1, byPrinting: { 'OGN-007a/298': 1 } } });
    expect(r.notes.map((n) => [n.code, n.token])).toEqual([['VARIANT_UNMAPPED', 0]]);
  });

  it('AC 47: OGN-169-2 (Gust, no a printing) → base OGN-169/298 with VARIANT_UNMAPPED, total 1; forced tts OGN-007 → UNPARSEABLE_TOKEN', () => {
    const r = resolve('OGN-169-2');
    expect(r.cards).toEqual({ gust: { quantity: 1, byPrinting: { 'OGN-169/298': 1 } } });
    expect(r.copies).toBe(1);
    expect(r.notes.map((n) => n.code)).toEqual(['VARIANT_UNMAPPED']);
    expect(parseCardText('OGN-007', { format: 'tts' }).issues.map((i) => i.code)).toEqual(['UNPARSEABLE_TOKEN']);
  });
});

describe('H-047: Piltover deck codes resolved on F1 (IMP-031 to IMP-033)', () => {
  it('AC 16 (BLOCKED: needs a real V2 code with known contents; this uses a code written from the documented layout): piltover-code, main deck and sideboard merged by cardKey', () => {
    const code = encodeTestDeckCode({
      version: 2,
      main: [
        { set: 0, number: '7', count: 2 },
        { set: 0, number: '169', count: 3 },
      ],
      sideboard: [{ set: 0, variant: 1, number: '7', count: 1 }],
    });
    const parsed = parseCardText(code);
    expect(parsed.format).toBe('piltover-code');
    const r = resolveCollectionImport(parsed, fixtureF1());
    expect(r.cards).toEqual({
      'fury rune': { quantity: 3, byPrinting: { 'OGN-007/298': 2, 'OGN-007a/298': 1 } },
      gust: { quantity: 3, byPrinting: { 'OGN-169/298': 3 } },
    });
  });

  it('AC 48 (letters and SP; the real-code part is BLOCKED): a → OGN-007a/298; b → base + VARIANT_UNMAPPED; none → base; VEN 197 s → VEN-197*/166; VEN SP1a → UNKNOWN_PRINTING, others import', () => {
    const code = encodeTestDeckCode({
      version: 5,
      main: [
        { set: 0, number: '7', count: 1 },
        { set: 0, variant: 1, number: '7', count: 1 },
        { set: 0, variant: 3, number: '7', count: 1 },
        { set: 5, variant: 2, number: '197', count: 1 },
        { set: 5, variant: 1, number: 'SP1', count: 1 },
      ],
    });
    const parsed = parseCardText(code);
    expect(parsed.entries.map((e) => [e.token, e.printing?.text])).toEqual([
      [0, 'OGN-007'],
      [1, 'OGN-007a'],
      [2, 'OGN-007b'],
      [3, 'VEN-SP1a'],
      [4, 'VEN-197s'],
    ]);
    const r = resolveCollectionImport(parsed, fixtureF1(F1_EXTRA));
    expect(r.lines!.map((l) => [l.printing?.text, l.status, l.resolved?.printingId ?? null, l.issues.map((i) => i.code)])).toEqual([
      ['OGN-007', 'resolved', 'OGN-007/298', []],
      ['OGN-007a', 'resolved', 'OGN-007a/298', []],
      ['OGN-007b', 'resolved', 'OGN-007/298', ['VARIANT_UNMAPPED']],
      ['VEN-SP1a', 'error', null, ['UNKNOWN_PRINTING']],
      ['VEN-197s', 'resolved', 'VEN-197*/166', []],
    ]);
    expect(r.leftOut).toEqual([
      { line: 1, token: 3, code: 'UNKNOWN_PRINTING', message: "VEN-SP1a isn't in the card data. Add the card name or fix the code." },
    ]);
    expect(r.cards['fury rune']).toEqual({ quantity: 3, byPrinting: { 'OGN-007/298': 2, 'OGN-007a/298': 1 } });
    expect(r.cards['heart of the tempest']).toEqual({ quantity: 1, byPrinting: { 'VEN-197*/166': 1 } });
  });

  it('AC 17 on F1: the UNKNOWN_SET_INDEX group is left out by the parser and the other groups commit', () => {
    const code = encodeTestDeckCode({ version: 2, main: [{ set: 0, number: '169', count: 2 }, { set: 9, number: '1', count: 1 }] });
    const parsed = parseCardText(code);
    expect(parsed.issues.map((i) => [i.code, i.token])).toEqual([['UNKNOWN_SET_INDEX', 1]]);
    const written = addToCollection(null, resolveCollectionImport(parsed, fixtureF1()), AT);
    expect(written.cards).toEqual({ gust: { quantity: 2, byPrinting: { 'OGN-169/298': 2 } } });
  });
});

describe('H-047: IMP-016 bold labels on F1', () => {
  it('AC 49: the bold-marked paste is riot-text with sections legend, champion, main, runes, sideboard, and resolves as the unmarked list; *Gust* is MISSING_QUANTITY', () => {
    const catalog = () => fixtureF1({ 'decree of unity': ['VEN-131/166'] });
    const marked = [
      '**Legend:**', '1 Kennen, Heart of the Tempest', '**Champion:**', '1 Kennen, Storm of Shuriken', '**Main Deck**:', '3 Gust',
      'Rune Pool:', '9 Chaos Rune', '**Sideboard:**', '2 Decree of Unity',
    ].join('\n');
    const parsed = parseCardText(marked);
    expect(parsed.format).toBe('riot-text');
    expect(parsed.issues).toEqual([]);
    expect(parsed.entries.map((e) => e.section)).toEqual(['legend', 'champion', 'main', 'runes', 'sideboard']);
    const unmarked = marked.replace(/\*/g, '');
    const a = resolveCollectionImport(parsed, catalog());
    const b = resolveCollectionImport(parseCardText(unmarked), catalog());
    expect(a.cards).toEqual(b.cards);
    expect(Object.keys(a.cards).sort()).toEqual(['chaos rune', 'decree of unity', 'gust', 'heart of the tempest', 'kennen storm of shuriken']);
    expect([a.leftOut, a.toPick]).toEqual([[], []]);
    expect(parseCardText('*Gust*').issues.map((i) => i.code)).toEqual(['MISSING_QUANTITY']);
  });
});
