/**
 * SPEC-019 TRADE-160 (H-880): the rules for `trades/` and `users/{uid}/tradeReceipts/`, and the `FirestoreTradesRemote`
 * listener (TRADE-110) and History query shape (TRADE-111) against them. Run with `npm run test:rules` (Firestore
 * emulator, Java 21). The callables themselves are tested in functions/test/trades.test.ts.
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
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreTradesRemote } from '../src/app/core/sync/adapters/trades-adapter';
import type { TradeRow } from '../src/app/shared/trades/trades';

const T = Timestamp.fromDate(new Date('2026-12-05T12:00:00Z'));
const T2 = Timestamp.fromDate(new Date('2026-12-05T13:00:00Z'));
const line = { cardKey: 'Ion Arc', copyKey: 'OGN-012', count: 2 };
const TRADE = {
  schemaVersion: 1,
  parties: ['uA', 'uB'],
  partyNames: { uA: 'Ari', uB: 'Bea' },
  initiator: 'uA',
  proposer: 'uA',
  awaiting: 'uB',
  status: 'pending',
  cancelReason: null,
  revision: 1,
  sending: [line],
  receiving: [],
  emptySide: 'receiving',
  history: [{ revision: 1, by: 'uA', action: 'proposed', at: T, sending: [line], receiving: [], emptySide: 'receiving' }],
  createdAt: T,
  updatedAt: T,
  closedAt: null,
  expireAt: null,
};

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
    await setDoc(doc(f, 'trades/t1'), TRADE);
    await setDoc(doc(f, 'trades/t2'), { ...TRADE, awaiting: 'uA', proposer: 'uB', updatedAt: T2 });
    await setDoc(doc(f, 'trades/t3'), { ...TRADE, status: 'declined', awaiting: null, closedAt: T2, expireAt: T2 });
    await setDoc(doc(f, 'trades/t4'), { ...TRADE, parties: ['uB', 'uC'], partyNames: { uB: 'Bea', uC: 'Cid' } });
    await setDoc(doc(f, 'users/uA/tradeReceipts/t9'), { schemaVersion: 1, tradeId: 't9', stamp: 1, syncedAt: T });
  });
});

describe('TRADE-160 trades/: both parties read, nobody writes (AC 20)', () => {
  it('TRADE-160 / AC 20 a party can get their trade; a third user and a signed-out visitor cannot', async () => {
    await assertSucceeds(getDoc(doc(db('uA'), 'trades/t1')));
    await assertSucceeds(getDoc(doc(db('uB'), 'trades/t1')));
    await assertFails(getDoc(doc(db('uC'), 'trades/t1')));
    await assertFails(getDoc(doc(anon(), 'trades/t1')));
  });

  it('TRADE-160 / TRADE-110 / AC 20 the listener query (parties array-contains me, pending, updatedAt desc) is allowed', async () => {
    const snap = await assertSucceeds(
      getDocs(
        query(collection(db('uA'), 'trades'), where('parties', 'array-contains', 'uA'), where('status', '==', 'pending'), orderBy('updatedAt', 'desc')),
      ),
    );
    expect(snap.docs.map((d) => d.id)).toEqual(['t2', 't1']);
  });

  it('TRADE-160 / TRADE-111 / AC 20 the History query (closed statuses, closedAt desc, limit 20) is allowed', async () => {
    const snap = await assertSucceeds(
      getDocs(
        query(
          collection(db('uA'), 'trades'),
          where('parties', 'array-contains', 'uA'),
          where('status', 'in', ['accepted', 'declined', 'cancelled']),
          orderBy('closedAt', 'desc'),
          limit(20),
        ),
      ),
    );
    expect(snap.docs.map((d) => d.id)).toEqual(['t3']);
  });

  it('TRADE-160 a query that does not filter on the caller in parties is denied', async () => {
    await assertFails(getDocs(query(collection(db('uA'), 'trades'), where('status', '==', 'pending'))));
    await assertFails(getDocs(query(collection(db('uA'), 'trades'), where('parties', 'array-contains', 'uC'))));
  });

  it('TRADE-052 / TRADE-160 / AC 20 create, update and delete are denied for everyone, parties included', async () => {
    for (const uid of ['uA', 'uB', 'uC']) {
      await assertFails(setDoc(doc(db(uid), 'trades/new1'), { ...TRADE, parties: ['uA', 'uB'] }));
      await assertFails(updateDoc(doc(db(uid), 'trades/t1'), { status: 'accepted' }));
      await assertFails(deleteDoc(doc(db(uid), 'trades/t1')));
    }
  });
});

describe('TRADE-058 / TRADE-160 tradeReceipts: the owner reads, nobody writes (AC 20)', () => {
  it('TRADE-160 / AC 20 the owner can get and list their receipts; another user cannot', async () => {
    await assertSucceeds(getDoc(doc(db('uA'), 'users/uA/tradeReceipts/t9')));
    await assertSucceeds(getDocs(query(collection(db('uA'), 'users/uA/tradeReceipts'), where('syncedAt', '>', Timestamp.fromMillis(0)))));
    await assertFails(getDoc(doc(db('uB'), 'users/uA/tradeReceipts/t9')));
    await assertFails(getDocs(collection(db('uB'), 'users/uA/tradeReceipts')));
  });

  it('TRADE-160 / AC 20 no client writes a receipt, the owner included', async () => {
    await assertFails(setDoc(doc(db('uA'), 'users/uA/tradeReceipts/t8'), { tradeId: 't8' }));
    await assertFails(updateDoc(doc(db('uA'), 'users/uA/tradeReceipts/t9'), { stamp: 2 }));
    await assertFails(deleteDoc(doc(db('uA'), 'users/uA/tradeReceipts/t9')));
  });
});

describe('TRADE-110 FirestoreTradesRemote against the rules', () => {
  it('TRADE-110 watchOpen reports my pending trades newest first, with times in ms', async () => {
    const remote = new FirestoreTradesRemote(db('uA'), null);
    const rows = await new Promise<TradeRow[]>((resolve, reject) => {
      const stop = remote.watchOpen(
        'uA',
        (r) => {
          stop();
          resolve(r);
        },
        () => reject(new Error('listener failed')),
      );
    });
    expect(rows.map((r) => [r.id, r.awaiting])).toEqual([
      ['t2', 'uA'],
      ['t1', 'uB'],
    ]);
    expect(rows[1]).toMatchObject({ updatedAt: T.toMillis(), closedAt: null, emptySide: 'receiving', sending: [line] });
    expect(rows[1].history[0].at).toBe(T.toMillis());
  });

  it('TRADE-103 getTrade reads one of my trades and returns null for one I am not in', async () => {
    const remote = new FirestoreTradesRemote(db('uA'), null);
    expect((await remote.getTrade('t3'))?.status).toBe('declined');
    expect(await remote.getTrade('t4')).toBeNull();
  });

  it('TRADE-061 without the Functions SDK a call fails without throwing', async () => {
    const remote = new FirestoreTradesRemote(db('uA'), null);
    expect(await remote.decline({ tradeId: 't1', expectedRevision: 1 })).toEqual({ ok: false, code: 'unknown', details: null });
  });
});
