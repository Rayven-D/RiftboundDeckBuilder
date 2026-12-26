// SPEC-018 Friends and Visibility 0.2 (H-832): the friend callables on the emulators. FRND-010…016, FRND-020…026,
// FRND-090 (SPEC-010 SYNC-173); ACs 1 to 6, 8 and 20 (the trade parts of AC 8 and AC 20 are H-834's).
import { Query, Timestamp } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendCallReply } from '../../shared/friends';
import type { ClaimUsernameReply } from '../../shared/username';
import { deleteSocial as cleanUp } from '../src/friends';
import { adminDb, call, clearEmulators, seedAccount, signUp } from './emulator';

interface User {
  uid: string;
  idToken: string;
}

async function user(name?: string): Promise<User> {
  const u = await signUp();
  await seedAccount(u.uid);
  if (name !== undefined) {
    const r = await call<ClaimUsernameReply>('claimUsername', { username: name }, u.idToken);
    expect(r.status).toBe(200);
  }
  return u;
}

const send = (u: User, username: unknown) => call<FriendCallReply>('sendFriendRequest', { username }, u.idToken);
const accept = (u: User, fromUid: unknown) => call<FriendCallReply>('acceptFriendRequest', { fromUid }, u.idToken);
const decline = (u: User, fromUid: unknown) => call<FriendCallReply>('declineFriendRequest', { fromUid }, u.idToken);
const cancel = (u: User, toUid: unknown) => call<FriendCallReply>('cancelFriendRequest', { toUid }, u.idToken);
const remove = (u: User, friendUid: unknown) => call<FriendCallReply>('removeFriend', { friendUid }, u.idToken);
const deleteSocial = (u: User) => call<FriendCallReply>('deleteSocialData', {}, u.idToken);

const db = () => adminDb();
const request = async (from: string, to: string) => (await db().collection('friendRequests').doc(`${from}_${to}`).get()).data();
const edge = async (owner: string, friend: string) => (await db().collection('users').doc(owner).collection('friends').doc(friend).get()).data();
const requestCount = async () => (await db().collection('friendRequests').get()).size;

function refused(r: Awaited<ReturnType<typeof send>>, status: string, reason: string, name?: string): void {
  expect(r.body.error?.status).toBe(status);
  expect(r.body.error?.details).toEqual(name === undefined ? { reason } : { reason, name });
}

/** Seeds `n` friend edges under `uid` (other side not needed for the count). */
async function seedFriends(uid: string, n: number): Promise<void> {
  const batch = db().batch();
  for (let i = 0; i < n; i++) {
    batch.set(db().collection('users').doc(uid).collection('friends').doc(`f${i}`), { username: `F${i}`, since: Timestamp.now() });
  }
  await batch.commit();
}

beforeEach(async () => {
  await clearEmulators();
});

describe('FRND-010 / FRND-013 / FRND-020 send and accept (AC 1)', () => {
  it('AC 1 A sends to "zoë": one pending request with both names; B accepts: both edges, request gone', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    const sent = await send(a, 'zoë');
    expect(sent.status).toBe(200);
    expect(sent.body.result).toEqual({ ok: true, name: 'Zoë' });
    const req = await request(a.uid, b.uid);
    expect(req).toMatchObject({ from: a.uid, to: b.uid, fromName: 'RJ Smith', toName: 'Zoë', status: 'pending' });
    expect(req?.['createdAt']).toBeInstanceOf(Timestamp);
    expect(await requestCount()).toBe(1);

    const acc = await accept(b, a.uid);
    expect(acc.status).toBe(200);
    expect(acc.body.result).toEqual({ ok: true, name: 'RJ Smith' });
    expect(await edge(a.uid, b.uid)).toMatchObject({ username: 'Zoë' });
    expect(await edge(b.uid, a.uid)).toMatchObject({ username: 'RJ Smith' });
    expect((await edge(a.uid, b.uid))?.['since']).toBeInstanceOf(Timestamp);
    expect(await request(a.uid, b.uid)).toBeUndefined();
  });

  it('AC 2 / SYNC-167 ZOË, "  zoë " and Zoe + U+0308 find Zoë; Zoe does not (no-such-user, nothing written)', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    for (const typed of ['ZOË', '  zoë ', 'Zoë']) {
      const r = await send(a, typed);
      expect(r.status).toBe(200);
      await db().collection('friendRequests').doc(`${a.uid}_${b.uid}`).delete();
    }
    const miss = await send(a, 'Zoe');
    refused(miss, 'NOT_FOUND', 'no-such-user');
    expect(await requestCount()).toBe(0);
  });
});

describe('FRND-011 refusals (AC 3)', () => {
  it('FRND-011 (a) a text failing SYNC-153 and FRND-026 a username over 80 units: INVALID_ARGUMENT', async () => {
    const a = await user('RJ Smith');
    refused(await send(a, '   '), 'INVALID_ARGUMENT', 'empty');
    refused(await send(a, 42), 'INVALID_ARGUMENT', 'empty');
    refused(await send(a, 'x'.repeat(81)), 'INVALID_ARGUMENT', 'too-long');
    refused(await send(a, 'Squad \u{1F600}'), 'INVALID_ARGUMENT', 'not-allowed');
  });

  it('AC 3 yourself, already friends, already sent', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    const c = await user('Kai');
    refused(await send(a, 'rj smith'), 'INVALID_ARGUMENT', 'self');
    expect((await send(a, 'Kai')).status).toBe(200);
    refused(await send(a, 'kai'), 'ALREADY_EXISTS', 'already-sent', 'Kai');
    expect((await send(a, 'Zoë')).status).toBe(200);
    expect((await accept(b, a.uid)).status).toBe(200);
    refused(await send(a, 'Zoë'), 'ALREADY_EXISTS', 'already-friends', 'Zoë');
    expect(await requestCount()).toBe(1); // only A → C
    void c;
  });

  it('FRND-011 (f) / FRND-004 / AC 6 a caller with no username: FAILED_PRECONDITION / no-username', async () => {
    const d = await user();
    await user('Zoë');
    refused(await send(d, 'Zoë'), 'FAILED_PRECONDITION', 'no-username');
    refused(await accept(d, 'someone'), 'FAILED_PRECONDITION', 'no-username');
    refused(await remove(d, 'someone'), 'FAILED_PRECONDITION', 'no-username');
    expect(await requestCount()).toBe(0);
  });

  it('FRND-011 (g), (h) / FRND-024 / AC 3 the 200-friend limit, yours and theirs', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    await seedFriends(a.uid, 200);
    refused(await send(a, 'Zoë'), 'RESOURCE_EXHAUSTED', 'friend-limit');
    await db().recursiveDelete(db().collection('users').doc(a.uid).collection('friends'));
    await seedFriends(b.uid, 200);
    refused(await send(a, 'Zoë'), 'RESOURCE_EXHAUSTED', 'their-friend-limit', 'Zoë');
    expect(await requestCount()).toBe(0);
  });

  it('FRND-011 (i) / FRND-024 / AC 3 50 outgoing pending: the 51st is refused, nothing written', async () => {
    const a = await user('RJ Smith');
    await user('Zoë');
    const batch = db().batch();
    for (let i = 0; i < 50; i++) {
      batch.set(db().collection('friendRequests').doc(`${a.uid}_x${i}`), {
        from: a.uid,
        to: `x${i}`,
        fromName: 'RJ Smith',
        toName: `X${i}`,
        status: 'pending',
        createdAt: Timestamp.now(),
      });
    }
    await batch.commit();
    refused(await send(a, 'Zoë'), 'RESOURCE_EXHAUSTED', 'request-limit');
    expect(await requestCount()).toBe(50);
  });

  it('FRND-016 more than 30 sends in an hour: RESOURCE_EXHAUSTED / rate-limited; a window over an hour old resets', async () => {
    const a = await user('RJ Smith');
    await user('Zoë');
    await db().collection('rateLimits').doc(a.uid).set({ sendFriendRequest: { start: Date.now() - 1000, count: 30 } });
    refused(await send(a, 'Zoë'), 'RESOURCE_EXHAUSTED', 'rate-limited');
    expect(await requestCount()).toBe(0);
    await db().collection('rateLimits').doc(a.uid).set({ sendFriendRequest: { start: Date.now() - 61 * 60_000, count: 30 } });
    expect((await send(a, 'Zoë')).status).toBe(200);
    expect((await db().collection('rateLimits').doc(a.uid).get()).get('sendFriendRequest.count')).toBe(1);
  });

  it('FRND-016 every call counts, refused ones too', async () => {
    const a = await user('RJ Smith');
    await send(a, 'nobody');
    await send(a, 'nobody2');
    expect((await db().collection('rateLimits').doc(a.uid).get()).get('sendFriendRequest.count')).toBe(2);
  });
});

describe('FRND-012 crossed requests (AC 4)', () => {
  it('AC 4 C asked A; A sends to Kai: no A→C request, friends at once, C’s request deleted', async () => {
    const a = await user('RJ Smith');
    const c = await user('Kai');
    expect((await send(c, 'RJ Smith')).status).toBe(200);
    const r = await send(a, 'Kai');
    expect(r.status).toBe(200);
    expect(r.body.result).toEqual({ ok: true, friendsNow: true, name: 'Kai' });
    expect(await request(a.uid, c.uid)).toBeUndefined();
    expect(await request(c.uid, a.uid)).toBeUndefined();
    expect(await edge(a.uid, c.uid)).toMatchObject({ username: 'Kai' });
    expect(await edge(c.uid, a.uid)).toMatchObject({ username: 'RJ Smith' });
  });
});

describe('FRND-013 / FRND-014 decline and cancel (AC 5)', () => {
  it('AC 5 C declines: deleted, nothing else; A cancels: deleted; a stale Accept: NOT_FOUND / no-request', async () => {
    const a = await user('RJ Smith');
    const c = await user('Kai');
    await send(a, 'Kai');
    expect((await decline(c, a.uid)).status).toBe(200);
    expect(await requestCount()).toBe(0);
    expect(await edge(a.uid, c.uid)).toBeUndefined();

    await send(a, 'Kai');
    expect((await cancel(a, c.uid)).status).toBe(200);
    expect(await requestCount()).toBe(0);
    const stale = await accept(c, a.uid);
    refused(stale, 'NOT_FOUND', 'no-request');
    expect(await edge(c.uid, a.uid)).toBeUndefined();
    refused(await decline(c, a.uid), 'NOT_FOUND', 'no-request');
    refused(await cancel(a, c.uid), 'NOT_FOUND', 'no-request');
  });

  it('FRND-013 / FRND-090 the sender’s account document is gone: NOT_FOUND / no-request, no edges', async () => {
    const a = await user('RJ Smith');
    const c = await user('Kai');
    await send(a, 'Kai');
    await db().collection('users').doc(a.uid).delete();
    refused(await accept(c, a.uid), 'NOT_FOUND', 'no-request');
    expect(await edge(a.uid, c.uid)).toBeUndefined();
    expect(await edge(c.uid, a.uid)).toBeUndefined();
  });

  it('FRND-013 only the request’s `to` can accept: the sender accepting finds no request', async () => {
    const a = await user('RJ Smith');
    const c = await user('Kai');
    await send(a, 'Kai');
    refused(await accept(a, c.uid), 'NOT_FOUND', 'no-request');
    expect(await request(a.uid, c.uid)).toBeDefined();
  });
});

describe('FRND-022 remove friend (AC 8)', () => {
  it('AC 8 both edges are deleted; removing again succeeds (idempotent)', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    await send(a, 'Zoë');
    await accept(b, a.uid);
    const r = await remove(a, b.uid);
    expect(r.status).toBe(200);
    expect(r.body.result).toEqual({ ok: true, name: 'Zoë' });
    expect(await edge(a.uid, b.uid)).toBeUndefined();
    expect(await edge(b.uid, a.uid)).toBeUndefined();
    expect((await remove(b, a.uid)).status).toBe(200);
  });
});

describe('FRND-026 callable contract', () => {
  it('FRND-026 signed out: UNAUTHENTICATED for every callable', async () => {
    for (const name of ['sendFriendRequest', 'acceptFriendRequest', 'declineFriendRequest', 'cancelFriendRequest', 'removeFriend', 'deleteSocialData']) {
      const r = await call(name, {});
      expect(r.status).toBe(401);
      expect(r.body.error?.status).toBe('UNAUTHENTICATED');
    }
  });

  it('FRND-026 a uid argument must be a non-empty string', async () => {
    const a = await user('RJ Smith');
    for (const bad of ['', 42, null, 'a/b']) {
      refused(await accept(a, bad), 'INVALID_ARGUMENT', 'bad-argument');
      refused(await remove(a, bad), 'INVALID_ARGUMENT', 'bad-argument');
    }
    refused(await remove(a, a.uid), 'INVALID_ARGUMENT', 'self');
  });
});

describe('FRND-021 / SYNC-168 (d) a rename refreshes the edges', () => {
  it('FRND-021 after Zoë renames to Zoe B, A’s edge shows the new name', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    await send(a, 'Zoë');
    await accept(b, a.uid);
    expect((await call('claimUsername', { username: 'Zoe B' }, b.idToken)).status).toBe(200);
    expect(await edge(a.uid, b.uid)).toMatchObject({ username: 'Zoe B' });
  });
});

describe('FRND-090 / SYNC-173 deleteSocialData (AC 20)', () => {
  it('AC 20 / FRND-091 a deleted user leaves every friend list (edges on both sides gone) and their pending requests go; the username claim and the rate document are gone; idempotent', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    const c = await user('Kai');
    const d = await user('Dee');
    const e = await user('Eve');
    await send(a, 'Zoë');
    await accept(b, a.uid);
    await send(c, 'RJ Smith');
    await accept(a, c.uid);
    await send(a, 'Dee'); // pending A → D
    await send(e, 'RJ Smith'); // pending E → A
    await send(b, 'Kai'); // unrelated, must stay
    // SYNC-096 step 2 has already deleted the account document when step 2b runs.
    await db().collection('users').doc(a.uid).delete();

    const r = await deleteSocial(a);
    expect(r.status).toBe(200);
    expect(r.body.result).toEqual({ ok: true });
    expect((await db().collection('users').doc(a.uid).collection('friends').get()).size).toBe(0);
    expect(await edge(b.uid, a.uid)).toBeUndefined();
    expect(await edge(c.uid, a.uid)).toBeUndefined();
    expect((await db().collection('friendRequests').where('from', '==', a.uid).get()).size).toBe(0);
    expect((await db().collection('friendRequests').where('to', '==', a.uid).get()).size).toBe(0);
    expect(await request(b.uid, c.uid)).toBeDefined();
    expect((await db().collection('usernames').doc('rj smith').get()).exists).toBe(false);
    expect((await db().collection('usernames').doc('zoë').get()).exists).toBe(true);
    expect((await db().collection('rateLimits').doc(a.uid).get()).exists).toBe(false);
    // The name is free afterwards (SYNC-173).
    expect((await call('claimUsername', { username: 'RJ Smith' }, d.idToken)).status).toBe(200);
    // A second call after everything is gone succeeds.
    expect((await deleteSocial(a)).status).toBe(200);
  });

  it('FRND-090 while the account document exists: refused, and the limit, the name, the friends and the displayed cards stay', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    await send(a, 'Zoë');
    await accept(b, a.uid);
    const cards = db().collection('users').doc(a.uid).collection('profile').doc('cards');
    await cards.set({ schemaVersion: 1, cards: [] });
    await db().collection('rateLimits').doc(a.uid).set({ sendFriendRequest: { start: Date.now() - 1000, count: 30 } });

    const r = await deleteSocial(a);
    expect(r.body.error?.status).toBe('FAILED_PRECONDITION');
    refused(await send(a, 'nobody'), 'RESOURCE_EXHAUSTED', 'rate-limited');
    expect((await db().collection('usernames').doc('rj smith').get()).get('uid')).toBe(a.uid);
    expect(await edge(b.uid, a.uid)).toBeDefined();
    expect((await cards.get()).exists).toBe(true);

    // The app's order: the document first, then this call.
    await db().collection('users').doc(a.uid).delete();
    expect((await deleteSocial(a)).status).toBe(200);
    expect((await db().collection('usernames').doc('rj smith').get()).exists).toBe(false);
  });

  it('FRND-090 the account document comes back during the clean-up: refused at the end, and the name, the limit and the displayed cards stay', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    await send(a, 'Zoë');
    await accept(b, a.uid);
    const cards = db().collection('users').doc(a.uid).collection('profile').doc('cards');
    await cards.set({ schemaVersion: 1, cards: [] });
    const limit = db().collection('rateLimits').doc(a.uid);
    expect((await limit.get()).exists).toBe(true);
    await db().collection('users').doc(a.uid).delete();

    const get = Query.prototype.get;
    // Another device writes the account document after the first check, before the clean-up's first list is read.
    const spy = vi.spyOn(Query.prototype, 'get').mockImplementationOnce(async function (this: Query) {
      await seedAccount(a.uid);
      return get.call(this);
    });
    try {
      await expect(cleanUp(a.uid)).rejects.toMatchObject({ code: 'failed-precondition' });
    } finally {
      spy.mockRestore();
    }
    // The first check had passed: the friendship is gone already.
    expect(await edge(b.uid, a.uid)).toBeUndefined();
    expect((await db().collection('usernames').doc('rj smith').get()).get('uid')).toBe(a.uid);
    expect((await limit.get()).exists).toBe(true);
    expect((await cards.get()).exists).toBe(true);

    // Try deleting again: the document first, then the rest.
    await db().collection('users').doc(a.uid).delete();
    expect(await cleanUp(a.uid)).toMatchObject({ claims: 1 });
    expect((await limit.get()).exists).toBe(false);
    expect((await cards.get()).exists).toBe(false);
  });

  it('FRND-090 an account that never had a document: succeeds', async () => {
    const a = await signUp();
    expect((await deleteSocial(a)).status).toBe(200);
  });

  it('FRND-090 / SYNC-192 (e) / AC 48 (H-1892) the displayed cards of the caller are gone, nobody else’s; a second call succeeds', async () => {
    const a = await user('RJ Smith');
    const b = await user('Zoë');
    const cards = (uid: string) => db().collection('users').doc(uid).collection('profile').doc('cards');
    for (const u of [a, b]) await cards(u.uid).set({ schemaVersion: 1, cards: [{ cardKey: 'gust', printingId: 'OGN-020' }] });
    await db().collection('users').doc(a.uid).delete(); // SYNC-096 step 2
    expect((await deleteSocial(a)).status).toBe(200);
    expect((await cards(a.uid).get()).exists).toBe(false);
    expect((await cards(b.uid).get()).exists).toBe(true);
    expect((await deleteSocial(a)).status).toBe(200);
  });
});
