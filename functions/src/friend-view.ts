// SPEC-018 Friends and Visibility 0.2, section F (H-860): the `getFriendView` callable (FRND-060…066).
// Reads the friend's documents with the Admin SDK, runs the shared pure `readFriendViewInput()` and `buildFriendView()`
// and returns only their output (FRND-063), so hidden decks, folders and cards never leave the server. Writes nothing
// (FRND-065). Logs only uids and counts, never card, deck or folder content.
import { getFirestore, Timestamp, type DocumentSnapshot, type Firestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall, type CallableRequest } from 'firebase-functions/v2/https';
import {
  buildFriendView,
  friendViewCounts,
  readFriendViewInput,
  type FriendView,
  type FriendViewError,
} from '../../shared/friend-view';
import { REGION } from './config';
import { fail, requireAuth, type ErrorCode } from './guards';

/** FRND-061: an HttpsError with `details.reason`. */
function refuse(code: ErrorCode, message: string, reason: FriendViewError): never {
  return fail(code, message, { reason });
}

/** Firestore values as plain data: every `Timestamp` becomes ms since the epoch (the shared reader's time unit). */
export function plain(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toMillis();
  if (Array.isArray(v)) return v.map(plain);
  if (v !== null && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = plain(x);
    return out;
  }
  return v;
}

const data = (s: DocumentSnapshot): unknown => (s.exists ? plain(s.data()) : null);
const nameOf = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

/** FRND-060 / FRND-061 (2): a non-empty uid string that isn't the caller's own. */
export function friendUidArg(data: unknown, me: string): string {
  const v = (data as { friendUid?: unknown } | null | undefined)?.friendUid;
  if (typeof v !== 'string' || v.length === 0 || v.length > 128 || v.includes('/') || v === me) {
    return refuse('invalid-argument', 'That is not a friend account.', 'invalid-argument');
  }
  return v;
}

/**
 * FRND-061…066: the checks in the spec's order (auth is the caller's), then the reads: the caller's account (the
 * username check), the edge, the friend's account, the five state documents, the displayed cards and one query of live
 * decks, i.e. 9 + max(1, N) reads (FRND-066 counts 8 + max(1, N) without the caller's own account read).
 */
export async function readFriendView(me: string, friendUid: string, db: Firestore = getFirestore()): Promise<FriendView> {
  const users = db.collection('users');
  const [mine, edge] = await db.getAll(users.doc(me), users.doc(me).collection('friends').doc(friendUid));
  if (!mine.exists || !nameOf(mine.get('username'))) {
    return refuse('failed-precondition', 'Choose a username first.', 'no-username');
  }
  // FRND-061 (4), (5): no edge, or the friend's account is gone: the same answer, which reveals nothing.
  if (!edge.exists) return refuse('permission-denied', 'You are not friends.', 'not-friends');
  const friend = users.doc(friendUid);
  const state = friend.collection('state');
  // FRND-084 (c): read on its own, so a failure here means "no picks" and never fails the view.
  const picks = friend
    .collection('profile')
    .doc('cards')
    .get()
    .then(data)
    .catch(() => {
      logger.warn('getFriendView displayed cards unreadable', { uid: me, friendUid });
      return null;
    });
  const [account, collection, folders, locks, wishlist, sharing] = await db.getAll(
    friend,
    state.doc('collection'),
    state.doc('folders'),
    state.doc('locks'),
    state.doc('wishlist'),
    state.doc('sharing'),
  );
  if (!account.exists) return refuse('permission-denied', 'You are not friends.', 'not-friends');
  const decks = await friend.collection('decks').where('deletedAt', '==', null).get();
  const username = nameOf(account.get('username')) ?? nameOf(edge.get('username')) ?? '';
  const read = readFriendViewInput({
    uid: friendUid,
    username,
    collection: data(collection),
    folders: data(folders),
    locks: data(locks),
    wishlist: data(wishlist),
    sharing: data(sharing),
    profile: await picks,
    decks: decks.docs.map((d) => ({ id: d.id, data: plain(d.data()) })),
  });
  if (!read.ok) {
    logger.warn('getFriendView sharing unreadable', { uid: me, friendUid });
    return refuse('unavailable', "This friend's collection can't be shown right now.", 'sharing-unreadable');
  }
  const view = buildFriendView(read.input, new Date().toISOString(), read.partial);
  logger.info('getFriendView', { uid: me, friendUid, partial: view.partial, ...friendViewCounts(view) });
  return view;
}

/** FRND-060: `getFriendView({ friendUid })` → `FriendView`, region us-south1. */
export const getFriendView = onCall({ region: REGION }, (request: CallableRequest): Promise<FriendView> => {
  const me = requireAuth(request);
  return readFriendView(me, friendUidArg(request.data, me));
});
