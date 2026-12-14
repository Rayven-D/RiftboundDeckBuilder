/**
 * H-1422 (Copy Review I6, EDIT-C4…C6, I10, I10b): the Import deck dialog's short texts. The shared parser keeps its own
 * wording for the Collection dialog; these replace it for decks only.
 */
import { DECK_IMPORT_DIALOG_TEXT, deckFileError, deckFormatLine, deckIssueMessage } from './deck-import-text';

describe('H-1422 / DECK-099 Import deck dialog texts', () => {
  it('I6 / EDIT-C4 / EDIT-C6 / I10b: lede, upload hint, empty Continue and the .xls message, word for word', () => {
    expect(DECK_IMPORT_DIALOG_TEXT).toEqual({
      lede: 'Paste a deck list or upload a file.',
      uploadHint: 'CSV, .xlsx or text.',
      noLines: 'Add a card line first.',
      xlsRejected: 'Use .xlsx or .csv.',
    });
  });

  it('EDIT-C5: the format line has no reason ("Read as Section list.")', () => {
    expect(deckFormatLine('Section list')).toBe('Read as Section list.');
  });

  it('I10 / I10b: MISSING_QUANTITY, UNKNOWN_SET_INDEX (group number from 1) and FORMAT_AMBIGUOUS; others keep the parser message', () => {
    expect(deckIssueMessage({ code: 'MISSING_QUANTITY', message: 'x' })).toBe('needs a number.');
    expect(deckIssueMessage({ code: 'UNKNOWN_SET_INDEX', message: 'x', token: 1 })).toBe('Group 2 skipped: unknown set.');
    expect(deckIssueMessage({ code: 'UNKNOWN_SET_INDEX', message: 'x' })).toBe('Group skipped: unknown set.');
    expect(deckIssueMessage({ code: 'FORMAT_AMBIGUOUS', message: 'x' })).toBe('Read as plain text.');
    expect(deckIssueMessage({ code: 'BAD_QUANTITY', message: 'Parser text.' })).toBe('Parser text.');
  });

  it('I10b: an .xls upload reads "Use .xlsx or .csv."; any other rejection keeps its message', () => {
    expect(deckFileError('OLD.XLS', 'Older .xls files are not supported.')).toBe('Use .xlsx or .csv.');
    expect(deckFileError('deck.pdf', "Couldn't read deck.pdf.")).toBe("Couldn't read deck.pdf.");
  });
});
