/**
 * SPEC-020 SCAN-017, SCAN-020 to SCAN-032 (H-1229): the continuous read loop. A typed port of the tick part of the
 * spike's `app.js` (two workers in parallel, the sharpness gate, band and tracked reads, the name read, tracking, the
 * post-lock name check). The decisions are `ScanDecider`'s; this only grabs crops from the live video and reads them.
 *
 * SCAN-080: frames, crops and the binarised images live in two in-memory canvases per worker and are overwritten on
 * the next read; the text read goes to the decider and nowhere else. Nothing is stored, sent or logged.
 *
 * 0.3.0 (H-1561): the loop looks once per new camera frame (`requestVideoFrameCallback`, else about 15 a second,
 * SCAN-114) and grabs the gate's picture only when a read may start or the picture check needs it. No text read starts
 * while a card is held or a decision waits for the pause to end (SCAN-110, SCAN-112); past 10 s of sharp frames with
 * no lock, one read at a time, at most one a second (SCAN-113).
 */
import { SCAN_TUNING } from './scan-tuning';
import { adaptiveBinarise, isSoft, laplacianVariance, otsuBinarise, toGray } from './image-ops';
import type { OcrWorker, ReadLine } from './scan-reader';
import { JobPlanner, type Job } from './scan-jobs';
import {
  ORIENTATIONS,
  bandScale,
  canvasBoxToStream,
  cropCanvasSize,
  cropRect,
  nameScale,
  stripFraction,
  tightFraction,
  type Binarisation,
  type CropInfo,
  type Orientation,
  type Rect,
  type Tracked,
} from './scan-geometry';
import { matchNames, type CodeIndex, type NameIndex } from './snap';
import { snapFor, type CodeRead, type Decision, type IdleStatus, type Lock, type NameRead, type PickerRequest, type ScanDecider } from './scan-decider';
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
  /**
   * SCAN-027 / SCAN-042: the name check after `lock` ended; `asked` = it opens the picker; `reads`: what it read. Called
   * once per checked lock, unless scanning was paused before it ended (`halt`: the check is dropped).
   */
  nameChecked(lock: Lock, asked: boolean, reads: readonly NameRead[]): void;
  /** SCAN-030: the pause just ended ("Next card"). */
  nextCard(): void;
}

interface Slot {
  readonly ocr: OcrWorker;
  readonly canvas: HTMLCanvasElement;
  busy: boolean;
}

type Attempt =
  | { readonly kind: 'code'; readonly read: CodeRead; readonly hit: boolean }
  | { readonly kind: 'name'; readonly read: NameRead; readonly hit: boolean };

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

  /** Resolves when the loop may look again: at once if a newer frame than the last look is here, else on the next one. */
  async next(): Promise<void> {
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
 * threshold; 'otsu' / 'flip': global threshold and its other polarity). Returns how it was drawn (to map boxes back).
 */
export function preprocess(source: CanvasImageSource, r: Rect, canvas: HTMLCanvasElement, opts: { angle: number; scale: number; bin: Binarisation; textPx: number }): CropInfo {
  const { s, w, h } = cropCanvasSize(r, opts.angle, opts.scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { s, angle: opts.angle, rect: r, w, h };
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(opts.angle);
  const dw = r.w * s;
  const dh = r.h * s;
  ctx.drawImage(source, r.x, r.y, r.w, r.h, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  const img = ctx.getImageData(0, 0, w, h);
  const { gray, hist } = toGray(img.data, w, h);
  if (opts.bin === 'adapt') adaptiveBinarise(gray, w, h, Math.max(4, Math.round(opts.textPx * 0.9)), img.data);
  else otsuBinarise(gray, hist, img.data, opts.bin === 'flip');
  ctx.putImageData(img, 0, 0);
  return { s, angle: opts.angle, rect: r, w, h };
}

/** The part `r` of a video frame, copied at `w` x `h` px; null without a canvas. */
function smallCopy(source: CanvasImageSource, r: Rect, canvas: HTMLCanvasElement, w: number, h: number): Uint8ClampedArray | null {
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
}

/** SCAN-029: the gate's grab: the code band's sharpness, measured on a copy scaled so its short side is 64 px. */
export function sharpnessOf(source: CanvasImageSource, r: Rect, canvas: HTMLCanvasElement): number {
  const k = SCAN_TUNING.sharpnessSamplePx / Math.max(1, Math.min(r.w, r.h));
  const w = Math.max(8, Math.round(r.w * k));
  const h = Math.max(8, Math.round(r.h * k));
  const data = smallCopy(source, r, canvas, w, h);
  return data ? laplacianVariance(data, w, h) : 0;
}

/** SCAN-111, SCAN-132 (g): the picture check's copy of the guide box `r`, from the frame the gate just found sharp. */
export function boxPicture(source: CanvasImageSource, r: Rect, canvas: HTMLCanvasElement): Picture | null {
  const { w, h } = SCAN_TUNING.picture;
  const data = smallCopy(source, r, canvas, w, h);
  return data && pictureOf(data, w, h);
}

export class ScanLoop {
  private running = false;
  /** A loop left waiting on a frame from before a stop never runs on beside the new one. */
  private gen = 0;
  /** SCAN-114: the frame pace of the running loop. */
  private pace: FramePace | null = null;
  private readonly slots: Slot[];
  private readonly planner = new JobPlanner();
  /** Goes up when running reads no longer count (`dropReads`). */
  private epoch = 0;
  /** SCAN-126 (b), SCAN-131: goes up when the name checks still running are dropped (`halt`). */
  private checks = 0;
  /** SCAN-028 (H-1272): the guide box the reads are made in, to see it move. */
  private guide: Rect | null = null;
  /** SCAN-032: where the code was last found, per orientation (guide-box fractions). */
  private tracked: Partial<Record<Orientation, Tracked>> = {};
  /** The binarisation that last found the code in each band (forgotten on a miss). */
  private bandBin: Partial<Record<Orientation, Binarisation>> = {};
  private readonly sharpCanvas: HTMLCanvasElement;
  private readonly pictureCanvas: HTMLCanvasElement;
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
    this.slots = workers.map((ocr) => ({ ocr, canvas: doc.createElement('canvas'), busy: false }));
    this.sharpCanvas = doc.createElement('canvas');
    this.pictureCanvas = doc.createElement('canvas');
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

  /** A read running now does not count (the card changed, or "Scan anyway", SCAN-132). */
  dropReads(): void {
    this.epoch++;
  }

  /** SCAN-126: scanning was paused: reads in flight and name checks still running count for nothing. */
  halt(): void {
    this.dropReads();
    this.checks++;
  }

  /** A new camera or a resized view means new geometry: forget where the code was. */
  resetTracking(): void {
    this.tracked = {};
    this.bandBin = {};
  }

  /**
   * SCAN-028 (H-1272): the guide box changed size or place in the picture, whatever moved it (the tray, a row, a line,
   * the window): reads made before do not count, and for a moment nothing counts as the card leaving.
   */
  private watchGuide(g: Rect): void {
    const was = this.guide;
    const slack = g.h * SCAN_TUNING.guideSlack;
    if (was && Math.max(Math.abs(g.x - was.x), Math.abs(g.y - was.y), Math.abs(g.w - was.w), Math.abs(g.h - was.h)) <= slack) return;
    this.guide = g;
    if (!was) return;
    this.dropReads();
    this.resetTracking();
    this.decider.guideMoved(this.now());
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
      }
      try {
        await this.tick(g);
      } catch {
        await sleep(500);
      }
      if (this.live(gen)) await pace.next();
    }
  }

  private emit(decision: Decision, g: Rect): void {
    if (!this.running) return;
    if (decision.kind === 'idle') this.host.status(decision.status);
    else if (decision.kind === 'picker') this.host.picker(decision.picker);
    else {
      // The name check reads a snapshot of this frame, taken now (SCAN-027).
      const snapshot = decision.lock.nameCheck ? this.snapshotName(g, decision.lock.orient) : false;
      this.host.lock(decision.lock);
      if (snapshot) void this.checkName(decision.lock);
      else if (decision.lock.nameCheck) this.host.nameChecked(decision.lock, false, []);
    }
  }

  /**
   * One look at the current frame: the gate (only when a read may start or the picture check needs it, SCAN-114), the
   * picture check (SCAN-111), then the reads the pace allows (SCAN-113), in parallel; the first hit wins.
   */
  private async tick(g: Rect): Promise<void> {
    const video = this.host.video;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const d = this.decider;
    const free = this.slots.filter((s) => !s.busy);
    const busy = this.slots.length - free.length;
    const now = this.now();
    // SCAN-114: never while both workers are busy; else only for a read that may start, or the picture check.
    if (!free.length || (!d.readSlots(now, free.length, busy) && !d.needsPicture())) return;
    const pref = d.preferredOrientation();
    const band = cropRect(g, stripFraction(pref, 'code'), vw, vh);
    const sharp = sharpnessOf(video, band, this.sharpCanvas);
    this.pace?.looked();
    if (isSoft(sharp)) {
      this.emit(d.handle({ soft: true }, now), g);
      return;
    }
    // SCAN-111, SCAN-112: another picture starts the reads; the held card back stops them. Reads running count for nothing.
    const pic = boxPicture(video, cropRect(g, WHOLE, vw, vh), this.pictureCanvas);
    if (pic && d.picture(pic, now)) this.dropReads();
    if (d.isHeld || d.isPending) {
      d.pace.pause();
      this.emit({ kind: 'idle', status: d.heldStatus() }, g);
      return;
    }
    if (!d.readsAllowed()) {
      d.pace.pause(); // SCAN-113 (c): a pause after Skip does not count towards the rest
      return;
    }
    d.pace.sharp(now);
    const n = d.readSlots(now, free.length, busy);
    if (!n) return;
    // SCAN-113 (c): resting, one read (the planner's rest turns, which alternate the filters for SCAN-022 0.3.1); else as
    // many as there are free workers.
    const rest = d.pace.resting;
    const plan = this.planner.plan({ pref, scanning: d.readsCount(), nameDue: d.nameDue(now), tracked: this.tracked, bandBin: this.bandBin, rest });
    const jobs = rest ? plan.slice(0, 1) : plan.slice(0, n);
    d.pace.started(now);
    const attempts: Attempt[] = [];
    const epoch = this.epoch;
    const hit = await firstHit(
      jobs.map((job, i) => this.runOn(free[i], (slot) => this.read(job, slot, g, pic))),
      attempts,
      (late) => {
        // SCAN-021, SCAN-022 (H-1563): a code read that lost the race to another read's hit is still a read: it is
        // decided on as the tick's own (a confident read locks; it is one of the last 3). Not once the reads were dropped.
        if (late.kind !== 'code' || !this.running || this.host.hidden() || epoch !== this.epoch) return;
        this.decided(d.handle({ code: late.read, codes: [] }, this.now()), pic, g);
      },
    );
    const after = this.host.guide();
    if (after) this.watchGuide(after);
    // A sheet or a menu opened over the view while this read ran: it does not count (SCAN-050, SCAN-106).
    if (!this.running || this.host.hidden() || epoch !== this.epoch) return;
    const codes = attempts.flatMap((a) => (a.kind === 'code' ? [a] : []));
    const chosen =
      hit?.kind === 'code'
        ? hit
        : (codes.find((a) => a.hit && a.read.orient === pref) ?? codes.find((a) => a.hit) ?? codes.find((a) => a.read.orient === pref) ?? codes[0]);
    // Evidence was noted as each read finished (a late read still counts, as in the spike).
    // H-1249: when only a name read finished (the code read lost the race to a name hit), the tick has no code read.
    this.decided(d.handle({ code: codes.length ? (chosen?.read ?? null) : undefined, codes: [] }, this.now()), pic, g);
  }

  /** What reads of the frame `pic` shows led to. */
  private decided(decision: Decision, pic: Picture | null, g: Rect): void {
    this.decider.readFrom(pic);
    this.emit(decision, g);
  }

  private runOn<T>(slot: Slot, job: (slot: Slot) => Promise<T>): Promise<T> {
    slot.busy = true;
    return job(slot).finally(() => {
      slot.busy = false;
    });
  }

  private read(job: Job, slot: Slot, g: Rect, pic: Picture | null): Promise<Attempt> {
    if (job.kind === 'name') return this.readName(slot, g, job.bin, pic);
    if (job.kind === 'tight') return this.readTight(slot, g, job.o);
    return this.readBand(slot, g, job.o, job.bin);
  }

  private async readBand(slot: Slot, g: Rect, o: Orientation, bin: Binarisation): Promise<Attempt> {
    const video = this.host.video;
    const rect = cropRect(g, stripFraction(o, 'code'), video.videoWidth, video.videoHeight);
    const info = preprocess(video, rect, slot.canvas, { angle: ORIENTATIONS[o].angle, scale: bandScale(g), bin, textPx: SCAN_TUNING.codeTextPx });
    const frameAt = this.now();
    const code = await slot.ocr.readCode(slot.canvas, '11', true);
    const snap = snapFor(code.text, o, this.index);
    let confidence: number | null = code.confidence;
    const hit = !!snap.printing && !snap.partial;
    // H-1271, H-1276: another code while the last card is still in the box may be a misread of that card: it is not
    // remembered (until it locks), or the next reads would look in the same wrong way and repeat it.
    const misread = hit && this.decider.isOtherCard(snap.printing!);
    if (hit && !misread) {
      this.bandBin[o] = bin;
      confidence = this.learn(g, o, code.lines, info, snap.printing!.printingId, bin) ?? code.confidence;
    } else if (this.bandBin[o] === bin) delete this.bandBin[o]; // another card: try them in turn again
    const read: CodeRead = { orient: o, snap, confidence, how: 'band', raw: code.text, bin };
    this.decider.noteCode(read, this.now(), frameAt);
    return { kind: 'code', read, hit };
  }

  private async readTight(slot: Slot, g: Rect, o: Orientation): Promise<Attempt> {
    const video = this.host.video;
    const tr = this.tracked[o]!;
    const rect = cropRect(g, tightFraction(tr, o), video.videoWidth, video.videoHeight);
    const textPx = tr.textH * (ORIENTATIONS[o].landscape ? g.w : g.h);
    const scale = Math.min(4, Math.max(0.2, SCAN_TUNING.codeTextPx / Math.max(1, textPx)));
    preprocess(video, rect, slot.canvas, { angle: ORIENTATIONS[o].angle, scale, bin: tr.bin, textPx: SCAN_TUNING.codeTextPx });
    const frameAt = this.now();
    const code = await slot.ocr.readCode(slot.canvas, '7', false);
    const snap = snapFor(code.text, o, this.index);
    const hit = !!snap.printing && !snap.partial;
    // H-1276: another code while the last card is in the box counts as a miss, so the next preferred read is usually
    // the band. Not always (H-1279): a band read of the held card in between re-learns this crop and the read after it
    // is this crop again; what keeps a repeated misread from locking is that any code read between breaks the row of
    // sure reads (`ScanDecider`, SCAN-028).
    if (hit && !this.decider.isOtherCard(snap.printing!)) tr.misses = 0;
    else tr.misses++;
    // SCAN-022 (0.3.1): a tight read carries the filter that found the code there.
    const read: CodeRead = { orient: o, snap, confidence: code.confidence, how: 'tight', raw: code.text, bin: tr.bin };
    this.decider.noteCode(read, this.now(), frameAt);
    return { kind: 'code', read, hit };
  }

  private async readName(slot: Slot, g: Rect, bin: Binarisation, pic: Picture | null): Promise<Attempt> {
    const video = this.host.video;
    const rect = cropRect(g, SCAN_TUNING.crops.name, video.videoWidth, video.videoHeight);
    preprocess(video, rect, slot.canvas, { angle: 0, scale: nameScale(g), bin, textPx: SCAN_TUNING.nameTextPx });
    const frameAt = this.now();
    const name = await slot.ocr.readName(slot.canvas);
    const matches = matchNames(name.text, this.names);
    const read: NameRead = { matches, text: name.text };
    this.decider.noteName(read, this.now(), frameAt, pic);
    return { kind: 'name', read, hit: !!matches[0] && matches[0].score >= SCAN_TUNING.nameStrong };
  }

  /**
   * SCAN-032 tracking: find the words that make up the snapped code (a whole line, or 1 to 3 words in a row), keep
   * their box in guide-box fractions for this orientation, and return their mean confidence (SCAN-021).
   */
  private learn(g: Rect, o: Orientation, lines: readonly ReadLine[] | null, info: CropInfo, want: string, bin: Binarisation): number | null {
    if (!lines) return null;
    const ok = (text: string) => snapFor(text, o, this.index).printing?.printingId === want;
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
    if (!group?.length) return null;
    const box = {
      x0: Math.min(...group.map((x) => x.bbox.x0)),
      y0: Math.min(...group.map((x) => x.bbox.y0)),
      x1: Math.max(...group.map((x) => x.bbox.x1)),
      y1: Math.max(...group.map((x) => x.bbox.y1)),
    };
    const v = canvasBoxToStream(box, info);
    const turned = ORIENTATIONS[o].landscape;
    this.tracked[o] = {
      x: (v.x - g.x) / g.w,
      y: (v.y - g.y) / g.h,
      w: v.w / g.w,
      h: v.h / g.h,
      textH: turned ? v.w / g.w : v.h / g.h,
      bin,
      misses: 0,
    };
    return group.reduce((s, x) => s + (x.confidence ?? 0), 0) / group.length;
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
        for (const canvas of [this.nameCanvas, this.nameCanvasOtsu]) {
          if (!wanted() || reads.some((r) => this.decider.nameConfirms(lock, r))) break;
          const read = await readOf(canvas);
          if (read) reads.push(read);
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

  private async acquire(): Promise<Slot | null> {
    while (this.running) {
      const s = this.slots.find((x) => !x.busy);
      if (s) {
        s.busy = true;
        return s;
      }
      await sleep(15);
    }
    return null;
  }
}

/**
 * The reads of one tick, in parallel: resolves with the first that hits (a full code snapped, or a strong name), or null
 * once every read has finished without one, with every attempt that finished by then in `attempts`. A partial code is not
 * a hit: the other read may still get the whole code. Reads still running keep their worker. H-1563: a read that finishes after the tick was decided goes to `late` (it used
 * to count only as evidence, so a confident read of the right card that lost the race to a weak "hit" never locked).
 */
export function firstHit<T extends { readonly hit: boolean }>(promises: readonly Promise<T>[], attempts: T[], late?: (a: T) => void): Promise<T | null> {
  return new Promise((resolve) => {
    let left = promises.length;
    let decided = false;
    if (!left) resolve(null);
    for (const p of promises) {
      p.then((a) => {
        if (decided) return late?.(a);
        attempts.push(a);
        if (a.hit) {
          decided = true;
          resolve(a);
        }
      })
        .catch(() => undefined)
        .finally(() => {
          if (--left === 0) resolve(null);
        });
    }
  });
}
