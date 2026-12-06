/**
 * SPEC-010 SYNC-153 username rules (v0.15, H-206 / H-207). Pure: no Angular, no storage, no Firebase.
 *
 * v0.27 (H-831): the rules themselves (normalize, check, the SYNC-167 username key) live in the repo-root `shared/`
 * folder, so the `claimUsername` callable runs the very same code; this file re-exports them and keeps the UI strings
 * and the header initial. Usernames are unique by their key (SYNC-167), checked by `claimUsername` (SYNC-168).
 */
import type { UsernameError } from '@shared/username';

export {
  USERNAME_MAX,
  checkUsername,
  normalizeUsername,
  usernameKey,
  usernameLength,
  type UsernameCheck,
  type UsernameError,
} from '@shared/username';

/** SYNC-153 / SYNC-155 / SYNC-168 strings. */
export const USERNAME_TEXT = {
  empty: 'Enter a username.',
  tooLong: 'Use 20 characters or fewer.',
  notAllowed: "Use letters, numbers, spaces and . _ - ' only. No emoji.",
  saveFailed: "Couldn't save your username. Check your connection and try again.",
  /** SYNC-168 (f): the inline error when `claimUsername` answers `name-taken`. */
  taken: 'That username is taken. Try another.',
  saved: 'Username saved.',
  preparing: 'Getting your account ready…',
} as const;

export function usernameErrorText(e: UsernameError): string {
  return e === 'empty' ? USERNAME_TEXT.empty : e === 'too-long' ? USERNAME_TEXT.tooLong : USERNAME_TEXT.notAllowed;
}

type SegmenterCtor = new (locale?: string, opts?: { granularity: 'grapheme' }) => {
  segment(s: string): Iterable<{ segment: string }>;
};

function segmenter(): InstanceType<SegmenterCtor> | null {
  const S = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
  return S ? new S(undefined, { granularity: 'grapheme' }) : null;
}

/**
 * User-perceived characters, by `Intl.Segmenter`; code points where it is missing. Used only for the header initial
 * (SYNC-150 (b)): a name saved under v0.14 may still start with an emoji, which must stay whole. Not for counting.
 */
export function graphemes(s: string): string[] {
  const seg = segmenter();
  return seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s);
}

/**
 * SYNC-150 (b): the header initial, the first grapheme upper-cased where the script has case (an emoji or an
 * accented letter stays whole). '' for no name.
 */
export function usernameInitial(name: string | null | undefined): string {
  if (!name) return '';
  const first = graphemes(name)[0] ?? '';
  return first.toLocaleUpperCase();
}
