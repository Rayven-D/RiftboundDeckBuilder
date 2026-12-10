/**
 * SPEC-010 SYNC-018 (a) v0.22 (H-711): `cardsEditedAt` (DECK-122) and `sourceFormat: 'manual'` / `format: '2v2'`
 * (DECK-124, DECK-118) round-trip between the browser record and the deck document, and the pull check accepts them.
 */
import { makeDeck } from '../../core/decks/engine-fixtures';
import { deckFromDoc, deckToDoc } from './merge';
import { validDeck } from './validate';

const ID = '0b7c0000-0000-4000-8000-0000000000f1';

describe('deck document fields (SYNC-018 (a), H-711)', () => {
  it('SYNC-018 DECK-122 cardsEditedAt is a time in the document and an ISO string in the browser; absent stays absent', () => {
    const deck = { ...makeDeck(ID, 'K', { main: [['Gust', 1]] }), cardsEditedAt: '2026-11-29T12:00:00.000Z' };
    const doc = deckToDoc(deck);
    expect(doc.cardsEditedAt).toBe(Date.parse('2026-11-29T12:00:00.000Z'));
    expect(validDeck(ID, doc)).toBe(true);
    expect(deckFromDoc(ID, doc).cardsEditedAt).toBe('2026-11-29T12:00:00.000Z');
    const plain = deckToDoc(makeDeck(ID, 'K', { main: [['Gust', 1]] }));
    expect('cardsEditedAt' in plain).toBe(false);
    expect('cardsEditedAt' in deckFromDoc(ID, plain)).toBe(false);
  });

  it('SYNC-112 DECK-124 / DECK-118 a manual New deck and a 2v2 deck pass the pull check; a bad cardsEditedAt does not', () => {
    const manual = deckToDoc({ ...makeDeck(ID, 'New deck', { main: [['Gust', 1]] }), sourceFormat: 'manual', format: '2v2' });
    expect(validDeck(ID, manual)).toBe(true);
    expect(validDeck(ID, { ...manual, cardsEditedAt: 'yesterday' })).toBe(false);
    expect(validDeck(ID, { ...manual, format: 'sealed' })).toBe(false);
  });
});

describe('SPEC-006 0.32 DECK-076 legacy sourceFormat tts (H-1164)', () => {
  it('DECK-076: a deck stored with sourceFormat tts before the withdrawal passes the pull check and round-trips unchanged', () => {
    const legacy = deckToDoc({ ...makeDeck(ID, 'Old TTS deck', { main: [['Gust', 3]] }), sourceFormat: 'tts' });
    expect(validDeck(ID, legacy)).toBe(true);
    expect(deckFromDoc(ID, legacy).sourceFormat).toBe('tts');
    expect(validDeck(ID, { ...legacy, sourceFormat: 'built' })).toBe(false);
  });
});
