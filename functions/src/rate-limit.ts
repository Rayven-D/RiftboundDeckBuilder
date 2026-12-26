// Per-user call limits in a fixed window: `rateLimits/{uid}` = `{ <name>: { start, count } }` (ms, server-only; no client
// rule opens it). FRND-016 (`sendFriendRequest`) and `claimUsername` use it, because both tell whether a name exists.
import { getFirestore } from 'firebase-admin/firestore';

/** Counts one call of `name` by `uid`; false when `limit` calls were already counted in the window (nothing is written then). */
export async function takeToken(uid: string, name: string, limit: number, windowMs: number, now = Date.now()): Promise<boolean> {
  const db = getFirestore();
  const ref = db.collection('rateLimits').doc(uid);
  return db.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).get(name) as { start?: unknown; count?: unknown } | undefined;
    const start = typeof cur?.start === 'number' ? cur.start : 0;
    const count = typeof cur?.count === 'number' ? cur.count : 0;
    const fresh = now - start >= windowMs || start > now;
    if (!fresh && count >= limit) return false;
    tx.set(ref, { [name]: fresh ? { start: now, count: 1 } : { start, count: count + 1 } }, { merge: true });
    return true;
  });
}
