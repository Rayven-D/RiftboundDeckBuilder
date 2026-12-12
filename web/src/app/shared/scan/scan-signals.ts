/**
 * SPEC-020 SCAN-041 to SCAN-044 (H-1229): the buzz, the chime and the chime's mute. RJ 2026-12-11: "keep the scan
 * vibration, but also make a small chime once scanned"; "a sound symbol for the chime".
 */
import { SCAN_TUNING } from './scan-tuning';

/**
 * SCAN-044 (*default, proposed*): the one remembered choice, in `localStorage` under one key, "on" or "off", nothing
 * else; written only when the user toggles it. A device setting like the theme (`device-theme`): not under the
 * `rift.` prefix, so sign-out's clear (SYNC-091, SYNC-141 (d)) never touches it.
 */
export const CHIME_KEY = 'device-scan-chime';

type KeyStore = Pick<Storage, 'getItem' | 'setItem'>;

/** SCAN-044: on unless the device remembers "off". */
export function readChimeOn(storage: KeyStore | null | undefined): boolean {
  try {
    return storage?.getItem(CHIME_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function writeChimeOn(storage: KeyStore | null | undefined, on: boolean): void {
  try {
    storage?.setItem(CHIME_KEY, on ? 'on' : 'off');
  } catch {
    // Blocked storage: the choice holds for this screen only.
  }
}

/** SCAN-041: one short buzz where the browser can; nothing (and no message) where it can't. */
export function buzz(nav: { vibrate?: (pattern: number) => boolean } | null | undefined = globalThis.navigator as never): void {
  try {
    nav?.vibrate?.(SCAN_TUNING.vibrateMs);
  } catch {
    // No vibration here.
  }
}

/** The part of the Web Audio API the chime uses (so the tests can count notes without a sound card). */
export interface ChimeAudio {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: AudioNode;
  resume(): Promise<void>;
  createOscillator(): OscillatorNode;
  createGain(): GainNode;
}

/**
 * SCAN-042 (RJ 2026-12-11): which sound. `confirmed`: a confident lock, the card went straight onto the list (the
 * bright triad). `choose`: the picker opened, the player must pick (the two-note).
 */
export type ChimeKind = 'confirmed' | 'choose';

/**
 * SCAN-042 (a): when a lock's sound plays. SCAN-021's one confident read and SCAN-025's code + name: the triad at once.
 * A 2-of-3 lock (SCAN-022) that gets a name check (SCAN-027): after the check, the triad if the name is confirmed, else
 * the picker's two-note as it opens (*default, proposed*).
 */
export function lockSoundNow(lock: { readonly rule: string; readonly nameCheck: boolean }): boolean {
  return !(lock.rule === '2 of 3' && lock.nameCheck);
}

/** SCAN-042: the sound after a 2-of-3 lock's name check: the triad when the name was confirmed, nothing more when it asked. */
export function soundAfterNameCheck(asked: boolean): ChimeKind | null {
  return asked ? null : 'confirmed';
}

/**
 * SCAN-042: soft sine notes made in the browser (no audio file), gain about 0.1, a 10 ms attack and an exponential
 * decay each. Returns the number of notes scheduled (0 when audio can't play).
 */
export function playChime(ctx: ChimeAudio, kind: ChimeKind = 'confirmed'): number {
  const { gain, attackMs } = SCAN_TUNING.chime;
  let started = 0;
  SCAN_TUNING.chime[kind].forEach(({ hz, atMs, durMs }) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const t0 = ctx.currentTime + atMs / 1000;
    const note = durMs / 1000;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, t0);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + attackMs / 1000);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + note);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + note + 0.02);
    started++;
  });
  return started;
}

/**
 * The chime's audio context, created or resumed from the press that opened the scan screen (browsers allow sound only
 * after a press, SCAN-042). If audio can't start the card is still added and nothing is shown.
 */
export class Chime {
  private ctx: ChimeAudio | null = null;

  constructor(private readonly make: () => ChimeAudio | null = defaultAudio) {}

  /** Call inside a user press (the menu's Scan cards, the mute button). */
  prime(): void {
    try {
      this.ctx ??= this.make();
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
  }

  play(kind: ChimeKind = 'confirmed'): number {
    try {
      this.prime();
      return this.ctx ? playChime(this.ctx, kind) : 0;
    } catch {
      return 0;
    }
  }

  close(): void {
    const ctx = this.ctx as unknown as { close?: () => Promise<void> } | null;
    this.ctx = null;
    void ctx?.close?.().catch(() => undefined);
  }
}

function defaultAudio(): ChimeAudio | null {
  const Ctor = (globalThis as { AudioContext?: new () => AudioContext; webkitAudioContext?: new () => AudioContext }).AudioContext
    ?? (globalThis as { webkitAudioContext?: new () => AudioContext }).webkitAudioContext;
  return Ctor ? (new Ctor() as unknown as ChimeAudio) : null;
}
