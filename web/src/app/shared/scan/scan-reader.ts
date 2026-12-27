/**
 * SPEC-020 SCAN-032, SCAN-073, SCAN-081 (H-1229; ADR-0014, accepted by RJ 2026-12-11): the on-device reader. Tesseract.js
 * v5 (Apache-2.0), its worker, its WebAssembly core (the LSTM build, SIMD or not) and the English data are copied into
 * the build from `node_modules` (angular.json assets, under `READER_BASE`) and served from the app's own hosting, never
 * from a CDN, so opening the scanner makes no request to another host. The library itself is its own lazy chunk,
 * imported only here, and this module is imported only by the scan screen, so nothing is fetched before Scan cards
 * opens. The trained data is not cached in IndexedDB (`cacheMethod: 'none'`); the browser's HTTP cache keeps it.
 */
import type { Rect } from './scan-geometry';
import { SCAN_TUNING } from './scan-tuning';

/** The Tesseract.js version the assets are copied from; the folder is versioned because `*.js` is cached immutably. */
export const READER_VERSION = '5.1.1';
/** Where the reader's files are served (angular.json assets copy them here). */
export const READER_BASE = `/scan-reader/${READER_VERSION}`;
/** The files a load asks for (the core file is the SIMD build where the browser has SIMD). */
export const READER_FILES = {
  worker: `${READER_BASE}/worker.min.js`,
  core: READER_BASE,
  lang: `${READER_BASE}/lang`,
} as const;

/** Allowed characters for the code read (SCAN-020) and the name read (SCAN-024). */
const CODE_WHITELIST = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/*• ';
const NAME_WHITELIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',.- ";

export interface ReadWord {
  readonly text: string;
  readonly confidence: number;
  /** Where it stands in the picture that was read (SCAN-183: the star is looked for there). */
  readonly box?: Rect;
}
export interface ReadLine {
  readonly text: string;
  readonly words: readonly ReadWord[];
}
export interface CodeText {
  readonly text: string;
  readonly confidence: number;
  readonly lines: readonly ReadLine[];
}

/**
 * One reader worker. The code is read as sparse text anywhere in the band (psm 11), the name as a block (psm 6). `go`
 * (H-1690, H-1730): asked after the worker is set for the read and its image is encoded, just before the job is posted; false
 * drops the read (`DROPPED`).
 */
export interface OcrWorker {
  readCode(image: HTMLCanvasElement, go?: () => boolean): Promise<CodeText>;
  readName(image: HTMLCanvasElement, go?: () => boolean): Promise<{ readonly text: string; readonly confidence: number }>;
  terminate(): Promise<void>;
}

interface TesseractWord {
  text: string;
  confidence: number;
  bbox?: { x0: number; y0: number; x1: number; y1: number };
}
interface TesseractLine {
  text: string;
  words?: TesseractWord[];
}
interface TesseractData {
  text: string;
  confidence: number;
  lines?: TesseractLine[];
  blocks?: { paragraphs: { lines: TesseractLine[] }[] }[] | null;
}
interface TesseractWorker {
  setParameters(p: Record<string, string>): Promise<unknown>;
  recognize(image: HTMLCanvasElement | Uint8Array, opts?: object, output?: object): Promise<{ data: TesseractData }>;
  terminate(): Promise<unknown>;
}
interface TesseractModule {
  createWorker(lang: string, oem: number, options: Record<string, unknown>): Promise<TesseractWorker>;
}

/** Lines and words from a Tesseract v5 result (data.lines, or through the blocks). */
export function linesOf(data: TesseractData): ReadLine[] {
  let lines = data.lines;
  if (!lines?.length && data.blocks) lines = data.blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
  return (lines ?? []).map((l) => ({
    text: l.text,
    words: (l.words ?? []).map(({ text, confidence, bbox: b }) => ({ text, confidence, ...(b && { box: { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 } }) })),
  }));
}

const absolute = (path: string) => new URL(path, globalThis.location?.href ?? 'http://localhost/').href;

/** OEM 1: the LSTM engine only (the smaller core; the English data is the `4.0.0_best_int` LSTM model). */
const OEM_LSTM_ONLY = 1;

/** H-1690: the message of a read dropped before it started (`OcrWorker`'s `go`). */
export const DROPPED = 'read dropped before it started';

/**
 * H-1730: the canvas as PNG bytes, as tesseract.js's own `loadImage` makes them (`toBlob`, then the bytes). Done here so the last
 * wait before a read is ours: `go` is asked after it, and the library posts the job with no further wait (bytes pass straight through).
 */
function encode(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('the read could not be encoded'));
      blob.arrayBuffer().then((b) => resolve(new Uint8Array(b)), reject);
    }),
  );
}

/** One Tesseract worker as an `OcrWorker` (exported for its tests). */
export function wrap(worker: TesseractWorker): OcrWorker {
  let mode = '';
  // A read still queued when the view closes must not reach the terminated worker (its port is gone).
  let closed = false;
  // The read in flight: terminate() waits for it, so the library never posts to a worker it already removed.
  let busy: Promise<unknown> = Promise.resolve();
  const track = <T,>(p: Promise<T>): Promise<T> => {
    busy = p.catch(() => undefined);
    return p;
  };
  /** A read cut off by terminate() ends empty; any other failure is the caller's. */
  const ended = (e: unknown): { data: TesseractData } => {
    if (closed) return { data: { text: '', confidence: 0 } as TesseractData };
    throw e;
  };
  const use = async (which: 'code' | 'name', psm: string) => {
    const key = which + psm;
    if (mode === key) return;
    mode = key;
    // H-1255 #22: Tesseract's own debug lines ("Estimating resolution as …") go to /dev/null, not the console.
    await worker.setParameters({
      tessedit_pageseg_mode: psm,
      tessedit_char_whitelist: which === 'code' ? CODE_WHITELIST : NAME_WHITELIST,
      debug_file: '/dev/null',
    });
  };
  return {
    async readCode(image, go) {
      if (closed) return { text: '', confidence: 0, lines: [] };
      await use('code', '11');
      const bytes = await encode(image);
      if (closed) return { text: '', confidence: 0, lines: [] };
      if (go && !go()) throw new Error(DROPPED);
      const { data } = await track(worker.recognize(bytes, {}, { text: true, blocks: true })).catch(ended);
      return { text: (data.text ?? '').trim(), confidence: data.confidence, lines: linesOf(data) };
    },
    async readName(image, go) {
      if (closed) return { text: '', confidence: 0 };
      await use('name', '6');
      const bytes = await encode(image);
      if (closed) return { text: '', confidence: 0 };
      if (go && !go()) throw new Error(DROPPED);
      const { data } = await track(worker.recognize(bytes)).catch(ended);
      return { text: (data.text ?? '').trim(), confidence: data.confidence };
    },
    async terminate() {
      closed = true;
      await Promise.race([busy, new Promise((r) => setTimeout(r, 3000))]);
      await worker.terminate().catch(() => undefined);
    },
  };
}

/**
 * SCAN-018, SCAN-032: loads the library and starts `count` workers (2) with the English data, all from `READER_BASE`.
 * Rejects when a file cannot be fetched (SCAN-073); the caller also gives up after 20 s.
 */
export async function loadReader(count: number = SCAN_TUNING.workers): Promise<OcrWorker[]> {
  const lib = (await import('tesseract.js/dist/tesseract.esm.min.js')) as unknown as TesseractModule & { default?: TesseractModule };
  const T: TesseractModule = typeof lib.createWorker === 'function' ? lib : lib.default!;
  const options = {
    workerPath: absolute(READER_FILES.worker),
    corePath: absolute(READER_FILES.core),
    langPath: absolute(READER_FILES.lang),
    workerBlobURL: false,
    cacheMethod: 'none',
    gzip: true,
    // A failed fetch inside the worker rejects the load (SCAN-073) instead of only logging.
    errorHandler: () => undefined,
  };
  const made = await Promise.allSettled(Array.from({ length: count }, () => T.createWorker('eng', OEM_LSTM_ONLY, options)));
  const ok = made.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (ok.length < count) {
    await Promise.all(ok.map((w) => w.terminate().catch(() => undefined)));
    const failed = made.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    throw failed?.reason instanceof Error ? failed.reason : new Error(String(failed?.reason ?? 'reader failed'));
  }
  return ok.map(wrap);
}
