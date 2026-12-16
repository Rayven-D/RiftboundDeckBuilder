/**
 * SPEC-020 SCAN-002, SCAN-011, SCAN-013, SCAN-019, SCAN-070 to SCAN-072 (H-1229): the camera. A typed port of the
 * spike's `camera.js` without its testing tools (no zoom slider, manual focus or capability readout:
 * SCAN-015). Every capability is optional: Chrome on Android offers most (focusMode, pointsOfInterest, torch), iOS
 * Safari fewer; anything missing is skipped with no message. SCAN-103: the scan never applies zoom (RJ Q15: the camera
 * stays at 1x on every device).
 */
import { SCAN_TUNING } from './scan-tuning';

/**
 * SCAN-002: the Add menu offers Scan cards only in a secure context with `navigator.mediaDevices.getUserMedia`, checked
 * each time the menu opens. Having the API does not mean a camera exists (SCAN-071).
 */
export function cameraAvailable(win: { isSecureContext?: boolean; navigator?: { mediaDevices?: { getUserMedia?: unknown } } } | null | undefined = globalThis as never): boolean {
  return !!win && win.isSecureContext === true && typeof win.navigator?.mediaDevices?.getUserMedia === 'function';
}

/** SCAN-070, SCAN-071: what kind of start error it was. */
export type CameraError = 'denied' | 'none' | 'other';

export function cameraErrorKind(e: unknown): CameraError {
  const name = (e as { name?: unknown } | null)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError') return 'none';
  return 'other';
}

/**
 * SCAN-011, SCAN-032, SCAN-103: the rear camera, no audio, `ideal` 2560 x 1440 at `ideal` 15 frames a second; never a
 * zoom key, an `exact` or a `max`. The unsized retry (SCAN-107) is unchanged: it asks for neither (only the camera).
 */
export function cameraConstraints(deviceId: string | null, sized = true): MediaStreamConstraints {
  const { width, height, frameRate } = SCAN_TUNING.camera;
  const size = sized ? { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: frameRate } } : {};
  return { audio: false, video: deviceId ? { deviceId: { exact: deviceId }, ...size } : { facingMode: 'environment', ...size } };
}

/** Opens the camera (SCAN-011). */
export function openCamera(media: Pick<MediaDevices, 'getUserMedia'>, deviceId: string | null = null, sized = true): Promise<MediaStream> {
  return media.getUserMedia(cameraConstraints(deviceId, sized));
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * SCAN-107: opens a camera that may still be busy, as Android can be while it lets go of the one just stopped: a "not
 * readable" or aborted start is tried again after each of `cameraRetryMs`, the last time without asking for a size.
 * Anything else (a denial, a camera that is gone) rejects at once. Null when the view moved on (`live`) meanwhile.
 */
export async function openSteady(
  media: Pick<MediaDevices, 'getUserMedia'>,
  deviceId: string | null,
  live: () => boolean,
  pause: (ms: number) => Promise<void> = wait,
): Promise<MediaStream | null> {
  const waits = SCAN_TUNING.cameraRetryMs;
  for (let i = 0; live(); i++) {
    try {
      const stream = await openCamera(media, deviceId, i < waits.length);
      if (live()) return stream;
      stopStream(stream);
    } catch (e) {
      const name = (e as { name?: unknown } | null)?.name;
      // A denial is told even when the view moved on, so the caller does not ask again by itself.
      if (cameraErrorKind(e) === 'denied' || (live() && (i >= waits.length || (name !== 'NotReadableError' && name !== 'AbortError')))) throw e;
      if (live()) await pause(waits[i]);
    }
  }
  return null;
}

const ULTRA = /ultra|0[.,]5|wide[\s-]?angle/i;
const TELE = /tele/i;

/**
 * SCAN-102, SCAN-013 (*default, proposed*; the iPhone label words are unverified): how good a rear camera's label is.
 * 3 = "Triple", 2 = "Dual" (the combined virtual cameras, which switch to macro on their own), 1 = a plain back or rear
 * camera, 0 = only ultra-wide or telephoto (never chosen), -1 = no label (nothing to judge).
 */
export function cameraRank(label: string): number {
  if (!label.trim()) return -1;
  if (/triple/i.test(label)) return 3;
  if (/dual/i.test(label)) return 2;
  if (ULTRA.test(label) || TELE.test(label)) return 0;
  return 1;
}

/**
 * SCAN-102 (extends SCAN-013's ultra-wide rule): the rear camera to switch to, once and silently, when a better one
 * than the open camera is listed; else null (no labels, or the open one is already the best; one listed rear camera is
 * the best only when the open camera is ultra-wide, SCAN-013).
 */
export function bestRearCamera(currentLabel: string, cams: readonly { readonly deviceId: string; readonly label: string }[]): { readonly deviceId: string } | null {
  // Without a label for the open camera there is nothing to judge (SCAN-102: no labels, no switch).
  if (cameraRank(currentLabel) < 0) return null;
  let best: { deviceId: string; label: string } | null = null;
  for (const c of cams) if (c.deviceId && cameraRank(c.label) >= 1 && (!best || cameraRank(c.label) > cameraRank(best.label))) best = c;
  if (!best) return null;
  return cameraRank(best.label) > cameraRank(currentLabel) ? best : null;
}

const BACK = /back|rear|environment/i;

export interface CameraInput {
  readonly deviceId: string;
  readonly label: string;
}

/** Every video input (labels are filled in only after permission). */
export async function videoInputs(media: Pick<MediaDevices, 'enumerateDevices'>): Promise<CameraInput[]> {
  const all = (await media.enumerateDevices?.().catch(() => [])) ?? [];
  return all.filter((d) => d.kind === 'videoinput').map((d) => ({ deviceId: d.deviceId, label: d.label }));
}

/**
 * SCAN-106: the inputs that look like rear cameras, plus an open camera (`openId`) that is ultra-wide; else every
 * video input.
 */
export function rearCameras(cams: readonly CameraInput[], openId: string | null = null): readonly CameraInput[] {
  const back = cams.filter((d) => BACK.test(d.label) || (d.deviceId === openId && ULTRA.test(d.label)));
  return back.length ? back : cams;
}

const ANDROID = /^camera2? (\d+), facing back$/i;

/** SCAN-102 (c): the lowest-numbered rear camera with an Android-style label, leaving out `not`. */
export function lowestNumbered(cams: readonly CameraInput[], not: ReadonlySet<string | null>): CameraInput | null {
  const number = (c: CameraInput) => Number(ANDROID.exec(c.label.trim())?.[1] ?? NaN);
  return cams.filter((c) => c.deviceId && !not.has(c.deviceId) && number(c) >= 0).sort((a, b) => number(a) - number(b))[0] ?? null;
}

/**
 * SCAN-102 (d): the labels are readable before anything opened (permission was given earlier), so the camera SCAN-102
 * would end at is opened first: the lowest Android number, else the best label. Null: nothing to choose between.
 */
export function firstChoice(cams: readonly CameraInput[], not: ReadonlySet<string | null>): CameraInput | null {
  const back = cams.filter((c) => c.deviceId && BACK.test(c.label));
  if (back.length < 2) return null;
  const usable = back.filter((c) => !not.has(c.deviceId) && cameraRank(c.label) > 0);
  return lowestNumbered(usable, not) ?? usable.reduce<CameraInput | null>((a, c) => (a && cameraRank(a.label) >= cameraRank(c.label) ? a : c), null);
}

/** SCAN-106: "camera 0, facing back" (Android) is "Camera 0"; another label as given; none: its place in the list. */
export function cameraName(label: string, index: number): string {
  const android = ANDROID.exec(label.trim());
  return android ? `Camera ${android[1]}` : label.trim() || `Camera ${index + 1}`;
}

/** The device a track comes from: as the track reports it, else the input with its label. */
export function deviceIdOf(track: MediaStreamTrack | null, cams: readonly CameraInput[]): string | null {
  const id = track?.getSettings?.().deviceId;
  return id || (track?.label && cams.find((c) => c.label === track.label)?.deviceId) || null;
}

/**
 * SCAN-107: the chosen camera's id, in `localStorage` under one key, nothing else. A device setting like the chime
 * (`device-scan-chime`): not under `rift.`, so sign-out keeps it (SYNC-141 (d)).
 */
export const CAMERA_KEY = 'device-scan-camera';

export function readCameraId(storage: Pick<Storage, 'getItem'> | null | undefined): string | null {
  try {
    return storage?.getItem(CAMERA_KEY) || null;
  } catch {
    return null;
  }
}

/** Stores the choice, or drops it (null). */
export function writeCameraId(storage: Pick<Storage, 'setItem' | 'removeItem'> | null | undefined, id: string | null): void {
  try {
    if (id) storage?.setItem(CAMERA_KEY, id);
    else storage?.removeItem(CAMERA_KEY);
  } catch {
    // Blocked storage: the choice holds for this screen only.
  }
}

/** Camera capabilities beyond the standard ones (Chrome's image-capture constraints). Zoom is never read (SCAN-103). */
export interface ExtraCaps {
  readonly focusMode?: readonly string[];
  /** A boolean, or the list of possible values (`[true, false]`; a lone `false` = no torch). */
  readonly torch?: boolean | readonly boolean[];
  readonly pointsOfInterest?: unknown;
}

export function capsOf(track: MediaStreamTrack | null): ExtraCaps {
  try {
    return (track?.getCapabilities?.() ?? {}) as ExtraCaps;
  } catch {
    return {};
  }
}

/** Requests a camera has not answered yet, and cameras being stopped: SCAN-080 never stops one in the middle of a request. */
const inFlight = new WeakMap<MediaStreamTrack, Promise<unknown>>();
const ending = new WeakSet<MediaStreamTrack>();

/** False when the camera refused, or is stopping or stopped (a late refocus or torch try asks it nothing). */
function tryApply(track: MediaStreamTrack, c: Record<string, unknown>): Promise<boolean> {
  return ending.has(track) || track.readyState === 'ended' ? Promise.resolve(false) : send(track, c);
}

async function send(track: MediaStreamTrack, c: Record<string, unknown>): Promise<boolean> {
  const call = (async () => track.applyConstraints({ advanced: [c as MediaTrackConstraintSet] }))().then(
    () => true,
    () => false,
  );
  const all = Promise.all([inFlight.get(track), call]);
  inFlight.set(track, all);
  const ok = await call;
  if (inFlight.get(track) === all) inFlight.delete(track);
  return ok;
}

/** SCAN-019: the camera reports a torch. */
export function hasTorch(caps: ExtraCaps): boolean {
  return caps.torch === true || (Array.isArray(caps.torch) && caps.torch.includes(true));
}

/** SCAN-104: the camera can focus by itself or on a tap; a manual-only one (seen on an S24+, H-1266) cannot. */
export function hasFocusControl(caps: ExtraCaps): boolean {
  return Array.isArray(caps.focusMode) && caps.focusMode.some((m) => m === 'continuous' || m === 'single-shot');
}

/**
 * SCAN-013, SCAN-019, SCAN-104 (H-1265): reads the capabilities now and again for a short bounded time, because a
 * browser may fill them in late. `seen` gets each reading; it ends once torch and focus are both there, the time is
 * over, or the camera is no longer the open one.
 */
export async function watchCaps(track: MediaStreamTrack, seen: (caps: ExtraCaps) => void, alive: () => boolean, pause: (ms: number) => Promise<void> = wait): Promise<void> {
  for (let left = SCAN_TUNING.capsWaitMs; alive(); left -= SCAN_TUNING.capsStepMs) {
    const caps = capsOf(track);
    seen(caps);
    if ((hasTorch(caps) && hasFocusControl(caps)) || left <= 0) return;
    await pause(SCAN_TUNING.capsStepMs);
  }
}

/**
 * A focus request that keeps the torch as it is: `applyConstraints` replaces the earlier constraints, so a focus call
 * without the torch could turn it off. With the torch off, a camera that refuses the pair gets the focus alone.
 */
async function applyFocus(track: MediaStreamTrack, c: Record<string, unknown>, torch: boolean): Promise<boolean> {
  if (!hasTorch(capsOf(track))) return tryApply(track, c);
  return (await tryApply(track, { ...c, torch })) || (!torch && (await tryApply(track, c)));
}

/** SCAN-013: continuous autofocus where offered; no zoom (SCAN-103). Missing capabilities are skipped. */
export async function setUpTrack(track: MediaStreamTrack, torch = false): Promise<void> {
  if ((capsOf(track).focusMode ?? []).includes('continuous')) await applyFocus(track, { focusMode: 'continuous' }, torch);
}

/**
 * SCAN-013: tap to focus at (x, y), 0..1 of the frame: a single-shot focus there, then continuous again; where single
 * shot is missing, the point with continuous focus, or the point alone. `torch` is asked at each request, so the light
 * stays as it is at that moment (SCAN-019). Returns what was tried.
 */
export async function focusAt(
  track: MediaStreamTrack,
  x: number,
  y: number,
  torch: () => boolean = () => false,
  later: (fn: () => void, ms: number) => void = (fn, ms) => setTimeout(fn, ms),
): Promise<string> {
  const modes = capsOf(track).focusMode ?? [];
  const point = { pointsOfInterest: [{ x, y }] };
  if (modes.includes('single-shot') && (await applyFocus(track, { ...point, focusMode: 'single-shot' }, torch()))) {
    if (modes.includes('continuous')) later(() => void applyFocus(track, { ...point, focusMode: 'continuous' }, torch()), SCAN_TUNING.refocusContinuousMs);
    return 'single-shot';
  }
  if (modes.includes('continuous') && (await applyFocus(track, { ...point, focusMode: 'continuous' }, torch()))) return 'continuous';
  if (await applyFocus(track, point, torch())) return 'point';
  return 'none';
}

/** The track's torch setting agrees with `on` (after a moment to settle), or is not reported (then the call is trusted). */
async function torchIs(track: MediaStreamTrack, on: boolean): Promise<boolean> {
  for (let left = SCAN_TUNING.torchSettleMs; ; left -= SCAN_TUNING.torchStepMs) {
    const now = (track.getSettings?.() as { torch?: unknown } | undefined)?.torch;
    if (typeof now !== 'boolean' || now === on) return true;
    if (left <= 0) return false;
    await wait(SCAN_TUNING.torchStepMs);
  }
}

/** `unconfirmed`: the camera took the request, but its settings still say otherwise. `refused`: it took none. */
export type TorchResult = 'done' | 'unconfirmed' | 'refused';

/**
 * SCAN-019 (a): the torch on or off, with continuous focus kept; a camera that does not do both gets the torch alone.
 * `unconfirmed` is either a request ignored without an error (an `advanced` set that cannot be met is skipped) or a
 * light that did change while the settings read wrong (WebKit bug 280970): the two cannot be told apart.
 */
export async function setTorch(track: MediaStreamTrack, on: boolean): Promise<TorchResult> {
  const pair = (capsOf(track).focusMode ?? []).includes('continuous') ? [{ focusMode: 'continuous', torch: on }] : [];
  let result: TorchResult = 'refused';
  for (const c of [...pair, { torch: on }]) {
    if (!(await tryApply(track, c))) continue;
    if (await torchIs(track, on)) return 'done';
    result = 'unconfirmed';
  }
  return result;
}

/**
 * SCAN-080: the camera let go cleanly, so the browser's indicator goes out and the next open finds it free: a request
 * still running is waited for and a torch that may be lit (`lit`) is turned off first, each for a short bounded time.
 * With neither, it stops at once.
 */
export async function releaseStream(stream: MediaStream | null, lit: boolean): Promise<void> {
  for (const t of stream?.getTracks() ?? []) {
    if (ending.has(t)) continue;
    ending.add(t);
    const soon = (p: Promise<unknown>) => Promise.race([p, wait(SCAN_TUNING.releaseWaitMs)]);
    const busy = inFlight.get(t);
    if (busy) await soon(busy);
    if (lit && t.readyState !== 'ended' && hasTorch(capsOf(t))) await soon(send(t, { torch: false }));
    stopStream({ getTracks: () => [t] });
  }
}

/** Every track ended now, whatever it was doing. */
export function stopStream(stream: Pick<MediaStream, 'getTracks'> | null | undefined): void {
  for (const t of stream?.getTracks() ?? []) {
    try {
      t.stop();
    } catch {
      // Already ended.
    }
  }
}
