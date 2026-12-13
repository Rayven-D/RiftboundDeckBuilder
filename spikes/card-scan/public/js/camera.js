// H-1102 spike: camera helpers. Every capability here is optional: Android Chrome exposes most
// of them (focusMode, pointsOfInterest, zoom, focusDistance, torch); iOS Safari exposes fewer
// (zoom on recent versions, often no focusMode). Anything missing is skipped quietly.

const ULTRA = /ultra|0[.,]5|wide[\s-]?angle/i;

/** Open a camera (Chrome Android first; iOS Safari degrades quietly). With a deviceId, open that one; otherwise the browser's default back camera. */
const SIZES = { '4k': [3840, 2160], '1440p': [2560, 1440], '1080p': [1920, 1080] };
export async function openCamera(deviceId, resolution = '4k') {
  const [w, h] = SIZES[resolution] ?? SIZES['4k'];
  const size = { width: { ideal: w }, height: { ideal: h } };
  const video = deviceId ? { deviceId: { exact: deviceId }, ...size } : { facingMode: 'environment', ...size };
  // Chrome only offers zoom control when zoom is asked for up front (pan-tilt-zoom permission).
  // If a browser rejects that, open the camera without it.
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...video, zoom: true } });
  } catch (e) {
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') throw e;
    return navigator.mediaDevices.getUserMedia({ audio: false, video });
  }
}

/** Video inputs that look like back cameras (labels are only filled in after permission). */
export async function backCameras() {
  const all = (await navigator.mediaDevices.enumerateDevices?.()) ?? [];
  const cams = all.filter((d) => d.kind === 'videoinput');
  const back = cams.filter((d) => /back|rear|environment|facing back/i.test(d.label));
  return back.length ? back : cams;
}

/** A back camera that is not the ultra-wide, when the current one is. Else null (keep the default). */
export function betterThanUltra(current, cams) {
  if (!current || !ULTRA.test(current.label)) return null;
  return cams.find((d) => !ULTRA.test(d.label) && d.deviceId) ?? null;
}

export const caps = (track) => { try { return track?.getCapabilities?.() ?? {}; } catch { return {}; } };
export const settingsOf = (track) => { try { return track?.getSettings?.() ?? {}; } catch { return {}; } };

async function tryApply(track, c) {
  try { await track.applyConstraints({ advanced: [c] }); return true; } catch { return false; }
}

/** Turn on continuous autofocus where the camera offers it. */
export async function continuousFocus(track) {
  const modes = caps(track).focusMode ?? [];
  if (modes.includes('continuous')) return tryApply(track, { focusMode: 'continuous' });
  return false;
}

/** Tap to focus at (x, y) in 0..1 of the frame. Returns what was tried, for the debug panel. */
export async function focusAt(track, x, y) {
  const modes = caps(track).focusMode ?? [];
  const point = { pointsOfInterest: [{ x, y }] };
  if (modes.includes('single-shot') && (await tryApply(track, { ...point, focusMode: 'single-shot' }))) {
    // Go back to continuous after the one-shot focus so the next card refocuses on its own.
    if (modes.includes('continuous')) setTimeout(() => tryApply(track, { ...point, focusMode: 'continuous' }), 2500);
    return 'single-shot at point';
  }
  if (modes.includes('continuous') && (await tryApply(track, { ...point, focusMode: 'continuous' }))) return 'continuous at point';
  if (await tryApply(track, point)) return 'point only';
  // Last resort: re-trigger focus by switching the mode, if any mode exists.
  if (modes.length && (await tryApply(track, { focusMode: modes.includes('continuous') ? 'continuous' : modes[0] }))) return 'focus re-triggered';
  return 'not supported';
}

export async function setZoom(track, z) { return tryApply(track, { zoom: z }); }
export async function setManualFocus(track, d) { return tryApply(track, { focusMode: 'manual', focusDistance: d }); }
export async function setTorch(track, on) { return tryApply(track, { torch: on }); }

/** What the phone reports, for RJ to send us. */
export function describe(track) {
  const c = caps(track), s = settingsOf(track);
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  return {
    label: track?.label ?? '',
    settings: pick(s, ['deviceId', 'width', 'height', 'frameRate', 'facingMode', 'focusMode', 'focusDistance', 'zoom', 'torch', 'pointsOfInterest']),
    capabilities: pick(c, ['width', 'height', 'frameRate', 'facingMode', 'focusMode', 'focusDistance', 'zoom', 'torch', 'pointsOfInterest']),
  };
}
