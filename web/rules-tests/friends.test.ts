/**
 * SPEC-010 SYNC-171 (b), (c) / SPEC-018 FRND-010, FRND-015, FRND-020, FRND-021 (H-832): the rules for
 * `friendRequests/` and `users/{uid}/friends/`, the `FirestoreFriendsRemote` listeners against them, and SYNC-173
 * step 2b inside `FirestoreRemoteStore.deleteAll()`. Run with `npm run test:rules` (Firestore emulator, Java 21).
 * The callables themselves are tested in functions/test/friends.test.ts.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  Firestore,
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreRemoteStore } from '../src/app/core/sync/adapters/firebase-adapters';
import { FirestoreFriendsRemote, requestRow } from '../src/app/core/sync/adapters/friends-adapter';
import type { FriendRequestRow, FriendRow } from '../src/app/shared/friends/friends';

const T = Timestamp.fromDate(new Date('2026-12-05T12:00:00Z'));
const REQUEST = { from: 'uA', to: 'uB', fromName: 'RJ Smith', toName: 'Zoë', status: 'pending', createdAt: T };

let env: RulesTestEnvironment;
const db = (uid: string): Firestore => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rift-builder',
    firestore: { rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(f, 'friendRequests/uA_uB'), REQUEST);
    await setDoc(doc(f, 'friendRequests/uC_uA'), { ...REQUEST, from: 'uC', to: 'uA', fromName: 'Kai', toName: 'RJ Smith' });
    await setDoc(doc(f, 'users/uA/friends/uD'), { username: 'Dee', since: T });
    await setDoc(doc(f, 'users/uD/friends/uA'), { username: 'RJ Smith', since: T });
    await setDoc(doc(f, 'rateLimits/uA'), { sendFriendRequest: { start: 1, count: 1 } });
  });
});

describe('SYNC-171 (b) friendRequests: the two parties read, nobody writes', () => {
  it('SYNC-171 (b) the sender and the receiver can get a request; a third user and a signed-out visitor cannot', async () => {
    await assertSucceeds(getDoc(doc(db('uA'), 'friendRequests/uA_uB')));
    await assertSucceeds(getDoc(doc(db('uB'), 'friendRequests/uA_uB')));
    await assertFails(getDoc(doc(db('uC'), 'friendRequests/uA_uB')));
    await assertFails(getDoc(doc(anon(), 'friendRequests/uA_uB')));
  });

  it('FRND-015 the incoming and outgoing list queries are allowed; an unfiltered or someone else’s query is denied', async () => {
    const col = collection(db('uA'), 'friendRequests');
    expect((await assertSucceeds(getDocs(query(col, where('to', '==', 'uA'))))).size).toBe(1);
    expect((await assertSucceeds(getDocs(query(col, where('from', '==', 'uA'))))).size).toBe(1);
    await assertFails(getDocs(col));
    await assertFails(getDocs(query(col, where('to', '==', 'uB'))));
  });

  it('SYNC-171 (b) no client create, update or delete, not even by a party', async () => {
    await assertFails(setDoc(doc(db('uA'), 'friendRequests/uA_uE'), { ...REQUEST, to: 'uE' }));
    await assertFails(updateDoc(doc(db('uB'), 'friendRequests/uA_uB'), { status: 'pending' }));
    await assertFails(deleteDoc(doc(db('uB'), 'friendRequests/uA_uB')));
    await assertFails(deleteDoc(doc(db('uA'), 'friendRequests/uA_uB')));
  });
});

describe('SYNC-171 (c) users/{uid}/friends: the owner reads, nobody writes', () => {
  it('SYNC-171 (c) / FRND-021 the owner gets and lists their edges; the friend and others cannot read them', async () => {
    await assertSucceeds(getDoc(doc(db('uA'), 'users/uA/friends/uD')));
    await assertSucceeds(getDocs(collection(db('uA'), 'users/uA/friends')));
    await assertFails(getDoc(doc(db('uD'), 'users/uA/friends/uD')));
    await assertFails(getDocs(collection(db('uC'), 'users/uA/friends')));
  });

  it('SYNC-171 (c) / FRND-020 no client write: the owner cannot add, change or delete an edge', async () => {
    await assertFails(setDoc(doc(db('uA'), 'users/uA/friends/uE'), { username: 'Eve', since: T }));
    await assertFails(updateDoc(doc(db('uA'), 'users/uA/friends/uD'), { username: 'X' }));
    await assertFails(deleteDoc(doc(db('uA'), 'users/uA/friends/uD')));
    await assertFails(setDoc(doc(db('uB'), 'users/uA/friends/uB'), { username: 'Zoë', since: T }));
  });

  it('FRND-016 rateLimits/ is closed to clients', async () => {
    await assertFails(getDoc(doc(db('uA'), 'rateLimits/uA')));
    await assertFails(setDoc(doc(db('uA'), 'rateLimits/uA'), { sendFriendRequest: { start: 0, count: 0 } }));
  });
});

describe('FRND-015 / FRND-021 FirestoreFriendsRemote listeners against the rules', () => {
  function first<T>(watch: (next: (rows: T[]) => void, error: () => void) => () => void): Promise<T[]> {
    return new Promise((resolve, reject) => {
      const stop = watch(
        (rows) => {
          stop();
          resolve(rows);
        },
        () => reject(new Error('listener failed')),
      );
    });
  }

  it('FRND-015 incoming rows show the sender, outgoing rows the receiver', async () => {
    const remote = new FirestoreFriendsRemote(db('uA'), null);
    const incoming = await first<FriendRequestRow>((n, e) => remote.watchIncoming('uA', n, e));
    expect(incoming).toEqual([{ uid: 'uC', name: 'Kai', createdAt: T.toMillis() }]);
    const outgoing = await first<FriendRequestRow>((n, e) => remote.watchOutgoing('uA', n, e));
    expect(outgoing).toEqual([{ uid: 'uB', name: 'Zoë', createdAt: T.toMillis() }]);
  });

  it('FRND-021 the friends list reads users/{uid}/friends', async () => {
    const remote = new FirestoreFriendsRemote(db('uA'), null);
    const rows = await first<FriendRow>((n, e) => remote.watchFriends('uA', n, e));
    expect(rows).toEqual([{ uid: 'uD', username: 'Dee' }]);
  });

  it('FRND-015 requestRow tolerates a pending server timestamp (createdAt 0 until known)', () => {
    expect(requestRow({ from: 'uC', fromName: 'Kai', createdAt: null }, 'from')).toEqual({ uid: 'uC', name: 'Kai', createdAt: 0 });
  });

  it('without the Functions SDK a call fails without throwing', async () => {
    const remote = new FirestoreFriendsRemote(db('uA'), null);
    expect(await remote.send('Zoë')).toEqual({ ok: false, code: 'unknown' });
  });
});

describe('SYNC-173 step 2b inside FirestoreRemoteStore.deleteAll', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as unknown as Firestore, 'users/uA'), { schemaVersion: 1 });
    });
  });

  it('SYNC-173 deleteSocialData runs after the documents are gone; ok only when it succeeds', async () => {
    const order: string[] = [];
    const store = new FirestoreRemoteStore(db('uA'), undefined, async () => {
      order.push((await getDoc(doc(db('uA'), 'users/uA'))).exists() ? 'account still there' : 'after step 2');
    });
    expect(await store.deleteAll('uA')).toBe('ok');
    expect(order).toEqual(['after step 2']);
  });

  it('SYNC-173 a failed deleteSocialData leaves the deletion unfinished (removedAny true); a retry finishes it', async () => {
    let fail = true;
    const store = new FirestoreRemoteStore(db('uA'), undefined, async () => {
      if (fail) throw new Error('functions/unavailable');
    });
    expect(await store.deleteAll('uA')).toEqual({ remaining: 1, removedAny: true });
    fail = false;
    expect(await store.deleteAll('uA')).toBe('ok');
  });
});
