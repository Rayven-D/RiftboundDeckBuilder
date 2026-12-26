/**
 * SPEC-012 v0.3.0 section H (H-1507): when the What's new dialog opens and what it lists. Pure functions: no Angular,
 * no storage, no network. The sync engine and the sync service both use them.
 */
import { showableEntries, versionNumber, type ChangelogEntry } from './changelog';

/**
 * LOG-086 (a) (H-1980): the What's new dialog's heading, the same in every release. RJ 2026-12-25: "So much has changed.
 * More information below." To change it, edit this text and the unit test that quotes it. The page keeps "What's new".
 */
export const WHATS_NEW_HEADING = 'So much has changed. More information below.';

/**
 * Definitions "newest dated release" / LOG-081: the first entry in file order (newest first) that has a date and
 * passes the LOG-024 check. Undated entries never count; null when there is none.
 */
export function newestDatedRelease(data: unknown): ChangelogEntry | null {
  return showableEntries(data).find((e) => e.date !== null) ?? null;
}

/**
 * The stored value as a release version: a value not in the LOG-031 form counts as missing (LOG-084 (c)), so it is
 * read as null.
 */
export function seenRelease(value: unknown): string | null {
  return versionNumber(value) === null ? null : (value as string);
}

/**
 * Definitions "older": `a` is newer than `b` when its X is greater (compared as numbers, so `0.0.12` is newer than
 * `0.0.9`). A missing or malformed `b` is older than any valid `a`; a malformed `a` is never newer.
 */
export function isNewerRelease(a: unknown, b: unknown): boolean {
  const x = versionNumber(a);
  if (x === null) return false;
  const y = versionNumber(b);
  return y === null || x > y;
}

/** What the dialog lists for an account (LOG-084 (c), LOG-086 (b)); an empty list = no dialog. */
export interface WhatsNew {
  /** The newest dated release: the value a dismissal records (LOG-089). */
  readonly version: string;
  /** Newest first, as in the file. */
  readonly entries: readonly ChangelogEntry[];
}

/**
 * LOG-084 (c) / LOG-086 (b): null when no dialog is due: no dated release (LOG-081), or the last seen release is the
 * newest or newer (another device runs a newer build). Missing (or malformed) → the newest dated release only;
 * otherwise every dated entry newer than the last seen one, in file order.
 */
export function whatsNewFor(data: unknown, lastSeen: unknown): WhatsNew | null {
  const newest = newestDatedRelease(data);
  if (!newest) return null;
  const seen = seenRelease(lastSeen);
  if (seen === null) return { version: newest.version, entries: [newest] };
  if (!isNewerRelease(newest.version, seen)) return null;
  const entries = showableEntries(data).filter((e) => e.date !== null && isNewerRelease(e.version, seen));
  return { version: newest.version, entries };
}

/**
 * SYNC-188 (b), (d): the device's cached value after a read of `users/{uid}`. A dismissal still pending keeps its
 * value while it is newer than the cloud's; once the cloud holds it (or a newer one) it is no longer pending.
 */
export function mergeSeenRelease(
  cache: string | null | undefined,
  pending: boolean | undefined,
  cloud: unknown,
): { value: string | null; pending: boolean } {
  const fromCloud = seenRelease(cloud);
  if (pending && isNewerRelease(cache, fromCloud)) return { value: cache ?? null, pending: true };
  return { value: fromCloud, pending: false };
}
