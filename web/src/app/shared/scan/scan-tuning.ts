/**
 * SPEC-020 SCAN-100 (H-1229): the spike's tuned values (`spikes/card-scan/`, round 6, tuned on RJ's phone), in one
 * named constants object. They are the starting values, **not settings** (RJ 2026-12-11: "No need for any settings or
 * any of the testing settings"): nothing on the scan screen changes them and nothing stores them. A builder may change
 * one to reach the acceptance checks and records it in the board report (SCAN-100).
 */
export const SCAN_TUNING = {
  /** SCAN-030: the wait after a lock, or a picker choice (RJ Q27, 2026-12-15: "reduce the 3.5s countdown to just 3 seconds"). */
  pauseMs: 3000,
  /**
   * SCAN-158 (RJ Q53, 2026-12-17: "Let's do 1.5 before zero"; then: "where 1 second it left"): the full scan (both workers, the newest frame) starts this long
   * before the countdown ends; before that, one light read at a time.
   */
  earlyScanMs: 1000,
  /** SCAN-167, SCAN-168 (H-1780, RJ Q68): how long "Card already scanned. Adding an extra copy in 2 seconds." shows before it adds one. */
  extraCopyMs: 2000,
  /** SCAN-171 (H-1780, RJ Q69 "pause after 3"): extra copies in a row with no movement; then scanning pauses itself. */
  extraCopiesMax: 3,
  /** SCAN-030: the countdown text is updated about every 0.1 s. */
  countdownStepMs: 100,
  /** SCAN-012: the guide box's height as a share of the video's height. */
  guideHeightShare: 0.55,
  /** SCAN-012: a card's proportions, width / height (5 : 7 portrait; Riot's cards are 63 x 88 mm). */
  cardAspect: 63 / 88,
  /**
   * SCAN-032 (0.3.0, RJ 2026-12-14: "Let's do 1440. But frame rate 15  should be good, no?"): the camera request, rear,
   * `ideal` 2560 x 1440 at `ideal` 15 frames a second (no `exact`, no `max`; no zoom, SCAN-103).
   */
  camera: { width: 2560, height: 1440, frameRate: 15 },
  /** SCAN-107 (H-1266): the waits before a camera that did not start is tried again (one retry). */
  cameraRetryMs: [300],
  /** SCAN-080: how long a stop waits for a running request, and for the torch to go off. */
  releaseWaitMs: 300,
  /** SCAN-107: how long the status line says that a picked camera did not open. */
  noteMs: 6000,
  /** SCAN-019, SCAN-104 (H-1265): how long, and how often, late camera capabilities are looked for once it plays. */
  capsWaitMs: 2000,
  capsStepMs: 200,
  /** SCAN-019 (H-1265): how long the track's torch setting may take to follow a request. */
  torchSettleMs: 400,
  torchStepMs: 50,
  /** SCAN-032: the code's text height fed to the reader, and the name's. */
  codeTextPx: 32,
  nameTextPx: 32,
  /** The code text is about 1.8 % of the card's height, the name about 3 % (spike, Riot images). */
  codeTextShare: 0.018,
  nameTextShare: 0.03,
  /** SCAN-029: minimum sharpness (variance of a Laplacian of the code band scaled to 64 px). */
  minSharpness: 15,
  sharpnessSamplePx: 64,
  /** SCAN-020, SCAN-021: max distance / exact distance / word confidence. */
  maxDist: 2,
  exactDist: 0.3,
  minCodeConfidence: 60,
  /** SCAN-020: a confusable pair (O/0, I/1, ...) costs this much in the edit distance. */
  confusableCost: 0.3,
  /** SCAN-022: the same full code on 2 of the last 3 reads. */
  readsToLock: 2,
  readsWindow: 3,
  /** SCAN-025: code and name reads this recent are combined. */
  evidenceMs: 5000,
  /**
   * SCAN-025 (H-1604, *default, proposed*): a card known by code and name that also has an `a` or `*` print: how long its
   * printing may stay open (`ScanDecider.settle`). Replayed on 384 recorded placements, 2 to 4 s differ by at most 2 cards.
   */
  printWaitMs: 3000,
  /** SCAN-150 to SCAN-158 (H-1600, *default, proposed*): the countdown's light scan, the light check of a held card, and the pile. */
  held: {
    /** SCAN-158 (a): the first read of the countdown, this long after the add; then one at a time, a new one this often. */
    firstMs: 300,
    /** The held card's checks: one this often for `slowAfterMs`, then one every `slowMs`, as long as it is held. */
    everyMs: 1000,
    slowAfterMs: 10_000,
    slowMs: 3000,
    /** Tiles changed from the held card's picture that bring the next check forward. */
    stirTiles: 2,
    /** At most so many moves in `movesMs` start the reads again at once; the next one waits (it is never dropped). */
    movesMax: 4,
    movesMs: 6000,
    /** The last cards whose code counts only with their own name. */
    pile: 12,
    /** A pile card's code, or another print of the last card, read surely this many times with no name: the app asks. */
    codeReads: 3,
    /** After movement the reads start once the picture stood still for this long (2 checks at 15 frames a second, 1 at 3). */
    stillMs: 120,
    /** They start this long after it at the latest. */
    settleMs: 1000,
  },
  /** SCAN-152, SCAN-155: a name alone, or a lower card's code alone, asks (the picker) only after this long without a lock. */
  namePickerMs: 6000,
  /** SCAN-150: a read that takes longer counts as one that found nothing. */
  readTimeoutMs: 8000,
  /** SCAN-052 (c): a partial code opens the picker after this long. */
  partialPickerMs: 2500,
  /** SCAN-024, SCAN-051: name similarity as evidence / as a strong name / as a picker option. */
  nameEvidence: 0.7,
  nameStrong: 0.8,
  nameOption: 0.6,
  /** SCAN-186 (c): a name that also fits the last card counts for another one only when it fits that one better by this. */
  nameLead: 0.1,
  /** SCAN-156: soft frames that show no card, for this long: it was taken away. */
  softGapMs: 800,
  /** SCAN-028 (H-1272): how long after the guide box moved nothing counts as the card gone. */
  layoutSettleMs: 1500,
  /** A move of the guide box smaller than this share of its height is no change. */
  guideSlack: 0.01,
  /** SCAN-051: options besides the best guess, and the close codes kept for it. */
  pickerMaxOptions: 9,
  pickerCodeCandidates: 5,
  /** SCAN-041: one short buzz. */
  vibrateMs: 80,
  /** SCAN-042: two soft sine notes, about 0.2 s, modest gain. */
  /**
   * SCAN-042 (RJ 2026-12-11: "do the bright triad for a fully successfull scan, and the planned one already for one that
   * we don't know fully so the user has to select a possible card"): `confirmed` = C6, E6, G6 at 0, 70 and 140 ms;
   * `choose` = the two-note 880 Hz then 1320 Hz. Each note: a 10 ms attack and an exponential decay, gain 0.1.
   */
  chime: {
    gain: 0.1,
    attackMs: 10,
    confirmed: [
      { hz: 1047, atMs: 0, durMs: 110 },
      { hz: 1319, atMs: 70, durMs: 110 },
      { hz: 1568, atMs: 140, durMs: 120 },
    ],
    choose: [
      { hz: 880, atMs: 0, durMs: 120 },
      { hz: 1320, atMs: 90, durMs: 130 },
    ],
  },
  /** SCAN-183 (H-1900, *default, proposed*): the closer look for a star ends this long after the decision to add, at the latest. */
  starLookMs: 1500,
  /**
   * SCAN-183 (b) (H-1900): how the look tells a star (`star-look.ts`). Lengths are in digit heights. The spot is the code's line and
   * `pad` around it, `scale` times as large as the code read's band. The print's strength is what `printShare` of the spot
   * reaches, at least `minContrast` grey levels; `ink` of it is ink, a blank of `space` ends the number and the size.
   */
  starLook: {
    pad: 0.35,
    scale: 2,
    printShare: 0.06,
    minContrast: 30,
    ink: 0.45,
    space: 0.36,
    /** The slash: a full-height line of these slants, inked to this share, with nothing `clear` left of its top and right of its foot. */
    slash: { from: 0.25, to: 0.7, ink: 0.5, clear: 0.25 },
    /** How far a side may reach from the middle of the slash. */
    side: { from: 1.85, to: 2.75 },
    /** Where the last character before the slash stands, and where its foot begins (0: the top, 1: the foot). */
    beside: { from: 0.7, to: 0.4, foot: 0.72 },
    /** The number's side against the size's, and the share of the columns before the slash with ink above and at the foot. */
    star: { wider: 1.15, widest: 1.6, above: 0.5, below: 0.1 },
    none: { narrowest: 0.85, wider: 1.1 },
  },
  /**
   * SCAN-187 (H-1768): the scan ticks Promo by itself when it read the promo mark. Off until RJ accepts the rate of false ticks
   * measured on real cards with a real phone; the measurement so far is simulated.
   */
  promoTick: false as boolean,
  /** SCAN-020 binarisation: a pixel is text when 40 levels lighter (or darker) than its surroundings. */
  adaptiveC: 40,
  /** SCAN-032: two reader workers in parallel (while a new card is in the box: SCAN-110, SCAN-113). */
  workers: 2,
  /** H-1600: a read that takes longer is overdue: the spare worker takes over. */
  overdueMs: 1500,
  /**
   * SCAN-111, SCAN-132 (g) (H-1600): the picture check: the guide box as `w` x `h` grey pixels, compared in tiles of `tilePx`.
   * A tile changed when over `tileChanged` of its drawing is different (grain of `tileGrey` grey levels is none); one with more
   * than 40 % of its pixels over `blown` is under a glare and says nothing. `otherTiles` changed on `checks` checks in a row:
   * another card. Measured: a card lying still under a torch 0 tiles; the three swaps of RJ's own photos 5, 6 and 7; 70
   * simulated swaps 6 or more. A phone held in the hand always changes some: `otherTiles` counts from there (`jitterOver`
   * checks, `jitterMax` at most). `resetTiles` (SCAN-171 (d), H-1780, *default, proposed*; measured,
   * AC 189: no false reset in 60 s for a still card under a steady light, a torch and hand-held, 0 of 72 same-card swaps missed; a
   * shadow passing every 3 s does reset it): this many changed from one look to the next, or on `checks` looks from the picture of
   * the last extra copy, set its count back to 0.
   */
  picture: { w: 45, h: 63, tilePx: 9, tileChanged: 0.45, tileGrey: 8, blown: 244, otherTiles: 4, resetTiles: 2, checks: 2, lightPx: 6, jitterOver: 9, jitterMax: 6 },
  /**
   * SCAN-150, SCAN-186 (0.12.0, H-1919, *default, proposed*): the phone shook when two pictures differ in at most `tiles` tiles once one is
   * shifted by up to `x` px across and `y` px down. A tile itself tolerates about 1 px more. Simulated only, on drawn cards.
   */
  shake: { x: 2, y: 3, tiles: 0 },
  /**
   * SCAN-156 (H-1600): with no picture of the card to compare with (the guide box just moved), a soft frame with less detail
   * (`detailOf`) than this shows no card. Measured on 50 card images: out of focus by up to 48 px at least 0.46, 64 px 0.37;
   * a plain table 0.01, wood at most 0.32.
   */
  emptyBelow: 0.3,
  /**
   * SCAN-113 (0.3.0, *default, proposed*): burst, then rest. After this much sharp time without a lock the reads rest:
   * one at a time, a new one at most every `restGapMs`.
   */
  restAfterMs: 10_000,
  restGapMs: 1000,
  /** SCAN-114 (0.3.0): without `requestVideoFrameCallback` the gate looks at most this often a second. */
  gateHz: 15,
  /** H-1600 (RJ 2026-12-16, *default, proposed*): while the last card is held, the gate looks at most this often a second. */
  heldHz: 8,
  /** SCAN-114: the longest wait for a new camera frame before the loop looks again (a stalled video). */
  frameWaitMs: 250,
  /** SCAN-018 / SCAN-072 / SCAN-073 / SCAN-074 time limits. */
  readerTimeoutMs: 20_000,
  dataTimeoutMs: 20_000,
  cameraWaitMs: 10_000,
  /** SCAN-013: the tap-to-focus ring shows for about 1.2 s; single shot, then continuous again. */
  tapRingMs: 1200,
  refocusContinuousMs: 2500,
  /**
   * SCAN-020, SCAN-024 crops, as fractions of the guide box (they may reach past it). The code band: the bottom ~20 %
   * of the box plus 10 % below it, the left two-thirds. The name area: 50 to 80 % of the box's height, 3 % to 78 %
   * across (Legends' names sit lower than Units').
   */
  crops: {
    code: { x: -0.03, y: 0.78, w: 0.68, h: 0.32 },
    name: { x: 0.03, y: 0.5, w: 0.75, h: 0.3 },
  },
  /**
   * SCAN-031: the crops on an upright landscape card (a Battlefield), as fractions of that card, measured on Riot's
   * OGN-275 image: the code band is the bottom ~28 % plus 10 % past the edge, from 12 % past the left end to 60 %
   * along. The name band (H-1600, RJ 2026-12-17 "maybe loosen up the areas again there too"; *default, proposed*): the
   * name stands at 70 to 74 % of the height (OGN, UNL), from 7 % across. The band was 65 to 79 % and 4 to 64 %, so a card 6 %
   * of the guide box off to one side lost its name; now 63 to 81 % and -2 to 66 %: at least the vertical crop's margin above
   * the name (6 %) and before it (9 %). Below it has 7 %, not the vertical 20 % (that is there for Legends, whose name is
   * lower): a band to 85 % or more takes the rules box in too and found no more names.
   */
  landscapeCrops: {
    code: { x: -0.12, y: 0.72, w: 0.72, h: 0.38 },
    name: { x: -0.02, y: 0.63, w: 0.68, h: 0.18 },
  },
} as const;

export type ScanTuning = typeof SCAN_TUNING;
