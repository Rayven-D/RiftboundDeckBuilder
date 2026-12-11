// H-1102 spike: guide-box geometry, crop + preprocess, and the Tesseract.js worker.
// Tesseract.js v5 is loaded as a global from jsdelivr in index.html.

export const CARD_ASPECT = 63 / 88; // width / height of a portrait card

/** The guide box in video pixels: a card-shaped box centred in the frame. */
export function guideRect(vw, vh, landscape) {
  const aspect = landscape ? 1 / CARD_ASPECT : CARD_ASPECT;
  let h = vh * 0.86;
  let w = h * aspect;
  if (w > vw * 0.9) { w = vw * 0.9; h = w / aspect; }
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
}

/** A crop given as fractions of the guide box ({x,y,w,h} in 0..1) -> video pixels. */
export function cropRect(guide, f) {
  return { x: guide.x + f.x * guide.w, y: guide.y + f.y * guide.h, w: f.w * guide.w, h: f.h * guide.h };
}

/**
 * Copy a region of the video onto `canvas`, upscaled, then grayscale + Otsu threshold,
 * flipped if needed so the text ends up dark on a light background (what Tesseract likes).
 */
export function preprocess(video, r, canvas, scale = 3) {
  const maxW = 1400;
  const s = Math.min(scale, maxW / Math.max(1, r.w));
  const w = Math.max(1, Math.round(r.w * s));
  const h = Math.max(1, Math.round(r.h * s));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const gray = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
    gray[p] = g;
    hist[g]++;
  }
  const t = otsu(hist, gray.length);
  let dark = 0;
  for (let p = 0; p < gray.length; p++) if (gray[p] <= t) dark++;
  const invert = dark > gray.length / 2; // background is the majority; make it white
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const isDark = gray[p] <= t;
    const v = isDark !== invert ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { threshold: t, inverted: invert };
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

const CODE_WHITELIST = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/*• ';
const NAME_WHITELIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',.- ";

/** One Tesseract worker, created once, reused for every tick. */
export async function createOcr(onProgress) {
  if (!window.Tesseract) throw new Error('Tesseract.js did not load (offline or CDN blocked?)');
  const worker = await window.Tesseract.createWorker('eng', 1, {
    logger: (m) => onProgress?.(m),
  });
  let mode = null;
  async function use(next) {
    if (mode === next) return;
    mode = next;
    await worker.setParameters(
      next === 'code'
        ? { tessedit_pageseg_mode: '7', tessedit_char_whitelist: CODE_WHITELIST } // one text line
        : { tessedit_pageseg_mode: '6', tessedit_char_whitelist: NAME_WHITELIST }, // a block (name + subtitle)
    );
  }
  return {
    async readCode(canvas) {
      await use('code');
      const { data } = await worker.recognize(canvas);
      return { text: data.text.trim(), confidence: data.confidence };
    },
    async readName(canvas) {
      await use('name');
      const { data } = await worker.recognize(canvas);
      return { text: data.text.trim(), confidence: data.confidence };
    },
  };
}
