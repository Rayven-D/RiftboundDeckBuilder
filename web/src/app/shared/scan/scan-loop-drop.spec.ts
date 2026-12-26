/**
 * H-1690 (SPEC-020 SCAN-121 (a), SCAN-126, AC 90; SCAN-027, AC 113): a read whose crop is still being cut out of the video
 * (`createImageBitmap`, off the main thread) when scanning pauses or a card locks is not handed to the reader. On a loaded
 * machine the cut took long enough for such a read to start after the pause, or beside the lock's name check.
 * H-1757, H-1758 (SCAN-132 (b), SCAN-126 (a), SCAN-112 (h)): what a read already with the reader still counts for when it ends.
 * H-1919 (SCAN-150): a shake of the phone drops no read.
 */
import { ScanDecider } from './scan-decider';
import { cropRect, stripFraction } from './scan-geometry';
import type { Job } from './scan-jobs';
import { ScanLoop, lookArea, type ScanLoopHost } from './scan-loop';
import { DROPPED, wrap, type OcrWorker } from './scan-reader';
import { ScanScreen } from './scan-screen';
import { SCAN_TUNING } from './scan-tuning';
import type { Picture } from './scan-watch';
import { cardPicture, codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';

interface Self {
  host: { video: HTMLVideoElement; hidden: () => boolean };
  cancels: number;
  running: boolean;
}

const loop = ScanLoop.prototype as unknown as {
  prepare(this: Self, r: object, c: HTMLCanvasElement, o: object, go: () => boolean): Promise<void>;
  stillWanted(this: Self): () => boolean;
};
const OPTS = { angle: 0, scale: 1, bin: 'adapt', textPx: 20 };

describe('H-1690 a read cut out while scanning pauses or a card locks is not made (SCAN-121 (a), AC 90, AC 113)', () => {
  let cut: (v: ImageBitmap) => void;
  let closed: number;
  let self: Self;

  beforeEach(() => {
    closed = 0;
    vi.stubGlobal('createImageBitmap', () => new Promise<ImageBitmap>((r) => (cut = r)));
    const video = document.createElement('video');
    Object.defineProperty(video, 'videoWidth', { value: 640 });
    Object.defineProperty(video, 'videoHeight', { value: 480 });
    self = { host: { video, hidden: () => false }, cancels: 0, running: true };
  });
  afterEach(() => vi.unstubAllGlobals());

  const start = () => loop.prepare.call(self, { x: 0, y: 0, w: 100, h: 40 }, document.createElement('canvas'), OPTS, loop.stillWanted.call(self));
  const bitmap = () => ({ close: () => void closed++ }) as unknown as ImageBitmap;

  it('SCAN-121 (a), SCAN-126 / SPEC-020 AC 90: paused (the sheet or the button) while the crop is cut out: no read, the copy is let go', async () => {
    const read = start();
    self.host.hidden = () => true;
    cut(bitmap());
    await expect(read).rejects.toThrow(DROPPED);
    expect(closed).toBe(1);
  });

  it('SCAN-027, SCAN-110 / SPEC-020 AC 113: a lock while the crop is cut out (its count goes up): no read beside the name check', async () => {
    const read = start();
    self.cancels++;
    cut(bitmap());
    await expect(read).rejects.toThrow(DROPPED);
    expect(closed).toBe(1);
  });

  it('SCAN-018: the scan stopped while the crop is cut out: no read', async () => {
    const read = start();
    self.running = false;
    cut(bitmap());
    await expect(read).rejects.toThrow(DROPPED);
  });
});

describe('H-1730 the last check comes after the image is encoded, just before the job goes to the worker (SCAN-121 (a), AC 90, AC 113)', () => {
  /** A canvas whose encode waits until `done` is called (a slow `toBlob` on a loaded machine). */
  const slowCanvas = () => {
    let done: () => void = () => undefined;
    const canvas = document.createElement('canvas');
    canvas.toBlob = (cb: BlobCallback) => void (done = () => cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })));
    return { canvas, encoded: () => done() };
  };
  const worker = () => {
    const recognize = vi.fn(async () => ({ data: { text: 'Jinx', confidence: 90, lines: [] } }));
    return { recognize, ocr: wrap({ setParameters: async () => undefined, recognize, terminate: async () => undefined }) };
  };
  const until = async (f: () => boolean) => {
    for (let i = 0; i < 50 && !f(); i++) await new Promise((r) => setTimeout(r, 0));
  };

  for (const kind of ['readName', 'readCode'] as const) {
    it(`SCAN-121 (a), SCAN-126 / SPEC-020 AC 90, AC 113 (${kind}): paused or locked while the image is encoded: no worker job`, async () => {
      const { canvas, encoded } = slowCanvas();
      const { recognize, ocr } = worker();
      let wanted = true;
      let asked = 0;
      const read = ocr[kind](canvas, () => (asked++, wanted));
      await new Promise((r) => setTimeout(r, 0));
      wanted = false; // the pause, or a lock, comes during the encode
      encoded();
      await expect(read).rejects.toThrow(DROPPED);
      expect(asked).toBe(1);
      expect(recognize).not.toHaveBeenCalled();
    });

    it(`SCAN-121 (a) (${kind}): still wanted after the encode: the job goes with the encoded bytes`, async () => {
      const { canvas, encoded } = slowCanvas();
      const { recognize, ocr } = worker();
      const read = ocr[kind](canvas, () => true);
      await until(() => false);
      expect(recognize).not.toHaveBeenCalled();
      encoded();
      await read;
      expect(recognize).toHaveBeenCalledTimes(1);
      expect(recognize.mock.calls[0]?.[0 as never]).toEqual(new Uint8Array([137, 80, 78, 71]));
    });
  }
});

describe('H-1757 a full scan\'s code read that ends after "Scan anyway" (SCAN-132 (b)) or after its card was covered (SCAN-112 (h))', () => {
  const A = 'OGN-247/298';
  const B = 'OGN-265/298';
  const GUIDE = { x: 100, y: 50, w: 240, h: 335 };
  const JOB: Job = { kind: 'band', o: 'up', bin: 'adapt' };
  let now: number;
  let d: ScanDecider;
  let loop: ScanLoop;
  /** The codes added by the loop, and the printings on the list. */
  let added: string[];
  let listed: Set<string>;

  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    added = [];
    listed = new Set();
    d = new ScanDecider((k) => realScan().scan.printingsOf(k));
    d.start();
    const video = document.createElement('video');
    Object.defineProperty(video, 'videoWidth', { value: 640 });
    Object.defineProperty(video, 'videoHeight', { value: 480 });
    const host: ScanLoopHost = {
      video,
      guide: () => GUIDE,
      hidden: () => false,
      status: () => undefined,
      lock: (l) => {
        added.push(l.printing.code);
        listed.add(l.printing.printingId);
      },
      picker: () => undefined,
      nameChecked: () => undefined,
      nextCard: () => undefined,
      listed: (id) => listed.has(id),
    };
    loop = new ScanLoop(host, [], d, realScan().index, realScan().names);
    // No pixels here: a crop is ready at once, and a lock has no snapshot for its name check.
    Object.assign(loop, { running: true, prepare: async () => undefined, snapshotName: () => false });
  });
  afterEach(() => {
    loop.stop();
    vi.restoreAllMocks();
  });

  /** A full scan's read of `code` starts now; the returned call lets the reader answer it, surely. */
  const read = (code: string, pic: Picture | null = null): (() => Promise<void>) => {
    let answer: () => void = () => undefined;
    const waits = new Promise<void>((r) => (answer = r));
    const ocr: OcrWorker = {
      readCode: () => waits.then(() => ({ text: code, confidence: 90, lines: [] })),
      readName: async () => ({ text: '', confidence: 0 }),
      terminate: async () => undefined,
    };
    const slot = { ocr, canvas: document.createElement('canvas'), busy: false, epoch: null, since: 0 };
    const done = (loop as unknown as { readCard(j: Job, s: object, g: object, pic: Picture | null): Promise<void> }).readCard(JOB, slot, GUIDE, pic);
    return () => {
      now += 100;
      answer();
      return done;
    };
  };
  /** "Scan anyway", as the screen does it. */
  const press = () => {
    now += 100;
    const screen = { anyway: () => true, decider: d, loop, last: { set: () => undefined }, status: { set: () => undefined }, announce: () => undefined };
    (ScanScreen.prototype as unknown as { scanAnyway(this: object): void }).scanAnyway.call(screen);
    now += 100;
  };
  /** The picture changes while a read runs: the loop's look drops the reads (`tick`). */
  const cover = () => {
    d.picture(cardPicture(1), (now += 66));
    expect(d.picture(cardPicture(3), (now += 66))).toBe('another');
    loop.dropReads();
  };
  /** The pause button and then play, as the screen does it (`setPaused`). */
  const pauseAndResume = () => {
    d.halt((now += 100));
    loop.halt();
    d.resume((now += 100));
  };
  const countdownOver = () => {
    now += SCAN_TUNING.pauseMs;
    d.endPauseIfDue(now);
    expect(d.phase).toBe('scanning');
  };
  /** A was added and taken off the list again, the countdown is over. */
  const removed = async () => {
    await read(A)();
    expect(added).toEqual([A]);
    listed.clear();
    added = [];
    countdownOver();
  };
  /** A was added, its name check asked, and the user skipped it. */
  const skipped = () => {
    const r = d.handle({ code: codeRead(A, 90) }, now);
    const request = r.kind === 'lock' ? d.checkName(r.lock, nameRead('Herald of the Arcane')) : null;
    expect(request?.best).toBe(printing(A));
    d.chosen(request!, null, now);
    countdownOver();
  };

  for (const [what, before] of [
    ['removed', removed],
    ['skipped', skipped],
  ] as const) {
    it(`SCAN-132 (b) / SPEC-020 AC 118 (${what} card): its sure read is with the reader at the press and ends after it: nothing is added`, async () => {
      await before();
      const answer = read(A);
      press();
      await answer();
      expect(added).toEqual([]);
      expect(d.phase).toBe('scanning');
    });
  }

  it('SCAN-112 (h) stays: a card covered while its read runs, with no press, is still added', async () => {
    await removed();
    const answer = read(B);
    cover();
    await answer();
    expect(added).toEqual([B]);
  });

  it('SCAN-112 (h), SCAN-186 (H-1918) the late read comes with the picture of its frame; the lock it gives has none', async () => {
    await removed();
    const lateRead = vi.spyOn(d, 'lateRead');
    const pic = cardPicture(1);
    const answer = read(B, pic);
    cover();
    await answer();
    expect(added).toEqual([B]);
    expect(lateRead.mock.calls[0][3]).toBe(pic);
    const r = lateRead.mock.results[0].value as ReturnType<ScanDecider['lateRead']>;
    expect(r?.kind === 'lock' && !('pic' in r.lock)).toBe(true);
  });

  it('SCAN-112 (h), SCAN-132 (b): so is one whose read started after a press', async () => {
    await removed();
    press();
    const answer = read(A);
    cover();
    await answer();
    expect(added).toEqual([A]);
  });

  it('H-1758 / SCAN-126 (a) a new card with the reader at a pause, its sure read ending after the resume: nothing is added', async () => {
    await removed();
    const answer = read(B);
    pauseAndResume();
    await answer();
    expect(added).toEqual([]);
    expect(d.phase).toBe('scanning');
  });

  it('H-1758 / SCAN-126 (a), SCAN-112 (h) a read started after the resume counts, also when its card is covered meanwhile', async () => {
    await removed();
    pauseAndResume();
    const answer = read(B);
    cover();
    await answer();
    expect(added).toEqual([B]);
  });

  /** One look of the loop (`tick`) at a frame that shows `pic` in the guide box. */
  const look = async (pic: Picture) => {
    now += 66;
    const own = loop as unknown as { tick(g: object): Promise<void>; lookCanvas: HTMLCanvasElement };
    const { r, w, h, k } = lookArea(cropRect(GUIDE, { x: 0, y: 0, w: 1, h: 1 }, 640, 480), cropRect(GUIDE, stripFraction(d.preferredOrientation(), 'code'), 640, 480));
    const data = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [px, py] = [Math.floor(((r.x + (x + 0.5) / k - GUIDE.x) / GUIDE.w) * pic.w), Math.floor(((r.y + (y + 0.5) / k - GUIDE.y) / GUIDE.h) * pic.h)];
        data.fill(px < 0 || py < 0 || px >= pic.w || py >= pic.h ? 30 : pic.g[py * pic.w + px], (y * w + x) * 4, (y * w + x) * 4 + 3);
      }
    }
    own.lookCanvas.getContext = (() => ({ drawImage: () => undefined, getImageData: () => ({ data }) })) as unknown as HTMLCanvasElement['getContext'];
    await own.tick(GUIDE);
  };

  it('AC 245 / SCAN-150 (iii) (H-1919) the phone shakes by 2 px across and 3 px down while a card is read: its read counts and the read order goes on; another card laid there drops it and starts the order again', async () => {
    const own = loop as unknown as { epoch: number; planner: { reset(): void } };
    const reset = vi.spyOn(own.planner, 'reset');
    await look(cardPicture(1));
    await look(cardPicture(1));
    const start = own.epoch;
    const answer = read(B);
    await look(cardPicture(1, 2, 3));
    await look(cardPicture(1));
    expect([own.epoch, reset.mock.calls.length]).toEqual([start, 0]);
    await answer();
    expect(added).toEqual([B]);

    added = [];
    countdownOver();
    reset.mockClear();
    const dropped = own.epoch;
    await look(cardPicture(3));
    expect([own.epoch, reset.mock.calls.length]).toEqual([dropped + 1, 1]);
  });

  for (const [what, code] of [
    ['the same card', A],
    ['another card', B],
  ]) {
    it(`SCAN-132 (b), (c) / SPEC-020 AC 118 (${what}): a read started after the press adds its card on one sure read`, async () => {
      await removed();
      press();
      await read(code)();
      expect(added).toEqual([code]);
    });
  }
});
