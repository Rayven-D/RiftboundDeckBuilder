import { MESSAGES } from './sync-engine';
import type { SyncStatus } from './sync-types';

/** SYNC-084 v0.36 (H-1212, idea B): the status's parts, the first line, a muted second line and a pending chip. */
export interface StatusParts {
  /** "Synced", "Offline", "Syncing…", the error text. */
  readonly line: string;
  /** The muted second line: the time after "Synced", "Changes are saved on this device" after "Offline". */
  readonly sub: string | null;
  /** "2 changes not synced yet" ("1 change …"), a chip; null with nothing pending. */
  readonly chip: string | null;
}

/**
 * SYNC-084: one sync status as parts (never colour alone). During an unfinished deletion (SYNC-096, H-142) the Error
 * status is exactly "Some data couldn't be deleted. Try again.", with no pending count.
 */
export function statusParts(s: SyncStatus, formatTime: (ms: number) => string = defaultTime): StatusParts {
  if (s.kind === 'signed-out') return { line: 'Not signed in', sub: null, chip: null };
  const [line, sub] =
    s.kind === 'synced'
      ? ['Synced', formatTime(s.at)]
      : s.kind === 'syncing'
        ? ['Syncing…', null]
        : s.kind === 'offline'
          ? ['Offline', 'Changes are saved on this device']
          : s.kind === 'paused'
            ? ['Sync paused. Your changes are saved on this device.', null]
            : [s.message, null];
  if (s.pendingCount === 0 || (s.kind === 'error' && s.message === MESSAGES.deleteIncomplete)) return { line, sub, chip: null };
  const n = s.pendingCount;
  return { line, sub, chip: `${n} ${n === 1 ? 'change' : 'changes'} not synced yet` };
}

/**
 * SYNC-084 as plain text (titles, notices; OWN-170 B6): "Synced at 10:42, 2 changes not synced yet", "Offline,
 * changes are saved on this device". No `·`.
 */
export function statusText(s: SyncStatus, formatTime: (ms: number) => string = defaultTime): string {
  const p = statusParts(s, formatTime);
  let text = p.line;
  if (p.sub) text = s.kind === 'synced' ? `${p.line} at ${p.sub}` : `${p.line}, ${p.sub.charAt(0).toLowerCase()}${p.sub.slice(1)}`;
  if (!p.chip) return text;
  return /[.!?]$/.test(text) ? `${text} ${p.chip}` : `${text}, ${p.chip}`; // no comma after a full stop
}

/** SYNC-090: the sign-out warning for unsynced changes. */
export function unsyncedWarning(n: number): string | null {
  if (n <= 0) return null;
  return n === 1
    ? "1 change hasn't synced yet. It'll be lost if you sign out now."
    : `${n} changes haven't synced yet. They'll be lost if you sign out now.`;
}

const defaultTime = (ms: number): string =>
  new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
