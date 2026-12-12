// H-1102 spike: continuous camera scan of the bottom-left printing code.
// Per tick (two Tesseract workers in parallel): read the code (tight crop where it was last
// found, else a forgiving band; turned bands for Battlefields) -> snap to a known code -> lock
// (one confident exact read, or 2 of the last 3) -> add to pending -> pause (video keeps
// running) -> scan again. After a lock the name is read to confirm; if it points elsewhere and
// the code read was not a confident exact one, a picker asks. When the code cannot be read at
// all, the name area identifies the card and the picker asks which printing. A card left in view
// is not re-added until the frame changes. Frames too soft to read are skipped before OCR.
import { buildIndex, snapCode, nameScore, buildNameIndex, matchNames } from './snap.js';
import { guideRect, cropRect, turnedCrop, ORIENTATIONS, LANDSCAPE_CROPS, preprocess, canvasBoxToVideo, sharpness, createOcr } from './ocr.js';
import * as cam from './camera.js';

const $ = (id) => document.getElementById(id);
const video = $('video');

// ---------- settings ----------
const DEFAULTS = {
  pauseSec: 3.5, // RJ: "waits like 3/4 seconds", read as 3 to 4 s
  framesToLock: 2,
  maxDist: 2,
  nameThreshold: 0.7,
  readName: true,
  watchGapDuringPause: true,
  showCrops: true, // RJ needs to see what the scanner sees
  // Focus (H-1102 follow-up, RJ: "the cameras aren't focusing enough to read the texts")
  guideSize: 0.55, // guide box height as a share of the video height; smaller = hold the card farther away
  minSharpness: 15, // skip OCR only when clearly blurry (Laplacian variance of the code band); 0 = off
  exactDist: 0.3, // lock on one read at this edit distance or less (0 = exact; 0.3 = one O/0-style swap)
  minCodeConf: 60, // ...and only when Tesseract's confidence in those words is at least this
  tightMissLimit: 1, // tight crop misses in a row before going back to the full band
  codeTextPx: 32, // code text height fed to OCR (downscaled on a 4K stream); measured, see README
  nameTextPx: 32, // name text height fed to OCR
  // Round 6 (RJ: full-art cards "not falling back to names"): the name read starts when a sharp
  // card has been in view this long without a lock, whatever the code band is producing.
  nameAfterMs: 1200,
  nameFallbackMin: 0.8, // a name read this close identifies the card on its own (always -> picker)
  evidenceMs: 3000, // code and name reads this recent are combined (a code whose card name matches the name read locks)
  partialPickerMs: 2500, // a partial code read 2 of 3 times with no name agreement after this long -> picker
  adaptiveC: 40, // local-threshold contrast for the 'adapt' binarisation (measured on Riot images, see ocr.js)
  resolution: '4k', // camera request: 4k | 1440p | 1080p
  softGapMs: 800, // soft frames for this long count as "card gone" for the same-card rule
  zoom: null, // hardware zoom; null = 2x when the camera allows it
  deviceId: null, // chosen camera; null = browser default (or the non-ultra-wide back camera)
  // Portrait card crops, as fractions of the guide box. Deliberately generous: the real card is
  // rarely lined up with the box, so the code band is the bottom ~20% plus 10% below the box and
  // the left 2/3; OCR then looks for the code anywhere in it. Landscape cards held turned use
  // LANDSCAPE_CROPS in ocr.js.
  // Name area: the name banner sits at about 53-61% of the card height on Units, Spells and Gear
  // and 66-73% on Legends (Riot images, OGN/SFD/RAD/UNL); the right side holds icons. Round 6, OCR line
  // boxes: Legends 69-77% on base, overnumbered and signed printings alike, Units 52-62% on base,
  // alt-art, overnumbered and special; no variant moves the name. The area now reaches 80%.
  crops: { code: { x: -0.03, y: 0.78, w: 0.68, h: 0.32 }, name: { x: 0.03, y: 0.5, w: 0.75, h: 0.3 } },
  v: 5, // settings version: saves from older builds (stricter crops and gates) are not reused
};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const saved = load('scan.settings', {});
// Saves from older builds: keep only the camera choice and zoom, so the new defaults apply.
let settings = saved.v === DEFAULTS.v
  ? { ...structuredClone(DEFAULTS), ...saved, crops: { ...structuredClone(DEFAULTS.crops), ...saved.crops } }
  : { ...structuredClone(DEFAULTS), deviceId: saved.deviceId ?? null, zoom: saved.zoom ?? null };

// ---------- data ----------
let printings = [], index = [], byCode = new Map(), imageBase = '';
let pending = load('scan.pending', []); // [{ code, count, wrong }]
let log = load('scan.log', { events: [], tickMs: [] });
log.skippedSoft ??= 0;
const saveLog = () => save('scan.log', log);
const savePending = () => { save('scan.pending', pending); renderPending(); };

// ---------- scan state ----------
let workers = []; // two Tesseract workers: [{ name, ocr, canvas, busy }]
let nameIndex = [];
let stream = null;
let running = true;
let phase = 'starting'; // starting | scanning | paused | picker
let recent = []; // the last few non-soft reads (a read with no code counts too)
// The card just added. After a picker correction the card in view still reads as the scanner's
// guess, so both the guess and the choice count as "the card in view".
let lastAdded = new Set(); // codes
let lastAddedName = new Set(); // card names (the name fallback uses its own same-card rule)
let nameGapSeen = true; // the frame changed since lastAddedName (soft gap, or another card read)
let noLockSince = 0; // when the current stretch of sharp frames without a lock began (0 = none)
// Recent reads, combined across jobs and ticks: { at, kind: 'code', codes: [{ p, d }], partial, o, how, raw }
// or { at, kind: 'name', names: [{ card, score }], text }. Cleared on a lock, a picker or a card gone.
let evidence = [];
let nameTurn = 0, cyclePick = 0, binTurn = 0, nameBinTurn = 0; // rotate the jobs
// Binarisation of a crop: 'otsu' (global threshold, background made white), 'flip' (the other
// polarity) or 'adapt' (local threshold for light text on light or busy art; round 6).
let bandBin = {}; // o -> the binarisation that last found the code in that band (forgotten on a miss)
const BINS = ['adapt', 'otsu'];
const binOpts = (bin, textPx) => ({ flip: bin === 'flip', adaptive: bin === 'adapt', adaptiveC: settings.adaptiveC, textPx });
let pickerCtx = null;
let gapSeen = true; // a tick read no code / another code since lastAdded
let pauseUntil = 0;
let unlockAt = 0;
let lastLockAt = 0;
let countdownTimer = 0;
let track = null;
let softSince = 0; // when the current run of too-soft frames started
let cameraMsg = ''; // set while the camera has a problem, so other status text does not hide it
let lastOrient = 'up'; // the orientation that last locked is tried first
const sharpCanvas = document.createElement('canvas');
const nameCanvas = document.createElement('canvas');
// Where the code text was last found, per orientation, in guide-box fractions (learned from
// Tesseract's word boxes on a band hit). Later ticks OCR a tight crop there first.
let tracked = {}; // o -> { x, y, w, h, textH (fraction of the box, along the text height), bin, misses }
const resetTracking = () => { tracked = {}; drawOverlay(); };
// The crop for one strip ('code' or 'name') of a card in orientation o, in guide-box fractions.
const stripFraction = (o, which) => (o === 'up' ? settings.crops[which] : turnedCrop(LANDSCAPE_CROPS[which], o));

// ---------- startup (init() runs at the end of this file, after every const is defined) ----------

async function init() {
  wireUi();
  renderSettings();
  renderPending();
  renderStats();
  applyShowCrops();
  setStatus('Loading card data…');
  try {
    const res = await fetch('printings.json');
    const data = await res.json();
    imageBase = data.imageBase;
    printings = data.printings;
    index = buildIndex(printings);
    byCode = new Map(printings.map((p) => [p.code, p]));
    nameIndex = buildNameIndex(printings);
    window.__scan = { printingsLoaded: printings.length }; // for the local Playwright check
  } catch (e) {
    setStatus(`Could not load printings.json: ${e.message}`, 'bad');
    return;
  }
  startCamera();
  setStatus('Loading the text reader (first time downloads ~ a few MB)…');
  try {
    const progress = (m) => {
      if (m.status && m.progress != null && phase === 'starting' && !cameraMsg) setStatus(`Text reader: ${m.status} ${Math.round(m.progress * 100)}%`);
    };
    const [a, b] = await Promise.all([createOcr(progress), createOcr()]);
    workers = [
      { name: 'A', ocr: a, canvas: document.createElement('canvas'), busy: false },
      { name: 'B', ocr: b, canvas: document.createElement('canvas'), busy: false },
    ];
    window.__scan.ocrReady = true;
    setStatus(cameraMsg || 'Looking for a card… hold its bottom-left corner in the orange box', cameraMsg ? 'bad' : '');
  } catch (e) {
    setStatus(`Text reader failed to load: ${e.message}`, 'bad');
    return;
  }
  phase = 'scanning';
  unlockAt = performance.now();
  loop();
}

async function startCamera(deviceId = settings.deviceId) {
  const msg = $('camera-msg');
  msg.hidden = true;
  if (!navigator.mediaDevices?.getUserMedia) {
    return cameraProblem('This browser has no camera access here. Open the page over HTTPS in Chrome or Safari on your phone.');
  }
  stopCamera();
  tracked = {}; // a new camera means new geometry
  const slow = setTimeout(() => cameraProblem('Still waiting for the camera. Allow camera access in the prompt or in the browser settings.', true), 10000);
  try {
    try {
      stream = await cam.openCamera(deviceId, settings.resolution);
    } catch (e) {
      if (!deviceId) throw e;
      settings.deviceId = null; // the saved camera is gone; fall back to the default
      save('scan.settings', settings);
      stream = await cam.openCamera(null, settings.resolution);
    }
    clearTimeout(slow);
    msg.hidden = true;
    cameraMsg = '';
    track = stream.getVideoTracks()[0];
    // First run: if the browser opened the ultra-wide, switch to another back camera once.
    if (!deviceId) {
      const better = cam.betterThanUltra(track, await cam.backCameras().catch(() => []));
      if (better) return startCamera(better.deviceId);
    }
    video.srcObject = stream;
    await video.play().catch(() => {});
    video.addEventListener('loadedmetadata', layoutStage);
    layoutStage();
    await setupCameraTools();
    window.__scan.camera = 'on';
  } catch (e) {
    clearTimeout(slow);
    const denied = e.name === 'NotAllowedError' || e.name === 'SecurityError';
    const none = e.name === 'NotFoundError' || e.name === 'OverconstrainedError' || e.name === 'NotReadableError';
    cameraProblem(
      denied ? 'Camera access was denied. Allow the camera for this site in your browser settings, then try again.'
        : none ? 'No usable camera was found (or another app is using it).'
          : `The camera could not start: ${e.name || e.message}`,
    );
  }
}

function stopCamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  track = null;
}

function cameraProblem(text, keepWaiting = false) {
  cameraMsg = text;
  $('camera-msg-text').textContent = text;
  $('camera-msg').hidden = false;
  $('camera-retry').hidden = keepWaiting;
  if (window.__scan) window.__scan.camera = 'problem';
  setStatus(text, 'bad');
}

// Focus, zoom, lens, manual focus and torch: each control shows only when the camera offers it.
async function setupCameraTools() {
  const c = cam.caps(track);
  await cam.continuousFocus(track);

  // Lens picker
  const cams = await cam.backCameras().catch(() => []);
  const sel = $('cam-select');
  sel.replaceChildren(...cams.map((d, i) => new Option(d.label || `Camera ${i + 1}`, d.deviceId)));
  sel.value = cam.settingsOf(track).deviceId ?? '';
  $('cam-select-wrap').hidden = cams.length < 2;
  sel.onchange = () => {
    settings.deviceId = sel.value;
    settings.zoom = null; // zoom ranges differ per lens
    save('scan.settings', settings);
    startCamera(sel.value);
  };

  // Hardware zoom: default 2x when the range allows, so the card can sit beyond the minimum focus distance.
  const zr = c.zoom;
  const zoomInput = $('zoom');
  if (zr && zr.max > zr.min) {
    Object.assign(zoomInput, { min: zr.min, max: zr.max, step: zr.step || 0.1 });
    const want = settings.zoom ?? Math.min(zr.max, Math.max(zr.min, 2));
    zoomInput.value = want;
    await cam.setZoom(track, want);
    const show = () => { $('zoom-label').textContent = `Zoom ${Number(zoomInput.value).toFixed(1)}×`; };
    show();
    zoomInput.oninput = async () => {
      show();
      settings.zoom = Number(zoomInput.value);
      resetTracking();
      save('scan.settings', settings);
      await cam.setZoom(track, settings.zoom);
      renderCamInfo();
    };
    $('zoom-wrap').hidden = false;
  } else $('zoom-wrap').hidden = true;

  // Manual focus fallback
  const fd = c.focusDistance;
  const mf = $('mf');
  if (fd && fd.max > fd.min && (c.focusMode ?? []).includes('manual')) {
    Object.assign(mf, { min: fd.min, max: fd.max, step: fd.step || (fd.max - fd.min) / 100 });
    mf.value = cam.settingsOf(track).focusDistance ?? fd.min;
    $('mf-label').textContent = 'Manual focus (off: auto)';
    mf.oninput = async () => {
      await cam.setManualFocus(track, Number(mf.value));
      $('mf-label').textContent = `Manual focus ${Number(mf.value).toFixed(2)}`;
      $('btn-af').hidden = false;
      renderCamInfo();
    };
    $('btn-af').onclick = async () => {
      await cam.continuousFocus(track);
      $('mf-label').textContent = 'Manual focus (off: auto)';
      $('btn-af').hidden = true;
      renderCamInfo();
    };
    $('mf-wrap').hidden = false;
  } else $('mf-wrap').hidden = true;

  // Torch
  const btn = $('btn-torch');
  btn.hidden = !c.torch;
  btn.setAttribute('aria-pressed', 'false');
  btn.textContent = 'Torch off';
  btn.onclick = async () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    if (await cam.setTorch(track, on)) {
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Torch on' : 'Torch off';
    }
  };
  renderCamInfo();
}

function renderCamInfo() {
  const info = track ? cam.describe(track) : null;
  if (window.__scan) window.__scan.cameraInfo = info;
  $('cam-info').textContent = info ? JSON.stringify(info, null, 1) : 'No camera.';
}

// Tap the video to focus there; a ring shows where.
async function tapToFocus(e) {
  if (!track) return;
  const r = $('stage').getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
  const ring = $('focus-ring');
  ring.style.left = `${x * 100}%`;
  ring.style.top = `${y * 100}%`;
  ring.hidden = false;
  ring.classList.remove('pulse');
  void ring.offsetWidth;
  ring.classList.add('pulse');
  clearTimeout(tapToFocus.t);
  tapToFocus.t = setTimeout(() => { ring.hidden = true; }, 1200);
  const how = await cam.focusAt(track, x, y);
  $('focus-how').textContent = `Tap focus: ${how}`;
  renderCamInfo();
}

// The stage takes the video's own aspect ratio, so overlay percentages line up with video pixels.
function layoutStage() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return;
  const stage = $('stage');
  stage.style.aspectRatio = `${vw} / ${vh}`;
  stage.style.width = `min(100%, calc(62vh * ${vw / vh}))`;
  drawOverlay();
}

function drawOverlay() {
  const vw = video.videoWidth || 1080, vh = video.videoHeight || 1440;
  const g = guideRect(vw, vh, settings.guideSize);
  place($('guide'), g, vw, vh);
  place($('crop-code'), cropRect(g, stripFraction('up', 'code')), vw, vh);
  place($('crop-name'), cropRect(g, stripFraction('up', 'name')), vw, vh);
  place($('crop-code-cw'), cropRect(g, stripFraction('cw', 'code')), vw, vh);
  place($('crop-code-ccw'), cropRect(g, stripFraction('ccw', 'code')), vw, vh);
  for (const o of Object.keys(ORIENTATIONS)) {
    const el = $(`track-${o}`);
    el.hidden = !tracked[o];
    if (tracked[o]) place(el, cropRect(g, tightFraction(o)), vw, vh);
  }
  $('overlay').classList.toggle('hide-crops', !settings.showCrops);
}

function place(el, r, vw, vh) {
  Object.assign(el.style, { left: `${(r.x / vw) * 100}%`, top: `${(r.y / vh) * 100}%`, width: `${(r.w / vw) * 100}%`, height: `${(r.h / vh) * 100}%` });
}

// ---------- the loop ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function loop() {
  for (;;) {
    if (!running || !workers.length || video.readyState < 2 || !video.videoWidth || document.hidden || phase === 'picker') { await sleep(100); continue; }
    if (phase === 'paused') {
      if (performance.now() >= pauseUntil) endPause();
      else if (!settings.watchGapDuringPause) { await sleep(100); continue; }
    }
    try {
      const r = await tick();
      if (r) handle(r);
      else await sleep(15); // both workers busy (a job from an earlier tick is finishing)
    } catch (e) {
      setStatus(`Read failed: ${e.message}`, 'bad');
      await sleep(500);
    }
    await nextFrame(); // the next tick starts only after this one finished
  }
}

// ---------- two OCR workers ----------
// Each worker has its own canvas, so two reads never draw over each other. A job marks its
// worker busy until it finishes; a tick only hands jobs to free workers.
function runJob(w, job) {
  w.busy = true;
  return job(w).finally(() => { w.busy = false; });
}
async function acquireWorker() {
  for (;;) {
    const w = workers.find((x) => !x.busy);
    if (w) { w.busy = true; return w; } // marked busy before anything else can take it
    await sleep(15);
  }
}

// Resolves with the first attempt that hits (a full code snapped, or a strong name match), or
// with null once every job has finished without one. A partial code is not a hit: the other job
// may still read the whole code. Jobs still running keep their worker busy.
function firstHit(promises, attempts) {
  return new Promise((resolve) => {
    let left = promises.length;
    for (const p of promises) {
      p.then((a) => {
        attempts.push(a);
        if ((a.snap?.printing && !a.snap.partial) || a.nameHit) resolve(a);
      }).catch(() => {}).finally(() => { if (--left === 0) resolve(null); });
    }
  });
}

// ---------- one tick ----------
// Sharpness gate on the band of the preferred orientation, then up to two jobs in parallel:
//  1. the preferred orientation: a tight crop where the code was last found, else the full band
//     (with the binarisation that last worked there, else 'adapt' and 'otsu' in turn);
//  2. a rotating second job: the band behind a tight read, the upright band in the other
//     binarisations, the turned bands of a Battlefield; and once a sharp card has been in view
//     nameAfterMs without a lock, the name area on 2 of 3 ticks.
// During the pause only job 1 runs (it only watches for the card to change).
// Stage times go to log.stages (phone timing, round 6): sharpness (a small frame grab), then per
// job the frame grab + scale (drawMs), the binarisation (binMs) and OCR (ocrMs), per worker.
async function tick() {
  const vw = video.videoWidth, vh = video.videoHeight;
  const g = guideRect(vw, vh, settings.guideSize);
  const t0 = performance.now();
  const lastHit = [...recent].reverse().find((x) => x.snap?.printing);
  const pref = lastHit ? lastHit.orient : lastOrient;
  const prefBand = cropRect(g, stripFraction(pref, 'code'), vw, vh);
  const sharp = sharpness(video, prefBand, sharpCanvas);
  const sharpMs = Math.round(performance.now() - t0);
  renderSharp(sharp);
  if (settings.minSharpness > 0 && sharp < settings.minSharpness) {
    log.skippedSoft++;
    renderLive(null, sharp);
    return { skipped: true, sharp, attempts: [], ms: Math.round(performance.now() - t0) };
  }
  const free = workers.filter((w) => !w.busy);
  if (!free.length) return null;
  const jobs = planJobs(g, pref).slice(0, free.length);
  const stage = { t: Math.round(performance.now()), phase, sharpMs, ms: null, jobs: [] };
  log.stages ??= [];
  log.stages.push(stage);
  if (log.stages.length > 1500) log.stages.splice(0, log.stages.length - 1500);
  const timed = (w, job) => runJob(w, job).then((a) => {
    stage.jobs.push({ w: w.name, how: a.how, o: a.o, bin: a.bin, drawMs: a.drawMs, binMs: a.binMs, ocrMs: a.ocrMs, hit: a.snap?.printing ? (a.snap.partial ? 'partial' : 'code') : a.nameHit ? 'name' : null });
    return a;
  });
  const attempts = [];
  const hit = await firstHit(jobs.map((job, i) => timed(free[i], job)), attempts);
  const ms = Math.round(performance.now() - t0);
  stage.ms = ms;
  log.tickMs.push(ms);
  if (log.tickMs.length > 3000) log.tickMs.splice(0, log.tickMs.length - 3000);
  const codes = attempts.filter((a) => a.how !== 'name');
  const codeRead = hit && !hit.nameHit ? hit
    : codes.find((a) => a.snap?.printing && a.o === pref) ?? codes.find((a) => a.snap?.printing) ?? codes.find((a) => a.o === pref) ?? codes[0];
  renderLive(hit ?? codeRead ?? attempts[0], sharp);
  return {
    orient: codeRead?.o ?? pref, code: codeRead?.code ?? null, snap: codeRead?.snap ?? { printing: null, reason: 'no code read' },
    bin: codeRead?.bin, how: codeRead?.how, codeConf: codeRead?.codeConf ?? null,
    ms, sharp, attempts, g,
  };
}

function planJobs(g, pref) {
  const jobs = [];
  const tr = tracked[pref];
  const useTight = tr && tr.misses < settings.tightMissLimit;
  const bin = bandBin[pref] ?? BINS[binTurn++ % BINS.length];
  jobs.push(useTight ? (w) => readTight(w, g, pref, tr) : (w) => readBand(w, g, pref, bin));
  if (phase !== 'scanning') return jobs; // the pause: one cheap read only
  // RJ (round 6): "it's not falling back to names". The old trigger (code misses in a row) never
  // fired on full-art cards, because their noisy band kept producing near-codes. Now the trigger
  // is time without a lock; the third tick keeps the other code reads (Battlefields) going.
  const noLockMs = noLockSince ? performance.now() - noLockSince : 0;
  if (settings.readName && noLockMs >= settings.nameAfterMs && nameTurn++ % 3 !== 2) {
    jobs.push((w) => readNameJob(w, g));
    return jobs;
  }
  const cycle = [];
  if (useTight) cycle.push((w) => readBand(w, g, pref, bin));
  if (pref === 'up') for (const b of ['adapt', 'otsu', 'flip']) if (b !== bin) cycle.push((w) => readBand(w, g, 'up', b));
  for (const o of Object.keys(ORIENTATIONS)) if (o !== pref) cycle.push((w) => readBand(w, g, o, bandBin[o] ?? BINS[cyclePick % 2]));
  jobs.push(cycle[cyclePick++ % cycle.length]);
  return jobs;
}

// Snap, with the guard that a turned read must match a landscape printing and an upright read a
// portrait one (codes are unique, so this only rules out false matches).
function snapFor(text, o) {
  let snap = snapCode(text, index, settings.maxDist);
  if (snap.printing && snap.printing.landscape !== ORIENTATIONS[o].landscape) {
    snap = { ...snap, printing: null, reason: `orientation mismatch (${snap.printing.code} read ${o})` };
  }
  return snap;
}

// Scale so the code text is about codeTextPx tall (it is about 1.8% of the card height); on a 4K
// stream this downscales, which keeps OCR fast.
const bandScale = (g) => Math.min(4, Math.max(0.2, settings.codeTextPx / (0.018 * g.h)));

async function readBand(w, g, o, bin) {
  const band = cropRect(g, stripFraction(o, 'code'), video.videoWidth, video.videoHeight);
  const info = preprocess(video, band, w.canvas, { angle: ORIENTATIONS[o].angle, scale: bandScale(g), ...binOpts(bin, settings.codeTextPx) });
  const t = performance.now();
  const code = await w.ocr.readCode(w.canvas, '11', true);
  const ocrMs = Math.round(performance.now() - t);
  const snap = snapFor(code.text, o);
  let codeConf = code.confidence;
  if (snap.printing && !snap.partial) {
    bandBin[o] = bin;
    codeConf = learn(g, o, code.boxes, info, snap, bin) ?? code.confidence;
    showCrop(w.canvas);
  } else if (bandBin[o] === bin) delete bandBin[o]; // stopped working (another card): try them in turn again
  noteCode(snap, o, 'band', code.text);
  return { o, code, snap, bin, how: 'band', codeConf, drawMs: info.drawMs, binMs: info.binMs, ocrMs };
}

async function readTight(w, g, o, tr) {
  const rect = cropRect(g, tightFraction(o), video.videoWidth, video.videoHeight);
  const textPx = tr.textH * (ORIENTATIONS[o].landscape ? g.w : g.h);
  const scale = Math.min(4, Math.max(0.2, settings.codeTextPx / Math.max(1, textPx)));
  const info = preprocess(video, rect, w.canvas, { angle: ORIENTATIONS[o].angle, scale, ...binOpts(tr.bin, settings.codeTextPx) });
  const t = performance.now();
  const code = await w.ocr.readCode(w.canvas, '7');
  const ocrMs = Math.round(performance.now() - t);
  const snap = snapFor(code.text, o);
  if (snap.printing && !snap.partial) { tr.misses = 0; log.tightHits = (log.tightHits ?? 0) + 1; showCrop(w.canvas); }
  else {
    tr.misses++;
    log.tightMisses = (log.tightMisses ?? 0) + 1;
    if (tr.misses >= settings.tightMissLimit) {
      const raw = code.text.replace(/\s+/g, ' ').trim();
      trackDrop(o, !raw ? 'tight read nothing' : snap.printing ? `tight read only part of the code (${snap.parsed.code})`
        : snap.parsed ? `tight read no known code (${snap.reason})` : 'tight read no code-like text', raw);
    }
  }
  noteCode(snap, o, 'tight', code.text);
  return { o, code, snap, bin: tr.bin, how: 'tight', codeConf: code.confidence, drawMs: info.drawMs, binMs: info.binMs, ocrMs };
}

// Why the tracked spot was dropped (round 6 instrumentation: 17 tight hits vs 36 misses on RJ's phone).
function trackDrop(o, reason, raw = null) {
  log.trackDrops ??= [];
  log.trackDrops.push({ time: new Date().toISOString(), o, reason, raw: raw ? raw.slice(0, 60) : null, phase });
  if (log.trackDrops.length > 500) log.trackDrops.shift();
}

// Name area: Tesseract lines, each matched against every card name. The local threshold and Otsu
// take turns: Otsu loses names on gradient banners (Herald of the Arcane OGN-265: the white text
// and the yellow half of the banner fall on the same side), the local one is a little weaker on
// some plain cards.
async function readNameJob(w, g) {
  const rect = cropRect(g, settings.crops.name, video.videoWidth, video.videoHeight);
  const bin = BINS[nameBinTurn++ % BINS.length];
  const info = preprocess(video, rect, w.canvas, { scale: nameScale(g), ...binOpts(bin, settings.nameTextPx) });
  const t = performance.now();
  const name = await w.ocr.readName(w.canvas);
  const ocrMs = Math.round(performance.now() - t);
  const matches = matchNames(name.text, nameIndex);
  const top = matches[0];
  const nameHit = !!top && top.score >= settings.nameFallbackMin;
  if (top && top.score >= settings.nameThreshold) showName(w.canvas);
  noteName(matches, name.text);
  return { o: 'up', how: 'name', bin, nameText: name.text, matches, nameHit, snap: null, drawMs: info.drawMs, binMs: info.binMs, ocrMs };
}
// The name text is about 3% of the card height.
const nameScale = (g) => Math.min(2, Math.max(0.2, settings.nameTextPx / (0.03 * g.h)));

// ---------- evidence: code + name ----------
function noteCode(snap, o, how, text) {
  if (phase !== 'scanning') return;
  const codes = (snap.top ?? []).filter((x) => x.dist <= settings.maxDist && x.printing.landscape === ORIENTATIONS[o].landscape).map((x) => ({ p: x.printing, d: x.dist }));
  if (codes.length) evidence.push({ at: performance.now(), kind: 'code', codes, partial: !!snap.partial, o, how, raw: text });
}
function noteName(matches, text) {
  if (phase !== 'scanning') return;
  const names = matches.filter((m) => m.score >= settings.nameThreshold);
  if (names.length) evidence.push({ at: performance.now(), kind: 'name', names, text });
}
function freshEvidence() {
  const now = performance.now();
  evidence = evidence.filter((e) => now - e.at <= settings.evidenceMs);
  return evidence;
}
const nameBlocked = (name) => lastAddedName.has(name) && !nameGapSeen;
// A code candidate (even partial, low confidence or not the closest) whose card name matches a
// name read: two independent reads agree, so it locks without the picker. Closest code first,
// then the better name.
function agreement() {
  const ev = freshEvidence();
  const names = new Map();
  for (const e of ev) if (e.kind === 'name') for (const m of e.names) names.set(m.card.name, Math.max(names.get(m.card.name) ?? 0, m.score));
  if (!names.size) return null;
  let best = null;
  for (const e of ev) {
    if (e.kind !== 'code') continue;
    for (const c of e.codes) {
      const s = names.get(c.p.name);
      if (s == null) continue;
      const key = c.d - s;
      if (!best || key < best.key) best = { key, p: c.p, d: c.d, nameScore: s, e, nameText: ev.find((x) => x.kind === 'name' && x.names.some((m) => m.card.name === c.p.name)).text };
    }
  }
  return best;
}
// The latest strong name read (identifies a card by itself; always goes to the picker).
function strongName() {
  const ev = freshEvidence();
  for (let i = ev.length - 1; i >= 0; i--) {
    const e = ev[i];
    if (e.kind === 'name' && e.names[0].score >= settings.nameFallbackMin) return e;
  }
  return null;
}

function showCrop(canvas) {
  if (!settings.showCrops) return;
  const cv = $('cv-code');
  cv.width = canvas.width; cv.height = canvas.height;
  cv.getContext('2d').drawImage(canvas, 0, 0);
}
function showName(canvas) {
  if (!settings.showCrops) return;
  const cv = $('cv-name');
  cv.width = canvas.width; cv.height = canvas.height;
  cv.getContext('2d').drawImage(canvas, 0, 0);
}

// The tight crop: the learned code box plus ~40% of the text height above and below and ~15% of
// its length at each end. For a turned card the text runs along the box's height.
function tightFraction(o) {
  const tr = tracked[o];
  const turned = ORIENTATIONS[o].landscape;
  const padH = 0.4 * tr.textH, padL = 0.15 * (turned ? tr.h : tr.w);
  return turned
    ? { x: tr.x - padH, y: tr.y - padL, w: tr.w + 2 * padH, h: tr.h + 2 * padL }
    : { x: tr.x - padL, y: tr.y - padH, w: tr.w + 2 * padL, h: tr.h + 2 * padH };
}

// Find the words that make up the snapped code (a whole line, or 1 to 3 words in a row), store
// their box in guide-box fractions for this orientation, and return their mean confidence.
function learn(g, o, boxes, info, snap, bin) {
  if (!boxes) return null;
  const want = snap.printing.code;
  const ok = (text) => snapFor(text, o).printing?.code === want;
  let group = boxes.lines.find((l) => ok(l.text) && l.words.length <= 4)?.words;
  const ws = boxes.words;
  for (let i = 0; !group && i < ws.length; i++) {
    for (const [a, b] of [[i, i], [i - 1, i], [i, i + 1], [i - 1, i + 1]]) {
      if (a < 0 || b >= ws.length) continue;
      if (ok(ws.slice(a, b + 1).map((x) => x.text).join(' '))) { group = ws.slice(a, b + 1); break; }
    }
  }
  if (!group?.length) { log.learnFailed = (log.learnFailed ?? 0) + 1; return null; }
  const box = { x0: Math.min(...group.map((x) => x.bbox.x0)), y0: Math.min(...group.map((x) => x.bbox.y0)), x1: Math.max(...group.map((x) => x.bbox.x1)), y1: Math.max(...group.map((x) => x.bbox.y1)) };
  const v = canvasBoxToVideo(box, info);
  const turned = ORIENTATIONS[o].landscape;
  const old = tracked[o];
  const nx = (v.x - g.x) / g.w, ny = (v.y - g.y) / g.h;
  if (old && (Math.abs(old.x - nx) > 0.05 || Math.abs(old.y - ny) > 0.03)) trackDrop(o, `moved: a band read found the code elsewhere (${old.misses} tight misses before)`);
  tracked[o] = {
    x: (v.x - g.x) / g.w, y: (v.y - g.y) / g.h, w: v.w / g.w, h: v.h / g.h,
    textH: turned ? v.w / g.w : v.h / g.h, // text height runs across the box for a turned card
    bin, misses: 0,
  };
  log.learned = (log.learned ?? 0) + 1;
  drawOverlay();
  return group.reduce((s, x) => s + (x.confidence ?? 0), 0) / group.length;
}

// Under the video: resolution, sharpness and the last raw text, so RJ sees what it sees.
function renderLive(a, sharp) {
  const res = `${video.videoWidth}×${video.videoHeight} · sharp ${sharp}`;
  if (!a) { $('live').textContent = `${res} · (soft, skipped)`; return; }
  if (a.how === 'name') {
    const top = a.matches?.[0];
    $('live').textContent = `${res} · name (${a.bin}) read: "${a.nameText.replace(/\s+/g, ' ').slice(0, 50)}"${top ? ` → ${top.card.name} (${top.score})` : ''}`;
    return;
  }
  const raw = a.code ? a.code.text.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
  $('live').textContent = `${res} · ${a.how ?? ''} (${a.bin ?? '–'}) read: ${raw ? `"${raw}"` : '(nothing)'}${a.snap?.printing ? ` → ${a.snap.printing.code}` : ''}`;
}

// ---------- decisions ----------
// Order (round 6):
//  1. a code candidate and a name read agree -> lock ("code + name"), no picker;
//  2. a full code read -> the same-card rule, then exact code / 2 of the last 3;
//  3. a strong name read (>= nameFallbackMin) with no agreeing code -> the picker with every
//     printing of that name;
//  4. a partial code read ("SFD 203/2", "SFD 203") never locks by itself: 2 of the last 3 plus a
//     name agreement (1), or after partialPickerMs the picker with that card's printings.
function handle(r) {
  // Per-tick timing for the local check and the debug panel (last 200 ticks, not saved).
  const tried = attemptsText(r.attempts);
  (window.__scan.ticks ??= []).push({ ms: r.ms, tried: r.skipped ? 'soft' : tried, phase });
  if (window.__scan.ticks.length > 200) window.__scan.ticks.shift();
  if (r.skipped) return handleSoft(r);
  softSince = 0;
  const now = performance.now();
  if (phase === 'scanning' && !noLockSince) noLockSince = now;
  const p = r.snap.printing;
  const full = p && !r.snap.partial;
  const c = full ? p.code : null;
  if (!lastAdded.has(p?.code ?? null)) gapSeen = true; // no code, or another card: the last one has left the frame
  if (full && !lastAddedName.has(p.name)) nameGapSeen = true;
  const named = phase === 'scanning' ? strongName() : null;
  const agree = phase === 'scanning' ? agreement() : null;
  const agreeOk = agree && !(lastAdded.has(agree.p.code) && !gapSeen) && !nameBlocked(agree.p.name);
  let note;

  if (phase === 'paused') {
    note = 'paused (only watching for the card to change)';
  } else if (agreeOk) {
    const t = { ...r, code: { text: agree.e.raw }, orient: agree.e.o, how: agree.e.how, snap: { ...r.snap, printing: agree.p, dist: agree.d, partial: agree.e.partial } };
    lock([t], 'code + name', { rawName: agree.nameText, nameScore: agree.nameScore, nameConfirm: true });
    note = `locked (code + name: ${agree.p.code}, name ${agree.nameScore})`;
  } else if (c && lastAdded.has(c) && !gapSeen) {
    recent = [];
    note = 'same card still in view, not counted again';
    setStatus(`Same card still in view (${c}). Swap in the next card.`, 'warn');
  } else if (c) {
    pushRecent(r);
    const rule = lockRule(r, c);
    if (rule) {
      lock(recent.filter((x) => x.snap.printing?.code === c && !x.snap.partial), rule);
      note = `locked (${rule})`;
    } else {
      note = `read ${c}; ${recent.filter((x) => x.snap.printing?.code === c).length}/${settings.framesToLock} of the last ${recent.length}`;
      setStatus(`Reading… ${c}`, '');
    }
  } else if (named) {
    const card = named.names[0].card;
    if (nameBlocked(card.name)) {
      note = `name ${card.name}: same card still in view`;
      setStatus(`Same card still in view (${card.name}). Swap in the next card.`, 'warn');
    } else {
      note = `name only: ${card.name} (${named.names[0].score})`;
      openNamePicker(named, r);
    }
  } else if (p) {
    pushRecent(r);
    const n = recent.filter((x) => x.snap.printing?.code === p.code).length;
    const waited = noLockSince ? now - noLockSince : 0;
    if (n >= settings.framesToLock && waited >= settings.partialPickerMs && !nameBlocked(p.name) && !(lastAdded.has(p.code) && !gapSeen)) {
      note = `partial ${r.snap.parsed.code} -> ${p.code}, ${n} of the last ${recent.length}, no name agreement: picker`;
      openPartialPicker(r);
    } else {
      note = `partial read ${r.snap.parsed.code} (could be ${p.code}); needs the name to agree`;
      setStatus(`Reading… part of a code (${r.snap.parsed.code})`, '');
    }
  } else {
    pushRecent(r);
    note = r.snap.parsed ? `no match: ${r.snap.reason}` : 'no code read';
    setStatus('Looking for a card… hold it upright in the white box', '');
  }
  renderDebug(r, note);
}

function pushRecent(r) {
  recent.push(r);
  if (recent.length > settings.framesToLock + 1) recent.shift();
}

const attemptsText = (attempts = []) => attempts.map((a) => `${a.o}(${a.how} ${a.bin ?? ''} ${a.snap?.printing ? (a.snap.partial ? 'partial' : 'hit') : a.nameHit ? 'hit' : 'miss'})`).join('+');

// Lock rules for a full code read: one read is enough when the code reads exactly (or with one
// O/0-style swap) AND Tesseract is confident about those words; otherwise the same code on
// framesToLock of the last framesToLock + 1 reads. A partial read is never "exact" and never
// counts here (see handle).
function lockRule(r, c) {
  if (!r.snap.partial && r.snap.dist <= settings.exactDist && (r.codeConf ?? 0) >= settings.minCodeConf) return 'exact code';
  const n = recent.filter((x) => x.snap.printing?.code === c && !x.snap.partial).length;
  if (n >= settings.framesToLock) return `${n} of last ${recent.length}`;
  return null;
}

// A soft frame is neutral (keeps the reads and the same-card rule) unless frames stay soft
// for softGapMs: then the card has most likely left the frame (an empty table is also "soft").
function handleSoft(r) {
  const now = performance.now();
  softSince ||= now;
  let note = `too soft to read (${r.sharp} < ${settings.minSharpness}), skipped`;
  if (now - softSince >= settings.softGapMs) {
    if (lastAdded.size && !gapSeen) note += '; soft long enough: counts as card gone';
    gapSeen = true;
    nameGapSeen = true;
    recent = [];
    evidence = [];
    noLockSince = 0;
  }
  if (phase === 'scanning' && running) setStatus('Focusing… hold the card steady, about 20–30 cm away (tap to focus)', 'warn');
  renderDebug(r, note);
}

function renderSharp(v) {
  const t = settings.minSharpness || 40;
  $('sharp-fill').style.width = `${Math.min(100, (v / (t * 4)) * 100)}%`;
  const ok = v >= (settings.minSharpness || 0);
  $('sharp-fill').className = ok ? 'ok' : 'soft';
  $('sharp-text').textContent = `${ok ? 'sharp' : 'soft'} (${v})`;
}

function addToPending(code, delta = 1) {
  const row = pending.find((x) => x.code === code);
  if (row) row.count += delta;
  else if (delta > 0) pending.unshift({ code, count: delta, wrong: false });
  pending = pending.filter((x) => x.count > 0);
  savePending();
  return pending.find((x) => x.code === code)?.count ?? 0;
}

function lock(ticks, rule, extra = {}) {
  const last = ticks[ticks.length - 1];
  const p = last.snap.printing;
  const now = performance.now();
  const count = addToPending(p.code);
  const event = {
    type: 'lock',
    time: new Date().toISOString(),
    code: p.code,
    name: p.name,
    rawCode: last.code?.text ?? null,
    rawName: null,
    parsed: last.snap.parsed?.code ?? null,
    dist: last.snap.dist,
    runnerUp: last.snap.runnerUp,
    nameScore: null,
    nameConfirm: null,
    flag: '',
    lockRule: rule,
    readHow: last.how,
    ticksToLock: ticks.length,
    bin: last.bin ?? null,
    partial: !!last.snap.partial,
    msSinceUnlock: Math.round(now - unlockAt),
    msSincePrevLock: lastLockAt ? Math.round(now - lastLockAt) : null,
    ocrMs: ticks.map((t) => t.ms),
    sharpness: ticks.map((t) => t.sharp),
    orientation: last.orient,
    attempts: ticks.map((t) => attemptsText(t.attempts)),
    zoom: cam.settingsOf(track).zoom ?? null,
    codeConfidence: Math.round(last.codeConf ?? 0),
    textPx: settings.codeTextPx,
    ...extra,
  };
  log.events.push(event);
  saveLog();
  renderStats();

  lastAdded = new Set([p.code]);
  lastAddedName = new Set([p.name]);
  lastOrient = last.orient;
  gapSeen = false;
  nameGapSeen = false;
  lastLockAt = now;
  recent = [];
  evidence = [];
  noLockSince = 0;
  phase = 'paused';
  pauseUntil = now + settings.pauseSec * 1000;
  showLock(p, '', count);
  navigator.vibrate?.(80);
  // Name cross-check after the lock, on a free worker, from a snapshot of this frame. It never
  // delays the lock or the pause; it only sets the flag, or opens the picker when the name points
  // elsewhere and the code read was not a confident exact one.
  if (settings.readName && rule !== 'code + name') { // "code + name" already read the name
    const g = last.g;
    preprocess(video, cropRect(g, stripFraction(last.orient, 'name'), video.videoWidth, video.videoHeight), nameCanvas,
      { angle: ORIENTATIONS[last.orient].angle, scale: nameScale(g), ...binOpts('adapt', settings.nameTextPx) });
    postLockNameCheck({ printing: p, event, lockedAt: now, snapTop: last.snap.top ?? [] });
  }
}

async function postLockNameCheck(job) {
  const w = await acquireWorker();
  const t0 = performance.now();
  let name;
  try { name = await w.ocr.readName(nameCanvas); } finally { w.busy = false; }
  const p = job.printing;
  const matches = matchNames(name.text, nameIndex);
  const own = matches.find((m) => m.card.name === p.name);
  const score = own?.score ?? nameScore(name.text, p);
  const nameConfirm = score >= settings.nameThreshold;
  const other = matches.find((m) => m.card.name !== p.name && m.score >= settings.nameThreshold && m.score > score);
  const flag = nameConfirm ? '' : other ? `Name looks like "${other.card.name}".` : 'Name not confirmed.';
  Object.assign(job.event, { rawName: name.text, nameScore: score, nameConfirm, flag, nameMs: Math.round(performance.now() - t0) });
  saveLog();
  renderStats();
  showName(nameCanvas);
  const stillShowing = phase === 'paused' && lastLockAt === job.lockedAt;
  if (stillShowing) $('lock-flag').textContent = flag;
  // "Not confirmed" (RJ: ask the user): the name read found another card's name or no name,
  // AND the code read was not a confident exact read.
  const confidentExact = job.event.lockRule === 'exact code';
  if (!nameConfirm && !confidentExact && stillShowing) {
    const options = pickerOptions(p, { snapTop: job.snapTop, matches });
    openPicker({ mode: 'confirm', reason: other ? `name looks like ${other.card.name}` : 'name not found', best: p, options, event: job.event });
  }
}

// Picker options (round 6): every printing of the best guess's card first (base, alt-art,
// overnumbered, signed), then every printing of each other card the name read matched, then the
// other close codes. Up to PICKER_MAX besides the best guess.
const PICKER_MAX = 9;
const printingsOf = (name) => printings.filter((x) => x.name === name);
function optionList(best, groups) {
  const seen = new Set([best.code]);
  const out = [];
  const add = (p) => { if (p && !seen.has(p.code) && out.length < PICKER_MAX) { seen.add(p.code); out.push(p); } };
  for (const p of printingsOf(best.name)) add(p);
  for (const group of groups) for (const p of group) add(p);
  return out;
}

function pickerOptions(best, { snapTop = [], matches = [] }) {
  return optionList(best, [
    ...matches.filter((m) => m.card.name !== best.name && m.score >= 0.6).map((m) => printingsOf(m.card.name)),
    snapTop.map((t) => t.printing),
  ]);
}

// Name only: the card's printings, then other names that matched, then code candidates seen.
function openNamePicker(named, r) {
  const matches = named.names;
  const card = matches[0].card;
  const best = card.printings[0];
  const codes = freshEvidence().filter((e) => e.kind === 'code').flatMap((e) => e.codes.map((c) => c.p));
  const options = optionList(best, [...matches.slice(1).filter((m) => m.score >= 0.6).map((m) => printingsOf(m.card.name)), codes]);
  openPicker({ mode: 'name', kind: 'name', reason: `name only: ${card.name} (${matches[0].score})`, best, options, nameText: named.text, g: r.g });
}

// Partial code, no name agreement: the card it most likely is, its printings, the other cards
// whose codes start the same way, and any names read.
function openPartialPicker(r) {
  const best = r.snap.printing;
  const near = (r.snap.top ?? []).filter((t) => t.dist <= settings.maxDist).map((t) => t.printing);
  const names = freshEvidence().filter((e) => e.kind === 'name').flatMap((e) => e.names.map((m) => m.card.name));
  const options = optionList(best, [near, ...near.map((p) => printingsOf(p.name)), ...names.map(printingsOf)]);
  openPicker({ mode: 'name', kind: 'partial', rule: 'partial code + picker', reason: `partial code ${r.snap.parsed.code}`, best, options, nameText: null, rawCode: r.code?.text ?? null, g: r.g });
}

// ---------- "Is this the right card?" picker (RJ) ----------
function openPicker(ctx) {
  phase = 'picker';
  clearInterval(countdownTimer);
  ctx.openedAt = performance.now();
  pickerCtx = ctx;
  $('lock').hidden = true;
  setStatus('Is this the right card?', 'warn');
  const sheet = $('picker');
  $('picker-reason').textContent = ctx.mode === 'confirm'
    ? `The name didn't match (${ctx.reason}). Added as the first card; tap the right one.`
    : ctx.kind === 'partial'
      ? `Only part of the code was readable (${ctx.reason.replace('partial code ', '')}). Tap the right card.`
      : `Read by name only (the code wasn't readable). Tap the right printing.`;
  const opts = $('picker-options');
  opts.replaceChildren(...[ctx.best, ...ctx.options].map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `pick${i === 0 ? ' pick-best' : ''}`;
    b.setAttribute('aria-label', `${p.name}, ${p.code}${i === 0 ? ', best guess' : ''}`);
    const img = document.createElement('img');
    img.src = imageBase + p.img;
    img.alt = '';
    img.className = p.landscape ? 'landscape' : '';
    const cap = document.createElement('span');
    cap.textContent = `${p.code} ${p.name}${p.variant !== 'base' ? ` (${p.variant})` : ''}`;
    b.append(img, cap);
    b.onclick = () => choosePicker(p.code);
    return b;
  }));
  sheet.hidden = false;
  opts.firstChild?.focus();
  window.__scan.picker = { mode: ctx.mode, kind: ctx.kind ?? ctx.mode, best: ctx.best.code, options: ctx.options.map((p) => p.code) };
}

function choosePicker(choice) {
  const ctx = pickerCtx;
  if (!ctx) return;
  pickerCtx = null;
  $('picker').hidden = true;
  const now = performance.now();
  let shown = null;
  if (ctx.mode === 'confirm') {
    if (choice !== ctx.best.code) addToPending(ctx.best.code, -1); // undo the guess
    if (choice && choice !== 'none' && choice !== ctx.best.code) addToPending(choice);
  } else if (choice && choice !== 'none') {
    addToPending(choice);
    const p = byCode.get(choice);
    log.events.push({ type: 'lock', time: new Date().toISOString(), code: p.code, name: p.name, lockRule: ctx.rule ?? 'name + picker', rawName: ctx.nameText, rawCode: ctx.rawCode ?? null, msSinceUnlock: Math.round(now - unlockAt), msSincePrevLock: lastLockAt ? Math.round(now - lastLockAt) : null });
    lastLockAt = now;
  }
  if (choice && choice !== 'none') {
    shown = byCode.get(choice);
    lastAdded = new Set([choice, ctx.best.code]);
    lastAddedName = new Set([shown.name, ctx.best.name]);
    gapSeen = false;
    nameGapSeen = false;
  }
  log.events.push({ type: 'picker', time: new Date().toISOString(), mode: ctx.kind ?? ctx.mode, reason: ctx.reason, best: ctx.best.code, options: ctx.options.map((p) => p.code), choice: choice ?? 'skip', msOpen: Math.round(now - ctx.openedAt) });
  saveLog();
  renderStats();
  if (choice === 'none') {
    $('add-input').focus();
    $('add-form').scrollIntoView({ block: 'center' });
  }
  // The pause starts after the choice.
  phase = 'paused';
  pauseUntil = now + settings.pauseSec * 1000;
  recent = [];
  evidence = [];
  noLockSince = 0;
  if (shown) showLock(shown, '', pending.find((x) => x.code === shown.code)?.count ?? 1);
  else showCountdownOnly();
}

function showCountdownOnly() {
  clearInterval(countdownTimer);
  const tickDown = () => {
    const left = Math.max(0, (pauseUntil - performance.now()) / 1000);
    if (phase === 'paused') setStatus(`Next card in ${left.toFixed(1)} s`, '');
  };
  tickDown();
  countdownTimer = setInterval(tickDown, 100);
}

function showLock(p, flag, count) {
  $('guide').classList.add('locked');
  const img = $('lock-img');
  img.src = imageBase + p.img;
  img.alt = p.name;
  img.classList.toggle('landscape', p.landscape);
  $('lock-code').textContent = p.code;
  $('lock-name').textContent = p.name;
  $('lock-flag').textContent = flag;
  $('lock-count').textContent = count > 1 ? `Added (now ×${count})` : 'Added';
  $('lock').hidden = false;
  clearInterval(countdownTimer);
  const tickDown = () => {
    const left = Math.max(0, (pauseUntil - performance.now()) / 1000);
    if (phase === 'paused') setStatus(`Locked ${p.code}. Next card in ${left.toFixed(1)} s`, 'ok');
  };
  tickDown();
  countdownTimer = setInterval(tickDown, 100);
}

function endPause() {
  clearInterval(countdownTimer);
  phase = 'scanning';
  unlockAt = performance.now();
  noLockSince = 0;
  evidence = [];
  $('guide').classList.remove('locked');
  $('lock').hidden = true;
  setStatus('Looking for the next card…', '');
}

// ---------- UI ----------
function setStatus(text, kind = '') {
  const el = $('status');
  el.textContent = text;
  el.className = `status ${kind}`;
}

function wireUi() {
  $('camera-retry').onclick = () => startCamera();
  $('picker-none').onclick = () => choosePicker('none');
  $('picker-skip').onclick = () => choosePicker(null);
  $('stage').addEventListener('click', tapToFocus);
  $('btn-run').onclick = () => {
    running = !running;
    $('btn-run').setAttribute('aria-pressed', String(running));
    $('btn-run').textContent = running ? 'Pause scanning' : 'Resume scanning';
    if (!running) setStatus('Scanning paused (camera still on).', 'warn');
    else { recent = []; if (phase === 'scanning') unlockAt = performance.now(); setStatus('Looking for a card…'); }
  };
  $('add-form').onsubmit = (e) => {
    e.preventDefault();
    const raw = $('add-input').value.trim();
    if (!raw) return;
    const r = snapCode(raw, index, settings.maxDist, { allowShort: true });
    if (!r.printing) { $('add-msg').textContent = `No card for "${raw}" (${r.reason}).`; return; }
    const row = pending.find((x) => x.code === r.printing.code);
    if (row) row.count++;
    else pending.unshift({ code: r.printing.code, count: 1, wrong: false });
    log.events.push({ type: 'manual-add', time: new Date().toISOString(), code: r.printing.code, name: r.printing.name, rawCode: raw, dist: r.dist });
    saveLog();
    savePending();
    renderStats();
    $('add-msg').textContent = `Added ${r.printing.code} ${r.printing.name}.`;
    $('add-input').value = '';
  };
  $('btn-clear').onclick = () => {
    if (!pending.length || !confirm('Clear the pending list?')) return;
    log.events.push({ type: 'clear-list', time: new Date().toISOString(), rows: pending.length });
    pending = [];
    saveLog();
    savePending();
    renderStats();
  };
  $('btn-export-json').onclick = () => download(`scan-log-${stamp()}.json`, 'application/json', JSON.stringify(exportData(), null, 2));
  $('btn-export-csv').onclick = () => download(`scan-log-${stamp()}.csv`, 'text/csv', toCsv(log.events));
  $('btn-clear-log').onclick = () => {
    if (!confirm('Clear the measurement log? Export it first if you need it.')) return;
    log = { events: [], tickMs: [], skippedSoft: 0 };
    saveLog();
    renderStats();
  };
  $('btn-reset-settings').onclick = () => {
    settings = structuredClone(DEFAULTS);
    save('scan.settings', settings);
    renderSettings();
    applyShowCrops();
  };
  window.addEventListener('resize', drawOverlay);
}

function applyShowCrops() {
  $('crops-view').hidden = !settings.showCrops;
  drawOverlay();
}

function renderPending() {
  const ul = $('pending');
  ul.replaceChildren();
  const total = pending.reduce((n, r) => n + r.count, 0);
  $('pending-total').textContent = total ? `(${total} cards, ${pending.length} printings)` : '(empty)';
  for (const row of pending) {
    const p = byCode.get(row.code);
    const li = document.createElement('li');
    li.className = `row${row.wrong ? ' wrong' : ''}`;
    const img = document.createElement('img');
    img.className = `thumb${p?.landscape ? ' landscape' : ''}`;
    img.loading = 'lazy';
    img.alt = p?.name ?? row.code;
    img.width = 52;
    if (p) img.src = imageBase + p.img;
    img.onerror = () => {
      const ph = document.createElement('div');
      ph.className = 'thumb thumb-missing';
      ph.textContent = 'no image';
      img.replaceWith(ph);
    };
    const text = document.createElement('div');
    text.className = 'row-text';
    text.innerHTML = `<div class="row-code"></div><div class="row-name"></div>`;
    text.children[0].textContent = row.code;
    text.children[1].textContent = p?.name ?? '(unknown code)';
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const minus = btn('−', `One fewer ${p?.name ?? row.code}`, () => changeCount(row, -1));
    minus.disabled = row.count <= 1;
    const count = document.createElement('span');
    count.className = 'row-count';
    count.textContent = row.count;
    const plus = btn('+', `One more ${p?.name ?? row.code}`, () => changeCount(row, 1));
    const wrong = btn('Wrong', `Mark ${row.code} as a wrong match`, () => {
      row.wrong = !row.wrong;
      log.events.push({ type: 'wrong', time: new Date().toISOString(), code: row.code, wrong: row.wrong });
      saveLog();
      savePending();
      renderStats();
    });
    wrong.setAttribute('aria-pressed', String(row.wrong));
    const remove = btn('Remove', `Remove ${row.code}`, () => {
      pending = pending.filter((x) => x !== row);
      log.events.push({ type: 'remove', time: new Date().toISOString(), code: row.code, count: row.count, wrong: row.wrong });
      saveLog();
      savePending();
      renderStats();
    });
    remove.classList.add('btn-quiet');
    actions.append(minus, count, plus, wrong, remove);
    li.append(img, text, actions);
    ul.append(li);
  }
}

function btn(label, aria, onclick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn';
  b.textContent = label;
  b.setAttribute('aria-label', aria);
  b.onclick = onclick;
  return b;
}

function changeCount(row, delta) {
  row.count = Math.max(1, row.count + delta);
  log.events.push({ type: 'count', time: new Date().toISOString(), code: row.code, delta, count: row.count });
  saveLog();
  savePending();
}

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

function renderStats() {
  const locks = log.events.filter((e) => e.type === 'lock');
  const manual = log.events.filter((e) => e.type === 'manual-add').length;
  const wrongNow = pending.filter((r) => r.wrong).length;
  const flagged = locks.filter((e) => e.flag).length;
  const pickers = log.events.filter((e) => e.type === 'picker').length;
  const scan = median(locks.map((e) => e.msSinceUnlock));
  const perCard = median(locks.map((e) => e.msSincePrevLock).filter((x) => x != null));
  const ocrMs = median(log.tickMs);
  $('stats').textContent =
    `Locks ${locks.length} · marked wrong ${wrongNow} · manual adds ${manual} · name flags ${flagged} · pickers ${pickers}\n` +
    `Median: scan ${fmt(scan)} (unlock→lock), per card ${fmt(perCard)} (lock→lock), OCR ${ocrMs ?? '–'} ms/tick over ${log.tickMs.length} ticks`;
  $('stats').style.whiteSpace = 'pre-line';
}
const fmt = (ms) => (ms == null ? '–' : `${(ms / 1000).toFixed(1)} s`);

function renderDebug(r, note) {
  if (!$('debug-panel').open) return;
  const rows = [
    ['state', `${phase}${running ? '' : ' (stopped)'} · ${note}`],
    ['gap seen', `${gapSeen} (last added ${[...lastAdded].join(', ') || '–'})`],
    ['sharpness', `${r.sharp} (min ${settings.minSharpness}) · skipped soft frames ${log.skippedSoft}`],
    ['tried', attemptsText(r.attempts) + ` · no lock for ${noLockSince ? Math.round(performance.now() - noLockSince) : 0} ms · evidence ${evidence.length}`],
    ['name read', (r.attempts ?? []).filter((a) => a.how === 'name').map((a) => `${JSON.stringify(a.nameText.slice(0, 80))} → ${a.matches[0]?.card.name ?? '–'} (${a.matches[0]?.score ?? '-'})`).join(' ') || '–'],
    ['raw code', r.code ? JSON.stringify(r.code.text) : '– (skipped)'],
    ['parsed', r.snap?.parsed?.code ?? '–'],
    ['snapped', !r.snap ? '–' : r.snap.printing ? `${r.snap.printing.code} (dist ${r.snap.dist}, next ${r.snap.runnerUp})` : `– ${r.snap.reason ?? ''} ${r.snap.dist != null ? `(dist ${r.snap.dist})` : ''}`],
    ['tracked', (Object.entries(tracked).map(([o, x]) => `${o}: misses ${x.misses}`).join(' · ') || 'none yet') + ` · learned ${log.learned ?? 0}, learn failed ${log.learnFailed ?? 0}, tight hits ${log.tightHits ?? 0}, tight misses ${log.tightMisses ?? 0}`],
    ['OCR', `${r.ms} ms · code conf ${r.codeConf != null ? Math.round(r.codeConf) : '–'}`],
  ];
  $('debug').replaceChildren(...rows.flatMap(([k, v]) => {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = String(v);
    return [dt, dd];
  }));
}

// ---------- settings form ----------
function renderSettings() {
  const f = $('settings');
  f.replaceChildren();
  num(f, 'Guide size (share of the video height; smaller = hold the card farther away)', 'guideSize', 0.3, 0.9, 0.05, resetTracking);
  num(f, 'Min sharpness to read (0 = read every frame)', 'minSharpness', 0, 2000, 5);
  num(f, 'Soft this long counts as card gone (ms)', 'softGapMs', 200, 5000, 100);
  num(f, 'Pause after a lock (seconds)', 'pauseSec', 0, 10, 0.5);
  num(f, 'Lock when the same code reads this many times in the last (this + 1) reads', 'framesToLock', 1, 6, 1);
  num(f, 'Lock on one read when the edit distance is at most this', 'exactDist', 0, 2, 0.1);
  num(f, '…and Tesseract word confidence is at least (0–100)', 'minCodeConf', 0, 100, 5);
  num(f, 'Tight-crop misses in a row before reading the full band again', 'tightMissLimit', 1, 10, 1);
  num(f, 'Code text height fed to OCR (px)', 'codeTextPx', 16, 64, 2);
  num(f, 'Name text height fed to OCR (px)', 'nameTextPx', 16, 64, 2);
  num(f, 'Read the name too after this long without a lock (ms)', 'nameAfterMs', 0, 10000, 100);
  num(f, 'Combine code and name reads from the last (ms)', 'evidenceMs', 500, 10000, 250);
  num(f, 'Partial code with no name agreement: picker after (ms)', 'partialPickerMs', 500, 10000, 250);
  num(f, 'Local threshold contrast (adapt)', 'adaptiveC', 5, 80, 1);
  num(f, 'Name match needed to identify a card by name (0–1)', 'nameFallbackMin', 0.5, 1, 0.05);
  sel(f, 'Camera resolution (applies on the next camera start)', 'resolution', ['4k', '1440p', '1080p'], () => startCamera());
  num(f, 'Max edit distance to snap', 'maxDist', 0, 4, 0.5);
  num(f, 'Name match needed to confirm (0–1)', 'nameThreshold', 0, 1, 0.05);
  check(f, 'Read the name as a cross-check', 'readName');
  check(f, 'Keep watching during the pause, to see the card change', 'watchGapDuringPause');
  check(f, 'Show crops (boxes on the video + processed images in Debug)', 'showCrops');
  for (const which of ['code', 'name']) {
    const fs = document.createElement('fieldset');
    const lg = document.createElement('legend');
    lg.textContent = `${which === 'code' ? 'Code strip' : 'Name area'} crop (portrait card, % of the guide box)`;
    fs.append(lg);
    for (const k of ['x', 'y', 'w', 'h']) {
      const label = document.createElement('label');
      const span = document.createElement('span');
      const input = document.createElement('input');
      input.type = 'range';
      input.min = 0; input.max = 100; input.step = 0.5;
      input.value = settings.crops[which][k] * 100;
      const show = () => { span.textContent = `${k}: ${Number(input.value).toFixed(1)}%`; };
      show();
      input.oninput = () => {
        settings.crops[which][k] = Number(input.value) / 100;
        show();
        save('scan.settings', settings);
        drawOverlay();
      };
      label.append(span, input);
      fs.append(label);
    }
    f.append(fs);
  }
}

function sel(f, text, key, values, after) {
  const label = document.createElement('label');
  label.textContent = text;
  const s = document.createElement('select');
  for (const v of values) s.append(new Option(v, v));
  s.value = settings[key];
  s.onchange = () => { settings[key] = s.value; save('scan.settings', settings); after?.(); };
  label.append(s);
  f.append(label);
}

function num(f, text, key, min, max, step, after) {
  const label = document.createElement('label');
  label.textContent = text;
  const input = document.createElement('input');
  Object.assign(input, { type: 'number', min, max, step, value: settings[key], inputMode: 'decimal' });
  input.onchange = () => {
    const v = Number(input.value);
    if (Number.isFinite(v)) { settings[key] = Math.min(max, Math.max(min, v)); save('scan.settings', settings); after?.(); }
    input.value = settings[key];
  };
  label.append(input);
  f.append(label);
}

function check(f, text, key) {
  const label = document.createElement('label');
  label.className = 'check';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = settings[key];
  input.onchange = () => { settings[key] = input.checked; save('scan.settings', settings); applyShowCrops(); };
  label.append(input, document.createTextNode(text));
  f.append(label);
}

// ---------- export ----------
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

function exportData() {
  return {
    exportedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    video: { width: video.videoWidth, height: video.videoHeight },
    camera: track ? cam.describe(track) : null,
    skippedSoftFrames: log.skippedSoft,
    tracking: { learned: log.learned ?? 0, learnFailed: log.learnFailed ?? 0, tightHits: log.tightHits ?? 0, tightMisses: log.tightMisses ?? 0 },
    settings,
    pending,
    events: log.events,
    tickMs: log.tickMs,
    stageSummary: stageSummary(),
    stages: log.stages ?? [],
    trackDrops: log.trackDrops ?? [],
  };
}

// Medians and 90th percentiles of the per-tick stages (phone timing, round 6).
function stageSummary() {
  const st = log.stages ?? [];
  const pct = (xs, q) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : null; };
  const both = (xs) => ({ p50: pct(xs, 0.5), p90: pct(xs, 0.9), n: xs.filter((x) => x != null).length });
  const jobs = st.flatMap((s) => s.jobs);
  const out = { ticks: st.length, tickMs: both(st.map((s) => s.ms)), sharpnessMs: both(st.map((s) => s.sharpMs)) };
  for (const w of ['A', 'B']) {
    const js = jobs.filter((j) => j.w === w);
    out[`worker${w}`] = { drawMs: both(js.map((j) => j.drawMs)), binMs: both(js.map((j) => j.binMs)), ocrMs: both(js.map((j) => j.ocrMs)) };
    for (const how of ['band', 'tight', 'name']) out[`worker${w}`][`ocrMs_${how}`] = both(js.filter((j) => j.how === how).map((j) => j.ocrMs));
  }
  const drops = {};
  for (const d of log.trackDrops ?? []) { const k = d.reason.replace(/\s*\(.*$/, ''); drops[k] = (drops[k] ?? 0) + 1; }
  out.trackDropReasons = drops;
  return out;
}

const CSV_COLS = ['type', 'time', 'code', 'name', 'lockRule', 'mode', 'reason', 'best', 'options', 'choice', 'msOpen', 'textPx', 'readHow', 'orientation', 'attempts', 'bin', 'partial', 'rawCode', 'rawName', 'parsed', 'dist', 'runnerUp', 'nameScore', 'nameConfirm', 'flag', 'nameMs', 'ticksToLock', 'msSinceUnlock', 'msSincePrevLock', 'ocrMs', 'sharpness', 'zoom', 'codeConfidence', 'wrong', 'delta', 'count'];
function toCsv(events) {
  const cell = (v) => {
    if (v == null) return '';
    const s = Array.isArray(v) ? v.join(' ') : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // Mark each lock with whether its row is currently flagged Wrong, for quick counting.
  const wrongCodes = new Set(pending.filter((r) => r.wrong).map((r) => r.code));
  const rows = events.map((e) => CSV_COLS.map((c) => cell(c === 'wrong' && e.type === 'lock' ? wrongCodes.has(e.code) : e[c])).join(','));
  return [CSV_COLS.join(','), ...rows].join('\r\n') + '\r\n';
}

function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

init();
