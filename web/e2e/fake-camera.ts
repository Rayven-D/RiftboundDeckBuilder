/**
 * H-1229 (SPEC-020 ACs 3, 10, 19 to 24): a fake rear camera for the Scan cards checks. `getUserMedia` returns a canvas
 * stream (1920 x 1080) on which a synthetic card is drawn inside the scan view's guide box (the box is mapped into the
 * stream the way the app maps it, object-fit: cover), so the real self-hosted reader (Tesseract.js) reads real pixels.
 * The track's capabilities, `applyConstraints`, `stop`, `navigator.vibrate` and the Web Audio oscillators are spied.
 *
 * A test drives it through `window.__cam` (see `FakeCamState`): which card shows, a failing or hanging camera, the
 * device list for the rear-camera switch (SCAN-102), the capabilities (SCAN-104) and the zoom setting (SCAN-103).
 *
 * H-1561 (SCAN-111 to SCAN-114, ACs 66 to 75): each card prints a grey **rules box** above its code, which parts of
 * it are shaded taken from the card's code (real cards differ there: rules text, frame; two fake cards that differ only
 * in two digits of a 5 px code are the same picture to the check), and since H-1569 blocks of art above its name, too faint for the reader's binarisations; `cover` lays a plain region over the box (a hand passing); `fps` sets the stream's frame rate; and
 * `installScanCounters` counts the gate's grabs and the video's frames.
 *
 * H-1780 (SCAN-167 to SCAN-171): `passHand` lets a hand pass through the box that may lay a card; `light` changes the light on a
 * still card; `soft` puts the picture out of focus; `holdExtraCopy` keeps the extra copy's timer from ending in the tests of
 * reads, and `tune` sets the tuning a test needs.
 */
import { expect, type Page, type TestInfo } from '@playwright/test';

export interface FakeCard {
  /** The printed code, e.g. 'OGN • 247/298'; null prints none (a name-only card). */
  readonly code: string | null;
  /** Name lines in the name area (e.g. ['Jinx', 'DEMOLITIONIST']). */
  readonly name?: readonly string[];
  /** A Battlefield held portrait, turned clockwise or counter-clockwise. */
  readonly turn?: 'cw' | 'ccw';
  /** H-1561: no rules box (by default one is drawn, its shaded parts from the code). */
  readonly plain?: boolean;
  /**
   * H-1564: white print on a dark card, as real cards print their code. The adaptive filter only finds text lighter than
   * its surroundings (`adaptiveBinarise`), so it never reads the default dark print; a light card is read by both filters,
   * which "2 of 3" needs (SCAN-022 0.3.1).
   */
  readonly light?: boolean;
  /**
   * H-1779: white print on a light grey card, as on a full art card, which only the adaptive filter reads. The
   * table and the card's edge are far darker than the card, so Otsu's one threshold for the whole crop falls between those and the
   * card, and print and card both turn white. The default dark print can't be used for "one filter only": the adaptive filter
   * sees the light rims around thick dark digits, which was enough to read the code on GitHub's Linux machines (most likely their font).
   */
  readonly pale?: boolean;
  /** H-1569: what its art is drawn from, in place of the code: two printings with one art. */
  readonly art?: string;
  /** H-1600: the card it was laid on, showing 8 % below it: the lower card's printed code peeks out, its name does not. */
  readonly under?: FakeCard;
}

export interface FakeCamState {
  card: FakeCard | null;
  /** The card stays where it was first shown in the stream, as on a real phone; else it follows the guide box. */
  fixed: boolean;
  /** With `fixed`: how far off the guide box the card is held, as shares of the box, and its size against it. */
  held: { x: number; y: number; scale: number };
  /** With `fixed`: a hand that shakes; every 120 ms the card moves to a random place up to this share of the box off. */
  shake: number;
  /** H-1561: a plain region over the guide box (a hand passing; too flat to read). */
  /** A plain region over the box (an empty table to the app), or a hand. */
  cover: boolean | 'hand';
  /** H-1780: a hand on its way through the box (`passHand` sets it): in from the lower right, over the box, out again. */
  pass: { from: number; ms: number; card?: FakeCard; held?: FakeCamState['held'] } | null;
  /** H-1780: the light: 'steady' flickers by up to 2 %; 'torch' adds a trembling glare, 'shadow' a shadow that crosses every 3 s. */
  light: 'steady' | 'torch' | 'shadow' | null;
  /**
   * H-1780: the whole picture out of focus. `true`: too soft to read (SCAN-029: its code band scores about 2 to 3, the least is
   * 15), yet with detail (SCAN-156: a card, not an empty table). 'mild': blurred, but over that least for most cards.
   */
  soft: boolean | 'mild';
  /** H-1561: frames a second of the canvas stream (20 by default). */
  fps: number;
  /** getUserMedia rejects with this DOMException name. */
  fail: string | null;
  /** H-1561: only the first getUserMedia call rejects with this name (SCAN-107's retry then opens). */
  failFirst: string | null;
  /** getUserMedia never settles (an unanswered prompt). */
  hang: boolean;
  label: string;
  devices: { deviceId: string; kind: string; label: string; groupId: string }[];
  /** The track's capabilities; null = the track has no `getCapabilities` (SCAN-104). */
  caps: Record<string, unknown> | null;
  /** Capabilities of one device by its id, instead of `caps` (SCAN-107). */
  capsOf: Record<string, Record<string, unknown>>;
  /** Device ids that reject with NotReadableError when asked for by id (SCAN-107). */
  broken: string[];
  /** A camera opened less than this long after the last one stopped rejects with NotReadableError (Android, SCAN-107). */
  releaseMs: number;
  /** The labels are readable before anything opened, as after an earlier permission (SCAN-102 (d)). */
  labelsKnown: boolean;
  /** How long an open, and an `applyConstraints` call, take. */
  openMs: number;
  /** The prompt is answered with No once `openMs` is over. */
  denyAfterOpenMs: boolean;
  applyMs: number;
  /** The most cameras on at once; requests sent to a stopped camera; cameras stopped in the middle of a request, or lit. */
  maxLive: number;
  lateApplies: number;
  stoppedBusy: number;
  stoppedLit: number;
  /** The capabilities are empty until this long after they are first read (SCAN-019, H-1265). */
  capsLateMs: number;
  /**
   * `ignored`: a torch request resolves and the light stays off, as `advanced` sets may; `silent`: the settings do not
   * report the torch; `stuck`: once on, the settings keep saying on; `no-pair`: torch and focus in one set are refused.
   */
  torch: 'works' | 'ignored' | 'silent' | 'stuck' | 'no-pair';
  constraints: MediaStreamConstraints[];
  applied: unknown[];
  stopped: number;
  live: number;
  vibrate: number[];
  oscillators: number;
  notes: number[];
  /** H-1561: when (page clock) each buzz and each note was asked for. */
  vibrateAt: number[];
  notesAt: number[];
}

/** Installs the fake before the app loads (call before `page.goto`). */
export async function installFakeCamera(page: Page, init: Partial<Pick<FakeCamState, 'fail' | 'hang' | 'label' | 'devices' | 'caps' | 'capsOf' | 'broken' | 'releaseMs' | 'openMs' | 'denyAfterOpenMs' | 'labelsKnown' | 'applyMs' | 'capsLateMs' | 'torch' | 'card' | 'fixed' | 'held' | 'shake' | 'fps' | 'failFirst'>> = {}): Promise<void> {
  await page.addInitScript((init) => {
    const W = 1920;
    const H = 1080;
    const cam = {
      card: null,
      fixed: false,
      held: { x: 0, y: 0, scale: 1 },
      shake: 0,
      cover: false,
      pass: null,
      light: null,
      soft: false,
      fps: 20,
      fail: null,
      failFirst: null,
      hang: false,
      label: 'Back Camera',
      devices: [{ deviceId: 'back', kind: 'videoinput', label: 'Back Camera', groupId: 'g' }],
      caps: { focusMode: ['continuous', 'single-shot'], zoom: { min: 1, max: 5, step: 0.1 } },
      capsOf: {},
      broken: [],
      releaseMs: 0,
      labelsKnown: false,
      openMs: 0,
      denyAfterOpenMs: false,
      applyMs: 0,
      maxLive: 0,
      lateApplies: 0,
      stoppedBusy: 0,
      stoppedLit: 0,
      capsLateMs: 0,
      torch: 'works',
      constraints: [],
      applied: [],
      stopped: 0,
      live: 0,
      vibrate: [],
      oscillators: 0,
      notes: [],
      vibrateAt: [],
      notesAt: [],
      ...init,
    } as FakeCamState;
    (window as unknown as { __cam: unknown }).__cam = cam;
    if (!window.isSecureContext || !navigator.mediaDevices || !(document instanceof HTMLDocument)) return;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    /** The guide box in stream pixels (object-fit: cover), else a centred 55 % box. */
    const guide = () => {
      const g = document.querySelector('.guide');
      const v = document.querySelector('app-scan-screen video');
      if (g && v) {
        const vr = v.getBoundingClientRect();
        const gr = g.getBoundingClientRect();
        if (vr.width && gr.width) {
          const s = Math.max(vr.width / W, vr.height / H);
          const ox = (vr.width - W * s) / 2;
          const oy = (vr.height - H * s) / 2;
          return { x: (gr.left - vr.left - ox) / s, y: (gr.top - vr.top - oy) / s, w: gr.width / s, h: gr.height / s };
        }
      }
      const h = H * 0.55;
      const w = (h * 63) / 88;
      return { x: (W - w) / 2, y: (H - h) / 2, w, h };
    };

    const face = (w: number, h: number, c: NonNullable<typeof cam.card>) => {
      const ink = c.pale ? '#fff' : c.light ? '#f4f1ea' : '#111';
      ctx.fillStyle = c.pale ? 'rgb(150, 150, 150)' : c.light ? '#26262b' : '#f4f1ea';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#222';
      ctx.lineWidth = Math.max(2, w * 0.01);
      ctx.strokeRect(0, 0, w, h);
      ctx.fillStyle = ink;
      ctx.textBaseline = 'alphabetic';
      // H-1561: the rules box above the code: in three parts across, two of them shaded, which two from the code (the
      // codes the tests use each get another pair). Shaded at 160, so neither binarisation keeps it (SCAN-020).
      // H-1563: from 82 to 91.5 % of the height, inside the code band (the picture check's copy) but clear of the name
      // crop (to 80 %; its left edge there read as an "l" before the name) and of the code's line (from about 93 %).
      if (!c.plain) {
        let hash = 7;
        for (const ch of c.art ?? c.code ?? (c.name ?? []).join(' ')) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
        const parts = [0b011, 0b101, 0b110, 0b000][(hash >>> 7) % 4];
        // A pale card's is 30 darker than the card: under the 40 at which the adaptive filter sees print.
        ctx.fillStyle = c.pale ? 'rgb(120, 120, 120)' : c.light ? 'rgb(72, 72, 70)' : 'rgb(160, 160, 156)';
        for (let i = 0; i < 3; i++) if (parts & (1 << i)) ctx.fillRect(w * (0.02 + i * 0.21), h * 0.82, w * 0.21, h * 0.095);
        // H-1569: the art, 4 x 4 blocks above the name crop (from 50 %), shaded by the code in the same faint grey: the
        // picture check looks at the whole card (SCAN-132 (g)), and every real card has its own art. A dark card's is lighter,
        // as real art is beside its white print.
        if (c.light) ctx.fillStyle = 'rgb(150, 150, 146)';
        for (let i = 0; i < 16; i++) {
          hash = (Math.imul(hash, 1103515245) + 12345) >>> 0;
          if (hash & 0x10000) ctx.fillRect(w * (0.2 + (i % 4) * 0.15), h * (0.08 + Math.floor(i / 4) * 0.09), w * 0.15, h * 0.09);
        }
        // H-1900: art at the far end too. Turned right, that end lies where the sharpness check looks (SCAN-029, the upright code
        // band). The blocks above come from the code's text, and for some codes (276*/298) none reaches in there, so nothing was
        // read. Real Battlefields score 3000 and more there (15 is needed).
        if (c.light && c.turn) ctx.fillRect(w * 0.84, h * 0.4, w * 0.1, h * 0.3);
        ctx.fillStyle = ink;
      }
      const lines = c.name ?? [];
      // Print sizes follow the card's long edge: a Battlefield's text is the same size as a portrait card's.
      const long = Math.max(w, h);
      const nameH = long * 0.055;
      ctx.font = `600 ${nameH}px Arial, sans-serif`;
      // The name area: 50 to 80 % of the height (SCAN-024); landscape names sit at 65 to 79 %.
      const top = c.turn ? 0.7 : 0.58;
      lines.forEach((l, i) => ctx.fillText(l, w * 0.08, h * top + i * nameH * 1.3));
      if (c.code) {
        const codeH = Math.max(14, long * 0.026);
        ctx.font = `700 ${codeH}px Arial, sans-serif`;
        ctx.fillText(c.code, w * 0.06, h * 0.955);
      }
    };

    let heldCard: unknown = null;
    let heldAt = guide();
    let jolt = { x: 0, y: 0 };
    setInterval(() => {
      const s = cam['shake'] as number;
      jolt = { x: (Math.random() * 2 - 1) * s, y: (Math.random() * 2 - 1) * s };
    }, 120);
    const draw = () => {
      const c = cam.card;
      if (c !== heldCard) {
        heldCard = c;
        const g = guide();
        const at = cam['held'] as { x: number; y: number; scale: number };
        heldAt = { x: g.x + g.w * (at.x + (1 - at.scale) / 2), y: g.y + g.h * (at.y + (1 - at.scale) / 2), w: g.w * at.scale, h: g.h * at.scale };
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!c) {
        // An empty table: flat, so too soft to read (SCAN-029).
        ctx.fillStyle = '#7a7a7a';
        ctx.fillRect(0, 0, W, H);
        return;
      }
      ctx.fillStyle = '#3b3b3b';
      ctx.fillRect(0, 0, W, H);
      const g = cam['fixed'] ? { ...heldAt, x: heldAt.x + jolt.x * heldAt.w, y: heldAt.y + jolt.y * heldAt.h } : guide();
      if (c.under) lay(c.under as typeof c, g, 0.08);
      lay(c, g, 0);
    };
    /** `c` in the box `g`, moved `down` (a share of the card's height) towards its own lower edge. */
    const lay = (c: NonNullable<typeof cam.card>, g: ReturnType<typeof guide>, down: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!c.turn) {
        ctx.translate(g.x, g.y + g.h * down);
        face(g.w, g.h, c);
        return;
      }
      // A Battlefield (landscape) held portrait: its long edge along the box's height, turned either way.
      ctx.translate(g.x + g.w / 2, g.y + g.h / 2);
      ctx.rotate(c.turn === 'cw' ? Math.PI / 2 : -Math.PI / 2);
      ctx.translate(-g.h / 2, -g.w / 2 + g.w * down);
      face(g.h, g.w, c);
    };
    const cover = (g: ReturnType<typeof guide>, hand: boolean) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#6b6b6b';
      ctx.fillRect(g.x - g.w * 0.1, g.y - g.h * 0.1, g.w * 1.2, g.h * 1.3);
      if (!hand) return;
      // H-1600: a hand, not an empty table (SCAN-156): fingers with their edges and creases.
      for (let i = 0; i < 4; i++) {
        const x = g.x + g.w * (0.12 + i * 0.22);
        ctx.fillStyle = i % 2 ? '#c99a7c' : '#b98668';
        ctx.fillRect(x, g.y - g.h * 0.1, g.w * 0.18, g.h * 1.3);
        ctx.fillStyle = '#7a5040';
        for (let k = 1; k < 4; k++) ctx.fillRect(x, g.y + g.h * k * 0.25, g.w * 0.18, Math.max(2, g.h * 0.015));
      }
    };
    /** H-1780: the light over the whole picture. */
    const shine = (light: string) => {
      const g = guide();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.random() * 0.02})`;
      ctx.fillRect(0, 0, W, H);
      if (light === 'torch') {
        // On the art, clear of the name and the code; it trembles by 1 % of the box.
        const x = g.x + g.w * (0.6 + Math.random() * 0.01);
        const y = g.y + g.h * (0.25 + Math.random() * 0.01);
        const glare = ctx.createRadialGradient(x, y, 0, x, y, g.h * 0.16);
        glare.addColorStop(0, `rgba(255, 255, 255, ${0.9 + Math.random() * 0.1})`);
        glare.addColorStop(0.5, 'rgba(255, 255, 255, 0.6)');
        glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = glare;
        ctx.fillRect(g.x, g.y, g.w, g.h);
      } else if (light === 'shadow') {
        // Soft edges, as wide as the box, across it in 1 of every 3 s.
        const x = g.x - g.w * 1.5 + ((performance.now() % 3000) / 1000) * g.w * 3;
        const shade = ctx.createLinearGradient(x, 0, x + g.w, 0);
        shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
        shade.addColorStop(0.5, 'rgba(0, 0, 0, 0.4)');
        shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(x, 0, g.w, H);
      }
    };
    const small = document.createElement('canvas');
    const smallCtx = small.getContext('2d')!;
    const drawAll = () => {
      const pass = cam['pass'] as FakeCamState['pass'];
      const p = pass ? (performance.now() - pass.from) / pass.ms : 0;
      // The hand is over the box: the card it lays lies there from now on.
      if (pass?.card && p >= 0.5) {
        if (pass.held) cam['held'] = pass.held;
        cam.card = { ...pass.card } as typeof cam.card;
        pass.card = undefined;
      }
      draw();
      if (cam['cover']) cover(guide(), cam['cover'] === 'hand');
      if (pass && p < 1) {
        const g = guide();
        const away = 1 - Math.sin(Math.PI * p);
        cover({ ...g, x: g.x + g.w * away, y: g.y + g.h * 1.4 * away }, true);
      } else if (pass) cam['pass'] = null;
      if (cam['light']) shine(cam['light'] as string);
      if (cam['soft']) {
        const by = cam['soft'] === 'mild' ? 16 : 48;
        small.width = W / by;
        small.height = Math.round(H / by);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        smallCtx.imageSmoothingQuality = 'high';
        smallCtx.drawImage(canvas, 0, 0, small.width, small.height);
        ctx.drawImage(small, 0, 0, W, H);
      }
    };
    setInterval(drawAll, 1000 / (cam['fps'] as number));
    drawAll();

    const media = navigator.mediaDevices;
    let lastStop = -Infinity;
    media.getUserMedia = async (constraints?: MediaStreamConstraints) => {
      (cam.constraints as unknown[]).push(JSON.parse(JSON.stringify(constraints ?? {})));
      if (cam.hang) return new Promise<MediaStream>(() => undefined);
      if (cam.fail) throw new DOMException('fake', cam.fail as string);
      if (cam['failFirst'] && (cam.constraints as unknown[]).length === 1) throw new DOMException('fake', cam['failFirst'] as string);
      const deviceId = (constraints?.video as { deviceId?: { exact?: string } } | undefined)?.deviceId?.exact;
      if (performance.now() - lastStop < (cam.releaseMs as number)) throw new DOMException('fake', 'NotReadableError');
      if (deviceId && (cam.broken as string[]).includes(deviceId)) throw new DOMException('fake', 'NotReadableError');
      if (deviceId && !(cam.devices as { deviceId: string }[]).some((d) => d.deviceId === deviceId)) throw new DOMException('fake', 'OverconstrainedError');
      if (cam.openMs) await new Promise((r) => setTimeout(r, cam.openMs as number));
      if (cam.denyAfterOpenMs) throw new DOMException('fake', 'NotAllowedError');
      const stream = canvas.captureStream(cam['fps'] as number);
      const track = stream.getVideoTracks()[0];
      const label = deviceId ? (cam.devices as { deviceId: string; label: string }[]).find((d) => d.deviceId === deviceId)?.label ?? 'Back Camera' : (cam.label as string);
      Object.defineProperty(track, 'label', { value: label });
      const openId = deviceId ?? (cam.devices as { deviceId: string; label: string }[]).find((d) => d.label === label)?.deviceId;
      const caps = (cam.capsOf as Record<string, Record<string, unknown>>)[openId ?? ''] ?? (cam.caps as Record<string, unknown> | null);
      let firstRead = 0;
      const capsNow = () => {
        firstRead ||= performance.now();
        return (performance.now() - firstRead >= (cam.capsLateMs as number) ? caps : {}) as MediaTrackCapabilities;
      };
      if (caps) track.getCapabilities = capsNow;
      else Object.defineProperty(track, 'getCapabilities', { value: undefined });
      // The zoom setting follows what was applied (1 until something sets it), for SCAN-103.
      const settings: Record<string, unknown> = { deviceId: openId, ...(caps?.['zoom'] ? { zoom: 1 } : {}) };
      const hasTorch = !!caps?.['torch'];
      if (hasTorch && cam.torch !== 'silent') settings['torch'] = false;
      track.getSettings = () => ({ ...settings }) as MediaTrackSettings;
      let ended = false;
      let busy = 0;
      track.applyConstraints = async (c?: MediaTrackConstraints) => {
        if (ended) (cam.lateApplies as number)++;
        (cam.applied as unknown[]).push(JSON.parse(JSON.stringify(c ?? {})));
        for (const set of [c ?? {}, ...((c?.advanced as object[] | undefined) ?? [])]) if ('zoom' in set) settings['zoom'] = (set as { zoom: unknown }).zoom;
        if (cam.applyMs) {
          busy++;
          await new Promise((r) => setTimeout(r, cam.applyMs as number));
          busy--;
        }
        // Each call replaces the earlier constraints: a request that leaves the torch out turns it off.
        const sets = (c?.advanced ?? []) as { torch?: boolean; focusMode?: string }[];
        if (cam.torch === 'no-pair' && sets.some((set) => 'torch' in set && 'focusMode' in set)) throw new DOMException('fake', 'OverconstrainedError');
        if (hasTorch && cam.torch !== 'silent')
          settings['torch'] = cam.torch !== 'ignored' && (sets.some((set) => set.torch) || (cam.torch === 'stuck' && settings['torch'] === true));
      };
      const stop = track.stop.bind(track);
      track.stop = () => {
        if (ended) return;
        ended = true;
        lastStop = performance.now();
        if (busy) (cam.stoppedBusy as number)++;
        if (settings['torch']) (cam.stoppedLit as number)++;
        (cam.stopped as number)++;
        (cam.live as number)--;
        stop();
      };
      (cam.live as number)++;
      cam.labelsKnown = true;
      cam.maxLive = Math.max(cam.maxLive as number, cam.live as number);
      return stream;
    };
    // Before permission a browser lists cameras without names or ids.
    media.enumerateDevices = async () =>
      (cam.labelsKnown ? cam.devices : (cam.devices as object[]).map((d) => ({ ...d, deviceId: '', label: '' }))) as unknown as MediaDeviceInfo[];
    navigator.vibrate = ((ms: number) => {
      (cam.vibrate as number[]).push(ms);
      (cam['vibrateAt'] as number[]).push(performance.now());
      return true;
    }) as Navigator['vibrate'];
    const AC = window.AudioContext;
    if (AC) {
      const osc = AC.prototype.createOscillator;
      AC.prototype.createOscillator = function (this: AudioContext) {
        (cam.oscillators as number)++;
        const o = osc.call(this);
        const set = o.frequency.setValueAtTime.bind(o.frequency);
        o.frequency.setValueAtTime = (v: number, t: number) => {
          (cam.notes as number[]).push(v);
          (cam['notesAt'] as number[]).push(performance.now());
          return set(v, t);
        };
        return o;
      };
    }
  }, init);
}

/** Sets the card in front of the fake camera (null: an empty table). */
export async function showCard(page: Page, card: FakeCard | null): Promise<void> {
  await page.evaluate((c) => ((window as unknown as { __cam: { card: unknown } }).__cam.card = c), card);
}

/**
 * H-1780 (ACs 181, 182, 187 to 189): a hand passes through the box for `ms` and, when `card` is given, lays it there halfway (at
 * `held`, with `fixed`). The same card at the same spot ends in the same picture as before. Returns when it came in (page clock).
 */
export function passHand(page: Page, o: { ms?: number; card?: FakeCard; held?: FakeCamState['held'] } = {}): Promise<number> {
  return page.evaluate((o) => {
    const from = performance.now();
    (window as unknown as { __cam: { pass: unknown } }).__cam.pass = { ms: 250, ...o, from };
    return from;
  }, o);
}

/** SCAN-167 (b): the message for the last card still lying there. */
export const SAME_CARD = 'Card already scanned. Adding an extra copy in 2 seconds.';

/** `extraCopyMs` out of reach: the message shows and stays, and nothing is added by itself. */
export const NEVER = 1_000_000_000;

/**
 * SPEC-020 "Since 0.8.0" (H-1780): a test that keeps a card in the box and checks that no **read** adds a copy holds the extra
 * copy's timer off. Before `page.goto`; it holds for every scan screen the page opens, also after a reload. `setExtraCopy`
 * changes it later.
 */
export async function holdExtraCopy(page: Page): Promise<void> {
  await page.addInitScript((never) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const w = window as unknown as { __extraCopyMs: number; ng?: Any };
    w.__extraCopyMs = never;
    setInterval(() => {
      const el = document.querySelector('app-scan-screen');
      const t = el && w.ng?.['getComponent']?.(el)?.decider?.t;
      if (t && t.extraCopyMs !== w.__extraCopyMs) t.extraCopyMs = w.__extraCopyMs;
    }, 50);
  }, NEVER);
}

/** After `holdExtraCopy`, on the open scan screen: the real 2 s again, or off again (`NEVER`). */
export async function setExtraCopy(page: Page, ms: number): Promise<void> {
  await page.evaluate((ms) => ((window as unknown as { __extraCopyMs: number }).__extraCopyMs = ms), ms);
  await tune(page, { extraCopyMs: ms });
}

/** Sets values of the open scan screen's tuning (`decider.t`), read live by the app. */
export async function tune(page: Page, v: { extraCopyMs?: number; extraCopiesMax?: number; pauseMs?: number; movesMax?: number; resetTiles?: number }): Promise<void> {
  await page.evaluate((v) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const ng = (window as unknown as { ng: { getComponent(e: Element | null): Any } }).ng;
    const t = ng.getComponent(document.querySelector('app-scan-screen'))['decider']['t'] as Any;
    if (v.extraCopyMs !== undefined) t['extraCopyMs'] = v.extraCopyMs;
    if (v.extraCopiesMax !== undefined) t['extraCopiesMax'] = v.extraCopiesMax;
    if (v.pauseMs !== undefined) t['pauseMs'] = v.pauseMs;
    if (v.movesMax !== undefined) t['held']['movesMax'] = v.movesMax;
    if (v.resetTiles !== undefined) t['picture']['resetTiles'] = v.resetTiles;
  }, v);
}

export async function camState(page: Page): Promise<FakeCamState> {
  return page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __cam: unknown }).__cam)) as FakeCamState);
}

/** Removes the camera API (the three-pill menu, SPEC-007 AC 74 v0.41). */
export async function removeCameraApi(page: Page): Promise<void> {
  await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }));
}

/**
 * SCAN-106 (AC 46): holds the reader's answers back, so a test can act while a read runs (call before `page.goto`).
 * `hold`: which answers wait (the name reads are the ones in page mode 6); `confidence`: every word comes back
 * with it (10: a `light` card's code locks once both filters read it and its name is checked, SCAN-022, SCAN-027; 90: it locks at once); `reads` counts the reads started.
 * `misread` (H-1607): while `window.__reader.misread` is true, every answer has `from` replaced by `to` (the same card, read wrong).
 * `missed` (H-1754): in every answer, `missed` is `from` instead, for a test whose reader must not lose the small `a` by itself.
 */
export async function installHeldReader(page: Page, init: { hold: 'none' | 'all' | 'names'; confidence?: number; /** Each read takes at least this long (a phone's). */ readMs?: number; misread?: { from: string; to: string; missed?: string } }): Promise<void> {
  await page.addInitScript((init) => {
    // H-1561: `log` has each read's start and end (page clock, worker number) for the reader-call counts of ACs 67 to 75.
    const reader = { hold: init.hold, held: [] as (() => void)[], reads: 0, names: 0, workers: 0, misread: false, log: [] as { t: number; w: number; e: 's' | 'e'; text?: string }[] };
    (window as unknown as { __reader: unknown }).__reader = reader;
    const grade = (v: unknown): void => {
      if (!v || typeof v !== 'object') return;
      for (const [k, x] of Object.entries(v)) {
        if (k === 'confidence') (v as Record<string, unknown>)[k] = init.confidence;
        else grade(x);
      }
    };
    const replace = (v: unknown, from: string, to: string): void => {
      if (!v || typeof v !== 'object') return;
      for (const [k, x] of Object.entries(v)) {
        if (typeof x === 'string') (v as Record<string, unknown>)[k] = x.split(from).join(to);
        else replace(x, from, to);
      }
    };
    const Native = window.Worker;
    window.Worker = class extends Native {
      private names = false;
      private readonly id = reader.workers++;
      private from = 0;
      override postMessage(message: { action?: string; payload?: { params?: Record<string, string> } }, options?: StructuredSerializeOptions | Transferable[]): void {
        if (message.action === 'setParameters') this.names = message.payload?.params?.['tessedit_pageseg_mode'] === '6';
        if (message.action === 'recognize') {
          reader.reads++;
          this.from = performance.now();
          reader.log.push({ t: performance.now(), w: this.id, e: 's' });
          if (this.names) reader.names++;
        }
        super.postMessage(message, options as StructuredSerializeOptions);
      }
      override set onmessage(fn: (e: { data: unknown }) => void) {
        super.onmessage = (e: MessageEvent) => {
          if (e.data?.action !== 'recognize' || e.data.status !== 'resolve') return fn(e);
          const wait = (init.readMs ?? 0) - (performance.now() - this.from);
          if (wait > 0) setTimeout(() => answer(e), wait);
          else answer(e);
        };
        const answer = (e: MessageEvent) => {
          reader.log.push({ t: performance.now(), w: this.id, e: 'e', text: String((e.data.data as { text?: unknown } | undefined)?.text ?? '').trim() });
          if (init.confidence !== undefined) grade(e.data.data);
          if (init.misread?.missed) replace(e.data.data, init.misread.missed, init.misread.from);
          if (reader.misread && init.misread) replace(e.data.data, init.misread.from, init.misread.to);
          const data = e.data;
          if (reader.hold === 'all' || (reader.hold === 'names' && this.names)) reader.held.push(() => fn({ data }));
          else fn({ data });
        };
      }
    } as unknown as typeof Worker;
  }, init);
}

/** The reads started so far (all, and the name reads) and the answers held back now. */
export function readerState(page: Page): Promise<{ reads: number; names: number; held: number }> {
  return page.evaluate(() => {
    const r = (window as unknown as { __reader: { reads: number; names: number; held: unknown[] } }).__reader;
    return { reads: r.reads, names: r.names, held: r.held.length };
  });
}

/** Lets the held answers through, and every later one. */
export async function releaseReader(page: Page): Promise<void> {
  await page.evaluate(() => {
    const r = (window as unknown as { __reader: { hold: string; held: (() => void)[] } }).__reader;
    r.hold = 'none';
    for (const f of r.held.splice(0)) f();
  });
}

/**
 * H-1561 (ACs 72, 74): counts, from page load, the gate's grabs (a `drawImage` from the video, or since H-1600 from its
 * `cutOut` copy, into the only
 * canvas that is not made for reading back, `lookAt`, SCAN-029, SCAN-114) and, once `countFrames` ran, the frames the scan's video delivered. `noFrameCallback` removes
 * `requestVideoFrameCallback` (the about-15-a-second path of SCAN-114). Call before `page.goto`.
 */
export async function installScanCounters(page: Page, opts: { noFrameCallback?: boolean } = {}): Promise<void> {
  await page.addInitScript((opts) => {
    const st = { grabs: [] as number[], frames: [] as number[] };
    (window as unknown as { __scan: typeof st }).__scan = st;
    if (opts.noFrameCallback) {
      (window as unknown as { __rvfc: unknown }).__rvfc = HTMLVideoElement.prototype.requestVideoFrameCallback;
      Object.defineProperty(HTMLVideoElement.prototype, 'requestVideoFrameCallback', { value: undefined, configurable: true });
      Object.defineProperty(HTMLVideoElement.prototype, 'cancelVideoFrameCallback', { value: undefined, configurable: true });
    }
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
      if ((a[0] instanceof HTMLVideoElement || a[0] instanceof ImageBitmap) && !this.getContextAttributes().willReadFrequently) st.grabs.push(performance.now());
      return (draw as (...x: unknown[]) => void).apply(this, a);
    } as typeof draw;
  }, opts);
}

/** Starts counting the frames the scan's video delivers (by `requestVideoFrameCallback`, the test's own). */
export async function countFrames(page: Page): Promise<void> {
  await page.evaluate(() => {
    const st = (window as unknown as { __scan: { frames: number[] } }).__scan;
    const v = document.querySelector('app-scan-screen video') as HTMLVideoElement & { requestVideoFrameCallback: (cb: () => void) => number };
    const proto = Object.getOwnPropertyDescriptor(HTMLVideoElement.prototype, 'requestVideoFrameCallback');
    // With the callback removed for the app, the test still counts frames through the native one, kept here.
    const rvfc = (window as unknown as { __rvfc?: typeof v.requestVideoFrameCallback }).__rvfc ?? proto?.value;
    if (typeof rvfc !== 'function') return;
    const each = () => {
      st.frames.push(performance.now());
      rvfc.call(v, each);
    };
    rvfc.call(v, each);
  });
}

/** Gate grabs and video frames between two times (ms, page clock); `since` alone: up to now. */
export function scanCounts(page: Page, since: number, until?: number): Promise<{ grabs: number; frames: number; now: number }> {
  return page.evaluate(
    ([since, until]) => {
      const st = (window as unknown as { __scan: { grabs: number[]; frames: number[] } }).__scan;
      const now = performance.now();
      const end = until ?? now;
      const n = (xs: number[]) => xs.filter((t) => t >= since && t < end).length;
      return { grabs: n(st.grabs), frames: n(st.frames), now };
    },
    [since, until] as const,
  );
}

/** H-1561: the reads that started between two times (page clock), the workers they ran on, and the most in flight at once. */
export function readerCalls(page: Page, since: number, until?: number): Promise<{ starts: number[]; workers: number[]; maxInFlight: number }> {
  return page.evaluate(
    ([since, until]) => {
      const r = (window as unknown as { __reader: { log: { t: number; w: number; e: 's' | 'e' }[] } }).__reader;
      const end = until ?? performance.now();
      const starts = r.log.filter((x) => x.e === 's' && x.t >= since && x.t < end);
      let inFlight = 0;
      let maxInFlight = 0;
      for (const x of r.log) {
        if (x.t >= end) break;
        inFlight += x.e === 's' ? 1 : -1;
        if (x.t >= since) maxInFlight = Math.max(maxInFlight, inFlight);
      }
      return { starts: starts.map((x) => x.t), workers: [...new Set(starts.map((x) => x.w))], maxInFlight };
    },
    [since, until] as const,
  );
}

/**
 * SCAN-150: from `from` to `to` (page clock) the only reads are the light checks of a card held since `heldAt`: at least one,
 * never two in flight, at most one a second for 10 s, then one every 3 s. A check that misses is followed at once by the next, at
 * most 6 in a row: `unread` 'half': the reader can't read this card's name (or its code), so every other check misses (half as
 * many again); 'all': neither, so after the 6 it is one a second throughout. Returns their starts.
 *
 * SCAN-158 (AC 67, RJ Q53, Q55): a window that starts in the countdown of a card locked at `heldAt` has three parts. Up to
 * 1 s before zero (`heldAt` + 2 s): the countdown's light scan, never two in flight, at most one a second. From then until
 * the card is held again (the decider's hold: its own name read in a frame after zero): the full scan, both readers and a
 * fresh one at zero; it is not limited here, its starts are returned in `full`. From that hold on: the light checks as above,
 * counted from the hold, and never two in flight among the reads started since. A window that starts after zero is checked as
 * before, all of it. `scanAt`: a full scan with no countdown starts then (a resume, SCAN-158, AC 160); the light checks follow
 * once the card is held again.
 *
 * `unread` 'all' in a window that starts in the countdown: the card's own name is never read, so it is not held again after zero
 * (SCAN-153): the full scan goes on, reported as `full`, and after SCAN-113's 10 s there is at most one read a second.
 */
export async function onlyChecks(page: Page, heldAt: number, from: number, to: number, o: { unread?: 'half' | 'all'; scanAt?: number } = {}): Promise<number[] & { full: number[] }> {
  const most = (a: number, b: number, since: number) => {
    const slowFrom = Math.min(b, Math.max(a, since + 10_000));
    const fast = slowFrom > a ? Math.floor((slowFrom - a) / 1000) + 1 : 0;
    const slow = b > slowFrom ? Math.floor((b - slowFrom) / 3000) + 1 : 0;
    return o.unread === 'all' ? Math.floor((b - a) / 1000) + 1 + 6 : Math.ceil((fast + slow) * (o.unread ? 1.5 : 1));
  };
  if (o.scanAt === undefined ? from >= heldAt + 3000 : from > o.scanAt) {
    const { starts, maxInFlight } = await readerCalls(page, from, to);
    expect(starts.length, 'SCAN-150: the checks go on').toBeGreaterThan(0);
    expect(starts.length, 'SCAN-150: no reads beyond the light checks').toBeLessThanOrEqual(most(from, to, heldAt));
    expect(maxInFlight, 'SCAN-150: one at a time').toBeLessThanOrEqual(1);
    return Object.assign(starts, { full: [] as number[] });
  }
  const fullFrom = o.scanAt ?? heldAt + 2000;
  const light: number[] = [];
  const countdown = await readerCalls(page, from, Math.min(to, fullFrom));
  expect(countdown.starts.length, "SCAN-158: the countdown's light scan, at most one a second").toBeLessThanOrEqual(Math.floor((Math.min(to, fullFrom) - from) / 1000) + 1);
  expect(countdown.maxInFlight, "SCAN-158: the countdown's light scan, one at a time").toBeLessThanOrEqual(1);
  light.push(...countdown.starts);
  if (to <= fullFrom) {
    if (to - from >= 1000) expect(light.length, "SCAN-158: the countdown's light scan goes on").toBeGreaterThan(0);
    return Object.assign(light, { full: [] as number[] });
  }
  const again = await page.evaluate(() => {
    const ng = (window as unknown as { ng?: { getComponent(e: Element | null): Record<string, unknown> | null } }).ng;
    const d = ng?.getComponent(document.querySelector('app-scan-screen'))?.['decider'] as { isHeld: boolean; heldAt: number } | undefined;
    return d?.isHeld ? d.heldAt : null;
  });
  if (o.unread === 'all') {
    expect(again, "SCAN-153: without its own name read the card is not held").toBeNull();
    const rest = fullFrom + 12_000;
    const full = (await readerCalls(page, fullFrom, to)).starts;
    expect(full.length, 'SCAN-113: the full scan goes on').toBeGreaterThan(0);
    if (to > rest) expect(full.filter((x) => x >= rest).length, 'SCAN-113 (c): then at most one read a second').toBeLessThanOrEqual(Math.floor((to - rest) / 1000) + 1);
    return Object.assign(light, { full });
  }
  expect(again, 'SCAN-153, SCAN-158: the card is held again after the full scan at zero').not.toBeNull();
  const held = Math.min(to, Math.max(fullFrom, again!));
  const full = (await readerCalls(page, fullFrom, held)).starts;
  if (to > held) {
    const { starts } = await readerCalls(page, held, to);
    const inFlight = await page.evaluate(
      ([since, end]) => {
        const log = (window as unknown as { __reader: { log: { t: number; w: number; e: 's' | 'e' }[] } }).__reader.log;
        const mine = new Set<number>();
        let n = 0;
        for (const x of log) {
          if (x.t >= end) break;
          if (x.e === 's' && x.t >= since) mine.add(x.w);
          else if (x.e === 'e') mine.delete(x.w);
          n = Math.max(n, mine.size);
        }
        return n;
      },
      [held, to] as const,
    );
    if (to - held > 1300) expect(starts.length, 'SCAN-150: the checks go on (the first a second after the hold)').toBeGreaterThan(0);
    expect(starts.length, 'SCAN-150: no reads beyond the light checks').toBeLessThanOrEqual(most(held, to, held));
    expect(inFlight, 'SCAN-150: one at a time').toBeLessThanOrEqual(1);
    light.push(...starts);
  }
  expect(light.length + full.length, 'SCAN-150, SCAN-158: the reads go on').toBeGreaterThan(0);
  return Object.assign(light, { full });
}

/** The page's clock (ms), to time windows against the counters. */
export function pageNow(page: Page): Promise<number> {
  return page.evaluate(() => performance.now());
}

/**
 * H-1563: a log of what the scan decided from, for a failed run: each code read (raw text, how, filter, confidence, the
 * printing it snapped to, its distance and the nearest 3), each name read, each non-soft tick's decision, each lock, its
 * name check and each picture event, on the page clock. Call once the scan screen is open (it wraps the decider's methods);
 * `attachScanLog` adds it to the test's report when the test failed.
 */
export async function installScanLog(page: Page): Promise<void> {
  await page.evaluate(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const ng = (window as unknown as { ng?: { getComponent(e: Element | null): Any | null } }).ng;
    const screen = ng?.getComponent(document.querySelector('app-scan-screen'));
    if (!screen?.['decider']) return;
    const P = Object.getPrototypeOf(screen['decider']) as Any;
    if (P['__logged']) return;
    P['__logged'] = true;
    const log: unknown[] = [];
    (window as unknown as { __scanLog: unknown[] }).__scanLog = log;
    const code = (x: Any | null | undefined) =>
      x && {
        raw: x['raw'],
        o: x['orient'],
        bin: x['bin'], // SCAN-022 (0.3.1): the read's filter
        conf: x['confidence'],
        p: x['snap']?.printing?.printingId ?? null,
        partial: !!x['snap']?.partial,
        dist: x['snap']?.dist,
        top: ((x['snap']?.top ?? []) as Any[]).slice(0, 3).map((y) => `${y['printing'].printingId}:${y['dist']}`).join(' '),
      };
    const wrap = (name: string, entry: (args: Any[], res: Any) => unknown) => {
      const original = P[name] as (...a: unknown[]) => Any;
      P[name] = function (this: unknown, ...args: Any[]) {
        const res = original.apply(this, args);
        const e = entry(args, res);
        if (e) log.push({ t: Math.round(performance.now()), m: name, ...(e as object) });
        return res;
      };
    };
    wrap('noteCode', (a) => ({ read: code(a[0]), frame: Math.round(Number(a[2] ?? a[1])) }));
    wrap('noteName', (a) => ({ text: a[0]['text'], matches: (a[0]['matches'] as Any[]).slice(0, 2).map((m) => `${m['card'].name}:${(m['score'] as number).toFixed(2)}`).join(' ') }));
    wrap('handle', (a, res) => (a[0]['soft'] ? null : { code: a[0]['code'] === undefined ? 'none' : code(a[0]['code']), res: res['kind'] === 'idle' ? res['status'] : res['kind'] }));
    wrap('lock', (a) => ({ lock: a[0]['printing'].printingId, rule: a[0]['rule'] }));
    wrap('picture', (_a, res) => (res ? { picture: res } : null));
    wrap('checkName', (a, res) => ({ lock: a[0]['printing'].printingId, rule: a[0]['rule'], text: ([a[1]].flat() as Any[]).map((x) => (typeof x === 'string' ? x : x['text'])).join(' | '), asked: !!res }));
  });
}

/** H-1563: on a failed test, the scan log (`installScanLog`) as a JSON attachment. */
export async function attachScanLog(page: Page, info: TestInfo): Promise<void> {
  if (info.status === info.expectedStatus) return;
  const log = await page.evaluate(() => (window as unknown as { __scanLog?: unknown[] }).__scanLog ?? null).catch(() => null);
  if (log) await info.attach('scan-log.json', { body: JSON.stringify(log, null, 1), contentType: 'application/json' });
}
