import type { MatSnackBarRef } from '@angular/material/snack-bar';
import { CardPrice, PriceAttribution } from '../prices/card-price';
import { PriceData } from '../../core/prices/price-data';
import { injectNotices } from '../notice/notice-snack-bar';
import { NOTICE_POSITION } from '../sync/notice';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
  type WritableSignal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButton } from '@angular/material/button';
import { MatCheckbox, type MatCheckboxChange } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef, MatDialogState } from '@angular/material/dialog';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTooltip } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { markOf, type MarkKind } from '@shared/marks';
import type { CollectionCatalogView } from '../../core/decks/types';
import { STAND_IN_LINE_TEXT, standInNameSuffix } from '../cards/stand-in-text';
import { CardSheet } from '../card-sheet/card-sheet';
import { CardArt } from '../deck/card-art';
import { closeWith } from '../dialog/close-with';
import { openConfirmDialog } from '../dialog/confirm-dialog';
import { dialogConfig } from '../dialog/dialog-sizes';
import { Icon } from '../icon';
import { ADD_LIST_MAX, ADD_LIST_TEXT, listTotals } from '../import/add-list';
import { OnePress } from '../second-press';
import { hasNonFoilVersion, hasPromoVersion } from '../collection/foil-option';
import type { ScannedRow } from '../import/import-dialog';
import { buildScanCatalog, type ScanCatalog, type ScanPrinting } from './scan-catalog';
import {
  bestRearCamera,
  cameraErrorKind,
  cameraName,
  capsOf,
  deviceIdOf,
  focusAt,
  hasFocusControl,
  hasTorch,
  firstChoice,
  lowestNumbered,
  openSteady,
  readCameraId,
  releaseStream,
  rearCameras,
  setTorch,
  setUpTrack,
  stopStream,
  videoInputs,
  watchCaps,
  writeCameraId,
  type CameraError,
  type CameraInput,
} from './scan-camera';
import { ScanDecider, type IdleStatus, type Lock, type LockEvidence, type NameRead, type PickerRequest } from './scan-decider';
import { openExtraDialog } from './scan-extra-dialog';
import { guideInStream } from './scan-geometry';
import {
  KINDS,
  ScanListStore,
  addScanned,
  answerNow,
  answeredRun,
  applyPickerChoice,
  changePrinting,
  keyMark,
  keyOfLine,
  keyPrinting,
  markedKey,
  moveInRun,
  moveMark,
  printingListed,
  removeOneOf,
  removeRow,
  restoreLine,
  rowCount,
  rowKey,
  runTop,
  sessionStore,
  stepDown,
  stepUp,
  swapOne,
  takeRun,
  undoRun,
  viewFollows,
  type ExtraRun,
  type RowKey,
  type RowMarks,
  type ScanLine,
  type ScanList,
} from './scan-list';
import { ScanLoop } from './scan-loop';
import { SCAN_PICKER_REASON_ID, SCAN_PICKER_TITLE_ID, ScanPicker, type ScanPickerData, type ScanPickerResult } from './scan-picker';
import { loadReader, type OcrWorker } from './scan-reader';
import { makeScanSearch, type ScanSearch } from './scan-search';
import { Chime, buzz, lockSoundNow, readChimeOn, soundAfterNameCheck, writeChimeOn } from './scan-signals';
import { ScanStripCard } from './scan-strip-card';
import { markAdded, markWord, notRightOptions, renameAdded, stripPrinting, withNames, type AddedOrder } from './scan-strip';
import { SCAN_TEXT } from './scan-text';
import { SCAN_TUNING } from './scan-tuning';
import { buildCodeIndex, buildNameIndex, type CodeIndex, type NameIndex } from './snap';

/**
 * SPEC-020 SCAN-010 to SCAN-019, SCAN-030, SCAN-040 to SCAN-044, SCAN-060 to SCAN-075, SCAN-080, SCAN-090 to SCAN-095
 * (H-1229; Brief H-1229): the Scan cards view. A full-screen dialog (`FULL_SCREEN_DIALOG_PANEL`): the live rear camera,
 * the guide box, one status line, the card strip (it stays, SCAN-116 to SCAN-131), and the pending list (a bottom tray on phones, a side panel on
 * desktop). Nothing is written here: Add hands the list to the import review (IMP-084) through `data.review`.
 */
export interface ScanScreenData {
  /**
   * SCAN-018 (3): the card snapshot the import commit resolves against, null when it can't load (SCAN-074). SCAN-180 (a): with the
   * stand-ins and the `promo` ids of the list the app holds then; the screen keeps both until it is closed.
   */
  readonly loadCatalog: () => Promise<ScanCards | null>;
  /** SCAN-063: the signed-in user the kept list belongs to. */
  readonly uid: string | null;
  /** SCAN-064 / IMP-084: opens the review; resolves `'committed'` after a written Add, else `'back'`. */
  readonly review: (list: ScanList, catalog: CollectionCatalogView, rows: readonly ScannedRow[]) => Promise<'committed' | 'back'>;
  /** SCAN-042: made (and resumed) inside the press that opened the screen. */
  readonly chime: Chime;
  /** Test seam: the reader (defaults to the self-hosted Tesseract.js workers, SCAN-081). */
  readonly loadReader?: () => Promise<OcrWorker[]>;
}

export interface ScanCards {
  readonly catalog: CollectionCatalogView;
  /** SCAN-173 (a): the Riot printing ids that have a promo version (`StandInData.promo`); null while there is no usable list. */
  readonly promo: readonly string[] | null;
}

/** How the view closed: a written Add, the way out to Search for a card, or nothing (Close, Discard, Escape, Back). */
export type ScanScreenResult = 'committed' | 'search';

export type Part = 'pending' | 'ready' | 'failed';
export type CameraPart = 'pending' | 'ready' | { readonly error: CameraError | 'ended' };

/**
 * SCAN-070 to SCAN-074: the one error the screen shows, camera first, then the reader, then the card data. The camera
 * and reader errors offer Search for a card (SCAN-090); the data error offers Try again only.
 */
export function scanErrorOf(c: CameraPart, reader: Part, data: Part) {
  if (typeof c === 'object') {
    const message = c.error === 'denied' ? SCAN_TEXT.denied : c.error === 'other' ? SCAN_TEXT.cameraFailed : SCAN_TEXT.noCamera;
    return { kind: 'camera' as const, icon: 'no_photography' as const, message, search: c.error !== 'ended' };
  }
  if (reader === 'failed') return { kind: 'reader' as const, icon: 'error' as const, message: SCAN_TEXT.readerFailed, search: true };
  if (data === 'failed') return { kind: 'data' as const, icon: 'error' as const, message: SCAN_TEXT.dataFailed, search: false };
  return null;
}

/** The card strip: a row on the list (a printing and its kind, SCAN-161 (c)), and how many of it are there now. */
interface Strip extends RowMarks {
  readonly p: ScanPrinting;
  readonly key: RowKey;
  readonly mark: MarkKind | null;
  /** The code, with the variant label of a non-base printing. */
  readonly label: string;
  readonly count: number;
  readonly notRightName: string;
}

interface Row extends RowMarks {
  readonly key: RowKey;
  readonly printingId: string;
  readonly mark: MarkKind | null;
  readonly p: ScanPrinting | undefined;
  readonly name: string;
  /** SCAN-161 (a), SCAN-175 (c): the name in the row's control names, ", foil", ", promo" or ", promo foil" after it. */
  readonly controlName: string;
  /** SCAN-181 (b): the same in Change printing's, then ", stand-in picture". */
  readonly changeName: string;
  readonly label: string;
  /** SCAN-175 (c): the mark its chip doesn't say, after the code. */
  readonly word: ScannedRow['word'];
  readonly count: number;
  readonly atMax: boolean;
}

interface ScanData {
  readonly catalog: CollectionCatalogView;
  readonly promo: readonly string[] | null;
  readonly scan: ScanCatalog;
  readonly index: CodeIndex;
  readonly names: NameIndex;
  readonly search: ScanSearch;
}

const DESKTOP = '(min-width: 64rem) and (orientation: landscape)';
/** SCAN-097: wider than tall and under 500 px high. */
const SIDEWAYS = '(orientation: landscape) and (max-height: 499.98px)';
/** SCAN-132 (0.8.0): the messages for a card the user turned down, with "Scan anyway"; the same card again is SCAN-167's. */
const HELD_TEXTS: readonly string[] = [SCAN_TEXT.skipped, SCAN_TEXT.removedPill];
const STILL = '(prefers-reduced-motion: reduce)';
const ZWSP = '\u200b';
const timeout = <T,>(p: Promise<T>, ms: number): Promise<T | 'timeout'> =>
  Promise.race([p, new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), ms))]);

/** H-1255 #16: how long Remove's Undo stays (as the collection's Undo notices). */
const REMOVE_UNDO_MS = 10_000;

/** SCAN-092, SCAN-118 (e): the buttons that go while the camera restarts and get their focus back with it. */
const RETURNING = ['.torch', '.pause', '.not-right', '.try-again'] as const;

@Component({
  selector: 'app-scan-screen',
  imports: [NgTemplateOutlet, MatButton, MatCheckbox, MatMenu, MatMenuItem, MatMenuTrigger, MatProgressSpinner, MatTooltip, Icon, CardArt, CardPrice, PriceAttribution, ScanStripCard, OnePress],
  templateUrl: './scan-screen.html',
  styleUrls: ['./scan-screen.scss', './scan-list.scss', './scan-foil-tab.scss', './scan-extra.scss'],
  host: {
    '[class.desktop]': 'desktop()',
    '[class.expanded]': 'expanded() && !desktop()',
    '(pointerdown)': 'primeAudio()',
    '(document:visibilitychange)': 'onVisibility()',
    '(window:pagehide)': 'onPageHide()',
    '(window:pageshow)': 'onPageShow()',
  },
})
export class ScanScreen {
  protected readonly data = inject<ScanScreenData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ScanScreen, ScanScreenResult>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly words = SCAN_TEXT;
  protected readonly standInText = STAND_IN_LINE_TEXT;
  protected readonly listWords = ADD_LIST_TEXT;
  protected readonly max = ADD_LIST_MAX;

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly cameraMenu = viewChild(MatMenuTrigger);
  private readonly guideEl = viewChild<ElementRef<HTMLElement>>('guide');

  // ---- layout
  protected readonly desktop = signal(globalThis.matchMedia?.(DESKTOP).matches ?? false);
  protected readonly expanded = signal(false);

  // ---- readiness (SCAN-018)
  protected readonly camera = signal<CameraPart>('pending');
  protected readonly reader = signal<Part>('pending');
  protected readonly cardData = signal<Part>('pending');
  protected readonly waitingLong = signal(false);
  /** SCAN-104: the open camera reports focus control (tap to focus, the SCAN-012 hint). */
  protected readonly focusCap = signal(true);
  /** IMP-084 (b): the review dialog is up; the camera is stopped and the stage is black. */
  protected readonly reviewing = signal(false);
  protected readonly ready = computed(
    () => !this.reviewing() && this.camera() === 'ready' && this.reader() === 'ready' && this.cardData() === 'ready',
  );
  /** SCAN-018: the first part still pending, in order. */
  protected readonly pendingText = computed(() => {
    if (this.camera() === 'pending') return SCAN_TEXT.startingCamera;
    if (this.reader() === 'pending') return SCAN_TEXT.loadingReader;
    if (this.cardData() === 'pending') return SCAN_TEXT.loadingData;
    return '';
  });
  /** SCAN-070 to SCAN-074: one error at a time (camera, then reader, then card data). */
  protected readonly error = computed(() => scanErrorOf(this.camera(), this.reader(), this.cardData()));
  /** The live preview shows (dimmed) once the stream plays. */
  protected readonly streaming = computed(() => this.camera() === 'ready' && !this.reviewing());

  // ---- scanning
  protected readonly status = signal<string>(SCAN_TEXT.looking);
  /** SCAN-107: a line shown instead of the status for a while (a picked camera that did not open). */
  protected readonly note = signal('');
  private noteTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly notices = injectNotices();
  private removeNotice: MatSnackBarRef<unknown> | null = null;
  /** SCAN-042: the 2-of-3 lock whose sound waits for its name check (its `at`), or null. */
  private soundAfterCheck: number | null = null;
  /**
   * The last lock, until a choice or an extra copy (H-2101): the row that has its copy now, which its name check may ask about.
   * Null: it added none (H-1577: 99 were there), or that row was removed.
   */
  private asked: { row: RowKey | null } | null = null;
  /** SCAN-187 (b): the lock whose copy may still get its Promo tick: not once a box was used, or a check asked. */
  private tickFor: number | null = null;
  protected readonly announcement = signal('');
  /** SCAN-117: what was added on this opening, the newest last (memory only); the strip shows the newest one on the list. */
  private readonly order = signal<AddedOrder>([]);
  protected readonly strip = computed<Strip | null>(() => {
    const key = stripPrinting(this.order(), this.list());
    const p = key === null ? undefined : this.scanData?.scan.byId.get(keyPrinting(key));
    if (!p || key === null) return null;
    const mark = keyMark(key);
    const label = printingText(p);
    return {
      p,
      key,
      mark,
      ...marksOf(mark),
      label,
      // SCAN-161 (c): the badge counts the row's kind; "Not right?" of a marked row ends ", foil", ", promo" or ", promo foil".
      count: rowCount(this.list(), key),
      notRightName: SCAN_TEXT.notRightName(p.name, label + SCAN_TEXT.markSuffix(mark) + standInNameSuffix(p.standIn)),
    };
  });
  /** SCAN-173 (d): whether the strip's printing has the Promo box; once shown it stays while the strip shows that printing. */
  private readonly promoBox = linkedSignal<{ readonly id: string | null; readonly has: boolean }, boolean>({
    source: () => {
      const id = this.strip()?.p.printingId ?? null;
      return { id, has: id !== null && this.promoOption(id) };
    },
    computation: (now, before) => now.has || (!!before?.value && before.source.id === now.id),
  });
  /**
   * SPEC-020 SCAN-160 (a) (H-1641; RJ Q63, Q66), SCAN-174 (H-1765): the tab on the strip and which boxes it has: Foil while the
   * printing has a non-foil version (COLL-140), Promo by SCAN-173. Never without a strip (the hint, the warm-up, an error, the
   * review, a phone's open list). No timer of any kind (RJ Q66): it stays as long as the strip shows that printing.
   */
  protected readonly tab = computed(() => {
    const s = this.strip();
    const promo = this.promoBox(); // read on every change, so it knows the printing before
    if (!s || !this.ready() || (this.expanded() && !this.desktop())) return null;
    const foil = this.nonFoil(s.p);
    return foil || promo ? { foil, promo } : null;
  });
  /** SCAN-116 (a), (e): the strip's entrance: none (0), or one of two equal animations in turn, so it starts again. */
  protected readonly entrance = signal<0 | 1 | 2>(0);
  /** SCAN-123: the badge's count-up bump. */
  protected readonly bump = signal(false);
  /** SCAN-116 (b): the card whose 3 s run (the timer bar, the fresh row), with a key to start the bar again. */
  private readonly counting = signal<{ readonly key: number; readonly id: string } | null>(null);
  private readonly still = signal(globalThis.matchMedia?.(STILL).matches ?? false);
  protected readonly bar = computed(() => {
    const c = this.counting();
    return c && !this.still() && c.id === this.strip()?.key ? c : null;
  });
  /** SCAN-119 (c): what the lock of the strip's card read, for "Not right?" (memory only, gone with the card). */
  private evidence: { readonly id: string; readonly at: number; readonly e: LockEvidence } | null = null;

  // ---- paused (SCAN-121, SCAN-125 to SCAN-127): one state, for the button and for any open picker (RJ Q35)
  private readonly buttonPaused = signal(false);
  private readonly sheetPaused = signal(false);
  protected readonly scanPaused = computed(() => this.buttonPaused() || this.sheetPaused());
  /** SCAN-169 (b): the tooltip at the pause / play button, after the message's Pause and after SCAN-172's answer only. */
  protected readonly readyTip = signal(false);
  /** SCAN-172 (d): its dialog is open: the 3 copies are off the list, but the kept list still holds them (here: from the list on screen). */
  private readonly asking = signal<((now: ScanList) => ScanList) | null>(null);
  /** SCAN-172 (a): the extra copies of this run (`ScanDecider.extraCopies`), by row. */
  private run: ExtraRun = [];

  protected readonly locked = signal(false);
  protected readonly ring = signal<{ x: number; y: number; key: number } | null>(null);
  protected readonly torchCap = signal(false);
  protected readonly torchOn = signal(false);
  /**
   * The light is, or may be, on: what focus requests keep and the next press switches. `torchOn` (the button) is true
   * only once the camera confirmed it; see `toggleTorch`.
   */
  private torchWanted = false;
  private torchBusy = false;
  /** SCAN-105, SCAN-106: the cameras to choose from (the button shows from two), by name, the open one checked. */
  private readonly inputs = signal<readonly CameraInput[]>([]);
  private readonly cameraId = signal<string | null>(null);
  protected readonly cameras = computed(() =>
    rearCameras(this.inputs(), this.cameraId()).map((c, i) => ({ id: c.deviceId, name: cameraName(c.label, i), open: c.deviceId === this.cameraId() })),
  );
  protected readonly chimeOn = signal(readChimeOn(localStore()));

  // ---- the list (SCAN-060 to SCAN-063)
  protected readonly list = signal<ScanList>([]);
  protected readonly keptCards = signal<number | null>(null);
  protected readonly totals = computed(() => listTotals(this.list()));
  protected readonly totalsText = computed(() => {
    const t = this.totals();
    return t.copies ? SCAN_TEXT.totals(t.copies, t.cards) : this.error() ? SCAN_TEXT.emptyShort : SCAN_TEXT.empty;
  });
  protected readonly toggleName = computed(() => SCAN_TEXT.toggleName(this.totalsText(), this.expanded()));
  protected readonly addText = computed(() => ADD_LIST_TEXT.add(this.totals().copies || 1));
  protected readonly rows = computed<Row[]>(() => {
    const scan = this.scanData?.scan;
    return this.list().map((l) => {
      const p = scan?.byId.get(l.printingId);
      const name = p?.name ?? l.printingId;
      const mark = markOf(!!l.foil, !!l.promo);
      const controlName = name + SCAN_TEXT.markSuffix(mark);
      return {
        key: keyOfLine(l),
        printingId: l.printingId,
        mark,
        ...marksOf(mark),
        p,
        name,
        controlName,
        changeName: controlName + standInNameSuffix(p?.standIn),
        label: p ? printingText(p) : l.printingId,
        word: markWord(p, mark) ?? undefined,
        count: l.count,
        atMax: l.count >= ADD_LIST_MAX,
      };
    });
  });
  /** Brief §3: the row just added has a tint for the pause. */
  protected readonly freshRow = computed(() => this.counting()?.id ?? null);

  /** The printing last locked or chosen (corrected with Change printing): the card in view. */
  private readonly last = signal<ScanPrinting | null>(null);
  /** SCAN-053, SCAN-120 (e): the card in view was skipped or removed: what the pill says in place of "Card already scanned." */
  private gone: string | null = null;
  /** SCAN-097: the view is wider than tall and under 500 px high (a phone on its side). */
  protected readonly sideways = signal(false);
  /** SCAN-092: the button that had focus when a camera restart took it away. */
  private focusWanted: (typeof RETURNING)[number] | null = null;
  /** SCAN-132: "Scan anyway" shows with the messages that say the card in view is not read again. */
  protected readonly anyway = computed(() => this.ready() && !this.scanPaused() && !this.note() && HELD_TEXTS.includes(this.status()));
  /** SCAN-167: the same-card message with its Pause; an extra copy follows after 2 s. */
  protected readonly extra = computed(() => this.ready() && !this.scanPaused() && !this.note() && this.status() === SCAN_TEXT.extraCopy);
  /** SCAN-167 (d): the printing whose 99 copies were said since the last add or pause. */
  private fullSaid: string | null = null;
  protected readonly pillText = computed(() => this.note() || (this.scanPaused() ? SCAN_TEXT.paused : this.status()));

  private readonly decider = new ScanDecider((k) => this.scanData?.scan.printingsOf(k) ?? []);
  private scanData: ScanData | null = null;
  private workers: OcrWorker[] | null = null;
  private spare = false;
  private loop: ScanLoop | null = null;
  private stream: MediaStream | null = null;
  private store = new ScanListStore(sessionStore(), this.data.uid);
  private readonly chime = this.data.chime;
  private destroyed = false;
  private covered = 0;
  private cameraGen = 0;
  private readerGen = 0;
  private dataGen = 0;
  /** The camera this screen last opened; reopened after the review, Try again or a failed switch. */
  private openId: string | null = null;
  /** SCAN-102 (c): the open camera is the browser's, not a choice; the switch is made once; cameras that did not open. */
  private byDefault = false;
  private focusSwitched = false;
  private readonly refused = new Set<string | null>();
  /** SCAN-080: the camera being let go (a torch or focus request may still run); the next one opens after it. */
  private leaving: MediaStream | null = null;
  private released: Promise<unknown> = Promise.resolve();
  /** SCAN-017: the page went (`pagehide`); the camera waits for it to show; the pick that was being opened then. */
  private pageLeft = false;
  private resumeOnShow = false;
  private resumePick: string | null = null;
  private countKey = 0;
  private flip = false;
  private countdown: ReturnType<typeof setInterval> | undefined;
  private waitTimer: ReturnType<typeof setTimeout> | undefined;
  private ringTimer: ReturnType<typeof setTimeout> | undefined;
  private result: ScanScreenResult | undefined;
  private readonly sheet: CardSheet;
  private readonly prices = inject(PriceData);

  constructor() {
    this.prices.want({ scanScreen: true }); // SCAN-108 (g) / PRICE-112: one read when the screen opens, even just after a failed one; scanning never waits
    // SCAN-062: Close, Escape and Back ask "Discard your list?" on a non-empty list (Keep adding focused).
    this.sheet = new CardSheet(this.ref as MatDialogRef<unknown, unknown>, () => this.closing() || this.ref.close(this.result), {}, () => this.canClose());
    this.ref.disableClose = true;
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        this.requestClose();
      }
    });
    const media = globalThis.matchMedia?.(DESKTOP);
    const onMedia = () => this.desktop.set(media?.matches ?? false);
    media?.addEventListener?.('change', onMedia);
    const side = globalThis.matchMedia?.(SIDEWAYS);
    const onSide = () => this.sideways.set(side?.matches ?? false);
    onSide();
    side?.addEventListener?.('change', onSide);
    const motion = globalThis.matchMedia?.(STILL);
    const onMotion = () => this.still.set(motion?.matches ?? false);
    motion?.addEventListener?.('change', onMotion);
    // SCAN-042: the audio starts from the press that opened the screen.
    this.chime.prime();
    // SCAN-063: the list is kept in this tab's session storage after every change (once it has been read back).
    effect(() => {
      const list = this.list();
      const withRun = this.asking();
      if (this.cardData() === 'ready') untracked(() => this.store.save(withRun ? withRun(list) : list));
    });
    // SCAN-091: the loading lines are announced as they change.
    effect(() => {
      const text = this.pendingText();
      if (text && !this.error()) untracked(() => this.announce(text));
    });
    // SCAN-070 to SCAN-074: an error is announced and its message takes focus.
    effect(() => {
      const err = this.error();
      if (!err) return;
      untracked(() => {
        this.announce(err.message);
        // Not from under an open sheet: it takes focus when the sheet closes (`openPicker`).
        if (!this.covered) this.focusError();
      });
    });
    // SCAN-160 (f), SCAN-174 (e): focus on a box that goes moves to the other box, else to "Not right?" while the strip stays, else
    // to the title.
    effect(() => {
      const t = this.tab();
      const at = this.host.querySelector('.foil-tab input:focus');
      if (!at || (at.closest('.promo-check') ? t?.promo : t?.foil)) return;
      untracked(() => this.focusTitleIfLost(t ? '.foil-tab input' : '.not-right'));
    });
    // SCAN-118 (e): focus on "Not right?" is not lost when the strip has no card left.
    effect(() => {
      if (this.strip() || !this.host.querySelector('.not-right')?.matches(':focus')) return;
      untracked(() => this.focusTitleIfLost());
    });
    // SCAN-123 (b): the badge bumps when the strip's own count rises.
    let before: { id: string; count: number } | null = null;
    effect(() => {
      const s = this.strip();
      const now = s && { id: s.key, count: s.count };
      if (now && before?.id === now.id && now.count > before.count) untracked(() => this.bump.set(true));
      before = now;
      if (this.evidence && this.evidence.id !== s?.p.printingId) this.evidence = null;
    });
    // SCAN-116 (e): after a warm-up, an error or the review the strip is back as it was, with no entrance.
    effect(() => {
      if (this.ready()) return;
      this.entrance.set(0);
      this.bump.set(false);
    });
    // SCAN-132: focus on "Scan anyway" is not lost when the message goes (it moves only then).
    effect(() => {
      if (this.anyway() || !this.host.querySelector('.anyway')?.matches(':focus')) return;
      untracked(() => this.focusTitleIfLost());
    });
    // SCAN-167 (f): focus on the message's Pause goes to the top bar's pause / play button, also when that one comes back later.
    effect(() => {
      if (this.extra() || !this.host.querySelector('.extra-pause')?.matches(':focus')) return;
      untracked(() => {
        if (!this.ready()) this.focusWanted = '.pause';
        this.focusTitleIfLost('.pause');
      });
    });
    // SCAN-092 (H-1273): Torch, Pause, "Not right?" and Try again go while the camera restarts; their focus waits on the
    // title and returns.
    effect(() => {
      this.ready();
      this.torchCap();
      this.error();
      untracked(() => this.keepFocus());
    });
    // SCAN-018: scanning starts at once when all three parts are ready.
    effect(() => {
      if (this.ready()) untracked(() => this.begin());
    });
    inject(DestroyRef).onDestroy(() => {
      media?.removeEventListener?.('change', onMedia);
      side?.removeEventListener?.('change', onSide);
      motion?.removeEventListener?.('change', onMotion);
      this.teardown();
    });
    afterNextRender(() => this.warmUp());
  }

  private focusError(): void {
    afterNextRender(() => this.host.querySelector<HTMLElement>('.error-message')?.focus(), { injector: this.injector });
  }

  /** A control that had focus is gone: `first` takes it when it is there, else the screen title, unless something else did. */
  private focusTitleIfLost(first = '#scan-title'): void {
    afterNextRender(
      () => {
        if (document.activeElement && document.activeElement !== document.body) return;
        (this.host.querySelector<HTMLElement>(first) ?? this.host.querySelector<HTMLElement>('#scan-title'))?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Runs before the view changes: which of the buttons had focus; then after it, where the focus belongs. */
  private keepFocus(): void {
    const had = RETURNING.find((s) => this.host.querySelector(s)?.matches(':focus'));
    if (had) this.focusWanted = had;
    const wanted = this.focusWanted;
    if (!wanted) return;
    afterNextRender(
      () => {
        const title = this.host.querySelector<HTMLElement>('#scan-title');
        const button = this.host.querySelector<HTMLElement>(wanted);
        const at = document.activeElement;
        // The user (or a sheet) moved the focus meanwhile: it stays there.
        if (at && at !== document.body && at !== title && at !== button && !(wanted === '.try-again' && at.matches('.error-message'))) this.focusWanted = null;
        else if (!button) title?.focus();
        else {
          button.focus();
          this.focusWanted = null;
        }
      },
      { injector: this.injector },
    );
  }

  // ---------------------------------------------------------------- warm-up (SCAN-018)

  private warmUp(): void {
    if (this.destroyed) return;
    this.decider.warmUp();
    void this.startCamera();
    if (this.reader() !== 'ready') void this.startReader();
    if (this.cardData() !== 'ready') void this.startData();
  }

  /**
   * Opens and plays a camera: `pick` is the one just chosen in the menu (SCAN-107), `auto` the one SCAN-102 (c) tries,
   * else as `openBest` decides. The last camera is let go first: never two at once.
   */
  private async startCamera(pick: string | null = null, auto: string | null = null): Promise<void> {
    this.stopCamera();
    const gen = this.cameraGen;
    this.camera.set('pending');
    this.waitingLong.set(false);
    clearTimeout(this.waitTimer);
    // SCAN-072: a prompt nobody answers.
    this.waitTimer = setTimeout(() => {
      if (gen === this.cameraGen && this.camera() === 'pending') {
        this.waitingLong.set(true);
        this.announce(SCAN_TEXT.stillWaiting); // H-1255 #18 (SCAN-072, SCAN-091)
      }
    }, SCAN_TUNING.cameraWaitMs);
    const media = globalThis.navigator?.mediaDevices;
    try {
      if (!media?.getUserMedia) throw Object.assign(new Error('no camera API'), { name: 'NotFoundError' });
      const current = () => gen === this.cameraGen && !this.destroyed && !this.reviewing();
      // SCAN-017: a camera that arrives while the page is hidden is stopped, and opened again when it shows. A hidden
      // page does not cancel the request itself (a permission prompt may hide the page), so it is never asked twice.
      const live = () => current() && !this.away();
      await this.released;
      const stream = live() ? await this.openBest(media, pick, auto, live) : null;
      if (!stream) {
        if (current() && this.camera() === 'pending') this.waitForPage(pick, auto);
        return;
      }
      const track = stream.getVideoTracks()[0] ?? null;
      track?.addEventListener('ended', () => this.onTrackEnded(gen));
      await whenPlaying(this.video().nativeElement);
      if (gen !== this.cameraGen || this.destroyed) return;
      clearTimeout(this.waitTimer);
      this.waitingLong.set(false);
      // H-1265: the capabilities are read once the video plays, and looked for a little longer without holding `ready`.
      this.focusCap.set(hasFocusControl(capsOf(track)));
      if (track) void this.followCaps(gen, track).then(() => this.seekFocus(gen, track));
      this.camera.set('ready');
    } catch (e) {
      if (gen !== this.cameraGen || this.destroyed) return;
      this.stopCamera();
      this.waitingLong.set(false);
      this.camera.set({ error: cameraErrorKind(e) });
    }
  }

  /**
   * SCAN-107: the camera just picked, else the one this screen had open, else the remembered one; one that will not
   * open is passed over (a remembered one is dropped, silently). With none of them, the default: the browser's rear
   * camera (SCAN-011), switched once to a better one (SCAN-102, SCAN-013). Null when the view moved on meanwhile.
   */
  private async openBest(media: MediaDevices, pick: string | null, auto: string | null, live: () => boolean): Promise<MediaStream | null> {
    const before = this.openId;
    const stored = readCameraId(localStore());
    if (pick || !before) this.byDefault = false;
    const ids = [...new Set([pick, auto, before, stored])].filter((id) => id !== null);
    for (let i = 0; i <= ids.length; i++) {
      if (i === ids.length && !auto && !this.focusSwitched) {
        // SCAN-102 (d): with the labels known already, the right camera first, so only one is opened.
        const first = firstChoice(await videoInputs(media), this.refused);
        if (first) ids.push(first.deviceId);
        this.focusSwitched = !!first;
      }
      const id = ids[i];
      if (!id) break;
      try {
        const stream = await openSteady(media, id, live);
        if (!stream) return null;
        this.play(stream);
        this.openId = deviceIdOf(stream.getVideoTracks()[0] ?? null, []) ?? id;
        this.cameraId.set(this.openId);
        if (id === pick) writeCameraId(localStore(), id);
        else if (pick) this.sayNotOpened(pick, id === before);
        // The menu's list is not waited for: the camera is known.
        void videoInputs(media).then((cams) => live() && this.inputs.set(cams));
        return stream;
      } catch (e) {
        if (this.destroyed) return null;
        this.refused.add(id);
        // No permission is no fault of this camera: the choice stays, and the error shows (SCAN-070).
        if (id !== pick && cameraErrorKind(e) === 'denied') throw e;
        if (!live()) return null;
        if (id === stored) writeCameraId(localStore(), null);
      }
    }
    let stream = await openSteady(media, null, live);
    if (!stream) return null;
    this.play(stream); // it starts while the list is read
    const cams = await videoInputs(media);
    const better = bestRearCamera(stream.getVideoTracks()[0]?.label ?? '', rearCameras(cams));
    if (!live()) return null;
    if (better) {
      // The first one is stopped before the better one opens: some phones do not open two at once.
      const was = deviceIdOf(stream.getVideoTracks()[0] ?? null, cams);
      stopStream(stream);
      this.stream = null;
      stream = (await openSteady(media, better.deviceId, live).catch(() => null)) ?? (await openSteady(media, was, live));
      if (!stream) return null;
      this.play(stream);
    }
    this.byDefault = !pick;
    this.openId = deviceIdOf(stream.getVideoTracks()[0] ?? null, cams);
    this.inputs.set(cams);
    this.cameraId.set(this.openId);
    if (pick) this.sayNotOpened(pick, false);
    return stream;
  }

  /**
   * SCAN-102 (c): the browser's own pick turned out to have no autofocus (an S24+ opens such a one first): the
   * lowest-numbered other rear camera is tried, once and silently; `openBest` returns to this one if it does not open.
   * Waits for a menu, a sheet or a just-added card to go.
   */
  private async seekFocus(gen: number, track: MediaStreamTrack): Promise<void> {
    const due = () => gen === this.cameraGen && !this.destroyed && this.byDefault && !this.focusSwitched && !this.focusCap();
    if (!due() || /front/i.test(track.label)) return;
    const other = lowestNumbered(this.inputs(), new Set([...this.refused, this.openId]));
    if (!other) return;
    while (this.isHidden() || this.locked()) {
      await new Promise((r) => setTimeout(r, SCAN_TUNING.capsStepMs));
      if (!due()) return;
    }
    this.focusSwitched = true;
    this.decider.warmUp();
    void this.startCamera(null, other.deviceId);
  }

  /** The stream becomes the open one (so stopping the camera stops it) and starts to play. */
  private play(stream: MediaStream): void {
    this.stream = stream;
    const video = this.video().nativeElement;
    video.muted = true;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
  }

  /** SCAN-107: a picked camera that did not open is said, on the status line and in the live region (`begin`). */
  private sayNotOpened(pick: string, still: boolean): void {
    const name = (id: string | null) => this.cameras().find((c) => c.id === id)?.name;
    const now = name(this.openId);
    const picked = name(pick);
    if (now && picked) this.note.set(SCAN_TEXT.cameraFailedTo(picked, now, still));
  }

  /** SCAN-107: another camera from the menu: the list stays, everything about the camera starts again. */
  protected chooseCamera(id: string): void {
    // The one already open: nothing to restart, it is only remembered.
    if (id === this.openId && this.camera() === 'ready') {
      this.byDefault = false;
      return writeCameraId(localStore(), id);
    }
    this.stopCamera();
    this.decider.warmUp();
    this.clearLockView();
    this.note.set('');
    this.refused.delete(id);
    void this.startCamera(id);
  }

  /** SCAN-106: nothing is read while the menu is open. */
  protected onCameraMenu(open: boolean): void {
    this.covered += open ? 1 : -1;
    if (open) this.coverExtra();
  }

  /** SCAN-013, SCAN-019, SCAN-104: the torch button, the hint and continuous focus follow what the camera reports. */
  private followCaps(gen: number, track: MediaStreamTrack): Promise<void> {
    let focusSet = false;
    return watchCaps(
      track,
      (caps) => {
        this.torchCap.set(hasTorch(caps));
        this.focusCap.set(hasFocusControl(caps));
        if (focusSet || !caps.focusMode?.includes('continuous')) return;
        focusSet = true;
        void setUpTrack(track, this.torchWanted);
      },
      () => gen === this.cameraGen && !this.destroyed && !this.reviewing(),
    );
  }

  /** SCAN-072: a camera that ends mid-scan shows SCAN-071's first message and Try again. */
  private onTrackEnded(gen: number): void {
    if (gen !== this.cameraGen || this.destroyed || this.reviewing()) return;
    this.stopCamera();
    this.decider.warmUp();
    this.clearLockView();
    this.camera.set({ error: 'ended' });
  }

  private async startReader(): Promise<void> {
    const gen = ++this.readerGen;
    this.reader.set('pending');
    const loading = (this.data.loadReader ?? loadReader)();
    try {
      const out = await timeout(loading, SCAN_TUNING.readerTimeoutMs);
      if (out === 'timeout' || gen !== this.readerGen || this.destroyed) {
        // SCAN-073: not ready after 20 s; workers that arrive later are ended.
        void loading.then((ws) => ws.forEach((w) => void w.terminate())).catch(() => undefined);
        if (out === 'timeout' && gen === this.readerGen && !this.destroyed) this.reader.set('failed');
        return;
      }
      this.workers = out;
      this.reader.set('ready');
    } catch {
      if (gen === this.readerGen && !this.destroyed) this.reader.set('failed');
    }
  }

  private async startData(): Promise<void> {
    const gen = ++this.dataGen;
    this.cardData.set('pending');
    try {
      const out = await timeout(this.data.loadCatalog(), SCAN_TUNING.dataTimeoutMs);
      if (gen !== this.dataGen || this.destroyed) return;
      if (out === 'timeout' || !out) return this.cardData.set('failed');
      const { catalog, promo } = out;
      const scan = buildScanCatalog(catalog);
      this.scanData = {
        catalog,
        promo,
        scan,
        index: buildCodeIndex(scan.printings),
        names: buildNameIndex(scan.printings),
        search: makeScanSearch(catalog, scan),
      };
      // SCAN-063: a list kept from earlier in this tab comes back, with its line.
      const kept = this.store.load((id) => scan.byId.get(id));
      if (kept.length && !this.list().length) {
        this.list.set(kept);
        this.keptCards.set(listTotals(kept).cards);
      }
      this.cardData.set('ready');
    } catch {
      if (gen === this.dataGen && !this.destroyed) this.cardData.set('failed');
    }
  }

  /** SCAN-018: all three ready: the spinner goes, scanning starts at once ("Looking for a card", "Ready"). */
  private begin(): void {
    const d = this.scanData;
    const workers = this.workers;
    if (!d || !workers || this.destroyed) return;
    this.loop ??= new ScanLoop(
      {
        video: this.video().nativeElement,
        guide: () => this.guideInStream(),
        hidden: () => this.isHidden(),
        status: (s) => this.onStatus(s),
        lock: (l) => this.onLock(l),
        picker: (r) => this.onPicker(r),
        corrected: (from, to) => this.onCorrected(from, to),
        nameChecked: (l, asked, reads) => this.onNameChecked(l, asked, reads),
        nextCard: () => this.onNextCard(),
        extraCopy: () => this.addExtra(),
        listed: (id) => printingListed(this.list(), id), // SCAN-162 (e): printings, not kinds
      },
      workers,
      this.decider,
      d.index,
      d.names,
    );
    this.decider.start(performance.now());
    this.status.set(SCAN_TEXT.looking);
    // SCAN-127 (d): a camera that restarted under a pause comes back paused: not "Ready".
    if (this.note() || !this.scanPaused()) this.announce(this.note() || SCAN_TEXT.ready);
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => this.note.set(''), SCAN_TUNING.noteMs);
    this.loop.start();
    void this.startSpare(this.loop);
  }

  /** H-1600: a spare worker, loaded once scanning runs: it takes over from a read that takes seconds. Without it the two go on. */
  private async startSpare(loop: ScanLoop): Promise<void> {
    if (this.spare || this.data.loadReader) return;
    this.spare = true;
    const [ocr] = await loadReader(1).catch(() => []);
    if (!ocr) return;
    if (this.destroyed || !this.workers) return void ocr.terminate();
    this.workers.push(ocr);
    loop.addWorker(ocr);
  }

  /** SCAN-012: the guide box mapped into the stream's pixels (object-fit: cover crops the stream). */
  private guideInStream() {
    const video = this.video().nativeElement;
    const guide = this.guideEl()?.nativeElement;
    if (!guide || !video.videoWidth) return null;
    return guideInStream(rectOf(video), rectOf(guide), video.videoWidth, video.videoHeight);
  }

  /** SCAN-017, SCAN-126 (and a sheet or question over the view): nothing is read. */
  private isHidden(): boolean {
    return !!globalThis.document?.hidden || this.covered > 0 || this.reviewing() || this.scanPaused();
  }

  private away(): boolean {
    return this.pageLeft || !!globalThis.document?.hidden;
  }

  /** SCAN-017, SCAN-080: a hidden page holds no camera (another tab or app could not open it); shown again, it restarts. */
  protected onVisibility(): void {
    if (this.away()) this.letCameraGo();
    else this.onShow();
  }

  /** The page goes, or is kept by the browser for Back: no time to wait for a request or the torch. */
  protected onPageHide(): void {
    this.pageLeft = true;
    const open = [this.stream, this.leaving];
    this.letCameraGo();
    for (const s of open) stopStream(s);
  }

  protected onPageShow(): void {
    this.pageLeft = false;
    if (!this.away()) this.onShow();
  }

  /** Nothing to do in the review or on an error (no camera is on); a request still open ends in `startCamera`. */
  private letCameraGo(): void {
    if (!this.stream) return;
    this.stopCamera();
    this.waitForPage();
  }

  /** The list, an open picker and the settings stay; only the camera's warm-up runs again. */
  private waitForPage(pick: string | null = null, auto: string | null = null): void {
    clearTimeout(this.waitTimer);
    this.waitingLong.set(false);
    this.resumeOnShow = true;
    this.resumePick = this.refused.has(pick) ? null : pick;
    if (auto || !this.openId) this.focusSwitched = false; // the switch was cut short, so it may still be made
    this.decider.warmUp();
    this.clearLockView();
    this.soundAfterCheck = null;
    this.note.set('');
    this.camera.set('pending');
  }

  private onShow(): void {
    if (!this.resumeOnShow) return;
    this.resumeOnShow = false;
    if (!this.reviewing() && this.camera() === 'pending') void this.startCamera(this.resumePick);
  }

  // ---------------------------------------------------------------- scanning (SCAN-014, SCAN-030, SCAN-040 to SCAN-043)

  private onStatus(s: IdleStatus): void {
    if (this.decider.phase !== 'scanning') return;
    if (s === 'same-card') return this.onSameCard();
    const text: Partial<Record<IdleStatus, string>> = {
      // SCAN-154: a skipped or removed card keeps its message while nothing moves.
      looking: (this.decider.unmoved && this.gone) || SCAN_TEXT.looking,
      reading: SCAN_TEXT.reading,
      steady: SCAN_TEXT.steady,
    };
    const t = text[s];
    if (t) this.status.set(t);
  }

  /**
   * SCAN-167, SCAN-171 (H-1780, RJ Q68 to Q70): the last card was read again (said on every look while it lies there): the
   * message, whose 2 s end in `addExtra`. Not for a card the user turned down (SCAN-132 (a)), and not at 99.
   */
  private onSameCard(): void {
    const p = this.last();
    if (this.gone || !p) {
      this.decider.stopExtra();
      return this.status.set(this.gone ?? SCAN_TEXT.sameCard);
    }
    // SCAN-171 (a): a third copy that reached 99 is still asked about.
    if (rowCount(this.list(), p.printingId) >= ADD_LIST_MAX && !this.decider.extrasFull) {
      this.decider.stopExtra();
      this.status.set(SCAN_TEXT.sameCard);
      if (this.fullSaid !== p.printingId) this.announce(ADD_LIST_TEXT.atMax);
      this.fullSaid = p.printingId;
      return;
    }
    // SCAN-107's line lies over the pill: the 2 s start when the message can be seen.
    const now = this.note() ? 'wait' : this.decider.extraCopy(performance.now());
    if (now === 'pause') return void this.pauseItself(p);
    if (now === 'starts') this.announce(SCAN_TEXT.extraCopy);
    this.status.set(now === 'wait' ? SCAN_TEXT.looking : SCAN_TEXT.extraCopy);
  }

  /** SCAN-168: one more, unmarked copy of the printing the card in view is listed as: a newly added card in every way. */
  private addExtra(): void {
    const p = this.last();
    if (!p || rowCount(this.list(), p.printingId) >= ADD_LIST_MAX) return this.decider.stopExtra();
    this.list.update((l) => addScanned(l, p));
    this.run = [...(this.decider.extraCopies ? this.run : []), rowKey(p.printingId, false)];
    this.asked = null;
    this.soundAfterCheck = null;
    this.decider.extraAdded(performance.now());
    this.signalAdded(p, true, true);
  }

  /** SCAN-169 (a), (b), (e): the message's Pause: as the top bar's, with the tooltip that says how to go on. */
  protected pauseExtra(): void {
    if (!this.extra()) return;
    this.setPaused(this.buttonPaused, true);
    this.readyTip.set(true);
    this.announce(SCAN_TEXT.pausedReadyAnnounce);
  }

  /**
   * SCAN-171, SCAN-172 (RJ Q69, Q71 to Q75): 3 extra copies with no movement: scanning pauses itself, takes them off the list and
   * asks how many to add. Only an answer changes the list: a dialog closed without one opens again with the same number.
   */
  private async pauseItself(p: ScanPrinting): Promise<void> {
    const { run } = this;
    const list = this.list();
    this.run = [];
    this.setPaused(this.buttonPaused, true);
    const before = takeRun(list, run);
    this.asking.set((now) => answerNow(list, run, run.length, before, now));
    this.list.set(before);
    const count = signal(run.length);
    let n: number | undefined;
    this.covered++; // an error under it leaves the focus in it
    try {
      while (n === undefined) {
        n = await firstValueFrom(openExtraDialog(this.dialog, { name: p.name, count, max: runTop(list, run) }, this.ref).afterClosed());
        // The scanner itself is closing, and the dialog with it: nothing is added, and nothing more is kept.
        if (this.closing()) return;
      }
    } finally {
      this.covered--;
    }
    const now = this.list(); // `before`, unless an older notice's Undo was pressed over the dialog
    this.list.set(answerNow(list, run, n, before, now));
    this.asking.set(null);
    this.readyTip.set(true);
    this.announce(`${n ? SCAN_TEXT.extraAdded(p.name, n) : SCAN_TEXT.extraDiscarded(p.name, run.length)} ${SCAN_TEXT.pausedReadyAnnounce}`);
    const added = answeredRun(run, n);
    if (n) this.offerUndo(SCAN_TEXT.extraAdded(p.name, n), () => this.undoExtra(p, now, added));
    if (this.error()) return this.focusError(); // it came under the dialog
    if (!this.ready()) this.focusWanted = '.pause'; // the camera restarts: as soon as the button is back
    this.focusTitleIfLost('.pause');
  }

  /** SCAN-172 (c): Undo of that Add: its copies that are still on their rows go, down to what each row had `before` it. */
  private undoExtra(p: ScanPrinting, before: ScanList, added: ExtraRun): void {
    const list = this.list();
    const copies = this.totals().copies;
    this.list.set(undoRun(list, before, added));
    if (this.list() === list) return; // none of them is left
    this.userChanged(p.printingId);
    if (this.last()?.printingId === p.printingId && !printingListed(this.list(), p.printingId)) this.turnDown(p);
    this.announce(SCAN_TEXT.extraUndone(p.name, copies - this.totals().copies));
  }

  /** SCAN-169 (b), SCAN-170 (d): a menu or a question opens over the view: the tooltip and the message go. */
  private coverExtra(): void {
    this.readyTip.set(false);
    this.decider.stopExtra();
    if (this.status() === SCAN_TEXT.extraCopy) this.status.set(SCAN_TEXT.looking);
  }

  /** SCAN-171 (c): the user changed a row of the card in view: the count of extra copies starts again. */
  private userChanged(printingId: string): void {
    const key = this.last()?.cardKey;
    if (key !== undefined && this.scanData?.scan.byId.get(printingId)?.cardKey === key) this.decider.resetExtras();
  }

  /**
   * SCAN-042 (a): a confident lock (SCAN-021's one read, SCAN-025's code + name) plays the triad at once; a 2-of-3 lock
   * (SCAN-022) waits for its name check: the triad if the name is confirmed, else the picker's two-note.
   */
  private onLock(l: Lock): void {
    if (l.covered) return this.addCovered(l.printing);
    this.gone = null;
    const before = this.list();
    this.list.update((list) => addScanned(list, l.printing));
    // H-1577: a lock of a printing already at 99 added nothing; its name check's picker must not take a copy back.
    const full = this.list() === before;
    this.asked = { row: full ? null : l.printing.printingId };
    this.evidence = { id: l.printing.printingId, at: l.at, e: l.evidence };
    const waits = !lockSoundNow(l);
    this.soundAfterCheck = waits ? l.at : null;
    this.signalAdded(l.printing, true, !waits, full);
    this.tickFor = l.evidence.promo && !full ? l.at : null;
    if (!l.nameCheck) this.tickPromo(l);
  }

  /**
   * SCAN-112 (h): a slow read added a card that the last card was laid on meanwhile: one more copy, with its sound, buzz and
   * announcement. The card in view stays that last one, and so do the strip, its "Not right?" and its name check; no countdown.
   */
  private addCovered(p: ScanPrinting): void {
    const before = this.list();
    this.list.update((l) => addScanned(l, p));
    // Under the row the strip shows; with the last card skipped or removed, the strip shows this one.
    const shown = this.last() ? this.strip()?.key : undefined;
    this.order.update((o) => (shown ? markAdded(markAdded(o, p.printingId), shown) : markAdded(o, p.printingId)));
    this.signal('confirmed');
    this.clearLockView();
    this.onStatus(this.decider.heldStatus(performance.now()));
    this.announce(this.list() === before ? ADD_LIST_TEXT.atMax : SCAN_TEXT.addedAnnounce(p.name, p.code, rowCount(this.list(), p.printingId)));
  }

  /**
   * SCAN-187 (b) (H-1768): the reads showed the promo mark: the copy just added moves to the promo row as if its box was pressed,
   * once its name check (if any) asked nothing. Never after the user used a box or changed the card, so an untick stays.
   */
  private tickPromo(l: Lock): void {
    const due = this.tickFor === l.at && this.evidence?.at === l.at;
    this.tickFor = null;
    const s = this.strip();
    if (!due || s?.key !== l.printing.printingId || !this.promoOption(s.key)) return;
    const key = this.moveCopy(s, 'promo');
    if (key) this.announce(`${this.announcement().replace(ZWSP, '')} ${SCAN_TEXT.promoOn(s.p.name, s.p.code, rowCount(this.list(), key))}`);
  }

  /**
   * SCAN-132 "Scan anyway" (RJ 2026-12-15): adds nothing itself; the card in the box is read at once as a new one, whatever
   * was scanned last. The message and the button go with the press, so a second tap does nothing.
   */
  protected scanAnyway(): void {
    if (!this.anyway() || this.decider.phase !== 'scanning') return;
    this.loop?.forgetReads();
    this.decider.scanAnyway(performance.now());
    this.last.set(null);
    this.gone = null;
    this.status.set(SCAN_TEXT.looking);
    this.announce(SCAN_TEXT.looking);
  }

  /** SCAN-041, SCAN-042: the buzz, and the triad unless muted. */
  private signal(sound: 'confirmed' | null): void {
    buzz();
    if (sound && this.chimeOn()) this.chime.play(sound);
  }

  private onNameChecked(l: Lock, asked: boolean, reads: readonly NameRead[]): void {
    if (this.evidence?.at === l.at) this.evidence = { ...this.evidence, e: withNames(this.evidence.e, reads.flatMap((r) => r.matches)) };
    if (asked) this.tickFor = null;
    else this.tickPromo(l);
    if (this.soundAfterCheck !== l.at) return;
    this.soundAfterCheck = null;
    const kind = soundAfterNameCheck(asked);
    if (kind && this.chimeOn()) this.chime.play(kind);
  }

  /**
   * SCAN-040 to SCAN-043: the card view, the buzz (once per card added) and the announcement; the countdown. SCAN-042
   * (RJ 2026-12-11): a lock plays the bright triad (`confirmed`); a card added from the picker plays nothing more (its
   * two-note played when the picker opened; *default, proposed*). `atMax`: the list had 99 of it, so nothing was added.
   * `row`: the row its copy is on (H-2101).
   */
  private signalAdded(p: ScanPrinting, signal: boolean, triad = false, atMax = false, row: RowKey = p.printingId): void {
    const count = rowCount(this.list(), row);
    if (signal) this.signal(triad ? 'confirmed' : null);
    this.last.set(p);
    this.fullSaid = null;
    this.toStrip(row);
    // SCAN-157 (e): the closed list's kept line makes room for the strip; it would stay over "Not right?" while focused.
    if (!this.expanded() && this.host.querySelector('.kept')?.contains(document.activeElement)) this.host.querySelector<HTMLElement>('.toggle')?.focus();
    this.counting.set({ key: ++this.countKey, id: row });
    this.locked.set(true);
    this.note.set('');
    // SCAN-165 (b), SCAN-175 (f): " Foil box available." when the tab shows for the new card.
    const t = this.tab();
    this.announce(atMax ? ADD_LIST_TEXT.atMax : SCAN_TEXT.addedAnnounce(p.name, p.code, count) + SCAN_TEXT.boxesAvailable(!!t?.foil, !!t?.promo));
    this.startCountdown();
  }

  /** SCAN-116: the strip shows the row `key` now, with its entrance. */
  private toStrip(key: RowKey): void {
    this.order.update((o) => markAdded(o, key));
    this.entrance.update((n) => (n === 1 ? 2 : 1));
  }

  /** SCAN-116 (a): the entrance is over (the strip's own animation, not the badge's): a later tab fades in on its own. */
  protected onStripAnimationEnd(e: AnimationEvent): void {
    if (e.target === e.currentTarget && /strip-in/.test(e.animationName)) this.entrance.set(0);
  }

  /** COLL-140 on a scanned printing: the held price document while prices are shown, else the variant kind. */
  private nonFoil(p: ScanPrinting): boolean {
    return hasNonFoilVersion({ printingId: p.printingId, variant: { kind: p.variant }, foilOnly: p.foilOnly }, this.prices.shown() ? this.prices.doc() : null);
  }

  /** SCAN-173 (a), (b): the printing has a promo version (COLL-143), or the list has a promo row of it, whose mark can be taken off. */
  private promoOption(printingId: string): boolean {
    return hasPromoVersion(printingId, this.scanData?.promo) || this.list().some((l) => l.printingId === printingId && l.promo);
  }

  /** SCAN-161 (e), SCAN-175 (d): the marks a row or copy keeps on another printing: each one that printing can have. */
  private marksOn(to: ScanPrinting, from: RowMarks): RowMarks {
    return { foil: from.foil && this.nonFoil(to), promo: from.promo && this.promoOption(to.printingId) };
  }

  /**
   * SPEC-020 SCAN-160 (d), SCAN-162 (f), SCAN-165 (b) (H-1641; RJ Q63), SCAN-175 (b), (f) (H-1765): a box moves one copy of the
   * strip's row to the row that differs in its mark only, and the strip shows the row the copy went to. It works while paused and
   * never touches the countdown, a sound, a buzz or a read. At 99 the toggle is refused and the box keeps its state.
   */
  protected toggleMark(mark: keyof RowMarks, e: MatCheckboxChange): void {
    const s = this.strip();
    if (!s) return;
    this.tickFor = null;
    const key = this.moveCopy(s, mark);
    if (!key) {
      e.source.checked = s[mark];
      this.announce(ADD_LIST_TEXT.atMax);
      return;
    }
    const [on, off] = mark === 'foil' ? [SCAN_TEXT.foilOn, SCAN_TEXT.foilOff] : [SCAN_TEXT.promoOn, SCAN_TEXT.promoOff];
    this.announce((s[mark] ? off : on)(s.p.name, s.p.code, rowCount(this.list(), key)));
  }

  /** SCAN-175 (b): one copy of the strip's row to the row that differs in `mark`, which the strip shows then; null: that row is full. */
  private moveCopy(s: Strip, mark: keyof RowMarks): RowKey | null {
    const next = moveMark(this.list(), s.key, mark);
    if (next === 'full') return null;
    const key = markedKey(s.key, mark);
    this.list.set(next);
    this.run = moveInRun(this.run, s.key, key);
    if (this.asked?.row === s.key) this.asked.row = key;
    this.order.update((o) => markAdded(o, key));
    const c = this.counting();
    if (c && c.id === s.key) this.counting.set({ ...c, id: key }); // the same run of the bar, not a new one
    return key;
  }

  /** SCAN-030: "Next card in 2.8 s", every 0.1 s, as text (not announced). */
  private startCountdown(): void {
    clearInterval(this.countdown);
    if (this.buttonPaused()) {
      // RJ Q35: the user had paused before the picker came: it stays paused, with no countdown.
      this.decider.halt(performance.now());
      return this.clearLockView();
    }
    const tick = () => {
      if (this.decider.phase === 'paused') this.status.set(SCAN_TEXT.nextIn(this.decider.pauseLeft(performance.now())));
    };
    tick();
    this.countdown = setInterval(tick, SCAN_TUNING.countdownStepMs);
    // SCAN-154: the bar starts when it is drawn, a moment later on a slow phone: it runs on the countdown's own time.
    const from = performance.now() + this.decider.pauseLeft(performance.now()) - SCAN_TUNING.pauseMs;
    afterNextRender(
      {
        read: () => {
          const bar = this.host.querySelector('.drain')?.getAnimations?.()[0];
          if (bar) bar.startTime = from;
        },
      },
      { injector: this.injector },
    );
  }

  private onNextCard(): void {
    clearInterval(this.countdown);
    this.clearLockView();
    this.onStatus('looking');
    this.announce(SCAN_TEXT.nextCard);
  }

  /** The countdown's signs go; the strip stays (SCAN-116). */
  private clearLockView(): void {
    clearInterval(this.countdown);
    this.counting.set(null);
    this.locked.set(false);
  }

  /** SCAN-050 to SCAN-054: the picker; scanning is paused while it is open, and the 3 s start after the choice. */
  private onPicker(request: PickerRequest): void {
    const d = this.scanData;
    if (!d || this.destroyed) return;
    this.cameraMenu()?.closeMenu(); // a name check that ends late asks over the open menu
    this.clearLockView();
    // SCAN-042 (RJ 2026-12-11): an uncertain read, the player must choose: the two-note. Not for a confident lock, whose
    // triad already played (SCAN-131 (a)).
    if (this.chimeOn() && !request.quiet) this.chime.play('choose');
    const data: ScanPickerData = {
      mode: 'pick',
      title: SCAN_TEXT.pickerTitle,
      reason: request.reason,
      best: request.best,
      options: request.options,
      search: d.search,
    };
    void this.openPicker(data, (choice) => this.picked(request, choice === 'remove' ? null : choice));
  }

  /** SCAN-053: the picker that opened by itself closed, with a choice or none (Skip). */
  private picked(request: PickerRequest, choice: ScanPrinting | null): void {
    const before = rowCount(this.list(), choice?.printingId ?? '');
    // The row with the copy a lock added (H-2101); null: none (H-1577, SCAN-053 (a), Open question 35 (r6): it was at 99).
    const row = request.mode === 'confirm' ? (this.asked?.row ?? null) : null;
    this.asked = null;
    const out = applyPickerChoice(this.list(), request, choice, row);
    this.list.set(out.list);
    // Skip: the card in view is not on the list, so it is not the last one; the pill says it was skipped.
    this.gone = choice ? null : SCAN_TEXT.skipped;
    if (!choice) {
      this.last.set(null);
      // An Undo of an older Remove does not bring the skipped guess back to the strip.
      if (!printingListed(this.list(), request.best.printingId)) this.order.update((o) => o.filter((id) => keyPrinting(id) !== request.best.printingId));
    } else this.evidence = null; // SCAN-119 (c): a choice has none
    this.decider.chosen(request, choice, performance.now());
    if (row !== null && out.shown?.printingId === request.best.printingId) this.signalAdded(out.shown, out.signal, false, false, row);
    else if (out.shown) this.signalAdded(out.shown, out.signal, false, rowCount(this.list(), out.shown.printingId) === before);
    else this.startCountdown();
  }

  // ---------------------------------------------------------------- "Not right?" and the pause (SCAN-118 to SCAN-127)

  /**
   * SCAN-118 to SCAN-121 (RJ Q24, Q26, Q28): the strip's card may be wrong. The same sheet, with the card first; scanning
   * is paused while it is open. Another printing replaces one copy, None of these removes one copy, any other way out
   * keeps the card. No countdown follows.
   */
  protected async notRight(): Promise<void> {
    const d = this.scanData;
    const s = this.strip();
    if (!d || !s || this.sheetPaused()) return;
    const p = s.p;
    const evidence = this.evidence?.id === p.printingId ? this.evidence.e : null;
    await this.openPicker(
      {
        mode: 'added',
        title: SCAN_TEXT.pickerTitle,
        reason: SCAN_TEXT.notRightReason,
        best: p,
        options: notRightOptions(p, evidence, d.index, (k) => d.scan.printingsOf(k)),
        search: d.search,
        // SCAN-162 (b): a swap keeps the kind, so a choice is full when the row of that kind is at 99.
        full: new Set(
          this.list().flatMap((l) => {
            const q = d.scan.byId.get(l.printingId);
            const { foil, promo } = q ? this.marksOn(q, s) : marksOf(null);
            return l.count >= ADD_LIST_MAX && !!l.foil === foil && !!l.promo === promo ? [l.printingId] : [];
          }),
        ),
      },
      (choice) => {
        // The card in view is the one last added; the strip may show an older one (its row was removed since).
        const inView = this.last()?.printingId === p.printingId;
        if (choice === 'remove') this.removeCopy(s, inView);
        else if (choice && choice.printingId !== p.printingId) this.swap(s, choice, inView);
      },
      '.not-right',
    );
    if (this.destroyed) return;
    this.focusTitleIfLost('.not-right'); // the strip was made anew under the sheet (a camera restart), or has no card left
  }

  /**
   * SCAN-120 (a), (b), SCAN-162 (b), SCAN-175 (d): one copy of the strip's row becomes one of `to` with the same kind (without a
   * mark that `to` can't have): one change to the list, one buzz, no sound.
   */
  private swap(from: Strip, to: ScanPrinting, inView: boolean): void {
    this.evidence = null;
    const { foil, promo } = this.marksOn(to, from);
    const key = rowKey(to.printingId, foil, promo);
    this.list.update((l) => swapOne(l, from.key, to, foil, promo));
    this.toStrip(key);
    if (inView) {
      this.last.set(to);
      this.decider.alsoCard(to);
    }
    buzz();
    this.announce(SCAN_TEXT.changedAnnounce(to.name, to.code, rowCount(this.list(), key)));
  }

  /**
   * SCAN-186 (b) (H-1853): the card just added turned out to be the alt art `to`: its copy moves to that row with its marks and the
   * strip follows, as after Change printing. No sound, no buzz; the countdown goes on.
   */
  private onCorrected(from: ScanPrinting, to: ScanPrinting): void {
    const row = this.strip();
    if (row?.p.printingId !== from.printingId) return;
    const { foil, promo } = this.marksOn(to, row);
    const key = rowKey(to.printingId, foil, promo);
    // H-1577: a lock at 99 added no copy of `from`, so none is taken back.
    const full = this.asked?.row === null;
    this.asked = null;
    this.evidence = null;
    this.last.set(to);
    const before = this.list();
    this.list.set(full ? addScanned(before, to, foil, promo) : swapOne(before, row.key, to, foil, promo));
    if (this.list() === before) return; // `to` is at 99
    this.order.update((o) => markAdded(o, key));
    const bar = this.counting();
    if (bar?.id === row.key) this.counting.set({ ...bar, id: key }); // the same run of the bar
    this.announce(SCAN_TEXT.changedAnnounce(to.name, to.code, rowCount(this.list(), key)));
  }

  /** SCAN-120 (e) (RJ Q28, Q30), SCAN-162 (a): one copy of the strip's row leaves the list, with Remove's notice and Undo. */
  private removeCopy(s: Strip, inView: boolean): void {
    const p = s.p;
    const index = this.list().findIndex((l) => keyOfLine(l) === s.key);
    if (index < 0) return;
    const line = { ...this.list()[index], count: 1 };
    this.list.update((l) => removeOneOf(l, s.key));
    this.sayRemoved(p.name, p.code, line, index, inView ? this.turnDown(p) : undefined);
  }

  /**
   * SCAN-120 (e), SCAN-132 (a), SCAN-170 (d): the card in view was removed from the list: "Removed. Show the next card.", and no
   * extra copy. Returns what Undo does.
   */
  private turnDown(p: ScanPrinting): () => void {
    this.last.set(null);
    this.gone = SCAN_TEXT.removedPill;
    this.decider.stopExtra();
    this.onStatus(this.decider.heldStatus(performance.now()));
    return () => {
      // Nothing was scanned since: the card in view is on the list again; its message comes back once it was read (SCAN-167).
      if (this.gone !== SCAN_TEXT.removedPill) return;
      this.last.set(p);
      this.gone = null;
      if (this.decider.phase !== 'scanning') return;
      this.loop?.dropReads();
      this.decider.resume(performance.now());
      this.onStatus('looking');
    };
  }

  /** SCAN-125: the pause / play button. */
  protected togglePause(): void {
    const on = !this.buttonPaused();
    this.setPaused(this.buttonPaused, on);
    this.announce(on ? SCAN_TEXT.pausedAnnounce : SCAN_TEXT.resumedAnnounce);
  }

  /** SCAN-121 (b), SCAN-126, SCAN-127: one of the two reasons to pause comes or goes; scanning waits while either holds. */
  private setPaused(reason: WritableSignal<boolean>, on: boolean): void {
    const was = this.scanPaused();
    this.readyTip.set(false);
    this.fullSaid = null;
    reason.set(on);
    const now = performance.now();
    if (!was && this.scanPaused()) {
      this.decider.halt(now);
      this.loop?.halt();
      this.clearLockView();
      this.soundAfterCheck = null;
    } else if (was && !this.scanPaused()) {
      // SCAN-053: after a choice or Skip in the picker that opened by itself the 3 s run, as after a lock.
      if (this.decider.phase === 'paused') return;
      this.decider.resume(now);
      // SCAN-158 (d): a full scan first; "Card already scanned." only once it read that card again.
      this.onStatus('looking');
    }
  }

  /**
   * A card sheet over the view. Scanning is paused while it is open, whatever opened it (RJ Q35: "When the picker opens it
   * should pause the scanner always."): the same automatic pause as "Not right?" (SCAN-121). `done` gets what was chosen
   * (null: nothing) before scanning goes on. SCAN-004 (H-1782): it closes with the scanner, and then nothing is chosen.
   */
  private async openPicker(data: ScanPickerData, done: (choice: ScanPickerResult | null) => void, restoreFocus?: string): Promise<void> {
    this.setPaused(this.sheetPaused, true);
    this.covered++;
    let choice: ScanPickerResult | null;
    try {
      const ref = this.dialog.open<ScanPicker, ScanPickerData, ScanPickerResult>(
        ScanPicker,
        dialogConfig('large', {
          data,
          ariaLabelledBy: SCAN_PICKER_TITLE_ID,
          ariaDescribedBy: SCAN_PICKER_REASON_ID,
          autoFocus: '.opt-best',
          // SCAN-092: back to "Not right?", also where a press does not focus a button (Safari).
          restoreFocus: restoreFocus ? (this.host.querySelector<HTMLElement>(restoreFocus) ?? true) : true,
        }),
      );
      choice = (await firstValueFrom(closeWith(ref, this.ref).afterClosed())) ?? null;
    } finally {
      this.covered--;
      if (this.error()) this.focusError(); // it came under the sheet
    }
    if (this.closing()) return;
    done(choice);
    this.setPaused(this.sheetPaused, false);
  }

  // ---------------------------------------------------------------- the two icon buttons (SCAN-019, SCAN-044)

  protected async toggleTorch(): Promise<void> {
    const track = this.stream?.getVideoTracks()[0];
    if (!track || this.torchBusy) return;
    const gen = this.cameraGen;
    const on = !this.torchWanted;
    this.torchBusy = true;
    this.torchWanted = on;
    const result = await setTorch(track, on);
    if (gen !== this.cameraGen) return; // the camera stopped meanwhile, and the torch with it
    this.torchBusy = false;
    if (result === 'done') this.torchOn.set(on);
    // Not confirmed: the light may be on although the camera says no (or still on), so the next press sends "off".
    else this.torchWanted = !on || result === 'unconfirmed';
  }

  protected toggleChime(): void {
    const on = !this.chimeOn();
    this.chimeOn.set(on);
    writeChimeOn(localStore(), on);
    if (on) this.chime.prime();
  }

  protected primeAudio(): void {
    this.chime.prime();
  }

  /** SCAN-013: a tap on the video focuses there; a ring shows for about 1.2 s. */
  protected tapFocus(e: MouseEvent): void {
    const video = this.video().nativeElement;
    const track = this.stream?.getVideoTracks()[0];
    // SCAN-104: no focus control, no focus request and no ring.
    if (!track || !video.videoWidth || !this.streaming() || !this.focusCap()) return;
    const stage = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const r = guideInStream(rectOf(video), { x: e.clientX, y: e.clientY, w: 0, h: 0 }, video.videoWidth, video.videoHeight);
    void focusAt(track, clamp01(r.x / video.videoWidth), clamp01(r.y / video.videoHeight), () => this.torchWanted);
    this.ring.set({ x: e.clientX - stage.left, y: e.clientY - stage.top, key: Date.now() });
    clearTimeout(this.ringTimer);
    this.ringTimer = setTimeout(() => this.ring.set(null), SCAN_TUNING.tapRingMs);
  }

  // ---------------------------------------------------------------- the list (SCAN-060 to SCAN-064)

  protected toggleList(): void {
    this.expanded.update((v) => !v);
  }

  protected more(row: Row): void {
    if (row.atMax) return this.announce(ADD_LIST_TEXT.atMax);
    this.list.update((l) => stepUp(l, row.key));
    this.userChanged(row.printingId);
  }

  protected fewer(row: Row): void {
    if (row.count <= 1) return;
    this.list.update((l) => stepDown(l, row.key));
    this.userChanged(row.printingId);
  }

  /** SCAN-060 Remove; focus to the next row's change button, else the previous, else the toggle (desktop: Add). */
  protected remove(row: Row, index: number): void {
    const line = this.list()[index];
    this.list.update((l) => removeRow(l, row.key));
    this.userChanged(row.printingId);
    // SCAN-132 (a), SCAN-170 (d): the last row of the card in view, of any kind (SCAN-162 (e)).
    const p = this.last();
    const gone = p?.printingId === row.printingId && !printingListed(this.list(), row.printingId);
    // H-2101: the last lock's copy went with its row; it is back with an Undo.
    const asked = this.asked?.row === row.key ? this.asked : null;
    if (asked) asked.row = null;
    const undone = p && gone ? this.turnDown(p) : undefined;
    this.sayRemoved(row.name, row.p?.code ?? row.printingId, line, index, () => {
      if (asked) asked.row = row.key;
      undone?.();
    });
    afterNextRender(
      () => {
        const changes = [...this.host.querySelectorAll<HTMLElement>('.row-change')];
        const target = changes[index] ?? changes[index - 1] ?? this.host.querySelector<HTMLElement>(this.desktop() ? '.add' : '.toggle');
        target?.focus();
      },
      { injector: this.injector },
    );
  }

  /**
   * H-1255 #16 (*default, proposed*), SCAN-060, SCAN-120 (e) (RJ Q30: "it'll be just like the current remove a card"): said
   * once, with the app's Undo notice, as for a deleted folder. Undo puts `line` (the whole row, or the one copy "None of
   * these" took) back at `index`, or into the row its card has by then.
   */
  private sayRemoved(name: string, code: string, line: ScanLine | undefined, index: number, undone?: () => void): void {
    this.announce(SCAN_TEXT.removedAnnounce(name));
    this.offerUndo(SCAN_TEXT.removedNotice(name), () => {
      // Only this comes back: cards added meanwhile stay (this one may have been scanned again).
      if (!line) return;
      this.list.update((l) => restoreLine(l, line, index));
      this.userChanged(line.printingId);
      undone?.();
      this.announce(SCAN_TEXT.putBackAnnounce(name, code, rowCount(this.list(), keyOfLine(line))));
    });
  }

  /** The app's Undo notice, one at a time. */
  private offerUndo(text: string, undo: () => void): void {
    this.removeNotice?.dismiss();
    const ref = this.notices.open(text, SCAN_TEXT.undo, { duration: REMOVE_UNDO_MS, politeness: 'off', ...NOTICE_POSITION });
    this.removeNotice = ref;
    ref.onAction().subscribe(() => {
      if (!this.destroyed) undo();
    });
    ref.afterDismissed().subscribe(() => {
      if (this.removeNotice === ref) this.removeNotice = null;
    });
  }

  /** SCAN-061: Change printing; Back and Escape change nothing. */
  protected async change(row: Row): Promise<void> {
    const d = this.scanData;
    const p = row.p;
    if (!d || !p) return;
    const data: ScanPickerData = {
      mode: 'change',
      title: SCAN_TEXT.changePrinting,
      reason: p.name,
      best: p,
      options: d.scan.printingsOf(p.cardKey).filter((x) => x.printingId !== p.printingId),
      search: d.search,
    };
    await this.openPicker(data, (choice) => {
      if (!choice || choice === 'remove') return;
      // SCAN-161 (e), SCAN-175 (d): the row keeps its kind, except a mark the new printing can't have.
      const { foil, promo } = this.marksOn(choice, row);
      const key = rowKey(choice.printingId, foil, promo);
      const shown = this.strip()?.key ?? null;
      this.order.update((o) => renameAdded(o, row.key, key, rowCount(this.list(), key) > 0));
      this.list.update((l) => changePrinting(l, row.key, choice, foil, promo));
      // SCAN-168 (a): another row of the printing may be the one in view.
      if (this.last()?.printingId === p.printingId && viewFollows(shown, row.key, this.list())) this.last.set(choice);
    });
  }

  /** SCAN-063: Start over clears the kept list (no question; it only clears an unsaved list). */
  protected startOver(): void {
    this.list.set([]);
    this.order.set([]);
    this.asked = null;
    const p = this.last();
    if (p) this.turnDown(p); // SCAN-170 (d): the card in view left the list too
    this.store.clear();
    this.keptCards.set(null);
    this.announce(SCAN_TEXT.listCleared);
    afterNextRender(() => this.host.querySelector<HTMLElement>(this.desktop() ? '.add' : '.toggle')?.focus(), { injector: this.injector });
  }

  /** SCAN-064 / IMP-084: the list goes to the import review; the camera stops while it shows. */
  protected async addCopies(): Promise<void> {
    const d = this.scanData;
    const list = this.list();
    if (!d || !list.length || this.reviewing()) return;
    this.reviewing.set(true);
    this.stopCamera();
    this.decider.warmUp();
    this.clearLockView();
    // IMP-084 (d) (H-1641, H-1765): in the list's order, a printing's rows together: unmarked, foil, promo, foil and promo.
    const all = this.rows();
    const firsts = all.filter((r, i) => all.findIndex((x) => x.printingId === r.printingId) === i);
    const rows: ScannedRow[] = firsts.flatMap((f) =>
      KINDS.flatMap(([foil, promo]) =>
        all
          .filter((r) => r.printingId === f.printingId && r.foil === foil && r.promo === promo)
          .map((r) => ({
            printingId: r.printingId,
            name: r.name,
            label: r.label,
            count: r.count,
            ...(foil ? { foil: true as const } : {}),
            ...(promo ? { promo: true as const } : {}),
            ...(r.word ? { word: r.word } : {}),
          })),
      ),
    );
    let result: 'committed' | 'back' = 'back';
    try {
      result = await this.data.review(list, d.catalog, rows);
    } finally {
      // H-1782: the review also closes when the scanner does; the camera must not start again then.
      if (!this.closing()) {
        if (result === 'committed') {
          // IMP-072 landing: the screen closes and the scan list is cleared.
          this.store.clear();
          this.list.set([]);
          this.result = 'committed';
          this.ref.close('committed');
        } else {
          // IMP-084 (f): back to the scan screen with the list; the camera restarts through the warm-up.
          this.reviewing.set(false);
          void this.startCamera();
        }
      }
    }
  }

  // ---------------------------------------------------------------- errors and closing

  protected tryAgain(): void {
    const err = this.error();
    if (!err) return;
    if (err.kind === 'camera') void this.startCamera();
    else if (err.kind === 'reader') void this.startReader();
    else void this.startData();
  }

  /** SCAN-070, SCAN-090: closes the scanner (the list stays in this tab) and opens Search for a card. */
  protected searchInstead(): void {
    this.result = 'search';
    this.ref.close('search');
  }

  /** The scanner is on its way out (Close, SCAN-004) or gone: nothing over it may change the list or the camera any more. */
  private closing(): boolean {
    return this.destroyed || this.ref.getState() !== MatDialogState.OPEN;
  }

  protected requestClose(): void {
    this.sheet.dismiss();
  }

  /**
   * SCAN-062: an empty list closes at once; otherwise "Discard your list?". Discard clears the kept list. SCAN-004 (H-1782): the
   * question goes with the scanner when that closes from outside; it was not answered then, and the scanner's closing goes on.
   */
  private async canClose(): Promise<boolean> {
    const t = this.totals();
    if (!t.copies) {
      this.store.clear();
      return true;
    }
    this.covered++;
    this.coverExtra();
    try {
      const question = openConfirmDialog(this.dialog, {
        title: ADD_LIST_TEXT.discardTitle,
        body: ADD_LIST_TEXT.discardBody(t.copies, t.cards),
        cancel: ADD_LIST_TEXT.keepAdding,
        confirm: ADD_LIST_TEXT.discard,
        danger: true,
      });
      const ok = (await firstValueFrom(closeWith(question, this.ref).afterClosed())) === true;
      if (ok) this.store.clear();
      return ok || this.closing();
    } finally {
      this.covered--;
    }
  }

  private announce(text: string): void {
    // The same words twice are announced twice (a trailing zero-width space toggles).
    this.flip = !this.flip;
    this.announcement.set(this.flip ? text : `${text}${ZWSP}`);
  }

  private stopCamera(): void {
    this.cameraGen++;
    this.readyTip.set(false); // SCAN-169 (b): a restart, the review or a hidden page
    clearTimeout(this.waitTimer);
    const stream = this.stream;
    this.stream = null;
    if (stream) {
      this.leaving = stream;
      this.released = Promise.all([this.released, releaseStream(stream, this.torchWanted || this.torchBusy || this.torchOn())]);
    }
    this.torchOn.set(false);
    this.torchCap.set(false);
    this.torchWanted = false;
    this.torchBusy = false;
    const video = this.video()?.nativeElement;
    if (video) video.srcObject = null;
  }

  /** SCAN-080: the camera stops (and the torch with it), the reader ends; nothing is kept but the list. */
  private teardown(): void {
    this.destroyed = true;
    this.removeNotice?.dismiss();
    this.loop?.stop();
    this.stopCamera();
    clearInterval(this.countdown);
    clearTimeout(this.ringTimer);
    clearTimeout(this.noteTimer);
    for (const w of this.workers ?? []) void w.terminate();
    this.workers = null;
    this.chime.close();
  }
}

function rectOf(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

const marksOf = (mark: MarkKind | null): RowMarks => ({ foil: !!mark?.includes('f'), promo: !!mark?.includes('p') });

const printingText = (p: ScanPrinting) => (p.variantLabel ? `${p.code} ${p.variantLabel}` : p.code);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The stream is playing: frames are there (`readyState` 2 or more). */
function whenPlaying(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= 2 && video.videoWidth) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener('loadeddata', done);
      video.removeEventListener('playing', done);
      resolve();
    };
    video.addEventListener('loadeddata', done);
    video.addEventListener('playing', done);
  });
}

function localStore(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
