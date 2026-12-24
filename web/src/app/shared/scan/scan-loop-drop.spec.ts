/**
 * H-1690 (SPEC-020 SCAN-121 (a), SCAN-126, AC 90; SCAN-027, AC 113): a read whose crop is still being cut out of the video
 * (`createImageBitmap`, off the main thread) when scanning pauses or a card locks is not handed to the reader. On a loaded
 * machine the cut took long enough for such a read to start after the pause, or beside the lock's name check.
 */
import { ScanLoop } from './scan-loop';
import { DROPPED } from './scan-reader';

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
