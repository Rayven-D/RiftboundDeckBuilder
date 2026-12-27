/**
 * SPEC-018 (H-832): the Firebase side of friends. The two request listeners and the friends-list listener (FRND-015,
 * FRND-021) read what firestore.rules allows (SYNC-171 (b), (c)); every change goes through a callable
 * (FRND-010…014, FRND-022). Reached only through `createFirebaseAdapters`, so `firebase` stays in the lazy chunk.
 */
import { Firestore, Timestamp, collection, onSnapshot, query, where, type DocumentData } from 'firebase/firestore';
import { httpsCallable, type Functions } from 'firebase/functions';
import {
  ACCEPT_FRIEND_REQUEST,
  CANCEL_FRIEND_REQUEST,
  DECLINE_FRIEND_REQUEST,
  REMOVE_FRIEND,
  SEND_FRIEND_REQUEST,
  type FriendCallErrorDetails,
  type FriendCallReply,
  type FriendRequestRow,
  type FriendRow,
} from '@shared/friends';
import { GET_FRIEND_VIEW, type FriendView } from '@shared/friend-view';
import type {
  FriendCallFailure,
  FriendCallResult,
  FriendsRemote,
  FriendViewResult,
  ListenerNext,
  Unsubscribe,
} from '../../../shared/friends/friends';

const CALL_TIMEOUT_MS = 20_000;

/** A callable failure as the port's result (`code` without the `functions/` prefix; `reason` and `name` from details). */
export function friendCallFailure(e: unknown): FriendCallFailure {
  const err = e as { code?: unknown; details?: unknown } | null;
  const code = typeof err?.code === 'string' ? err.code.replace(/^functions\//, '') : 'unknown';
  const details = (err?.details ?? null) as Partial<FriendCallErrorDetails> | null;
  const out: FriendCallFailure = { ok: false, code };
  if (typeof details?.reason === 'string') out.reason = details.reason;
  if (typeof details?.name === 'string') out.name = details.name;
  return out;
}

const ms = (t: unknown): number => (t instanceof Timestamp ? t.toMillis() : 0);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** One request row from the other side's point of view (`side` = whose uid and name to show). */
export function requestRow(d: DocumentData, side: 'from' | 'to'): FriendRequestRow {
  return { uid: str(d[side]), name: str(d[side === 'from' ? 'fromName' : 'toName']), createdAt: ms(d['createdAt']) };
}

export class FirestoreFriendsRemote implements FriendsRemote {
  constructor(
    private readonly db: Firestore,
    private readonly functions: Functions | null,
  ) {}

  watchIncoming(uid: string, next: ListenerNext<FriendRequestRow>, error: () => void): Unsubscribe {
    return this.watchRequests('to', uid, next, error);
  }

  watchOutgoing(uid: string, next: ListenerNext<FriendRequestRow>, error: () => void): Unsubscribe {
    return this.watchRequests('from', uid, next, error);
  }

  /**
   * FRND-015: one equality filter, so the automatic single-field index serves it; the newest-first order is applied
   * by the caller (`sortRequests`), which needs no composite index.
   * H-1882: metadata changes are included in every listener here, or an empty answer from the cache that the server then
   * confirms would never be reported as the server's.
   */
  private watchRequests(field: 'from' | 'to', uid: string, next: ListenerNext<FriendRequestRow>, error: () => void): Unsubscribe {
    const other = field === 'to' ? 'from' : 'to';
    return onSnapshot(
      query(collection(this.db, 'friendRequests'), where(field, '==', uid)),
      { includeMetadataChanges: true },
      (snap) =>
        next(
          snap.docs.map((d) => requestRow(d.data(), other)),
          !snap.metadata.fromCache,
        ),
      () => error(),
    );
  }

  watchFriends(uid: string, next: ListenerNext<FriendRow>, error: () => void): Unsubscribe {
    return onSnapshot(
      collection(this.db, 'users', uid, 'friends'),
      { includeMetadataChanges: true },
      (snap) =>
        next(
          snap.docs.map((d) => ({ uid: d.id, username: str(d.data()['username']) })),
          !snap.metadata.fromCache,
        ),
      () => error(),
    );
  }

  send(username: string): Promise<FriendCallResult> {
    return this.call(SEND_FRIEND_REQUEST, { username });
  }

  accept(fromUid: string): Promise<FriendCallResult> {
    return this.call(ACCEPT_FRIEND_REQUEST, { fromUid });
  }

  decline(fromUid: string): Promise<FriendCallResult> {
    return this.call(DECLINE_FRIEND_REQUEST, { fromUid });
  }

  cancel(toUid: string): Promise<FriendCallResult> {
    return this.call(CANCEL_FRIEND_REQUEST, { toUid });
  }

  remove(friendUid: string): Promise<FriendCallResult> {
    return this.call(REMOVE_FRIEND, { friendUid });
  }

  /** H-860 FRND-060: the friend view; a refusal comes back as a failure with its `reason` (FRND-061, FRND-064). */
  async friendView(friendUid: string): Promise<FriendViewResult> {
    if (!this.functions) return { ok: false, code: 'unknown' };
    try {
      const fn = httpsCallable<unknown, FriendView>(this.functions, GET_FRIEND_VIEW, { timeout: CALL_TIMEOUT_MS });
      return { ok: true, view: (await fn({ friendUid })).data };
    } catch (e) {
      return friendCallFailure(e);
    }
  }

  private async call(name: string, data: unknown): Promise<FriendCallResult> {
    if (!this.functions) return { ok: false, code: 'unknown' };
    try {
      const fn = httpsCallable<unknown, FriendCallReply>(this.functions, name, { timeout: CALL_TIMEOUT_MS });
      return (await fn(data)).data;
    } catch (e) {
      return friendCallFailure(e);
    }
  }
}
