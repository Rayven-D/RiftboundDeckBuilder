// SPEC-010 v0.27 SYNC-170 (H-831): the one-time username migration. The planner as a pure function, then the script
// against the emulators (AC 106).
import { getAuth } from 'firebase-admin/auth';
import { beforeEach, describe, expect, it } from 'vitest';
import { earlier, migrateUsernames, parseArgs, planUsernameMigration, type HolderRow } from '../src/tools/username-migration';
import { adminDb, clearEmulators, seedAccount } from './emulator';

const row = (uid: string, username: string, authCreated: number | null, createdAt: number | null = null): HolderRow => ({
  uid,
  username,
  authCreated,
  createdAt,
});

describe('SYNC-170 the plan (pure)', () => {
  it('SYNC-170 (c) earliest: Auth creation time, then createdAt when missing or equal, then the smaller uid', () => {
    expect(earlier(row('b', 'x', 1), row('a', 'x', 2))).toBeLessThan(0);
    expect(earlier(row('a', 'x', null, 5), row('b', 'x', 1, 3))).toBeGreaterThan(0); // Auth missing: createdAt decides
    expect(earlier(row('a', 'x', 1, 5), row('b', 'x', 1, 3))).toBeGreaterThan(0); // Auth equal: createdAt decides
    expect(earlier(row('a', 'x', 1, 3), row('b', 'x', 1, 3))).toBeLessThan(0); // all equal: uid
  });

  it('SYNC-170 (d), (e) the earliest of each key keeps it; the others are released; an existing claim wins', () => {
    const holders = [row('uB', 'rj smith', 2), row('uA', 'RJ Smith', 1), row('uD', 'Kai', 3)];
    expect(planUsernameMigration(holders, new Map())).toEqual({
      keep: [
        { uid: 'uD', key: 'kai', name: 'Kai', create: true },
        { uid: 'uA', key: 'rj smith', name: 'RJ Smith', create: true },
      ],
      release: [{ uid: 'uB', old: 'rj smith' }],
    });
    // a claim made through claimUsername after the deploy wins, even over an earlier account
    const claimed = planUsernameMigration(holders, new Map([['rj smith', 'uB']]));
    expect(claimed.keep).toContainEqual({ uid: 'uB', key: 'rj smith', name: 'rj smith', create: false });
    expect(claimed.release).toEqual([{ uid: 'uA', old: 'RJ Smith' }]);
    // a claim by someone who no longer holds the name: every holder loses it
    expect(planUsernameMigration([row('uA', 'Kai', 1)], new Map([['kai', 'uZ']]))).toEqual({
      keep: [],
      release: [{ uid: 'uA', old: 'Kai' }],
    });
  });

  it('SYNC-170 (f) a legacy name that fails SYNC-153 is released', () => {
    expect(planUsernameMigration([row('uC', 'Squad \u{1F600}', 1)], new Map())).toEqual({
      keep: [],
      release: [{ uid: 'uC', old: 'Squad \u{1F600}' }],
    });
  });

  it('SYNC-170 the CLI needs --project and writes only with --write', () => {
    expect(typeof parseArgs([])).toBe('string');
    expect(parseArgs(['--project', 'p'])).toEqual({ project: 'p', write: false });
    expect(parseArgs(['--project=p', '--write'])).toEqual({ project: 'p', write: true });
    expect(typeof parseArgs(['--project', 'p', '--force'])).toBe('string');
  });
});

describe('SYNC-170 the script on the emulators (AC 106)', () => {
  beforeEach(async () => {
    await clearEmulators();
    adminDb();
    // Auth creation times: uA 2026-11-24 09:00, uB 2026-11-25, uC and uD later.
    const at = (iso: string) => new Date(iso).toUTCString();
    const r = await getAuth().importUsers([
      { uid: 'uA', email: 'a@example.com', metadata: { creationTime: at('2026-11-24T09:00:00Z'), lastSignInTime: at('2026-11-24T09:00:00Z') } },
      { uid: 'uB', email: 'b@example.com', metadata: { creationTime: at('2026-11-25T09:00:00Z'), lastSignInTime: at('2026-11-25T09:00:00Z') } },
      { uid: 'uC', email: 'c@example.com', metadata: { creationTime: at('2026-11-26T09:00:00Z'), lastSignInTime: at('2026-11-26T09:00:00Z') } },
      { uid: 'uD', email: 'd@example.com', metadata: { creationTime: at('2026-11-27T09:00:00Z'), lastSignInTime: at('2026-11-27T09:00:00Z') } },
    ]);
    expect(r.failureCount).toBe(0);
    // createdAt alone would pick uB (seeded earlier than uA): the Auth time must decide.
    await seedAccount('uA', { username: 'RJ Smith' }, new Date('2026-11-24T10:00:00Z'));
    await seedAccount('uB', { username: 'rj smith' }, new Date('2026-11-20T10:00:00Z'));
    await seedAccount('uC', { username: 'Squad \u{1F600}' });
    await seedAccount('uD', { username: 'Kai' });
    await seedAccount('uE'); // no username: skipped
  });

  it('AC 106 the Auth creation times are what the emulator reports', async () => {
    expect(Date.parse((await getAuth().getUser('uA')).metadata.creationTime)).toBe(Date.parse('2026-11-24T09:00:00Z'));
  });

  it('AC 106 / SYNC-170 a dry run reports the plan and writes nothing', async () => {
    const report = await migrateUsernames(adminDb(), getAuth(), { write: false });
    expect(report).toEqual({ kept: 2, indexCreated: 2, released: 2, skipped: 1, releasedUids: ['uB', 'uC'], write: false });
    expect((await adminDb().collection('usernames').get()).size).toBe(0);
    expect((await adminDb().doc('users/uB').get()).get('username')).toBe('rj smith');
  });

  it('AC 106 / SYNC-170 the run: uA keeps RJ Smith, uD keeps Kai, uB and uC are released; a second run changes nothing; no names printed', async () => {
    const db = adminDb();
    const report = await migrateUsernames(db, getAuth(), { write: true });
    expect(report).toEqual({ kept: 2, indexCreated: 2, released: 2, skipped: 1, releasedUids: ['uB', 'uC'], write: true });
    // SYNC-170 (h): the report holds counts and uids only
    const printed = JSON.stringify(report);
    for (const name of ['RJ Smith', 'rj smith', 'Squad', 'Kai']) expect(printed).not.toContain(name);

    expect((await db.doc('usernames/rj smith').get()).data()).toMatchObject({ uid: 'uA', name: 'RJ Smith' });
    expect((await db.doc('usernames/kai').get()).data()).toMatchObject({ uid: 'uD', name: 'Kai' });
    expect((await db.collection('usernames').get()).size).toBe(2);
    const uB = (await db.doc('users/uB').get()).data()!;
    const uC = (await db.doc('users/uC').get()).data()!;
    expect('username' in uB).toBe(false);
    expect(uB['usernameReleased']).toBe('rj smith');
    expect('username' in uC).toBe(false);
    expect(uC['usernameReleased']).toBe('Squad \u{1F600}');
    expect((await db.doc('users/uA').get()).get('username')).toBe('RJ Smith');

    const snapshot = async () =>
      JSON.stringify(
        [...(await db.collection('users').get()).docs, ...(await db.collection('usernames').get()).docs].map((d) => [
          d.ref.path,
          d.updateTime.toMillis(),
        ]),
      );
    const before = await snapshot();
    const again = await migrateUsernames(db, getAuth(), { write: true });
    expect(again).toEqual({ kept: 2, indexCreated: 0, released: 0, skipped: 3, releasedUids: [], write: true });
    expect(await snapshot()).toBe(before);
  });
});
