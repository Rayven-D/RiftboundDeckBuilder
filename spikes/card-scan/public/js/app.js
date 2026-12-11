// H-1102 spike: continuous camera scan of the bottom-left printing code.
// Flow per tick: crop the code strip -> OCR -> snap to a known code -> (if snapped) OCR the
// name area as a cross-check -> same code on N ticks in a row = lock -> add to pending ->
// pause (video keeps running) -> scan again. A card left in view is not re-added until a
// tick reads no code or a different code. Frames too soft to read are skipped before OCR.
import { buildIndex, snapCode, nameScore, bestByName } from './snap.js';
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
  tightMissLimit: 2, // tight crop misses in a row before going back to the full band
  softGapMs: 800, // soft frames for this long count as "card gone" for the same-card rule
  zoom: null, // hardware zoom; null = 2x when the camera allows it
  deviceId: null, // chosen camera; null = browser default (or the non-ultra-wide back camera)
  // Portrait card crops, as fractions of the guide box. Deliberately generous: the real card is
  // rarely lined up with the box, so the code band is the bottom ~20% plus 10% below the box and
  // the left 2/3; OCR then looks for the code anywhere in it. Landscape cards held turned use
  // LANDSCAPE_CROPS in ocr.js.
  crops: { code: { x: -0.03, y: 0.78, w: 0.68, h: 0.32 }, name: { x: 0.0, y: 0.44, w: 1.0, h: 0.42 } },
  v: 3, // settings version: saves from older builds (stricter crops and gates) are not reused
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
let ocr = null;
let stream = null;
let running = true;
let phase = 'starting'; // starting | scanning | paused
let recent = []; // the last few non-soft reads (a read with no code counts too)
let lastAdded = null; // code of the last locked card
let gapSeen = true; // a tick read no code / another code since lastAdded
let pauseUntil = 0;
let unlockAt = 0;
let lastLockAt = 0;
let countdownTimer = 0;
let track = null;
let softSince = 0; // when the current run of too-soft frames started
let cameraMsg = ''; // set while the camera has a problem, so other status text does not hide it
let lastOrient = 'up'; // the orientation that last locked is tried first
let turnPick = 0; // cycles the second attempt through the other orientations
const sharpCanvas = document.createElement('canvas');
const nameCanvas = document.createElement('canvas');
// Where the code text was last found, per orientation, in guide-box fractions (learned from
// Tesseract's word boxes on a band hit). Later ticks OCR a tight crop there first.
let tracked = {}; // o -> { x, y, w, h, textH (fraction of the box, along the text height), flip, misses }
let nameCheck = null; // a name read queued after a lock; runs on the next tick, never before the lock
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
    window.__scan = { printingsLoaded: printings.length }; // for the local Playwright check
  } catch (e) {
    setStatus(`Could not load printings.json: ${e.message}`, 'bad');
    return;
  }
  startCamera();
  setStatus('Loading the text reader (first time downloads ~ a few MB)…');
  try {
    ocr = await createOcr((m) => {
      if (m.status && m.progress != null && phase === 'starting' && !cameraMsg) setStatus(`Text reader: ${m.status} ${Math.round(m.progress * 100)}%`);
    });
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
      stream = await cam.openCamera(deviceId);
    } catch (e) {
      if (!deviceId) throw e;
      settings.deviceId = null; // the saved camera is gone; fall back to the default
      save('scan.settings', settings);
      stream = await cam.openCamera(null);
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
    if (!running || !ocr || video.readyState < 2 || !video.videoWidth || document.hidden) { await sleep(150); continue; }
    if (phase === 'paused') {
      if (performance.now() >= pauseUntil) endPause();
      else if (!settings.watchGapDuringPause) { await sleep(100); continue; }
    }
    try {
      if (nameCheck) { await runNameCheck(); await nextFrame(); continue; }
      handle(await tick());
    } catch (e) {
      setStatus(`Read failed: ${e.message}`, 'bad');
      await sleep(500);
    }
    await nextFrame(); // never overlap: the next tick starts only after this one finished
  }
}

// One tick, per orientation (first the one of the read in progress, else the one that last
// locked, then one other): OCR a tight crop where the code was last found; if there is none yet,
// or it missed tightMissLimit times in a row, OCR the full forgiving band and learn where the code
// sits from Tesseract's word boxes. The upright band also retries the other threshold polarity.
// A band too soft to read is skipped before OCR. No name read here (it runs after a lock).
async function tick() {
  const vw = video.videoWidth, vh = video.videoHeight;
  const g = guideRect(vw, vh, settings.guideSize);
  const t0 = performance.now();
  const lastHit = [...recent].reverse().find((x) => x.snap?.printing);
  const first = lastHit ? lastHit.orient : lastOrient;
  const others = Object.keys(ORIENTATIONS).filter((o) => o !== first);
  const order = [first, others[turnPick++ % others.length]];
  // Upscale so the code text is about 48 px tall (it is about 1.8% of the card height).
  const bandScale = Math.min(4, Math.max(1, 48 / (0.018 * g.h)));
  const attempts = [];
  let hit = null;
  for (const o of order) {
    const band = cropRect(g, stripFraction(o, 'code'), vw, vh);
    const sharp = sharpness(video, band, sharpCanvas);
    if (settings.minSharpness > 0 && sharp < settings.minSharpness) { attempts.push({ o, sharp, skipped: true }); continue; }
    const tr = tracked[o];
    let a;
    if (tr && tr.misses < settings.tightMissLimit) {
      a = await readTight(g, o, tr, sharp);
      tr.misses = a.snap.printing ? 0 : tr.misses + 1;
    } else {
      a = await readBand(g, o, band, bandScale, sharp);
    }
    attempts.push(a);
    if (a.snap.printing) { hit = a; break; }
  }
  const sharp = Math.max(...attempts.map((a) => a.sharp));
  renderSharp(sharp);
  // No hit and the first-choice band was too soft: treat the whole tick as soft (neutral), so a
  // miss on the other orientation cannot count as "card gone" while the card is still there.
  const read = hit ?? (attempts[0].skipped ? null : attempts[0]);
  const ms = Math.round(performance.now() - t0);
  if (!read) {
    log.skippedSoft++;
    renderLive(null, sharp);
    return { at: performance.now(), skipped: true, sharp, attempts, ms };
  }
  log.tickMs.push(ms);
  if (log.tickMs.length > 3000) log.tickMs.splice(0, log.tickMs.length - 3000);
  renderLive(read, sharp);
  return { at: performance.now(), orient: read.o, code: read.code, snap: read.snap, flip: read.flip, how: read.how, name: null, score: null, ms, sharp: read.sharp, attempts, g };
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

async function readBand(g, o, band, scale, sharp) {
  const polarities = o === 'up' ? [false, true] : [false];
  let a = null;
  for (const flip of polarities) {
    const info = preprocess(video, band, $('cv-code'), { angle: ORIENTATIONS[o].angle, scale, flip });
    const code = await ocr.readCode($('cv-code'), o === 'up' ? '11' : '7', true);
    const snap = snapFor(code.text, o);
    a = { o, sharp, code, snap, flip, how: 'band' };
    if (snap.printing) { learn(g, o, code.boxes, info, snap, flip); break; }
  }
  return a;
}

async function readTight(g, o, tr, sharp) {
  const rect = cropRect(g, tightFraction(o), video.videoWidth, video.videoHeight);
  const textPx = tr.textH * (ORIENTATIONS[o].landscape ? g.w : g.h);
  const scale = Math.min(4, Math.max(0.5, 48 / Math.max(1, textPx)));
  preprocess(video, rect, $('cv-code'), { angle: ORIENTATIONS[o].angle, scale, flip: tr.flip });
  const code = await ocr.readCode($('cv-code'), '7');
  return { o, sharp, code, snap: snapFor(code.text, o), flip: tr.flip, how: 'tight' };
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

// Find the words that make up the snapped code (a whole line, or 1 to 3 words in a row) and
// store their box, in guide-box fractions, for this orientation.
function learn(g, o, boxes, info, snap, flip) {
  if (!boxes) return;
  const want = snap.printing.code;
  const ok = (text) => snapFor(text, o).printing?.code === want;
  let box = boxes.lines.find((l) => ok(l.text) && l.words.length <= 4)?.bbox;
  const ws = boxes.words;
  for (let i = 0; !box && i < ws.length; i++) {
    for (const [a, b] of [[i, i], [i - 1, i], [i, i + 1], [i - 1, i + 1]]) {
      if (a < 0 || b >= ws.length) continue;
      const group = ws.slice(a, b + 1);
      if (ok(group.map((w) => w.text).join(' '))) {
        box = { x0: Math.min(...group.map((w) => w.bbox.x0)), y0: Math.min(...group.map((w) => w.bbox.y0)), x1: Math.max(...group.map((w) => w.bbox.x1)), y1: Math.max(...group.map((w) => w.bbox.y1)) };
        break;
      }
    }
  }
  if (!box) return;
  const v = canvasBoxToVideo(box, info);
  const turned = ORIENTATIONS[o].landscape;
  tracked[o] = {
    x: (v.x - g.x) / g.w, y: (v.y - g.y) / g.h, w: v.w / g.w, h: v.h / g.h,
    textH: turned ? v.w / g.w : v.h / g.h, // text height runs across the box for a turned card
    flip, misses: 0,
  };
  drawOverlay();
}

// Under the video: resolution, sharpness and the last raw code text, so RJ sees what it sees.
function renderLive(read, sharp) {
  const raw = read ? read.code.text.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
  $('live').textContent = `${video.videoWidth}×${video.videoHeight} · sharp ${sharp} · ${read ? read.how + ' ' : ''}read: ${read ? (raw ? `"${raw}"` : '(nothing)') : '(soft, skipped)'}${read?.snap?.printing ? ` → ${read.snap.printing.code}` : ''}`;
}

function handle(r) {
  // Per-tick timing for the local check and the debug panel (last 200 ticks, not saved).
  const tried = (r.attempts ?? []).map((a) => a.o + (a.skipped ? '(soft)' : `(${a.how} ${a.snap?.printing ? 'hit' : 'miss'})`)).join('>');
  (window.__scan.ticks ??= []).push({ ms: r.ms, tried, phase });
  if (window.__scan.ticks.length > 200) window.__scan.ticks.shift();
  if (r.skipped) return handleSoft(r);
  softSince = 0;
  const c = r.snap.printing?.code ?? null;
  if (c !== lastAdded) gapSeen = true; // no code, or another card: the last one has left the frame
  let note;

  if (phase === 'paused') {
    note = 'paused (only watching for the card to change)';
  } else if (c && c === lastAdded && !gapSeen) {
    recent = [];
    note = 'same card still in view, not counted again';
    setStatus(`Same card still in view (${c}). Swap in the next card.`, 'warn');
  } else {
    recent.push(r);
    if (recent.length > settings.framesToLock + 1) recent.shift();
    const rule = c && lockRule(r, c);
    if (rule) {
      lock(recent.filter((x) => x.snap.printing?.code === c), rule);
      note = `locked (${rule})`;
    } else if (c) {
      note = `read ${c}; ${recent.filter((x) => x.snap.printing?.code === c).length}/${settings.framesToLock} of the last ${recent.length}`;
      setStatus(`Reading… ${c}`, '');
    } else {
      note = r.snap.parsed ? `no match: ${r.snap.reason}` : 'no code read';
      setStatus('Looking for a card… hold it upright in the white box', '');
    }
  }
  renderDebug(r, note);
}

// Lock rules: one read is enough when the code reads exactly (or with one O/0-style swap);
// otherwise the same code on framesToLock of the last framesToLock + 1 reads. No name needed.
function lockRule(r, c) {
  if (r.snap.dist <= settings.exactDist) return 'exact code';
  const n = recent.filter((x) => x.snap.printing?.code === c).length;
  if (n >= settings.framesToLock) return `${n} of last ${recent.length}`;
  return null;
}

// A soft frame is neutral (keeps the streak and the same-card rule) unless frames stay soft
// for softGapMs: then the card has most likely left the frame (an empty table is also "soft").
function handleSoft(r) {
  const now = performance.now();
  softSince ||= now;
  let note = `too soft to read (${r.sharp} < ${settings.minSharpness}), skipped`;
  if (now - softSince >= settings.softGapMs && lastAdded && !gapSeen) {
    gapSeen = true;
    note += '; soft long enough: counts as card gone';
  }
  if (now - softSince >= settings.softGapMs) recent = [];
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

function lock(ticks, rule) {
  const last = ticks[ticks.length - 1];
  const p = last.snap.printing;
  const now = performance.now();
  const nameConfirm = null, flag = ''; // filled in by the name check after the lock
  const row = pending.find((x) => x.code === p.code);
  if (row) row.count++;
  else pending.unshift({ code: p.code, count: 1, wrong: false });
  savePending();

  log.events.push({
    type: 'lock',
    time: new Date().toISOString(),
    code: p.code,
    name: p.name,
    rawCode: last.code.text,
    rawName: last.name?.text ?? null,
    parsed: last.snap.parsed?.code ?? null,
    dist: last.snap.dist,
    runnerUp: last.snap.runnerUp,
    nameScore: last.score,
    nameConfirm,
    flag,
    lockRule: rule,
    ticksToLock: ticks.length,
    polarityFlipped: !!last.flip,
    msSinceUnlock: Math.round(now - unlockAt),
    msSincePrevLock: lastLockAt ? Math.round(now - lastLockAt) : null,
    ocrMs: ticks.map((t) => t.ms),
    sharpness: ticks.map((t) => t.sharp),
    orientation: last.orient,
    attempts: ticks.map((t) => t.attempts.map((a) => a.o + (a.skipped ? '(soft)' : `(${a.how} ${a.snap?.printing ? 'hit' : 'miss'})`)).join('>')),
    readHow: last.how,
    zoom: cam.settingsOf(track).zoom ?? null,
    codeConfidence: Math.round(last.code.confidence),
  });
  saveLog();
  renderStats();

  lastAdded = p.code;
  lastOrient = last.orient;
  turnPick = 0;
  gapSeen = false;
  lastLockAt = now;
  recent = [];
  phase = 'paused';
  pauseUntil = now + settings.pauseSec * 1000;
  showLock(p, flag, row ? row.count : 1);
  // Name cross-check after the lock: snapshot the name area of this frame now (a few ms), OCR it
  // on the next loop turn. It only adds the flag; it never delays the lock or the pause.
  if (settings.readName) {
    const g = last.g;
    preprocess(video, cropRect(g, stripFraction(last.orient, 'name'), video.videoWidth, video.videoHeight), nameCanvas,
      { angle: ORIENTATIONS[last.orient].angle, scale: Math.min(2, Math.max(0.6, 40 / (0.035 * g.h))) });
    nameCheck = { printing: p, event: log.events[log.events.length - 1], lockedAt: now };
  }
  navigator.vibrate?.(80);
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

async function runNameCheck() {
  const job = nameCheck;
  nameCheck = null;
  const t0 = performance.now();
  const name = await ocr.readName(nameCanvas);
  const p = job.printing;
  const score = nameScore(name.text, p);
  const nameConfirm = score >= settings.nameThreshold;
  let flag = '';
  if (!nameConfirm && name.text.length >= 3) {
    const other = bestByName(name.text, printings);
    flag = other && other.score >= settings.nameThreshold && other.printing.name !== p.name
      ? `Name looks like "${other.printing.name}"; kept the code.`
      : 'Name not confirmed; kept the code.';
  }
  Object.assign(job.event, { rawName: name.text, nameScore: score, nameConfirm, flag, nameMs: Math.round(performance.now() - t0) });
  saveLog();
  renderStats();
  if (phase === 'paused' && lastLockAt === job.lockedAt) $('lock-flag').textContent = flag;
  const cv = $('cv-name');
  cv.width = nameCanvas.width; cv.height = nameCanvas.height;
  cv.getContext('2d').drawImage(nameCanvas, 0, 0);
}

function endPause() {
  clearInterval(countdownTimer);
  phase = 'scanning';
  unlockAt = performance.now();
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
    const r = snapCode(raw, index, settings.maxDist);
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
  const scan = median(locks.map((e) => e.msSinceUnlock));
  const perCard = median(locks.map((e) => e.msSincePrevLock).filter((x) => x != null));
  const ocrMs = median(log.tickMs);
  $('stats').textContent =
    `Locks ${locks.length} · marked wrong ${wrongNow} · manual adds ${manual} · name flags ${flagged}\n` +
    `Median: scan ${fmt(scan)} (unlock→lock), per card ${fmt(perCard)} (lock→lock), OCR ${ocrMs ?? '–'} ms/tick over ${log.tickMs.length} ticks`;
  $('stats').style.whiteSpace = 'pre-line';
}
const fmt = (ms) => (ms == null ? '–' : `${(ms / 1000).toFixed(1)} s`);

function renderDebug(r, note) {
  if (!$('debug-panel').open) return;
  const rows = [
    ['state', `${phase}${running ? '' : ' (stopped)'} · ${note}`],
    ['gap seen', `${gapSeen} (last added ${lastAdded ?? '–'})`],
    ['sharpness', `${r.sharp} (min ${settings.minSharpness}) · skipped soft frames ${log.skippedSoft}`],
    ['tried', (r.attempts ?? []).map((a) => `${a.o}:${a.skipped ? 'soft' : a.snap?.printing ? 'hit' : 'miss'}(${a.sharp})`).join(' > ') + ` · first next: ${lastOrient}`],
    ['raw code', r.code ? JSON.stringify(r.code.text) : '– (skipped)'],
    ['parsed', r.snap?.parsed?.code ?? '–'],
    ['snapped', !r.snap ? '–' : r.snap.printing ? `${r.snap.printing.code} (dist ${r.snap.dist}, next ${r.snap.runnerUp})` : `– ${r.snap.reason ?? ''} ${r.snap.dist != null ? `(dist ${r.snap.dist})` : ''}`],
    ['tracked', Object.entries(tracked).map(([o, x]) => `${o}: misses ${x.misses}`).join(' · ') || 'none yet'],
    ['OCR', r.code ? `${r.ms} ms · code conf ${Math.round(r.code.confidence)}` : '–'],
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
  num(f, 'Tight-crop misses in a row before reading the full band again', 'tightMissLimit', 1, 10, 1);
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
    settings,
    pending,
    events: log.events,
    tickMs: log.tickMs,
  };
}

const CSV_COLS = ['type', 'time', 'code', 'name', 'lockRule', 'readHow', 'orientation', 'attempts', 'polarityFlipped', 'rawCode', 'rawName', 'parsed', 'dist', 'runnerUp', 'nameScore', 'nameConfirm', 'flag', 'nameMs', 'ticksToLock', 'msSinceUnlock', 'msSincePrevLock', 'ocrMs', 'sharpness', 'zoom', 'codeConfidence', 'wrong', 'delta', 'count'];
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
