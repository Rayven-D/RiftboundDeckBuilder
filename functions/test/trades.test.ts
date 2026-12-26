// SPEC-019 Trades 0.1.4 (H-880): the five trade callables and the TRADE-130 / TRADE-131 hooks on the emulators.
// Example data of the spec's ACs: Ari (a) and Bea (b) are friends with usernames. Ari owns 5 Ion Arc OGN-012: 1 in
// Card Inbox, 1 in Main binder (used for decks), 1 in Trade binder (not used for decks), 1 in Jinx Aggro (unlocked,
// needs 2) and 1 in Kennen Tempo (locked). Bea owns 2 Lightning Rush OGN-030 in Card Inbox and wants 2 Ion Arc (Any).
import { FieldPath, FieldValue, Query, Timestamp, type DocumentData } from 'firebase-admin/firestore';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendCallReply } from '../../shared/friends';
import type { AcceptTradeResult, TradeErrorDetails, TradeLine, TradeResult } from '../../shared/trades';
import type { ClaimUsernameReply } from '../../shared/username';
import { cancelOpenTradesOf } from '../src/trade-hooks';
import { adminDb, call, clearEmulators, seedAccount, signUp } from './emulator';

interface User {
  uid: string;
  idToken: string;
}

const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const JINX = '11111111-1111-4111-8111-111111111111';
const KENNEN = '22222222-2222-4222-8222-222222222222';
const T0 = Date.UTC(2026, 11, 1);
const ts = (ms: number) => Timestamp.fromMillis(ms);
const DAY = 86_400_000;

const db = () => adminDb();
const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });

let ids = 0;
/** A fresh 20-character trade id. */
const tid = () => `T${String(Date.now()).slice(-9)}${String(++ids).padStart(10, '0')}`;

async function user(name?: string): Promise<User> {
  const u = await signUp();
  await seedAccount(u.uid);
  if (name !== undefined) {
    const r = await call<ClaimUsernameReply>('claimUsername', { username: name }, u.idToken);
    expect(r.status).toBe(200);
  }
  return u;
}

async function befriend(a: User, b: User, aName = 'Ari', bName = 'Bea'): Promise<void> {
  await db().collection('users').doc(a.uid).collection('friends').doc(b.uid).set({ username: bName, since: Timestamp.now() });
  await db().collection('users').doc(b.uid).collection('friends').doc(a.uid).set({ username: aName, since: Timestamp.now() });
}

const meta = () => ({ schemaVersion: 1, updatedAt: ts(T0), syncedAt: ts(T0) });
const state = (uid: string, name: string) => db().collection('users').doc(uid).collection('state').doc(name);
const deckRef = (uid: string, id: string) => db().collection('users').doc(uid).collection('decks').doc(id);

function deckDoc(name: string, need: number, copies: number, updatedAt = T0 + 2 * DAY): DocumentData {
  return {
    ...meta(),
    updatedAt: ts(updatedAt),
    createdAt: ts(T0),
    deletedAt: null,
    name,
    format: 'standard',
    source: { kind: 'user' },
    sourceFormat: 'manual',
    notes: 'keep me',
    catalogVersion: 'v1',
    legend: null,
    champion: null,
    main: [{ cardKey: ION, name: ION, qty: need }],
    sideboard: [],
    runes: [],
    battlefields: [],
    history: { current: { kind: 'created' }, older: [] },
    copies: { [ION]: { 'OGN-012': copies } },
  };
}

async function seedAri(uid: string, opts: { migrated?: boolean } = {}): Promise<void> {
  await state(uid, 'collection').set({ ...meta(), catalogVersion: 'v1', cards: { [ION]: { q: 5, t: T0, p: { 'OGN-012': 5 } } } });
  await state(uid, 'folders').set({
    ...meta(),
    folders: {
      f_mainbd: { name: 'Main binder', icon: 'binder', useForDecks: true, createdAt: ts(T0), updatedAt: ts(T0) },
      f_trade1: { name: 'Trade binder', icon: 'box', useForDecks: false, createdAt: ts(T0 + DAY), updatedAt: ts(T0 + DAY) },
    },
    placements: { [`f_mainbd|${ION}`]: { c: { 'OGN-012': 1 }, t: T0 }, [`f_trade1|${ION}`]: { c: { 'OGN-012': 1 }, t: T0 } },
    copiesMigratedAt: opts.migrated === false ? null : ts(T0),
  });
  await state(uid, 'locks').set({ ...meta(), locks: { [`d|${KENNEN}`]: { lockedAt: ts(T0), updatedAt: ts(T0) } } });
  await state(uid, 'tags').set({ ...meta(), tags: {}, assignments: {} });
  await deckRef(uid, JINX).set(deckDoc('Jinx Aggro', 2, 1));
  await deckRef(uid, KENNEN).set(deckDoc('Kennen Tempo', 1, 1));
}

async function seedBea(uid: string): Promise<void> {
  await state(uid, 'collection').set({ ...meta(), catalogVersion: 'v1', cards: { [RUSH]: { q: 2, t: T0, p: { 'OGN-030': 2 } } } });
  await state(uid, 'folders').set({ ...meta(), folders: {}, placements: {}, copiesMigratedAt: ts(T0) });
  await state(uid, 'wishlist').set({
    ...meta(),
    entries: {
      w_ionarc: { cardKey: ION, printingId: 'OGN-012', anyPrinting: true, want: 2, fromDecks: {}, createdAt: ts(T0), updatedAt: ts(T0) },
    },
  });
}

/** Ari and Bea, friends, with the example data. */
async function example(): Promise<{ a: User; b: User }> {
  const a = await user('Ari');
  const b = await user('Bea');
  await befriend(a, b);
  await seedAri(a.uid);
  await seedBea(b.uid);
  return { a, b };
}

/** Every document of a user (account, state, decks, receipts) as plain JSON, times as ms. */
async function dump(uid: string): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  const plain = (v: unknown): unknown =>
    v instanceof Timestamp ? v.toMillis() : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : v;
  const u = db().collection('users').doc(uid);
  out['account'] = plain((await u.get()).data());
  for (const c of ['state', 'decks', 'tradeReceipts']) for (const d of (await u.collection(c).get()).docs) out[`${c}/${d.id}`] = plain(d.data());
  return out;
}

type Res<T> = Awaited<ReturnType<typeof call<T>>>;
const propose = (u: User, data: Record<string, unknown>) => call<TradeResult>('proposeTrade', data, u.idToken);
const counter = (u: User, data: Record<string, unknown>) => call<TradeResult>('counterTrade', data, u.idToken);
const accept = (u: User, tradeId: string, expectedRevision: number) => call<AcceptTradeResult>('acceptTrade', { tradeId, expectedRevision }, u.idToken);
const decline = (u: User, tradeId: string, expectedRevision: number) => call<TradeResult>('declineTrade', { tradeId, expectedRevision }, u.idToken);
const cancel = (u: User, tradeId: string, expectedRevision: number) => call<TradeResult>('cancelTrade', { tradeId, expectedRevision }, u.idToken);
const trade = async (id: string) => (await db().collection('trades').doc(id).get()).data();

function refused<T>(r: Res<T>, status: string, details: Partial<TradeErrorDetails>): void {
  expect(r.body.error?.status).toBe(status);
  expect(r.body.error?.details).toEqual(details);
}

/** AC 2: Ari offers Ion Arc ×2 for Lightning Rush ×1. */
async function ac2(a: User, b: User, tradeId = tid()): Promise<string> {
  const r = await propose(a, { tradeId, friendUid: b.uid, sending: [line(ION, 'OGN-012', 2)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' });
  expect(r.status).toBe(200);
  return tradeId;
}

/** AC 5: Bea counters, asking for Ion Arc ×4: revision 2, awaiting Ari. */
async function ac5(a: User, b: User): Promise<string> {
  const id = await ac2(a, b);
  const r = await counter(b, { tradeId: id, expectedRevision: 1, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 4)], emptySide: 'none' });
  expect(r.status).toBe(200);
  return id;
}

beforeEach(async () => {
  await clearEmulators();
});

describe('TRADE-061 / TRADE-031 / TRADE-050 propose (AC 2)', () => {
  it('AC 2 / TRADE-054 / TRADE-055 / TRADE-068 revision 1 pending, partyNames, one full proposed entry, updatedAt; no collection document changes', async () => {
    const { a, b } = await example();
    const before = [await dump(a.uid), await dump(b.uid)];
    const id = await ac2(a, b);
    const t = await trade(id);
    expect(t).toMatchObject({
      schemaVersion: 1,
      parties: [a.uid, b.uid].sort(),
      partyNames: { [a.uid]: 'Ari', [b.uid]: 'Bea' },
      initiator: a.uid,
      proposer: a.uid,
      awaiting: b.uid,
      status: 'pending',
      cancelReason: null,
      revision: 1,
      sending: [line(ION, 'OGN-012', 2)],
      receiving: [line(RUSH, 'OGN-030', 1)],
      emptySide: 'none',
      closedAt: null,
      expireAt: null,
    });
    expect(t?.['history']).toHaveLength(1);
    // TRADE-055: { revision, by, action, at, sending, receiving, emptySide }, lines relative to `by`; `at` is a timestamp.
    expect(t?.['history'][0]).toEqual({
      revision: 1,
      by: a.uid,
      action: 'proposed',
      at: expect.any(Timestamp),
      sending: [line(ION, 'OGN-012', 2)],
      receiving: [line(RUSH, 'OGN-030', 1)],
      emptySide: 'none',
    });
    // TRADE-068: updatedAt is server time; an open trade has no closedAt / expireAt.
    expect(t?.['updatedAt']).toBeInstanceOf(Timestamp);
    expect(Math.abs(t?.['updatedAt'].toMillis() - Date.now())).toBeLessThan(60_000);
    expect([await dump(a.uid), await dump(b.uid)]).toEqual(before); // TRADE-035
  });

  it('TRADE-001 / TRADE-060 (8) a non-friend is refused with NOT_FRIENDS; SELF_TRADE; nothing is written', async () => {
    const a = await user('Ari');
    const c = await user('Cid');
    await seedAri(a.uid);
    const data = { tradeId: tid(), friendUid: c.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' };
    refused(await propose(a, data), 'FAILED_PRECONDITION', { reason: 'NOT_FRIENDS' });
    refused(await propose(a, { ...data, friendUid: a.uid }), 'INVALID_ARGUMENT', { reason: 'SELF_TRADE' });
    expect((await db().collection('trades').get()).size).toBe(0);
  });

  it('TRADE-003 / TRADE-060 (1), (2), (3) signed out: UNAUTHENTICATED; no username: NO_USERNAME; a bad id: BAD_LINE', async () => {
    const { a, b } = await example();
    const data = { tradeId: tid(), friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' };
    const anon = await call<TradeResult>('proposeTrade', data);
    expect(anon.body.error?.status).toBe('UNAUTHENTICATED');
    const c = await user();
    refused(await propose(c, data), 'FAILED_PRECONDITION', { reason: 'NO_USERNAME' });
    refused(await propose(a, { ...data, tradeId: 'short' }), 'INVALID_ARGUMENT', { reason: 'BAD_LINE' });
    refused(await propose(a, { ...data, sending: [{ cardKey: ION, copyKey: 'OGN-012', count: 0 }] }), 'INVALID_ARGUMENT', { reason: 'BAD_LINE' });
  });

  it('AC 3 / TRADE-080 / TRADE-081 Sending Ion Arc ×5 (one is in a locked deck): SENDING_UNAVAILABLE, available 4, no trade', async () => {
    const { a, b } = await example();
    const r = await propose(a, { tradeId: tid(), friendUid: b.uid, sending: [line(ION, 'OGN-012', 5)], receiving: [], emptySide: 'receiving' });
    refused(r, 'FAILED_PRECONDITION', { reason: 'SENDING_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 4 }] });
    expect((await db().collection('trades').get()).size).toBe(0);
  });

  it('TRADE-084 copies not migrated (no copiesMigratedAt): DATA_NOT_READY for the caller', async () => {
    const { a, b } = await example();
    await state(a.uid, 'folders').update({ copiesMigratedAt: null });
    const r = await propose(a, { tradeId: tid(), friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
    refused(r, 'FAILED_PRECONDITION', { reason: 'DATA_NOT_READY', whose: 'self' });
  });
});

describe('TRADE-014 / TRADE-034 one-sided trades go both ways (AC 4)', () => {
  it('AC 4 a gift (emptySide receiving) and a request (emptySide sending) are both proposed', async () => {
    const { a, b } = await example();
    const gift = tid();
    expect((await propose(a, { tradeId: gift, friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
    expect(await trade(gift)).toMatchObject({ emptySide: 'receiving', receiving: [], sending: [line(ION, 'OGN-012', 1)] });
    const ask = tid();
    expect((await propose(a, { tradeId: ask, friendUid: b.uid, sending: [], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'sending' })).status).toBe(200);
    expect(await trade(ask)).toMatchObject({ emptySide: 'sending', sending: [], receiving: [line(RUSH, 'OGN-030', 1)] });
  });

  it('AC 4 an unmarked empty side, a marked side with lines and both sides empty are refused', async () => {
    const { a, b } = await example();
    const base = { friendUid: b.uid };
    refused(await propose(a, { ...base, tradeId: tid(), sending: [], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' }), 'INVALID_ARGUMENT', { reason: 'SENDING_REQUIRED' });
    refused(await propose(a, { ...base, tradeId: tid(), sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'none' }), 'INVALID_ARGUMENT', { reason: 'RECEIVING_REQUIRED' });
    refused(
      await propose(a, { ...base, tradeId: tid(), sending: [line(ION, 'OGN-012', 1)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'receiving' }),
      'INVALID_ARGUMENT',
      { reason: 'SIDE_NOT_EMPTY' },
    );
    refused(await propose(a, { ...base, tradeId: tid(), sending: [], receiving: [], emptySide: 'sending' }), 'INVALID_ARGUMENT', { reason: 'EMPTY_TRADE' });
  });

  it('AC 4 / AC 7 a request accepted by the giver: Bea gives Lightning Rush ×1 and gets nothing', async () => {
    const { a, b } = await example();
    const id = tid();
    await propose(a, { tradeId: id, friendUid: b.uid, sending: [], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'sending' });
    expect((await accept(b, id, 1)).status).toBe(200);
    expect((await state(b.uid, 'collection').get()).get('cards')[RUSH]).toMatchObject({ q: 1, p: { 'OGN-030': 1 } });
    expect((await state(a.uid, 'collection').get()).get('cards')[RUSH]).toMatchObject({ q: 1, p: { 'OGN-030': 1 } });
  });
});

describe('TRADE-019 / TRADE-030 / TRADE-062 counters swap roles (AC 5)', () => {
  it('AC 5 / TRADE-055 / TRADE-068 / TRADE-054 Bea counters: revision 2, proposer b, awaiting a, history proposed + countered, updatedAt moves', async () => {
    const { a, b } = await example();
    const id = await ac2(a, b);
    const first = (await trade(id))?.['updatedAt'].toMillis();
    await db().collection('users').doc(b.uid).update({ username: 'Bea2' }); // TRADE-054: names as of the latest action
    expect((await counter(b, { tradeId: id, expectedRevision: 1, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 4)], emptySide: 'none' })).status).toBe(200);
    const t = await trade(id);
    expect(t?.['updatedAt'].toMillis()).toBeGreaterThanOrEqual(first);
    expect(t?.['history'][1]).toEqual({
      revision: 2,
      by: b.uid,
      action: 'countered',
      at: expect.any(Timestamp),
      sending: [line(RUSH, 'OGN-030', 1)],
      receiving: [line(ION, 'OGN-012', 4)],
      emptySide: 'none',
    });
    expect(t).toMatchObject({
      revision: 2,
      status: 'pending',
      proposer: b.uid,
      awaiting: a.uid,
      sending: [line(RUSH, 'OGN-030', 1)],
      receiving: [line(ION, 'OGN-012', 4)],
      emptySide: 'none',
    });
    expect(t?.['partyNames']).toEqual({ [a.uid]: 'Ari', [b.uid]: 'Bea2' });
    expect(t?.['history'].map((h: { action: string; by: string }) => [h.action, h.by])).toEqual([
      ['proposed', a.uid],
      ['countered', b.uid],
    ]);
  });

  it('AC 5 a counter equal to the swapped revision is NO_CHANGE and the trade stays at revision 1', async () => {
    const { a, b } = await example();
    const id = await ac2(a, b);
    const r = await counter(b, { tradeId: id, expectedRevision: 1, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 2)], emptySide: 'none' });
    refused(r, 'INVALID_ARGUMENT', { reason: 'NO_CHANGE' });
    expect((await trade(id))?.['revision']).toBe(1);
  });

  it('AC 5 countering a gift as a request: revision 2 sending [] and emptySide sending', async () => {
    const { a, b } = await example();
    const id = tid();
    await propose(a, { tradeId: id, friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
    const r = await counter(b, { tradeId: id, expectedRevision: 1, sending: [], receiving: [line(ION, 'OGN-012', 2)], emptySide: 'sending' });
    expect(r.status).toBe(200);
    expect(await trade(id)).toMatchObject({ revision: 2, proposer: b.uid, sending: [], receiving: [line(ION, 'OGN-012', 2)], emptySide: 'sending' });
  });

  it('TRADE-037 rounds go on: Ari counters back (revision 3) and Bea can counter again (revision 4)', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    expect((await counter(a, { tradeId: id, expectedRevision: 2, sending: [line(ION, 'OGN-012', 3)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' })).status).toBe(200);
    expect((await counter(b, { tradeId: id, expectedRevision: 3, sending: [line(RUSH, 'OGN-030', 2)], receiving: [line(ION, 'OGN-012', 3)], emptySide: 'none' })).status).toBe(200);
    expect(await trade(id)).toMatchObject({ revision: 4, proposer: b.uid, awaiting: a.uid });
  });

  it('TRADE-056 / AC 22 the newest 20 offers keep their lines after many rounds', async () => {
    const { a, b } = await example();
    const id = await ac2(a, b);
    const at = Timestamp.now();
    const history = Array.from({ length: 24 }, (_, i) => ({
      revision: i + 1,
      by: i % 2 ? b.uid : a.uid,
      action: i ? 'countered' : 'proposed',
      at,
      sending: i % 2 ? [line(RUSH, 'OGN-030', 1)] : [line(ION, 'OGN-012', 2)],
      receiving: i % 2 ? [line(ION, 'OGN-012', 2)] : [line(RUSH, 'OGN-030', 1)],
      emptySide: 'none',
    }));
    await db().collection('trades').doc(id).update({ revision: 24, history, proposer: b.uid, awaiting: a.uid, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 2)] });
    expect((await counter(a, { tradeId: id, expectedRevision: 24, sending: [line(ION, 'OGN-012', 1)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' })).status).toBe(200);
    const h = (await trade(id))?.['history'] as { revision: number; sending?: unknown; emptySide?: string }[];
    expect(h).toHaveLength(25);
    expect(h.filter((x) => x.sending).map((x) => x.revision)).toEqual(Array.from({ length: 20 }, (_, i) => i + 6));
    expect(h[0]).not.toHaveProperty('sending');
    expect(h[0].emptySide).toBe('none');
  });
});

describe('TRADE-060 / TRADE-032 turn and revision checks (AC 6)', () => {
  it('AC 6 NOT_YOUR_TURN, STALE_REVISION, NOT_PROPOSER, and NOT_FOUND for a stranger', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    refused(await accept(b, id, 2), 'FAILED_PRECONDITION', { reason: 'NOT_YOUR_TURN' });
    refused(await accept(a, id, 1), 'ABORTED', { reason: 'STALE_REVISION' });
    refused(await cancel(a, id, 2), 'FAILED_PRECONDITION', { reason: 'NOT_PROPOSER' });
    const c = await user('Cid');
    for (const r of [await accept(c, id, 2), await decline(c, id, 2), await cancel(c, id, 2)]) refused(r, 'NOT_FOUND', { reason: 'NOT_FOUND' });
    refused(await accept(a, 'X'.repeat(20), 1), 'NOT_FOUND', { reason: 'NOT_FOUND' });
  });
});

describe('TRADE-090…097 accept moves the copies atomically for both users (AC 7)', () => {
  it('AC 7 / TRADE-093 / TRADE-068 / TRADE-114 Ari accepts revision 2: both collections, Ari’s folders and Jinx Aggro, Bea’s wishlist, one stamp S, receipts', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    const kennenBefore = (await deckRef(a.uid, KENNEN).get()).data();
    const jinxBefore = (await deckRef(a.uid, JINX).get()).data()!;
    const r = await accept(a, id, 2);
    expect(r.status).toBe(200);
    const result = r.body.result!;
    expect(result).toMatchObject({ tradeId: id, revision: 2, status: 'accepted' });
    const S = result.receipt.stamp;
    expect(result.receipt).not.toHaveProperty('deltas');
    expect(result.receipt.decksShort).toEqual([{ deckId: JINX, deckName: 'Jinx Aggro', cardKey: ION, missing: 2 }]);
    expect(result.receipt.taken.map((t) => t.place)).toEqual([
      { kind: 'none' },
      { kind: 'folder', folderId: 'f_trade1' },
      { kind: 'folder', folderId: 'f_mainbd' },
      { kind: 'deck', deckId: JINX },
    ]);

    const aCol = (await state(a.uid, 'collection').get()).data()!;
    expect(aCol['cards'][ION]).toEqual({ q: 1, t: S, p: { 'OGN-012': 1 } });
    expect(aCol['cards'][RUSH]).toEqual({ q: 1, t: S, p: { 'OGN-030': 1 } });
    expect(aCol['updatedAt'].toMillis()).toBe(S);
    const aFol = (await state(a.uid, 'folders').get()).data()!;
    expect(aFol['placements'][`f_trade1|${ION}`]).toEqual({ c: {}, t: S });
    expect(aFol['placements'][`f_mainbd|${ION}`]).toEqual({ c: {}, t: S });
    expect(aFol['updatedAt'].toMillis()).toBe(S);
    expect(aFol['folders']['f_mainbd']['name']).toBe('Main binder'); // other fields untouched
    const jinx = (await deckRef(a.uid, JINX).get()).data()!;
    expect(jinx['copies']).toEqual({});
    expect(jinx['copiesUpdatedAt'].toMillis()).toBe(S);
    const { copies: _c, copiesUpdatedAt: _u, syncedAt: _s, ...jinxRest } = jinx;
    const { copies: _c0, syncedAt: _s0, ...jinxRestBefore } = jinxBefore;
    void [_c, _u, _s, _c0, _s0];
    expect(jinxRest).toEqual(jinxRestBefore); // TRADE-090: updatedAt, history, card lists unchanged
    expect((await deckRef(a.uid, KENNEN).get()).data()).toEqual(kennenBefore); // locked: not written

    const bCol = (await state(b.uid, 'collection').get()).data()!;
    expect(bCol['cards'][RUSH]).toEqual({ q: 1, t: S, p: { 'OGN-030': 1 } });
    expect(bCol['cards'][ION]).toEqual({ q: 4, t: S, p: { 'OGN-012': 4 } });
    const bWish = (await state(b.uid, 'wishlist').get()).data()!;
    expect(bWish['entries']['w_ionarc']).toEqual({ deleted: true, updatedAt: Timestamp.fromMillis(S) });
    expect(bWish['updatedAt'].toMillis()).toBe(S);
    expect((await state(b.uid, 'folders').get()).get('syncedAt').toMillis()).toBe(T0); // not written

    // TRADE-095: every written document has syncedAt = the commit's server time (one value).
    const synced = [aCol, aFol, jinx, bCol, bWish].map((d) => d['syncedAt'].toMillis());
    expect(new Set(synced).size).toBe(1);
    expect(synced[0]).toBeGreaterThan(T0);
    // TRADE-096 / TRADE-097.
    const t = await trade(id);
    expect(t).toMatchObject({ status: 'accepted', awaiting: null });
    expect(t?.['closedAt']).toBeInstanceOf(Timestamp);
    expect(t?.['expireAt'].toMillis() - t?.['closedAt'].toMillis()).toBeGreaterThan(364 * DAY);
    expect(t?.['history'].at(-1)).toMatchObject({ action: 'accepted', by: a.uid, revision: 2 });
    expect(t?.['updatedAt'].toMillis()).toBe(t?.['closedAt'].toMillis()); // TRADE-068
    for (const u of [a, b]) {
      const receipt = (await db().collection('users').doc(u.uid).collection('tradeReceipts').doc(id).get()).data();
      expect(receipt).toMatchObject({ schemaVersion: 1, tradeId: id, revision: 2, stamp: S });
      expect(receipt?.['syncedAt'].toMillis()).toBe(synced[0]);
    }
    const bReceipt = (await db().collection('users').doc(b.uid).collection('tradeReceipts').doc(id).get()).data();
    expect(bReceipt?.['deltas']['cards'][ION]).toEqual({ q: 4, p: { 'OGN-012': 4 } });
    expect(bReceipt?.['wishlistRemoved']).toBe(1);
    // TRADE-114: each receipt holds its owner's places only; Ari's folders and decks never reach Bea.
    for (const ariPlace of ['f_trade1', 'f_mainbd', JINX, 'Jinx Aggro']) expect(JSON.stringify(bReceipt)).not.toContain(ariPlace);
  });

  describe('AC 38 / TRADE-094 old and new ids of one printing (CARD-088, H-1770, H-1851)', () => {
    // A card of the bundled snapshot: the server knows the card from there and the ids from `prices/standins`.
    const FURY = 'fury rune';
    const [OLD, NEW] = ['SFD-R01', 'SFD-R09'];
    const standIns = (over: DocumentData = {}): DocumentData => ({
      schemaVersion: 1,
      enabled: true,
      s: { [NEW]: { set: 'SFD', number: 'R09', name: 'Fury Rune (R09)', cardKey: FURY, id: 900033, f: 1 } },
      was: { [OLD]: NEW },
      promo: [],
      ...over,
    });
    /** Ari gives Bea 1 Fury Rune under the new id. Bea has a tagged printing under the old id and a wish. */
    async function give(list: DocumentData | null, wish: DocumentData): Promise<DocumentData | undefined> {
      const { a, b } = await example();
      if (list) await db().doc('prices/standins').set(list);
      await state(a.uid, 'collection').update(new FieldPath('cards', FURY), { q: 1, t: T0, p: { [NEW]: 1 } });
      await state(b.uid, 'tags').set({
        ...meta(),
        tags: { t_coll01: { label: 'Collector', key: 'collector', colour: null, excludeFromDecks: true, createdAt: ts(T0), updatedAt: ts(T0) } },
        assignments: { [`p:${OLD}`]: { a: ['t_coll01'], updatedAt: ts(T0) } },
      });
      await deckRef(b.uid, JINX).set({ ...deckDoc('Fury', 0, 0), main: [{ cardKey: FURY, name: FURY, qty: 2 }], copies: {} });
      await state(b.uid, 'wishlist').set({ ...meta(), entries: { w_fury01: { cardKey: FURY, want: 2, createdAt: ts(T0), updatedAt: ts(T0), ...wish } } });
      const tradeId = tid();
      const p = await propose(a, { tradeId, friendUid: b.uid, sending: [line(FURY, NEW, 1)], receiving: [], emptySide: 'receiving' });
      expect(p.status).toBe(200);
      expect((await accept(b, tradeId, 1)).status).toBe(200);
      expect((await state(b.uid, 'collection').get()).data()!['cards'][FURY]).toMatchObject({ q: 1, p: { [NEW]: 1 } });
      return (await state(b.uid, 'wishlist').get()).data()!['entries']['w_fury01'];
    }
    const SPECIFIC = { printingId: OLD, anyPrinting: false, fromDecks: {} };
    const LINKED = { printingId: 'OGN-007/298', anyPrinting: true, fromDecks: { [JINX]: 2 } };

    it('TRADE-094 WISH-071: a copy under the new id counts for a wish on the old id', async () => {
      expect(await give(standIns(), SPECIFIC)).toMatchObject({ want: 1 });
    });
    it('TRADE-094 COLL-020: an exclude tag on the old id counts for a copy under the new id', async () => {
      expect(await give(standIns(), LINKED)).toMatchObject({ want: 2 });
    });
    it('TRADE-094: with no list the trade goes through and each id stands for itself', async () => {
      expect(await give(null, SPECIFIC)).toMatchObject({ want: 2 });
    });
    it('TRADE-094: the same with a list this version can’t use', async () => {
      expect(await give(standIns({ schemaVersion: 99 }), LINKED)).toMatchObject({ want: 1 });
    });

    it('TRADE-091 TRADE-092 TRADE-104: a foil copy under a stand-in id in an unlocked deck moves with its mark and its id; the giver\'s copy under the old id stays', async () => {
      const { a, b } = await example();
      await db().doc('prices/standins').set(standIns());
      const foil = { [NEW]: { f: 1 } };
      // The old id's copy is in Card Inbox, the foil stand-in in the deck.
      await state(a.uid, 'collection').update(new FieldPath('cards', FURY), { q: 2, t: T0, p: { [OLD]: 1, [NEW]: 1 }, m: foil });
      await deckRef(a.uid, JINX).set({ ...deckDoc('Fury', 0, 0), main: [{ cardKey: FURY, name: FURY, qty: 1 }], copies: { [FURY]: { [NEW]: 1 } }, copyMarks: { [FURY]: foil } });
      const id = tid();
      expect((await propose(a, { tradeId: id, friendUid: b.uid, sending: [line(FURY, NEW, 1)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
      expect((await accept(b, id, 1)).status).toBe(200);

      const ari = (await state(a.uid, 'collection').get()).get('cards')[FURY];
      expect({ q: ari.q, p: ari.p, m: ari.m }).toEqual({ q: 1, p: { [OLD]: 1 }, m: undefined });
      const jinx = (await deckRef(a.uid, JINX).get()).data()!;
      expect(jinx['copies']).toEqual({});
      expect('copyMarks' in jinx).toBe(false);
      const bea = (await state(b.uid, 'collection').get()).get('cards')[FURY];
      expect({ q: bea.q, p: bea.p, m: bea.m }).toEqual({ q: 1, p: { [NEW]: 1 }, m: foil });
      const receipt = (await db().collection('users').doc(a.uid).collection('tradeReceipts').doc(id).get()).data()!;
      expect(receipt['taken']).toEqual([{ place: { kind: 'deck', deckId: JINX }, cardKey: FURY, copyKey: NEW, count: 1 }]);
      expect(receipt['deltas'].deckMarks).toEqual({ [JINX]: { [FURY]: { [NEW]: { f: -1 } } } });
    });
  });

  it('AC 17 / TRADE-063 an accept retried after success returns the same result and writes nothing again', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    const first = await accept(a, id, 2);
    const after = [await dump(a.uid), await dump(b.uid), await trade(id)];
    const again = await accept(a, id, 2);
    expect(again.status).toBe(200);
    expect(again.body.result?.receipt.stamp).toBe(first.body.result?.receipt.stamp);
    expect(again.body.result?.receipt.taken).toEqual(first.body.result?.receipt.taken);
    expect([await dump(a.uid), await dump(b.uid), await trade(id)]).toEqual(after);
  });
});

describe('SPEC-019 0.1.15 AC 27: a traded copy keeps its marks (TRADE-091, TRADE-092, TRADE-104; SPEC-003 IMP-083; H-1168)', () => {
  it('AC 27 / SYNC-175 (a): Ari gives Fury Rune OGN-007a/298 ×2 of 3 (2 foil): Ari keeps 1 foil, Bea gets 2 with 1 foil; the receipts carry the m delta', async () => {
    const FURY = 'fury rune';
    const P = 'OGN-007a/298';
    const { a, b } = await example();
    await state(a.uid, 'collection').update(new FieldPath('cards', FURY), { q: 3, t: T0, p: { [P]: 3 }, m: { [P]: { f: 2 } } });
    const id = tid();
    expect((await propose(a, { tradeId: id, friendUid: b.uid, sending: [line(FURY, P, 2)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
    expect((await accept(b, id, 1)).status).toBe(200);
    const ari = (await state(a.uid, 'collection').get()).get('cards')[FURY];
    const bea = (await state(b.uid, 'collection').get()).get('cards')[FURY];
    expect({ q: ari.q, p: ari.p, m: ari.m }).toEqual({ q: 1, p: { [P]: 1 }, m: { [P]: { f: 1 } } });
    expect({ q: bea.q, p: bea.p, m: bea.m }).toEqual({ q: 2, p: { [P]: 2 }, m: { [P]: { f: 1 } } });
    const receipt = async (uid: string) => (await db().collection('users').doc(uid).collection('tradeReceipts').doc(id).get()).get('deltas').cards[FURY];
    expect((await receipt(a.uid)).m).toEqual({ [P]: { f: -1 } });
    expect((await receipt(b.uid)).m).toEqual({ [P]: { f: 1 } });
    // An unmarked card still carries no m (Ion Arc and Lightning Rush unchanged in shape).
    expect((await state(a.uid, 'collection').get()).get('cards')[ION].m).toBeUndefined();
  });
});

describe('SPEC-019 0.1.22 AC 28: marks per place in a trade (TRADE-090, TRADE-091, TRADE-092, TRADE-104; SPEC-015 COPY-108; H-1521)', () => {
  const receiptOf = async (uid: string, id: string) => (await db().collection('users').doc(uid).collection('tradeReceipts').doc(id).get()).data()!;

  it('AC 28 / TRADE-091: Card Inbox first (its foil copy), then Trade binder unmarked first; the binder keeps 1 with m f 1; marks travel; receipts carry the card m and placement deltas', async () => {
    const { a, b } = await example();
    // Ion Arc OGN-012 ×3, 2 foil: Card Inbox 1 foil; Trade binder (not used for decks) 1 unmarked + 1 foil.
    await state(a.uid, 'collection').update(new FieldPath('cards', ION), { q: 3, t: T0, p: { 'OGN-012': 3 }, m: { 'OGN-012': { f: 2 } } });
    await state(a.uid, 'folders').update(
      new FieldPath('placements', `f_mainbd|${ION}`),
      FieldValue.delete(),
      new FieldPath('placements', `f_trade1|${ION}`),
      { c: { 'OGN-012': 2 }, t: T0, m: { 'OGN-012': { f: 1 } } },
    );
    await deckRef(a.uid, JINX).delete();
    await deckRef(a.uid, KENNEN).delete();
    const id = tid();
    expect((await propose(a, { tradeId: id, friendUid: b.uid, sending: [line(ION, 'OGN-012', 2)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
    expect((await accept(b, id, 1)).status).toBe(200);

    const ari = (await state(a.uid, 'collection').get()).get('cards')[ION];
    expect({ q: ari.q, p: ari.p, m: ari.m }).toEqual({ q: 1, p: { 'OGN-012': 1 }, m: { 'OGN-012': { f: 1 } } });
    const placement = (await state(a.uid, 'folders').get()).get('placements')[`f_trade1|${ION}`];
    expect({ c: placement.c, m: placement.m }).toEqual({ c: { 'OGN-012': 1 }, m: { 'OGN-012': { f: 1 } } });
    const bea = (await state(b.uid, 'collection').get()).get('cards')[ION];
    expect({ q: bea.q, p: bea.p, m: bea.m }).toEqual({ q: 2, p: { 'OGN-012': 2 }, m: { 'OGN-012': { f: 1 } } });
    // TRADE-092: Bea's copies land in Card Inbox; no placement is written.
    expect((await state(b.uid, 'folders').get()).get('placements')).toEqual({});

    const ra = await receiptOf(a.uid, id);
    expect(ra['taken']).toEqual([
      { place: { kind: 'none' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
      { place: { kind: 'folder', folderId: 'f_trade1' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
    ]);
    expect(ra['deltas'].cards[ION].m).toEqual({ 'OGN-012': { f: -1 } });
    expect(ra['deltas'].placements).toEqual({ [`f_trade1|${ION}`]: { 'OGN-012': -1 } });
    expect(ra['deltas'].placementMarks).toBeUndefined(); // the binder's marks did not change
    expect((await receiptOf(b.uid, id))['deltas'].cards[ION].m).toEqual({ 'OGN-012': { f: 1 } });
  });

  it('AC 28 / TRADE-090 / TRADE-095: a deck that loses copies writes copies and copyMarks together; copyMarks is deleted when no marked copy is left', async () => {
    const { a, b } = await example();
    await state(a.uid, 'collection').update(new FieldPath('cards', ION), { q: 2, t: T0, p: { 'OGN-012': 2 }, m: { 'OGN-012': { f: 1 } } });
    await state(a.uid, 'folders').update(new FieldPath('placements', `f_mainbd|${ION}`), FieldValue.delete(), new FieldPath('placements', `f_trade1|${ION}`), FieldValue.delete());
    await deckRef(a.uid, KENNEN).delete();
    await deckRef(a.uid, JINX).set({ ...deckDoc('Jinx Aggro', 2, 2), copyMarks: { [ION]: { 'OGN-012': { f: 1 } } } });

    // First trade: Jinx Aggro gives its unmarked copy first; its foil copy stays marked.
    const one = tid();
    expect((await propose(a, { tradeId: one, friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
    expect((await accept(b, one, 1)).status).toBe(200);
    let jinx = (await deckRef(a.uid, JINX).get()).data()!;
    expect(jinx['copies']).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(jinx['copyMarks']).toEqual({ [ION]: { 'OGN-012': { f: 1 } } });
    expect(jinx['notes']).toBe('keep me');
    expect((await receiptOf(a.uid, one))['deltas'].deckMarks).toBeUndefined();
    expect((await state(b.uid, 'collection').get()).get('cards')[ION].m).toBeUndefined(); // an unmarked copy arrives unmarked

    // Second trade: the foil copy leaves; copyMarks is a field delete.
    const two = tid();
    expect((await propose(a, { tradeId: two, friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
    expect((await accept(b, two, 1)).status).toBe(200);
    jinx = (await deckRef(a.uid, JINX).get()).data()!;
    expect(jinx['copies']).toEqual({});
    expect('copyMarks' in jinx).toBe(false);
    expect((await receiptOf(a.uid, two))['deltas'].deckMarks).toEqual({ [JINX]: { [ION]: { 'OGN-012': { f: -1 } } } });
    const bea = (await state(b.uid, 'collection').get()).get('cards')[ION];
    expect({ q: bea.q, m: bea.m }).toEqual({ q: 2, m: { 'OGN-012': { f: 1 } } });
  });
});

describe('SPEC-019 ACs 29, 30: receipt mark deltas, marks that can\'t be true (TRADE-084, TRADE-090, TRADE-104; H-1543, H-1559)', () => {
  const BINDER = `f_mainbd|${ION}`;
  const deltasOf = async (uid: string, id: string) => (await db().collection('users').doc(uid).collection('tradeReceipts').doc(id).get()).get('deltas');
  const give = async (a: User, b: User, count: number): Promise<string> => {
    const id = tid();
    expect((await propose(a, { tradeId: id, friendUid: b.uid, sending: [line(ION, 'OGN-012', count)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
    return id;
  };

  it('AC 29 acceptTrade: receipt carries placementMarks and deckMarks', async () => {
    const { a, b } = await example();
    // Ion Arc ×2, both foil: 1 in Main binder, 1 in Jinx Aggro.
    await state(a.uid, 'collection').update(new FieldPath('cards', ION), { q: 2, t: T0, p: { 'OGN-012': 2 }, m: { 'OGN-012': { f: 2 } } });
    await state(a.uid, 'folders').update(
      new FieldPath('placements', BINDER),
      { c: { 'OGN-012': 1 }, t: T0, m: { 'OGN-012': { f: 1 } } },
      new FieldPath('placements', `f_trade1|${ION}`),
      FieldValue.delete(),
    );
    await deckRef(a.uid, KENNEN).delete();
    await deckRef(a.uid, JINX).update({ copyMarks: { [ION]: { 'OGN-012': { f: 1 } } } });
    // The folder copy first (TRADE-090): only the placement's marks change.
    const one = await give(a, b, 1);
    expect((await accept(b, one, 1)).status).toBe(200);
    expect((await deltasOf(a.uid, one)).placementMarks).toEqual({ [BINDER]: { 'OGN-012': { f: -1 } } });
    expect((await deltasOf(a.uid, one)).deckMarks).toBeUndefined();
    // Then the deck's copy: only the deck's marks change.
    const two = await give(a, b, 1);
    expect((await accept(b, two, 1)).status).toBe(200);
    expect((await deltasOf(a.uid, two)).deckMarks).toEqual({ [JINX]: { [ION]: { 'OGN-012': { f: -1 } } } });
    expect((await deltasOf(a.uid, two)).placementMarks).toBeUndefined();
  });

  it('AC 29 acceptTrade: receipt without marks omits placementMarks and deckMarks', async () => {
    const { a, b } = await example();
    const id = await give(a, b, 3); // Card Inbox, Main binder and Trade binder or Jinx Aggro, nothing marked
    expect((await accept(b, id, 1)).status).toBe(200);
    for (const uid of [a.uid, b.uid]) {
      const deltas = await deltasOf(uid, id);
      expect(deltas.cards[ION]).toBeDefined();
      expect('placementMarks' in deltas).toBe(false);
      expect('deckMarks' in deltas).toBe(false);
    }
  });

  it('AC 29 acceptTrade: placement with invalid m counts as unmarked', async () => {
    const { a, b } = await example();
    // Only Main binder holds copies: 2, with an m of 3 foil (more than its copies, SYNC-020).
    await state(a.uid, 'collection').update(new FieldPath('cards', ION), { q: 2, t: T0, p: { 'OGN-012': 2 } });
    await state(a.uid, 'folders').update(
      new FieldPath('placements', BINDER),
      { c: { 'OGN-012': 2 }, t: T0, m: { 'OGN-012': { f: 3 } } },
      new FieldPath('placements', `f_trade1|${ION}`),
      FieldValue.delete(),
    );
    await deckRef(a.uid, JINX).delete();
    await deckRef(a.uid, KENNEN).delete();
    const id = await give(a, b, 1);
    expect((await accept(b, id, 1)).status).toBe(200);
    const left = (await state(a.uid, 'folders').get()).get('placements')[BINDER];
    expect(left.c).toEqual({ 'OGN-012': 1 });
    expect(left.m).toBeUndefined();
    expect((await deltasOf(a.uid, id)).placementMarks).toBeUndefined();
    expect((await state(b.uid, 'collection').get()).get('cards')[ION].m).toBeUndefined();
  });

  // AC 30 (v0.1.24, H-1556, H-1559): marks that can't be true are ignored per copy key; the copies stay tradable.
  it('AC 30 acceptTrade: deck with invalid copyMarks stays available', async () => {
    const { a, b } = await example();
    const four = await give(a, b, 4); // Card Inbox 1, Main binder 1, Trade binder 1, Jinx Aggro 1 (Kennen Tempo is locked)
    await deckRef(a.uid, JINX).update({ copyMarks: { [ION]: { 'OGN-012': { f: 2 } } } }); // it holds 1 (SYNC-018 (h))
    expect((await accept(b, four, 1)).status).toBe(200);
    expect((await state(b.uid, 'collection').get()).get('cards')[ION].q).toBe(4);
    const jinx = (await deckRef(a.uid, JINX).get()).data()!;
    expect(jinx['copies']).toEqual({});
    expect('copyMarks' in jinx).toBe(false);
    expect((await deltasOf(a.uid, four)).deckMarks).toBeUndefined();
  });

  it('AC 30 acceptTrade: card with invalid m stays owned', async () => {
    const { a, b } = await example();
    await state(a.uid, 'collection').update(new FieldPath('cards', ION), { q: 5, t: T0, p: { 'OGN-012': 5 }, m: { 'OGN-012': { f: 9 } } });
    const id = await give(a, b, 1);
    expect((await accept(b, id, 1)).status).toBe(200);
    const ari = (await state(a.uid, 'collection').get()).get('cards')[ION];
    expect({ q: ari.q, p: ari.p, m: ari.m }).toEqual({ q: 4, p: { 'OGN-012': 4 }, m: undefined });
    expect((await state(b.uid, 'collection').get()).get('cards')[ION].m).toBeUndefined();
    expect((await deltasOf(a.uid, id)).cards[ION].m).toBeUndefined();
  });

  it('AC 30 acceptTrade: writes cleaned marks only on what it changes', async () => {
    const { a, b } = await example();
    const OTHER = `f_mainbd|${RUSH}`;
    // He owns 2, both in Jinx Aggro (f 3 of 2), the card says f 5 of 2; a placement of another card is wrong too.
    const bad = { c: { 'OGN-030': 1 }, t: T0, m: { 'OGN-030': { f: 4 } } };
    await state(a.uid, 'collection').update(
      new FieldPath('cards', ION), { q: 2, t: T0, p: { 'OGN-012': 2 }, m: { 'OGN-012': { f: 5 } } },
      new FieldPath('cards', RUSH), { q: 1, t: T0, p: { 'OGN-030': 1 } },
    );
    await state(a.uid, 'folders').update(
      new FieldPath('placements', BINDER), FieldValue.delete(),
      new FieldPath('placements', `f_trade1|${ION}`), FieldValue.delete(),
      new FieldPath('placements', OTHER), bad,
    );
    await deckRef(a.uid, KENNEN).delete();
    await deckRef(a.uid, JINX).set({ ...deckDoc('Jinx Aggro', 2, 2), copyMarks: { [ION]: { 'OGN-012': { f: 3 } } } });
    const foldersBefore = (await state(a.uid, 'folders').get()).data();
    const id = await give(a, b, 1);
    expect((await accept(b, id, 1)).status).toBe(200);
    const ari = (await state(a.uid, 'collection').get()).get('cards')[ION];
    expect({ q: ari.q, p: ari.p, m: ari.m }).toEqual({ q: 1, p: { 'OGN-012': 1 }, m: undefined });
    const jinx = (await deckRef(a.uid, JINX).get()).data()!;
    expect(jinx['copies']).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect('copyMarks' in jinx).toBe(false);
    expect((await state(b.uid, 'collection').get()).get('cards')[ION].m).toBeUndefined();
    expect((await state(a.uid, 'folders').get()).data()).toEqual(foldersBefore); // not written: the owner's app cleans it
    for (const uid of [a.uid, b.uid]) {
      const deltas = await deltasOf(uid, id);
      expect(deltas.cards[ION].m).toBeUndefined();
      expect('placementMarks' in deltas || 'deckMarks' in deltas).toBe(false);
    }
  });

  it('AC 30 acceptTrade: a deck keeps its good marks when another copy key has bad ones', async () => {
    const { a, b } = await example();
    await state(a.uid, 'collection').update(new FieldPath('cards', ION), { q: 3, t: T0, p: { 'OGN-012': 2, 'OGN-012b': 1 }, m: { 'OGN-012b': { p: 1 } } });
    await state(a.uid, 'folders').update(new FieldPath('placements', BINDER), FieldValue.delete(), new FieldPath('placements', `f_trade1|${ION}`), FieldValue.delete());
    await deckRef(a.uid, KENNEN).delete();
    await deckRef(a.uid, JINX).set({
      ...deckDoc('Jinx Aggro', 3, 0),
      copies: { [ION]: { 'OGN-012': 2, 'OGN-012b': 1 } },
      copyMarks: { [ION]: { 'OGN-012': { f: 3 }, 'OGN-012b': { p: 1 } } },
    });
    const id = await give(a, b, 1);
    expect((await accept(b, id, 1)).status).toBe(200);
    const jinx = (await deckRef(a.uid, JINX).get()).data()!;
    expect(jinx['copies']).toEqual({ [ION]: { 'OGN-012': 1, 'OGN-012b': 1 } });
    expect(jinx['copyMarks']).toEqual({ [ION]: { 'OGN-012b': { p: 1 } } });
  });
});

describe('H-1615: a giver still in the 0.0.8 mark shape (TRADE-090, TRADE-091, TRADE-092, TRADE-104; SPEC-015 COPY-108, COPY-109; SPEC-010 SYNC-189, SYNC-190)', () => {
  // Validation H-1539 run 2b: Ion Arc ×10 marked f 5, p 1, fp 4 on the card; Main binder 3, Trade binder 2, Jinx Aggro 3,
  // Card Inbox 2. Ari gives 9. The 0.0.8 acceptTrade (fa55a9a6) and HEAD's on converted data: Bea 9 [f5 p1 fp3], Ari 1 [fp1].
  const MAIN = `f_mainbd|${ION}`;
  const TRADE = `f_trade1|${ION}`;
  const receiptOf = async (uid: string, id: string) => (await db().collection('users').doc(uid).collection('tradeReceipts').doc(id).get()).data()!;
  const sum = (m: Record<string, number> | undefined) => (m?.['f'] ?? 0) + (m?.['p'] ?? 0) + (m?.['fp'] ?? 0);

  async function seed(a: User, cardMarks: Record<string, number>, placed?: { main?: object; trade?: object; deck?: object }): Promise<void> {
    await state(a.uid, 'collection').update(new FieldPath('cards', ION), { q: 10, t: T0, p: { 'OGN-012': 10 }, m: { 'OGN-012': cardMarks } });
    const pl = (n: number, m?: object) => ({ c: { 'OGN-012': n }, t: T0, ...(m ? { m: { 'OGN-012': m } } : {}) });
    await state(a.uid, 'folders').update(new FieldPath('placements', MAIN), pl(3, placed?.main), new FieldPath('placements', TRADE), pl(2, placed?.trade));
    await deckRef(a.uid, KENNEN).delete();
    await deckRef(a.uid, JINX).set({ ...deckDoc('Jinx Aggro', 3, 3), ...(placed?.deck ? { copyMarks: { [ION]: { 'OGN-012': placed.deck } } } : {}) });
  }

  async function give9(a: User, b: User): Promise<string> {
    const id = tid();
    expect((await propose(a, { tradeId: id, friendUid: b.uid, sending: [line(ION, 'OGN-012', 9)], receiving: [], emptySide: 'receiving' })).status).toBe(200);
    expect((await accept(b, id, 1)).status).toBe(200);
    return id;
  }

  /** TRADE-090 (H-1615): no card, placement or deck the trade wrote holds more marks than copies of a copy key. */
  async function noOverflow(uid: string): Promise<void> {
    for (const card of Object.values((await state(uid, 'collection').get()).get('cards') as Record<string, { q: number; p: Record<string, number>; m?: Record<string, Record<string, number>> }>)) {
      const u = card.q - Object.values(card.p).reduce((s, n) => s + n, 0);
      for (const [ck, m] of Object.entries(card.m ?? {})) expect(sum(m)).toBeLessThanOrEqual(ck === 'u' ? u : card.p[ck] ?? 0);
    }
    const placements = ((await state(uid, 'folders').get()).get('placements') ?? {}) as Record<string, { c: Record<string, number>; m?: Record<string, Record<string, number>> }>;
    for (const p of Object.values(placements)) for (const [ck, m] of Object.entries(p.m ?? {})) expect(sum(m)).toBeLessThanOrEqual(p.c[ck] ?? 0);
    for (const d of (await db().collection('users').doc(uid).collection('decks').get()).docs) {
      const copies = (d.get('copies') ?? {}) as Record<string, Record<string, number>>;
      const marks = (d.get('copyMarks') ?? {}) as Record<string, Record<string, Record<string, number>>>;
      for (const [k, byKey] of Object.entries(marks)) for (const [ck, m] of Object.entries(byKey)) expect(sum(m)).toBeLessThanOrEqual(copies[k]?.[ck] ?? 0);
    }
  }

  async function expect2b(a: User, b: User, id: string, deckMarks: unknown): Promise<void> {
    const ari = (await state(a.uid, 'collection').get()).get('cards')[ION];
    expect({ q: ari.q, p: ari.p, m: ari.m }).toEqual({ q: 1, p: { 'OGN-012': 1 }, m: { 'OGN-012': { fp: 1 } } });
    const bea = (await state(b.uid, 'collection').get()).get('cards')[ION];
    expect({ q: bea.q, p: bea.p, m: bea.m }).toEqual({ q: 9, p: { 'OGN-012': 9 }, m: { 'OGN-012': { f: 5, p: 1, fp: 3 } } });
    const jinx = (await deckRef(a.uid, JINX).get()).data()!;
    expect(jinx['copies']).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(jinx['copyMarks']).toEqual(deckMarks);
    const placements = (await state(a.uid, 'folders').get()).get('placements');
    expect([placements[MAIN].c, placements[MAIN].m, placements[TRADE].c, placements[TRADE].m]).toEqual([{}, undefined, {}, undefined]);
    expect((await receiptOf(a.uid, id))['deltas'].cards[ION].m).toEqual({ 'OGN-012': { f: -5, p: -1, fp: -3 } });
    expect((await receiptOf(b.uid, id))['deltas'].cards[ION].m).toEqual({ 'OGN-012': { f: 5, p: 1, fp: 3 } });
    await noOverflow(a.uid);
    await noOverflow(b.uid);
  }

  it('H-1615 / TRADE-091 / TRADE-092 / COPY-109: an unconverted giver (card m f5 p1 fp4, no place marks) gives 9 as with fa55a9a6: Bea 9 [f5 p1 fp3], Ari 1 [fp1], no card holds more marks than copies', async () => {
    const { a, b } = await example();
    await seed(a, { f: 5, p: 1, fp: 4 });
    const id = await give9(a, b);
    // No place mark is written (the owner's app places Ari's last fp copy in the deck, COPY-109).
    await expect2b(a, b, id, undefined);
    const deltas = (await receiptOf(a.uid, id))['deltas'];
    expect('placementMarks' in deltas || 'deckMarks' in deltas).toBe(false);
  });

  it('H-1615 / TRADE-091 (fa55a9a6 rule): an unconverted giver (card m f5 p1 fp2) gives its 2 unmarked copies first, wherever they are, then f, p, fp: Bea 9 [f5 p1 fp1], Ari 1 [fp1]', async () => {
    const { a, b } = await example();
    await seed(a, { f: 5, p: 1, fp: 2 }); // 2 unmarked of 10, Card Inbox holds 2 (fewer than the 8 marked)
    await give9(a, b);
    const ari = (await state(a.uid, 'collection').get()).get('cards')[ION];
    expect({ q: ari.q, m: ari.m }).toEqual({ q: 1, m: { 'OGN-012': { fp: 1 } } });
    const bea = (await state(b.uid, 'collection').get()).get('cards')[ION];
    expect({ q: bea.q, m: bea.m }).toEqual({ q: 9, m: { 'OGN-012': { f: 5, p: 1, fp: 1 } } });
    await noOverflow(a.uid);
    await noOverflow(b.uid);
  });

  it('H-1615 / COPY-109 / SYNC-189: the converted giver (the places hold the marks the new app placed) gives the same result', async () => {
    const { a, b } = await example();
    await seed(a, { f: 5, p: 1, fp: 4 }, { main: { f: 3 }, trade: { f: 2 }, deck: { p: 1, fp: 2 } });
    const id = await give9(a, b);
    await expect2b(a, b, id, { [ION]: { 'OGN-012': { fp: 1 } } });
    // TRADE-104: only what the trade took from each place.
    const deltas = (await receiptOf(a.uid, id))['deltas'];
    expect(deltas.placementMarks).toEqual({ [MAIN]: { 'OGN-012': { f: -3 } }, [TRADE]: { 'OGN-012': { f: -2 } } });
    expect(deltas.deckMarks).toEqual({ [JINX]: { [ION]: { 'OGN-012': { p: -1, fp: -1 } } } });
  });

  it('H-1615 / COPY-109 / SYNC-190: half-placed marks (an older app rewrote both binders without m after the conversion) are placed again first: the 2b result, no overflow', async () => {
    const { a, b } = await example();
    await seed(a, { f: 5, p: 1, fp: 4 }, { deck: { p: 1, fp: 2 } });
    const id = await give9(a, b);
    await expect2b(a, b, id, { [ION]: { 'OGN-012': { fp: 1 } } });
  });

  it('H-1615 / COPY-109 step 1 / SYNC-190: places marked beyond the card (an older client lowered the card to f 2) become unmarked first (Main binder f 3 → f 1), the deck keeps its foil: Bea 9 [f1], Ari 1 [f1], no overflow', async () => {
    const { a, b } = await example();
    await seed(a, { f: 2 }, { main: { f: 3 }, deck: { f: 1 } });
    await give9(a, b);
    const ari = (await state(a.uid, 'collection').get()).get('cards')[ION];
    expect({ q: ari.q, m: ari.m }).toEqual({ q: 1, m: { 'OGN-012': { f: 1 } } });
    const bea = (await state(b.uid, 'collection').get()).get('cards')[ION];
    expect({ q: bea.q, m: bea.m }).toEqual({ q: 9, m: { 'OGN-012': { f: 1 } } });
    expect((await deckRef(a.uid, JINX).get()).get('copyMarks')).toEqual({ [ION]: { 'OGN-012': { f: 1 } } });
    await noOverflow(a.uid);
    await noOverflow(b.uid);
  });
});

describe('TRADE-093 removals before additions', () => {
  it('TRADE-093 copies received in a trade cannot be sent in the same trade: Bea owns 0 Ion Arc, sends ×1 and receives ×1, ACCEPT_UNAVAILABLE, nothing changes', async () => {
    const { a, b } = await example();
    // Bea owned 1 Ion Arc when Ari proposed Ion Arc ×1 for Ion Arc ×1, then let it go before accepting.
    await state(b.uid, 'collection').update({ [`cards.${ION}`]: { q: 1, t: T0, p: { 'OGN-012': 1 } } });
    const id = tid();
    expect((await propose(a, { tradeId: id, friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [line(ION, 'OGN-012', 1)], emptySide: 'none' })).status).toBe(200);
    await state(b.uid, 'collection').update({ [`cards.${ION}`]: { q: 0, t: T0 + 1, p: {} } });
    const before = [await dump(a.uid), await dump(b.uid), await trade(id)];
    refused(await accept(b, id, 1), 'FAILED_PRECONDITION', {
      reason: 'ACCEPT_UNAVAILABLE',
      lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 0 }],
    });
    expect([await dump(a.uid), await dump(b.uid), await trade(id)]).toEqual(before);
    expect(await trade(id)).toMatchObject({ status: 'pending', revision: 1, awaiting: b.uid });
  });
});

describe('TRADE-099 a failed accept changes nothing (AC 8)', () => {
  it('AC 8 a missing copy (Ari deleted 1 Ion Arc from Card Inbox): ACCEPT_UNAVAILABLE, every document unchanged, still pending', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    await state(a.uid, 'collection').update({ [`cards.${ION}`]: { q: 4, t: T0 + 1, p: { 'OGN-012': 4 } } });
    const before = [await dump(a.uid), await dump(b.uid), await trade(id)];
    const r = await accept(a, id, 2);
    refused(r, 'FAILED_PRECONDITION', { reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 3 }] });
    expect([await dump(a.uid), await dump(b.uid), await trade(id)]).toEqual(before);
    expect(await trade(id)).toMatchObject({ status: 'pending', revision: 2, awaiting: a.uid });
  });

  it('TRADE-080 / TRADE-099 a copy now in a locked deck (Jinx Aggro locked after the counter) fails cleanly', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    await state(a.uid, 'locks').update({ [`locks.d|${JINX}`]: { lockedAt: ts(T0 + 3 * DAY), updatedAt: ts(T0 + 3 * DAY) } });
    const before = [await dump(a.uid), await dump(b.uid)];
    refused(await accept(a, id, 2), 'FAILED_PRECONDITION', {
      reason: 'ACCEPT_UNAVAILABLE',
      lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 3 }],
    });
    expect([await dump(a.uid), await dump(b.uid)]).toEqual(before);
  });

  it('AC 8 the friend’s missing copies are listed without counts', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    await state(b.uid, 'collection').update({ [`cards.${RUSH}`]: { q: 0, t: T0 + 1, p: {} } });
    refused(await accept(a, id, 2), 'FAILED_PRECONDITION', {
      reason: 'ACCEPT_UNAVAILABLE',
      lines: [{ side: 'friend', cardKey: RUSH, copyKey: 'OGN-030', available: null }],
    });
  });
});

describe('TRADE-082 / TRADE-083 hidden cards (AC 9)', () => {
  it('AC 9 a hidden card gets exactly the same answer as one the friend does not own; an open trade still accepts', async () => {
    const { a, b } = await example();
    const open = await ac2(a, b); // proposed before the card is hidden
    await state(b.uid, 'sharing').set({ ...meta(), hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [RUSH]: { h: true, t: T0 } } });
    const ask = { friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' };
    const hidden = await propose(a, { ...ask, tradeId: tid() });
    await state(b.uid, 'sharing').delete();
    await state(b.uid, 'collection').update({ [`cards.${RUSH}`]: { q: 0, t: T0 + 1, p: {} } });
    const notOwned = await propose(a, { ...ask, tradeId: tid() });
    expect(hidden.body).toEqual(notOwned.body);
    refused(hidden, 'FAILED_PRECONDITION', { reason: 'RECEIVING_UNAVAILABLE', lines: [{ side: 'friend', cardKey: RUSH, copyKey: 'OGN-030', available: 0 }] });
    // TRADE-083: back to owning and hiding; the trade proposed before the hide is accepted and Lightning Rush moves.
    await state(b.uid, 'collection').update({ [`cards.${RUSH}`]: { q: 2, t: T0 + 2, p: { 'OGN-030': 2 } } });
    await state(b.uid, 'sharing').set({ ...meta(), hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [RUSH]: { h: true, t: T0 } } });
    expect((await accept(b, open, 1)).status).toBe(200);
    expect((await state(a.uid, 'collection').get()).get('cards')[RUSH]).toMatchObject({ q: 1 });
  });

  it('AC 9 / TRADE-019 a card the friend offered can be countered back although it is hidden (allowedReceive)', async () => {
    const { a, b } = await example();
    await state(b.uid, 'sharing').set({ ...meta(), hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [RUSH]: { h: true, t: T0 } } });
    const id = tid();
    // Bea offers her (hidden) Lightning Rush herself.
    expect((await propose(b, { tradeId: id, friendUid: a.uid, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 1)], emptySide: 'none' })).status).toBe(200);
    const r = await counter(a, { tradeId: id, expectedRevision: 1, sending: [line(ION, 'OGN-012', 2)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' });
    expect(r.status).toBe(200);
    // More than she offered (and hidden): refused as if not owned beyond the offer.
    const more = await counter(b, { tradeId: id, expectedRevision: 2, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 3)], emptySide: 'none' });
    expect(more.status).toBe(200);
    const greedy = await counter(a, { tradeId: id, expectedRevision: 3, sending: [line(ION, 'OGN-012', 3)], receiving: [line(RUSH, 'OGN-030', 2)], emptySide: 'none' });
    refused(greedy, 'FAILED_PRECONDITION', { reason: 'RECEIVING_UNAVAILABLE', lines: [{ side: 'friend', cardKey: RUSH, copyKey: 'OGN-030', available: 1 }] });
  });
});

describe('TRADE-130 removing a friend cancels open trades (AC 10)', () => {
  it('AC 10 Bea removes Ari: the trade is cancelled (unfriended, a system entry); accept / cancel TRADE_CLOSED; propose NOT_FRIENDS', async () => {
    const { a, b } = await example();
    const id = await ac2(a, b);
    const other = await user('Cid');
    await befriend(a, other, 'Ari', 'Cid');
    const kept = tid();
    await propose(a, { tradeId: kept, friendUid: other.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
    const r = await call<FriendCallReply>('removeFriend', { friendUid: a.uid }, b.idToken);
    expect(r.status).toBe(200);
    const t = await trade(id);
    expect(t).toMatchObject({ status: 'cancelled', cancelReason: 'unfriended', awaiting: null });
    expect(t?.['closedAt']).toBeInstanceOf(Timestamp);
    expect(t?.['history'].at(-1)).toMatchObject({ by: 'system', action: 'cancelled', reason: 'unfriended' });
    expect((await trade(kept))?.['status']).toBe('pending'); // a trade with someone else stays open
    refused(await accept(b, id, 1), 'FAILED_PRECONDITION', { reason: 'TRADE_CLOSED', status: 'cancelled' });
    refused(await cancel(a, id, 1), 'FAILED_PRECONDITION', { reason: 'TRADE_CLOSED', status: 'cancelled' });
    refused(
      await propose(a, { tradeId: tid(), friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' }),
      'FAILED_PRECONDITION',
      { reason: 'NOT_FRIENDS' },
    );
  });
});

describe('TRADE-033 / TRADE-064 / TRADE-065 decline and cancel (AC 15)', () => {
  it('AC 15 / TRADE-068 / TRADE-055 Bea declines (retry succeeds); Ari cancels his own (byProposer, retry succeeds); closedAt / expireAt set; nothing moves', async () => {
    const { a, b } = await example();
    const before = [await dump(a.uid), await dump(b.uid)];
    const one = await ac2(a, b);
    refused(await decline(a, one, 1), 'FAILED_PRECONDITION', { reason: 'NOT_YOUR_TURN' });
    expect((await decline(b, one, 1)).body.result).toEqual({ tradeId: one, revision: 1, status: 'declined' });
    expect(await trade(one)).toMatchObject({ status: 'declined', awaiting: null, cancelReason: null });
    expect((await trade(one))?.['history'].at(-1)).toEqual({ revision: 1, by: b.uid, action: 'declined', at: expect.any(Timestamp) });
    const closed = await trade(one);
    expect(closed?.['closedAt']).toBeInstanceOf(Timestamp);
    expect(closed?.['updatedAt'].toMillis()).toBe(closed?.['closedAt'].toMillis());
    expect(closed?.['expireAt'].toMillis() - closed?.['closedAt'].toMillis()).toBeGreaterThan(364 * DAY);
    expect((await decline(b, one, 1)).status).toBe(200); // retry
    const two = await ac2(a, b);
    expect((await cancel(a, two, 1)).body.result).toEqual({ tradeId: two, revision: 1, status: 'cancelled' });
    expect(await trade(two)).toMatchObject({ status: 'cancelled', cancelReason: 'byProposer', awaiting: null });
    expect((await trade(two))?.['closedAt']).toBeInstanceOf(Timestamp);
    expect((await trade(two))?.['expireAt']).toBeInstanceOf(Timestamp);
    expect((await cancel(a, two, 1)).status).toBe(200); // retry
    refused(await accept(b, two, 1), 'FAILED_PRECONDITION', { reason: 'TRADE_CLOSED', status: 'cancelled' });
    expect([await dump(a.uid), await dump(b.uid)]).toEqual(before);
  });
});

describe('TRADE-140 / TRADE-141 limits enforced by the server (AC 16)', () => {
  it('AC 16 / TRADE-141 the callable refuses a raw request over the limits: a 6th open trade between the same two users: TOO_MANY_OPEN_PAIR; 51 lines; a count of 100', async () => {
    const { a, b } = await example();
    for (let i = 0; i < 5; i++) await ac2(a, b);
    refused(
      await propose(a, { tradeId: tid(), friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' }),
      'RESOURCE_EXHAUSTED',
      { reason: 'TOO_MANY_OPEN_PAIR' },
    );
    const many = Array.from({ length: 51 }, (_, i) => line(`card ${i}`, 'u', 1));
    refused(await propose(a, { tradeId: tid(), friendUid: b.uid, sending: many, receiving: [], emptySide: 'receiving' }), 'INVALID_ARGUMENT', {
      reason: 'TOO_MANY_LINES',
    });
    refused(
      await propose(a, { tradeId: tid(), friendUid: b.uid, sending: [line(ION, 'OGN-012', 100)], receiving: [], emptySide: 'receiving' }),
      'INVALID_ARGUMENT',
      { reason: 'COUNT_TOO_HIGH' },
    );
  });
});

describe('TRADE-061 idempotent propose (AC 17)', () => {
  it('AC 17 proposeTrade twice with the same tradeId: one document, both return revision 1; another user’s id is BAD_LINE', async () => {
    const { a, b } = await example();
    const id = tid();
    const data = { tradeId: id, friendUid: b.uid, sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' };
    const first = await propose(a, data);
    const again = await propose(a, data);
    expect(first.body.result).toEqual({ tradeId: id, revision: 1, status: 'pending' });
    expect(again.body.result).toEqual({ tradeId: id, revision: 1, status: 'pending' });
    expect((await db().collection('trades').get()).size).toBe(1);
    refused(await propose(b, { ...data, friendUid: a.uid }), 'INVALID_ARGUMENT', { reason: 'BAD_LINE' });
  });
});

describe('TRADE-060 concurrent actions (AC 18)', () => {
  it('AC 18 accept and cancel on revision 2 at once: exactly one succeeds, the other TRADE_CLOSED', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    const [acc, can] = await Promise.all([accept(a, id, 2), cancel(b, id, 2)]);
    expect([acc.status, can.status].filter((s) => s === 200)).toHaveLength(1);
    const loser = acc.status === 200 ? can : acc;
    expect(loser.body.error?.details).toMatchObject({ reason: 'TRADE_CLOSED' });
    const ion = (await state(a.uid, 'collection').get()).get('cards')[ION];
    expect(ion.q).toBe(acc.status === 200 ? 1 : 5);
  });
});

describe('TRADE-131 account deletion (AC 21)', () => {
  it('TRADE-060 (8) / TRADE-131 the friend’s account document is gone, the edges still there: propose, counter and accept are NOT_FRIENDS and write nothing', async () => {
    const { a, b } = await example();
    const id = await ac2(a, b);
    // The deletion so far (SYNC-096 step 2): Ari's documents are gone, step 2b hasn't run.
    for (const d of await db().collection('users').doc(a.uid).collection('decks').listDocuments()) await d.delete();
    for (const d of await db().collection('users').doc(a.uid).collection('state').listDocuments()) await d.delete();
    await db().collection('users').doc(a.uid).delete();
    const gift = { friendUid: a.uid, sending: [line(RUSH, 'OGN-030', 1)], receiving: [], emptySide: 'receiving' };
    refused(await propose(b, { tradeId: tid(), ...gift }), 'FAILED_PRECONDITION', { reason: 'NOT_FRIENDS' });
    refused(await counter(b, { tradeId: id, expectedRevision: 1, sending: gift.sending, receiving: [], emptySide: 'receiving' }), 'FAILED_PRECONDITION', { reason: 'NOT_FRIENDS' });
    // A trade in which Ari only receives would need none of Ari's documents.
    await db().collection('trades').doc(id).update({ sending: [], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'sending' });
    refused(await accept(b, id, 1), 'FAILED_PRECONDITION', { reason: 'NOT_FRIENDS' });
    expect((await trade(id))?.['status']).toBe('pending');
    expect((await state(a.uid, 'collection').get()).exists).toBe(false);
    expect((await db().collection('users').doc(a.uid).collection('tradeReceipts').get()).size).toBe(0);
  });

  it('TRADE-131 a trade accepted after the clean-up read the list stays accepted', async () => {
    const { a, b } = await example();
    const id = await ac5(a, b);
    const get = Query.prototype.get;
    // Ari accepts between the clean-up's read of the list and its writes.
    const spy = vi.spyOn(Query.prototype, 'get').mockImplementationOnce(async function (this: Query) {
      const list = await get.call(this);
      expect((await accept(a, id, 2)).status).toBe(200);
      return list;
    });
    try {
      await cancelOpenTradesOf(a.uid);
    } finally {
      spy.mockRestore();
    }
    const t = await trade(id);
    expect(t).toMatchObject({ status: 'accepted', cancelReason: null, parties: [b.uid], awaiting: null });
    expect(t?.['history'].map((h: { action: string }) => h.action)).toEqual(['proposed', 'countered', 'accepted']);
    expect((await db().collection('users').doc(a.uid).collection('tradeReceipts').get()).size).toBe(0);
  });

  it('TRADE-081 / FRND-064 a hidden folder or deck that can’t be read whole: its copies are not offered, as the friend view shows', async () => {
    const { a, b } = await example();
    await state(a.uid, 'folders').update({ 'folders.f_trade1.icon': 'newIcon', 'folders.f_trade1.useForDecks': 'later' });
    await deckRef(a.uid, KENNEN).update({ schemaVersion: 2 });
    await state(a.uid, 'sharing').set({ ...meta(), hiddenDecks: { [KENNEN]: { h: true, t: T0 } }, hiddenFolders: { f_trade1: { h: true, t: T0 } }, hiddenCards: {} });
    const ask = (count: number) => propose(b, { tradeId: tid(), friendUid: a.uid, sending: [], receiving: [line(ION, 'OGN-012', count)], emptySide: 'sending' });
    refused(await ask(4), 'FAILED_PRECONDITION', { reason: 'RECEIVING_UNAVAILABLE', lines: [{ side: 'friend', cardKey: ION, copyKey: 'OGN-012', available: 3 }] });
    // A number that can't be read: none of that card.
    await state(a.uid, 'folders').update(new FieldPath('placements', `f_trade1|${ION}`), { c: { 'OGN-012': 'one' }, t: T0 });
    refused(await ask(1), 'FAILED_PRECONDITION', { reason: 'RECEIVING_UNAVAILABLE', lines: [{ side: 'friend', cardKey: ION, copyKey: 'OGN-012', available: 0 }] });
  });

  it('AC 21 Ari deletes his account: the open trade is cancelled (accountDeleted), both list only b, partyNames.a null, receipts gone', async () => {
    const { a, b } = await example();
    const done = await ac5(a, b);
    expect((await accept(a, done, 2)).status).toBe(200);
    await seedAri(a.uid); // fresh copies for a second, open trade
    const open = await ac2(a, b);
    await db().collection('users').doc(a.uid).delete(); // SYNC-096 step 2
    const r = await call<FriendCallReply>('deleteSocialData', {}, a.idToken);
    expect(r.status).toBe(200);
    const o = await trade(open);
    expect(o).toMatchObject({ status: 'cancelled', cancelReason: 'accountDeleted', parties: [b.uid], awaiting: null, initiator: 'deleted', proposer: 'deleted' });
    expect(o?.['partyNames']).toEqual({ [a.uid]: null, [b.uid]: 'Bea' });
    expect(o?.['history'].map((h: { by: string }) => h.by)).toEqual(['deleted', 'system']);
    const c = await trade(done);
    expect(c).toMatchObject({ status: 'accepted', parties: [b.uid], proposer: b.uid, awaiting: null });
    expect(c?.['partyNames'][a.uid]).toBeNull();
    expect(c?.['history'].map((h: { by: string }) => h.by)).toEqual(['deleted', b.uid, 'deleted']);
    expect((await db().collection('users').doc(a.uid).collection('tradeReceipts').get()).size).toBe(0);
    expect((await db().collection('users').doc(b.uid).collection('tradeReceipts').get()).size).toBe(1);
    expect((await call<FriendCallReply>('deleteSocialData', {}, a.idToken)).status).toBe(200); // idempotent
  });
});

describe('TRADE-066 errors are HttpsErrors with details', () => {
  it('TRADE-066 the error carries the TRADE-150 code and details (reason, lines, status), and no display text', async () => {
    const { a, b } = await example();
    const r = await propose(a, { tradeId: tid(), friendUid: b.uid, sending: [line(ION, 'OGN-012', 5)], receiving: [], emptySide: 'receiving' });
    expect(r.status).toBe(400); // FAILED_PRECONDITION over the callable protocol
    expect(r.body.error).toEqual({
      status: 'FAILED_PRECONDITION',
      message: 'SENDING_UNAVAILABLE', // the reason only: the server has no card names
      details: { reason: 'SENDING_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 4 }] },
    });
    const id = await ac2(a, b);
    expect((await cancel(a, id, 1)).status).toBe(200);
    const closed = await accept(b, id, 1);
    expect(closed.body.error).toEqual({ status: 'FAILED_PRECONDITION', message: 'TRADE_CLOSED', details: { reason: 'TRADE_CLOSED', status: 'cancelled' } });
    expect(JSON.stringify(closed.body)).not.toContain(ION);
  });
});

describe('TRADE-162 one copy of the logic', () => {
  it('TRADE-162 the callables import tradeAvailability, visibleAvailability and planTradeAccept from the repo-root shared/ and define none of them', () => {
    const src = new URL('../src/', import.meta.url);
    const trades = readFileSync(new URL('trades.ts', src), 'utf8');
    expect(trades).toMatch(/import \{[^}]*\bplanTradeAccept\b[^}]*\} from '\.\.\/\.\.\/shared\/trade-plan'/);
    expect(trades).toMatch(/import \{[^}]*\btradeAvailability\b[^}]*\} from '\.\.\/\.\.\/shared\/trade-plan'/);
    expect(trades).toMatch(/import \{[^}]*\bvisibleAvailability\b[^}]*\} from '\.\.\/\.\.\/shared\/trade-plan'/);
    expect(trades).toMatch(/import \{[^}]*\ballowedReceive\b[^}]*\} from '\.\.\/\.\.\/shared\/trades'/);
    for (const f of readdirSync(src).filter((n) => n.endsWith('.ts'))) {
      const text = readFileSync(new URL(f, src), 'utf8');
      expect(text, f).not.toMatch(/function (tradeAvailability|visibleAvailability|allowedReceive|planTradeAccept)\b/);
    }
  });
});

describe('SPEC-019 AC 26 / TRADE-001 / TRADE-060 (8) closing a trade needs no friendship', () => {
  it('AC 26 one edge gone: accept and counter fail NOT_FRIENDS (trade unchanged); decline succeeds; the proposer cancels byProposer', async () => {
    const { a, b } = await example();
    const one = await ac2(a, b);
    await db().collection('users').doc(a.uid).collection('friends').doc(b.uid).delete(); // users/a/friends/b gone, users/b/friends/a stays
    const pending = await trade(one);
    refused(await accept(b, one, 1), 'FAILED_PRECONDITION', { reason: 'NOT_FRIENDS' });
    refused(
      await counter(b, { tradeId: one, expectedRevision: 1, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 1)], emptySide: 'none' }),
      'FAILED_PRECONDITION',
      { reason: 'NOT_FRIENDS' },
    );
    expect(await trade(one)).toEqual(pending);

    expect((await decline(b, one, 1)).body.result).toEqual({ tradeId: one, revision: 1, status: 'declined' });
    const closed = await trade(one);
    expect(closed).toMatchObject({ status: 'declined', awaiting: null });
    expect(closed?.['closedAt']).toBeInstanceOf(Timestamp);
    expect(closed?.['expireAt']).toBeInstanceOf(Timestamp);
    expect(closed?.['history'].at(-1)).toEqual({ revision: 1, by: b.uid, action: 'declined', at: expect.any(Timestamp) });

    // A second pending trade with the same missing edge: the proposer cancels.
    await befriend(a, b);
    const two = await ac2(a, b);
    await db().collection('users').doc(a.uid).collection('friends').doc(b.uid).delete();
    expect((await cancel(a, two, 1)).body.result).toEqual({ tradeId: two, revision: 1, status: 'cancelled' });
    expect(await trade(two)).toMatchObject({ status: 'cancelled', cancelReason: 'byProposer', awaiting: null });
  });
});
