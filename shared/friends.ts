// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-018 Friends and Visibility 0.2, sections A to C and G (H-832): the friend-request and friend callables' names,
// request and reply shapes, refusal reasons, limits, and the small pure helpers both sides use (request ids, list
// order, the badge text). The friend view (getFriendView, buildFriendView) is H-860, not here.
import type { UsernameError } from './username';

// ---- Callable names (ADR-0012 section 2; region FUNCTIONS_REGION in ./username) ----
export const SEND_FRIEND_REQUEST = 'sendFriendRequest';
export const ACCEPT_FRIEND_REQUEST = 'acceptFriendRequest';
export const DECLINE_FRIEND_REQUEST = 'declineFriendRequest';
export const CANCEL_FRIEND_REQUEST = 'cancelFriendRequest';
export const REMOVE_FRIEND = 'removeFriend';
export const DELETE_SOCIAL_DATA = 'deleteSocialData';

// ---- Limits (FRND-016, FRND-024, FRND-026; default, proposed) ----
/** FRND-024: at most 200 friends per user. */
export const FRIEND_LIMIT = 200;
/** FRND-024: at most 50 outgoing pending requests per user. */
export const OUTGOING_REQUEST_LIMIT = 50;
/** FRND-016: at most 30 `sendFriendRequest` calls per user per hour. */
export const SEND_RATE_LIMIT = 30;
export const SEND_RATE_WINDOW_MS = 60 * 60 * 1000;
/** FRND-026: a username argument is at most 80 UTF-16 units before normalization. */
export const USERNAME_ARG_MAX = 80;

// ---- Request and reply shapes (SPEC-018 Data contract) ----
export interface SendFriendRequestRequest {
  username: string;
}
export interface AcceptFriendRequestRequest {
  fromUid: string;
}
export interface DeclineFriendRequestRequest {
  fromUid: string;
}
export interface CancelFriendRequestRequest {
  toUid: string;
}
export interface RemoveFriendRequest {
  friendUid: string;
}

/**
 * Results: `{ ok: true, friendsNow?, name? }` (SPEC-018 Data contract). `name` is the other user's display name as
 * stored, so the client's notices use it ("Request sent to Zoë." when the user typed `zoë`). `friendsNow` marks a
 * crossed request that made both users friends at once (FRND-012).
 */
export interface FriendCallReply {
  ok: true;
  friendsNow?: boolean;
  name?: string;
}

/**
 * The `reason` in an `HttpsError`'s `details` (FRND-011, FRND-013, FRND-016, FRND-026). A SYNC-153 error comes with
 * `invalid-argument` (FRND-011 (a)); `bad-argument` is any other malformed argument.
 */
export type FriendCallReason =
  | UsernameError
  | 'bad-argument'
  | 'no-username'
  | 'no-such-user'
  | 'self'
  | 'already-friends'
  | 'already-sent'
  | 'friend-limit'
  | 'their-friend-limit'
  | 'request-limit'
  | 'rate-limited'
  | 'no-request';

export interface FriendCallErrorDetails {
  reason: FriendCallReason;
  /** The other user's display name, where the message names them (FRND-011 (d), (e), (h)). */
  name?: string;
}

// ---- Stored documents (written by functions only, ADR-0012 section 3) ----
/** `friendRequests/{from}_{to}` (FRND-010); `createdAt` is a Firestore Timestamp on the wire. */
export interface FriendRequestDoc<T = unknown> {
  from: string;
  to: string;
  fromName: string;
  toName: string;
  status: 'pending';
  createdAt: T;
}

/** `users/{uid}/friends/{friendUid}` (FRND-020). */
export interface FriendEdgeDoc<T = unknown> {
  username: string;
  since: T;
}

/** FRND-010: one id per direction, so a duplicate request is impossible. The functions never parse it. */
export function friendRequestId(from: string, to: string): string {
  return `${from}_${to}`;
}

// ---- What the client lists ----
/** One request row: `uid` and `name` are the other side's (FRND-015). `createdAt` in ms (0 while unknown). */
export interface FriendRequestRow {
  uid: string;
  name: string;
  createdAt: number;
}

/** One friend row (FRND-021): the friend's uid and the edge's `username`. */
export interface FriendRow {
  uid: string;
  username: string;
}

/** FRND-015: newest first by `createdAt`, then by uid so the order is stable. */
export function sortRequests(rows: readonly FriendRequestRow[]): FriendRequestRow[] {
  return [...rows].sort((a, b) => b.createdAt - a.createdAt || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
}

/**
 * FRND-005 (d): friends sorted by display name, case-insensitive (`localeCompare`, base sensitivity, brief §4.1),
 * then by the username key's code units, then by uid, so equal names keep one order on every device.
 */
export function sortFriends(rows: readonly FriendRow[]): FriendRow[] {
  return [...rows].sort((a, b) => {
    const byName = a.username.localeCompare(b.username, undefined, { sensitivity: 'base' });
    if (byName) return byName;
    const ka = a.username.toLowerCase();
    const kb = b.username.toLowerCase();
    if (ka !== kb) return ka < kb ? -1 : 1;
    return a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0;
  });
}

/** FRND-003 (a): `1` to `9`, then `9+`; '' at 0 or below (no badge at all). */
export function badgeText(count: number): string {
  if (!(count >= 1)) return '';
  return count > 9 ? '9+' : String(Math.floor(count));
}
