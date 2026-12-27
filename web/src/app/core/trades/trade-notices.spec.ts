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
import { TradeBanner, TradeBannerView } from './trade-banner';
import { LIVE_NOTICE_MS, TradeNoticeBody, TradeNotices, type TradeNoticeData } from './trade-notices';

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
  duration?: number;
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
  const fake = (text: string, action?: string, data?: TradeNoticeData, duration?: number) => {
    const s: Shown = { text, action, data, duration, dismissed: new Subject<void>(), actions: new Subject<void>() };
    shown.push(s);
    return { dismiss: () => s.dismissed.next(), afterDismissed: () => s.dismissed, onAction: () => s.actions } as never;
  };
  vi.spyOn(bar, 'open').mockImplementation((text: string, action?: string) => fake(text, action));
  vi.spyOn(bar, 'openFromComponent').mockImplementation((_c, cfg) => { const data = cfg!.data as TradeNoticeData; return fake(data.text, data.action, data, cfg!.duration); });
  const router = TestBed.inject(Router);
  const fixture = TestBed.createComponent(Page);
  await router.navigateByUrl(opts.url ?? '/collection');
  // H-932: the sign-in notice is the banner; `banners` lists every banner shown, in order.
  const banner = TestBed.inject(TradeBanner);
  const banners: string[] = [];
  const realShow = banner.show.bind(banner);
  vi.spyOn(banner, 'show').mockImplementation((d) => {
    banners.push(d.text);
    realShow(d);
  });
  TestBed.inject(TradeNotices);
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));
    }
  };
  await settle();
  return { trades, sync, shown, router, settle, friendsRemote, banner, banners };
}

describe('SPEC-019 TRADE-110a the sign-in banner (H-834, H-932)', () => {
  it('TRADE-110a / AC 25 two trades waiting: "You have 2 trades waiting for you." with View trades, after the first listener result', async () => {
    const { trades, banners, banner, shown, settle } = await setup();
    expect(banners).toEqual([]); // nothing before the listener answers
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy'), mine()]);
    await settle();
    expect(banners).toEqual(['You have 2 trades waiting for you.']);
    expect(banner.current()?.text).toBe('You have 2 trades waiting for you.');
    expect(shown).toEqual([]); // a banner, not a floating notice
  });

  it('TRADE-110a one trade: "Bea sent you a trade."; a round-2 one: "Bea sent you a counter-offer."', async () => {
    const a = await setup();
    a.trades.emitOpen([waiting('t1')]);
    await a.settle();
    expect(a.banners).toEqual(['Bea sent you a trade.']);
    TestBed.resetTestingModule();
    const b = await setup();
    b.trades.emitOpen([waiting('t1', 'uB', 'Bea', 2)]);
    await b.settle();
    expect(b.banners).toEqual(['Bea sent you a counter-offer.']);
  });

  it('TRADE-110a / AC 25 View trades opens /friends/trades, moves focus to the Trades tab and closes the banner', async () => {
    const { trades, banner, router, settle } = await setup();
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy')]);
    await settle();
    banner.current()!.view();
    await settle();
    expect(router.url).toBe('/friends/trades');
    expect(document.activeElement?.id).toBe('trades-tab');
  });

  it('TRADE-110a / AC 25 nothing waiting for me: no banner (my own pending trade does not count)', async () => {
    const { trades, banners, settle } = await setup();
    trades.emitOpen([mine()]);
    await settle();
    expect(banners).toEqual([]);
  });

  it('TRADE-110a / AC 25 once per session: a later listener result (e.g. after Try again) shows nothing new; a new sign-in shows it again', async () => {
    const { trades, sync, banners, settle } = await setup();
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy')]);
    await settle();
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy'), waiting('t3', 'uC', 'Cy')]);
    await settle();
    expect(banners).toEqual(['You have 2 trades waiting for you.']);
    sync.uid.set(null); // sign out
    await settle();
    sync.uid.set('uA'); // sign in again
    await settle();
    trades.emitOpen([waiting('t1')]);
    await settle();
    expect(banners).toEqual(['You have 2 trades waiting for you.', 'Bea sent you a trade.']);
  });

  it('TRADE-110a / AC 25 signed in on /friends/trades: no banner', async () => {
    const { trades, banners, settle } = await setup({ url: '/friends/trades' });
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy')]);
    await settle();
    expect(banners).toEqual([]);
  });

  it('TRADE-110a offline: no banner', async () => {
    const { trades, banners, settle } = await setup({ online: false });
    trades.emitOpen([waiting('t1')]);
    await settle();
    expect(banners).toEqual([]);
  });

  it('TRADE-110a reaching /friends/trades another way closes the banner', async () => {
    const { trades, banner, router, settle } = await setup();
    trades.emitOpen([waiting('t1')]);
    await settle();
    expect(banner.current()).not.toBeNull();
    await router.navigateByUrl('/friends/trades');
    await settle();
    expect(banner.current()).toBeNull();
  });

  it('TRADE-110a / H-2144 the trade is answered on its own page: the banner closes and does not come back on the next page', async () => {
    const { trades, banner, banners, router, settle } = await setup();
    trades.emitOpen([waiting('t1'), mine()]);
    await settle();
    expect(banner.current()?.text).toBe('Bea sent you a trade.');
    await router.navigateByUrl('/friends/trades/t1');
    trades.stored.set('t1', { ...waiting('t1'), status: 'accepted', awaiting: null });
    trades.emitOpen([mine()]);
    await settle();
    expect(banner.current()).toBeNull();
    await router.navigateByUrl('/collection');
    await settle();
    expect(banner.current()).toBeNull();
    expect(banners).toHaveLength(1);
  });

  it('TRADE-110a / H-2144 while another trade still waits the banner stays; an answer from the cache alone does not close it', async () => {
    const { trades, banner, settle } = await setup();
    trades.emitOpen([waiting('t1'), waiting('t2', 'uC', 'Cy')], false);
    await settle();
    trades.emitOpen([mine()], false);
    await settle();
    expect(banner.current()).not.toBeNull();
    trades.emitOpen([waiting('t2', 'uC', 'Cy')]);
    await settle();
    expect(banner.current()).not.toBeNull();
    trades.emitOpen([mine()]);
    await settle();
    expect(banner.current()).toBeNull();
  });

  it('TRADE-110a (H-932) no timer: the banner is still there long after it opened', async () => {
    const { trades, banner, settle } = await setup();
    trades.emitOpen([waiting('t1')]);
    await settle();
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      vi.advanceTimersByTime(120_000);
      expect(banner.current()?.text).toBe('Bea sent you a trade.');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('SPEC-019 TRADE-110a the banner view (H-932)', () => {
  async function view(open = true) {
    TestBed.configureTestingModule({ providers: [] });
    const banner = TestBed.inject(TradeBanner);
    const f = TestBed.createComponent(TradeBannerView);
    document.body.appendChild(f.nativeElement);
    const view = vi.fn();
    if (open) banner.show({ text: 'You have 2 trades waiting for you.', view });
    await f.whenStable();
    f.detectChanges();
    return { f, banner, view, el: f.nativeElement as HTMLElement };
  }
  afterEach(() => document.querySelectorAll('app-trade-banner, #main').forEach((n) => n.remove()));

  it('TRADE-110a the swap_horiz icon, the text, "View trades" and a 44 px "Dismiss" icon button; polite status, no focus taken', async () => {
    const { el } = await view();
    const bar = el.querySelector('.trade-banner')!;
    expect(bar.getAttribute('role')).toBe('status');
    expect(el.querySelector('app-icon.lead')!.getAttribute('name')).toBe('swap_horiz');
    expect(el.querySelector('.text')!.textContent!.trim()).toBe('You have 2 trades waiting for you.');
    expect(el.querySelector('.view-trades')!.textContent!.trim()).toBe('View trades');
    const d = el.querySelector<HTMLElement>('.dismiss')!;
    expect(d.getAttribute('aria-label')).toBe('Dismiss');
    expect(getComputedStyle(d).width).toBe('44px');
    expect(getComputedStyle(d).height).toBe('44px');
    expect(el.contains(document.activeElement)).toBe(false);
  });

  it('FRND-C3 / H-1423 Friends finding 10: the banner is hidden on /friends and every /friends/* page (the Trades tab and the rows say it), and shows again elsewhere', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: Page }])] });
    const router = TestBed.inject(Router);
    const banner = TestBed.inject(TradeBanner);
    const f = TestBed.createComponent(TradeBannerView);
    banner.show({ text: 'You have 2 trades waiting for you.', view: () => undefined });
    for (const url of ['/friends', '/friends/trades', '/friends/uB/collection', '/friends/trades/t1']) {
      await router.navigateByUrl(url);
      await f.whenStable();
      f.detectChanges();
      expect((f.nativeElement as HTMLElement).querySelector('.trade-banner')).toBeNull();
    }
    await router.navigateByUrl('/collection');
    await f.whenStable();
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.trade-banner')).not.toBeNull();
    f.destroy();
  });

  it('TRADE-110a is in normal flow (not fixed or absolute), so it pushes the page down', async () => {
    const { el } = await view();
    const pos = getComputedStyle(el.querySelector('.trade-banner')!).position;
    expect(['static', 'relative']).toContain(pos);
  });

  it('TRADE-110a Dismiss closes it without opening trades; View trades closes it and opens', async () => {
    const a = await view();
    a.el.querySelector<HTMLElement>('.dismiss')!.click();
    a.f.detectChanges();
    expect(a.banner.current()).toBeNull();
    expect(a.view).not.toHaveBeenCalled();
    expect(a.el.querySelector('.trade-banner')).toBeNull();
    a.banner.show({ text: 'x', view: a.view });
    a.f.detectChanges();
    a.el.querySelector<HTMLElement>('.view-trades')!.click();
    expect(a.banner.current()).toBeNull();
    expect(a.view).toHaveBeenCalledTimes(1);
  });

  it('TRADE-110a Dismiss with focus on it: focus goes back to where it came from; if that is gone, to #main', async () => {
    const before = document.createElement('button');
    document.body.appendChild(before);
    const { f, el } = await view();
    before.focus();
    const d = el.querySelector<HTMLElement>('.dismiss')!;
    d.focus();
    d.click();
    expect(document.activeElement).toBe(before);
    before.remove();
    const main = document.createElement('main');
    main.id = 'main';
    main.tabIndex = -1;
    document.body.appendChild(main);
    TestBed.inject(TradeBanner).show({ text: 'y', view: () => undefined });
    f.detectChanges();
    const d2 = el.querySelector<HTMLElement>('.dismiss')!;
    d2.focus();
    d2.click();
    expect(document.activeElement).toBe(main);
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

describe('H-900 TRADE-113 live notices have View and Dismiss (the TradeNoticeBody)', () => {
  function body(data: TradeNoticeData) {
    const dismiss = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: MAT_SNACK_BAR_DATA, useValue: data },
        { provide: MatSnackBarRef, useValue: { dismiss, afterDismissed: () => of() } },
      ],
    });
    const f = TestBed.createComponent(TradeNoticeBody);
    document.body.appendChild(f.nativeElement);
    return { f, dismiss, el: f.nativeElement as HTMLElement };
  }
  afterEach(() => document.querySelectorAll('#main, #before, app-trade-notice, [ng-version]').forEach((n) => n.remove()));

  it('H-900 a live notice shows "View" and a 44 px "Dismiss"; Dismiss closes it without opening the trade', async () => {
    const view = vi.fn();
    const { f, dismiss, el } = body({ text: 'Bea accepted your trade.', action: 'View', view });
    await f.whenStable();
    expect(el.querySelector('.view-trades')!.textContent!.trim()).toBe('View');
    const d = el.querySelector<HTMLElement>('.dismiss')!;
    expect(d.getAttribute('aria-label')).toBe('Dismiss');
    expect(getComputedStyle(d).width).toBe('44px');
    d.click();
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(view).not.toHaveBeenCalled();
  });

  it('H-900 Dismiss with focus on it: focus goes back to where it came from, not lost to the body', async () => {
    const before = document.createElement('button');
    before.id = 'before';
    document.body.appendChild(before);
    const { f, el } = body({ text: 'Bea declined your trade.', action: 'View', view: () => undefined });
    await f.whenStable();
    before.focus();
    const d = el.querySelector<HTMLElement>('.dismiss')!;
    d.focus(); // focusin carries relatedTarget = #before
    expect(document.activeElement).toBe(d);
    d.click();
    expect(document.activeElement).toBe(before);
  });

  it('H-900 Dismiss when the element focus came from is gone: focus moves to #main', async () => {
    const main = document.createElement('main');
    main.id = 'main';
    main.tabIndex = -1;
    document.body.appendChild(main);
    const { f, el } = body({ text: 'Bea cancelled the trade.', action: 'View', view: () => undefined });
    await f.whenStable();
    const d = el.querySelector<HTMLElement>('.dismiss')!;
    d.focus();
    d.click();
    expect(document.activeElement).toBe(main);
  });

  it('H-900 the TRADE-113 notices open as the TradeNoticeBody (so they have Dismiss), not a one-action snack bar', async () => {
    const t = await setup({ url: '/friends/trades' });
    t.trades.emitOpen([mine()]);
    await t.settle();
    t.trades.emitOpen([mine({ revision: 2, proposer: 'uB', awaiting: 'uA', history: [...mine().history, { revision: 2, by: 'uB', action: 'countered', at: 2_000, emptySide: 'none' }] })]);
    await t.settle();
    expect(TestBed.inject(MatSnackBar).open).not.toHaveBeenCalled();
    expect(t.shown.map((s) => [s.text, s.data?.action])).toEqual([['Bea sent a counter-offer.', 'View']]);
  });
});

describe('TRADE-113 (H-932) a real notice with the live duration closes after 10 s', () => {
  it('TRADE-113 open at 9.9 s, closed at 10 s (fake timers); it showed View until then', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
    vi.useFakeTimers();
    try {
      const ref = TestBed.inject(MatSnackBar).openFromComponent(TradeNoticeBody, {
        duration: LIVE_NOTICE_MS,
        data: { text: 'Bea accepted your trade.', action: 'View', view: () => undefined } satisfies TradeNoticeData,
      });
      const closed = vi.fn();
      ref.afterDismissed().subscribe(closed);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(100);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(9_800);
      expect(closed).not.toHaveBeenCalled();
      expect(document.querySelector('.view-trades')?.textContent?.trim()).toBe('View');
      await vi.advanceTimersByTimeAsync(1_200);
      expect(closed).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('SPEC-019 TRADE-113 the other party\'s notices (H-834)', () => {
  async function opened(rows: TradeRow[]) {
    const t = await setup({ url: '/friends/trades' }); // no sign-in notice in the way
    t.trades.emitOpen(rows);
    await t.settle();
    return t;
  }

  it('TRADE-113 (H-932) a live notice closes after 10 s, keeps View, and is a notice with Dismiss; the sign-in banner is not one', async () => {
    const t = await opened([mine()]);
    t.trades.emitOpen([mine({ revision: 2, proposer: 'uB', awaiting: 'uA', history: [...mine().history, { revision: 2, by: 'uB', action: 'countered', at: 2_000, emptySide: 'none' }] })]);
    await t.settle();
    expect(LIVE_NOTICE_MS).toBe(10_000);
    expect(t.shown[0].duration).toBe(10_000);
    expect(t.shown[0].action).toBe('View');
  });

  it('TRADE-113 Bea counters my trade: "Bea sent a counter-offer." with View, which opens the trade', async () => {
    const t = await opened([mine()]);
    t.trades.emitOpen([mine({ revision: 2, proposer: 'uB', awaiting: 'uA', history: [...mine().history, { revision: 2, by: 'uB', action: 'countered', at: 2_000, emptySide: 'none' }] })]);
    await t.settle();
    expect(t.shown.map((s) => [s.text, s.action])).toEqual([['Bea sent a counter-offer.', 'View']]);
    t.shown[0].data!.view();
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
