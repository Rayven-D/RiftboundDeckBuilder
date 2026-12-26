// SPEC-010 v0.27 unique usernames (H-831): the `claimUsername` callable (SYNC-167, SYNC-168).
// The index `usernames/{key}` = { uid, name, claimedAt } is written only here and by the migration script
// (src/tools/migrate-usernames.ts); clients cannot read or write it (SYNC-171).
import { FieldValue, getFirestore, type DocumentReference } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall } from 'firebase-functions/v2/https';
import {
  checkUsername,
  usernameKey,
  type ClaimUsernameErrorDetails,
  type ClaimUsernameReply,
} from '../../shared/username';
import { REGION } from './config';
import { fail, requireAuth } from './guards';
import { takeToken } from './rate-limit';

/** At most 30 valid names tried per user per hour, as FRND-016 for requests: the answer tells whether a name is taken. */
const CLAIM_RATE_LIMIT = 30;
const CLAIM_RATE_WINDOW_MS = 60 * 60 * 1000;

/** A raw value longer than this is refused before normalizing (it can never be 20 code points after trimming). */
const RAW_MAX = 1000;

function refuse(code: 'invalid-argument' | 'failed-precondition' | 'already-exists', message: string, details: ClaimUsernameErrorDetails): never {
  return fail(code, message, details);
}

/** SYNC-168 (b): the SYNC-153 check, run again on the server with the shared function. Returns the display name. */
export function displayNameOf(data: unknown): string {
  const raw = (data as { username?: unknown } | null | undefined)?.username;
  if (typeof raw !== 'string') return refuse('invalid-argument', 'Enter a username.', { reason: 'empty' });
  if (raw.length > RAW_MAX) return refuse('invalid-argument', 'Use 20 characters or fewer.', { reason: 'too-long' });
  const check = checkUsername(raw);
  if (!check.ok) return refuse('invalid-argument', 'That username is not allowed.', { reason: check.error });
  return check.value;
}

/**
 * SYNC-168 (c): one transaction. Reads `usernames/{key}`, `users/{uid}` and (when the old name has another key) the
 * old index document; then claims the key, frees the caller's old key, and writes `username` (removing
 * `usernameReleased`, SYNC-170) on the account document.
 */
export async function claimInTransaction(uid: string, display: string): Promise<void> {
  const db = getFirestore();
  const key = usernameKey(display);
  const keyRef = db.collection('usernames').doc(key);
  const userRef = db.collection('users').doc(uid);
  await db.runTransaction(async (tx) => {
    const [keySnap, userSnap] = await tx.getAll(keyRef, userRef);
    if (!userSnap.exists) refuse('failed-precondition', 'Your account is not ready yet.', { reason: 'no-account' });
    if (keySnap.exists && keySnap.get('uid') !== uid) refuse('already-exists', 'That username is taken.', { reason: 'name-taken' });
    // The old claim: only a name that passes today's check can have an index document (the migration released the
    // others, SYNC-170 (f)), and only a claim held by the caller is freed.
    let oldRef: DocumentReference | null = null;
    const old: unknown = userSnap.get('username');
    if (typeof old === 'string') {
      const oldCheck = checkUsername(old);
      if (oldCheck.ok && usernameKey(oldCheck.value) !== key) {
        const ref = db.collection('usernames').doc(usernameKey(oldCheck.value));
        const oldSnap = await tx.get(ref);
        if (oldSnap.exists && oldSnap.get('uid') === uid) oldRef = ref;
      }
    }
    tx.set(keyRef, { uid, name: display, claimedAt: FieldValue.serverTimestamp() });
    if (oldRef) tx.delete(oldRef);
    tx.update(userRef, {
      username: display,
      updatedAt: FieldValue.serverTimestamp(),
      syncedAt: FieldValue.serverTimestamp(),
      usernameReleased: FieldValue.delete(),
    });
  });
}

/**
 * SYNC-168 (d): after the transaction, best effort, the caller's edge under every friend
 * (`users/{friend}/friends/{uid}.username`, SPEC-018 FRND-021). A missing edge is skipped (update, never create).
 */
export async function refreshFriendEdges(uid: string, display: string): Promise<void> {
  const db = getFirestore();
  try {
    const friends = await db.collection('users').doc(uid).collection('friends').get();
    await Promise.all(
      friends.docs.map((f) =>
        db
          .collection('users')
          .doc(f.id)
          .collection('friends')
          .doc(uid)
          .update({ username: display })
          .catch(() => undefined),
      ),
    );
  } catch {
    // Best effort: the name is already claimed; a friend sees the new name at the next refresh (SYNC-168 (d)).
    logger.warn('claimUsername: friend edges not refreshed');
  }
}

/** SYNC-168: `claimUsername({ username })` → `{ username: display }`. Never logs the name (SYNC-156 (c)). */
export const claimUsername = onCall({ region: REGION }, async (request): Promise<ClaimUsernameReply> => {
  const uid = requireAuth(request);
  const display = displayNameOf(request.data);
  if (!(await takeToken(uid, 'claimUsername', CLAIM_RATE_LIMIT, CLAIM_RATE_WINDOW_MS))) {
    fail('resource-exhausted', 'Too many tries. Try again later.');
  }
  await claimInTransaction(uid, display);
  await refreshFriendEdges(uid, display);
  return { username: display };
});
