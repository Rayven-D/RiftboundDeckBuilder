/**
 * SPEC-019 TRADE-105 (H-881): `FirestoreRemoteStore.pull()` reads `users/{uid}/tradeReceipts` after the state and deck
 * queries, with its own `receipts` cursor, against the Firestore emulator with the real rules (`npm run test:rules`).
 * The rebase that uses the receipts is unit-tested in `src/app/shared/sync/` and on the functions emulator.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Firestore, Timestamp, doc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreRemoteStore } from '../src/app/core/sync/adapters/firebase-adapters';

const T1 = Date.UTC(2026, 11, 5, 12);
const T2 = T1 + 60_000;
const ION = 'ion arc';

let env: RulesTestEnvironment;
const db = (uid: string): Firestore => env.authenticatedContext(uid).firestore() as unknown as Firestore;

async function seed(path: string, data: Record<string, unknown>): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore() as unknown as Firestore, path), data);
  });
}

const receipt = (tradeId: string, at: number) => ({
  schemaVersion: 1,
  tradeId,
  revision: 2,
  stamp: at - 1,
  syncedAt: Timestamp.fromMillis(at),
  docs: ['collection'],
  deltas: { cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } } }, placements: {}, decks: {}, wishlist: {} },
  sent: [],
  received: [],
  taken: [],
  wishlistRemoved: 0,
  decksShort: [],
  expireAt: Timestamp.fromMillis(at + 365 * 86_400_000),
});
const collectionDoc = (at: number) => ({
  schemaVersion: 1,
  updatedAt: Timestamp.fromMillis(at - 1),
  syncedAt: Timestamp.fromMillis(at),
  catalogVersion: 'v1',
  cards: { [ION]: { q: 4, t: at - 1, p: { 'OGN-012': 4 } } },
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rift-builder',
    firestore: { rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed('users/uA', { schemaVersion: 1, createdAt: Timestamp.fromMillis(T1), updatedAt: Timestamp.fromMillis(T1), syncedAt: Timestamp.fromMillis(T1), lastClientVersion: 't' });
  await seed('users/uA/state/collection', collectionDoc(T1));
  await seed('users/uA/tradeReceipts/trade1', receipt('trade1', T1));
});

describe('TRADE-105 FirestoreRemoteStore reads the trade receipts with a third cursor (H-881)', () => {
  it('TRADE-105 / TRADE-104 a full read reads every receipt (stamp, syncedAt in ms, docs, deltas) and sets the receipts cursor', async () => {
    const r = await new FirestoreRemoteStore(db('uA')).pull('uA', null);
    expect(r.receipts).toEqual([
      { tradeId: 'trade1', stamp: T1 - 1, syncedAt: T1, docs: ['collection'], deltas: receipt('trade1', T1).deltas },
    ]);
    expect(r.cursors.receipts).toBe(T1);
    expect(r.collection?.syncedAt).toBe(T1); // the same commit time as the receipt
  });

  it('TRADE-105 a pull whose state and deck queries returned nothing skips the receipts query', async () => {
    const r = await new FirestoreRemoteStore(db('uA')).pull('uA', { state: T1, decks: T1, receipts: null });
    expect(r.collection).toBeUndefined();
    expect(r.receipts).toBeUndefined();
    expect(r.cursors.receipts).toBeUndefined();
  });

  it('TRADE-105 after a state document came back, only the receipts after the receipts cursor are read', async () => {
    await seed('users/uA/state/collection', collectionDoc(T2));
    await seed('users/uA/tradeReceipts/trade2', receipt('trade2', T2));
    const r = await new FirestoreRemoteStore(db('uA')).pull('uA', { state: T1, decks: T1, receipts: T1 });
    expect(r.receipts?.map((x) => x.tradeId)).toEqual(['trade2']);
    expect(r.cursors.receipts).toBe(T2);
  });

  it('TRADE-160 / TRADE-105 another user cannot pull these receipts', async () => {
    await expect(new FirestoreRemoteStore(db('uB')).pull('uA', null)).rejects.toThrow();
  });
});
