// Beside friends-two-user: looks at the test's pages from outside (Chrome's debugging port) and writes, as text, what keeps moving.
// On the page it only adds a listener that remembers the last pointer position. A page is only measured after the test has stood on the same address for 12 s.
import fs from 'node:fs';
const PORT = process.env.WATCH_PORT ?? '9333';
const OUT = process.env.WATCH_OUT ?? 'watch-moving.log';
const t0 = Date.now();
const log = (s) => fs.appendFileSync(OUT, `[${((Date.now() - t0) / 1000).toFixed(1)} s] ${s}\n`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs in the page: reads only. */
async function sample() {
  const label = (e) => {
    const name = (e.getAttribute('aria-label') ?? '').slice(0, 40);
    return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].filter((c) => !c.startsWith('_ng')).slice(0, 4).map((c) => '.' + c).join('') + (name ? `[${name}]` : '');
  };
  const path = (e) => {
    const p = [];
    for (let x = e; x && x !== document.documentElement && p.length < 5; x = x.parentElement) p.unshift(label(x));
    return p.join(' > ');
  };
  const frame = () => Promise.race([new Promise((r) => requestAnimationFrame(() => r(true))), new Promise((r) => setTimeout(() => r(false), 3000))]);
  const root = document.scrollingElement ?? document.documentElement;
  const els = [...document.body.querySelectorAll('*')].filter((e) => !(e instanceof SVGElement) || e.tagName === 'svg');
  const seen = new Map();
  const pages = [];
  const button = [...document.querySelectorAll('button')].filter((b) => /^Add .*cards$/.test((b.textContent ?? '').trim()));
  // Every frame for about 2 s: the buttons, main, the header and .columns, :hover on the buttons, the pointer.
  const watched = [...button.map((e) => ['button "' + e.textContent.trim().slice(0, 30) + '"', e]), ['main', document.querySelector('main')], ['header', document.querySelector('.site-header')], ['page title', document.querySelector('main h1')], ['.columns', document.querySelector('.columns')]].filter(([, e]) => e);
  const track = [];
  const anims = () => document.getAnimations().map((a) => `${a.animationName ?? a.transitionProperty ?? a.constructor.name} ${a.playState} on ${a.effect?.target ? path(a.effect.target) : '?'}${a.effect?.pseudoElement ?? ''}`).sort().join('; ');
  const start = performance.now();
  let frames = 0;
  for (let i = 0; i < 120; i++) {
    if (!(await frame())) { pages.push('NO FRAME in 3 s'); break; }
    frames++;
    const t = Math.round(performance.now() - start);
    const pg = `scrollHeight ${root.scrollHeight} scrollTop ${Math.round(root.scrollTop * 10) / 10} clientWidth ${root.clientWidth} innerWidth ${innerWidth} bar ${innerWidth - root.clientWidth}px`;
    if (!pages.length || pages.at(-1).pg !== pg) pages.push({ t, pg });
    const row = watched.map(([n, e]) => {
      const r = e.getBoundingClientRect();
      return n + ' ' + [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(' ') + (n.startsWith('button') ? (e.matches(':hover') ? ' HOVER' : ' no hover') : '');
    }).join(' | ') + ' | pointer ' + (window.__watchPointer ?? 'not seen') + ' | animations ' + (anims() || 'none');
    if (track.at(-1)?.row === row) track.at(-1).same++;
    else track.push({ t, row, same: 1 });
    if (i < 40) for (const e of els) {
      const r = e.getBoundingClientRect();
      const now = [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 100) / 100).join(' ');
      const s = seen.get(e);
      if (!s) seen.set(e, [[t, now]]);
      else if (s.at(-1)[1] !== now) s.push([t, now]);
    }
  }
  const moving = [...seen].filter(([, s]) => s.length > 1);
  const movers = new Set(moving.map(([e]) => e));
  // The outermost ones first: what is inside them only moves along.
  const outer = moving.filter(([e]) => !movers.has(e.parentElement));
  const show = ([e, s]) => ({ path: path(e), changes: s.length - 1, xywh: s.slice(0, 14).map(([t, v]) => `${t}ms: ${v}`) });
  return {
    at: location.pathname, frames, ms: Math.round(performance.now() - start), elements: els.length, moving: moving.length,
    page: pages.slice(0, 20).map((p) => (typeof p === 'string' ? p : `${p.t}ms ${p.pg}`)),
    everyFrame: track.slice(0, 120).map((x) => `${x.t}ms (${x.same} frame(s) the same) ${x.row}`),
    outer: outer.slice(0, 12).map(show),
    buttons: button.map((b) => show([b, seen.get(b) ?? []])),
    animations: document.getAnimations().slice(0, 30).map((a) => {
      const f = a.effect;
      const tm = f?.getComputedTiming?.() ?? {};
      return `${a.constructor.name} ${a.animationName ?? a.transitionProperty ?? a.id ?? ''} ${a.playState} at ${Math.round(Number(a.currentTime ?? 0))}ms of ${tm.duration} x${tm.iterations} on ${f?.target ? path(f.target) : '?'}${f?.pseudoElement ?? ''}`;
    }),
    viewTransition: document.activeViewTransition === undefined ? 'not readable' : String(!!document.activeViewTransition),
    hidden: document.hidden,
    active: document.activeElement ? path(document.activeElement) : 'none',
  };
}

function evaluate(url, expression, ms) {
  return new Promise((res) => {
    const ws = new WebSocket(url);
    const end = (v) => { clearTimeout(timer); try { ws.close(); } catch {} res(v); };
    const timer = setTimeout(() => end({ error: `no answer in ${ms} ms` }), ms);
    ws.onerror = () => end({ error: 'connection failed' });
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id === 1) end(d.result?.exceptionDetails ? { error: d.result.exceptionDetails.exception?.description ?? 'threw' } : { value: d.result?.result?.value });
    };
  });
}

const pages = new Map();
let first = true;
log('waiting for the browser');
for (;;) {
  await sleep(1000);
  let list;
  try {
    list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(2000) })).json();
  } catch { continue; }
  list = list.filter((p) => p.type === 'page' && p.url.startsWith('http'));
  if (first && list.length) { first = false; log(`connected, ${list.length} page(s)`); }
  for (const p of list) {
    const s = pages.get(p.id) ?? { url: '', since: 0, last: 0, n: 0 };
    pages.set(p.id, s);
    if (!s.pointer) s.pointer = !(await evaluate(p.webSocketDebuggerUrl, "(() => { if (window.__watchOn) return; window.__watchOn = true; for (const n of ['pointermove', 'pointerdown']) addEventListener(n, (e) => { window.__watchPointer = n + ' ' + e.clientX + ' ' + e.clientY + ' at ' + Math.round(performance.now()) + 'ms'; }, { capture: true, passive: true }); })()", 3000)).error;
    if (s.url !== p.url) { Object.assign(s, { url: p.url, since: Date.now(), last: 0, n: 0, pointer: false }); continue; }
    const stood = Date.now() - s.since;
    if (stood < 12_000 || s.n >= 6 || Date.now() - s.last < 15_000) continue;
    s.last = Date.now();
    s.n++;
    const r = await evaluate(p.webSocketDebuggerUrl, `(${sample})()`, 20_000);
    const where = `page ${p.id.slice(0, 4)}, ${Math.round(stood / 1000)} s on ${new URL(p.url).pathname}`;
    if (r.error) log(`${where}: ${r.error}`);
    else if (!r.value.moving && r.value.frames === 120 && r.value.page.length === 1 && stood < 60_000) log(`${where}: nothing moves (120 frames, ${r.value.elements} elements, ${r.value.animations.length} animations)`);
    else log(`${where}: MOVING ${r.value.moving}\n${JSON.stringify(r.value, null, 1)}`);
  }
}
