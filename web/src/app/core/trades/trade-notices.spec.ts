/**
 * H-834 SPEC-019 TRADE-110a (the sign-in notice, AC 25) and TRADE-113 (the other party's notices). Ari = uA is signed
 * in; Bea = uB, Cy = uC.
 */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { FakeFriendsRemote, fakeSync, provideFakeFriends } from '../friends/testing/fake-friends';
import type { TradeLine, TradeRow } from '../../shared/trades/trades';
import { FakeTradesRemote, tradeRow, withTrades } from './testing/fake-trades';
import { TradeNoticeBody, TradeNotices, type TradeNoticeData } from './trade-notices';

@Component({ selector: 'app-test-page', template: '<a id="trades-tab" href="/friends/trades">Trades</a>' })
class Page {}

const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });
/** A trade waiting for Ari, from `uid`. */
const waiting = (id: string, uid = 'uB', name = 'Bea', revision = 1): TradeRow =>
  tradeRow({ id, parties: ['uA', uid], partyNames: { uA: 'Ari', [uid]: name }, initiator: uid, proposer: uid, awaiting: 'uA', revision });
/** Ari's trade, waiting for Bea. */
const mine = (over: Partial<TradeRow> = {}): TradeRow => tradeRow({ id: 't-mine', sending: [line('Ion Arc', 'OGN-012', 2)], receiving: [line('Lightning Rush', 'OGN-030', 1)], ...over });

interface Shown {
  text: string;
  action?: string;
  data?: TradeNoticeData;
  dismissed: Subject<void>;
  actions: Subject<void>;
}

async function setup(opts: { url?: string; online?: boolean } = {}) {
  const friendsRemote = new FakeFriendsRemote();
  const trades = new FakeTradesRemote();
  const sync = withTrades(fakeSync(friendsRemote, { username: 'Ari', uid: 'uA' }), trades);
  sync.online.set(opts.online ?? true);
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: '**', component: Page }]), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, ...provideFakeFriends(sync)],
  });
  const shown: Shown[] = [];
  const bar = TestBed.inject(MatSnackBar);
  const fake = (text: string, action?: string, data?: TradeNoticeData) => {
    const s: Shown = { text, action, data, dismissed: new Subject<void>(), actions: new Subject<void>() };
    shown.push(s);
    return { dismiss: () => s.dismissed.next(), afterDismissed: () => s.dismissed, onAction: () => s.actions } as never;
  };
  vi.spyOn(bar, 'open').mockImplementation((text: string, action?: string) => fake(text, action));
  vi.spyOn(bar, 'openFromComponent').mockImplementation((_c, cfg) => { const data = cfg!.data as TradeNoticeData; return fake(data.text, undefined, data); });
  const router = TestBed.inject(Router);
  const fixture = TestBed.createComponent(Page);
  await router.navigateByUrl(opts.url ?? '/collection');
  TestBed.inject(TradeNotices);
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));
    }
  };
  await settle();
  return { trades, sync, shown, router, settle, friendsRemote };
}

describe('SPEC-019 TRADE-110a the sign-in notice (H-834)', () => {
  it('TRADE-110a / AC 25 two trades waiting: "You have 2 trades waiting for you." with View trades, after the first listener result', async () => {
    const { trades, shown, settle } = await setup();
    expect(shown).toEqual([]); // nothing before the listener answers
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy'), mine()]);
    await settle();
    expect(shown.map((s) => s.text)).toEqual(['You have 2 trades waiting for you.']);
    expect(shown[0].data).toBeDefined(); // the TradeNoticeBody (View trades + Dismiss)
  });

  it('TRADE-110a one trade: "Bea sent you a trade."; a round-2 one: "Bea sent you a counter-offer."', async () => {
    const a = await setup();
    a.trades.emitOpen([waiting('t1')]);
    await a.settle();
    expect(a.shown.map((s) => s.text)).toEqual(['Bea sent you a trade.']);
    TestBed.resetTestingModule();
    const b = await setup();
    b.trades.emitOpen([waiting('t1', 'uB', 'Bea', 2)]);
    await b.settle();
    expect(b.shown.map((s) => s.text)).toEqual(['Bea sent you a counter-offer.']);
  });

  it('TRADE-110a / AC 25 View trades opens /friends/trades and moves focus to the Trades tab', async () => {
    const { trades, shown, router, settle } = await setup();
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy')]);
    await settle();
    shown[0].data!.view();
    await settle();
    expect(router.url).toBe('/friends/trades');
    expect(document.activeElement?.id).toBe('trades-tab');
  });

  it('TRADE-110a / AC 25 nothing waiting for me: no notice (my own pending trade does not count)', async () => {
    const { trades, shown, settle } = await setup();
    trades.emitOpen([mine()]);
    await settle();
    expect(shown).toEqual([]);
  });

  it('TRADE-110a / AC 25 once per session: a later listener result (e.g. after Try again) shows nothing new; a new sign-in shows it again', async () => {
    const { trades, sync, shown, settle } = await setup();
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy')]);
    await settle();
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy'), waiting('t3', 'uC', 'Cy')]);
    await settle();
    expect(shown.map((s) => s.text)).toEqual(['You have 2 trades waiting for you.']);
    sync.uid.set(null); // sign out
    await settle();
    sync.uid.set('uA'); // sign in again
    await settle();
    trades.emitOpen([waiting('t1')]);
    await settle();
    expect(shown.map((s) => s.text)).toEqual(['You have 2 trades waiting for you.', 'Bea sent you a trade.']);
  });

  it('TRADE-110a / AC 25 signed in on /friends/trades: no notice', async () => {
    const { trades, shown, settle } = await setup({ url: '/friends/trades' });
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy')]);
    await settle();
    expect(shown).toEqual([]);
  });

  it('TRADE-110a offline: no notice', async () => {
    const { trades, shown, settle } = await setup({ online: false });
    trades.emitOpen([waiting('t1')]);
    await settle();
    expect(shown).toEqual([]);
  });

  it('TRADE-110a reaching /friends/trades another way closes the notice', async () => {
    const { trades, shown, router, settle } = await setup();
    trades.emitOpen([waiting('t1')]);
    await settle();
    const closed = vi.fn();
    shown[0].dismissed.subscribe(closed);
    await router.navigateByUrl('/friends/trades');
    await settle();
    expect(closed).toHaveBeenCalledTimes(1);
  });
});

describe('SPEC-019 TRADE-110a the notice body (H-834)', () => {
  it('TRADE-110a the swap_horiz icon, the text, "View trades" and a 44 px "Dismiss" icon button; Dismiss closes, View trades closes and opens', async () => {
    const view = vi.fn();
    const dismiss = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: MAT_SNACK_BAR_DATA, useValue: { text: 'You have 2 trades waiting for you.', view } satisfies TradeNoticeData },
        { provide: MatSnackBarRef, useValue: { dismiss, afterDismissed: () => of() } },
      ],
    });
    const f = TestBed.createComponent(TradeNoticeBody);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-icon.lead')!.getAttribute('name')).toBe('swap_horiz');
    expect(el.querySelector('.text')!.textContent!.trim()).toBe('You have 2 trades waiting for you.');
    const viewBtn = el.querySelector<HTMLElement>('.view-trades')!;
    expect(viewBtn.textContent!.trim()).toBe('View trades');
    const d = el.querySelector<HTMLElement>('.dismiss')!;
    expect(d.getAttribute('aria-label')).toBe('Dismiss');
    expect(getComputedStyle(d).width).toBe('44px');
    d.click();
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(view).not.toHaveBeenCalled();
    viewBtn.click();
    expect(dismiss).toHaveBeenCalledTimes(2);
    expect(view).toHaveBeenCalledTimes(1);
  });
});

describe('SPEC-019 TRADE-113 the other party\'s notices (H-834)', () => {
  async function opened(rows: TradeRow[]) {
    const t = await setup({ url: '/friends/trades' }); // no sign-in notice in the way
    t.trades.emitOpen(rows);
    await t.settle();
    return t;
  }

  it('TRADE-113 Bea counters my trade: "Bea sent a counter-offer." with View, which opens the trade', async () => {
    const t = await opened([mine()]);
    t.trades.emitOpen([mine({ revision: 2, proposer: 'uB', awaiting: 'uA', history: [...mine().history, { revision: 2, by: 'uB', action: 'countered', at: 2_000, emptySide: 'none' }] })]);
    await t.settle();
    expect(t.shown.map((s) => [s.text, s.action])).toEqual([['Bea sent a counter-offer.', 'View']]);
    t.shown[0].actions.next();
    await t.settle();
    expect(t.router.url).toBe('/friends/trades/t-mine');
  });

  it('TRADE-113 Bea declines (the trade leaves the open list): "Bea declined your trade."', async () => {
    const t = await opened([mine()]);
    t.trades.stored.set('t-mine', mine({ status: 'declined', awaiting: null, history: [...mine().history, { revision: 1, by: 'uB', action: 'declined', at: 2_000 }] }));
    t.trades.emitOpen([]);
    await t.settle();
    expect(t.shown.map((s) => s.text)).toEqual(['Bea declined your trade.']);
  });

  it('TRADE-113 Bea accepts: "Bea accepted your trade." plus my receipt\'s deck sentence', async () => {
    const t = await opened([mine()]);
    t.trades.stored.set('t-mine', mine({ status: 'accepted', awaiting: null, history: [...mine().history, { revision: 1, by: 'uB', action: 'accepted', at: 2_000 }] }));
    t.trades.receipts.set('t-mine', {
      tradeId: 't-mine',
      revision: 1,
      stamp: 2_000,
      sent: [line('Ion Arc', 'OGN-012', 2)],
      received: [line('Lightning Rush', 'OGN-030', 1)],
      taken: [],
      wishlistRemoved: 0,
      decksShort: [{ deckId: 'jinx', deckName: 'Jinx Aggro', cardKey: 'Ion Arc', missing: 1 }],
    });
    t.trades.emitOpen([]);
    await t.settle();
    expect(t.shown.map((s) => s.text)).toEqual(['Bea accepted your trade. Jinx Aggro is now 1 copy short.']);
  });

  it('TRADE-113 Bea cancels her trade to me: "Bea cancelled the trade."', async () => {
    const hers = waiting('t-hers');
    const t = await opened([hers]);
    t.trades.stored.set('t-hers', { ...hers, status: 'cancelled', cancelReason: 'byProposer', awaiting: null, history: [...hers.history, { revision: 1, by: 'uB', action: 'cancelled', at: 2_000 }] });
    t.trades.emitOpen([]);
    await t.settle();
    expect(t.shown.map((s) => s.text)).toEqual(['Bea cancelled the trade.']);
  });

  it('TRADE-113 my own action is no notice', async () => {
    const hers = waiting('t-hers');
    const t = await opened([hers]);
    t.trades.stored.set('t-hers', { ...hers, status: 'declined', awaiting: null, history: [...hers.history, { revision: 1, by: 'uA', action: 'declined', at: 2_000 }] });
    t.trades.emitOpen([]);
    await t.settle();
    expect(t.shown).toEqual([]);
  });

  it('TRADE-113 / TRADE-115 not on that trade\'s own page (it shows the TRADE-115 alert instead)', async () => {
    const t = await opened([mine()]);
    await t.router.navigateByUrl('/friends/trades/t-mine');
    await t.settle();
    t.trades.emitOpen([mine({ revision: 2, proposer: 'uB', awaiting: 'uA', history: [...mine().history, { revision: 2, by: 'uB', action: 'countered', at: 2_000, emptySide: 'none' }] })]);
    await t.settle();
    expect(t.shown).toEqual([]);
  });
});
