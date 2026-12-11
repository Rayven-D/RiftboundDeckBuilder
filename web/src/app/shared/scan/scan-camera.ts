/**
 * SPEC-020 SCAN-002, SCAN-011, SCAN-013, SCAN-019, SCAN-070 to SCAN-072 (H-1229): the camera. A typed port of the
 * spike's `camera.js` without its testing tools (no lens picker, zoom slider, manual focus or capability readout:
 * SCAN-015). Every capability is optional: Chrome on Android offers most (focusMode, pointsOfInterest, zoom, torch),
 * iOS Safari fewer; anything missing is skipped with no message.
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

/** SCAN-011, SCAN-032: the rear camera, no audio, up to 3840 x 2160. */
export function cameraConstraints(deviceId: string | null, zoom: boolean): MediaStreamConstraints {
  const size = { width: { ideal: SCAN_TUNING.camera.width }, height: { ideal: SCAN_TUNING.camera.height } };
  const video: MediaTrackConstraints = deviceId ? { deviceId: { exact: deviceId }, ...size } : { facingMode: 'environment', ...size };
  // Chrome offers zoom control only when zoom is asked for up front (pan-tilt-zoom permission).
  return { audio: false, video: zoom ? ({ ...video, zoom: true } as MediaTrackConstraints) : video };
}

/** Opens the camera; a browser that rejects the zoom request gets the request without it (permission errors are final). */
export async function openCamera(media: Pick<MediaDevices, 'getUserMedia'>, deviceId: string | null = null): Promise<MediaStream> {
  try {
    return await media.getUserMedia(cameraConstraints(deviceId, true));
  } catch (e) {
    if (cameraErrorKind(e) === 'denied') throw e;
    return media.getUserMedia(cameraConstraints(deviceId, false));
  }
}

const ULTRA = /ultra|0[.,]5|wide[\s-]?angle/i;

/**
 * SCAN-013 (*default, proposed*, Open question 5): where the browser opened an ultra-wide lens first (recognised by its
 * label) and another rear camera is listed, the one to switch to, silently and once; else null.
 */
export function betterThanUltra(currentLabel: string, cams: readonly { readonly deviceId: string; readonly label: string }[]): { readonly deviceId: string } | null {
  if (!ULTRA.test(currentLabel)) return null;
  return cams.find((d) => !ULTRA.test(d.label) && d.deviceId) ?? null;
}

/** Video inputs that look like rear cameras (labels are filled in only after permission); else every video input. */
export async function rearCameras(media: Pick<MediaDevices, 'enumerateDevices'>): Promise<{ deviceId: string; label: string }[]> {
  const all = (await media.enumerateDevices?.().catch(() => [])) ?? [];
  const cams = all.filter((d) => d.kind === 'videoinput');
  const back = cams.filter((d) => /back|rear|environment|facing back/i.test(d.label));
  return (back.length ? back : cams).map((d) => ({ deviceId: d.deviceId, label: d.label }));
}

/** Camera capabilities beyond the standard ones (Chrome's image-capture constraints). */
export interface ExtraCaps {
  readonly focusMode?: readonly string[];
  readonly zoom?: { readonly min: number; readonly max: number; readonly step?: number };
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

/** SCAN-013: the zoom to start at, 2x kept inside the camera's range; null when it has no zoom. */
export function startZoom(caps: ExtraCaps, want: number = SCAN_TUNING.camera.zoom): number | null {
  const z = caps.zoom;
  if (!z || !(z.max > z.min)) return null;
  return Math.min(z.max, Math.max(z.min, want));
}

/** SCAN-013: continuous autofocus where offered, and the 2x start zoom. Missing capabilities are skipped. */
export async function setUpTrack(track: MediaStreamTrack): Promise<void> {
  const caps = capsOf(track);
  if ((caps.focusMode ?? []).includes('continuous')) await tryApply(track, { focusMode: 'continuous' });
  const zoom = startZoom(caps);
  if (zoom !== null) await tryApply(track, { zoom });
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
