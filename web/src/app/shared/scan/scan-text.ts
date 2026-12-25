/**
 * SPEC-020 (H-1229): the scan screen's words. From the spec where it gives them; the rest from the ui-engineer brief
 * (Brief H-1229 §9, *default, proposed*, marked below) for spec-writer to adopt. No middle dot anywhere.
 */
import type { MarkKind } from '@shared/marks';
import { countLine } from '../collection/collection-view';

const n = (v: number) => v.toLocaleString('en-US');

const copiesOf = (name: string, count: number) => `${count} ${count === 1 ? 'copy' : 'copies'} of ${name}`;

export const SCAN_TEXT = {
  /** SCAN-001, SCAN-010. */
  title: 'Scan cards',
  close: 'Close',
  /** SCAN-019, SCAN-044. */
  torch: 'Torch',
  chime: 'Chime',
  /** SCAN-105. */
  chooseCamera: 'Choose camera',
  /** SCAN-107 (RJ 2026-12-11): the camera picked in the menu did not open; `now` is the one that did. */
  cameraFailedTo: (picked: string, now: string, still: boolean) => `${picked} didn't open. ${still ? 'Still using' : 'Using'} ${now}.`,
  /** SCAN-018: the spinner's accessible name. */
  loading: 'Loading',
  /** SCAN-012 (and SCAN-090's hint for a player who can't aim a camera is the tray's button below). */
  hint: 'Hold one card in the box.',
  /** SCAN-104: the hint for a camera with no focus control (no "Tap to focus"). */
  hintNoFocus: 'Hold one card in the box.',
  /** SCAN-018 (Brief §11 item 1: "Loading the card reader…", not SCAN-014's "Getting the card reader ready…"). */
  startingCamera: 'Starting the camera…',
  loadingReader: 'Loading the card reader…',
  loadingData: 'Loading the card data…',
  /** SCAN-072. */
  stillWaiting: 'Waiting for the camera. Allow access.',
  /** SCAN-014. */
  looking: 'Looking for a card',
  steady: 'Hold the card steady',
  reading: 'Reading…',
  // H-1255 #20: rounded up to the tenth, so it never reads 0.0 s while the pause still runs.
  nextIn: (ms: number) => `Next card in ${(Math.max(1, Math.ceil(Math.max(0, ms) / 100)) / 10).toFixed(1)} s`,
  /** *Default, proposed* (Brief §9): the same card still in view (AC 10 "the status says the card is still in view"). */
  sameCard: 'Card already scanned.',
  /** SCAN-167, SCAN-169 (H-1780, RJ Q68): the same card again, its button, and the tooltip at the pause / play button. */
  extraCopy: 'Card already scanned. Adding an extra copy in 2 seconds.',
  extraPause: 'Pause',
  whenReady: "When you're ready, click this",
  pausedReadyAnnounce: "Scanning paused. When you're ready, press Resume scanning.",
  /** SCAN-172 (H-1780, RJ Q71 to Q75): the dialog when scanning paused itself, and what is said after its answer and its Undo. */
  extraQuestion: (name: string, count: number) => `Add ${name} x${count} to scanned list?`,
  extraCount: 'Copies',
  extraAdd: 'Add',
  extraDiscard: 'Discard',
  extraAdded: (name: string, count: number) => `Added ${copiesOf(name, count)}.`,
  extraDiscarded: (name: string, count: number) => `Discarded ${copiesOf(name, count)}.`,
  extraUndone: (name: string, count: number) => `Removed ${copiesOf(name, count)}.`,
  /** SCAN-053 (0.2.12, *default, proposed*): the pill after Skip, when nothing was added. */
  skipped: 'Skipped. Show the next card.',
  /** SCAN-097 (0.2.12, *default, proposed*): the hint of a phone held sideways. */
  hintSideways: 'Turn your phone upright to scan.',
  /** SCAN-132 (RJ 2026-12-15; 0.8.0): the button on "Skipped." and "Removed.". */
  scanAnyway: 'Scan anyway',
  /** SCAN-091 announcements. */
  ready: 'Ready',
  nextCard: 'Next card',
  addedAnnounce: (name: string, code: string, count: number) => `Added ${name}, ${code}. Now ${n(count)}.`,
  removedAnnounce: (name: string) => `Removed ${name}.`,
  /** SCAN-091 (0.2.12, *default, proposed*): Undo of a Remove; the count is the restored row's. */
  putBackAnnounce: (name: string, code: string, count: number) => `Put back ${name}, ${code}. Now ${n(count)}.`,
  /** *Default, proposed* (Brief §9, open item 7): after Start over. */
  listCleared: 'List cleared.',
  /** SCAN-118 (RJ Q24): the strip's button. */
  notRight: 'Not right?',
  notRightName: (name: string, label: string) => `Not right? ${name}, ${label}`,
  /** SCAN-125: the pause / play button's name. */
  pauseScanning: 'Pause scanning',
  resumeScanning: 'Resume scanning',
  /** SCAN-126 (d): the pill; SCAN-124: the live lines of the button. */
  paused: 'Scanning paused',
  pausedAnnounce: 'Scanning paused.',
  resumedAnnounce: 'Scanning resumed.',
  /** SCAN-124: a card replaced in the "Not right?" sheet. */
  changedAnnounce: (name: string, code: string, count: number) => `Changed to ${name}, ${code}. Now ${n(count)}.`,
  /** SCAN-120 (e): the pill after "None of these" in the "Not right?" sheet. */
  removedPill: 'Removed. Show the next card.',
  /** SCAN-050, SCAN-051, SCAN-055. */
  pickerTitle: 'Is this the right card?',
  bestGuess: 'Best guess',
  /** SCAN-119: the "Not right?" sheet's first option and reason. */
  addedAs: 'Added as',
  notRightReason: 'Tap the right card, or this one to keep it.',
  /** *Default, proposed* (Brief §9): the label above the other options. */
  otherPossibilities: 'Other possibilities',
  noneOfThese: 'None of these',
  skip: 'Skip',
  back: 'Back',
  /** H-1253 (*default, proposed*): the search step's way back to the options, named apart from the sheet's own Back. */
  backToPrintings: 'Back to printings',
  /** H-1255 #14 (*default, proposed*): the label over the other printings in Change printing (not the title again). */
  otherPrintings: 'Other printings',
  /** H-1255 #11: the hidden result count. */
  resultCount: (count: number) => (count === 1 ? '1 result' : `${count} results`),
  clearSearch: 'Clear search',
  /** SCAN-061. */
  changePrinting: 'Change printing',
  onYourList: 'On your list',
  /** *Default, proposed* (Brief §9): the search step. */
  searchLabel: 'Card name or code',
  searchPlaceholder: 'jinx or ogn 30a',
  searchBefore: 'Type a card name or a printing code.',
  noMatch: (q: string) => `No cards match “${q}”.`,
  showMore: 'Show more cards',
  /** SCAN-055, SCAN-119 (a): an option's name, with what the first one is; `standIn` (SCAN-181 (c)): ", stand-in picture". */
  optionName: (name: string, code: string, first: 'best guess' | 'added' | null, standIn = '') => `${name}, ${code}${standIn}${first ? `, ${first}` : ''}`,
  /** SCAN-060. */
  empty: 'No cards yet. Hold a card in the box.',
  /** H-1255 #21: the empty tray under a camera or reader error (no "hold a card" while the camera can't be used). */
  emptyShort: 'No cards yet',
  /** H-1255 #12: the tray button's name; a totals line that already ends a sentence gets a new sentence. */
  toggleName: (totals: string, expanded: boolean) =>
    totals.endsWith('.') ? `${totals} ${expanded ? 'Hide list.' : 'Show list.'}` : `${totals}${expanded ? ', hide list' : ', show list'}`,
  /** H-1255 #16 (*default, proposed*): the Undo notice after Remove. */
  removedNotice: (name: string) => `Removed ${name}.`,
  undo: 'Undo',
  totals: (copies: number, cards: number) => countLine(copies, cards),
  /** SCAN-092 row buttons. */
  oneFewer: (name: string) => `One fewer ${name}`,
  oneMore: (name: string) => `One more ${name}`,
  remove: (name: string) => `Remove ${name}`,
  changeOf: (name: string) => `Change printing of ${name}`,
  /**
   * SPEC-020 0.7.0 SCAN-160, SCAN-161, SCAN-165 (H-1641; RJ Q63: the label "Foil"; the rest *default, proposed*, Open
   * question 49): the Foil tab and the foil rows.
   */
  foilTab: 'Foil',
  /** SCAN-160 (f): the tab's description (the label with the variant for a non-base printing, as SCAN-118 (b)). */
  foilDescribe: (name: string, label: string) => `Mark ${name}, ${label} as foil`,
  /** SCAN-165 (b): `n` is the new row's count. */
  foilOn: (name: string, code: string, count: number) => `Foil. ${name}, ${code}, now ${n(count)} foil.`,
  foilOff: (name: string, code: string, count: number) => `Not foil. ${name}, ${code}, now ${n(count)}.`,
  /** SPEC-020 0.9.0 SCAN-173 to SCAN-175 (H-1765; RJ: "add a promo control beside the foil one"; the rest *default, proposed*). */
  promoTab: 'Promo',
  promoDescribe: (name: string, label: string) => `Mark ${name}, ${label} as promo`,
  promoOn: (name: string, code: string, count: number) => `Promo. ${name}, ${code}, now ${n(count)} promo.`,
  promoOff: (name: string, code: string, count: number) => `Not promo. ${name}, ${code}, now ${n(count)}.`,
  /** SCAN-165 (b), SCAN-175 (f): added to the add announcement when the tab shows for the new card. */
  boxesAvailable: (foil: boolean, promo: boolean) =>
    foil && promo ? ' Foil and Promo boxes available.' : foil ? ' Foil box available.' : promo ? ' Promo box available.' : '',
  /** SCAN-161 (a), (c), SCAN-175 (c): how a marked row's control names end ("One more Wielder of Water, foil"). */
  markSuffix: (mark: MarkKind | null) => (mark === null ? '' : { f: ', foil', p: ', promo', fp: ', promo foil' }[mark]),
  /** *Default, proposed* (Brief §9): the desktop panel's heading. */
  yourList: 'Your list',
  /** *Default, proposed* (Brief §9): the list toggle's hidden suffix. */
  showList: ', show list',
  hideList: ', hide list',
  /** SCAN-063. *Default, proposed* (Brief §9): the singular form. */
  kept: (cards: number) => `Earlier list kept (${n(cards)} ${cards === 1 ? 'card' : 'cards'}).`,
  startOver: 'Start over',
  /** SCAN-070 to SCAN-074. */
  denied: 'Camera blocked. Allow it in browser settings.',
  noCamera: 'No usable camera was found, or another app is using it.',
  cameraFailed: "The camera couldn't start.",
  readerFailed: "The card reader couldn't load. Check your connection and try again.",
  dataFailed: "Card data couldn't load, so the cards can't be matched yet. Try again in a moment.",
  tryAgain: 'Try again',
  searchForCard: 'Search instead',
  /** *Default, proposed* (Brief §9): SCAN-090's way out for a player who can't aim a camera. */
  cantUseCamera: 'Search instead',
} as const;
