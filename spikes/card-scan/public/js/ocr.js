// H-1102 spike: guide-box geometry, crop + preprocess, sharpness, and the Tesseract.js worker.
// Tesseract.js v5 is loaded as a global from jsdelivr in index.html.

export const CARD_ASPECT = 63 / 88; // width / height of a portrait card

/**
 * The guide box in video pixels: always a portrait card shape, centred. `size` is its height as
 * a share of the video height. Smaller box = card held farther away = inside the focus range.
 * A landscape card (Battlefield) is held in the same portrait position, turned 90°, so it fills
 * the same box.
 */
export function guideRect(vw, vh, size = 0.55) {
  let h = vh * size;
  let w = h * CARD_ASPECT;
  if (w > vw * 0.9) { w = vw * 0.9; h = w / CARD_ASPECT; }
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
}

/**
 * A crop given as fractions of the guide box ({x,y,w,h}; may reach past the box) -> video
 * pixels, clamped to the frame when vw/vh are given.
 */
export function cropRect(guide, f, vw = Infinity, vh = Infinity) {
  const x0 = Math.max(0, guide.x + f.x * guide.w), y0 = Math.max(0, guide.y + f.y * guide.h);
  const x1 = Math.min(vw, guide.x + (f.x + f.w) * guide.w), y1 = Math.min(vh, guide.y + (f.y + f.h) * guide.h);
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/**
 * Orientations of the card inside the portrait box.
 *  - 'up': a portrait card, upright.
 *  - 'cw': a landscape card turned 90° clockwise (its top edge on the box's right side).
 *  - 'ccw': a landscape card turned 90° counter-clockwise (its top edge on the box's left side).
 * `angle` turns the crop back upright before OCR.
 */
export const ORIENTATIONS = {
  up: { landscape: false, angle: 0 },
  cw: { landscape: true, angle: -Math.PI / 2 },
  ccw: { landscape: true, angle: Math.PI / 2 },
};

// Crops on an upright landscape card, as fractions of that card ({x,y,w,h}), measured on Riot's
// Battlefield image OGN-275 (code "OGN • 275/298" at bottom left, name band at about 70% height).
// The code band is deliberately generous (like the upright one): the bottom ~28% plus 10% past the
// edge, from 12% past the left end to 60% along; OCR searches it for the code anywhere.
export const LANDSCAPE_CROPS = {
  code: { x: -0.12, y: 0.72, w: 0.72, h: 0.38 },
  name: { x: 0.04, y: 0.65, w: 0.6, h: 0.14 },
};

/**
 * Map a crop on an upright landscape card to the portrait box it sits in when turned.
 * Card point (u, v) lands at box (1 - v, u) when turned clockwise and at (v, 1 - u) when turned
 * counter-clockwise. So the code strip ends up along the box's left edge, at the top (cw), or
 * along its right edge, at the bottom (ccw).
 */
export function turnedCrop(f, dir) {
  return dir === 'cw'
    ? { x: 1 - (f.y + f.h), y: f.x, w: f.h, h: f.w }
    : { x: f.y, y: 1 - (f.x + f.w), w: f.h, h: f.w };
}

/**
 * Copy a region of the video onto `canvas`, turned upright by `angle`, scaled (`scale`, or so its
 * short side is about `targetShort` px), then grayscale + Otsu threshold. The polarity is chosen
 * so the background (the majority) is white and the text dark, which Tesseract likes; `flip`
 * forces the other polarity, for a retry when the first one read nothing.
 * `adaptive` uses a local threshold instead (light text on a lighter or uneven background, as on
 * full-art printings; see adaptiveThreshold). Returns drawMs (frame grab) and binMs for timing.
 */
export function preprocess(video, r, canvas, { angle = 0, targetShort = 100, scale = null, flip = false, adaptive = false, textPx = 32, adaptiveC = 12, adaptiveR = 0.9 } = {}) {
  const t0 = performance.now();
  const turned = angle !== 0;
  const uprightW = turned ? r.h : r.w;
  const uprightH = turned ? r.w : r.h;
  const want = scale ?? Math.min(3, Math.max(0.5, targetShort / Math.max(1, Math.min(uprightW, uprightH))));
  const s = Math.min(want, 1600 / Math.max(1, uprightW));
  const w = Math.max(1, Math.round(uprightW * s));
  const h = Math.max(1, Math.round(uprightH * s));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(angle);
  const dw = r.w * s, dh = r.h * s;
  ctx.drawImage(video, r.x, r.y, r.w, r.h, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  const img = ctx.getImageData(0, 0, w, h);
  const t1 = performance.now();
  const drawMs = Math.round(t1 - t0);
  const d = img.data;
  const gray = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
    gray[p] = g;
    hist[g]++;
  }
  if (adaptive) {
    adaptiveThreshold(gray, w, h, Math.max(4, Math.round(textPx * adaptiveR)), flip, d, adaptiveC);
    ctx.putImageData(img, 0, 0);
    return { adaptive: true, s, angle, rect: r, w, h, drawMs, binMs: Math.round(performance.now() - t1) };
  }
  const t = otsu(hist, gray.length);
  let dark = 0;
  for (let p = 0; p < gray.length; p++) if (gray[p] <= t) dark++;
  const invert = (dark > gray.length / 2) !== flip; // background is the majority; make it white
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const isDark = gray[p] <= t;
    const v = isDark !== invert ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { threshold: t, inverted: invert, s, angle, rect: r, w, h, drawMs, binMs: Math.round(performance.now() - t1) };
}

/**
 * Map a box on a preprocessed canvas ({x0,y0,x1,y1}, canvas px) back to video pixels, using the
 * info preprocess() returned (scale, turn, source rect). Works for turned crops too.
 */
export function canvasBoxToVideo(b, info) {
  const { s, angle, rect, w, h } = info;
  const cos = Math.cos(-angle), sin = Math.sin(-angle);
  const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(([cx, cy]) => {
    const dx = cx - w / 2, dy = cy - h / 2;
    return [rect.x + rect.w / 2 + (dx * cos - dy * sin) / s, rect.y + rect.h / 2 + (dx * sin + dy * cos) / s];
  });
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

/** Lines and words with boxes from a Tesseract v5 result (data.lines/words, or via blocks). */
export function boxesOf(data) {
  let lines = data.lines;
  if (!lines?.length && data.blocks) lines = data.blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
  lines = (lines ?? []).map((l) => ({ text: l.text, bbox: l.bbox, words: (l.words ?? []).map((w) => ({ text: w.text, bbox: w.bbox, confidence: w.confidence })) }));
  return { lines, words: lines.flatMap((l) => l.words) };
}

/**
 * Local (adaptive) threshold: a pixel is text when it is lighter than the mean of its
 * neighbourhood (radius ~ the text height) by more than C (or darker, with `dark`). Output: black
 * text on white. Handles white text on a light-grey full-art background (Herald of the Arcane
 * OGN-308/298, where Otsu turns the code white-on-white) and on gradient name banners.
 * Measured on Riot images (round 6): C 40 read every code and name of 18 printings; C 12 lost
 * OGN-308 and read VEN-167 as VEN-007.
 */
function adaptiveThreshold(gray, w, h, radius, dark, out, C = 12) {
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
    const y0 = Math.max(0, y - radius), y1 = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius), x1 = Math.min(w, x + radius + 1);
      const sum = integral[y1 * W + x1] - integral[y0 * W + x1] - integral[y1 * W + x0] + integral[y0 * W + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const g = gray[y * w + x];
      const text = dark ? g < mean - C : g > mean + C;
      const i = (y * w + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = text ? 0 : 255;
      out[i + 3] = 255;
    }
  }
}

function otsu(hist, total) {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, t = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return t;
}

/**
 * Sharpness of a crop: variance of the 4-neighbour Laplacian on a grayscale copy scaled so its
 * short side is SHARP_PX, so the number does not depend on the camera resolution or the turn.
 * Sharp printed text scores high; a defocused frame or an empty table scores low.
 * Calibrated on Riot's OGN-030a and OGN-247 images: sharp 1,300 to 2,300; 1 px blur (still read)
 * 110 to 205; 2 px blur (no longer read) 14 to 21; flat table 0.
 */
const SHARP_PX = 64;
export function sharpness(video, r, canvas) {
  const k = SHARP_PX / Math.max(1, Math.min(r.w, r.h));
  const w = Math.max(8, Math.round(r.w * k));
  const h = Math.max(8, Math.round(r.h * k));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0, p = 0; p < g.length; i += 4, p++) g[p] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const lap = g[p - 1] + g[p + 1] + g[p - w] + g[p + w] - 4 * g[p];
      sum += lap; sum2 += lap * lap; n++;
    }
  }
  const mean = sum / n;
  return Math.round(sum2 / n - mean * mean);
}

const CODE_WHITELIST = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/*• ';
const NAME_WHITELIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',.- ";

/** One Tesseract worker, created once, reused for every tick. */
export async function createOcr(onProgress) {
  if (!window.Tesseract) throw new Error('Tesseract.js did not load (offline or CDN blocked?)');
  const worker = await window.Tesseract.createWorker('eng', 1, {
    logger: (m) => onProgress?.(m),
  });
  let mode = null;
  // psm 7 = one text line (turned Battlefield strip), 11 = sparse text anywhere (the tall
  // portrait band), 6 = a block (the name area).
  async function use(next, psm = '6') {
    const key = next + psm;
    if (mode === key) return;
    mode = key;
    await worker.setParameters(
      next === 'code'
        ? { tessedit_pageseg_mode: psm, tessedit_char_whitelist: CODE_WHITELIST }
        : { tessedit_pageseg_mode: psm, tessedit_char_whitelist: NAME_WHITELIST },
    );
  }
  return {
    /** With `boxes`, also returns the lines and words with their boxes (to learn where the code is). */
    async readCode(canvas, psm = '11', boxes = false) {
      await use('code', psm);
      const { data } = await worker.recognize(canvas, {}, boxes ? { text: true, blocks: true } : { text: true });
      return { text: data.text.trim(), confidence: data.confidence, boxes: boxes ? boxesOf(data) : null };
    },
    async readName(canvas) {
      await use('name', '6');
      const { data } = await worker.recognize(canvas);
      return { text: data.text.trim(), confidence: data.confidence };
    },
  };
}
