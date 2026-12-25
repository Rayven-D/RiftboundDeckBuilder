import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FriendsBadge } from '../../core/friends/friends-badge';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, settle, type FakeSync } from '../../core/friends/testing/fake-friends';
import { FakeTradesRemote, tradeRow, withTrades } from '../../core/trades/testing/fake-trades';
import { FriendsGate } from './friends-gate';
import { FriendsPage, type FriendsTab } from './friends-page';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('Friends page (SPEC-018 FRND-004, FRND-005, H-832)', () => {
  let remote: FakeFriendsRemote;
  let sync: FakeSync;
  let notices: string[];
  let tradesRemote: FakeTradesRemote;

  async function render(opts: { username?: string | null; tab?: FriendsTab } = {}) {
    remote = new FakeFriendsRemote();
    tradesRemote = new FakeTradesRemote();
    sync = withTrades(fakeSync(remote, { username: opts.username }), tradesRemote); // H-834: the Trades tab lists trades
    notices = [];
    TestBed.configureTestingModule({
      imports: [FriendsPage],
      providers: [provideRouter([]), ...provideFakeFriends(sync)],
    });
    vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockImplementation((m: string) => {
      notices.push(m);
      return {} as never;
    });
    const fixture = TestBed.createComponent(FriendsPage);
    fixture.componentRef.setInput('tab', opts.tab ?? 'friends');
    await fixture.whenStable();
    await settle();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  async function update(fixture: { whenStable(): Promise<unknown> }) {
    await settle();
    await fixture.whenStable();
  }

  it('FRND-004 / AC 6 no username: only the line and Add username under the header; no listener runs', async () => {
    const { el } = await render({ username: null });
    expect(text(el.querySelector('h1'))).toBe('Friends');
    expect(text(el.querySelector('app-empty-state'))).toContain('Choose a username so friends can find you.');
    expect(Array.from(el.querySelectorAll('button')).map(text)).toEqual(['Add username']);
    expect(el.querySelector('.friends-tabs')).toBeNull();
    expect(remote.incoming.length + remote.outgoing.length + remote.friendLists.length).toBe(0);
  });

  it('FRND-004 / AC 6 when a name is saved the page shows its sections without a reload', async () => {
    const { fixture, el } = await render({ username: null });
    sync.username.set('Dee');
    await update(fixture);
    expect(el.querySelector('.friends-tabs')).not.toBeNull();
    expect(text(el.querySelector('.your-name'))).toContain('Your username: Dee');
  });

  it('FRND-005 (a), (b), (c) / AC 23 header: Add friend, your username with Copy, tab links with counts', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([
      { uid: 'uB', name: 'Zoë', createdAt: 1 },
      { uid: 'uC', name: 'Kai', createdAt: 2 },
    ]);
    remote.emitOutgoing([]);
    TestBed.inject(FriendsBadge).trades.set(1);
    await update(fixture);
    expect(text(el.querySelector('.add-friend'))).toBe('Add friend');
    expect(text(el.querySelector('.your-name strong'))).toBe('RJ Smith');
    expect(el.querySelector('.copy')?.getAttribute('aria-label')).toBe('Copy your username');
    const tabs = Array.from(el.querySelectorAll<HTMLAnchorElement>('.friends-tab'));
    expect(tabs.map((t) => text(t.querySelector('.tab-count')))).toEqual(['2', '1']);
    expect(tabs.map((t) => t.getAttribute('href'))).toEqual(['/friends', '/friends/trades']);
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
    expect(tabs[1].getAttribute('aria-current')).toBeNull();
    expect(text(tabs[0])).toBe('Friends, 2 waiting2'); // visible "Friends 2" (gap), name "Friends, 2 waiting" (hidden text in flow, H-1219)
  });

  it('FRND-005 (c) / AC 23 no counts at 0', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    await update(fixture);
    expect(Array.from(el.querySelectorAll('.friends-tab')).map(text)).toEqual(['Friends', 'Trades']);
  });

  it('FRND-005 (b) / AC 23 Copy puts the display name on the clipboard: "Username copied."', async () => {
    const { el } = await render();
    const write = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    el.querySelector<HTMLButtonElement>('.copy')?.click();
    await settle();
    expect(write).toHaveBeenCalledWith('RJ Smith');
    expect(notices).toEqual(['Username copied.']);
  });

  it('FRND-005 (d) / AC 1 requests: incoming with Decline and Accept, then outgoing "Waiting for {name}" with Cancel request', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([{ uid: 'uA', name: 'RJ Smith', createdAt: 1 }]);
    remote.emitOutgoing([{ uid: 'uC', name: 'Kai', createdAt: 2 }]);
    await update(fixture);
    expect(text(el.querySelector('#requests-heading'))).toBe('Requests');
    const incoming = el.querySelector('[data-list="incoming"] li');
    expect(text(incoming?.querySelector('.who'))).toBe('RJ Smithwants to be friends');
    expect(Array.from(incoming!.querySelectorAll('button')).map(text)).toEqual(['Decline', 'Accept']);
    expect(incoming!.querySelector('[data-action="accept"]')?.getAttribute('aria-label')).toBe('Accept RJ Smith’s request');
    const outgoing = el.querySelector('[data-list="outgoing"] li');
    expect(text(outgoing)).toContain('Waiting for Kai');
    expect(Array.from(outgoing!.querySelectorAll('button')).map(text)).toEqual(['Cancel request']);
  });

  it('FRND-005 (d) the Requests section is left out when both lists are empty; the empty friends line shows', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([]);
    await update(fixture);
    expect(el.querySelector('#requests-heading')).toBeNull();
    const block = el.querySelector('app-empty-state')!;
    expect(text(block.querySelector('h2'))).toBe('No friends yet.');
    expect(Array.from(block.querySelectorAll('button')).map(text)).toEqual(['Add friend']); // FRND-074 (a)
  });

  it('FRND-021 (a), (b) / AC 34 (H-1882) an empty answer from the cache: the placeholders stay, never "No friends yet."', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([], false);
    remote.emitOutgoing([], false);
    remote.emitFriends([], false);
    await update(fixture);
    expect(el.textContent).not.toContain('No friends yet.');
    expect(el.querySelector('.skeleton-delayed')).not.toBeNull();
    expect(el.querySelector('.load-failed')).toBeNull();
  });

  it('FRND-021 (c), (d) / AC 34 (H-1882) the list fails: the banner with Try again; a later answer shows the list and takes the banner away', async () => {
    const { fixture, el } = await render();
    // The 10 s limit sets the same state: listener-state.spec.ts.
    remote.friendLists[0].error();
    await update(fixture);
    const banner = el.querySelector('.load-failed')!;
    expect(banner.getAttribute('role')).toBe('alert');
    expect(text(banner.querySelector('p'))).toBe("Couldn't load your friends. Check your connection and try again.");
    expect(text(banner.querySelector('button'))).toBe('Try again');
    expect(el.querySelector('.skeleton-delayed')).toBeNull();
    expect(el.textContent).not.toContain('No friends yet.');
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(el.querySelectorAll('[data-list="friends"] > li')).toHaveLength(1);
  });

  it('FRND-074 (c) / AC 39 (H-1887) Try again keeps focus while it runs; once the list is there, focus is on the h1', async () => {
    const { fixture, el } = await render();
    remote.friendLists[0].error();
    await update(fixture);
    const button = el.querySelector<HTMLElement>('.load-failed button')!;
    button.focus();
    button.click();
    await update(fixture);
    expect(document.activeElement).toBe(button);
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([]);
    await update(fixture);
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(document.activeElement).toBe(el.querySelector('h1'));
  });

  it('FRND-021 (e) / AC 34 (H-1882) offline: "You\'re offline." with the last known list; with nothing known the block "Offline."', async () => {
    const { fixture, el } = await render();
    sync.online.set(false);
    await update(fixture);
    expect(text(el.querySelector('app-empty-state h2'))).toBe('Offline.');
    expect(el.querySelector('.offline-alert, .load-failed, .skeleton-delayed')).toBeNull();
    expect(el.textContent).not.toContain('No friends yet.');
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }], false);
    await update(fixture);
    const banner = el.querySelector('.offline-alert')!;
    expect(banner.getAttribute('role')).toBe('status');
    expect(text(banner)).toBe("You're offline.");
    expect(el.querySelectorAll('[data-list="friends"] > li')).toHaveLength(1);
    expect(el.querySelector('app-empty-state')).toBeNull();
  });

  it('FRND-005 (d) / FRND-021 friends sorted by name, each with a ⋮ "More for {name}"', async () => {
    const { fixture, el } = await render();
    remote.emitFriends([
      { uid: 'uB', username: 'Zoë' },
      { uid: 'uC', username: 'Kai' },
    ]);
    await update(fixture);
    const rows = Array.from(el.querySelectorAll('[data-list="friends"] li'));
    expect(rows.map((r) => text(r.querySelector('.name')))).toEqual(['Kai', 'Zoë']);
    expect(rows[0].querySelector('.more')?.getAttribute('aria-label')).toBe('More for Kai');
  });

  it('FRND-C2 (H-1423) with no requests the Friends h2 is dropped but the list section keeps the name "Friends"', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    expect(el.querySelector('#friends-heading')).toBeNull();
    const section = el.querySelector('[data-list="friends"]')!.closest('section')!;
    expect(section.getAttribute('aria-label')).toBe('Friends');
    expect(section.getAttribute('aria-labelledby')).toBeNull();
    remote.emitIncoming([{ uid: 'uC', name: 'Kai', createdAt: 1 }]);
    await update(fixture);
    expect(text(el.querySelector('#friends-heading'))).toBe('Friends');
    expect(el.querySelector('[data-list="friends"]')!.closest('section')!.getAttribute('aria-labelledby')).toBe('friends-heading');
  });

  it('FRND-C1 (H-1423) the username line shows on the Friends tab only, not on Trades', async () => {
    const { el } = await render({ tab: 'trades' });
    expect(el.querySelector('.your-name')).toBeNull();
    expect(el.querySelector('.copy')).toBeNull();
  });

  it('FRND-022 / H-1423 Friends finding 1: Remove friend, then Cancel puts focus back on the row\'s More button (restoreFocus), nothing removed', async () => {
    const { fixture, el } = await render();
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    const more = el.querySelector<HTMLElement>('[data-list="friends"] > li[data-uid="uB"] [data-action="more"]')!;
    expect(more).not.toBeNull();
    const dialog = TestBed.inject(MatDialog);
    let config: Record<string, unknown> | undefined;
    vi.spyOn(dialog, 'open').mockImplementation(((_c: unknown, c: Record<string, unknown>) => {
      config = c;
      return { afterClosed: () => of(false) };
    }) as never);
    (document.activeElement as HTMLElement | null)?.blur();
    const page = fixture.componentInstance as unknown as { remove(f: unknown, i: number): Promise<void> };
    await page.remove({ uid: 'uB', username: 'Zoë' }, 0);
    expect(config?.['restoreFocus']).toBe(more);
    expect(document.activeElement).toBe(more);
    expect(remote.calls).toEqual([]);
  });

  it('FRND-013 Accept calls acceptFriendRequest with the sender uid', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([{ uid: 'uA', name: 'RJ Smith', createdAt: 1 }]);
    remote.emitOutgoing([]);
    await update(fixture);
    remote.reply = () => ({ ok: true, name: 'RJ Smith' });
    el.querySelector<HTMLButtonElement>('[data-action="accept"]')?.click();
    await update(fixture);
    expect(remote.calls).toEqual([{ name: 'accept', arg: 'uA' }]);
    expect(notices).toEqual(["You're now friends with RJ Smith."]);
  });

  it('FRND-013 a failed call keeps the row with an inline error', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([{ uid: 'uA', name: 'RJ Smith', createdAt: 1 }]);
    remote.emitOutgoing([]);
    await update(fixture);
    remote.reply = () => ({ ok: false, code: 'internal' });
    el.querySelector<HTMLButtonElement>('[data-action="decline"]')?.click();
    await update(fixture);
    expect(text(el.querySelector('.row-error'))).toBe("Couldn't decline the request. Try again.");
  });

  it('FRND-022 / AC 8 Remove friend asks "Remove {name}?" with the spec text, then removes', async () => {
    const { fixture } = await render();
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    const dialog = TestBed.inject(MatDialog);
    let data: Record<string, unknown> | undefined;
    vi.spyOn(dialog, 'open').mockImplementation(((_c: unknown, config: { data: Record<string, unknown> }) => {
      data = config.data;
      return { afterClosed: () => of(true) };
    }) as never);
    const page = fixture.componentInstance as unknown as { remove(f: unknown, i: number): Promise<void> };
    await page.remove({ uid: 'uB', username: 'Zoë' }, 0);
    expect(data).toMatchObject({
      title: 'Remove Zoë?',
      body: "You'll stop seeing each other's collections, decks and wishlists.", // F5 (H-1423)
      confirm: 'Remove',
      danger: true,
    });
    expect(data?.['note']).toBeUndefined(); // no open trades (SPEC-019 not built yet)
    expect(remote.calls).toEqual([{ name: 'remove', arg: 'uB' }]);
    expect(notices).toEqual(['Zoë was removed from your friends.']);
  });

  it('FRND-022 with open trades the dialog adds "Your open trades with {name} will be cancelled."', async () => {
    const { fixture } = await render();
    const dialog = TestBed.inject(MatDialog);
    let data: Record<string, unknown> | undefined;
    vi.spyOn(dialog, 'open').mockImplementation(((_c: unknown, config: { data: Record<string, unknown> }) => {
      data = config.data;
      return { afterClosed: () => of(false) };
    }) as never);
    const page = fixture.componentInstance as unknown as {
      friendsSvc: { openTrades: { set(v: Map<string, number>): void } };
      remove(f: unknown, i: number): Promise<void>;
    };
    page.friendsSvc.openTrades.set(new Map([['uB', 1]]));
    await page.remove({ uid: 'uB', username: 'Zoë' }, 0);
    expect(data?.['note']).toBe('Your open trades with Zoë will be cancelled.');
    expect(remote.calls).toEqual([]); // Cancel: nothing removed
  });

  it('TRADE-004 (a) / TRADE-111 (H-834) each friend row has "Trade" (aria-label "Trade with {name}") opening /friends/trades/new?with=<uid>', async () => {
    const { fixture, el } = await render();
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    const trade = el.querySelector('[data-list="friends"] li a.trade')!;
    expect(text(trade)).toBe('Trade');
    expect(trade.getAttribute('aria-label')).toBe('Trade with Zoë');
    expect(trade.getAttribute('href')).toBe('/friends/trades/new?with=uB');
  });

  it('FRND-005 (e) / TRADE-111 (H-834) the Trades tab shows the trades list (its empty state when there are none) and marks Trades current; the tab has id trades-tab (TRADE-110a focus)', async () => {
    const { fixture, el } = await render({ tab: 'trades' });
    tradesRemote.emitOpen([]);
    await update(fixture);
    expect(el.querySelector('app-trades-list')).not.toBeNull();
    expect(el.querySelector('.friends-tab#trades-tab')).not.toBeNull();
    const tabs = Array.from(el.querySelectorAll('.friends-tab'));
    expect(tabs[1].getAttribute('aria-current')).toBe('page');
    expect(text(el.querySelector('app-empty-state'))).toContain('No trades yet');
    expect(el.querySelector('#friends-heading')).toBeNull();
  });
  describe('FRND-005 (f) / AC 25 "Trade waiting for you" chip (H-1125)', () => {
    // A = uA ("RJ Smith"); friends B (Zoë), C (Kai), D (Dee).
    const FRIENDS = [
      { uid: 'uB', username: 'Zoë' },
      { uid: 'uC', username: 'Kai' },
      { uid: 'uD', username: 'Dee' },
    ];
    const fromB = (id: string, updatedAt: number) =>
      tradeRow({ id, parties: ['uB', 'uA'], partyNames: { uA: 'RJ Smith', uB: 'Zoë' }, initiator: 'uB', proposer: 'uB', awaiting: 'uA', updatedAt });
    const toC = () => tradeRow({ id: 'tc', parties: ['uA', 'uC'], partyNames: { uA: 'RJ Smith', uC: 'Kai' }, awaiting: 'uC' });
    const row = (el: HTMLElement, name: string) =>
      Array.from(el.querySelectorAll('[data-list="friends"] > li')).find((li) => text(li.querySelector('.name')) === name)!;

    it(`AC 25 one trade from B waiting for A: chip on B's row only (outlined, swap_horiz), named "Trade waiting for you from Zoë", links to /friends/trades/t1; C (waiting for C) and D show none`, async () => {
      const { fixture, el } = await render();
      remote.emitFriends(FRIENDS);
      tradesRemote.emitOpen([fromB('t1', 2_000), toC()]);
      await update(fixture);
      const chip = row(el, 'Zoë').querySelector<HTMLAnchorElement>('a.trade-chip')!;
      expect(text(chip)).toBe('Trade waiting for you');
      expect(chip.querySelector('app-icon')?.getAttribute('name')).toBe('swap_horiz');
      expect(chip.getAttribute('aria-label')).toBe('Trade waiting for you from Zoë');
      expect(chip.getAttribute('href')).toBe('/friends/trades/t1');
      expect(chip.closest('.who')).not.toBeNull(); // under the name: on phones the row's muted second line
      expect(row(el, 'Kai').querySelector('.trade-chip')).toBeNull();
      expect(row(el, 'Dee').querySelector('.trade-chip')).toBeNull();
    });

    it('AC 25 two trades from B: "2 trades waiting for you" links to /friends/trades?with=uB; declining both removes the chip', async () => {
      const { fixture, el } = await render();
      remote.emitFriends(FRIENDS);
      tradesRemote.emitOpen([fromB('t2', 3_000), fromB('t1', 2_000), toC()]);
      await update(fixture);
      const chip = row(el, 'Zoë').querySelector<HTMLAnchorElement>('a.trade-chip')!;
      expect(text(chip)).toBe('2 trades waiting for you');
      expect(chip.getAttribute('aria-label')).toBe('2 trades waiting for you from Zoë');
      expect(chip.getAttribute('href')).toBe('/friends/trades?with=uB');
      // A declines t1 and t2: the listener drops them.
      tradesRemote.emitOpen([toC()]);
      await update(fixture);
      expect(el.querySelector('.trade-chip')).toBeNull();
    });

    it('AC 25 the chip stops the row click and adds nothing to the Trades tab count', async () => {
      const { fixture, el } = await render();
      remote.emitFriends(FRIENDS);
      tradesRemote.emitOpen([fromB('t1', 2_000)]);
      TestBed.inject(FriendsBadge).trades.set(1);
      await update(fixture);
      const li = row(el, 'Zoë');
      const rowClick = vi.fn();
      li.addEventListener('click', rowClick);
      const chip = li.querySelector<HTMLAnchorElement>('a.trade-chip')!;
      chip.addEventListener('click', (e) => e.preventDefault());
      // Ctrl-click: RouterLink leaves it to the browser (no navigation in the test); the row still must not see it.
      chip.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
      expect(rowClick).not.toHaveBeenCalled();
      expect(text(el.querySelectorAll('.friends-tab')[1].querySelector('.tab-count'))).toBe('1');
    });
  });
});

describe('Friends gate (SPEC-018 FRND-001, H-832)', () => {
  it('FRND-001 / AC 7 signed out: the heading and the sign-in panel, no page and no listener', async () => {
    const remote = new FakeFriendsRemote();
    const sync = fakeSync(remote);
    TestBed.configureTestingModule({
      imports: [FriendsGate],
      providers: [provideRouter([]), ...provideFakeFriends(sync, signal(false))],
    });
    const fixture = TestBed.createComponent(FriendsGate);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(text(el.querySelector('h1'))).toBe('Friends');
    expect(el.querySelector('app-sign-in-panel')).not.toBeNull();
    expect(el.querySelector('app-friends-page')).toBeNull();
  });
});
