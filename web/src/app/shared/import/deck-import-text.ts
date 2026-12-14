import type { ParseIssue } from './parse-card-list';

/**
 * H-1422 (RJ 2026-12-13 "Bugs + all copy as proposed"; Copy Review I6, EDIT-C4…C6, I10, I10b): the short texts the
 * **Import deck** dialog shows. The shared parser (`parse-card-list.ts`) and the Collection paste dialog keep their
 * own wording; the dialog swaps in these for `kind: 'deck'` only.
 */
export const DECK_IMPORT_DIALOG_TEXT = {
  lede: 'Paste a deck list or upload a file.',
  uploadHint: 'CSV, .xlsx or text.',
  /** EDIT-C6: Continue with no card line. */
  noLines: 'Add a card line first.',
  /** I10b: an `.xls` upload. */
  xlsRejected: 'Use .xlsx or .csv.',
} as const;

/** EDIT-C5: "Read as Section list." (the reason is left out; the Change menu shows the choices). */
export const deckFormatLine = (formatLabel: string): string => `Read as ${formatLabel}.`;

/**
 * I10 / I10b: a parse issue's message in the deck dialog ("Line 4:" and the raw line are shown around it):
 * `MISSING_QUANTITY` "needs a number.", `UNKNOWN_SET_INDEX` "Group 2 skipped: unknown set.", `FORMAT_AMBIGUOUS` "Read as
 * plain text."; any other issue keeps the parser's message.
 */
export function deckIssueMessage(issue: Pick<ParseIssue, 'code' | 'message' | 'token'>): string {
  switch (issue.code) {
    case 'MISSING_QUANTITY':
      return 'needs a number.';
    case 'UNKNOWN_SET_INDEX':
      return issue.token === undefined ? 'Group skipped: unknown set.' : `Group ${issue.token + 1} skipped: unknown set.`;
    case 'FORMAT_AMBIGUOUS':
      return 'Read as plain text.';
    default:
      return issue.message;
  }
}

/** I10b: an upload the parser rejects; an `.xls` file reads "Use .xlsx or .csv.", anything else keeps its message. */
export function deckFileError(fileName: string, message: string): string {
  return fileName.toLowerCase().endsWith('.xls') ? DECK_IMPORT_DIALOG_TEXT.xlsRejected : message;
}
