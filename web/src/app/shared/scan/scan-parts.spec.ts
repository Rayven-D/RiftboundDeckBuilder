/**
 * SPEC-020 (H-1229): the scan's pure parts besides the decider: the tuned values (AC 29), geometry (SCAN-012, SCAN-031,
 * SCAN-032), the pixel work (SCAN-020, SCAN-029), the job rotation (SCAN-024, SCAN-032), the pending list and its
 * session copy (SCAN-060 to SCAN-063, SYNC-091), the buzz, chime and mute (SCAN-041 to SCAN-044) and the camera helpers
 * (SCAN-002, SCAN-011, SCAN-013, SCAN-019, SCAN-070, SCAN-071).
 */
import { ADD_LIST_TEXT, listTotalsText } from '../import/add-list';
import { adaptiveBinarise, isSoft, laplacianVariance, otsu, otsuBinarise, toGray } from './image-ops';
import {
  bestRearCamera,
  CAMERA_KEY,
  cameraAvailable,
  cameraConstraints,
  cameraErrorKind,
  cameraName,
  cameraRank,
  deviceIdOf,
  focusAt,
  hasFocusControl,
  hasTorch,
  firstChoice,
  lowestNumbered,
  openCamera,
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
} from './scan-camera';
import { bandScale, canvasBoxToStream, centredGuide, cropCanvasSize, cropRect, guideInStream, stripFraction, tightFraction, turnedCrop } from './scan-geometry';
import { JobPlanner, type Job, type PlanInput } from './scan-jobs';
import { filterOf } from './scan-decider';
import {
  SCAN_LIST_PREFIX,
  ScanListStore,
  addScanned,
  changePrinting,
  clearScanLists,
  parseScanList,
  scanListKey,
  serializeScanList,
  stepDown,
  stepUp,
  accountLeft,
  clearOtherScanLists,
} from './scan-list';
import { READER_BASE, READER_FILES, READER_VERSION, linesOf } from './scan-reader';
import { CHIME_KEY, Chime, buzz, lockSoundNow, playChime, readChimeOn, soundAfterNameCheck, writeChimeOn, type ChimeAudio } from './scan-signals';
import { SCAN_TUNING } from './scan-tuning';
import { printing, realScan } from './testing/scan-fixtures';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { COMMIT_TEXT } from '../../core/import/collection-import';
import { scanErrorOf } from './scan-screen';
import { SCAN_TEXT } from './scan-text';
import packageJson from '../../../../package.json';
import angularJson from '../../../../angular.json';

class MemoryStorage {
  readonly map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

describe('SPEC-020 SCAN-100 tuned values', () => {
  it('AC 29 / SCAN-100 the tuned values exist in one named constants object and equal the table (not user settings)', () => {
    expect(SCAN_TUNING.pauseMs).toBe(3000); // RJ Q27
    expect(SCAN_TUNING.guideHeightShare).toBe(0.55);
    expect(SCAN_TUNING.camera).toEqual({ width: 2560, height: 1440, frameRate: 15 }); // SCAN-032 0.3.0; SCAN-103: no zoom
    expect(SCAN_TUNING.codeTextPx).toBe(32);
    expect(SCAN_TUNING.nameTextPx).toBe(32);
    expect(SCAN_TUNING.minSharpness).toBe(15);
    expect([SCAN_TUNING.maxDist, SCAN_TUNING.exactDist, SCAN_TUNING.minCodeConfidence]).toEqual([2, 0.3, 60]);
    expect([SCAN_TUNING.readsToLock, SCAN_TUNING.readsWindow]).toEqual([2, 3]);
    expect(SCAN_TUNING.confusableCost).toBe(0.3);
    expect([SCAN_TUNING.nameAfterMs, SCAN_TUNING.evidenceMs, SCAN_TUNING.partialPickerMs]).toEqual([1200, 3000, 2500]);
    expect([SCAN_TUNING.nameEvidence, SCAN_TUNING.nameStrong, SCAN_TUNING.nameOption]).toEqual([0.7, 0.8, 0.6]);
    expect(SCAN_TUNING.softGapMs).toBe(800);
    expect(SCAN_TUNING.pickerMaxOptions).toBe(9);
    expect(SCAN_TUNING.vibrateMs).toBe(80);
    expect(SCAN_TUNING.workers).toBe(2);
    expect(SCAN_TUNING.adaptiveC).toBe(40);
    expect(SCAN_TUNING.crops.name).toEqual({ x: 0.03, y: 0.5, w: 0.75, h: 0.3 });
  });
});

describe('SPEC-020 geometry (SCAN-012, SCAN-031, SCAN-032)', () => {
  it('AC 21 / SCAN-012 the guide is a portrait 5 : 7 card shape at 55 % of the video height, centred', () => {
    const g = centredGuide(1080, 1920);
    expect(g.h / 1920).toBeCloseTo(0.55, 5);
    expect(g.w / g.h).toBeCloseTo(63 / 88, 5);
    expect(Math.abs(g.w / g.h - 5 / 7)).toBeLessThan(0.01);
    expect(g.x + g.w / 2).toBeCloseTo(540, 5);
    expect(g.y + g.h / 2).toBeCloseTo(960, 5);
  });

  it('SCAN-012 the guide on screen maps into the stream for object-fit: cover (centred crop, not mirrored)', () => {
    // A 1920 x 1080 stream in a 390 x 844 element: scale 844/1080, 1500 px wide, 555 px cut each side.
    const s = 844 / 1080;
    const g = guideInStream({ x: 0, y: 0, w: 390, h: 844 }, { x: 30, y: 175, w: 331, h: 464 }, 1920, 1080);
    expect(g.x).toBeCloseTo((30 + (1920 * s - 390) / 2) / s, 5);
    expect(g.y).toBeCloseTo(175 / s, 5);
    expect(g.h).toBeCloseTo(464 / s, 5);
    expect(guideInStream({ x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 1, h: 1 }, 10, 10)).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });

  it('AC 24 / SCAN-032 on a 3840 x 2160 stream the code crop is scaled to a text height of 32 px (plus or minus 4)', () => {
    const g = centredGuide(3840, 2160);
    const text = SCAN_TUNING.codeTextShare * g.h * bandScale(g);
    expect(Math.abs(text - 32)).toBeLessThanOrEqual(4);
    expect(bandScale(g)).toBeLessThan(2); // a 4K stream is scaled down from the crop's own size
  });

  it('SCAN-020 the code band is the bottom ~20 % of the box plus 10 % below it, its left two-thirds; clamped to the frame', () => {
    const f = stripFraction('up', 'code');
    expect(f.y).toBeCloseTo(0.78, 5);
    expect(f.y + f.h).toBeCloseTo(1.1, 5);
    expect(f.w).toBeCloseTo(0.68, 5);
    const r = cropRect({ x: 0, y: 0, w: 100, h: 100 }, f, 100, 100);
    expect(r.x).toBe(0);
    expect(r.y + r.h).toBe(100);
  });

  it('SCAN-031 a Battlefield held portrait, turned either way: the code strip lies along the long edge (left at the top cw, right at the bottom ccw)', () => {
    const cw = stripFraction('cw', 'code');
    const ccw = stripFraction('ccw', 'code');
    expect(cw.x).toBeLessThan(0.5);
    expect(cw.y).toBeLessThan(0.1);
    expect(ccw.x + ccw.w).toBeGreaterThan(0.9);
    expect(ccw.y + ccw.h).toBeGreaterThan(0.9);
    expect(turnedCrop({ x: 0, y: 0, w: 1, h: 1 }, 'cw')).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it('SCAN-032, SCAN-100 tracking: the code spot padded one text height above and below (H-1564; was 40 %) and 15 % of its length at the ends', () => {
    const t = tightFraction({ x: 0.1, y: 0.9, w: 0.3, h: 0.02, textH: 0.02, bin: 'otsu', misses: 0 }, 'up');
    expect(t.x).toBeCloseTo(0.1 - 0.045, 6);
    expect(t.y).toBeCloseTo(0.9 - 0.02, 6);
    expect(t.w).toBeCloseTo(0.3 + 0.09, 6);
    expect(t.h).toBeCloseTo(0.02 + 0.04, 6);
  });

  it('SCAN-032 / SPEC-020 AC 61 (H-1564): the tracked spot still holds the whole code after the card moved 2 % of the box (1 % one way when found, 1 % the other when read), upright and turned', () => {
    const textH = 0.021; // the fake card's code line as tracked, as a fraction of the box
    const up = tightFraction({ x: 0.1, y: 0.93, w: 0.3, h: textH, textH, bin: 'otsu', misses: 0 }, 'up');
    const turned = tightFraction({ x: 0.93, y: 0.1, w: textH, h: 0.3, textH, bin: 'otsu', misses: 0 }, 'cw');
    for (const move of [-0.02, 0.02]) {
      expect(up.y).toBeLessThan(0.93 + move);
      expect(up.y + up.h).toBeGreaterThan(0.93 + textH + move);
      expect(turned.x).toBeLessThan(0.93 + move);
      expect(turned.x + turned.w).toBeGreaterThan(0.93 + textH + move);
    }
  });

  it('SCAN-031 a box read on a turned crop maps back to the stream (canvasBoxToStream undoes the turn)', () => {
    const rect = { x: 100, y: 200, w: 50, h: 100 };
    const size = cropCanvasSize(rect, Math.PI / 2, 2);
    expect([size.w, size.h]).toEqual([200, 100]);
    const v = canvasBoxToStream({ x0: 0, y0: 0, x1: size.w, y1: size.h }, { ...size, angle: Math.PI / 2, rect });
    expect(v.x).toBeCloseTo(100, 5);
    expect(v.y).toBeCloseTo(200, 5);
    expect(v.w).toBeCloseTo(50, 5);
    expect(v.h).toBeCloseTo(100, 5);
  });
});

describe('SPEC-020 pixel work (SCAN-020, SCAN-029)', () => {
  const rgba = (w: number, h: number, f: (x: number, y: number) => number) => {
    const d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = f(x, y);
        d[i + 3] = 255;
      }
    return d;
  };

  it('SCAN-029 / AC 22 sharpness: a flat table scores 0 (soft, under 15); printed edges score far above it', () => {
    expect(laplacianVariance(rgba(64, 32, () => 128), 64, 32)).toBe(0);
    const sharp = laplacianVariance(rgba(64, 32, (x) => (x % 4 < 2 ? 20 : 230)), 64, 32);
    expect(sharp).toBeGreaterThan(1000);
    expect(isSoft(8)).toBe(true);
    expect(isSoft(40)).toBe(false);
  });

  it('SCAN-020 Otsu: the majority (background) is made white and the text dark; flip gives the other polarity', () => {
    // Light background (200) with a dark stroke (30), 10 of 100 pixels.
    const src = rgba(10, 10, (x) => (x === 4 ? 30 : 200));
    const { gray, hist } = toGray(src, 10, 10);
    expect(otsu(hist, 100)).toBeGreaterThanOrEqual(30);
    const out = new Uint8ClampedArray(400);
    otsuBinarise(gray, hist, out);
    expect(out[0]).toBe(255);
    expect(out[4 * 4]).toBe(0);
    otsuBinarise(gray, hist, out, true);
    expect(out[0]).toBe(0);
  });

  it('SCAN-020 adaptive: white text 40 levels lighter than a light-grey background becomes black on white', () => {
    const src = rgba(20, 20, (x, y) => (x >= 8 && x <= 10 && y >= 5 && y <= 15 ? 250 : 190));
    const { gray } = toGray(src, 20, 20);
    const out = new Uint8ClampedArray(20 * 20 * 4);
    adaptiveBinarise(gray, 20, 20, 6, out);
    expect(out[(10 * 20 + 9) * 4]).toBe(0);
    expect(out[(2 * 20 + 2) * 4]).toBe(255);
  });
});

describe('SPEC-020 the job rotation (SCAN-024, SCAN-031, SCAN-032)', () => {
  const base = { pref: 'up' as const, scanning: true, nameDue: false, tracked: {}, bandBin: {} };

  it('AC 24 / SCAN-032 while scanning a tick runs two jobs at once (one per worker); during the pause one', () => {
    const p = new JobPlanner();
    expect(p.plan(base)).toHaveLength(2);
    expect(p.plan({ ...base, scanning: false })).toHaveLength(1);
  });

  it('SCAN-031 the second job rotates through the other binarisations and both turned Battlefield bands', () => {
    const p = new JobPlanner();
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const [, second] = p.plan(base);
      if (second.kind === 'band') seen.add(second.o);
    }
    expect(seen).toEqual(new Set(['up', 'cw', 'ccw']));
  });

  it('SCAN-031 / SCAN-020 each turned band is read in both binarisations in turn (a Battlefield turned clockwise gets Otsu too)', () => {
    const p = new JobPlanner();
    const bins: Record<string, Set<string>> = { cw: new Set(), ccw: new Set() };
    for (let i = 0; i < 24; i++) {
      const [, second] = p.plan(base);
      if (second.kind === 'band' && second.o !== 'up') bins[second.o].add(second.bin);
    }
    expect(bins['cw']).toEqual(new Set(['adapt', 'otsu']));
    expect(bins['ccw']).toEqual(new Set(['adapt', 'otsu']));
  });

  it('SCAN-024 once the name is due it is read on 2 ticks of every 3', () => {
    const p = new JobPlanner();
    const names = Array.from({ length: 6 }, () => p.plan({ ...base, nameDue: true })[1].kind === 'name').filter(Boolean).length;
    expect(names).toBe(4);
  });

  it('SCAN-032 after a hit the tracked spot is read first; one miss returns to the band', () => {
    const p = new JobPlanner();
    const tr = { x: 0, y: 0.9, w: 0.3, h: 0.02, textH: 0.02, bin: 'otsu' as const, misses: 0 };
    expect(p.plan({ ...base, tracked: { up: tr } })[0]).toEqual({ kind: 'tight', o: 'up' });
    expect(p.plan({ ...base, tracked: { up: { ...tr, misses: 1 } } })[0].kind).toBe('band');
  });

  /** The filter a code job reads with (SCAN-022 0.3.1: `otsu` and `flip` are one), null for a name job. */
  const filterOfJob = (j: Job, tracked: PlanInput['tracked']) =>
    j.kind === 'name' ? null : filterOf(j.kind === 'tight' ? tracked[j.o]!.bin : j.bin);

  it('SCAN-022, SCAN-113 (c) / SPEC-020 Open question 34 (d): in the rest the plan is one job, and every 3 rest reads include both filters for the card in view, tracked or not, the name due or not', () => {
    const tr = { x: 0, y: 0.9, w: 0.3, h: 0.02, textH: 0.02, misses: 0 };
    for (const tracked of [{}, { up: { ...tr, bin: 'adapt' as const } }, { up: { ...tr, bin: 'otsu' as const } }, { up: { ...tr, bin: 'flip' as const } }])
      for (const bandBin of [{}, { up: 'adapt' as const }, { up: 'otsu' as const }, { up: 'flip' as const }])
        for (const nameDue of [false, true]) {
          const p = new JobPlanner();
          const input = { ...base, tracked, bandBin, nameDue, rest: true };
          const jobs = Array.from({ length: 12 }, () => p.plan(input));
          expect(jobs.every((j) => j.length === 1)).toBe(true);
          for (let k = 0; k + 3 <= jobs.length; k += 3) {
            const upFilters = new Set(jobs.slice(k, k + 3).flatMap(([j]) => (j.kind !== 'name' && j.o === 'up' ? [filterOfJob(j, tracked)] : [])));
            expect(upFilters).toEqual(new Set(['adapt', 'otsu']));
          }
        }
  });

  it('SCAN-113 (c) in the rest the third turn is still the rotating job: the turned bands and the name are read', () => {
    const p = new JobPlanner();
    const jobs = Array.from({ length: 36 }, () => p.plan({ ...base, nameDue: true, rest: true })[0]);
    expect(jobs.some((j) => j.kind === 'name')).toBe(true);
    const q = new JobPlanner();
    const turned = Array.from({ length: 36 }, () => q.plan({ ...base, rest: true })[0]).filter((j) => j.kind === 'band' && j.o !== 'up');
    expect(new Set(turned.map((j) => (j.kind === 'band' ? j.o : '')))).toEqual(new Set(['cw', 'ccw']));
  });

  it('SCAN-022 the burst still reads the card in view in both filters within a few ticks, tracked in one filter', () => {
    for (const bin of ['adapt', 'otsu'] as const) {
      const p = new JobPlanner();
      const tracked = { up: { x: 0, y: 0.9, w: 0.3, h: 0.02, textH: 0.02, bin, misses: 0 } };
      const filters = new Set(Array.from({ length: 5 }, () => p.plan({ ...base, tracked, bandBin: { up: bin } })).flat().flatMap((j) => (j.kind !== 'name' && j.o === 'up' ? [filterOfJob(j, tracked)] : [])));
      expect(filters).toEqual(new Set(['adapt', 'otsu']));
    }
  });
});

describe('SPEC-020 the pending list (SCAN-060, SCAN-061, SCAN-063; SYNC-091)', () => {
  const jinx = printing('OGN-030a/298');
  const jinxBase = printing('OGN-030/298');
  const herald = printing('OGN-265/298');

  it('SCAN-060 one row per printing, the newest line at the top; a second copy counts on its row', () => {
    let list = addScanned([], jinx);
    list = addScanned(list, herald);
    list = addScanned(list, jinx);
    expect(list.map((l) => [l.printingId, l.count])).toEqual([
      ['OGN-265/298', 1],
      ['OGN-030a/298', 2],
    ]);
  });

  it('AC 12 / SCAN-060 the total reads "3 copies of 2 cards" (singular "1 copy of 1 card"); + and − stay within 1 to 99', () => {
    let list = addScanned(addScanned(addScanned([], jinx), jinx), herald);
    expect(listTotalsText(list)).toBe('3 copies of 2 cards');
    expect(listTotalsText(addScanned([], jinx))).toBe('1 copy of 1 card');
    list = stepUp(list, jinx.printingId);
    expect(list.find((l) => l.printingId === jinx.printingId)?.count).toBe(3);
    let one = addScanned([], jinx);
    one = stepDown(one, jinx.printingId);
    expect(one[0].count).toBe(1);
    for (let i = 0; i < 120; i++) one = stepUp(one, jinx.printingId);
    expect(one[0].count).toBe(99);
    expect(addScanned(one, jinx)[0].count).toBe(99);
    expect(ADD_LIST_TEXT.atMax).toBe('You can add up to 99 copies of one printing at once.');
  });

  it('AC 12 / SCAN-061 Change printing moves the row\'s count to the chosen printing (merged and capped at 99 when that row exists)', () => {
    const list = addScanned(addScanned(addScanned([], jinx), jinx), herald);
    const moved = changePrinting(list, jinx.printingId, jinxBase);
    expect(moved.find((l) => l.printingId === 'OGN-030/298')?.count).toBe(2);
    expect(moved.some((l) => l.printingId === jinx.printingId)).toBe(false);
    const merged = changePrinting([{ printingId: jinx.printingId, cardKey: jinx.cardKey, count: 60 }, { printingId: jinxBase.printingId, cardKey: jinx.cardKey, count: 60 }], jinx.printingId, jinxBase);
    expect(merged).toEqual([{ printingId: 'OGN-030/298', cardKey: jinx.cardKey, count: 99 }]);
    expect(changePrinting(list, jinx.printingId, jinx)).toBe(list);
  });

  it('SCAN-063 / AC 14 the kept list holds only printing codes and counts, per signed-in user, and reads back against the card data', () => {
    const list = addScanned(addScanned(addScanned([], jinx), herald), printing('OGN-247/298'));
    const raw = serializeScanList(list);
    expect(JSON.parse(raw)).toEqual({ v: 1, lines: list.map((l) => ({ p: l.printingId, n: l.count })) });
    const s = new MemoryStorage();
    const store = new ScanListStore(s, 'u1');
    store.save(list);
    expect([...s.map.keys()]).toEqual([scanListKey('u1')]);
    expect(scanListKey('u1').startsWith(SCAN_LIST_PREFIX)).toBe(true);
    const resolve = (id: string) => realScan().scan.byId.get(id);
    expect(store.load(resolve)).toEqual(list);
    // Another user, or no user, sees nothing.
    expect(new ScanListStore(s, 'u2').load(resolve)).toEqual([]);
    expect(new ScanListStore(s, null).load(resolve)).toEqual([]);
    store.save([]);
    expect(s.map.size).toBe(0);
  });

  it('SCAN-063 an unreadable kept list, unknown printings and bad counts are dropped; counts capped at 99', () => {
    const resolve = (id: string) => realScan().scan.byId.get(id);
    expect(parseScanList('nope', resolve)).toEqual([]);
    expect(parseScanList(JSON.stringify({ v: 2, lines: [] }), resolve)).toEqual([]);
    expect(parseScanList(JSON.stringify({ v: 1, lines: [{ p: 'XXX-1', n: 1 }, { p: 'OGN-030a/298', n: 500 }, { p: 'OGN-265/298', n: 0 }] }), resolve)).toEqual([
      { printingId: 'OGN-030a/298', cardKey: 'jinx demolitionist', count: 99 },
    ]);
  });

  it('SYNC-091 / SCAN-004 / AC 14, AC 21 the sign-out device clear (sync engine clearDevice -> local.clearAll) removes the kept scan list; the chime choice stays', async () => {
    sessionStorage.setItem(scanListKey('u1'), serializeScanList(addScanned([], printing('OGN-247/298'))));
    localStorage.setItem(CHIME_KEY, 'off');
    const stores = createBrowserStores(new MemoryBackend(), { now: () => 0, changed: () => undefined, readOnly: () => false });
    await stores.raw.clearAll();
    expect(sessionStorage.getItem(scanListKey('u1'))).toBeNull();
    expect(localStorage.getItem(CHIME_KEY)).toBe('off');
    localStorage.removeItem(CHIME_KEY);
  });

  it('SYNC-091 / AC 21 sign-out clears every kept scan list from session storage and nothing else', () => {
    const s = new MemoryStorage();
    s.setItem(scanListKey('u1'), '{}');
    s.setItem(scanListKey('u2'), '{}');
    s.setItem('other', 'x');
    clearScanLists(s);
    expect([...s.map.keys()]).toEqual(['other']);
    expect(() => clearScanLists(null)).not.toThrow();
  });
});

describe('SPEC-020 buzz, chime and mute (SCAN-041 to SCAN-044)', () => {
  it('SCAN-041 one short buzz of 80 ms where the browser can; nothing where it cannot', () => {
    const vibrate = vi.fn(() => true);
    buzz({ vibrate });
    expect(vibrate).toHaveBeenCalledWith(80);
    expect(() => buzz({})).not.toThrow();
    expect(() => buzz(null)).not.toThrow();
  });

  const fakeAudio = () => {
    const notes: { hz: number; gain: number }[] = [];
    const starts: number[] = [];
    const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
    const ctx = {
      currentTime: 0,
      state: 'running',
      destination: {} as AudioNode,
      resume: vi.fn(async () => undefined),
      createOscillator: () => {
        const frequency = param();
        const osc = { type: '', frequency, connect: vi.fn(), start: vi.fn((t: number) => starts.push(Math.round(t * 1000) / 1000)), stop: vi.fn() };
        frequency.setValueAtTime.mockImplementation((hz: number) => notes.push({ hz, gain: 0 }));
        return osc as unknown as OscillatorNode;
      },
      createGain: () => {
        const gain = param();
        gain.exponentialRampToValueAtTime.mockImplementation((v: number) => {
          if (v > 0.001 && notes.length) notes[notes.length - 1].gain = v;
        });
        return { gain, connect: vi.fn() } as unknown as GainNode;
      },
    };
    return { ctx: ctx as unknown as ChimeAudio, notes, starts };
  };

  it('SCAN-042 / AC 10, AC 30 (RJ 2026-12-11) a confident lock plays the bright triad: C6, E6, G6 (1047, 1319, 1568 Hz) at 0, 0.07 and 0.14 s, each 0.10 to 0.12 s, 10 ms attack, gain 0.1 (at most 0.15), no audio file', () => {
    const { ctx, notes, starts } = fakeAudio();
    expect(playChime(ctx, 'confirmed')).toBe(3);
    expect(notes.map((n) => n.hz)).toEqual([1047, 1319, 1568]);
    expect(starts).toEqual([0, 0.07, 0.14]);
    for (const n of notes) expect(n.gain).toBeLessThanOrEqual(0.15);
    for (const n of SCAN_TUNING.chime.confirmed) expect(n.durMs >= 100 && n.durMs <= 120).toBe(true);
    expect(SCAN_TUNING.chime.attackMs).toBe(10);
    expect(SCAN_TUNING.chime.gain).toBe(0.1);
  });

  it('SCAN-042 / SCAN-052 / AC 30 (RJ 2026-12-11) the picker opening (an uncertain read) plays the two-note: 880 Hz at 0 for 0.12 s, 1320 Hz at 0.09 s for 0.13 s', () => {
    const { ctx, notes, starts } = fakeAudio();
    expect(playChime(ctx, 'choose')).toBe(2);
    expect(notes.map((n) => n.hz)).toEqual([880, 1320]);
    expect(starts).toEqual([0, 0.09]);
    expect(SCAN_TUNING.chime.choose.map((n) => n.durMs)).toEqual([120, 130]);
  });

  it('SCAN-042 (a) / SCAN-043 / AC 30 which sound a lock plays and when: exact code and code + name the triad at once; a 2-of-3 lock after its name check (the triad when confirmed, nothing more when the picker asks, whose two-note plays as it opens)', () => {
    expect(lockSoundNow({ rule: 'exact code', nameCheck: true })).toBe(true);
    expect(lockSoundNow({ rule: 'code + name', nameCheck: false })).toBe(true);
    expect(lockSoundNow({ rule: '2 of 3', nameCheck: true })).toBe(false);
    expect(soundAfterNameCheck(false)).toBe('confirmed');
    expect(soundAfterNameCheck(true)).toBeNull();
  });

  it('SCAN-042 the Chime service plays the sound asked for ("confirmed" or "choose")', () => {
    const a = fakeAudio();
    expect(new Chime(() => a.ctx).play('confirmed')).toBe(3);
    const b = fakeAudio();
    expect(new Chime(() => b.ctx).play('choose')).toBe(2);
    expect(b.notes.map((n) => n.hz)).toEqual([880, 1320]);
  });

  it('SCAN-042 if audio cannot start, nothing breaks and nothing plays', () => {
    expect(new Chime(() => null).play()).toBe(0);
    expect(
      new Chime(() => {
        throw new Error('no audio');
      }).play(),
    ).toBe(0);
  });

  it('SCAN-044 / AC 18 / AC 20 the chime is on by default; the one remembered value is written only when toggled, under one key, on or off', () => {
    const s = new MemoryStorage();
    expect(readChimeOn(s)).toBe(true);
    expect(s.map.size).toBe(0);
    writeChimeOn(s, false);
    expect([...s.map.entries()]).toEqual([[CHIME_KEY, 'off']]);
    expect(readChimeOn(s)).toBe(false);
    writeChimeOn(s, true);
    expect(readChimeOn(s)).toBe(true);
    expect(readChimeOn(null)).toBe(true);
  });

  it('SCAN-044 / SYNC-141 (d) the mute key is a device setting outside the rift. prefix, so the sign-out clear never touches it', () => {
    expect(CHIME_KEY.startsWith('rift.')).toBe(false);
    expect(CHIME_KEY.startsWith(SCAN_LIST_PREFIX)).toBe(false);
  });
});

describe('SPEC-020 the camera (SCAN-002, SCAN-011, SCAN-013, SCAN-019, SCAN-070 to SCAN-072)', () => {
  it('AC 1 / SCAN-002 the action is offered only in a secure context with navigator.mediaDevices.getUserMedia', () => {
    const gum = () => undefined;
    expect(cameraAvailable({ isSecureContext: true, navigator: { mediaDevices: { getUserMedia: gum } } })).toBe(true);
    expect(cameraAvailable({ isSecureContext: false, navigator: { mediaDevices: { getUserMedia: gum } } })).toBe(false);
    expect(cameraAvailable({ isSecureContext: true, navigator: {} })).toBe(false);
    expect(cameraAvailable({ isSecureContext: true, navigator: { mediaDevices: {} } })).toBe(false);
    expect(cameraAvailable(null)).toBe(false);
  });

  it('AC 3 / AC 21 / AC 34 / AC 66 / SCAN-011, SCAN-103, SCAN-032 the camera request is the rear camera, no audio, ideal 2560 x 1440 at ideal 15 frames a second, with no zoom key', () => {
    const c = cameraConstraints(null);
    expect(c.audio).toBe(false);
    expect(c.video).toEqual({ facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1440 }, frameRate: { ideal: 15 } });
    expect(JSON.stringify(cameraConstraints('tri'))).not.toContain('zoom');
  });

  it('AC 66 / SCAN-032 no exact or max value, no 3840 or 2160 and no zoom, for the default and a chosen camera; the unsized retry (SCAN-107) carries no width or height', () => {
    for (const id of [null, 'tri']) {
      const v = cameraConstraints(id).video as Record<string, unknown>;
      expect(v['width']).toEqual({ ideal: 2560 });
      expect(v['height']).toEqual({ ideal: 1440 });
      expect(v['frameRate']).toEqual({ ideal: 15 });
      const text = JSON.stringify(cameraConstraints(id));
      for (const no of ['"max"', '3840', '2160', 'zoom']) expect(text).not.toContain(no);
      expect(text.match(/"exact"/g)?.length ?? 0).toBe(id ? 1 : 0); // only the chosen camera's deviceId (SCAN-107)
      const retry = cameraConstraints(id, false).video as Record<string, unknown>;
      expect('width' in retry || 'height' in retry).toBe(false);
    }
  });

  it('AC 34 / SCAN-103 the camera opens with one request and no zoom key; a denial is final', async () => {
    const calls: MediaStreamConstraints[] = [];
    const ok = {} as MediaStream;
    const media = {
      getUserMedia: vi.fn(async (c: MediaStreamConstraints) => {
        calls.push(c);
        return ok;
      }),
    };
    expect(await openCamera(media)).toBe(ok);
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(calls)).not.toContain('zoom');
    const denied = { getUserMedia: vi.fn(async () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }))) };
    await expect(openCamera(denied)).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(denied.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('SCAN-070 / SCAN-071 NotAllowedError and SecurityError are denied; NotFound, Overconstrained and NotReadable are no usable camera; else other', () => {
    expect(cameraErrorKind({ name: 'NotAllowedError' })).toBe('denied');
    expect(cameraErrorKind({ name: 'SecurityError' })).toBe('denied');
    for (const name of ['NotFoundError', 'OverconstrainedError', 'NotReadableError']) expect(cameraErrorKind({ name })).toBe('none');
    expect(cameraErrorKind({ name: 'AbortError' })).toBe('other');
    expect(cameraErrorKind(null)).toBe('other');
  });

  it('AC 21 / SCAN-013 an ultra-wide lens opened first switches once to the other rear camera; otherwise no switch', () => {
    const cams = [
      { deviceId: 'a', label: 'Ultra Wide Camera' },
      { deviceId: 'b', label: 'Back Camera' },
    ];
    expect(bestRearCamera('Ultra Wide Camera', cams)).toEqual(cams[1]);
    expect(bestRearCamera('Back Camera', cams)).toBeNull();
    expect(bestRearCamera('camera2 0, facing back', [])).toBeNull();
  });

  it('AC 32 / SCAN-102 the best rear camera: Triple, then Dual, then a plain back camera; never ultra-wide or telephoto only; one camera or no labels: no switch', () => {
    const c = (...labels: string[]) => labels.map((label, i) => ({ deviceId: `d${i}`, label }));
    const a = c('Back Ultra Wide Camera', 'Back Camera', 'Back Triple Camera');
    expect(bestRearCamera('Back Camera', a)).toEqual(a[2]);
    const b = c('Back Dual Wide Camera', 'Back Camera', 'Back Telephoto Camera');
    expect(bestRearCamera('Back Camera', b)).toEqual(b[0]);
    const d = c('Back Ultra Wide Camera', 'Back Telephoto Camera');
    expect(bestRearCamera('Back Ultra Wide Camera', d)).toBeNull();
    expect(bestRearCamera('Back Telephoto Camera', d)).toBeNull();
    expect(bestRearCamera('Back Camera', c('Back Camera'))).toBeNull();
    expect(bestRearCamera('', c('', ''))).toBeNull();
    expect(bestRearCamera('Back Triple Camera', a)).toBeNull();
    expect([cameraRank('Back Triple Camera'), cameraRank('Back Dual Wide Camera'), cameraRank('Back Camera'), cameraRank('Back Telephoto Camera'), cameraRank('')]).toEqual([3, 2, 1, 0, -1]);
  });

  it('AC 33, AC 47 / SCAN-104 focus control means single-shot or continuous focus', () => {
    expect(hasFocusControl({ focusMode: ['continuous'] })).toBe(true);
    expect(hasFocusControl({})).toBe(false);
    expect(hasFocusControl({ focusMode: ['manual', 'single-shot'] })).toBe(true);
    expect(hasFocusControl({ focusMode: ['manual'] })).toBe(false); // an S24+ rear camera (H-1266)
    expect(hasFocusControl({ focusMode: [] })).toBe(false);
  });

  const track = (caps: object) => {
    const applied: unknown[] = [];
    return {
      applied,
      t: {
        getCapabilities: () => caps,
        applyConstraints: vi.fn(async (c: { advanced: unknown[] }) => {
          applied.push(c.advanced[0]);
        }),
        stop: vi.fn(),
      } as unknown as MediaStreamTrack,
    };
  };

  it('AC 21 / AC 34 / SCAN-013, SCAN-103 continuous focus is set and no zoom is applied (zoom 1 to 5 reported); no capability, no change and no error', async () => {
    const a = track({ focusMode: ['continuous', 'single-shot'], zoom: { min: 1, max: 5 } });
    await setUpTrack(a.t);
    expect(a.applied).toEqual([{ focusMode: 'continuous' }]);
    const b = track({});
    await expect(setUpTrack(b.t)).resolves.toBeUndefined();
    expect(b.applied).toEqual([]);
  });

  it('AC 21 / SCAN-013 a tap focuses at that point (single shot), then continuous again', async () => {
    const a = track({ focusMode: ['continuous', 'single-shot'] });
    let later: (() => void) | null = null;
    expect(await focusAt(a.t, 0.3, 0.4, undefined, (fn) => (later = fn))).toBe('single-shot');
    expect(a.applied[0]).toEqual({ pointsOfInterest: [{ x: 0.3, y: 0.4 }], focusMode: 'single-shot' });
    later!();
    await Promise.resolve();
    expect(a.applied[1]).toEqual({ pointsOfInterest: [{ x: 0.3, y: 0.4 }], focusMode: 'continuous' });
  });

  /** A track with a light: each call replaces the last, so a request without `torch` turns it off. */
  const lit = (caps: object, refuse: (c: Record<string, unknown>) => boolean = () => false, obeys = true) => {
    const applied: Record<string, unknown>[] = [];
    const light = { on: false };
    const t = {
      getCapabilities: () => caps,
      getSettings: () => ({ torch: light.on }),
      applyConstraints: async (c: { advanced: Record<string, unknown>[] }) => {
        applied.push(c.advanced[0]);
        if (refuse(c.advanced[0])) throw new Error('OverconstrainedError');
        light.on = obeys && c.advanced[0]['torch'] === true;
      },
    } as unknown as MediaStreamTrack;
    return { applied, light, t };
  };
  const both = { focusMode: ['continuous', 'single-shot'], torch: true };

  it('AC 45 / SCAN-019 / SCAN-013 (H-1265) the torch stays on through tap to focus and the delayed return to continuous focus', async () => {
    const a = lit(both);
    expect(await setTorch(a.t, true)).toBe('done');
    expect(a.applied).toEqual([{ focusMode: 'continuous', torch: true }]);
    let later: (() => void) | null = null;
    await focusAt(a.t, 0.3, 0.4, () => true, (fn) => (later = fn));
    expect(a.applied[1]).toEqual({ pointsOfInterest: [{ x: 0.3, y: 0.4 }], focusMode: 'single-shot', torch: true });
    expect(a.light.on).toBe(true);
    later!();
    await Promise.resolve();
    expect(a.applied[2]).toEqual({ pointsOfInterest: [{ x: 0.3, y: 0.4 }], focusMode: 'continuous', torch: true });
    expect(a.light.on).toBe(true);
  });

  it.each([true, false])('AC 45 / SCAN-019 / SCAN-013 (H-1265) the delayed refocus uses the torch state of the moment it fires (switched to %s meanwhile)', async (then) => {
    const a = lit(both);
    let torch = !then;
    let later: (() => void) | null = null;
    await focusAt(a.t, 0.5, 0.5, () => torch, (fn) => (later = fn));
    torch = then;
    later!();
    await Promise.resolve();
    expect(a.light.on).toBe(then);
  });

  it('AC 45 / SCAN-019 (H-1265) torch and focus refused together: the torch alone', async () => {
    const a = lit(both, (c) => 'torch' in c && 'focusMode' in c);
    expect(await setTorch(a.t, true)).toBe('done');
    expect(a.applied).toEqual([{ focusMode: 'continuous', torch: true }, { torch: true }]);
    expect(a.light.on).toBe(true);
    // A focus request this camera would only do without the light is not made: the light stays on.
    expect(await focusAt(a.t, 0.5, 0.5, () => true)).toBe('point');
    expect(a.light.on).toBe(true);
  });

  it('AC 45 / SCAN-019 (H-1265) a torch request that resolves while the settings still say off is unconfirmed, and no "off" is sent after it; refused; not reported: the call is trusted', async () => {
    const a = lit(both, undefined, false);
    expect(await setTorch(a.t, true)).toBe('unconfirmed');
    expect(a.applied).toEqual([{ focusMode: 'continuous', torch: true }, { torch: true }]);
    expect(await setTorch(lit(both, () => true).t, true)).toBe('refused');
    expect(await setTorch(track(both).t, true)).toBe('done');
  });

  it('AC 45 / SCAN-019 (H-1265) the torch capability is true, or a list with true; a lone false, a list without true, or nothing is no torch', () => {
    for (const torch of [true, [true, false], [true]]) expect(hasTorch({ torch })).toBe(true);
    for (const torch of [false, [false], [], undefined]) expect(hasTorch({ torch })).toBe(false);
  });

  it('AC 44 / SCAN-019 / SCAN-104 (H-1265) capabilities that appear late are seen; the wait is bounded (2 s) and ends with the camera', async () => {
    let reads = 0;
    const t = { getCapabilities: () => (++reads > 3 ? both : {}) } as unknown as MediaStreamTrack;
    const seen: object[] = [];
    let waited = 0;
    const pause = async (ms: number) => void (waited += ms);
    await watchCaps(t, (c) => seen.push(c), () => true, pause);
    expect(seen).toEqual([{}, {}, {}, both]);
    waited = 0;
    await watchCaps(track({}).t, () => undefined, () => true, pause);
    expect(waited).toBe(2000);
    const none = vi.fn();
    await watchCaps(t, none, () => false, pause);
    expect(none).not.toHaveBeenCalled();
  });

  it('AC 20 / SCAN-019 the torch is switched through the track; SCAN-080 stopping ends every track', async () => {
    const a = track({ torch: true });
    expect(await setTorch(a.t, true)).toBe('done');
    expect(a.applied).toEqual([{ torch: true }]);
    const t1 = { stop: vi.fn() };
    const t2 = { stop: vi.fn() };
    stopStream({ getTracks: () => [t1, t2] } as unknown as MediaStream);
    expect(t1.stop).toHaveBeenCalled();
    expect(t2.stop).toHaveBeenCalled();
  });
});

describe('SPEC-020 the self-hosted reader (SCAN-081)', () => {
  it('AC 16 / SCAN-081 the reader\'s files are served from the app\'s own origin, in a folder named for the installed Tesseract.js version', () => {
    expect(READER_VERSION).toBe((packageJson as { dependencies: Record<string, string> }).dependencies['tesseract.js']);
    for (const path of Object.values(READER_FILES)) expect(path.startsWith(`${READER_BASE}`)).toBe(true);
    expect(READER_BASE.startsWith('/')).toBe(true);
    const assets = (angularJson as unknown as { projects: { web: { architect: { build: { options: { assets: (string | { output?: string; input: string; glob: string })[] } } } } } }).projects.web.architect.build.options.assets;
    const outputs = assets.flatMap((a) => (typeof a === 'string' ? [] : [`/${(a.output ?? '').replace(/^\/|\/$/g, '')}`]));
    expect(outputs).toContain(READER_BASE);
    expect(outputs).toContain(READER_FILES.lang);
  });

  it('SCAN-032 the reader\'s lines and word boxes are read from data.lines, or through the blocks', () => {
    const word = { text: 'OGN', confidence: 90, bbox: { x0: 0, y0: 0, x1: 1, y1: 1 } };
    expect(linesOf({ text: '', confidence: 0, lines: [{ text: 'OGN', words: [word] }] })[0].words[0]).toEqual(word);
    expect(linesOf({ text: '', confidence: 0, blocks: [{ paragraphs: [{ lines: [{ text: 'x', words: [] }] }] }] })[0].text).toBe('x');
  });
});

describe('SPEC-020 the error the screen shows (SCAN-070 to SCAN-074, SCAN-090)', () => {
  it('SCAN-074 card data not loaded: the IMP-080 text with Try again (no Search for a card), once the camera and reader are fine', () => {
    const e = scanErrorOf('ready', 'ready', 'failed')!;
    expect(e.kind).toBe('data');
    expect(e.message).toBe(COMMIT_TEXT.catalogError); // IMP-080's text, word for word
    expect(e.search).toBe(false);
  });

  it('SCAN-070 to SCAN-073 / SCAN-090 the camera error comes first, then the reader; both offer Search for a card', () => {
    expect(scanErrorOf({ error: 'denied' }, 'failed', 'failed')).toMatchObject({ kind: 'camera', message: SCAN_TEXT.denied, search: true });
    expect(scanErrorOf({ error: 'none' }, 'ready', 'ready')).toMatchObject({ kind: 'camera', message: SCAN_TEXT.noCamera, search: true });
    expect(scanErrorOf('ready', 'failed', 'failed')).toMatchObject({ kind: 'reader', message: SCAN_TEXT.readerFailed, search: true });
    expect(scanErrorOf('pending', 'pending', 'pending')).toBeNull();
  });
});

describe('AC 38 / H-1255 #23 kept scan lists of an account that left (SCAN-004, SCAN-063)', () => {
  afterEach(() => sessionStorage.clear());

  it('SCAN-063 a tab opened signed out keeps no scan list; signed in, only its own', () => {
    sessionStorage.setItem(scanListKey('a'), '{}');
    sessionStorage.setItem(scanListKey('b'), '{}');
    sessionStorage.setItem('other', 'x');
    clearOtherScanLists(sessionStorage, 'a');
    expect(Object.keys(sessionStorage).sort()).toEqual(['other', scanListKey('a')]);
    clearOtherScanLists(sessionStorage, null);
    expect(Object.keys(sessionStorage)).toEqual(['other']);
  });

  it('SCAN-004 another tab signed out: the sync log lost its account, or localStorage was cleared; other writes are not', () => {
    const log = 'rift.syncLog';
    expect(accountLeft({ key: log, oldValue: '{"uid":"a"}', newValue: null }, log)).toBe(true);
    expect(accountLeft({ key: log, oldValue: '{"uid":"a"}', newValue: '{"uid":null}' }, log)).toBe(true);
    expect(accountLeft({ key: log, oldValue: '{"uid":"a"}', newValue: '{"uid":"b"}' }, log)).toBe(true);
    expect(accountLeft({ key: null, oldValue: null, newValue: null }, log)).toBe(true);
    expect(accountLeft({ key: log, oldValue: '{"uid":"a"}', newValue: '{"uid":"a","lastSyncAt":1}' }, log)).toBe(false);
    expect(accountLeft({ key: log, oldValue: null, newValue: '{"uid":"a"}' }, log)).toBe(false);
    expect(accountLeft({ key: 'rift.collection', oldValue: 'x', newValue: null }, log)).toBe(false);
  });
});

describe('H-1255 strings (SCAN-030, SCAN-101)', () => {
  it('AC 37 / H-1255 #20 / SCAN-030 the countdown never reads 0.0 s while the pause runs', () => {
    expect(SCAN_TEXT.nextIn(SCAN_TUNING.pauseMs)).toBe('Next card in 3.0 s');
    expect(SCAN_TEXT.nextIn(40)).toBe('Next card in 0.1 s');
    expect(SCAN_TEXT.nextIn(0)).toBe('Next card in 0.1 s');
  });

  it('AC 37 / H-1255 #12 / H-1236 the tray button name: ", show list" after a count, a new sentence after the empty line', () => {
    expect(SCAN_TEXT.toggleName('3 copies of 2 cards', false)).toBe('3 copies of 2 cards, show list');
    expect(SCAN_TEXT.toggleName('3 copies of 2 cards', true)).toBe('3 copies of 2 cards, hide list');
    expect(SCAN_TEXT.toggleName(SCAN_TEXT.empty, false)).toBe('No cards yet. Hold a card in the box. Show list.');
    expect(SCAN_TEXT.toggleName(SCAN_TEXT.emptyShort, true)).toBe('No cards yet, hide list');
  });

  it('H-1255 #11 the hidden result count: "1 result", "2 results"', () => {
    expect(SCAN_TEXT.resultCount(1)).toBe('1 result');
    expect(SCAN_TEXT.resultCount(2)).toBe('2 results');
  });
});

describe('SPEC-020 0.2.9 choose the camera (SCAN-105 to SCAN-107; H-1266)', () => {
  const cams = (...labels: string[]) => labels.map((label, i) => ({ deviceId: `d${i}`, label }));
  const names = (list: readonly { label: string }[]) => list.map((c, i) => cameraName(c.label, i));

  it('AC 40, AC 46 / SCAN-106 the rear cameras by name: Android numbers kept, other labels as given, no label by position, no front camera', () => {
    expect(names(rearCameras(cams('camera 0, facing back', 'camera 2, facing back', 'camera 1, facing front')))).toEqual(['Camera 0', 'Camera 2']);
    expect(names(rearCameras(cams('camera2 0, facing back', 'camera2 3, facing back')))).toEqual(['Camera 0', 'Camera 3']);
    expect(names(rearCameras(cams('Back Triple Camera', 'Back Camera', 'Front Camera')))).toEqual(['Back Triple Camera', 'Back Camera']);
    expect(names(rearCameras(cams('', '')))).toEqual(['Camera 1', 'Camera 2']);
  });

  it('AC 39, AC 40 / SCAN-106 no label looks like a rear camera: every video input; an open ultra-wide camera is listed with the rear ones', () => {
    expect(names(rearCameras(cams('HD Webcam', 'USB Camera')))).toEqual(['HD Webcam', 'USB Camera']);
    const uw = cams('Ultra Wide Camera', 'Back Camera');
    expect(names(rearCameras(uw, 'd0'))).toEqual(['Ultra Wide Camera', 'Back Camera']);
    expect(names(rearCameras(uw, 'd1'))).toEqual(['Back Camera']);
    expect(rearCameras(cams('camera 0, facing back', 'camera 1, facing front'))).toHaveLength(1);
  });

  it('SCAN-106 only video inputs count; a device list that fails is empty', async () => {
    const media = { enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'm', label: 'Mic' }, { kind: 'videoinput', deviceId: 'c', label: 'Cam' }] as MediaDeviceInfo[] };
    expect(await videoInputs(media)).toEqual([{ deviceId: 'c', label: 'Cam' }]);
    expect(await videoInputs({ enumerateDevices: async () => Promise.reject(new Error('no')) })).toEqual([]);
  });

  it('SCAN-106 the open camera: the id the track reports, else the input with its label, else unknown', () => {
    const t = (label: string, deviceId?: string) => ({ label, getSettings: () => ({ deviceId }) }) as unknown as MediaStreamTrack;
    const list = cams('camera 0, facing back', 'camera 2, facing back');
    expect(deviceIdOf(t('x', 'd1'), list)).toBe('d1');
    expect(deviceIdOf(t('camera 2, facing back'), list)).toBe('d1');
    expect(deviceIdOf(t(''), cams('', ''))).toBeNull();
    expect(deviceIdOf(null, list)).toBeNull();
  });

  it('AC 42 / SCAN-107 / SYNC-141 (d) the choice is one id under a key outside `rift.`, and can be dropped; blocked storage is no error', () => {
    localStorage.removeItem(CAMERA_KEY);
    expect(readCameraId(localStorage)).toBeNull();
    writeCameraId(localStorage, 'd2');
    expect(localStorage.getItem('device-scan-camera')).toBe('d2');
    expect(readCameraId(localStorage)).toBe('d2');
    expect(CAMERA_KEY.startsWith('rift.')).toBe(false);
    writeCameraId(localStorage, null);
    expect(localStorage.getItem(CAMERA_KEY)).toBeNull();
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    expect(readCameraId(blocked)).toBeNull();
    expect(() => writeCameraId(blocked, 'd2')).not.toThrow();
  });
});

describe('SPEC-020 SCAN-107 a camera that is busy at first (H-1266)', () => {
  const err = (name: string) => Object.assign(new Error(name), { name });
  const media = (...outs: (string | MediaStream)[]) => {
    const asked: MediaStreamConstraints[] = [];
    return {
      asked,
      getUserMedia: async (c: MediaStreamConstraints) => {
        const out = outs[asked.length];
        asked.push(c);
        if (typeof out === 'string') throw err(out);
        return out;
      },
    };
  };
  const stream = () => ({ getTracks: () => [{ stop: vi.fn() }] }) as unknown as MediaStream;
  const waited: number[] = [];
  const pause = async (ms: number) => void waited.push(ms);
  beforeEach(() => void (waited.length = 0));

  it.each(['NotReadableError', 'AbortError'])('AC 49 / SCAN-107 %s is tried again once, after 300 ms and with no size', async (name) => {
    const s = stream();
    const m = media(name, s);
    expect(await openSteady(m, 'c2', () => true, pause)).toBe(s);
    expect(waited).toEqual([300]);
    expect(m.asked).toEqual([cameraConstraints('c2'), { audio: false, video: { deviceId: { exact: 'c2' } } }]);
  });

  it('SCAN-107 the tries are bounded: the second failure rejects', async () => {
    const m = media('NotReadableError', 'NotReadableError', stream());
    await expect(openSteady(m, 'c2', () => true, pause)).rejects.toMatchObject({ name: 'NotReadableError' });
    expect(m.asked).toHaveLength(2);
  });

  it.each(['NotAllowedError', 'SecurityError', 'OverconstrainedError', 'NotFoundError'])('AC 49 / SCAN-070, SCAN-107 %s is never tried again', async (name) => {
    const m = media(name);
    await expect(openSteady(m, 'c2', () => true, pause)).rejects.toMatchObject({ name });
    expect(m.asked).toHaveLength(1);
    expect(waited).toEqual([]);
  });

  it('SCAN-107 a view that moved on ends the tries; a camera that opens too late is stopped', async () => {
    let live = true;
    const busy = media('NotReadableError', stream());
    expect(await openSteady(busy, 'c2', () => live, async () => void (live = false))).toBeNull();
    expect(busy.asked).toHaveLength(1);
    live = true;
    const stop = vi.fn();
    const late = { getUserMedia: async () => ((live = false), { getTracks: () => [{ stop }] } as unknown as MediaStream) };
    expect(await openSteady(late, 'c2', () => live, pause)).toBeNull();
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('SPEC-020 SCAN-102 (c), SCAN-080 (H-1266)', () => {
  const cam = (deviceId: string, label: string) => ({ deviceId, label });

  it('AC 48 / SCAN-102 (c) the lowest-numbered other rear camera, by number; none without an Android-style label', () => {
    const cams = [cam('c10', 'camera 10, facing back'), cam('c2', 'camera 2, facing back'), cam('f', 'camera 1, facing front'), cam('c0', 'camera2 0, facing back')];
    expect(lowestNumbered(cams, new Set())?.deviceId).toBe('c0');
    expect(lowestNumbered(cams, new Set(['c0']))?.deviceId).toBe('c2');
    expect(lowestNumbered(cams, new Set(['c0', 'c2', 'c10']))).toBeNull();
    expect(lowestNumbered([cam('a', 'Back Camera'), cam('b', '')], new Set())).toBeNull();
  });

  it('AC 51 / SCAN-102 (d) the first camera to open when labels are known', () => {
    const none = new Set<string | null>();
    const s24 = [cam('c2', 'camera 2, facing back'), cam('c1', 'camera 1, facing front'), cam('c0', 'camera 0, facing back')];
    expect(firstChoice(s24, none)?.deviceId).toBe('c0');
    expect(firstChoice(s24, new Set(['c0']))?.deviceId).toBe('c2');
    expect(firstChoice([cam('b', 'Back Camera'), cam('u', 'Back Ultra Wide Camera'), cam('t', 'Back Triple Camera')], none)?.deviceId).toBe('t');
    expect(firstChoice([cam('u', 'Back Ultra Wide Camera'), cam('t', 'Back Telephoto Camera')], none)).toBeNull();
    expect(firstChoice([cam('b', 'Back Camera'), cam('f', 'Front Camera')], none)).toBeNull(); // one rear camera: the default
    expect(firstChoice([cam('', ''), cam('', '')], none)).toBeNull(); // no permission yet
  });

  const track = (answer: () => Promise<void>) => {
    const log: string[] = [];
    const t = {
      readyState: 'live',
      getCapabilities: () => ({ focusMode: ['continuous'], torch: true }),
      applyConstraints: (c: { advanced: unknown[] }) => (log.push(JSON.stringify(c.advanced[0])), answer()),
      stop: () => void log.push('stop'),
    } as unknown as MediaStreamTrack;
    return { t, log, stream: { getTracks: () => [t] } as unknown as MediaStream };
  };

  it('AC 55 / SCAN-080 an idle, dark camera stops at once', () => {
    const a = track(async () => undefined);
    void releaseStream(a.stream, false);
    expect(a.log).toEqual(['stop']);
  });

  it('AC 55 / SCAN-080 a camera that never answers is waited for a bounded time, then stopped all the same, and is asked nothing afterwards', async () => {
    const a = track(() => new Promise(() => undefined));
    void setUpTrack(a.t);
    const t = performance.now();
    await releaseStream(a.stream, true);
    // 300 ms for the running request, 300 ms for the torch-off.
    expect(performance.now() - t).toBeGreaterThan(250);
    expect(performance.now() - t).toBeLessThan(2000);
    expect(a.log.at(-1)).toBe('stop');
    expect(a.log).toContain('{"torch":false}');
    const sent = a.log.length;
    await focusAt(a.t, 0.5, 0.5);
    expect(await setTorch(a.t, true)).toBe('refused');
    expect(a.log).toHaveLength(sent);
  });
});

describe('SPEC-020 0.2.12 words (SCAN-053, SCAN-091, SCAN-097, SCAN-101)', () => {
  it('AC 62 / SCAN-053 the pill after Skip is "Skipped. Show the next card.", not the same-card message', () => {
    expect(SCAN_TEXT.skipped).toBe('Skipped. Show the next card.');
    expect(SCAN_TEXT.skipped).not.toBe(SCAN_TEXT.sameCard);
  });
  it('AC 63 / SCAN-091 Undo of a Remove says "Put back <name>, <code>. Now <n>."', () => {
    expect(SCAN_TEXT.putBackAnnounce('Jinx, Demolitionist', 'OGN-030a/298', 2)).toBe('Put back Jinx, Demolitionist, OGN-030a/298. Now 2.');
  });
  it('AC 65 / SCAN-097 the hint of a phone held sideways is "Turn your phone upright to scan."', () => {
    expect(SCAN_TEXT.hintSideways).toBe('Turn your phone upright to scan.');
  });
});
