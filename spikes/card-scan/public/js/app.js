// H-1102 spike: continuous camera scan of the bottom-left printing code.
// Flow per tick: crop the code strip -> OCR -> snap to a known code -> (if snapped) OCR the
// name area as a cross-check -> same code on N ticks in a row = lock -> add to pending ->
// pause (video keeps running) -> scan again. A card left in view is not re-added until a
// tick reads no code or a different code.
import { buildIndex, snapCode, nameScore, bestByName } from './snap.js';
import { guideRect, cropRect, preprocess, createOcr } from './ocr.js';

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
  showCrops: false,
  landscape: false,
  // Fractions of the guide box, measured on Riot's card images (OGN-030a, OGN-247, OGN-275).
  crops: {
    portrait: { code: { x: 0.02, y: 0.935, w: 0.36, h: 0.06 }, name: { x: 0.04, y: 0.54, w: 0.92, h: 0.24 } },
    landscape: { code: { x: 0.02, y: 0.91, w: 0.24, h: 0.07 }, name: { x: 0.04, y: 0.65, w: 0.6, h: 0.14 } },
  },
};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let settings = { ...structuredClone(DEFAULTS), ...load('scan.settings', {}) };
settings.crops = { ...structuredClone(DEFAULTS.crops), ...settings.crops };

// ---------- data ----------
let printings = [], index = [], byCode = new Map(), imageBase = '';
let pending = load('scan.pending', []); // [{ code, count, wrong }]
let log = load('scan.log', { events: [], tickMs: [] });
const saveLog = () => save('scan.log', log);
const savePending = () => { save('scan.pending', pending); renderPending(); };

// ---------- scan state ----------
let ocr = null;
let stream = null;
let running = true;
let phase = 'starting'; // starting | scanning | paused
let streak = []; // ticks in a row with the same snapped code
let lastAdded = null; // code of the last locked card
let gapSeen = true; // a tick read no code / another code since lastAdded
let pauseUntil = 0;
let unlockAt = 0;
let lastLockAt = 0;
let countdownTimer = 0;
let cameraMsg = ''; // set while the camera has a problem, so other status text does not hide it
const crops = () => settings.crops[settings.landscape ? 'landscape' : 'portrait'];

// ---------- startup (init() runs at the end of this file, after every const is defined) ----------

async function init() {
  wireUi();
  renderSettings();
  renderPending();
  renderStats();
  applyOrientation();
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

async function startCamera() {
  const msg = $('camera-msg');
  msg.hidden = true;
  if (!navigator.mediaDevices?.getUserMedia) {
    return cameraProblem('This browser has no camera access here. Open the page over HTTPS in Chrome or Safari on your phone.');
  }
  const slow = setTimeout(() => cameraProblem('Still waiting for the camera. Allow camera access in the prompt or in the browser settings.', true), 10000);
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    clearTimeout(slow);
    msg.hidden = true;
    cameraMsg = '';
    video.srcObject = stream;
    await video.play().catch(() => {});
    video.addEventListener('loadedmetadata', layoutStage);
    layoutStage();
    setupTorch(stream.getVideoTracks()[0]);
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

function cameraProblem(text, keepWaiting = false) {
  cameraMsg = text;
  $('camera-msg-text').textContent = text;
  $('camera-msg').hidden = false;
  $('camera-retry').hidden = keepWaiting;
  if (window.__scan) window.__scan.camera = 'problem';
  setStatus(text, 'bad');
}

function setupTorch(track) {
  const caps = track?.getCapabilities?.() ?? {};
  const btn = $('btn-torch');
  if (!caps.torch) { btn.hidden = true; return; }
  btn.hidden = false;
  btn.onclick = async () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    try {
      await track.applyConstraints({ advanced: [{ torch: on }] });
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Torch on' : 'Torch off';
    } catch { /* some phones refuse; leave the button as is */ }
  };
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
  const g = guideRect(vw, vh, settings.landscape);
  place($('guide'), g, vw, vh);
  place($('crop-code'), cropRect(g, crops().code), vw, vh);
  place($('crop-name'), cropRect(g, crops().name), vw, vh);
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
      handle(await tick());
    } catch (e) {
      setStatus(`Read failed: ${e.message}`, 'bad');
      await sleep(500);
    }
    await nextFrame(); // never overlap: the next tick starts only after this one finished
  }
}

async function tick() {
  const vw = video.videoWidth, vh = video.videoHeight;
  const g = guideRect(vw, vh, settings.landscape);
  const t0 = performance.now();
  preprocess(video, cropRect(g, crops().code), $('cv-code'));
  const code = await ocr.readCode($('cv-code'));
  const snap = snapCode(code.text, index, settings.maxDist);
  let name = null, score = null;
  // The name is read only when the code snapped, to keep empty ticks fast.
  if (snap.printing && settings.readName) {
    preprocess(video, cropRect(g, crops().name), $('cv-name'));
    name = await ocr.readName($('cv-name'));
    score = nameScore(name.text, snap.printing);
  }
  const ms = Math.round(performance.now() - t0);
  log.tickMs.push(ms);
  if (log.tickMs.length > 3000) log.tickMs.splice(0, log.tickMs.length - 3000);
  return { at: performance.now(), code, snap, name, score, ms };
}

function handle(r) {
  const c = r.snap.printing?.code ?? null;
  if (c !== lastAdded) gapSeen = true; // no code, or another card: the last one has left the frame
  let note;

  if (phase === 'paused') {
    note = 'paused (only watching for the card to change)';
  } else if (!c) {
    streak = [];
    note = r.snap.parsed ? `no match: ${r.snap.reason}` : 'no code read';
    setStatus('Looking for a card… hold its bottom-left corner in the orange box', '');
  } else if (c === lastAdded && !gapSeen) {
    streak = [];
    note = 'same card still in view, not counted again';
    setStatus(`Same card still in view (${c}). Swap in the next card.`, 'warn');
  } else {
    if (streak.length && streak[0].snap.printing.code !== c) streak = [];
    streak.push(r);
    note = `streak ${streak.length}/${settings.framesToLock}`;
    if (streak.length >= settings.framesToLock) lock(streak);
    else setStatus(`Reading… ${c}`, '');
  }
  renderDebug(r, note);
}

function lock(ticks) {
  const last = ticks[ticks.length - 1];
  const p = last.snap.printing;
  const now = performance.now();
  // Name cross-check: confirm when it fits; when it does not, keep the code but flag it.
  let nameConfirm = null, flag = '';
  if (last.name) {
    nameConfirm = last.score >= settings.nameThreshold;
    if (!nameConfirm && last.name.text.length >= 3) {
      const other = bestByName(last.name.text, printings);
      flag = other && other.score >= settings.nameThreshold && other.printing.name !== p.name
        ? `Name looks like "${other.printing.name}"; kept the code.`
        : 'Name not confirmed; kept the code.';
    }
  }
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
    ticksToLock: ticks.length,
    msSinceUnlock: Math.round(now - unlockAt),
    msSincePrevLock: lastLockAt ? Math.round(now - lastLockAt) : null,
    ocrMs: ticks.map((t) => t.ms),
    codeConfidence: Math.round(last.code.confidence),
  });
  saveLog();
  renderStats();

  lastAdded = p.code;
  gapSeen = false;
  lastLockAt = now;
  streak = [];
  phase = 'paused';
  pauseUntil = now + settings.pauseSec * 1000;
  showLock(p, flag, row ? row.count : 1);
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
  $('camera-retry').onclick = startCamera;
  $('btn-run').onclick = () => {
    running = !running;
    $('btn-run').setAttribute('aria-pressed', String(running));
    $('btn-run').textContent = running ? 'Pause scanning' : 'Resume scanning';
    if (!running) setStatus('Scanning paused (camera still on).', 'warn');
    else { streak = []; if (phase === 'scanning') unlockAt = performance.now(); setStatus('Looking for a card…'); }
  };
  $('btn-orient').onclick = () => {
    settings.landscape = !settings.landscape;
    save('scan.settings', settings);
    applyOrientation();
    renderSettings();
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
    log = { events: [], tickMs: [] };
    saveLog();
    renderStats();
  };
  $('btn-reset-settings').onclick = () => {
    settings = structuredClone(DEFAULTS);
    save('scan.settings', settings);
    renderSettings();
    applyOrientation();
  };
  window.addEventListener('resize', drawOverlay);
}

function applyOrientation() {
  $('btn-orient').textContent = settings.landscape ? 'Card: landscape' : 'Card: portrait';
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
    ['raw code', JSON.stringify(r.code.text)],
    ['parsed', r.snap.parsed?.code ?? '–'],
    ['snapped', r.snap.printing ? `${r.snap.printing.code} (dist ${r.snap.dist}, next ${r.snap.runnerUp})` : `– ${r.snap.reason ?? ''} ${r.snap.dist != null ? `(dist ${r.snap.dist})` : ''}`],
    ['raw name', r.name ? JSON.stringify(r.name.text) : '–'],
    ['name score', r.score ?? '–'],
    ['OCR', `${r.ms} ms · code conf ${Math.round(r.code.confidence)}`],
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
  num(f, 'Pause after a lock (seconds)', 'pauseSec', 0, 10, 0.5);
  num(f, 'Same code on this many reads in a row to lock', 'framesToLock', 1, 6, 1);
  num(f, 'Max edit distance to snap', 'maxDist', 0, 4, 0.5);
  num(f, 'Name match needed to confirm (0–1)', 'nameThreshold', 0, 1, 0.05);
  check(f, 'Read the name as a cross-check', 'readName');
  check(f, 'Keep watching during the pause, to see the card change', 'watchGapDuringPause');
  check(f, 'Show crops (boxes on the video + processed images in Debug)', 'showCrops');
  const o = settings.landscape ? 'landscape' : 'portrait';
  for (const which of ['code', 'name']) {
    const fs = document.createElement('fieldset');
    const lg = document.createElement('legend');
    lg.textContent = `${which === 'code' ? 'Code strip' : 'Name area'} crop (${o} card, % of the guide box)`;
    fs.append(lg);
    for (const k of ['x', 'y', 'w', 'h']) {
      const label = document.createElement('label');
      const span = document.createElement('span');
      const input = document.createElement('input');
      input.type = 'range';
      input.min = 0; input.max = 100; input.step = 0.5;
      input.value = settings.crops[o][which][k] * 100;
      const show = () => { span.textContent = `${k}: ${Number(input.value).toFixed(1)}%`; };
      show();
      input.oninput = () => {
        settings.crops[o][which][k] = Number(input.value) / 100;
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

function num(f, text, key, min, max, step) {
  const label = document.createElement('label');
  label.textContent = text;
  const input = document.createElement('input');
  Object.assign(input, { type: 'number', min, max, step, value: settings[key], inputMode: 'decimal' });
  input.onchange = () => {
    const v = Number(input.value);
    if (Number.isFinite(v)) { settings[key] = Math.min(max, Math.max(min, v)); save('scan.settings', settings); }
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
  input.onchange = () => { settings[key] = input.checked; save('scan.settings', settings); applyOrientation(); };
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
    settings,
    pending,
    events: log.events,
    tickMs: log.tickMs,
  };
}

const CSV_COLS = ['type', 'time', 'code', 'name', 'rawCode', 'rawName', 'parsed', 'dist', 'runnerUp', 'nameScore', 'nameConfirm', 'flag', 'ticksToLock', 'msSinceUnlock', 'msSincePrevLock', 'ocrMs', 'codeConfidence', 'wrong', 'delta', 'count'];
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
