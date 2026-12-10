/**
 * SPEC-006 Deck Import on SPEC-003 fixture F1 (live ids) for H-057 and H-047: printing codes in deck lines and Save
 * blocking (DECK-015, DECK-041, DECK-096; AC 23), TTS tokens and deck codes (DECK-012, DECK-039; ACs 16 and 25).
 *
 * AC 23 and AC 25 still name the pre-v0.20.1 hypothetical F1 codes (`RAD 001/167`, `OGN 299/298`, `RAD-001-1`); live,
 * `RAD-001/167` is another card and Lightning Rush is `VEN-156/166`. The tests below keep each AC's lines and swap in
 * the live code of the same card (board row filed for spec-writer).
 */
import type { CollectionCatalogView } from '../../core/decks/types';
import { DECK_REVIEW_TEXT, type DeckReviewState, EMPTY_REVIEW_STATE, type PreparedDeck, prepareDeckImport, reviewDeck } from './deck-import';
import { parseCardText, sourceLines } from './parse-card-list';
import { encodeTestDeckCode } from './testing/deck-code';
import { fixtureF1 } from './testing/fixture-f1';

const TODAY = new Date(2026, 11, 10);
const prep = (text: string, catalog: CollectionCatalogView = fixtureF1()): PreparedDeck =>
  prepareDeckImport(parseCardText(text, { deck: true }), sourceLines(text), catalog);
const review = (p: PreparedDeck, s: Partial<DeckReviewState> = {}) => reviewDeck(p, { ...EMPTY_REVIEW_STATE, ...s }, TODAY);
const qtyOf = (list: readonly { cardKey: string; qty: number }[], key: string) => list.find((c) => c.cardKey === key)?.qty;

describe('SPEC-006 printing codes on F1 (H-057; DECK-015, DECK-041, DECK-096)', () => {
  const AC23 = [
    'Legend: 1 Kennen, Heart of the Tempest (VEN 155/166)',
    'Main Deck:',
    'Lightning Rush x3 VEN 156 /166',
    'x2 Hextech Ray',
    '2 VEN 156',
    '1 Hextech Ray VEN 156',
  ].join('\n');

  it('AC 23 / DECK-015 / DECK-041: Lightning Rush 5 in main (lines 3 and 5 merged), Hextech Ray ×2; line 6 PRINTING_NAME_MISMATCH blocks Save ("1 card needs attention")', () => {
    const r = review(prep(AC23));
    expect(r.draft.legend?.cardKey).toBe('heart of the tempest');
    expect(qtyOf(r.draft.main, 'lightning rush')).toBe(5);
    expect(qtyOf(r.draft.main, 'hextech ray')).toBe(2);
    expect(r.attention.map((l) => [l.line, l.attention?.code])).toEqual([[6, 'PRINTING_NAME_MISMATCH']]);
    expect(r.blockers.unresolvedLines).toBe(1);
    expect(DECK_REVIEW_TEXT.needAttention(r.blockers.unresolvedLines)).toBe('1 card needs attention');
    expect(r.canSave).toBe(false);
  });

  it('AC 23: picking Hextech Ray gives ×3; Save waits for PICK_CHAMPION until "Leave empty"; saved DeckCards hold only cardKey, name, qty', () => {
    const p = prep(AC23);
    const id = review(p).attention[0].id;
    const picked = review(p, { picks: new Map([[id, 'hextech ray']]) });
    expect(qtyOf(picked.draft.main, 'hextech ray')).toBe(3);
    expect(picked.blockers).toEqual({ unresolvedLines: 0, openQuestions: 1 });
    expect(picked.canSave).toBe(false);
    const r = review(p, { picks: new Map([[id, 'hextech ray']]), champion: 'empty' });
    expect(r.canSave).toBe(true);
    for (const c of [r.draft.legend!, ...r.draft.main]) expect(Object.keys(c).sort()).toEqual(['cardKey', 'name', 'qty']);
  });

  it('AC 23 / DECK-015: "3 Lightning Rush VEN 999" is Lightning Rush ×3 with warning UNKNOWN_PRINTING, which does not block Save', () => {
    const r = review(prep('Main Deck:\n3 Lightning Rush VEN 999'));
    expect(qtyOf(r.draft.main, 'lightning rush')).toBe(3);
    expect(r.notes.map((n) => n.message)).toEqual(["VEN 999 isn't in the card data, so the card name was used."]);
    expect(r.blockers.unresolvedLines).toBe(0);
  });

  it('DECK-015: a code-only line with an unknown code (UNKNOWN_PRINTING) blocks Save; removing it unblocks', () => {
    const p = prep('Legend: 1 Kennen, Heart of the Tempest\nChampion: 1 Kennen, Storm of Shuriken\nMain Deck:\n2 OGN 999');
    expect(review(p).attention.map((l) => l.attention?.code)).toEqual(['UNKNOWN_PRINTING']);
    expect(review(p).canSave).toBe(false);
    expect(review(p, { removed: new Set([review(p).attention[0].id]) }).canSave).toBe(true);
  });

  it('DECK-015 / IMP-067: VARIANT_UNMAPPED (OGN-007z) uses the base card with a note and does not block Save', () => {
    const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nChampion: 1 Kennen, Storm of Shuriken\nMain Deck:\n2 OGN-007z'));
    expect(r.notes.map((n) => [n.line, n.message, n.removable])).toEqual([[4, "OGN-007z isn't in the card data, so the base printing was used.", false]]);
    expect(r.blockers.unresolvedLines).toBe(0);
    expect(r.canSave).toBe(true);
  });

  it('DECK-015 / IMP-067: AMBIGUOUS_PRINTING lists the code\'s cards to pick and blocks Save; a name that is one of them settles it', () => {
    // Invented: a second card on Hextech Ray's number, so OGN 009 names two cards (CARD-036 ambiguous).
    const catalog = fixtureF1();
    catalog.printings['TEST-OGN-009'] = { ...catalog.printings['OGN-009/298'], printingId: 'TEST-OGN-009', cardKey: 'gust' };
    const open = review(prep('Main Deck:\n2 OGN 009', catalog));
    expect(open.attention.map((l) => [l.attention?.code, l.choices.map((c) => c.name)])).toEqual([['AMBIGUOUS_PRINTING', ['Gust', 'Hextech Ray']]]);
    expect(open.canSave).toBe(false);
    const named = review(prep('Main Deck:\n2 Gust OGN 009', catalog));
    expect(named.attention).toEqual([]);
    expect(qtyOf(named.draft.main, 'gust')).toBe(2);
  });
});

describe('SPEC-006 TTS tokens and deck codes on F1 (H-047; DECK-012, DECK-039, DECK-041, DECK-096)', () => {
  it('AC 25 (TTS part, live code VEN-156 for Lightning Rush): VEN-156-1 VEN-156-1 VEN-156-2 → Lightning Rush ×3, main by inference, saved with cardKey, name, qty 3', () => {
    const p = prep('VEN-156-1 VEN-156-1 VEN-156-2');
    expect(p.sourceFormat).toBe('tts');
    const r = review(p, { legend: 'empty' });
    expect(r.draft.main).toEqual([{ cardKey: 'lightning rush', name: 'Lightning Rush', qty: 3 }]);
    expect(r.lines.map((l) => [l.zone, l.zoneMethod])).toEqual([['main', 'inferred'], ['main', 'inferred']]);
    // VEN-156a is not in the card data: a note that does not block (IMP-036a, DECK-015).
    expect(r.notes.map((n) => n.message)).toEqual(["VEN-156-2 isn't in the card data, so the base printing was used."]);
    expect(r.blockers.unresolvedLines).toBe(0);
  });

  it('AC 16 (codes part) / DECK-012: two Piltover codes on two lines → MULTIPLE_DECKS, no lines to review', () => {
    const one = encodeTestDeckCode({ version: 2, main: [{ set: 0, number: '169', count: 3 }] });
    const parsed = parseCardText(`${one}\n${one}`, { deck: true });
    expect(parsed.issues.map((i) => i.code)).toEqual(['MULTIPLE_DECKS']);
    expect(prepareDeckImport(parsed, [], fixtureF1()).lines).toEqual([]);
  });

  it('DECK-039: a decoded sideboard goes to sideboard by section; the main deck is unsectioned (inferred)', () => {
    const code = encodeTestDeckCode({ version: 2, main: [{ set: 0, number: '169', count: 3 }], sideboard: [{ set: 0, number: '9', count: 2 }] });
    const p = prep(code);
    expect(p.sourceFormat).toBe('piltover-code');
    const r = review(p, { legend: 'empty' });
    expect(r.draft.main).toEqual([{ cardKey: 'gust', name: 'Gust', qty: 3 }]);
    expect(r.draft.sideboard).toEqual([{ cardKey: 'hextech ray', name: 'Hextech Ray', qty: 2 }]);
    expect(r.lines.map((l) => [l.zone, l.zoneMethod])).toEqual([['main', 'inferred'], ['sideboard', 'section']]);
  });

  it('DECK-041 / IMP-032: a card group with an unknown set index (UNKNOWN_SET_INDEX) blocks Save until the user removes it', () => {
    const code = encodeTestDeckCode({ version: 2, main: [{ set: 0, number: '169', count: 3 }, { set: 8, number: '1', count: 1 }] });
    const p = prep(code);
    const open = review(p, { legend: 'empty' });
    expect(open.attention.map((l) => l.attention?.code)).toEqual(['UNKNOWN_SET_INDEX']);
    expect(open.canSave).toBe(false);
    expect(review(p, { legend: 'empty', removed: new Set([open.attention[0].id]) }).canSave).toBe(true);
  });
});
