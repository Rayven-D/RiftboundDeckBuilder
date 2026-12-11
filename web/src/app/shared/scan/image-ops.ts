/**
 * SPEC-020 SCAN-020, SCAN-029 (H-1229): the pixel work on a crop, as pure functions over RGBA arrays (so the unit tests
 * run them without a canvas): grayscale, the global (Otsu) and local ("adaptive") thresholds, and the sharpness score.
 * A typed port of the spike's `ocr.js`. Frames and crops stay in memory only (SCAN-080).
 */
import { SCAN_TUNING } from './scan-tuning';

/** Grayscale (ITU-R 601 weights) of an RGBA buffer, and its histogram. */
export function toGray(rgba: Uint8ClampedArray, w: number, h: number): { gray: Uint8Array; hist: Uint32Array } {
  const gray = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const g = ((rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 1000) | 0;
    gray[p] = g;
    hist[g]++;
  }
  return { gray, hist };
}

/** Otsu's threshold over a 256-bin histogram. */
export function otsu(hist: Uint32Array, total: number): number {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let t = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      t = i;
    }
  }
  return t;
}

/**
 * SCAN-020 global threshold, written into `out` (RGBA): the majority (the background) is made white and the text dark;
 * `flip` forces the other polarity. Returns the threshold and whether it inverted.
 */
export function otsuBinarise(gray: Uint8Array, hist: Uint32Array, out: Uint8ClampedArray, flip = false): { threshold: number; inverted: boolean } {
  const t = otsu(hist, gray.length);
  let dark = 0;
  for (let p = 0; p < gray.length; p++) if (gray[p] <= t) dark++;
  const invert = dark > gray.length / 2 !== flip;
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const isDark = gray[p] <= t;
    const v = isDark !== invert ? 0 : 255;
    out[i] = out[i + 1] = out[i + 2] = v;
    out[i + 3] = 255;
  }
  return { threshold: t, inverted: invert };
}

/**
 * SCAN-020 local ("adaptive") threshold, written into `out` (RGBA, black text on white): a pixel is text when it is
 * lighter than the mean of its neighbourhood (radius about the text height) by more than `c`, or darker with `dark`.
 * Handles white text on a light full-art background, where Otsu turns the code white on white (spike round 6: C 40
 * read every code and name of 18 Riot printings).
 */
export function adaptiveBinarise(gray: Uint8Array, w: number, h: number, radius: number, out: Uint8ClampedArray, dark = false, c: number = SCAN_TUNING.adaptiveC): void {
  const W = w + 1;
  const integral = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x];
      integral[(y + 1) * W + x + 1] = integral[y * W + x + 1] + row;
    }
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w, x + radius + 1);
      const sum = integral[y1 * W + x1] - integral[y0 * W + x1] - integral[y1 * W + x0] + integral[y0 * W + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const g = gray[y * w + x];
      const text = dark ? g < mean - c : g > mean + c;
      const i = (y * w + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = text ? 0 : 255;
      out[i + 3] = 255;
    }
  }
}

/**
 * SCAN-029: sharpness of a crop, the variance of the 4-neighbour Laplacian of its grayscale (the caller scales the crop
 * so its short side is 64 px, so the score does not depend on the camera's resolution). Sharp printed text scores in
 * the thousands; a defocused frame or an empty table near 0 (spike: 2 px blur 14 to 21, flat table 0).
 */
export function laplacianVariance(rgba: Uint8ClampedArray, w: number, h: number): number {
  const g = new Float32Array(w * h);
  for (let i = 0, p = 0; p < g.length; i += 4, p++) g[p] = rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114;
  let sum = 0;
  let sum2 = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const lap = g[p - 1] + g[p + 1] + g[p - w] + g[p + w] - 4 * g[p];
      sum += lap;
      sum2 += lap * lap;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return Math.round(sum2 / n - mean * mean);
}

/** SCAN-029: a frame whose code band scores under the minimum is not read ("Hold the card steady"). */
export function isSoft(sharpness: number, min: number = SCAN_TUNING.minSharpness): boolean {
  return min > 0 && sharpness < min;
}
