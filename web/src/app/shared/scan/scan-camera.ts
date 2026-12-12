/**
 * SPEC-020 SCAN-002, SCAN-011, SCAN-013, SCAN-019, SCAN-070 to SCAN-072 (H-1229): the camera. A typed port of the
 * spike's `camera.js` without its testing tools (no lens picker, zoom slider, manual focus or capability readout:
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

/** SCAN-011, SCAN-032, SCAN-103: the rear camera, no audio, up to 3840 x 2160; never a zoom key. */
export function cameraConstraints(deviceId: string | null): MediaStreamConstraints {
  const size = { width: { ideal: SCAN_TUNING.camera.width }, height: { ideal: SCAN_TUNING.camera.height } };
  return { audio: false, video: deviceId ? { deviceId: { exact: deviceId }, ...size } : { facingMode: 'environment', ...size } };
}

/** Opens the camera (SCAN-011). */
export function openCamera(media: Pick<MediaDevices, 'getUserMedia'>, deviceId: string | null = null): Promise<MediaStream> {
  return media.getUserMedia(cameraConstraints(deviceId));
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

/** Video inputs that look like rear cameras (labels are filled in only after permission); else every video input. */
export async function rearCameras(media: Pick<MediaDevices, 'enumerateDevices'>): Promise<{ deviceId: string; label: string }[]> {
  const all = (await media.enumerateDevices?.().catch(() => [])) ?? [];
  const cams = all.filter((d) => d.kind === 'videoinput');
  const back = cams.filter((d) => /back|rear|environment|facing back/i.test(d.label));
  return (back.length ? back : cams).map((d) => ({ deviceId: d.deviceId, label: d.label }));
}

/** Camera capabilities beyond the standard ones (Chrome's image-capture constraints). Zoom is never read (SCAN-103). */
export interface ExtraCaps {
  readonly focusMode?: readonly string[];
  readonly torch?: boolean;
  readonly pointsOfInterest?: unknown;
}

export function capsOf(track: MediaStreamTrack | null): ExtraCaps {
  try {
    return (track?.getCapabilities?.() ?? {}) as ExtraCaps;
  } catch {
    return {};
  }
}

async function tryApply(track: MediaStreamTrack, c: Record<string, unknown>): Promise<boolean> {
  try {
    await track.applyConstraints({ advanced: [c as MediaTrackConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

/** SCAN-104: the camera reports focus control (a `focusMode` capability). */
export function hasFocusControl(caps: ExtraCaps): boolean {
  return Array.isArray(caps.focusMode) && caps.focusMode.length > 0;
}

/** SCAN-013: continuous autofocus where offered; no zoom (SCAN-103). Missing capabilities are skipped. */
export async function setUpTrack(track: MediaStreamTrack): Promise<void> {
  const caps = capsOf(track);
  if ((caps.focusMode ?? []).includes('continuous')) await tryApply(track, { focusMode: 'continuous' });
}

/**
 * SCAN-013: tap to focus at (x, y), 0..1 of the frame: a single-shot focus there, then continuous again; where single
 * shot is missing, the point with continuous focus, or the point alone. Returns what was tried.
 */
export async function focusAt(track: MediaStreamTrack, x: number, y: number, later: (fn: () => void, ms: number) => void = (fn, ms) => setTimeout(fn, ms)): Promise<string> {
  const modes = capsOf(track).focusMode ?? [];
  const point = { pointsOfInterest: [{ x, y }] };
  if (modes.includes('single-shot') && (await tryApply(track, { ...point, focusMode: 'single-shot' }))) {
    if (modes.includes('continuous')) later(() => void tryApply(track, { ...point, focusMode: 'continuous' }), SCAN_TUNING.refocusContinuousMs);
    return 'single-shot';
  }
  if (modes.includes('continuous') && (await tryApply(track, { ...point, focusMode: 'continuous' }))) return 'continuous';
  if (await tryApply(track, point)) return 'point';
  return 'none';
}

/** SCAN-019 (a): the torch on or off; false when the camera refused. */
export function setTorch(track: MediaStreamTrack, on: boolean): Promise<boolean> {
  return tryApply(track, { torch: on });
}

/** SCAN-080: every track ended, so the browser's camera indicator goes out (and the torch with it). */
export function stopStream(stream: MediaStream | null | undefined): void {
  for (const t of stream?.getTracks() ?? []) {
    try {
      t.stop();
    } catch {
      // Already ended.
    }
  }
}
