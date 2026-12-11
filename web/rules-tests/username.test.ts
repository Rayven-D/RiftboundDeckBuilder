/**
 * SPEC-010 SYNC-156 / SYNC-168 / SYNC-170 (H-176, H-207; v0.27 H-831): the username in `getAccount()` and the
 * `claimUsername` path of `FirestoreRemoteStore.setUsername()`, against the Firestore emulator with the real rules
 * (`npm run test:rules`). The callable itself is tested in functions/test/claim-username.test.ts.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Firestore, Timestamp, deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreRemoteStore } from '../src/app/core/sync/adapters/firebase-adapters';
import { checkUsername } from '../src/app/shared/account/username';

const T = Timestamp.fromDate(new Date('2026-11-23T12:00:00Z'));
/** U+1D400 MATHEMATICAL BOLD CAPITAL A: 20 of them is the widest name the client accepts (40 UTF-16 units). */
const BOLD_A = '\u{1D400}';

let env: RulesTestEnvironment;
const db = (uid: string): Firestore => env.authenticatedContext(uid).firestore() as unknown as Firestore;

async function stored(): Promise<Record<string, unknown> | undefined> {
  let data: Record<string, unknown> | undefined;
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore() as unknown as Firestore, 'users/uA'))).data();
  });
  return data;
}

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
    await setDoc(doc(ctx.firestore() as unknown as Firestore, 'users/uA'), {
      schemaVersion: 1,
      createdAt: T,
      updatedAt: T,
      syncedAt: T,
      lastClientVersion: 'web-dev',
    });
  });
});

describe('SYNC-156 / SYNC-168 / SYNC-170 FirestoreRemoteStore username against the emulator (v0.27, H-831)', () => {
  it('SYNC-156 / SYNC-170 (g) getAccount reads username and usernameReleased', async () => {
    const remote = new FirestoreRemoteStore(db('uA'));
    const acct = await remote.getAccount('uA');
    expect(acct?.username).toBeUndefined();
    expect(acct?.usernameReleased).toBeUndefined();
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'users/uA'), { usernameReleased: 'rj smith' });
    });
    expect((await remote.getAccount('uA'))?.usernameReleased).toBe('rj smith');
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'users/uA'), { username: 'Bee', usernameReleased: deleteField() });
    });
    const after = await remote.getAccount('uA');
    expect(after?.username).toBe('Bee');
    expect(after?.usernameReleased).toBeUndefined();
  });

  it('SYNC-168 / SYNC-171 setUsername no longer writes the account document from the client: it goes through claimUsername', async () => {
    const calls: string[] = [];
    const remote = new FirestoreRemoteStore(db('uA'), async (u) => (calls.push(u), 'ok'));
    expect(await remote.setUsername('uA', 'RJ Smith')).toBe('ok');
    expect(calls).toEqual(['RJ Smith']);
    expect((await stored())?.['username']).toBeUndefined(); // the fake claim wrote nothing; the client never does
  });

  it('SYNC-171 (f) the v0.26 client write path is now denied by the rules (even the widest valid name)', async () => {
    const name = BOLD_A.repeat(20);
    expect(checkUsername(name).ok).toBe(true);
    await expect(
      updateDoc(doc(db('uA'), 'users/uA'), { username: name, updatedAt: T, syncedAt: serverTimestamp() }),
    ).rejects.toMatchObject({ code: 'permission-denied' });
    expect((await stored())?.['username']).toBeUndefined();
  });
});
