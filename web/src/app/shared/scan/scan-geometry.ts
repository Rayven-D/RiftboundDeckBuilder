/**
 * SPEC-020 SCAN-012, SCAN-020, SCAN-024, SCAN-031, SCAN-032 (H-1229): the guide box in the stream's pixels, the reading
 * crops for upright and turned cards, tracking and the text-height scales. A typed port of the spike's `ocr.js`
 * geometry. Pure: no DOM.
 */
import { SCAN_TUNING } from './scan-tuning';

/** A rectangle; in stream pixels or as fractions of the guide box, as each function says. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** A box on the reader's canvas, as Tesseract reports it. */
export interface CanvasBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/**
 * SCAN-031: how the card sits in the portrait box. `up`: a portrait card, upright. `cw`: a landscape card (Battlefield)
 * turned 90° clockwise (its top edge on the box's right). `ccw`: turned counter-clockwise. `angle` turns the crop back
 * upright before reading.
 */
export type Orientation = 'up' | 'cw' | 'ccw';
export const ORIENTATIONS: Readonly<Record<Orientation, { readonly landscape: boolean; readonly angle: number }>> = {
  up: { landscape: false, angle: 0 },
  cw: { landscape: true, angle: -Math.PI / 2 },
  ccw: { landscape: true, angle: Math.PI / 2 },
};
export const ORIENTATION_ORDER: readonly Orientation[] = ['up', 'cw', 'ccw'];

/**
 * SCAN-012: where the guide box shown on screen falls in the stream's pixels, given the video element's box, the
 * guide's box (both in CSS pixels, the same origin) and the stream's size, for `object-fit: cover` (the stream is
 * scaled to cover the element and centred; the parts outside are cropped). Not mirrored.
 */
export function guideInStream(video: Rect, guide: Rect, streamW: number, streamH: number): Rect {
  if (!(video.w > 0 && video.h > 0 && streamW > 0 && streamH > 0)) return { x: 0, y: 0, w: 0, h: 0 };
  const s = Math.max(video.w / streamW, video.h / streamH);
  const ox = (video.w - streamW * s) / 2;
  const oy = (video.h - streamH * s) / 2;
  return {
    x: (guide.x - video.x - ox) / s,
    y: (guide.y - video.y - oy) / s,
    w: guide.w / s,
    h: guide.h / s,
  };
}

/**
 * The spike's centred guide (no screen): a portrait card shape, `size` of the stream's height, at most 90 % of its
 * width. Used when no guide is measured yet, and by the tests.
 */
export function centredGuide(vw: number, vh: number, size: number = SCAN_TUNING.guideHeightShare): Rect {
  let h = vh * size;
  let w = h * SCAN_TUNING.cardAspect;
  if (w > vw * 0.9) {
    w = vw * 0.9;
    h = w / SCAN_TUNING.cardAspect;
  }
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
}

/** A crop given as fractions of the guide box (may reach past it) -> stream pixels, clamped to the frame. */
export function cropRect(guide: Rect, f: Rect, vw = Infinity, vh = Infinity): Rect {
  const x0 = Math.max(0, guide.x + f.x * guide.w);
  const y0 = Math.max(0, guide.y + f.y * guide.h);
  const x1 = Math.min(vw, guide.x + (f.x + f.w) * guide.w);
  const y1 = Math.min(vh, guide.y + (f.y + f.h) * guide.h);
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/**
 * SCAN-031: a crop on an upright landscape card, mapped to the portrait box it sits in when turned. Card point (u, v)
 * lands at box (1 - v, u) turned clockwise and at (v, 1 - u) counter-clockwise, so the code strip ends up along the
 * box's left edge at the top (cw), or along its right edge at the bottom (ccw).
 */
export function turnedCrop(f: Rect, dir: 'cw' | 'ccw'): Rect {
  return dir === 'cw' ? { x: 1 - (f.y + f.h), y: f.x, w: f.h, h: f.w } : { x: f.y, y: 1 - (f.x + f.w), w: f.h, h: f.w };
}

/** The crop of one strip ('code' or 'name') of a card in orientation `o`, as fractions of the guide box. */
export function stripFraction(o: Orientation, which: 'code' | 'name'): Rect {
  return o === 'up' ? SCAN_TUNING.crops[which] : turnedCrop(SCAN_TUNING.landscapeCrops[which], o);
}

/** SCAN-032: the scale that makes the code text about 32 px tall (it is about 1.8 % of the card's height). */
export function bandScale(guide: Rect, textPx: number = SCAN_TUNING.codeTextPx): number {
  return Math.min(4, Math.max(0.2, textPx / (SCAN_TUNING.codeTextShare * Math.max(1, guide.h))));
}

/** SCAN-024: the scale that makes the name text about 32 px tall (about 3 % of the card's height). */
export function nameScale(guide: Rect, textPx: number = SCAN_TUNING.nameTextPx): number {
  return Math.min(2, Math.max(0.2, textPx / (SCAN_TUNING.nameTextShare * Math.max(1, guide.h))));
}

/** Where the code text was last found, in guide-box fractions (SCAN-032 tracking). */
export interface Tracked {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The text's height, as a fraction of the box along the text height. */
  readonly textH: number;
  readonly bin: Binarisation;
  misses: number;
}

/** SCAN-020: a local ("adaptive") threshold or a global (Otsu) one, or Otsu's other polarity. */
export type Binarisation = 'adapt' | 'otsu' | 'flip';

/**
 * SCAN-032 / SCAN-100 tracking: the code's spot padded by `tightPad` text heights above and below and 15 % of its length
 * at the ends. For a turned card the text runs along the box's height.
 */
export function tightFraction(tr: Tracked, o: Orientation): Rect {
  const turned = ORIENTATIONS[o].landscape;
  const padH = SCAN_TUNING.tightPad * tr.textH;
  const padL = 0.15 * (turned ? tr.h : tr.w);
  return turned
    ? { x: tr.x - padH, y: tr.y - padL, w: tr.w + 2 * padH, h: tr.h + 2 * padL }
    : { x: tr.x - padL, y: tr.y - padH, w: tr.w + 2 * padL, h: tr.h + 2 * padH };
}

/** What the reader's canvas was made from: scale, turn, the source rectangle and the canvas size. */
export interface CropInfo {
  readonly s: number;
  readonly angle: number;
  readonly rect: Rect;
  readonly w: number;
  readonly h: number;
}

/** A box on the reader's canvas mapped back to stream pixels (works for turned crops too). */
export function canvasBoxToStream(b: CanvasBox, info: CropInfo): Rect {
  const { s, angle, rect, w, h } = info;
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const pts = [
    [b.x0, b.y0],
    [b.x1, b.y0],
    [b.x0, b.y1],
    [b.x1, b.y1],
  ].map(([cx, cy]) => {
    const dx = cx - w / 2;
    const dy = cy - h / 2;
    return [rect.x + rect.w / 2 + (dx * cos - dy * sin) / s, rect.y + rect.h / 2 + (dx * sin + dy * cos) / s];
  });
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

/** The canvas size and scale a crop is drawn at (turned crops swap width and height), capped at 1600 px wide. */
export function cropCanvasSize(r: Rect, angle: number, scale: number): { readonly s: number; readonly w: number; readonly h: number } {
  const turned = angle !== 0;
  const uprightW = turned ? r.h : r.w;
  const uprightH = turned ? r.w : r.h;
  const s = Math.min(scale, 1600 / Math.max(1, uprightW));
  return { s, w: Math.max(1, Math.round(uprightW * s)), h: Math.max(1, Math.round(uprightH * s)) };
}
