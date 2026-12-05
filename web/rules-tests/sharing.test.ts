/**
 * SPEC-010 SYNC-171 (d) / SYNC-172 and SPEC-018 FRND-040 (H-833): the rules for `users/{uid}/state/sharing` and
 * `FirestoreRemoteStore` writing and reading it (one FieldPath per entry, tombstones, purge), against the Firestore
 * emulator with the real rules. Run: `cd web; npm run test:rules`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  FieldPath,
  Firestore,
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreRemoteStore, STATE_DOCS } from '../src/app/core/sync/adapters/firebase-adapters';
import type { PushChanges } from '../src/app/shared/sync/sync-types';

const DECK = '0b7c0000-0000-4000-8000-00000000000a';
const T = Timestamp.fromMillis(Date.UTC(2026, 11, 4, 12));
const TM = Date.UTC(2026, 11, 4, 12);
const PATH = 'users/uA/state/sharing';

let env: RulesTestEnvironment;
const db = (uid: string | null): Firestore =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore() as unknown as Firestore;
const ref = (f: Firestore, path: string) => doc(f, path);

const sharingDoc = (over: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  updatedAt: T,
  syncedAt: serverTimestamp(),
  hiddenDecks: { [DECK]: { h: true, t: TM } },
  hiddenFolders: { f_Bnd001: { h: false, t: TM } },
  hiddenCards: { "kai'sa, survivor": { h: true, t: TM } },
  ...over,
});
const entries = (n: number, key: (i: number) => string) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [key(i), { h: false, t: TM }]));

async function seedAccount(): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore() as unknown as Firestore;
    await setDoc(ref(f, 'users/uA'), { schemaVersion: 1, createdAt: T, updatedAt: T, syncedAt: T, lastClientVersion: 'test' });
  });
}

async function raw(path: string): Promise<Record<string, unknown> | undefined> {
  let data: Record<string, unknown> | undefined;
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore() as unknown as Firestore, path))).data();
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
  await seedAccount();
});

describe('SYNC-171 (d) rules for state/sharing (H-833)', () => {
  it('SYNC-171 (d) / FRND-040 the owner can create, read, update by FieldPath and delete state/sharing', async () => {
    const a = db('uA');
    await assertSucceeds(setDoc(ref(a, PATH), sharingDoc()));
    await assertSucceeds(getDoc(ref(a, PATH)));
    await assertSucceeds(
      updateDoc(
        ref(a, PATH),
        new FieldPath('hiddenCards', 'ion arc'),
        { h: true, t: TM + 1 },
        new FieldPath('updatedAt'),
        T,
        new FieldPath('syncedAt'),
        serverTimestamp(),
      ),
    );
    await assertSucceeds(getDocs(collection(a, 'users/uA/state')));
    await assertSucceeds(deleteDoc(ref(a, PATH)));
  });

  it('SYNC-171 (d) / SYNC-110 another user and an unauthenticated request can neither read nor write it', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(ref(ctx.firestore() as unknown as Firestore, PATH), { ...sharingDoc(), syncedAt: T });
    });
    for (const f of [db('uB'), db(null)]) {
      await assertFails(getDoc(ref(f, PATH)));
      await assertFails(setDoc(ref(f, PATH), sharingDoc()));
      await assertFails(updateDoc(ref(f, PATH), { updatedAt: T, syncedAt: serverTimestamp() }));
      await assertFails(deleteDoc(ref(f, PATH)));
    }
  });

  it('SYNC-171 (d) exact keys: an extra key, a missing map, or a map of the wrong type is denied', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ extra: true })));
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ hiddenCards: [] })));
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ hiddenDecks: 'x' })));
    for (const k of ['hiddenDecks', 'hiddenFolders', 'hiddenCards', 'schemaVersion', 'updatedAt']) {
      const d: Record<string, unknown> = sharingDoc();
      delete d[k];
      await assertFails(setDoc(ref(a, PATH), d));
    }
    await assertSucceeds(setDoc(ref(a, PATH), sharingDoc()));
    await assertFails(updateDoc(ref(a, PATH), { owner: 'uB', updatedAt: T, syncedAt: serverTimestamp() }));
  });

  it('SYNC-171 (d) schemaVersion must be 1 and syncedAt the server time', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ schemaVersion: 2 })));
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ syncedAt: Timestamp.now() })));
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ updatedAt: 'today' })));
  });

  it('SYNC-171 (d) caps: hiddenDecks 400, hiddenFolders 200, hiddenCards 6000 pass; one more fails', async () => {
    const a = db('uA');
    const uuid = (i: number) => `0b7c0000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    const fid = (i: number) => `f_${String(i).padStart(6, '0')}`;
    await assertSucceeds(setDoc(ref(a, PATH), sharingDoc({ hiddenDecks: entries(400, uuid) })));
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ hiddenDecks: entries(401, uuid) })));
    await assertSucceeds(setDoc(ref(a, PATH), sharingDoc({ hiddenFolders: entries(200, fid) })));
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ hiddenFolders: entries(201, fid) })));
    await assertSucceeds(setDoc(ref(a, PATH), sharingDoc({ hiddenCards: entries(6000, (i) => `card ${i}`) })));
    await assertFails(setDoc(ref(a, PATH), sharingDoc({ hiddenCards: entries(6001, (i) => `card ${i}`) })));
  });

  it('SYNC-113 a create needs the account document after the write', async () => {
    await env.clearFirestore();
    await assertFails(setDoc(ref(db('uA'), PATH), sharingDoc()));
  });

  it('SYNC-111 an unknown state name (state/share) stays denied', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, 'users/uA/state/share'), sharingDoc()));
    await assertFails(getDoc(ref(a, 'users/uA/state/share')));
  });
});

describe('SYNC-172 FirestoreRemoteStore state/sharing against the emulator (H-833)', () => {
  it('SYNC-172 STATE_DOCS lists sharing, so the pull, the clears and the account deletion cover it', () => {
    expect(STATE_DOCS).toContain('sharing');
  });

  it('SYNC-172 / FRND-047 (d) the first write is a set() of all three maps; a later one changes one entry by FieldPath and purges a tombstone; both read back', async () => {
    const remote = new FirestoreRemoteStore(db('uA'));
    const first: PushChanges = {
      sharing: {
        replace: true,
        updatedAt: TM,
        hiddenDecks: { [DECK]: { h: true, t: TM } },
        hiddenFolders: {},
        hiddenCards: { "kai'sa, survivor": { h: true, t: TM }, 'ion arc': { h: false, t: TM } },
        purgeDecks: [],
        purgeFolders: [],
        purgeCards: [],
      },
    };
    expect(await remote.push('uA', first)).toEqual({ sharing: 'ok' });
    expect(Object.keys((await raw(PATH))!).sort()).toEqual(
      ['hiddenCards', 'hiddenDecks', 'hiddenFolders', 'schemaVersion', 'syncedAt', 'updatedAt'].sort(),
    );

    const step: PushChanges = {
      sharing: {
        replace: false,
        updatedAt: TM + 100,
        hiddenDecks: {},
        hiddenFolders: {},
        hiddenCards: { 'gust, the wind': { h: true, t: TM + 100 } },
        purgeDecks: [],
        purgeFolders: [],
        purgeCards: ['ion arc'],
      },
    };
    expect(await remote.push('uA', step)).toEqual({ sharing: 'ok' });
    const pulled = await remote.pull('uA', null);
    expect(pulled.sharing).toEqual({
      schemaVersion: 1,
      updatedAt: TM + 100,
      syncedAt: expect.any(Number),
      hiddenDecks: { [DECK]: { h: true, t: TM } },
      hiddenFolders: {},
      hiddenCards: { "kai'sa, survivor": { h: true, t: TM }, 'gust, the wind': { h: true, t: TM + 100 } },
    });
  });

  it('SYNC-110 another user cannot write state/sharing through the adapter', async () => {
    const other = new FirestoreRemoteStore(db('uB'));
    const out = await other.push('uA', {
      sharing: {
        replace: true,
        updatedAt: TM,
        hiddenDecks: {},
        hiddenFolders: {},
        hiddenCards: {},
        purgeDecks: [],
        purgeFolders: [],
        purgeCards: [],
      },
    });
    expect(out).toEqual({ sharing: 'permission-denied' });
  });
});
