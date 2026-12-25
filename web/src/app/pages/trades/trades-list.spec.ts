/**
 * H-834 SPEC-019 the Trades tab: TRADE-110, TRADE-111, TRADE-065 from a row, and AC 14 (groups, rows, History).
 * Ari = uA is signed in; Bea = uB, Cy = uC.
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { FakeFriendsRemote, fakeSync, provideFakeFriends } from '../../core/friends/testing/fake-friends';
import { FakeTradesRemote, tradeRow, withTrades } from '../../core/trades/testing/fake-trades';
import type { TradeLine, TradeRow } from '../../shared/trades/trades';
import { TradesList } from './trades-list';
import { clearOverlay, overlay, txt } from './testing/trade-harness';

const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });
const NOW = Date.now();

/** Bea asks Ari to answer: Ari gets 1, gives 2 (Bea proposed Lightning Rush ×1 for Ion Arc ×2). */
const fromBea = (): TradeRow =>
  tradeRow({ id: 't-bea', proposer: 'uB', awaiting: 'uA', initiator: 'uB', sending: [line('Lightning Rush', 'OGN-030', 1)], receiving: [line('Ion Arc', 'OGN-012', 2)], updatedAt: NOW - 5 * 60_000 });
/** Ari's gift to Cy, waiting for Cy. */
const giftToCy = (): TradeRow =>
  tradeRow({
    id: 't-cy',
    parties: ['uA', 'uC'],
    partyNames: { uA: 'Ari', uC: 'Cy' },
    awaiting: 'uC',
    sending: [line('Ion Arc', 'OGN-012', 1)],
    receiving: [],
    emptySide: 'receiving',
    updatedAt: NOW - 60 * 60_000,
  });
/** Ari's round-2 counter to Bea, waiting for Bea. */
const counterToBea = (): TradeRow => tradeRow({ id: 't-bea2', revision: 2, updatedAt: NOW - 2 * 60_000 });
const closed = (id: string, status: TradeRow['status'], closedAt: number, over: Partial<TradeRow> = {}): TradeRow =>
  tradeRow({ id, status, awaiting: null, closedAt, updatedAt: closedAt, ...over });

async function render(opts: { open?: TradeRow[] | 'fail' | 'none'; history?: { rows: TradeRow[]; more: boolean }[]; historyFails?: boolean; url?: string; friends?: { uid: string; username: string }[] } = {}) {
  clearOverlay();
  const friendsRemote = new FakeFriendsRemote();
  const trades = new FakeTradesRemote();
  if (opts.history) trades.historyPages = opts.history;
  trades.historyFails = !!opts.historyFails;
  const sync = withTrades(fakeSync(friendsRemote, { username: 'Ari', uid: 'uA' }), trades);
  TestBed.configureTestingModule({
    imports: [TradesList],
    providers: [provideRouter([]), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, ...provideFakeFriends(sync)],
  });
  const notices: string[] = [];
  vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockImplementation((m: string) => {
    notices.push(m);
    return {} as never;
  });
  if (opts.url) await TestBed.inject(Router).navigateByUrl(opts.url);
  const fixture = TestBed.createComponent(TradesList);
  const el = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    for (let i = 0; i < 5; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
      await new Promise((r) => setTimeout(r));
    }
  };
  await settle();
  if (opts.friends) friendsRemote.emitFriends(opts.friends);
  if (opts.open === 'fail') trades.openListeners.forEach((l) => l.error());
  else if (opts.open !== 'none') trades.emitOpen(opts.open ?? []);
  await settle();
  return { fixture, el, trades, sync, notices, settle, friendsRemote };
}

const rows = (el: HTMLElement, list: string) => Array.from(el.querySelectorAll(`[data-list="${list}"] > li`));
const heads = (el: HTMLElement) => Array.from(el.querySelectorAll('section h2')).map(txt);

describe('SPEC-019 the Trades tab (H-834)', () => {
  it('TRADE-111 / AC 14 groups in order: "Waiting for you" (Review), "Waiting for friends" (View, Cancel trade), "History"', async () => {
    const { el } = await render({ open: [giftToCy(), fromBea(), counterToBea()], history: [{ rows: [closed('t-old', 'accepted', NOW - 86_400_000)], more: false }] });
    expect(heads(el)).toEqual(['Waiting for you', 'Waiting for friends', 'History']);
    expect(rows(el, 'trades-you')).toHaveLength(1);
    expect(rows(el, 'trades-friends')).toHaveLength(2);
    expect(rows(el, 'trades-history')).toHaveLength(1);
    const you = rows(el, 'trades-you')[0];
    expect(txt(you.querySelector('.review'))).toBe('Review');
    expect(you.querySelector('.review')!.getAttribute('href')).toBe('/friends/trades/t-bea');
    const friend = rows(el, 'trades-friends')[0];
    expect(Array.from(friend.querySelectorAll('.actions a, .actions button')).map(txt)).toEqual(['View', 'Cancel trade']);
  });

  it('TRADE-111 / AC 14 / finding 9 a row: the friend, "New trade" or "Counter-offer", a relative time, and "You give a" then "You get b" (the editor\'s order)', async () => {
    const { el } = await render({ open: [fromBea(), counterToBea()] });
    const you = rows(el, 'trades-you')[0];
    expect(txt(you.querySelector('.name'))).toBe('Bea, New trade, 5 min ago,');
    expect(txt(you.querySelector('.summary'))).toBe('You give 2, You get 1');
    // H-1222: no hidden separator is a direct child of .name (it would be a flex item and push the time off the right edge).
    expect(you.querySelectorAll('.name > .sr-zero').length).toBe(0);
    expect(you.querySelector('time')!.getAttribute('datetime')).toBe(new Date(fromBea().updatedAt).toISOString());
    expect(txt(rows(el, 'trades-friends')[0].querySelector('.name'))).toBe('Bea, Counter-offer, 2 min ago,');
  });

  it('TRADE-014a / TRADE-111 / FRND-C14 / finding 7 a one-sided row: "You give 1", "You get 0" and one chip, "Gift" (no second One-sided tag; the link name says it once)', async () => {
    const { el } = await render({ open: [giftToCy()] });
    const r = rows(el, 'trades-friends')[0];
    expect(txt(r.querySelector('.summary'))).toBe('You give 1, You get 0, Gift');
    expect(r.querySelector('.one-sided-tag')).toBeNull();
    expect(r.querySelectorAll('app-meta-chip').length).toBe(2); // the round chip and the one kind chip
  });

  it('TRADE-111 / AC 14 History: closed trades newest first with their status ("Accepted", "Declined", "You cancelled"); 20 at a time with "Show older trades"', async () => {
    const page1 = [
      closed('h3', 'accepted', NOW - 60_000),
      closed('h2', 'declined', NOW - 120_000, { history: [{ revision: 1, by: 'uB', action: 'declined', at: NOW - 120_000 }] }),
    ];
    const page2 = [closed('h1', 'cancelled', NOW - 86_400_000 * 3, { cancelReason: 'byProposer', history: [{ revision: 1, by: 'uA', action: 'cancelled', at: 0 }] })];
    const { el, trades, settle } = await render({ history: [{ rows: page1, more: true }, { rows: page2, more: false }] });
    expect(rows(el, 'trades-history').map((r) => txt(r.querySelector('.closed-status .t')))).toEqual(['Accepted', 'Declined']);
    // The status element reads exactly its status; the hidden ", " sits before it, so the row still reads "<name>, Accepted" (H-1219).
    const first = rows(el, 'trades-history')[0];
    expect(first.querySelector('.closed-status')!.textContent).toBe('Accepted');
    expect(txt(first.querySelector('.name-group'))).toMatch(/^\S.*, Accepted,$/);
    expect(rows(el, 'trades-history')[0].querySelector('a')!.getAttribute('href')).toBe('/friends/trades/h3');
    expect(trades.historyCalls).toEqual([null]);
    (el.querySelector('.show-older') as HTMLElement).click();
    await settle();
    expect(trades.historyCalls).toHaveLength(2);
    expect(trades.historyCalls[1]).not.toBeNull(); // the cursor of page 1
    expect(rows(el, 'trades-history').map((r) => txt(r.querySelector('.closed-status .t')))).toEqual(['Accepted', 'Declined', 'You cancelled']);
    expect(el.querySelector('.show-older')).toBeNull();
  });

  it('TRADE-111 History is read only once the account is known (a cold load restores the session first), and again after a switch', async () => {
    const { el, sync, trades, settle } = await render({ history: [{ rows: [closed('h1', 'accepted', NOW - 60_000)], more: false }, { rows: [], more: false }] });
    expect(trades.historyCalls).toEqual([null]);
    sync.uid.set(null); // signed out: nothing is read, the rows go
    await settle();
    expect(trades.historyCalls).toHaveLength(1);
    expect(rows(el, 'trades-history')).toHaveLength(0);
    expect(el.querySelector('.load-failed')).toBeNull(); // never "Couldn't load your trade history" while the account is unknown
    sync.uid.set('uA');
    await settle();
    expect(trades.historyCalls).toEqual([null, null]);
  });

  it('TRADE-111 / T9 an empty tab: the heading "No trades yet" only', async () => {
    const { el } = await render();
    const empty = el.querySelector('app-empty-state')!;
    expect(txt(empty.querySelector('h2, h3, .heading'))).toBe('No trades yet');
    expect(txt(empty)).toBe('No trades yet');
    expect(el.querySelector('section.friends-section')).toBeNull();
  });

  it('TRADE-111 loading: the skeleton (aria-hidden), no empty state', async () => {
    const { el } = await render({ open: 'none' });
    expect(el.querySelector('.skeleton-delayed')!.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('app-empty-state')).toBeNull();
  });

  it('TRADE-111 / AC 33 (H-1882) an empty answer from the cache: the placeholders stay, never "No trades yet"; the server\'s empty answer shows it', async () => {
    const { el, trades, settle } = await render({ open: 'none' });
    trades.emitOpen([], false);
    await settle();
    expect(el.querySelector('.skeleton-delayed')).not.toBeNull();
    expect(el.textContent).not.toContain('No trades yet');
    trades.emitOpen([]);
    await settle();
    expect(txt(el.querySelector('app-empty-state h2'))).toBe('No trades yet');
  });

  it('TRADE-111 / AC 33 (H-1882) the listener fails: the banner, no "No trades yet"; a later answer shows the row without Try again', async () => {
    const { el, trades, settle } = await render({ open: 'fail' });
    expect(txt(el.querySelector('.load-failed p'))).toBe("Couldn't load your trades. Check your connection and try again.");
    expect(el.textContent).not.toContain('No trades yet');
    trades.emitOpen([fromBea()]);
    await settle();
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(rows(el, 'trades-you')).toHaveLength(1);
  });

  it('TRADE-111 (H-1882) History that can\'t be read never reads as "No trades yet"', async () => {
    const { el } = await render({ historyFails: true });
    expect(el.querySelector('.load-failed')).not.toBeNull();
    expect(el.textContent).not.toContain('No trades yet');
  });

  it('TRADE-111 / AC 33 (H-1882) offline: "You\'re offline." with the last known list; with nothing known the block "Offline."', async () => {
    const { el, sync, trades, settle } = await render({ open: 'none', historyFails: true });
    sync.online.set(false);
    await settle();
    expect(txt(el.querySelector('app-empty-state h2'))).toBe('Offline.');
    expect(el.querySelector('.offline-alert, .load-failed')).toBeNull();
    trades.emitOpen([fromBea()], false);
    await settle();
    expect(txt(el.querySelector('.offline-alert'))).toBe("You're offline.");
    expect(rows(el, 'trades-you')).toHaveLength(1);
    expect(el.querySelector('app-empty-state')).toBeNull();
  });

  it('TRADE-111 (H-1882) back online, a History read that failed runs again by itself', async () => {
    const { el, sync, trades, settle } = await render({ historyFails: true });
    sync.online.set(false);
    await settle();
    trades.historyFails = false;
    sync.online.set(true);
    await settle();
    expect(trades.historyCalls).toHaveLength(2);
    expect(el.querySelector('.load-failed')).toBeNull();
  });

  it('TRADE-110 the listener fails: "Couldn\'t load your trades…" (role alert) with Try again, which restarts it', async () => {
    const { el, trades, settle } = await render({ open: 'fail' });
    const alert = el.querySelector('.load-failed')!;
    expect(alert.getAttribute('role')).toBe('alert');
    expect(txt(alert.querySelector('p'))).toBe("Couldn't load your trades. Check your connection and try again.");
    const before = trades.openListeners.length;
    (alert.querySelector('button') as HTMLElement).click();
    await settle();
    expect(trades.openListeners.length).toBe(before); // the old one stopped, a new one started
    trades.emitOpen([fromBea()]);
    await settle();
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(rows(el, 'trades-you')).toHaveLength(1);
  });

  it('TRADE-111 History fails: "Couldn\'t load your trade history…" with Try again, which reads it again', async () => {
    const { el, trades, settle } = await render({ historyFails: true });
    expect(txt(el.querySelector('.load-failed p'))).toBe("Couldn't load your trade history. Check your connection and try again.");
    trades.historyFails = false;
    trades.historyPages = [{ rows: [], more: false }, { rows: [closed('h1', 'accepted', NOW - 60_000)], more: false }]; // call 1 failed
    (el.querySelector('.load-failed button') as HTMLElement).click();
    await settle();
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(rows(el, 'trades-history')).toHaveLength(1);
  });

  it('TRADE-065 / TRADE-111 Cancel trade from a row: the confirm "Cancel this trade?" / "Cy won\'t be able to accept it."; Cancel trade → cancelTrade and "Trade cancelled."', async () => {
    const { el, trades, notices, settle } = await render({ open: [giftToCy()] });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    const d = overlay()!.querySelector('app-confirm-dialog')!;
    expect(txt(d.querySelector('h2'))).toBe('Cancel this trade?');
    expect(txt(d.querySelector('.confirm-body'))).toBe("Cy won't be able to accept it.");
    expect([txt(d.querySelector('.cancel')), txt(d.querySelector('.confirm'))]).toEqual(['Keep trade', 'Cancel trade']);
    (d.querySelector('.confirm') as HTMLElement).click();
    await settle();
    expect(trades.calls).toEqual([{ name: 'cancel', input: { tradeId: 't-cy', expectedRevision: 1 } }]);
    expect(notices).toEqual(['Trade cancelled.']);
  });

  it('TRADE-065 / H-1423 Trades finding 2: after Cancel trade removes a row, focus goes to the "Waiting for friends" heading (never the page body)', async () => {
    const { el, settle, trades } = await render({ open: [giftToCy(), counterToBea()] });
    const cy = rows(el, 'trades-friends').find((r) => txt(r.querySelector('.name')).startsWith('Cy'))!;
    (cy.querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
    await settle();
    trades.emitOpen([counterToBea()]); // the watch drops the cancelled trade
    await settle();
    expect(rows(el, 'trades-friends')).toHaveLength(1);
    expect(document.activeElement).toBe(el.querySelector('#trades-friends-heading'));
  });

  it('TRADE-065 / H-1423 Trades finding 2: cancelling the last "Waiting for friends" row moves focus to the next group heading', async () => {
    const { el, settle, trades } = await render({ open: [giftToCy(), fromBea()] });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
    await settle();
    trades.emitOpen([fromBea()]);
    await settle();
    expect(el.querySelector('#trades-friends-heading')).toBeNull();
    const id = (document.activeElement as HTMLElement | null)?.id ?? '';
    expect(['trades-history-heading', 'trades-you-heading']).toContain(id);
  });

  it('TRADE-065 Keep trade sends nothing', async () => {
    const { el, trades, settle } = await render({ open: [giftToCy()] });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .cancel') as HTMLElement).click();
    await settle();
    expect(trades.calls).toEqual([]);
  });

  it('TRADE-065 / TRADE-150 a refused cancel shows its message under the row (role alert)', async () => {
    const { el, trades, notices, settle } = await render({ open: [giftToCy()] });
    trades.reply = () => ({ ok: false, code: 'failed-precondition', details: { reason: 'TRADE_CLOSED', status: 'accepted' } });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
    await settle();
    const err = rows(el, 'trades-friends')[0].querySelector('.row-error')!;
    expect(err.getAttribute('role')).toBe('alert');
    expect(txt(err)).not.toBe('');
    expect(notices).toEqual([]);
  });

  it('TRADE-101 offline: Cancel trade is aria-disabled and opens nothing', async () => {
    const { el, sync, trades, settle } = await render({ open: [giftToCy()] });
    sync.online.set(false);
    await settle();
    const b = rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement;
    expect(b.getAttribute('aria-disabled')).toBe('true');
    b.click();
    await settle();
    expect(overlay()?.querySelector('app-confirm-dialog') ?? null).toBeNull();
    expect(trades.calls).toEqual([]);
  });
});

describe('SPEC-019 TRADE-111 filter by friend, /friends/trades?with=<uid> (v0.1.13, H-1125; FRND-005 (f) AC 25)', () => {
  const FRIENDS = [
    { uid: 'uB', username: 'Bea' },
    { uid: 'uC', username: 'Cy' },
  ];
  const all = () => ({
    open: [giftToCy(), fromBea(), counterToBea()],
    history: [{ rows: [closed('t-old-b', 'declined', NOW - 86_400_000), closed('t-old-c', 'accepted', NOW - 2 * 86_400_000, { parties: ['uA', 'uC'], partyNames: { uA: 'Ari', uC: 'Cy' } })], more: false }],
    friends: FRIENDS,
  });
  const ids = (el: HTMLElement) =>
    Array.from(el.querySelectorAll<HTMLAnchorElement>('[data-list] a[href^="/friends/trades/t"]')).map((a) => a.getAttribute('href'));

  it(`TRADE-111 / AC 25 ?with=uB lists only Bea's trades in each group, under "Showing trades with Bea" and Show all trades (to /friends/trades)`, async () => {
    const { el } = await render({ ...all(), url: '/?with=uB' });
    expect(txt(el.querySelector('.filter-line'))).toBe('Showing trades with Bea');
    const showAll = el.querySelector<HTMLAnchorElement>('a.show-all')!;
    expect(txt(showAll)).toBe('Show all trades');
    expect(showAll.getAttribute('href')).toBe('/friends/trades');
    expect(heads(el)).toEqual(['Waiting for you', 'Waiting for friends', 'History']);
    expect(ids(el)).toEqual(['/friends/trades/t-bea', '/friends/trades/t-bea2', '/friends/trades/t-old-b']);
    expect(el.textContent).not.toContain('Cy');
  });

  it('TRADE-111 an empty group is left out under the filter: ?with=uC shows only "Waiting for friends" and History', async () => {
    const { el } = await render({ ...all(), url: '/?with=uC' });
    expect(txt(el.querySelector('.filter-line'))).toBe('Showing trades with Cy');
    expect(heads(el)).toEqual(['Waiting for friends', 'History']);
    expect(ids(el)).toEqual(['/friends/trades/t-cy', '/friends/trades/t-old-c']);
  });

  it('TRADE-111 a friend with no trades in any group: "No trades with {friend}." instead of the empty state', async () => {
    const { el } = await render({ ...all(), friends: [...FRIENDS, { uid: 'uD', username: 'Dee' }], url: '/?with=uD' });
    expect(txt(el.querySelector('.filter-line'))).toBe('Showing trades with Dee');
    expect(txt(el.querySelector('.no-trades-with'))).toBe('No trades with Dee.');
    expect(txt(el.querySelector('app-empty-state h2'))).toBe('No trades with Dee.'); // FRND-074 (a)
    expect(el.querySelectorAll('section.friends-section')).toHaveLength(0);
  });

  it('TRADE-111 an unknown or removed uid shows the unfiltered tab (no filter line)', async () => {
    const { el } = await render({ ...all(), url: '/?with=uZ' });
    expect(el.querySelector('.filter-line')).toBeNull();
    expect(el.querySelector('a.show-all')).toBeNull();
    expect(ids(el)).toHaveLength(5);
  });

  it('TRADE-111 without ?with= the tab is unfiltered and shows no filter line', async () => {
    const { el } = await render(all());
    expect(el.querySelector('.filter-line')).toBeNull();
    expect(ids(el)).toHaveLength(5);
  });
});
