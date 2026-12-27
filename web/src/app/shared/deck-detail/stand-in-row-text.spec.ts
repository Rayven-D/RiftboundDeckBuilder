/** SPEC-001 CARD-082 (H-1764): no text of a deck's owned printings shows the part of a printing id from "!". */
import { computePlaces } from '../../core/copies';
import type { OwnedPrintingRow } from '../../core/decks';
import { JARVAN_ID } from '../cards/testing/stand-in-fixtures';
import { ION, ION_CATALOG, KENNEN, NO_TAGS, ionDeck, ionFolders, ionOwnershipCard } from './copies-fixtures';
import { deckCardCopies } from './copies-view';
import { printingRowLabel, printingRowText } from './detail-view';

describe('CARD-082: the deck page’s printing texts (H-1764)', () => {
  it('CARD-082, OWN-041: a printing row with no known code reads the code in its id, in its text and its link name', () => {
    const row = (kind: OwnedPrintingRow['kind']): OwnedPrintingRow => ({ kind, printingId: JARVAN_ID, printingCode: null, variantLabel: null, count: 1, excludedByTagIds: [], excludedByTagNames: [] });
    expect(printingRowText(row('missing-printing'))).toBe('Printing no longer found (RAD-179*/167) ×1');
    expect(printingRowText(row('printing'))).toBe('RAD-179*/167 ×1');
    expect(printingRowLabel(row('missing-printing'))).toBe('Show in Collection: Printing no longer found (RAD-179*/167), 1 copy');
    expect(printingRowLabel(row('printing'))).toBe('Show in Collection: RAD-179*/167, 1 copy');
    expect(printingRowText({ ...row('missing-printing'), printingId: null })).toBe('Printing no longer found (?) ×1');
  });

  it('CARD-082, COPY-077: so does the line of the copies the deck holds', () => {
    const id = 'SFD-R01!ion arc';
    const collection = { schemaVersion: 1 as const, updatedAt: '', catalogVersion: '', cards: { [ION]: { quantity: 1, byPrinting: { [id]: 1 } } } };
    const decks = [ionDeck(KENNEN, 'Kennen Tempo', 1, { [ION]: { [id]: 1 } })];
    const places = computePlaces({ collection, tags: NO_TAGS, folders: ionFolders({}), decks, locks: null, catalog: ION_CATALOG });
    const v = deckCardCopies({ places, deckId: KENNEN, card: ionOwnershipCard(), folders: [], tags: null, canMove: true, foldersUnreadable: false })!;
    expect(v.keyLines).toEqual(['1 × SFD-R01']);
  });
});
