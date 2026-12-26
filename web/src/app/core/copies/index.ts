/**
 * SPEC-015 Physical Copies and Folders engine: pure, framework-free, browser-only (COPY-034, COPY-103). No Angular,
 * no storage, no network, no clock.
 */
export * from './types';
export {
  NONE,
  RELEASE_MARK_ORDER,
  addedCardKeys,
  applyMoves,
  autoFill,
  importFillMoves,
  importFillOrder,
  planImportFill,
  computePlaces,
  deckListOrder,
  deckPlace,
  excludingTags,
  folderOrder,
  folderPlace,
  ownedCopies,
  planUndo,
  reversePlaced,
  samePlace,
  takeOrder,
} from './copies';
export type { AppliedMoves, CopiesState } from './copies';
export { choiceComplete, planRemoval, removalMoves, repairPlacements, repairStored, suggestedChoice } from './removal';
export type { RemovalChoice } from './removal';
export { migrateToCopies } from './migrate';
export { placeMarks, placeMarksStored } from './place-marks';
export type { MigrationInput, MigrationResult } from './migrate';
export { autoFillNotice, copiesWord, fillSources, placesPhrase } from './notices';
