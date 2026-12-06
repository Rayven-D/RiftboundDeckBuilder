// SPEC-019 section H (H-881): a real `acceptTrade` on the emulators against a fake client log that holds a pending edit
// (TRADE-109, AC 11). The client side is the shared `rebaseOnReceipt()` (TRADE-106, TRADE-162), fed the way the web
// sync engine feeds it: the state query since the device's cursor, then the receipts query (TRADE-105), then the
// documents returned after the receipt's write. The browser's merge and push around it are unit-tested in web/.
import { FieldPath, Timestamp, type DocumentData } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AcceptTradeResult, TradeLine, TradeReceipt, TradeResult } from '../../shared/trades';
import type { ClaimUsernameReply } from '../../shared/username';
import { rebaseOnReceipt, type RebaseCloud, type RebaseLog } from '../../shared/trade-rebase';
import { adminDb, call, clearEmulators, seedAccount, signUp } from './emulator';

interface User {
  uid: string;
  idToken: string;
}

const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const T0 = Date.UTC(2026, 11, 1);
const ts = (ms: number) => Timestamp.fromMillis(ms);
const db = () => adminDb();
const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });
const meta = () => ({ schemaVersion: 1, updatedAt: ts(T0), syncedAt: ts(T0) });
const user$ = (uid: string) => db().collection('users').doc(uid);
const state = (uid: string, name: string) => user$(uid).collection('state').doc(name);
/** The client's value hash stand-in: the rule only compares the log's hash with the cloud's. */
const h = (v: unknown) => JSON.stringify(v);

async function user(name: string): Promise<User> {
  const u = await signUp();
  await seedAccount(u.uid);
  const r = await call<ClaimUsernameReply>('claimUsername', { username: name }, u.idToken);
  expect(r.status).toBe(200);
  return u;
}

beforeEach(async () => {
  await clearEmulators();
});

describe('TRADE-109 / AC 11 a real acceptTrade and a client log with a pending edit (functions emulator)', () => {
  it('AC 11 / TRADE-104 / TRADE-105 / TRADE-106 (a): Bea’s offline import of 1 Ion Arc and the trade’s 4 both survive (cloud ends at 5)', async () => {
    const a = await user('Ari');
    const b = await user('Bea');
    for (const [x, y, n] of [[a, b, 'Bea'], [b, a, 'Ari']] as const) {
      await user$(x.uid).collection('friends').doc(y.uid).set({ username: n, since: Timestamp.now() });
    }
    // Ari: 4 Ion Arc in Card Inbox. Bea: 2 Lightning Rush, an Ion Arc Any entry "Want 2".
    await state(a.uid, 'collection').set({ ...meta(), catalogVersion: 'v1', cards: { [ION]: { q: 4, t: T0, p: { 'OGN-012': 4 } } } });
    await state(a.uid, 'folders').set({ ...meta(), folders: {}, placements: {}, copiesMigratedAt: ts(T0) });
    await state(a.uid, 'locks').set({ ...meta(), locks: {} });
    await state(b.uid, 'collection').set({ ...meta(), catalogVersion: 'v1', cards: { [RUSH]: { q: 2, t: T0, p: { 'OGN-030': 2 } } } });
    await state(b.uid, 'folders').set({ ...meta(), folders: {}, placements: {}, copiesMigratedAt: ts(T0) });
    await state(b.uid, 'wishlist').set({
      ...meta(),
      entries: { w_ionarc: { cardKey: ION, printingId: 'OGN-012', anyPrinting: true, want: 2, fromDecks: {}, createdAt: ts(T0), updatedAt: ts(T0) } },
    });

    // Bea's device: synced at T0 (cursors), then imported 1 Ion Arc OGN-012 offline: pending, stamped before S.
    const importedAt = Date.now() - 1000;
    const local = { cards: { [ION]: { q: 1, p: { 'OGN-012': 1 } }, [RUSH]: { q: 2, p: { 'OGN-030': 2 } } }, placements: {}, decks: {}, wishlist: {}, deckOrder: [] };
    const log: RebaseLog = {
      pending: { cards: [ION], placements: [], decks: [], wishlist: [] },
      stamps: { cards: { [ION]: { t: importedAt, h: h(local.cards[ION]) }, [RUSH]: { t: T0, h: h(local.cards[RUSH]) } }, placements: {}, decks: {}, wishlist: {} },
    };
    const cursors = { state: T0, decks: T0, receipts: null as number | null };

    // The trade: Ari gives Ion Arc ×4 for Lightning Rush ×1; Bea accepts (the real transaction).
    const tradeId = `T${String(Date.now()).slice(-9)}0000000001`;
    const p = await call<TradeResult>('proposeTrade', { tradeId, friendUid: b.uid, sending: [line(ION, 'OGN-012', 4)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' }, a.idToken);
    expect(p.status).toBe(200);
    const acc = await call<AcceptTradeResult>('acceptTrade', { tradeId, expectedRevision: 1 }, b.idToken);
    expect(acc.status).toBe(200);
    const S = acc.body.result!.receipt.stamp;
    expect(importedAt).toBeLessThan(S);

    // TRADE-105: the state query since the cursor returns the collection; the receipts query runs after it.
    const stateDocs = await user$(b.uid).collection('state').where('syncedAt', '>', ts(cursors.state)).get();
    expect(stateDocs.size).toBeGreaterThan(0);
    const receipts = await user$(b.uid).collection('tradeReceipts').get(); // cursor null: every receipt
    expect(receipts.docs.map((d) => d.id)).toEqual([tradeId]);
    const r = receipts.docs[0].data() as TradeReceipt<Timestamp>;
    const receiptSynced = r.syncedAt.toMillis();
    expect(r.deltas.cards[ION]).toEqual({ q: 4, p: { 'OGN-012': 4 } });

    // The cloud side: documents this pull returned at or after the receipt's write, and their item stamps.
    const docs = new Map(stateDocs.docs.map((d) => [d.id, d.data() as DocumentData]));
    const col = docs.get('collection')!;
    expect(col['syncedAt'].toMillis()).toBe(receiptSynced); // one commit: same server time
    const cloud: RebaseCloud = {
      docs: r.docs.filter((ref) => (docs.get(ref)?.['syncedAt']?.toMillis() ?? -1) >= receiptSynced),
      stamps: { cards: {}, placements: {}, decks: {}, wishlist: {} },
    };
    for (const [k, c] of Object.entries(col['cards'] as Record<string, { q: number; t: number; p: Record<string, number> }>)) {
      cloud.stamps.cards[k] = { t: c.t, h: h({ q: c.q, p: c.p }) };
    }
    for (const [id, e] of Object.entries(docs.get('wishlist')?.['entries'] ?? {})) {
      cloud.stamps.wishlist[id] = { t: (e as { updatedAt: Timestamp }).updatedAt.toMillis(), h: 'cloud' };
    }
    expect(cloud.docs).toEqual(expect.arrayContaining(['collection', 'wishlist']));

    const now = Date.now();
    const out = rebaseOnReceipt(local, cloud, log, { tradeId, stamp: r.stamp, docs: r.docs, deltas: r.deltas }, now);
    expect(out.cases).toEqual({ [`cards:${ION}`]: 'a', [`cards:${RUSH}`]: 'b', 'wishlist:w_ionarc': 'b' });
    const ion = out.rebased.cards[ION];
    expect(ion.value).toEqual({ q: 5, p: { 'OGN-012': 5 } });
    expect(ion.t).toBeGreaterThan(S);
    expect(out.rebased.cards[RUSH]).toBeUndefined(); // (b): the normal merge takes the cloud's 1

    // The client's push of the pending item (one FieldPath per item, SYNC-014); the cloud ends at 5, Rush keeps 1.
    await state(b.uid, 'collection').update(new FieldPath('cards', ION), { q: ion.value!.q, t: ion.t, p: ion.value!.p });
    const after = (await state(b.uid, 'collection').get()).data()!;
    expect(after['cards'][ION]).toEqual({ q: 5, t: ion.t, p: { 'OGN-012': 5 } });
    expect(after['cards'][RUSH]).toEqual({ q: 1, t: S, p: { 'OGN-030': 1 } });
  });
});
