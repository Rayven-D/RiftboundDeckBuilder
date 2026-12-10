/**
 * SPEC-006 Deck Import on SPEC-003 fixture F1 (live ids) for H-057 and H-047: printing codes in deck lines and Save
 * blocking (DECK-015, DECK-041, DECK-096; ACs 22 and 23, SPEC-006 0.31 with the live codes) and deck codes (DECK-012,
 * DECK-039; AC 16).
 */
import type { CollectionCatalogView } from '../../core/decks/types';
import { DECK_REVIEW_TEXT, type DeckReviewState, EMPTY_REVIEW_STATE, type PreparedDeck, prepareDeckImport, reviewDeck } from './deck-import';
import { parseCardText, sourceLines } from './parse-card-list';
import { README_DECK_CODE, encodeTestDeckCode } from './testing/deck-code';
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

  it('AC 23 / DECK-015: "3 Lightning Rush VEN 999" is Lightning Rush ×3 in main with warning UNKNOWN_PRINTING, which does not block Save (the Legend question is a separate blocker)', () => {
    const p = prep('Main Deck:\n3 Lightning Rush VEN 999');
    const r = review(p);
    expect(qtyOf(r.draft.main, 'lightning rush')).toBe(3);
    expect(r.notes.map((n) => n.message)).toEqual(["VEN 999 isn't in the card data, so the card name was used."]);
    expect(r.blockers.unresolvedLines).toBe(0);
    expect(r.questions.map((q) => q.kind)).toContain('PICK_LEGEND');
    expect(r.canSave).toBe(false);
    expect(review(p, { legend: 'empty' }).canSave).toBe(true);
  });

  it('AC 23: with line 6 open the Save hint is "1 card needs attention"; after the pick it is "1 question to answer"', () => {
    const p = prep(AC23);
    expect(DECK_REVIEW_TEXT.needAttention(review(p).blockers.unresolvedLines)).toBe('1 card needs attention');
    const picked = review(p, { picks: new Map([[review(p).attention[0].id, 'hextech ray']]) });
    expect(DECK_REVIEW_TEXT.questions(picked.blockers.openQuestions)).toBe('1 question to answer');
  });

  it('DECK-015: a code-only line with an unknown code (UNKNOWN_PRINTING) blocks Save; removing it unblocks', () => {
    const p = prep('Legend: 1 Kennen, Heart of the Tempest\nChampion: 1 Kennen, Storm of Shuriken\nMain Deck:\n2 OGN 999');
    expect(review(p).attention.map((l) => l.attention?.code)).toEqual(['UNKNOWN_PRINTING']);
    expect(review(p).canSave).toBe(false);
    expect(review(p, { removed: new Set([review(p).attention[0].id]) }).canSave).toBe(true);
  });

  it('DECK-015 / IMP-067: VARIANT_UNMAPPED (OGN-007z) uses the base card with a note and does not block Save', () => {
    const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nChampion: 1 Kennen, Storm of Shuriken\nMain Deck:\n2 OGN-007z'));
    expect(r.notes.map((n) => [n.line, n.message, n.removable])).toEqual([[4, "OGN-007z isn't in the card data, so the closest printing was used.", false]]);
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

describe('SPEC-006 0.32 entries by cardKey (AC 22, DECK-096)', () => {
  // AC 22 names `2 OGN-265`, live a Legend (Herald of the Arcane), not a unit; the unit Mega-Mech `OGN-088` stands in (H-1158).
  const withUnit = () => fixtureF1({ megamech: ['OGN-088/298'] });

  it('SPEC-006 0.32 AC 22 / DECK-096: "2 OGN-088" (Mega-Mech, a unit printing OGN-088/298) is stored as a DeckCard with only cardKey, name and qty 2', () => {
    const r = review(prep('2 OGN-088', withUnit()), { legend: 'empty' });
    expect(r.draft.main).toEqual([{ cardKey: 'megamech', name: 'Mega-Mech', qty: 2 }]);
    expect(Object.keys(r.draft.main[0]).sort()).toEqual(['cardKey', 'name', 'qty']);
  });

  it('SPEC-006 0.32 AC 22 / DECK-096: the deck takes no collection or tags input, so changing them cannot change it; the same text gives byte-identical cards', () => {
    const a = JSON.stringify(review(prep('2 OGN-088', withUnit()), { legend: 'empty' }).draft.main);
    const b = JSON.stringify(review(prep('2 OGN-088', withUnit()), { legend: 'empty' }).draft.main);
    expect(a).toBe(b);
    expect(prepareDeckImport.length).toBe(3); // parse result, source lines, catalog
  });

  it('DECK-039 (README code): a deck code is read as piltover-code and its 8 sideboard copies keep section sideboard', () => {
    expect(prep(README_DECK_CODE).sourceFormat).toBe('piltover-code');
    const side = parseCardText(README_DECK_CODE, { deck: true }).entries.filter((e) => e.section === 'sideboard');
    expect(side.reduce((n, e) => n + e.quantity, 0)).toBe(8);
  });
});

describe('SPEC-006 deck codes on F1 (H-047; DECK-012, DECK-039, DECK-041, DECK-096)', () => {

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

describe('SPEC-006 0.32 DECK-015 with SPEC-003 0.27 (H-1163, H-1164)', () => {
  it('SPEC-003 AC 71 (Import deck) / DECK-015 / IMP-068 (a): "Legend: 1 Kennen, Heart of the Tempest VEN-155" resolves to Heart of the Tempest with no note', () => {
    const p = prep('Legend: 1 Kennen, Heart of the Tempest VEN-155');
    expect(p.lines.map((l) => [l.card?.cardKey, l.attention, l.note])).toEqual([['heart of the tempest', null, null]]);
    const r = review(p);
    expect(r.draft.legend?.cardKey).toBe('heart of the tempest');
    expect(r.notes).toEqual([]);
    expect(r.attention).toEqual([]);
    const bare = prep('1 Kennen, Heart of the Tempest VEN-155');
    expect(bare.lines.map((l) => [l.card?.cardKey, l.attention, l.note])).toEqual([['heart of the tempest', null, null]]);
  });

  it("SPEC-003 AC 71 (Import deck) / IMP-068 (b), (c): a Legend alias beside another card's code is PRINTING_NAME_MISMATCH; a misspelt alias keeps the code's card with the note", () => {
    const b = prep('1 Kennen, Storm of Shuriken VEN-155');
    expect(b.lines[0].attention?.code).toBe('PRINTING_NAME_MISMATCH');
    const viaAlias = prep('1 Kennen, Heart of the Tempest VEN-113');
    expect(viaAlias.lines[0].attention?.code).toBe('PRINTING_NAME_MISMATCH');
    expect(viaAlias.lines[0].choices.map((c) => c.cardKey)).toEqual(['kennen storm of shuriken', 'heart of the tempest']);
    const c = prep('1 Kenen, Heart of the Tempest VEN-155');
    expect(c.lines[0]).toMatchObject({ attention: null, noteKind: 'codeUsed' });
    expect(c.lines[0].card?.cardKey).toBe('heart of the tempest');
  });

  it('DECK-015 v0.32 / IMP-067 (1): a promo code (OGN-169-p) gives Gust with the promo note, which does not block Save', () => {
    const r = review(prep('Main Deck:\n3 Gust OGN-169-p'), { legend: 'empty', champion: 'empty' });
    expect(qtyOf(r.draft.main, 'gust')).toBe(3);
    expect(r.attention).toEqual([]);
    expect(r.notes.map((n) => n.message)).toEqual(["OGN-169-p is a promo the card data doesn't have, so it was added as Gust with no printing."]);
    expect(r.blockers.unresolvedLines).toBe(0);
  });

  it('DECK-015 v0.32 / IMP-064 (f): -Foil and -STAR codes resolve with no note; a code-only unknown promo blocks as UNKNOWN_PRINTING', () => {
    const p = prep('1 OGN-007a-Foil\n1 VEN-197-STAR\n1 OGN-999-p');
    expect(p.lines.map((l) => [l.card?.cardKey ?? null, l.note, l.attention?.code ?? null])).toEqual([
      ['fury rune', null, null],
      ['heart of the tempest', null, null],
      [null, null, 'UNKNOWN_PRINTING'],
    ]);
  });
});

describe('SPEC-006 0.32 DECK-076 legacy sourceFormat tts (H-1164)', () => {
  it('DECK-076: no import writes tts: detected and forced formats give riot-text, plain-text, piltover-code or csv only', () => {
    const formats = new Set<string>([
      prep('Main Deck:\n3 Gust').sourceFormat,
      prep('3 Gust').sourceFormat,
      prep(README_DECK_CODE).sourceFormat,
      prepareDeckImport(parseCardText('3 Gust', { deck: true, upload: { fileName: 'deck.csv', fileType: 'csv' } }), ['3 Gust'], fixtureF1()).sourceFormat,
      ...(['plain-text', 'riot-text', 'piltover-code'] as const).map(
        (format) => prepareDeckImport(parseCardText('3 Gust', { deck: true, format }), ['3 Gust'], fixtureF1()).sourceFormat,
      ),
    ]);
    expect([...formats].sort()).toEqual(['csv', 'piltover-code', 'plain-text', 'riot-text']);
    expect(formats.has('tts')).toBe(false);
  });
});
