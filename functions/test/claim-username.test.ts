// SPEC-010 v0.27 SYNC-167 / SYNC-168 (H-831): the claimUsername callable on the emulators. AC 103, AC 104.
import { beforeEach, describe, expect, it } from 'vitest';
import type { ClaimUsernameReply } from '../../shared/username';
import { adminDb, call, clearEmulators, seedAccount, signUp } from './emulator';

const claim = (username: unknown, idToken?: string) => call<ClaimUsernameReply>('claimUsername', { username }, idToken);

async function user(name?: string): Promise<{ uid: string; idToken: string }> {
  const u = await signUp();
  await seedAccount(u.uid);
  if (name !== undefined) expect((await claim(name, u.idToken)).status).toBe(200);
  return u;
}

const index = async (key: string) => (await adminDb().collection('usernames').doc(key).get()).data();
const account = async (uid: string) => (await adminDb().collection('users').doc(uid).get()).data();

beforeEach(async () => {
  await clearEmulators();
});

describe('SYNC-168 claimUsername checks', () => {
  it('SYNC-168 (b) signed out: UNAUTHENTICATED, nothing written', async () => {
    const r = await claim('RJ Smith');
    expect(r.status).toBe(401);
    expect(r.body.error?.status).toBe('UNAUTHENTICATED');
    expect(await index('rj smith')).toBeUndefined();
  });

  it('SYNC-168 (b) a value that fails SYNC-153: INVALID_ARGUMENT with reason empty, too-long or not-allowed', async () => {
    const u = await user();
    const cases: [unknown, string][] = [
      ['   ', 'empty'],
      [42, 'empty'],
      ['a'.repeat(21), 'too-long'],
      ['Squad \u{1F600}', 'not-allowed'],
      ['-Smith', 'not-allowed'],
    ];
    for (const [value, reason] of cases) {
      const r = await claim(value, u.idToken);
      expect(r.status).toBe(400);
      expect(r.body.error?.status).toBe('INVALID_ARGUMENT');
      expect(r.body.error?.details).toEqual({ reason });
    }
    expect((await adminDb().collection('usernames').get()).size).toBe(0);
  });

  it('SYNC-168 more than 30 names tried in an hour: RESOURCE_EXHAUSTED, nothing written; an hour later it works, and refused names count', async () => {
    const u = await user();
    await user('Zoë');
    const limit = adminDb().collection('rateLimits').doc(u.uid);
    await limit.set({ claimUsername: { start: Date.now() - 1000, count: 29 } });
    expect((await claim('Zoë', u.idToken)).body.error?.details).toEqual({ reason: 'name-taken' });
    expect((await claim('Kai', u.idToken)).body.error?.status).toBe('RESOURCE_EXHAUSTED');
    expect(await index('kai')).toBeUndefined();
    await limit.set({ claimUsername: { start: Date.now() - 61 * 60_000, count: 30 } });
    expect((await claim('Kai', u.idToken)).status).toBe(200);
  });

  it('SYNC-168 (b) no account document: FAILED_PRECONDITION / no-account, nothing written', async () => {
    const u = await signUp();
    const r = await claim('RJ Smith', u.idToken);
    expect(r.status).toBe(400);
    expect(r.body.error?.status).toBe('FAILED_PRECONDITION');
    expect(r.body.error?.details).toEqual({ reason: 'no-account' });
    expect(await index('rj smith')).toBeUndefined();
  });
});

describe('SYNC-167 / SYNC-168 one name per key (AC 103)', () => {
  it('AC 103 uB saving rj smith, RJ SMITH or "RJ  Smith" while uA holds RJ Smith: ALREADY_EXISTS / name-taken, nothing written; R.J. Smith is accepted', async () => {
    const a = await user('RJ Smith');
    const b = await user();
    for (const name of ['rj smith', 'RJ SMITH', 'RJ  Smith']) {
      const r = await claim(name, b.idToken);
      expect(r.status).toBe(409);
      expect(r.body.error?.status).toBe('ALREADY_EXISTS');
      expect(r.body.error?.details).toEqual({ reason: 'name-taken' });
    }
    expect((await account(b.uid))?.['username']).toBeUndefined();
    expect(await index('rj smith')).toMatchObject({ uid: a.uid, name: 'RJ Smith' });
    const ok = await claim('R.J. Smith', b.idToken);
    expect(ok.status).toBe(200);
    expect(ok.body.result).toEqual({ username: 'R.J. Smith' });
  });

  it('AC 103 uD saving O\'Neil while uC holds O’Neil: name-taken', async () => {
    await user('O’Neil');
    const d = await user();
    const r = await claim("O'Neil", d.idToken);
    expect(r.body.error?.details).toEqual({ reason: 'name-taken' });
  });
});

describe('SYNC-168 claim, release, case change (AC 104)', () => {
  it('AC 104 uA RJ Smith → Rayven: index moves, old key freed at once, account updated; uB can then take RJ Smith', async () => {
    const a = await user('RJ Smith');
    const r = await claim('Rayven', a.idToken);
    expect(r.status).toBe(200);
    expect(r.body.result).toEqual({ username: 'Rayven' });
    expect(await index('rayven')).toMatchObject({ uid: a.uid, name: 'Rayven' });
    expect((await index('rayven'))?.['claimedAt']).toBeDefined();
    expect(await index('rj smith')).toBeUndefined();
    const acct = await account(a.uid);
    expect(acct?.['username']).toBe('Rayven');
    expect(acct?.['createdAt']).toBeDefined();
    const b = await user();
    expect((await claim('RJ Smith', b.idToken)).status).toBe(200);
    expect(await index('rj smith')).toMatchObject({ uid: b.uid });
  });

  it('AC 104 a case change (Rayven → rayven) is saved: same key, index name updated', async () => {
    const a = await user('Rayven');
    expect((await claim('rayven', a.idToken)).status).toBe(200);
    expect(await index('rayven')).toMatchObject({ uid: a.uid, name: 'rayven' });
    expect((await account(a.uid))?.['username']).toBe('rayven');
    expect((await adminDb().collection('usernames').get()).size).toBe(1);
  });

  it('SYNC-168 (c) / SYNC-170 (g) a successful claim removes usernameReleased', async () => {
    const u = await signUp();
    await seedAccount(u.uid, { usernameReleased: 'rj smith' });
    expect((await claim('Bee', u.idToken)).status).toBe(200);
    const acct = await account(u.uid);
    expect(acct?.['username']).toBe('Bee');
    expect(acct && 'usernameReleased' in acct).toBe(false);
  });

  it('AC 104 / SYNC-168 (d) uA with 2 friends: both edges users/{friend}/friends/uA read the new name', async () => {
    const a = await user('RJ Smith');
    const db = adminDb();
    for (const f of ['f1', 'f2']) {
      await db.doc(`users/${a.uid}/friends/${f}`).set({ username: f, since: new Date() });
      await db.doc(`users/${f}/friends/${a.uid}`).set({ username: 'RJ Smith', since: new Date() });
    }
    expect((await claim('rayven', a.idToken)).status).toBe(200);
    for (const f of ['f1', 'f2']) expect((await db.doc(`users/${f}/friends/${a.uid}`).get()).get('username')).toBe('rayven');
  });

  it('AC 104 / SYNC-168 (h) two users claim Kai at the same moment: exactly one succeeds, the other gets name-taken', async () => {
    const [a, b] = await Promise.all([user(), user()]);
    const [ra, rb] = await Promise.all([claim('Kai', a.idToken), claim('Kai', b.idToken)]);
    const statuses = [ra.status, rb.status].sort();
    expect(statuses).toEqual([200, 409]);
    const loser = ra.status === 409 ? ra : rb;
    expect(loser.body.error?.details).toEqual({ reason: 'name-taken' });
    const winner = ra.status === 200 ? a : b;
    expect(await index('kai')).toMatchObject({ uid: winner.uid, name: 'Kai' });
    const holders = [(await account(a.uid))?.['username'], (await account(b.uid))?.['username']].filter(Boolean);
    expect(holders).toEqual(['Kai']);
  });
});
