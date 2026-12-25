/**
 * SPEC-018 Friends and Visibility 0.2 (H-832), browser side, pure: no Angular, no storage, no Firebase.
 * The callables' shapes and the list helpers come from the repo-root `shared/friends.ts` (the functions use the same
 * file); this file adds the `FriendsRemote` port the Firebase adapter implements and the UI strings.
 */
import type { FriendCallReason, FriendCallReply, FriendRequestRow, FriendRow } from '@shared/friends';
import { FRIEND_LIMIT, OUTGOING_REQUEST_LIMIT } from '@shared/friends';
import type { FriendView, FriendViewError } from '@shared/friend-view';
import { usernameErrorText } from '../account/username';

export {
  badgeText,
  sortFriends,
  sortRequests,
  type FriendCallReason,
  type FriendCallReply,
  type FriendRequestRow,
  type FriendRow,
} from '@shared/friends';

/** A failed call, as the adapter reports it (never thrown). `code` is the HttpsError status without `functions/`. */
export interface FriendCallFailure {
  ok: false;
  code: string;
  /** H-860: `getFriendView` adds its own reasons (FRND-061, FRND-064). */
  reason?: FriendCallReason | FriendViewError;
  /** The other user's display name, where the server named them (FRND-011 (d), (e), (h)). */
  name?: string;
}

export type FriendCallResult = FriendCallReply | FriendCallFailure;

/** H-860 FRND-062: a `getFriendView` answer, or the failure (never thrown). */
export type FriendViewResult = { ok: true; view: FriendView } | FriendCallFailure;

/**
 * A list listener's answer. `fromServer` is false for an answer from Firestore's local cache (H-1882): an empty one says
 * nothing about the account, so only the server's answer may show as "none".
 */
export type ListenerNext<T> = (rows: T[], fromServer: boolean) => void;

/** Stops a listener. */
export type Unsubscribe = () => void;

/**
 * The Firebase side of friends (implemented in `core/sync/adapters/friends-adapter.ts`, the only place that imports
 * `firebase`). Listeners report rows or an error; calls never throw.
 */
export interface FriendsRemote {
  /** FRND-015: `friendRequests where to == uid` (incoming). */
  watchIncoming(uid: string, next: ListenerNext<FriendRequestRow>, error: () => void): Unsubscribe;
  /** FRND-015: `friendRequests where from == uid` (outgoing). */
  watchOutgoing(uid: string, next: ListenerNext<FriendRequestRow>, error: () => void): Unsubscribe;
  /** FRND-021: `users/{uid}/friends`. */
  watchFriends(uid: string, next: ListenerNext<FriendRow>, error: () => void): Unsubscribe;
  send(username: string): Promise<FriendCallResult>;
  accept(fromUid: string): Promise<FriendCallResult>;
  decline(fromUid: string): Promise<FriendCallResult>;
  cancel(toUid: string): Promise<FriendCallResult>;
  remove(friendUid: string): Promise<FriendCallResult>;
  /** H-860 FRND-060…064: `getFriendView({ friendUid })`, the friend's data with hidden items stripped on the server. */
  friendView(friendUid: string): Promise<FriendViewResult>;
}

/** SPEC-018 strings (FRND-004, 005, 010…014, 022; spec copy wins over the brief where they differ, Open question 15). */
export const FRIENDS_TEXT = {
  title: 'Friends',
  addFriend: 'Add friend',
  noUsername: 'Choose a username so friends can find you.',
  addUsername: 'Add username',
  yourUsername: 'Your username:',
  copy: 'Copy',
  copyName: 'Copy your username',
  copied: 'Username copied.',
  copyFailed: "Couldn't copy your username.",
  requests: 'Requests',
  incomingLine: 'wants to be friends',
  waitingFor: (name: string) => `Waiting for ${name}`,
  accept: 'Accept',
  decline: 'Decline',
  cancelRequest: 'Cancel request',
  friends: 'Friends',
  empty: 'No friends yet.', // F3 (H-1423)
  /** FRND-075 (f): read out while the list loads, not shown. */
  loading: 'Loading your friends…',
  /** FRND-021 (e): offline with nothing known. */
  offline: 'Offline.',
  /** FRND-075 (d): the accessible name of a tile's link. */
  viewName: (name: string) => `View ${name}`,
  trade: 'Trade',
  removeFriend: 'Remove friend',
  more: (name: string) => `More for ${name}`,
  // FRND-005 (f) (H-1125): the chip on a friend's tile for trades waiting for you.
  tradeWaiting: (n: number) => (n === 1 ? 'Trade waiting for you' : `${n} trades waiting for you`),
  tradeWaitingName: (n: number, name: string) =>
    n === 1 ? `Trade waiting for you from ${name}` : `${n} trades waiting for you from ${name}`,
  // Add friend dialog (FRND-005 (a), FRND-010, FRND-011)
  usernameField: 'Username',
  sendRequest: 'Send request',
  cancel: 'Cancel',
  sent: (name: string) => `Request sent to ${name}.`,
  crossed: (name: string) => `${name} already asked: you're friends.`, // F6 (H-1423)
  accepted: (name: string) => `You're now friends with ${name}.`,
  gone: 'This request is no longer there.',
  // Remove friend (FRND-022)
  removeTitle: (name: string) => `Remove ${name}?`,
  removeBody: "You'll stop seeing each other's collections, decks and wishlists.", // F5 (H-1423)
  removeTrades: (name: string) => `Your open trades with ${name} will be cancelled.`,
  removeConfirm: 'Remove',
  removed: (name: string) => `${name} was removed from your friends.`,
  // Failures of row actions (brief §4.2; the spec gives no text). F6 (H-1423): "Couldn't X. Try again."
  acceptFailed: "Couldn't accept the request. Try again.",
  declineFailed: "Couldn't decline the request. Try again.",
  cancelFailed: "Couldn't cancel the request. Try again.",
  removeFailed: "Couldn't remove your friend. Try again.",
  loadFailed: "Couldn't load your friends. Check your connection and try again.",
  tryAgain: 'Try again',
  // Trades tab (SPEC-019, H-834; brief §9 empty state until then)
  trades: 'Trades',
  noTrades: 'No trades yet',
} as const;

/** FRND-011: the message under the Add friend field for a refused or failed `sendFriendRequest`. */
export function sendErrorText(r: FriendCallFailure, typed: string): string {
  const name = r.name ?? typed;
  switch (r.reason) {
    case 'empty':
    case 'too-long':
    case 'not-allowed':
      return usernameErrorText(r.reason);
    case 'no-such-user':
      return 'No one has that username.';
    case 'self':
      return "That's your username.";
    case 'already-friends':
      return `You're already friends with ${name}.`;
    case 'already-sent':
      return `You already sent ${name} a request.`;
    case 'friend-limit':
      return `You can have up to ${FRIEND_LIMIT} friends.`;
    case 'their-friend-limit':
      return `${name} can't add more friends.`;
    case 'request-limit':
      return `${OUTGOING_REQUEST_LIMIT} requests waiting. Cancel one first.`;
    case 'rate-limited':
      return 'Too many requests. Try again later.';
    case 'no-username':
      return FRIENDS_TEXT.noUsername;
    default:
      return "Couldn't send the request. Try again.";
  }
}

/** FRND-003 (c): the accessible names while something waits (unchanged at 0). */
export function waitingName(label: string, count: number): string {
  return count >= 1 ? `${label}, ${count} waiting for you` : label;
}
