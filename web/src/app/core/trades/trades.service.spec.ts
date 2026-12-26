import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type {
  AcceptTradeResult,
  TradeCallResult,
  TradeResult,
  TradeRow,
  TradesRemote,
  Unsubscribe,
} from '../../shared/trades/trades';
import { FriendViews } from '../friends/friend-view.service';
import { FriendsBadge } from '../friends/friends-badge';
import { FriendsService } from '../friends/friends.service';
import { SignInGate } from '../sync/sign-in-gate';
import { SyncService } from '../sync/sync.service';
import { TradesService } from './trades.service';

const settle = () => new Promise((r) => setTimeout(r));
/** The order of flushes and callable calls (TRADE-085). */
let log: string[] = [];

class FakeTradesRemote implements TradesRemote {
  readonly listeners: { uid: string; next: (rows: TradeRow[], fromServer: boolean) => void }[] = [];
  readonly calls: { name: string; input: unknown }[] = [];
  readonly stored = new Map<string, TradeRow>();
  watchOpen(uid: string, next: (rows: TradeRow[], fromServer: boolean) => void): Unsubscribe {
    const l = { uid, next };
    this.listeners.push(l);
    return () => this.listeners.splice(this.listeners.indexOf(l), 1);
  }
  emit(rows: TradeRow[], fromServer = true): void {
    for (const l of this.listeners) l.next(rows, fromServer);
  }
  async getTrade(id: string) {
    return this.stored.get(id) ?? null;
  }
  private async call<T>(name: string, input: unknown, value: T): Promise<TradeCallResult<T>> {
    this.calls.push({ name, input });
    log.push(name);
    return { ok: true, value };
  }
  propose(input: { tradeId: string }) {
    return this.call<TradeResult>('propose', input, { tradeId: input.tradeId, revision: 1, status: 'pending' });
  }
  counter(input: { tradeId: string }) {
    return this.call<TradeResult>('counter', input, { tradeId: input.tradeId, revision: 2, status: 'pending' });
  }
  accept(input: { tradeId: string }) {
    return this.call<AcceptTradeResult>('accept', input, { tradeId: input.tradeId, revision: 2, status: 'accepted' } as AcceptTradeResult);
  }
  decline(input: { tradeId: string }) {
    return this.call<TradeResult>('decline', input, { tradeId: input.tradeId, revision: 2, status: 'declined' });
  }
  cancel(input: { tradeId: string }) {
    return this.call<TradeResult>('cancel', input, { tradeId: input.tradeId, revision: 2, status: 'cancelled' });
  }
  // H-834 additions to the port (not used by these tests).
  watchTrade(): Unsubscribe {
    return () => undefined;
  }
  async history() {
    return { rows: [], cursor: null };
  }
  async getReceipt() {
    return null;
  }
}

function row(id: string, awaiting: string, other = 'uB', status: TradeRow['status'] = 'pending'): TradeRow {
  return {
    id,
    schemaVersion: 1,
    parties: ['uA', other].sort(),
    partyNames: {},
    initiator: other,
    proposer: awaiting === 'uA' ? other : 'uA',
    awaiting,
    status,
    cancelReason: null,
    revision: 1,
    sending: [{ cardKey: 'Ion Arc', copyKey: 'OGN-012', count: 1 }],
    receiving: [],
    emptySide: 'receiving',
    history: [],
    createdAt: 1,
    updatedAt: 1,
    closedAt: null,
    expireAt: null,
  };
}

describe('TradesService (SPEC-019, H-880)', () => {
  let remote: FakeTradesRemote;
  let flush: 'ok' | 'offline' | 'not-synced';
  let syncs: number;

  function setup(opts: { username?: string | null } = {}) {
    remote = new FakeTradesRemote();
    flush = 'ok';
    syncs = 0;
    log = [];
    const sync = {
      username: signal<string | null>(opts.username === undefined ? 'RJ Smith' : opts.username),
      uid: signal<string | null>('uA'),
      online: signal(true),
      accountReady: signal(true),
      friendsRemote: async () => null,
      tradesRemote: async () => remote,
      flushForTrade: async () => {
        log.push('flush');
        return flush;
      },
      syncNow: async () => {
        syncs += 1;
      },
    };
    const gateOpen = signal(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: SyncService, useValue: sync },
        { provide: SignInGate, useValue: { open: gateOpen, state: signal('open') } },
      ],
    });
    const service = TestBed.inject(TradesService);
    return { service, sync, gateOpen, badge: TestBed.inject(FriendsBadge), friends: TestBed.inject(FriendsService) };
  }

  it('TRADE-110 one listener for the uid; the badge counts pending trades awaiting me, plus friend requests', async () => {
    const { service, badge, friends } = setup();
    TestBed.tick();
    await settle();
    expect(remote.listeners.map((l) => l.uid)).toEqual(['uA']);
    remote.emit([row('t1', 'uA'), row('t2', 'uA', 'uC'), row('t3', 'uB')]);
    expect(badge.trades()).toBe(2);
    badge.active.set(true);
    badge.requests.set(1);
    expect(badge.count()).toBe(3);
    expect(service.awaitingMe().map((t) => t.id)).toEqual(['t1', 't2']);
    expect(service.awaitingFriends().map((t) => t.id)).toEqual(['t3']);
    expect([...friends.openTrades()]).toEqual([
      ['uB', 2],
      ['uC', 1],
    ]);
    expect(service.loaded()).toBe(true);
  });

  it('TRADE-110a / TRADE-111 (H-1882) an empty answer from the cache is not the first result; the server’s is', async () => {
    const { service } = setup();
    TestBed.tick();
    await settle();
    remote.emit([], false);
    expect([service.loaded(), service.answered()]).toEqual([false, false]);
    remote.emit([row('t1', 'uA')], false);
    expect([service.loaded(), service.answered()]).toEqual([true, false]);
    remote.emit([]);
    expect([service.open().length, service.answered()]).toEqual([0, true]);
  });

  it('TRADE-110 the count drops only when a trade stops awaiting me', async () => {
    const { badge } = setup();
    TestBed.tick();
    await settle();
    remote.emit([row('t1', 'uA'), row('t2', 'uA')]);
    expect(badge.trades()).toBe(2);
    remote.emit([row('t1', 'uA'), row('t2', 'uB')]); // countered: now awaiting the friend
    expect(badge.trades()).toBe(1);
  });

  it('TRADE-110 / TRADE-003 without a username (or with the gate closed) no listener runs and the count is 0', async () => {
    const { badge } = setup({ username: null });
    TestBed.tick();
    await settle();
    expect(remote.listeners.length).toBe(0);
    expect(badge.trades()).toBe(0);
  });

  it('TRADE-110 the listener stops when the gate closes', async () => {
    const { gateOpen, badge } = setup();
    TestBed.tick();
    await settle();
    remote.emit([row('t1', 'uA')]);
    gateOpen.set(false);
    TestBed.tick();
    expect(remote.listeners.length).toBe(0);
    expect(badge.trades()).toBe(0);
  });

  it('TRADE-101 propose, counter and accept flush first; when that fails nothing is sent (OFFLINE / NOT_SYNCED)', async () => {
    const { service } = setup();
    flush = 'offline';
    const p = await service.propose({ friendUid: 'uB', sending: [], receiving: [{ cardKey: 'x', copyKey: 'u', count: 1 }], emptySide: 'sending' });
    expect(p).toMatchObject({ ok: false, client: 'OFFLINE' });
    flush = 'not-synced';
    expect(await service.counter({ tradeId: 't1', expectedRevision: 1 }, { sending: [], receiving: [], emptySide: 'none' })).toMatchObject({
      ok: false,
      client: 'NOT_SYNCED',
    });
    expect(await service.accept({ tradeId: 't1', expectedRevision: 1 })).toMatchObject({ ok: false, client: 'NOT_SYNCED' });
    expect(remote.calls).toEqual([]);
  });

  it('TRADE-085 the client flushes before proposeTrade, counterTrade and acceptTrade, and only then calls the server', async () => {
    const { service } = setup();
    await service.propose({ friendUid: 'uB', sending: [], receiving: [{ cardKey: 'x', copyKey: 'u', count: 1 }], emptySide: 'sending' });
    await service.counter({ tradeId: 't1', expectedRevision: 1 }, { sending: [], receiving: [{ cardKey: 'x', copyKey: 'u', count: 2 }], emptySide: 'sending' });
    await service.accept({ tradeId: 't1', expectedRevision: 2 });
    expect(log).toEqual(['flush', 'propose', 'flush', 'counter', 'flush', 'accept']);
  });

  it('TRADE-061 propose makes a 20-character trade id and keeps a given one for a retry', async () => {
    const { service } = setup();
    const lines = { sending: [{ cardKey: 'x', copyKey: 'u', count: 1 }], receiving: [], emptySide: 'receiving' as const };
    const first = await service.propose({ friendUid: 'uB', ...lines });
    expect(first.tradeId).toMatch(/^[0-9A-Za-z]{20}$/);
    const again = await service.propose({ friendUid: 'uB', ...lines, tradeId: first.tradeId });
    expect(again.tradeId).toBe(first.tradeId);
    expect(remote.calls.map((c) => (c.input as { tradeId: string }).tradeId)).toEqual([first.tradeId, first.tradeId]);
  });

  it('TRADE-102 a successful accept runs syncNow() before it returns', async () => {
    const { service } = setup();
    const r = await service.accept({ tradeId: 't1', expectedRevision: 2 });
    expect(r.ok).toBe(true);
    expect(syncs).toBe(1);
    expect(remote.calls).toEqual([{ name: 'accept', input: { tradeId: 't1', expectedRevision: 2 } }]);
  });

  it('TRADE-064 / TRADE-065 decline and cancel need the network but no flush', async () => {
    const { service, sync } = setup();
    flush = 'not-synced';
    expect((await service.decline({ tradeId: 't1', expectedRevision: 1 })).ok).toBe(true);
    expect((await service.cancel({ tradeId: 't2', expectedRevision: 1 })).ok).toBe(true);
    sync.online.set(false);
    expect(await service.decline({ tradeId: 't1', expectedRevision: 1 })).toMatchObject({ ok: false, client: 'OFFLINE' });
    expect(remote.calls.map((c) => c.name)).toEqual(['decline', 'cancel']);
  });

  it('TRADE-103 a trade that leaves the open list as accepted (by the friend) syncs once; declined does not', async () => {
    setup();
    TestBed.tick();
    await settle();
    remote.emit([row('t1', 'uB'), row('t2', 'uB')]);
    remote.stored.set('t1', row('t1', 'uB', 'uB', 'accepted'));
    remote.stored.set('t2', row('t2', 'uB', 'uB', 'declined'));
    remote.emit([]);
    await settle();
    expect(syncs).toBe(1);
  });

  it('FRND-069 / TRADE-103 the friend accepts my trade: their cached view is dropped, also offline; a declined trade drops nothing', async () => {
    const { sync } = setup();
    TestBed.tick();
    await settle();
    const drop = vi.spyOn(TestBed.inject(FriendViews), 'drop');
    remote.emit([row('t1', 'uB'), row('t2', 'uC', 'uC')]);
    remote.stored.set('t1', row('t1', 'uB', 'uB', 'accepted'));
    remote.stored.set('t2', row('t2', 'uC', 'uC', 'declined'));
    sync.online.set(false);
    remote.emit([]);
    await settle();
    expect(drop.mock.calls).toEqual([['uB']]);
    expect(syncs).toBe(0);
  });

  it('TRADE-103 a trade this device accepted is not synced twice', async () => {
    const { service } = setup();
    TestBed.tick();
    await settle();
    remote.emit([row('t1', 'uA')]);
    await service.accept({ tradeId: 't1', expectedRevision: 1 });
    remote.stored.set('t1', row('t1', 'uA', 'uB', 'accepted'));
    remote.emit([]);
    await settle();
    expect(syncs).toBe(1);
  });
});
