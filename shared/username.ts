// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-010 SYNC-153 username rules (v0.15, H-206) and SYNC-167 / SYNC-168 username key and `claimUsername` shapes
// (v0.27, H-831). The same functions run in the browser (the dialog's check) and in the `claimUsername` callable and
// the migration script (ADR-0012 section 5), so the client and the server can never disagree on a name.

/** SYNC-153 (3): the limit, in Unicode code points of the normalized value. */
export const USERNAME_MAX = 20;

export type UsernameError = 'empty' | 'too-long' | 'not-allowed';
export type UsernameCheck = { ok: true; value: string } | { ok: false; error: UsernameError };

/**
 * SYNC-153 (2): every inner run of `\p{Zs}` (space, no-break space and the other space separators) becomes one
 * U+0020. Line breaks are not collapsed: they are not allowed and must show the not-allowed error (5).
 */
const INNER_SPACES = /\p{Zs}+/gu;

/** SYNC-153 (4): the only characters accepted; the first must be a letter or a digit. */
const ALLOWED = /^[\p{L}\p{Nd}][\p{L}\p{Mn}\p{Mc}\p{Nd} ._'\u2019-]*$/u;

/**
 * SYNC-153 (4), second test: no variation selector (U+FE00-U+FE0F, U+E0100-U+E01EF). They are `\p{Mn}`, so the
 * class above lets them through; U+FE0F would turn text into emoji presentation.
 */
const VARIATION_SELECTOR = /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u;

/** SYNC-153 (0), (1), (2): NFC, trim, then collapse every inner run of spaces to one space. */
export function normalizeUsername(raw: string): string {
  return raw.normalize('NFC').trim().replace(INNER_SPACES, ' ');
}

/** SYNC-153 (3): code points, the same in every browser (no `Intl.Segmenter`). */
function codePoints(s: string): number {
  return [...s].length;
}

/** The `n / 20` counter (SYNC-153): code points of the normalized value (a trailing space does not count). */
export function usernameLength(raw: string): number {
  return codePoints(normalizeUsername(raw));
}

/** SYNC-153: normalize, then check. Order: empty, too long, not allowed (the length error shows first). */
export function checkUsername(raw: string): UsernameCheck {
  const value = normalizeUsername(raw);
  if (!value) return { ok: false, error: 'empty' };
  if (codePoints(value) > USERNAME_MAX) return { ok: false, error: 'too-long' };
  if (!ALLOWED.test(value) || VARIATION_SELECTOR.test(value)) return { ok: false, error: 'not-allowed' };
  return { ok: true, value };
}

/**
 * SYNC-167 (b): the username key of a display name (the SYNC-153 result), in this order: (1) `toLowerCase()`
 * (locale-independent, never `toLocaleLowerCase`); (2) every `\u2019` (U+2019) becomes `'`; (3) NFC again. Two names are
 * the same name when their keys are equal. Not full case folding: the eszett spelling and `STRASSE` stay different (SYNC-167 (e)).
 * For a display name that passed `checkUsername`, the key is a valid Firestore document id (SYNC-167 (f)).
 */
export function usernameKey(display: string): string {
  return display.toLowerCase().replace(/\u2019/g, "'").normalize('NFC');
}

// ---- `claimUsername` callable (SYNC-168) ----

/** The callable's name and region (SYNC-168 (a); the region is functions/src/config.ts REGION). */
export const CLAIM_USERNAME = 'claimUsername';
export const FUNCTIONS_REGION = 'us-south1';

/** SYNC-168 (a): the request body's `data`. */
export interface ClaimUsernameRequest {
  username: string;
}

/** SYNC-168 (e): the result: the display name as stored. */
export interface ClaimUsernameReply {
  username: string;
}

/**
 * SYNC-168 (b), (c): the `reason` in the error's `details`. `invalid-argument` carries a SYNC-153 error,
 * `failed-precondition` carries `no-account`, `already-exists` carries `name-taken`.
 */
export type ClaimUsernameReason = UsernameError | 'no-account' | 'name-taken';

export interface ClaimUsernameErrorDetails {
  reason: ClaimUsernameReason;
}
