/**
 * SPEC-010 v0.23 (H-727): `FirestoreRemoteStore` writes and reads `state/wishlist` (SYNC-021: one FieldPath per entry,
 * entries replaced whole, tombstones), against the Firestore emulator with the real rules (`npm run test:rules`).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Firestore, Timestamp, doc, getDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreRemoteStore } from '../src/app/core/sync/adapters/firebase-adapters';
import type { PushChanges } from '../src/app/shared/sync/sync-types';

const JINX = '0b7c0000-0000-4000-8000-00000000000a';
const KENNEN = '0b7c0000-0000-4000-8000-00000000000b';
const T = Date.UTC(2026, 11, 1, 12);

let env: RulesTestEnvironment;
const db = (uid: string): Firestore => env.authenticatedContext(uid).firestore() as unknown as Firestore;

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
beforeEach(async () => env.clearFirestore());

describe('SYNC-021 v0.23 FirestoreRemoteStore state/wishlist against the emulator (H-727)', () => {
  it('SPEC-010 AC 98 / AC 99 the first write is a set(), a later one updates one entry whole (a dropped deck key disappears), and both read back', async () => {
    const remote = new FirestoreRemoteStore(db('uA'));
    const first: PushChanges = {
      account: { create: true, createdAt: T, updatedAt: T, lastClientVersion: 'test' },
      wishlist: {
        replace: true,
        updatedAt: T,
        entries: {
          w_a1B2c3: {
            cardKey: 'ion arc',
            printingId: 'OGN-012',
            anyPrinting: true,
            want: 4,
            fromDecks: { [JINX]: 2, [KENNEN]: 2 },
            createdAt: T,
            updatedAt: T,
          },
          w_Old001: { deleted: true, updatedAt: T },
        },
        purge: [],
      },
    };
    expect(await remote.push('uA', first)).toEqual({ account: 'ok', wishlist: 'ok' });
    const stored = (await raw('users/uA/state/wishlist'))!;
    expect((stored['entries'] as Record<string, Record<string, unknown>>)['w_a1B2c3']['createdAt']).toBeInstanceOf(Timestamp);

    const step: PushChanges = {
      wishlist: {
        replace: false,
        updatedAt: T + 100,
        entries: {
          w_a1B2c3: {
            cardKey: 'ion arc',
            printingId: 'OGN-012',
            anyPrinting: true,
            want: 1,
            fromDecks: { [JINX]: 1 },
            createdAt: T,
            updatedAt: T + 100,
          },
        },
        purge: ['w_Old001'],
      },
    };
    expect(await remote.push('uA', step)).toEqual({ wishlist: 'ok' });
    const pulled = await remote.pull('uA', null);
    expect(pulled.wishlist).toEqual({
      schemaVersion: 1,
      updatedAt: T + 100,
      syncedAt: expect.any(Number),
      entries: {
        w_a1B2c3: {
          cardKey: 'ion arc',
          printingId: 'OGN-012',
          anyPrinting: true,
          want: 1,
          fromDecks: { [JINX]: 1 },
          createdAt: T,
          updatedAt: T + 100,
        },
      },
    });
  });

  it('SPEC-010 AC 98 / SYNC-110 another user cannot read or write state/wishlist', async () => {
    const owner = new FirestoreRemoteStore(db('uA'));
    await owner.push('uA', { account: { create: true, createdAt: T, updatedAt: T, lastClientVersion: 'test' } });
    const other = new FirestoreRemoteStore(db('uB'));
    const out = await other.push('uA', { wishlist: { replace: true, updatedAt: T, entries: {}, purge: [] } });
    expect(out).toEqual({ wishlist: 'permission-denied' });
    await expect(other.pull('uA', null)).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
