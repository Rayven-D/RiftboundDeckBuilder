/**
 * SPEC-020 SCAN-017, SCAN-020 to SCAN-032 (H-1229): the continuous read loop. A typed port of the tick part of the
 * spike's `app.js` (two workers in parallel, the sharpness gate, code and name reads, the post-lock name check). The decisions are `ScanDecider`'s; this only grabs crops from the live video and reads them.
 *
 * SCAN-080: frames, crops and the binarised images live in two in-memory canvases per worker and are overwritten on
 * the next read; the text read goes to the decider and nowhere else, with the grey pixels of the code's line for the closer look
 * (SCAN-183, `star-look.ts`), for at most 5 s. Nothing is stored, sent or logged.
 *
 * 0.3.0 (H-1561): the loop looks once per new camera frame (`requestVideoFrameCallback`, else about 15 a second, SCAN-114).
 * 0.4.1 (H-1600): it looks while reads run too, for movement and the end of the countdown. In the countdown one read runs at a
 * time, at its end a full scan starts (SCAN-158); a held card gets a light check (SCAN-150), and none runs while a decision
 * waits for the pause to end (SCAN-112); past 10 s of sharp frames with no lock, one read at a time, at most one a second
 * (SCAN-113).
 */
import { SCAN_TUNING } from './scan-tuning';
import { adaptiveBinarise, isSoft, laplacianVariance, otsuBinarise, toGray } from './image-ops';
import { DROPPED, type OcrWorker, type ReadLine, type ReadWord } from './scan-reader';
import { JobPlanner, type Job } from './scan-jobs';
import {
  ORIENTATIONS,
  bandScale,
  cropCanvasSize,
  cropRect,
  nameScale,
  stripFraction,
  type Binarisation,
  type Orientation,
  type Rect,
} from './scan-geometry';
import { cutSpot, starSign, type Spot, type StarSign } from './star-look';
import { matchNames, printingsRead, type CodeIndex, type NameIndex } from './snap';
import { snapFor, snapOnTop, type CodeRead, type Decision, type IdleStatus, type Lock, type NameRead, type PickerRequest, type ScanDecider, type StarLook } from './scan-decider';
import type { ScanPrinting } from './scan-catalog';
import { pictureOf, type Picture } from './scan-watch';

/** The whole guide box, in its own fractions. */
const WHOLE: Rect = { x: 0, y: 0, w: 1, h: 1 };

/** What the loop needs from the screen. */
export interface ScanLoopHost {
  readonly video: HTMLVideoElement;
  /** The guide box in the stream's pixels (SCAN-012), or null while it can't be measured. */
  guide(): Rect | null;
  /** SCAN-017, SCAN-115, SCAN-126: the page is hidden, something is over the view, or scanning is paused: no read, no grab. */
  hidden(): boolean;
  status(status: IdleStatus): void;
  lock(lock: Lock): void;
  picker(request: PickerRequest): void;
  /** SCAN-186 (b) (H-1853): the card just added is `to`, not `from`: one copy moves. */
  corrected?(from: ScanPrinting, to: ScanPrinting): void;
  /**
   * SCAN-027 / SCAN-042: the name check after `lock` ended; `asked` = it opens the picker; `reads`: what it read. Called
   * once per checked lock, unless scanning was paused before it ended (`halt`: the check is dropped).
   */
  nameChecked(lock: Lock, asked: boolean, reads: readonly NameRead[]): void;
  /** SCAN-030: the pause just ended ("Next card"). */
  nextCard(): void;
  /** SCAN-168 (H-1780): the 2 s of the same-card message are over: one more copy of the card in view. */
  extraCopy?(): void;
  /** SCAN-112 (h): the card is on the list already. */
  listed?(printingId: string): boolean;
}

interface Slot {
  readonly ocr: OcrWorker;
  readonly canvas: HTMLCanvasElement;
  busy: boolean;
  /** The `epoch` its read was started in; null: a name check, which always counts. */
  epoch: number | null;
  /** When it got busy. */
  since: number;
}

type Attempt = { readonly kind: 'code'; readonly read: CodeRead; readonly frameAt: number } | { readonly kind: 'name'; readonly read: NameRead };

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/**
 * SCAN-114: resolves on the video's next new frame (`requestVideoFrameCallback`, or after `frameWaitMs` when the video
 * stalls), else after about 1/15 s.
 */
export function nextVideoFrame(video: HTMLVideoElement): Promise<void> {
  const v = video as FrameVideo;
  return new Promise<void>((resolve) => {
    if (typeof v.requestVideoFrameCallback !== 'function') {
      setTimeout(resolve, 1000 / SCAN_TUNING.gateHz);
      return;
    }
    const timer = setTimeout(() => {
      v.cancelVideoFrameCallback?.(handle);
      resolve();
    }, SCAN_TUNING.frameWaitMs);
    const handle = v.requestVideoFrameCallback(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * SCAN-114, SCAN-113 (a) (H-1563): the loop's frame pace. The gate looks at most once per camera frame, but a look never
 * waits for a frame when a new one already came while the reads ran, so the burst keeps its pre-0.3.0 speed (the next
 * reads start on the newest frame as soon as the last ones end). With `requestVideoFrameCallback` it counts the video's
 * new frames; without it, a look is at least 1/15 s after the last one.
 */
export class FramePace {
  private frames = 0;
  private seen = 0;
  private lastLook = -Infinity;
  private watching = false;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly now: () => number,
    private readonly live: () => boolean,
  ) {}

  private get rvfc(): boolean {
    return typeof (this.video as FrameVideo).requestVideoFrameCallback === 'function';
  }

  /** Starts counting the video's frames (once per loop run; stops when the run ends). */
  start(): void {
    if (!this.rvfc || this.watching) return;
    this.watching = true;
    const v = this.video as FrameVideo;
    const step = () => {
      if (!this.live()) {
        this.watching = false;
        return;
      }
      this.frames++;
      v.requestVideoFrameCallback!(step);
    };
    v.requestVideoFrameCallback!(step);
  }

  /** The gate grabbed the current frame now. */
  looked(): void {
    this.seen = this.frames;
    this.lastLook = this.now();
  }

  /**
   * Resolves when the loop may look again: at once if a newer frame than the last look is here, else on the next one. `hz`: at
   * most so many looks a second (a held card, RJ 2026-12-16: the work must not grow with the camera's frame rate).
   */
  async next(hz = 0): Promise<void> {
    const gap = hz ? 1000 / hz - (this.now() - this.lastLook) : 0;
    if (gap > 0) await sleep(gap);
    if (this.rvfc) {
      if (this.frames > this.seen) {
        this.seen = this.frames;
        return;
      }
      await nextVideoFrame(this.video);
      this.seen = this.frames;
      return;
    }
    const wait = 1000 / SCAN_TUNING.gateHz - (this.now() - this.lastLook);
    if (wait > 0) await sleep(wait);
    this.lastLook = this.now();
  }
}

/**
 * Draws a region of the source onto `canvas`, turned upright by `angle` and scaled, then binarises it ('adapt': local
 * threshold; 'otsu' / 'flip': global threshold and its other polarity). Returns the grey pixels it was made from.
 */
export function preprocess(
  source: CanvasImageSource,
  r: Rect,
  canvas: HTMLCanvasElement,
  opts: { angle: number; scale: number; bin: Binarisation; textPx: number },
  /** A copy of the video around `r` from `cutOut`: drawn from instead of `source`, the same way. */
  cut: Cut | null = null,
): Spot | null {
  const { s, w, h } = cropCanvasSize(r, opts.angle, opts.scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(opts.angle);
  const dw = r.w * s;
  const dh = r.h * s;
  if (cut) ctx.drawImage(cut.image, r.x - cut.x, r.y - cut.y, r.w, r.h, -dw / 2, -dh / 2, dw, dh);
  else ctx.drawImage(source, r.x, r.y, r.w, r.h, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  const img = ctx.getImageData(0, 0, w, h);
  const { gray, hist } = toGray(img.data, w, h);
  if (opts.bin === 'adapt') adaptiveBinarise(gray, w, h, Math.max(4, Math.round(opts.textPx * 0.9)), img.data);
  else otsuBinarise(gray, hist, img.data, opts.bin === 'flip');
  ctx.putImageData(img, 0, 0);
  return { gray, w, h };
}

/** A copy of part of the video: `image` holds the video's pixels from (`x`, `y`) on, unscaled. */
export interface Cut {
  readonly image: ImageBitmap;
  readonly x: number;
  readonly y: number;
}

/**
 * H-1600 (RJ's readout, 2026-12-17: on the phone a copy drawn from the video took 64 to 124 ms of the main thread, this one 1
 * to 5 ms plus a wait off it): the whole pixels around `r` copied out of the video by the browser, unscaled, so a drawing from
 * the copy gives the same pixels as one from the video (a copy scaled by the browser came out up to 5 times sharper, which
 * would shift SCAN-029). Only the <video> is copied. Null where the browser can't (too old, or it fails): the caller draws from the video.
 */
export async function cutOut(source: CanvasImageSource, r: Rect): Promise<Cut | null> {
  if (typeof createImageBitmap !== 'function' || typeof HTMLVideoElement === 'undefined' || !(source instanceof HTMLVideoElement)) return null;
  const x = Math.max(0, Math.floor(r.x));
  const y = Math.max(0, Math.floor(r.y));
  const w = Math.min(source.videoWidth, Math.ceil(r.x + r.w)) - x;
  const h = Math.min(source.videoHeight, Math.ceil(r.y + r.h)) - y;
  if (w < 1 || h < 1) return null;
  try {
    return { image: await createImageBitmap(source, x, y, w, h), x, y };
  } catch {
    return null;
  }
}

/** The part of the video one look copies (the guide box and the code band together), and its size in the copy (`k`: the scale). */
export function lookArea(box: Rect, band: Rect): { readonly r: Rect; readonly w: number; readonly h: number; readonly k: number } {
  const k = SCAN_TUNING.sharpnessSamplePx / Math.max(1, Math.min(band.w, band.h));
  const x = Math.min(box.x, band.x);
  const y = Math.min(box.y, band.y);
  const w = Math.max(8, Math.round((Math.max(box.x + box.w, band.x + band.w) - x) * k));
  const h = Math.max(8, Math.round((Math.max(box.y + box.h, band.y + band.h) - y) * k));
  return { r: { x, y, w: w / k, h: h / k }, w, h, k };
}

/** One look at a frame: how sharp the code band is (SCAN-029), and the picture of the guide box (SCAN-111, SCAN-132 (g)). */
export interface Look {
  readonly sharp: number;
  readonly pic: Picture;
}

/**
 * SCAN-114 (H-1600): the gate's only grab of a frame: the guide box `box` and the code band `band` together, scaled so the
 * band's short side is 64 px; both are then cut from those pixels. A canvas made for reading back copies the whole camera frame
 * to memory for each grab (3.7 million pixels on a phone); this one stays on the graphics chip, so only the small copy comes back.
 */
export function lookAt(source: CanvasImageSource, box: Rect, band: Rect, canvas: HTMLCanvasElement, copy: Cut | null = null): Look | null {
  const { r: area, w, h, k } = lookArea(box, band);
  const { x, y } = area;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'medium';
  if (copy) ctx.drawImage(copy.image, x - copy.x, y - copy.y, w / k, h / k, 0, 0, w, h);
  else ctx.drawImage(source, x, y, w / k, h / k, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const cut = (r: Rect): Rect => ({ x: (r.x - x) * k, y: (r.y - y) * k, w: r.w * k, h: r.h * k });
  const b = cut(band);
  const [bw, bh] = [Math.min(w, Math.max(8, Math.round(b.w))), Math.min(h, Math.max(8, Math.round(b.h)))];
  const [bx, by] = [Math.min(w - bw, Math.round(b.x)), Math.min(h - bh, Math.round(b.y))];
  const strip = new Uint8ClampedArray(bw * bh * 4);
  for (let i = 0; i < bh; i++) strip.set(data.subarray(((by + i) * w + bx) * 4, ((by + i) * w + bx + bw) * 4), i * bw * 4);
  return { sharp: laplacianVariance(strip, bw, bh), pic: pictureOf(data, w, h, cut(box)) };
}

export class ScanLoop {
  private running = false;
  /** A loop left waiting on a frame from before a stop never runs on beside the new one. */
  private gen = 0;
  /** SCAN-114: the frame pace of the running loop. */
  private pace: FramePace | null = null;
  private readonly slots: Slot[];
  private readonly planner = new JobPlanner();
  /** How long the last reads took. */
  private took: number[] = [];
  /** The last read that found a full code. */
  private lastCode: Job | null = null;
  /** Goes up when running reads no longer count (`dropReads`). */
  private epoch = 0;
  /** SCAN-132 (b), SCAN-126 (a): the epoch of the last "Scan anyway" or pause; a read from before it is no late read either (`forgetReads`). */
  private lateFrom = 0;
  /** SCAN-126 (b), SCAN-131: goes up when the name checks still running are dropped (`halt`). */
  private checks = 0;
  /** H-1690 (SCAN-121 (a), SCAN-126, AC 90; SCAN-027, AC 113): goes up at a pause and at a lock (`stillWanted`). */
  private cancels = 0;
  /** SCAN-028 (H-1272): the guide box the reads are made in, to see it move. */
  private guide: Rect | null = null;
  private readonly lookCanvas: HTMLCanvasElement;
  private readonly nameCanvas: HTMLCanvasElement;
  /** H-1563: the same name snapshot with the global (Otsu) threshold, read when the first finds no confirming name. */
  private readonly nameCanvasOtsu: HTMLCanvasElement;

  constructor(
    private readonly host: ScanLoopHost,
    workers: readonly OcrWorker[],
    private readonly decider: ScanDecider,
    private readonly index: CodeIndex,
    private readonly names: NameIndex,
    private readonly now: () => number = () => performance.now(),
  ) {
    const doc = host.video.ownerDocument;
    this.slots = workers.map((ocr) => ({ ocr, canvas: doc.createElement('canvas'), busy: false, epoch: null, since: 0 }));
    this.lookCanvas = doc.createElement('canvas');
    this.nameCanvas = doc.createElement('canvas');
    this.nameCanvasOtsu = doc.createElement('canvas');
  }

  /** SCAN-032: the number of reader workers (2). */
  get workerCount(): number {
    return this.slots.length;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    void this.run(++this.gen);
  }

  stop(): void {
    this.running = false;
    this.gen++;
  }

  private live(gen: number): boolean {
    return this.running && gen === this.gen;
  }

  /** A read running now does not count (the card changed); a sure one may still add its card (SCAN-112 (h)). */
  dropReads(): void {
    this.epoch++;
  }

  /**
   * SCAN-132 (b) (H-1757): "Scan anyway": a read running now never counts. The press forgets the last card, so as a late read it
   * would add the card the user turned down.
   */
  forgetReads(): void {
    this.dropReads();
    this.lateFrom = this.epoch;
  }

  /** SCAN-126 (a): scanning was paused: reads in flight, also as late reads (H-1758), and name checks still running count for nothing. */
  halt(): void {
    this.forgetReads();
    this.checks++;
    this.cancels++;
  }

  /**
   * SCAN-028 (H-1272): the guide box changed size or place in the picture, whatever moved it (the window, a
   * turned phone; never the card list, SCAN-157): reads made before do not count, and for a moment nothing counts as the card leaving.
   */
  private watchGuide(g: Rect): void {
    const was = this.guide;
    const slack = g.h * SCAN_TUNING.guideSlack;
    if (was && Math.max(Math.abs(g.x - was.x), Math.abs(g.y - was.y), Math.abs(g.w - was.w), Math.abs(g.h - was.h)) <= slack) return;
    this.guide = g;
    if (!was) return;
    this.dropReads();
    this.decider.guideMoved(this.now());
    // SCAN-170 (d): the same-card message goes with it.
    this.emit({ kind: 'idle', status: this.decider.heldStatus(this.now()) }, g);
  }

  private async run(gen: number): Promise<void> {
    const video = this.host.video;
    this.pace = new FramePace(video, this.now, () => this.live(gen));
    const pace = this.pace;
    pace.start();
    while (this.live(gen)) {
      const d = this.decider;
      if (this.host.hidden() || d.phase === 'warming' || d.phase === 'picker' || video.readyState < 2 || !video.videoWidth) {
        // SCAN-115: nothing is read or grabbed; a decision waiting for the pause is dropped (SCAN-112 (d)).
        if (d.phase !== 'warming') d.interrupted(this.now());
        await sleep(100);
        continue;
      }
      const g = this.host.guide();
      if (!g || g.w < 8 || g.h < 8) {
        await sleep(100);
        continue;
      }
      this.watchGuide(g);
      if (d.endPauseIfDue(this.now())) {
        // SCAN-112 (c): a lock or picker reached in the pause fires now, all at once.
        const fired = d.takeFired();
        if (fired) this.emit(fired, g);
        else this.host.nextCard();
        // SCAN-183 (f): its look goes on past zero.
        if (d.looking) this.host.status(d.heldStatus(this.now()));
      }
      try {
        await this.tick(g);
      } catch {
        await sleep(500);
      }
      // While a card is held, or every reader is busy (H-1600, *default, proposed*, not RJ's decision yet): at most `heldHz` looks
      // a second. Looks go on while reads run, so a card laid meanwhile is seen and reads of the old frame are dropped.
      if (this.live(gen)) await pace.next(this.decider.isHeld || this.allBusy() ? SCAN_TUNING.heldHz : 0);
    }
  }

  private emit(decision: Decision, g: Rect): void {
    if (!this.running) return;
    if (decision.kind === 'idle') this.host.status(decision.status);
    else if (decision.kind === 'picker') this.host.picker(decision.picker);
    else if (decision.kind === 'corrected') this.host.corrected?.(decision.from, decision.to);
    else if (decision.kind === 'look') {
      // Reads still running are of the card being looked at.
      this.dropReads();
      this.host.status(this.decider.heldStatus(this.now()));
      void this.lookAgain(decision.look, g);
    }
    else {
      // The name check reads a snapshot of this frame, taken now (SCAN-027).
      const snapshot = decision.lock.nameCheck ? this.snapshotName(g, decision.lock.orient) : false;
      // Reads still running are of the card just added; not when that one is covered: they are of the card on top.
      if (!decision.lock.covered) {
        this.dropReads();
        this.cancels++;
        this.planner.added(this.lastCode?.o === decision.lock.orient ? this.lastCode : null);
      }
      this.host.lock(decision.lock);
      if (snapshot) void this.checkName(decision.lock);
      else if (decision.lock.nameCheck) this.host.nameChecked(decision.lock, false, []);
    }
  }

  /**
   * One look at the current frame: the gate, the picture check (SCAN-111, SCAN-150), then the reads the pace allows (SCAN-113,
   * SCAN-158). The reads run beside the loop: a phone's read takes 1.4 s, and a card laid or a countdown ending meanwhile must
   * be seen at once.
   */
  private async tick(g: Rect): Promise<void> {
    const video = this.host.video;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const d = this.decider;
    const now = this.now();
    if (!d.needsPicture()) return;
    const pref = d.preferredOrientation();
    const [box, band] = [cropRect(g, WHOLE, vw, vh), cropRect(g, stripFraction(pref, 'code'), vw, vh)];
    const cut = await cutOut(video, lookArea(box, band).r);
    // H-1690: paused, covered or hidden while the copy was cut out: no grab and no reads (SCAN-115, SCAN-121 (a), AC 90).
    if (this.host.hidden() || !this.running) return cut?.image.close();
    const seen = lookAt(video, box, band, this.lookCanvas, cut);
    cut?.image.close();
    this.pace?.looked();
    const pic = seen?.pic ?? null;
    if (!seen || isSoft(seen.sharp)) return this.emit(d.handle({ soft: true, pic }, now), g);
    if (pic && d.picture(pic, now)) {
      this.dropReads();
      this.planner.reset();
      // SCAN-183 (g): it moved during a look: the print decided on is added first.
      const fired = d.takeFired();
      if (fired) return this.emit(fired, g);
      // SCAN-154: the notice goes with the card, not with the next read.
      this.emit({ kind: 'idle', status: d.heldStatus(now) }, g);
    }
    if (d.extraDue(now)) {
      // SCAN-168, SCAN-170 (a): only after this look, which shows that nothing moved. Reads still running count for nothing.
      this.dropReads();
      this.cancels++;
      this.planner.reset();
      this.host.extraCopy?.();
      return;
    }
    const free = this.freeSlots(now);
    if (d.isHeld || d.isPending || d.looking) {
      d.pace.pause();
      this.emit({ kind: 'idle', status: d.heldStatus(now) }, g);
      if (free.length && d.checkDue(now)) void this.check(free[0], g, pic);
      return;
    }
    if (d.phase === 'scanning' && d.readsAllowed()) d.pace.sharp(now);
    else d.pace.pause();
    const overdue = this.overdueMs();
    const counting = this.slots.filter((s) => this.blocks(s, now, overdue) && (s.epoch === null || s.epoch === this.epoch)).length;
    const n = d.readSlots(now, free.length, counting);
    if (!n) return;
    d.readStarted(now);
    for (const [i, job] of this.planner.next(n, pref, d.seen()).entries()) void this.readCard(job, free[i], g, pic);
  }

  /** One read of a card not known yet; it is decided on when it ends, unless it counts for nothing by then. */
  private async readCard(job: Job, slot: Slot, g: Rect, pic: Picture | null): Promise<void> {
    const epoch = this.epoch;
    try {
      const a = await this.runOn(slot, (s) => this.read(job, s, g, pic));
      if (!this.counts(epoch)) {
        // SCAN-112 (h) (0.4.2, RJ Q56): a sure read of a frame from before the picture changed still adds its card.
        if (a.kind === 'code' && epoch >= this.lateFrom && this.running && !this.host.hidden() && !(a.read.snap.printing && this.host.listed?.(a.read.snap.printing.printingId))) {
          const late = this.decider.lateRead(a.read, this.now(), a.frameAt, pic);
          if (late) this.emit(late, g);
        }
        return;
      }
      if (this.readLast(a)) this.planner.found(job);
      this.decided(this.decider.handle({ code: a.kind === 'code' ? a.read : undefined, codes: [] }, this.now()), pic, g);
    } catch {
      // A failed or stuck read found nothing.
    }
  }

  /** The reads started in `epoch` still count (SCAN-050, SCAN-106: not under a sheet or a menu that opened meanwhile). */
  private counts(epoch: number): boolean {
    if (!this.running || this.host.hidden()) return false;
    const guide = this.host.guide();
    if (guide) this.watchGuide(guide);
    return epoch === this.epoch;
  }

  /** This read found the last card: its checks read it the same way (SCAN-150). */
  private readLast(a: Attempt): boolean {
    if (a.kind === 'name') return !!a.read.matches[0] && this.decider.isLastName(a.read.matches[0].card.name);
    return !a.read.snap.partial && printingsRead(a.read.snap).some(this.decider.isLast);
  }

  /** SCAN-150: the light check of the held card, on one worker. */
  private async check(slot: Slot, g: Rect, pic: Picture | null): Promise<void> {
    const d = this.decider;
    const kind = d.nextCheck();
    d.checkStarted(this.now(), kind);
    const epoch = this.epoch;
    const job = this.planner.check(kind, d.lastOrient);
    try {
      const a = await this.runOn(slot, (s) => this.read(job, s, g, pic));
      if (!this.counts(epoch)) return;
      this.decided(d.handle({ code: a.kind === 'code' ? a.read : undefined, codes: [] }, this.now()), pic, g);
    } catch {
      // A failed or stuck read found nothing.
    } finally {
      if (this.running && epoch === this.epoch && d.isHeld) {
        d.checkDone(this.now());
        // SCAN-154: it was not found: the notice goes at once, and the full scan starts.
        if (!d.isHeld) {
          this.planner.reset();
          this.emit({ kind: 'idle', status: d.heldStatus(this.now()) }, g);
        }
      }
    }
  }

  /**
   * SCAN-183 (b): the look at the read's own frame could not tell: the code is read once more, on a new frame in the other filter,
   * and that read's text and spot tell; no answer by `look.until`, or none that is sure, is "no star" (RJ Q79).
   */
  private async lookAgain(look: StarLook, g: Rect): Promise<void> {
    const d = this.decider;
    const found = await Promise.race([this.secondLook(look, g).catch(() => false), sleep(Math.max(0, look.until - this.now())).then(() => false)]);
    if (!this.running || d.looking !== look) return;
    if (this.host.hidden()) return d.interrupted(this.now()); // SCAN-183 (h)
    this.emit(d.looked(found, this.now()), g);
  }

  private async secondLook(look: StarLook, g: Rect): Promise<boolean> {
    const d = this.decider;
    const epoch = this.epoch;
    const wanted = () => d.looking === look;
    const slot = await this.acquire(wanted);
    if (!slot) return false;
    try {
      const { orient: o, bin } = look.read;
      const a = await this.readBand(slot, g, o, bin === 'adapt' ? 'otsu' : 'adapt');
      return a.kind === 'code' && wanted() && this.counts(epoch) && d.showsStar(a.read, this.now());
    } finally {
      slot.busy = false;
    }
  }

  /** What reads of the frame `pic` shows led to. */
  private decided(decision: Decision, pic: Picture | null, g: Rect): void {
    this.decider.readFrom(pic);
    this.emit(decision, g);
  }

  private runOn<T>(slot: Slot, job: (slot: Slot) => Promise<T>): Promise<T> {
    slot.busy = true;
    slot.epoch = this.epoch;
    const from = (slot.since = this.now());
    const run = job(slot).finally(() => {
      slot.busy = false;
      this.took = [...this.took, this.now() - from].slice(-9);
    });
    // SCAN-150: a read that never ends must not hold the loop up; its worker stays busy until it does end.
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('read timeout')), SCAN_TUNING.readTimeoutMs);
      run.then(resolve, reject).finally(() => clearTimeout(timer));
    });
  }

  /** A read's crop of the current frame, cut out by the browser where it can (`cutOut`). */
  private async prepare(rect: Rect, canvas: HTMLCanvasElement, opts: { angle: number; scale: number; bin: Binarisation; textPx: number }, go: () => boolean): Promise<Spot | null> {
    const video = this.host.video;
    const cut = await cutOut(video, rect);
    if (!go()) {
      cut?.image.close();
      throw new Error(DROPPED);
    }
    const gray = preprocess(video, rect, canvas, opts, cut);
    cut?.image.close();
    return gray;
  }

  /**
   * H-1690: a read is made only if no pause or lock came since it began (it would count for nothing), asked after its crop is
   * cut out and again once its worker is set for it, both of which wait: a pause means no reader call at all (SCAN-121 (a),
   * AC 90), and after a lock only its name check reads (AC 113).
   */
  private stillWanted(): () => boolean {
    const cancels = this.cancels;
    return () => cancels === this.cancels && this.running && !this.host.hidden();
  }

  private read(job: Job, slot: Slot, g: Rect, pic: Picture | null): Promise<Attempt> {
    return job.kind === 'name' ? this.readName(slot, g, job.o, job.bin, pic) : this.readBand(slot, g, job.o, job.bin);
  }

  private async readBand(slot: Slot, g: Rect, o: Orientation, bin: Binarisation): Promise<Attempt> {
    const video = this.host.video;
    const rect = cropRect(g, stripFraction(o, 'code'), video.videoWidth, video.videoHeight);
    const frameAt = this.now();
    const go = this.stillWanted();
    const gray = await this.prepare(rect, slot.canvas, { angle: ORIENTATIONS[o].angle, scale: bandScale(g), bin, textPx: SCAN_TUNING.codeTextPx }, go);
    const code = await slot.ocr.readCode(slot.canvas, go);
    const snap = snapOnTop(code.text, o, this.index, this.decider.inPile, this.decider.isLast);
    const found = printingsRead(snap)[0] ?? snap.star?.plain;
    const hit = !!found && !snap.partial;
    if (hit) this.lastCode = { kind: 'band', o, bin };
    const words = found ? this.codeWords(o, code.lines, found.printingId) : [];
    const confidence = hit && words.length ? words.reduce((s, x) => s + (x.confidence ?? 0), 0) / words.length : code.confidence;
    const look = this.lookIn(gray, words);
    const read: CodeRead = { orient: o, snap, confidence, raw: code.text, bin, ...(look && { look }) };
    this.decider.noteCode(read, this.now(), frameAt);
    return { kind: 'code', read, frameAt };
  }

  private async readName(slot: Slot, g: Rect, o: Orientation, bin: Binarisation, pic: Picture | null): Promise<Attempt> {
    const video = this.host.video;
    const rect = cropRect(g, stripFraction(o, 'name'), video.videoWidth, video.videoHeight);
    const frameAt = this.now();
    const go = this.stillWanted();
    await this.prepare(rect, slot.canvas, { angle: ORIENTATIONS[o].angle, scale: nameScale(g), bin, textPx: SCAN_TUNING.nameTextPx }, go);
    const name = await slot.ocr.readName(slot.canvas, go);
    const matches = matchNames(name.text, this.names);
    const read: NameRead = { matches, text: name.text, orient: o };
    this.decider.noteName(read, this.now(), frameAt, pic);
    return { kind: 'name', read };
  }

  /** SCAN-183 (b): the closer look at the number of these words, made when it is asked for, once; undefined: no place to look at. */
  private lookIn(gray: Spot | null, words: readonly ReadWord[]): (() => StarSign) | undefined {
    const boxes = words.flatMap((w) => (w.box && /\d/.test(w.text) ? [w.box] : []));
    if (!gray || !boxes.length) return undefined;
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    const box = { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
    const spot = cutSpot(gray.gray, gray.w, gray.h, box);
    if (!spot) return undefined;
    let sign: StarSign | null = null;
    return () => (sign ??= starSign(spot));
  }

  /** SCAN-021: the words that make up the snapped code (a whole line, or 1 to 3 words in a row), whose mean confidence counts. */
  private codeWords(o: Orientation, lines: readonly ReadLine[], want: string): readonly ReadWord[] {
    const ok = (text: string) => {
      const s = snapFor(text, o, this.index);
      return (printingsRead(s)[0] ?? s.star?.plain)?.printingId === want;
    };
    let group = lines.find((l) => l.words.length <= 4 && ok(l.text))?.words;
    const ws = lines.flatMap((l) => l.words);
    for (let i = 0; !group && i < ws.length; i++) {
      for (const [a, b] of [
        [i, i],
        [i - 1, i],
        [i, i + 1],
        [i - 1, i + 1],
      ]) {
        if (a < 0 || b >= ws.length) continue;
        if (ok(ws.slice(a, b + 1).map((x) => x.text).join(' '))) {
          group = ws.slice(a, b + 1);
          break;
        }
      }
    }
    return group ?? [];
  }

  /** SCAN-027: the name area of the locked frame, copied before the pause lets the card move. */
  private snapshotName(g: Rect, o: Orientation): boolean {
    const video = this.host.video;
    try {
      const rect = cropRect(g, stripFraction(o, 'name'), video.videoWidth, video.videoHeight);
      preprocess(video, rect, this.nameCanvas, { angle: ORIENTATIONS[o].angle, scale: nameScale(g), bin: 'adapt', textPx: SCAN_TUNING.nameTextPx });
      preprocess(video, rect, this.nameCanvasOtsu, { angle: ORIENTATIONS[o].angle, scale: nameScale(g), bin: 'otsu', textPx: SCAN_TUNING.nameTextPx });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * SCAN-027: the name check on the snapshot of the lock's frame. H-1563: when the local threshold's copy finds no name
   * that confirms the lock, the same frame's Otsu copy is read too (the two binarisations of SCAN-020, as the code band
   * takes them in turn); either read confirms. 0.4.0 (RJ Q25): a confident exact code too, since a clearly different name
   * questions it now. Dropped when scanning is paused meanwhile (SCAN-126, SCAN-131).
   */
  private async checkName(lock: Lock): Promise<void> {
    const checks = this.checks;
    const wanted = () => this.running && checks === this.checks;
    const slot = await this.acquire();
    const reads: NameRead[] = [];
    if (slot) {
      try {
        const readOf = (canvas: HTMLCanvasElement) =>
          slot.ocr
            .readName(canvas)
            .then((r): NameRead => ({ text: r.text, matches: matchNames(r.text, this.names) }))
            .catch(() => null);
        for (const bin of ['adapt', 'otsu'] as const) {
          if (!wanted()) break;
          const read = await readOf(bin === 'adapt' ? this.nameCanvas : this.nameCanvasOtsu);
          if (!read) continue;
          reads.push(read);
          if (this.decider.nameConfirms(lock, read)) {
            // SCAN-150: the held card's own checks read its name the same way.
            if (this.decider.isLast(lock.printing)) this.planner.found({ kind: 'name', o: lock.orient, bin });
            break;
          }
        }
      } finally {
        slot.busy = false;
      }
    }
    if (!wanted()) return;
    const request = this.decider.checkName(lock, reads);
    // The sound first: the picker's own two-note plays when it opens (SCAN-042 (b)).
    this.host.nameChecked(lock, request !== null, reads);
    if (request) this.host.picker(request);
  }

  /**
   * SCAN-032, SCAN-159 (H-1600): the workers a read may start on: two at a time, but one that is overdue does not count, so a read
   * that takes seconds never holds up the others: the spare worker takes its place. It can't be stopped; if it ends while the
   * same picture is there, its answer still counts.
   */
  private freeSlots(now: number): Slot[] {
    const overdue = this.overdueMs();
    const busy = this.slots.filter((s) => this.blocks(s, now, overdue)).length;
    return this.slots.filter((s) => !s.busy).slice(0, Math.max(0, SCAN_TUNING.workers - busy));
  }

  /** Every reader is running a read (the spare included, once it is loaded). */
  private allBusy(): boolean {
    return this.slots.every((s) => s.busy);
  }

  /** A name check (no epoch) may hold up the countdown's light scan, never the full scan of its last second or after it. */
  private blocks(s: Slot, now: number, overdue: number): boolean {
    const light = this.decider.phase === 'paused' && this.decider.pauseLeft(now) > SCAN_TUNING.earlyScanMs;
    return s.busy && now - s.since < overdue && (s.epoch !== null || light);
  }

  /** A read is overdue after 1.5 s, or 2.5 times what one usually takes on this phone. */
  private overdueMs(): number {
    const usual = [...this.took].sort((a, b) => a - b)[this.took.length >> 1] ?? 0;
    return Math.max(SCAN_TUNING.overdueMs, usual * 2.5);
  }

  /** The spare worker is ready. */
  addWorker(ocr: OcrWorker): void {
    this.slots.push({ ocr, canvas: this.host.video.ownerDocument.createElement('canvas'), busy: false, epoch: null, since: 0 });
  }

  private async acquire(wanted: () => boolean = () => true): Promise<Slot | null> {
    while (this.running && wanted()) {
      const s = this.slots.find((x) => !x.busy);
      if (s) {
        s.busy = true;
        s.epoch = null;
        s.since = this.now();
        return s;
      }
      await sleep(15);
    }
    return null;
  }
}
