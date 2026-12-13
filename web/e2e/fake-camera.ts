/**
 * H-1229 (SPEC-020 ACs 3, 10, 19 to 24): a fake rear camera for the Scan cards checks. `getUserMedia` returns a canvas
 * stream (1920 x 1080) on which a synthetic card is drawn inside the scan view's guide box (the box is mapped into the
 * stream the way the app maps it, object-fit: cover), so the real self-hosted reader (Tesseract.js) reads real pixels.
 * The track's capabilities, `applyConstraints`, `stop`, `navigator.vibrate` and the Web Audio oscillators are spied.
 *
 * A test drives it through `window.__cam` (see `FakeCamState`): which card shows, a failing or hanging camera, the
 * device list for the rear-camera switch (SCAN-102), the capabilities (SCAN-104) and the zoom setting (SCAN-103).
 */
import type { Page } from '@playwright/test';

export interface FakeCard {
  /** The printed code, e.g. 'OGN • 247/298'; null prints none (a name-only card). */
  readonly code: string | null;
  /** Name lines in the name area (e.g. ['Jinx', 'DEMOLITIONIST']). */
  readonly name?: readonly string[];
  /** A Battlefield held portrait, turned clockwise or counter-clockwise. */
  readonly turn?: 'cw' | 'ccw';
}

export interface FakeCamState {
  card: FakeCard | null;
  /** The card stays where it was first shown in the stream, as on a real phone; else it follows the guide box. */
  fixed: boolean;
  /** With `fixed`: how far off the guide box the card is held, as shares of the box, and its size against it. */
  held: { x: number; y: number; scale: number };
  /** With `fixed`: a hand that shakes; every 120 ms the card moves to a random place up to this share of the box off. */
  shake: number;
  /** getUserMedia rejects with this DOMException name. */
  fail: string | null;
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
}

/** Installs the fake before the app loads (call before `page.goto`). */
export async function installFakeCamera(page: Page, init: Partial<Pick<FakeCamState, 'fail' | 'hang' | 'label' | 'devices' | 'caps' | 'capsOf' | 'broken' | 'releaseMs' | 'openMs' | 'denyAfterOpenMs' | 'labelsKnown' | 'applyMs' | 'capsLateMs' | 'torch' | 'card' | 'fixed' | 'held' | 'shake'>> = {}): Promise<void> {
  await page.addInitScript((init) => {
    const W = 1920;
    const H = 1080;
    const cam = {
      card: null,
      fixed: false,
      held: { x: 0, y: 0, scale: 1 },
      shake: 0,
      fail: null,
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
      ...init,
    } as Record<string, unknown> & { card: { code: string | null; name?: string[]; turn?: 'cw' | 'ccw' } | null };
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
      ctx.fillStyle = '#f4f1ea';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#222';
      ctx.lineWidth = Math.max(2, w * 0.01);
      ctx.strokeRect(0, 0, w, h);
      ctx.fillStyle = '#111';
      ctx.textBaseline = 'alphabetic';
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
      if (!c.turn) {
        ctx.translate(g.x, g.y);
        face(g.w, g.h, c);
        return;
      }
      // A Battlefield (landscape) held portrait: its long edge along the box's height, turned either way.
      ctx.translate(g.x + g.w / 2, g.y + g.h / 2);
      ctx.rotate(c.turn === 'cw' ? Math.PI / 2 : -Math.PI / 2);
      ctx.translate(-g.h / 2, -g.w / 2);
      face(g.h, g.w, c);
    };
    setInterval(draw, 50);
    draw();

    const media = navigator.mediaDevices;
    let lastStop = -Infinity;
    media.getUserMedia = async (constraints?: MediaStreamConstraints) => {
      (cam.constraints as unknown[]).push(JSON.parse(JSON.stringify(constraints ?? {})));
      if (cam.hang) return new Promise<MediaStream>(() => undefined);
      if (cam.fail) throw new DOMException('fake', cam.fail as string);
      const deviceId = (constraints?.video as { deviceId?: { exact?: string } } | undefined)?.deviceId?.exact;
      if (performance.now() - lastStop < (cam.releaseMs as number)) throw new DOMException('fake', 'NotReadableError');
      if (deviceId && (cam.broken as string[]).includes(deviceId)) throw new DOMException('fake', 'NotReadableError');
      if (deviceId && !(cam.devices as { deviceId: string }[]).some((d) => d.deviceId === deviceId)) throw new DOMException('fake', 'OverconstrainedError');
      if (cam.openMs) await new Promise((r) => setTimeout(r, cam.openMs as number));
      if (cam.denyAfterOpenMs) throw new DOMException('fake', 'NotAllowedError');
      const stream = canvas.captureStream(20);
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
 * with it (10: a code locks on its second read and its name is checked, SCAN-022, SCAN-027; 90: it locks at once); `reads` counts the reads started.
 */
export async function installHeldReader(page: Page, init: { hold: 'none' | 'all' | 'names'; confidence?: number }): Promise<void> {
  await page.addInitScript((init) => {
    const reader = { hold: init.hold, held: [] as (() => void)[], reads: 0, names: 0 };
    (window as unknown as { __reader: unknown }).__reader = reader;
    const grade = (v: unknown): void => {
      if (!v || typeof v !== 'object') return;
      for (const [k, x] of Object.entries(v)) {
        if (k === 'confidence') (v as Record<string, unknown>)[k] = init.confidence;
        else grade(x);
      }
    };
    const Native = window.Worker;
    window.Worker = class extends Native {
      private names = false;
      override postMessage(message: { action?: string; payload?: { params?: Record<string, string> } }, options?: never): void {
        if (message.action === 'setParameters') this.names = message.payload?.params?.['tessedit_pageseg_mode'] === '6';
        if (message.action === 'recognize') {
          reader.reads++;
          if (this.names) reader.names++;
        }
        super.postMessage(message, options);
      }
      override set onmessage(fn: (e: { data: unknown }) => void) {
        super.onmessage = (e: MessageEvent) => {
          if (e.data?.action !== 'recognize' || e.data.status !== 'resolve') return fn(e);
          if (init.confidence !== undefined) grade(e.data.data);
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
