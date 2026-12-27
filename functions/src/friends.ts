// SPEC-018 Friends and Visibility 0.2 (H-832): the friend-request and friend callables (FRND-010…016, FRND-020…027)
// and the account-deletion clean-up (FRND-090, SPEC-010 SYNC-173).
// friendRequests/{from}_{to} and users/{uid}/friends/{friendUid} are written only here (ADR-0012 section 3); clients
// read them under firestore.rules and write neither. rateLimits/{uid} (FRND-016) is server-only.
// Never logs a username or another user's data (only uids and counts).
import {
  FieldValue,
  getFirestore,
  type DocumentReference,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall, type CallableRequest } from 'firebase-functions/v2/https';
import {
  FRIEND_LIMIT,
  OUTGOING_REQUEST_LIMIT,
  SEND_RATE_LIMIT,
  SEND_RATE_WINDOW_MS,
  USERNAME_ARG_MAX,
  friendRequestId,
  type FriendCallErrorDetails,
  type FriendCallReason,
  type FriendCallReply,
} from '../../shared/friends';
import { checkUsername, usernameKey } from '../../shared/username';
import { REGION } from './config';
import { fail, requireAuth, type ErrorCode } from './guards';
import { takeToken } from './rate-limit';
import { cancelOpenTradesOf, cancelTradesInTx, readOpenTradesBetween } from './trade-hooks';

/** FRND-011 / FRND-026: an HttpsError with `details.reason` (and the other user's name where the message has it). */
function refuse(code: ErrorCode, message: string, reason: FriendCallReason, name?: string): never {
  const details: FriendCallErrorDetails = name === undefined ? { reason } : { reason, name };
  return fail(code, message, details);
}

/** FRND-026: a uid argument is a non-empty string. */
export function uidArg(data: unknown, field: string): string {
  const v = (data as Record<string, unknown> | null | undefined)?.[field];
  if (typeof v !== 'string' || v.length === 0 || v.length > 128 || v.includes('/')) {
    return refuse('invalid-argument', 'That is not a valid account id.', 'bad-argument');
  }
  return v;
}

/** FRND-010 / FRND-011 (a) / FRND-026: the typed name, at most 80 UTF-16 units, then the SYNC-153 check. */
export function usernameArg(data: unknown): string {
  const raw = (data as { username?: unknown } | null | undefined)?.username;
  if (typeof raw !== 'string') return refuse('invalid-argument', 'Enter a username.', 'empty');
  if (raw.length > USERNAME_ARG_MAX) return refuse('invalid-argument', 'Use 20 characters or fewer.', 'too-long');
  const check = checkUsername(raw);
  if (!check.ok) return refuse('invalid-argument', 'That username is not allowed.', check.error);
  return check.value;
}

const users = (db: Firestore) => db.collection('users');
const edgeRef = (db: Firestore, owner: string, friend: string) => users(db).doc(owner).collection('friends').doc(friend);
const requestRef = (db: Firestore, from: string, to: string) => db.collection('friendRequests').doc(friendRequestId(from, to));

/** A stored display name (SYNC-153 string), or null. */
function nameOf(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

/** FRND-026 / FRND-004: the caller's account must have a username; returns it. Read inside the transaction. */
async function callerName(tx: Transaction, db: Firestore, uid: string): Promise<string> {
  const snap = await tx.get(users(db).doc(uid));
  const name = nameOf(snap.get('username'));
  if (!snap.exists || !name) return refuse('failed-precondition', 'Choose a username first.', 'no-username');
  return name;
}

/** FRND-024: the number of a user's friend edges (one aggregate read). */
async function friendCount(tx: Transaction, db: Firestore, uid: string): Promise<number> {
  const snap = await tx.get(users(db).doc(uid).collection('friends').count());
  return snap.data().count;
}

/** FRND-011 (g), (h): both users must be under the friend limit before they become friends. */
async function checkFriendLimits(tx: Transaction, db: Firestore, me: string, them: string, theirName: string): Promise<void> {
  if ((await friendCount(tx, db, me)) >= FRIEND_LIMIT) {
    refuse('resource-exhausted', `You can have up to ${FRIEND_LIMIT} friends.`, 'friend-limit');
  }
  if ((await friendCount(tx, db, them)) >= FRIEND_LIMIT) {
    refuse('resource-exhausted', "They can't add more friends.", 'their-friend-limit', theirName);
  }
}

/** FRND-020: both edges, in the caller's transaction (after its reads). */
function writeEdges(tx: Transaction, db: Firestore, a: string, aName: string, b: string, bName: string): void {
  tx.set(edgeRef(db, a, b), { username: bName, since: FieldValue.serverTimestamp() });
  tx.set(edgeRef(db, b, a), { username: aName, since: FieldValue.serverTimestamp() });
}

/**
 * FRND-016: at most 30 sends per user per fixed one-hour window. The count is `rateLimits/{uid}` = `{ sendFriendRequest:
 * { start, count } }` (ms, server-only; no client rule opens it). Every authenticated call counts, refused or not,
 * because FRND-011 (b) tells whether a name exists.
 */
export async function takeSendToken(uid: string, now = Date.now()): Promise<void> {
  if (!(await takeToken(uid, 'sendFriendRequest', SEND_RATE_LIMIT, SEND_RATE_WINDOW_MS, now))) refuse('resource-exhausted', 'Too many requests. Try again later.', 'rate-limited');
}

/**
 * FRND-010…012: `sendFriendRequest({ username })`. One transaction checks FRND-011 and FRND-012 and either creates
 * `friendRequests/{me}_{them}` or, when they already asked me, makes us friends and deletes their request.
 */
export async function sendRequest(me: string, typed: string): Promise<FriendCallReply> {
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    const myName = await callerName(tx, db, me);
    const key = usernameKey(typed);
    if (key === usernameKey(myName)) refuse('invalid-argument', "That's your username.", 'self');
    const claim = await tx.get(db.collection('usernames').doc(key));
    const them = claim.exists ? claim.get('uid') : null;
    if (typeof them !== 'string') return refuse('not-found', 'No one has that username.', 'no-such-user');
    if (them === me) return refuse('invalid-argument', "That's your username.", 'self');
    const [account, edge, mine, theirs] = await tx.getAll(
      users(db).doc(them),
      edgeRef(db, me, them),
      requestRef(db, me, them),
      requestRef(db, them, me),
    );
    const theirName = nameOf(account.get('username')) ?? nameOf(claim.get('name'));
    if (!account.exists || !theirName) return refuse('not-found', 'No one has that username.', 'no-such-user');
    if (edge.exists) refuse('already-exists', 'You are already friends.', 'already-friends', theirName);
    if (mine.exists) refuse('already-exists', 'You already sent a request.', 'already-sent', theirName);
    if (theirs.exists) {
      // FRND-012: crossed requests accept both.
      await checkFriendLimits(tx, db, me, them, theirName);
      writeEdges(tx, db, me, myName, them, theirName);
      tx.delete(theirs.ref);
      return { ok: true, friendsNow: true, name: theirName } satisfies FriendCallReply;
    }
    await checkFriendLimits(tx, db, me, them, theirName);
    const outgoing = await tx.get(db.collection('friendRequests').where('from', '==', me).count());
    if (outgoing.data().count >= OUTGOING_REQUEST_LIMIT) {
      refuse('resource-exhausted', `You have ${OUTGOING_REQUEST_LIMIT} requests waiting.`, 'request-limit');
    }
    tx.create(mine.ref, {
      from: me,
      to: them,
      fromName: myName,
      toName: theirName,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
    });
    return { ok: true, name: theirName } satisfies FriendCallReply;
  });
}

/** FRND-013: accept, called by the request's `to`. Re-checks FRND-011 (d), (g), (h); one transaction. */
export async function acceptRequest(me: string, from: string): Promise<FriendCallReply> {
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    const myName = await callerName(tx, db, me);
    const [request, account, edge] = await tx.getAll(requestRef(db, from, me), users(db).doc(from), edgeRef(db, me, from));
    if (!request.exists) return refuse('not-found', 'This request is no longer there.', 'no-request');
    // A sender who deleted the account can't become a friend; the clean-up removes the request (FRND-090).
    if (!account.exists) return refuse('not-found', 'This request is no longer there.', 'no-request');
    // The sender's current name; the name on the request if their account has none any more (SYNC-170).
    const theirName = nameOf(account.get('username')) ?? nameOf(request.get('fromName')) ?? '';
    if (edge.exists) refuse('already-exists', 'You are already friends.', 'already-friends', theirName);
    await checkFriendLimits(tx, db, me, from, theirName);
    writeEdges(tx, db, me, myName, from, theirName);
    tx.delete(request.ref);
    return { ok: true, name: theirName } satisfies FriendCallReply;
  });
}

/** FRND-013: decline, called by the request's `to`; the sender is not told (FRND-013, RJ-approved §11.14). */
export async function declineRequest(me: string, from: string): Promise<FriendCallReply> {
  return deleteRequest(me, from, me);
}

/** FRND-014: cancel, called by the request's `from`; no notice to the other user. */
export async function cancelRequest(me: string, to: string): Promise<FriendCallReply> {
  return deleteRequest(me, me, to);
}

async function deleteRequest(me: string, from: string, to: string): Promise<FriendCallReply> {
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    await callerName(tx, db, me);
    const request = await tx.get(requestRef(db, from, to));
    if (!request.exists) return refuse('not-found', 'This request is no longer there.', 'no-request');
    const other = from === me ? request.get('toName') : request.get('fromName');
    tx.delete(request.ref);
    const name = nameOf(other);
    return name ? { ok: true, name } : { ok: true };
  });
}

/**
 * FRND-022: `removeFriend({ friendUid })` deletes both edges in one transaction (idempotent: an edge already gone is
 * fine) and, in the same transaction, cancels every open trade between the two (FRND-092; SPEC-019 TRADE-130, H-880).
 */
export async function removeFriendship(me: string, friend: string): Promise<FriendCallReply> {
  const db = getFirestore();
  const name = await db.runTransaction(async (tx) => {
    await callerName(tx, db, me);
    const [mine, theirs] = await tx.getAll(edgeRef(db, me, friend), edgeRef(db, friend, me));
    // ---- H-880 trades (TRADE-130) ----
    const open = await readOpenTradesBetween(tx, db, me, friend);
    // ---- end H-880 ----
    tx.delete(mine.ref);
    tx.delete(theirs.ref);
    cancelTradesInTx(tx, open); // H-880 TRADE-130
    return nameOf(mine.get('username'));
  });
  return name ? { ok: true, name } : { ok: true };
}

/** Deletes refs in batches of at most 400 (a batch takes 500 operations). Missing documents are not errors. */
async function deleteAll(db: Firestore, refs: DocumentReference[]): Promise<void> {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    for (const ref of refs.slice(i, i + 400)) batch.delete(ref);
    await batch.commit();
  }
}

/**
 * FRND-090 / SPEC-010 SYNC-173 step 2b: removes both edges of every friendship of `uid`, every request from or to
 * `uid`, the `usernames/` claim held by `uid` (the name is free afterwards), the FRND-016 rate document, the displayed
 * cards `users/{uid}/profile/cards` (SYNC-192: no client may delete them), and cancels open trades and anonymises the
 * rest (SPEC-019 TRADE-131, H-880). Only for an account whose document is gone (step 2 deletes it first; one that never
 * had one is fine), checked at the start and again with the last deletes. Needs no username. Idempotent:
 * a second call after a partial failure finishes the rest. Returns the counts it removed (for tests; nothing is logged
 * but counts).
 */
export async function deleteSocial(uid: string): Promise<{ edges: number; requests: number; claims: number }> {
  const db = getFirestore();
  const account = users(db).doc(uid);
  const checkGone = (exists: boolean) => {
    if (exists) fail('failed-precondition', 'The account document has to be deleted first.');
  };
  checkGone((await account.get()).exists);
  const [friends, sent, received] = await Promise.all([
    users(db).doc(uid).collection('friends').get(),
    db.collection('friendRequests').where('from', '==', uid).get(),
    db.collection('friendRequests').where('to', '==', uid).get(),
  ]);
  await cancelOpenTradesOf(uid);
  const refs: DocumentReference[] = [];
  // The friend's side first, so a failure never leaves a friend holding an edge to a user whose own edge is gone
  // and who can no longer see it (a retry lists the user's own edges again).
  for (const f of friends.docs) refs.push(edgeRef(db, f.id, uid));
  for (const f of friends.docs) refs.push(f.ref);
  for (const r of [...sent.docs, ...received.docs]) refs.push(r.ref);
  await deleteAll(db, refs);
  // In one transaction with the check, so an account never keeps a name that is free.
  const claims = await db.runTransaction(async (tx) => {
    checkGone((await tx.get(account)).exists);
    const held = await tx.get(db.collection('usernames').where('uid', '==', uid));
    for (const c of held.docs) tx.delete(c.ref);
    tx.delete(db.collection('rateLimits').doc(uid));
    tx.delete(account.collection('profile').doc('cards')); // SYNC-192 (e), H-1892
    return held.size;
  });
  logger.info('deleteSocialData', { uid, edges: friends.size, requests: sent.size + received.size, claims });
  return { edges: friends.size, requests: sent.size + received.size, claims };
}

const call = <T>(handler: (uid: string, data: unknown) => Promise<T>) =>
  onCall({ region: REGION }, (request: CallableRequest): Promise<T> => handler(requireAuth(request), request.data));

/** FRND-010…012, FRND-016. */
export const sendFriendRequest = call(async (uid, data) => {
  await takeSendToken(uid);
  return sendRequest(uid, usernameArg(data));
});

/** FRND-013. */
export const acceptFriendRequest = call((uid, data) => {
  const from = uidArg(data, 'fromUid');
  if (from === uid) refuse('invalid-argument', 'That is your own account.', 'self');
  return acceptRequest(uid, from);
});

/** FRND-013. */
export const declineFriendRequest = call((uid, data) => declineRequest(uid, uidArg(data, 'fromUid')));

/** FRND-014. */
export const cancelFriendRequest = call((uid, data) => cancelRequest(uid, uidArg(data, 'toUid')));

/** FRND-022. */
export const removeFriend = call((uid, data) => {
  const friend = uidArg(data, 'friendUid');
  if (friend === uid) refuse('invalid-argument', 'That is your own account.', 'self');
  return removeFriendship(uid, friend);
});

/** FRND-090 / SYNC-173. `{ ok: true }` once nothing social of the caller is left. */
export const deleteSocialData = call(async (uid): Promise<FriendCallReply> => {
  await deleteSocial(uid);
  return { ok: true };
});
