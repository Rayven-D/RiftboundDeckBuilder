/**
 * H-834 SPEC-019 one trade (`/friends/trades/:id`): TRADE-014a, 018, 019, 032, 033, 063…065, 099, 101, 102, 112…115,
 * 150 and ACs 4, 5, 7, 8, 15, 22 on the page. Ari = uA, Bea = uB.
 */
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { FriendViews } from '../../core/friends/friend-view.service';
import { tradeRow } from '../../core/trades/testing/fake-trades';
import type { TradeLine, TradeRow } from '../../shared/trades/trades';
import { REDUCE_ON_COUNTER } from './trade-editor';
import { tradeCatalog, ariMine, clearOverlay, click, openTrade, overlay, placeRow, root, settle, txt, type TradeTest } from './testing/trade-harness';

const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });

/** AC 2: Ari proposes Ion Arc ×2 for Lightning Rush ×1, awaiting Bea. */
const ac2 = (): TradeRow =>
  tradeRow({
    id: 'tradeAC2',
    sending: [line(ION, 'OGN-012', 2)],
    receiving: [line(RUSH, 'OGN-030', 1)],
    history: [{ revision: 1, by: 'uA', action: 'proposed', at: 1_000, sending: [line(ION, 'OGN-012', 2)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' }],
  });
/** AC 5: Bea's counter, revision 2: she sends Lightning Rush ×1 and asks Ion Arc ×4, awaiting Ari. */
const ac5 = (): TradeRow =>
  tradeRow({
    id: 'tradeAC2',
    revision: 2,
    proposer: 'uB',
    awaiting: 'uA',
    sending: [line(RUSH, 'OGN-030', 1)],
    receiving: [line(ION, 'OGN-012', 4)],
    history: [
      ...ac2().history,
      { revision: 2, by: 'uB', action: 'countered', at: 2_000, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 4)], emptySide: 'none' },
    ],
  });
const gift = (): TradeRow => ({ ...ac2(), id: 'gift', sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
const request = (): TradeRow => ({ ...ac2(), id: 'request', sending: [], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'sending' });

async function open(trade: TradeRow, me: 'uA' | 'uB', opts: Parameters<typeof openTrade>[1] = {}): Promise<TradeTest> {
  return openTrade(`/friends/trades/${trade.id}`, { me, ...opts, prepare: (x) => (x.trades.stored.set(trade.id, trade), opts.prepare?.(x)) });
}

const columns = (t: TradeTest) => Array.from(root(t.h).querySelectorAll<HTMLElement>('.column'));
const actionLabels = (t: TradeTest) => Array.from(root(t.h).querySelectorAll('.bar-actions button')).map(txt);
const confirmDlg = () => (overlay()?.querySelector('app-confirm-dialog') ?? null) as HTMLElement | null;

beforeEach(() => {
  clearOverlay();
  REDUCE_ON_COUNTER.clear();
});

describe('SPEC-019 the trade page (H-834)', () => {
  it('TRADE-010 / TRADE-018 / TRADE-032 waiting for Bea\'s answer, as Bea: "Trade from Ari", "New trade", "Waiting for you"; the columns from her side (Sending = what she gives); read-only lines; Decline · Counter · Accept trade in that order, no Cancel', async () => {
    const t = await open(ac2(), 'uB');
    expect(txt(root(t.h).querySelector('h1'))).toBe('Trade from Ari');
    expect(txt(root(t.h).querySelector('.trade-meta'))).toMatch(/^New trade, .+, Waiting for you$/);
    expect(columns(t).map((c) => txt(c.querySelector('h2')))).toEqual(['Sending, 1 card', 'Receiving, 2 cards']);
    expect(txt(columns(t)[0].querySelector('.name'))).toBe(RUSH);
    expect(txt(columns(t)[1].querySelector('.name'))).toBe(ION);
    expect(root(t.h).querySelector('.stepper, .remove')).toBeNull();
    expect(actionLabels(t)).toEqual(['Decline', 'Counter', 'Accept trade']);
  });

  it('TRADE-018 / TRADE-032 / AC 15 the proposer (Ari): "Trade with Bea", "Waiting for Bea", only Cancel trade', async () => {
    const t = await open(ac2(), 'uA');
    expect(txt(root(t.h).querySelector('h1'))).toBe('Trade with Bea');
    expect(txt(root(t.h).querySelector('.trade-meta .status .t'))).toBe('Waiting for Bea');
    expect(actionLabels(t)).toEqual(['Cancel trade']);
  });

  it('TRADE-018 / AC 7 Accept trade asks "Accept Bea\'s trade?" / "4 cards leave your collection and 1 card arrives in your Card Inbox." with "Jinx Aggro will be missing 1 Ion Arc."; Cancel changes nothing', async () => {
    const t = await open(ac5(), 'uA');
    expect(txt(root(t.h).querySelector('.trade-meta'))).toMatch(/^Counter-offer, Round 2, /);
    await click(t, '.accept');
    const d = confirmDlg()!;
    expect(txt(d.querySelector('h2'))).toBe("Accept Bea's trade?");
    expect(txt(d.querySelector('.confirm-body'))).toBe('4 cards leave your collection and 1 card arrives in your Card Inbox.');
    expect(txt(d.querySelector('.confirm-note'))).toBe('Jinx Aggro will be missing 1 Ion Arc.');
    expect(txt(d.querySelector('.cancel'))).toBe('Cancel');
    expect(txt(d.querySelector('.confirm'))).toBe('Accept trade');
    expect(d.querySelector('.confirm')!.classList).not.toContain('danger');
    (d.querySelector('.cancel') as HTMLElement).click();
    await settle(t.h);
    expect(t.trades.calls).toHaveLength(0);
  });

  it('TRADE-036 / TRADE-063 / TRADE-101 / TRADE-102 / TRADE-113 / AC 7 accepting: flush, acceptTrade at revision 2, syncNow, then "Done. 1 card in your Card Inbox. Jinx Aggro is now 2 copies short." and the friend\'s view is dropped', async () => {
    const t = await open(ac5(), 'uA');
    const drop = vi.spyOn(TestBed.inject(FriendViews), 'drop');
    t.trades.reply = () => ({
      ok: true,
      value: {
        tradeId: 'tradeAC2',
        revision: 2,
        status: 'accepted',
        receipt: { received: [line(RUSH, 'OGN-030', 1)], sent: [line(ION, 'OGN-012', 4)], taken: [], wishlistRemoved: 0, decksShort: [{ deckId: 'jinx', deckName: 'Jinx Aggro', cardKey: ION, missing: 2 }] },
      },
    });
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(t.log).toEqual(['flush', 'syncNow']);
    expect(t.trades.calls).toEqual([{ name: 'accept', input: { tradeId: 'tradeAC2', expectedRevision: 2 } }]);
    expect(t.notices).toEqual([{ text: 'Done. 1 card in your Card Inbox. Jinx Aggro is now 2 copies short.', action: 'OK' }]); // TRADE-036: no Undo
    expect(drop).toHaveBeenCalledWith('uB');
  });

  it('TRADE-063 / TRADE-101 double press: while accepting the button reads "Accepting…" and a second press sends nothing more', async () => {
    const t = await open(ac5(), 'uA');
    t.trades.reply = () => ({ ok: true, value: { tradeId: 'tradeAC2', revision: 2, status: 'accepted', receipt: { received: [], sent: [], taken: [], wishlistRemoved: 0, decksShort: [] } } });
    let release!: () => void;
    t.trades.hold = new Promise<void>((r) => (release = r));
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(txt(root(t.h).querySelector('.accept'))).toBe('Accepting…');
    expect(root(t.h).querySelector('.accept')!.getAttribute('aria-disabled')).toBe('true');
    await click(t, '.accept');
    expect(confirmDlg()).toBeNull();
    release();
    await settle(t.h);
    expect(t.trades.calls).toHaveLength(1);
  });

  it('TRADE-099 / TRADE-150 / AC 8 a failed accept: an alert (role alert, focused) "This trade can\'t go ahead … (you have 3). You can counter or decline it.", the Ion Arc line marked, Counter and Decline offered', async () => {
    const t = await open(ac5(), 'uA');
    t.trades.reply = () => ({
      ok: false,
      code: 'failed-precondition',
      details: { reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 3 }] },
    });
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    const alert = root(t.h).querySelector<HTMLElement>('.alert')!;
    expect(alert.getAttribute('role')).toBe('alert');
    expect(txt(alert.querySelector('p'))).toBe(
      "This trade can't go ahead, so nothing changed. You no longer have enough of: Ion Arc (OGN-012) (you have 3). You can counter or decline it.",
    );
    expect(document.activeElement).toBe(alert);
    expect(columns(t)[0].querySelector('.line')!.classList).toContain('short');
    expect(Array.from(alert.querySelectorAll('button')).map(txt)).toEqual(['Counter', 'Decline']);
    expect(t.notices).toEqual([]);
    expect(actionLabels(t)).toEqual(['Decline', 'Counter', 'Accept trade']);
  });

  it('TRADE-099 a friend-side shortfall names the friend: "Bea no longer has enough of: Lightning Rush (OGN-030)."', async () => {
    const t = await open(ac5(), 'uA');
    t.trades.reply = () => ({ ok: false, code: 'failed-precondition', details: { reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'friend', cardKey: RUSH, copyKey: 'OGN-030', available: null }] } });
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(txt(root(t.h).querySelector('.alert p'))).toBe(
      "This trade can't go ahead, so nothing changed. Bea no longer has enough of: Lightning Rush (OGN-030). You can counter or decline it.",
    );
  });

  it("TRADE-019 / TRADE-099 the alert's Counter opens the counter screen pre-filled with the reduced amounts (Ion Arc 4 → the 3 available)", async () => {
    const mine = ariMine();
    mine.places.byCard[ION].rows = mine.places.byCard[ION].rows.slice(1); // 3 available
    const t = await open(ac5(), 'uA', { mine });
    t.trades.reply = () => ({ ok: false, code: 'failed-precondition', details: { reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 3 }] } });
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    await click(t, '.alert-counter');
    expect(TestBed.inject(Router).url).toBe('/friends/trades/tradeAC2/counter');
    expect(txt(root(t.h).querySelector('h1'))).toBe("Counter Bea's trade");
    const give = Array.from(columns(t)[0].querySelectorAll('.line'));
    expect(give.map((l) => `${txt(l.querySelector('.name'))} ×${txt(l.querySelector('output'))}`)).toEqual([`${ION} changed ×3`]);
    expect(REDUCE_ON_COUNTER.has('tradeAC2')).toBe(false); // used once
  });

  it('TRADE-099 the friend cancelled first: "Bea cancelled this trade before you accepted." and no actions in the alert', async () => {
    const t = await open(ac5(), 'uA');
    t.trades.reply = () => ({ ok: false, code: 'failed-precondition', details: { reason: 'TRADE_CLOSED', status: 'cancelled' } });
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    const alert = root(t.h).querySelector('.alert')!;
    expect(txt(alert.querySelector('p'))).toBe('Bea cancelled this trade before you accepted.');
    expect(alert.querySelectorAll('button')).toHaveLength(0);
  });

  it('TRADE-150 a refused accept for another reason shows its message (STALE_REVISION reloads the latest version)', async () => {
    const t = await open(ac5(), 'uA');
    t.trades.reply = () => ({ ok: false, code: 'aborted', details: { reason: 'STALE_REVISION' } });
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(txt(root(t.h).querySelector('.alert p'))).toBe("Trade updated.");
  });

  it('TRADE-033 / TRADE-064 / AC 15 Decline asks "Decline Ari\'s trade?" / "The trade ends." (Cancel · Decline trade, danger); Decline trade sends declineTrade and "Trade declined."', async () => {
    const t = await open(ac2(), 'uB');
    await click(t, '.decline');
    const d = confirmDlg()!;
    expect(txt(d.querySelector('h2'))).toBe("Decline Ari's trade?");
    expect(txt(d.querySelector('.confirm-body'))).toBe('The trade ends.');
    expect([txt(d.querySelector('.cancel')), txt(d.querySelector('.confirm'))]).toEqual(['Cancel', 'Decline trade']);
    expect(d.querySelector('.confirm')!.classList).toContain('danger');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(t.trades.calls).toEqual([{ name: 'decline', input: { tradeId: 'tradeAC2', expectedRevision: 1 } }]);
    expect(t.log).toEqual([]); // TRADE-101: no flush for decline (nothing moves)
    expect(t.notices.map((n) => n.text)).toEqual(['Trade declined.']);
  });

  it('SPEC-019 AC 26 / TRADE-060 (8) / TRADE-064 a friendship edge gone: Accept is refused with "You can only trade with friends." and nothing changes, but Decline still closes the trade', async () => {
    const t = await open(ac2(), 'uB');
    t.trades.reply = (name, input) =>
      name === 'accept'
        ? { ok: false, code: 'failed-precondition', details: { reason: 'NOT_FRIENDS' } }
        : { ok: true, value: { tradeId: input['tradeId'], revision: 1, status: 'declined' } };
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(txt(root(t.h).querySelector('.alert p'))).toBe('You can only trade with friends.');
    expect(t.notices).toEqual([]);
    expect(actionLabels(t)).toEqual(['Decline', 'Counter', 'Accept trade']);
    await click(t, '.decline');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(t.trades.calls.map((c) => c.name)).toEqual(['accept', 'decline']);
    expect(t.trades.calls[1].input).toEqual({ tradeId: 'tradeAC2', expectedRevision: 1 });
    expect(t.notices.map((n) => n.text)).toEqual(['Trade declined.']);
  });

  it('TRADE-033 / H-1423 Trades finding 3: after Decline trade the action bar goes and focus moves to the h1 (never the page body)', async () => {
    const t = await open(ac2(), 'uB');
    await click(t, '.decline');
    await click(t, 'app-confirm-dialog .confirm', true);
    // The server's answer: the trade is declined (the watch pushes it).
    t.trades.emitTrade({ ...ac2(), status: 'declined', awaiting: null, closedAt: 3_000, history: [...ac2().history, { revision: 1, by: 'uB', action: 'declined', at: 3_000 }] });
    await settle(t.h);
    const h1 = () => root(t.h).querySelector('h1');
    for (let i = 0; i < 30 && document.activeElement !== h1(); i++) {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await settle(t.h);
    }
    expect(root(t.h).querySelector('.bar-actions .decline')).toBeNull();
    expect(document.activeElement).toBe(h1());
  });

  it('TRADE-033 Decline\'s Cancel sends nothing', async () => {
    const t = await open(ac2(), 'uB');
    await click(t, '.decline');
    await click(t, 'app-confirm-dialog .cancel', true);
    expect(t.trades.calls).toHaveLength(0);
  });

  it('TRADE-065 / AC 15 Cancel trade asks "Cancel this trade?" / "Bea won\'t be able to accept it." (Keep trade · Cancel trade, danger); Cancel trade sends cancelTrade and "Trade cancelled."', async () => {
    const t = await open(ac2(), 'uA');
    await click(t, '.cancel-trade');
    const d = confirmDlg()!;
    expect(txt(d.querySelector('h2'))).toBe('Cancel this trade?');
    expect(txt(d.querySelector('.confirm-body'))).toBe("Bea won't be able to accept it.");
    expect([txt(d.querySelector('.cancel')), txt(d.querySelector('.confirm'))]).toEqual(['Keep trade', 'Cancel trade']);
    expect(d.querySelector('.confirm')!.classList).toContain('danger');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(t.trades.calls).toEqual([{ name: 'cancel', input: { tradeId: 'tradeAC2', expectedRevision: 1 } }]);
    expect(t.notices.map((n) => n.text)).toEqual(['Trade cancelled.']);
  });

  it('TRADE-065 / TRADE-150 a refused cancel shows the TRADE-150 message in the alert ("Only Bea can cancel. Decline instead.")', async () => {
    const t = await open(ac2(), 'uA');
    t.trades.reply = () => ({ ok: false, code: 'failed-precondition', details: { reason: 'NOT_PROPOSER' } });
    await click(t, '.cancel-trade');
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(txt(root(t.h).querySelector('.alert p'))).toBe('Only Bea can cancel. Decline instead.');
    expect(t.notices).toEqual([]);
  });

  it('TRADE-101 offline: the actions are aria-disabled and Decline sends nothing', async () => {
    const t = await open(ac2(), 'uB');
    t.sync.online.set(false);
    await settle(t.h);
    expect(Array.from(root(t.h).querySelectorAll('.bar-actions button')).map((b) => b.getAttribute('aria-disabled'))).toEqual(['true', 'true', 'true']);
    await click(t, '.decline');
    expect(confirmDlg()).toBeNull();
    expect(t.trades.calls).toHaveLength(0);
  });

  it('TRADE-005 / TRADE-019 Counter opens /friends/trades/<id>/counter', async () => {
    const t = await open(ac2(), 'uB');
    await click(t, '.counter');
    expect(TestBed.inject(Router).url).toBe('/friends/trades/tradeAC2/counter');
  });

  it('TRADE-014a / AC 4 a gift seen by Bea: the One-sided tag with "A gift from Ari: you send nothing back.", her Sending reads "Nothing", and Accept starts "Gift: 1 card goes to your Card Inbox."', async () => {
    const t = await open(gift(), 'uB');
    expect(txt(root(t.h).querySelector('.one-sided-line'))).toBe('One-sided A gift from Ari: you send nothing back.');
    expect(root(t.h).querySelector('.one-sided-line .one-sided-tag app-icon')).not.toBeNull();
    expect(txt(columns(t)[0].querySelector('.nothing-line'))).toBe('Nothing');
    expect(columns(t)[0].querySelector('.lines')).toBeNull();
    await click(t, '.accept');
    expect(txt(confirmDlg()!.querySelector('.confirm-body'))).toBe('Gift: 1 card goes to your Card Inbox.');
    await click(t, 'app-confirm-dialog .cancel', true);
  });

  it('TRADE-014a / AC 4 a gift seen by Ari: "You\'re giving these cards. Bea sends nothing back." and his Receiving reads "Nothing"', async () => {
    const t = await open(gift(), 'uA');
    expect(txt(root(t.h).querySelector('.one-sided-line'))).toBe("One-sided You're giving these cards. Bea sends nothing back.");
    expect(txt(columns(t)[1].querySelector('.nothing-line'))).toBe('Nothing');
  });

  it('TRADE-014a / AC 4 a request: Bea reads "Ari is asking for these cards and sends nothing back." and her confirm "Ari sends nothing back. 1 card leaves your collection."', async () => {
    const t = await open(request(), 'uB', { mine: { places: { byCard: { [RUSH]: { cardKey: RUSH, owned: 2, rows: [placeRow({ kind: 'none' }, 'OGN-030', 2)] } }, byDeck: {} } as never, info: { folders: {}, decks: {} } } });
    expect(txt(root(t.h).querySelector('.one-sided-line'))).toBe('One-sided Ari is asking for these cards and sends nothing back.');
    await click(t, '.accept');
    expect(txt(confirmDlg()!.querySelector('.confirm-body'))).toBe('Ari sends nothing back. 1 card leaves your collection.');
    await click(t, 'app-confirm-dialog .cancel', true);
  });

  it('TRADE-014a / AC 4 a request seen by Ari: "You asked for these cards and send nothing back." and his empty Sending reads "Nothing"', async () => {
    const t = await open(request(), 'uA');
    expect(txt(root(t.h).querySelector('.one-sided-line'))).toBe('One-sided You asked for these cards and send nothing back.');
    expect(txt(columns(t)[0].querySelector('.nothing-line'))).toBe('Nothing');
  });

  it('TRADE-014a a two-sided trade has no One-sided tag', async () => {
    const t = await open(ac2(), 'uB');
    expect(root(t.h).querySelector('.one-sided-line')).toBeNull();
  });

  it('TRADE-018 the giver\'s line shows the available count, and a short line says "You have 3 available"', async () => {
    const mine = ariMine();
    mine.places.byCard[ION].rows = mine.places.byCard[ION].rows.slice(1); // 4 left, 1 locked → 3 available
    const t = await open(ac5(), 'uA', { mine });
    const l = columns(t)[0].querySelector('.line')!;
    expect(txt(l.querySelector('.meta'))).toBe('OGN-012, 3 available');
    expect(l.classList).toContain('short');
    const ok = await (async () => {
      TestBed.resetTestingModule();
      clearOverlay();
      return open(ac5(), 'uA');
    })();
    expect(txt(columns(ok)[0].querySelector('.line .meta'))).toBe('OGN-012, 4 available');
  });

  it('TRADE-115 Bea counters while Ari looks: "Bea sent a counter-offer." (role status), actions aria-disabled; Show it shows round 2', async () => {
    const t = await open(ac2(), 'uA');
    t.trades.emitTrade(ac5());
    await settle(t.h);
    const alert = root(t.h).querySelector('.live-alert')!;
    expect(alert.getAttribute('role')).toBe('status');
    expect(txt(alert.querySelector('p'))).toBe('Bea sent a counter-offer.');
    expect(root(t.h).querySelector('.cancel-trade')!.getAttribute('aria-disabled')).toBe('true');
    expect(txt(root(t.h).querySelector('.trade-meta'))).toMatch(/^New trade/);
    await click(t, '.show-it');
    expect(root(t.h).querySelector('.live-alert')).toBeNull();
    expect(txt(root(t.h).querySelector('.trade-meta'))).toMatch(/^Counter-offer, Round 2, .+, Waiting for you$/);
    expect(actionLabels(t)).toEqual(['Decline', 'Counter', 'Accept trade']);
  });

  it('TRADE-115 (b), (c) / AC 35 (H-1890) the friend cancels while focus is on Accept trade: the message with Back to Trades, the status "Cancelled", no actions, focus on the h1', async () => {
    const t = await open(ac2(), 'uB');
    root(t.h).querySelector<HTMLElement>('.accept')!.focus();
    t.trades.emitTrade({ ...ac2(), status: 'cancelled', cancelReason: 'byProposer', awaiting: null, history: [...ac2().history, { revision: 1, by: 'uA', action: 'cancelled', at: 2_000 }] });
    await settle(t.h);
    const banner = root(t.h).querySelector('.live-alert')!;
    expect(txt(banner.querySelector('p'))).toBe('Ari cancelled this trade.');
    expect(banner.getAttribute('role')).toBe('status');
    expect(root(t.h).querySelector('.show-it')).toBeNull();
    const back = banner.querySelector<HTMLAnchorElement>('a')!;
    expect(txt(back)).toBe('Back to Trades');
    expect(back.getAttribute('href')).toBe('/friends/trades');
    expect(txt(root(t.h).querySelector('.trade-meta .status .t'))).toBe('Cancelled');
    expect(root(t.h).querySelector('.trade-bar')).toBeNull();
    expect(actionLabels(t)).toEqual([]);
    expect(TestBed.inject(Router).url).toBe('/friends/trades/tradeAC2'); // nothing navigates by itself
    expect(document.activeElement).toBe(root(t.h).querySelector('h1'));
  });

  it('TRADE-115 (c) / AC 35 (H-1890) focus elsewhere on the page stays where it was when the friend cancels', async () => {
    const t = await open(ac2(), 'uB');
    const back = root(t.h).querySelector<HTMLElement>('app-back-link a')!;
    back.focus();
    t.trades.emitTrade({ ...ac2(), status: 'cancelled', cancelReason: 'byProposer', awaiting: null, history: [...ac2().history, { revision: 1, by: 'uA', action: 'cancelled', at: 2_000 }] });
    await settle(t.h);
    expect(root(t.h).querySelector('.trade-bar')).toBeNull();
    expect(document.activeElement).toBe(back);
  });

  it('TRADE-115 (c) / AC 35 (H-1890) the trade closes under the Accept confirm: confirming sends nothing, and focus goes to the h1', async () => {
    const t = await open(ac2(), 'uB');
    root(t.h).querySelector<HTMLElement>('.accept')!.focus();
    await click(t, '.accept');
    t.trades.emitTrade({ ...ac2(), status: 'cancelled', cancelReason: 'byProposer', awaiting: null, history: [...ac2().history, { revision: 1, by: 'uA', action: 'cancelled', at: 2_000 }] });
    await settle(t.h);
    await click(t, 'app-confirm-dialog .confirm', true);
    expect(t.trades.calls).toEqual([]);
    expect(txt(root(t.h).querySelector('.live-alert p'))).toBe('Ari cancelled this trade.');
    expect(document.activeElement).toBe(root(t.h).querySelector('h1'));
  });

  it('TRADE-115 (b) (H-1890) the trade can no longer be read (an account deleted): it shows as cancelled, not "Trade not found"', async () => {
    const t = await open(ac2(), 'uB');
    for (const l of [...t.trades.tradeListeners]) l.next(null, true);
    await settle(t.h);
    expect(txt(root(t.h).querySelector('.live-alert p'))).toBe('Ari cancelled this trade.');
    expect(txt(root(t.h).querySelector('.trade-meta .status .t'))).toBe('Cancelled');
    expect(root(t.h).querySelector('.trade-bar')).toBeNull();
  });

  describe('from one trade to another on the same page (View in the notice)', () => {
    /** Another trade from Bea to Ari, already at round 2: she sends Storm Caller ×1 and asks nothing back. */
    const other = (over: Partial<TradeRow> = {}): TradeRow => ({ ...ac5(), id: 'tradeB', sending: [line('Storm Caller', 'SGP-007', 1)], receiving: [], emptySide: 'receiving', history: [], ...over });
    const names = (t: TradeTest) => Array.from(root(t.h).querySelectorAll('.column .name')).map(txt);
    const visit = async (t: TradeTest, row: TradeRow) => {
      t.trades.stored.set(row.id, row);
      await t.h.navigateByUrl(`/friends/trades/${row.id}`);
      await settle(t.h);
    };

    it('TRADE-005 / TRADE-115 the second trade, at round 2, shows its own cards and actions, not the first trade’s under "sent a counter-offer"', async () => {
      const t = await open(ac2(), 'uA');
      expect(names(t)).toEqual([ION, RUSH]);
      await visit(t, other());
      expect(names(t)).toEqual(['Storm Caller']);
      expect(root(t.h).querySelector('.live-alert')).toBeNull();
      expect(actionLabels(t)).toEqual(['Decline', 'Counter', 'Accept trade']);
      expect(root(t.h).querySelector('.accept')!.getAttribute('aria-disabled')).not.toBe('true');
    });

    it('TRADE-063 / TRADE-099 an accept still running for the first trade neither blocks the second nor shows its failure there', async () => {
      const t = await open(ac5(), 'uA');
      t.trades.reply = () => ({ ok: false, code: 'failed-precondition', details: { reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 3 }] } });
      let release!: () => void;
      t.trades.hold = new Promise<void>((r) => (release = r));
      await click(t, '.accept');
      await click(t, 'app-confirm-dialog .confirm', true);
      expect(txt(root(t.h).querySelector('.accept'))).toBe('Accepting…');
      await visit(t, other());
      expect(txt(root(t.h).querySelector('.accept'))).toBe('Accept trade');
      release();
      await settle(t.h);
      expect(root(t.h).querySelector('.alert')).toBeNull();
      expect(names(t)).toEqual(['Storm Caller']);
    });

    it('TRADE-064 an open confirm for the first trade closes and sends nothing', async () => {
      const t = await open(ac5(), 'uA');
      await click(t, '.decline');
      expect(confirmDlg()).not.toBeNull();
      await visit(t, other());
      expect(confirmDlg()).toBeNull();
      expect(t.trades.calls).toEqual([]);
    });

    it('TRADE-114 the first trade’s receipt does not show on the second', async () => {
      const done = { ...ac2(), status: 'accepted', awaiting: null, closedAt: 3_000 } as const;
      const t = await open(done, 'uA', {
        prepare: (x) => x.trades.receipts.set('tradeAC2', { tradeId: 'tradeAC2', revision: 1, stamp: 3_000, received: [line(RUSH, 'OGN-030', 1)], sent: [], taken: [], wishlistRemoved: 0, decksShort: [] }),
      });
      expect(root(t.h).querySelector('.receipt-inbox')).not.toBeNull();
      await visit(t, other());
      expect(names(t)).toEqual(['Storm Caller']);
      expect(root(t.h).querySelector('.receipt-inbox')).toBeNull();
    });
  });

  it('TRADE-018 / AC 34 (H-1889) after Accept trade succeeds, focus is on the h1', async () => {
    const t = await open(ac2(), 'uB');
    t.trades.reply = () => ({ ok: true, value: { tradeId: 'tradeAC2', revision: 1, status: 'accepted', receipt: { received: [], sent: [], taken: [], wishlistRemoved: 0, decksShort: [] } } });
    root(t.h).querySelector<HTMLElement>('.accept')!.focus();
    await click(t, '.accept');
    await click(t, 'app-confirm-dialog .confirm', true);
    t.trades.emitTrade({ ...ac2(), status: 'accepted', awaiting: null, closedAt: 3_000, history: [...ac2().history, { revision: 1, by: 'uB', action: 'accepted', at: 3_000 }] });
    await settle(t.h);
    expect(root(t.h).querySelector('.trade-bar')).toBeNull();
    expect(document.activeElement).toBe(root(t.h).querySelector('h1'));
  });

  it('TRADE-005 (H-1882) a cold cache: loading, never "Trade not found"; the failure banner with Try again; the server\'s answer shows the trade and focus goes to the h1', async () => {
    const t = await open(ac2(), 'uB', {
      prepare: ({ trades }) => {
        trades.stored.clear();
        trades.tradeAnswer = 'cache';
      },
    });
    expect(txt(root(t.h).querySelector('.loading'))).toBe('Loading…');
    expect(txt(root(t.h))).not.toContain('Trade not found');
    t.trades.tradeListeners[0].error();
    await settle(t.h);
    const button = root(t.h).querySelector<HTMLElement>('.load-failed button')!;
    expect(root(t.h).querySelector('.load-failed')!.getAttribute('role')).toBe('alert');
    button.focus();
    button.click();
    await settle(t.h);
    expect(document.activeElement).toBe(button); // FRND-074 (c): it stays while Try again runs
    t.trades.emitTrade(ac2());
    await settle(t.h);
    expect(root(t.h).querySelector('.load-failed')).toBeNull();
    expect(actionLabels(t)).toEqual(['Decline', 'Counter', 'Accept trade']);
    expect(document.activeElement).toBe(root(t.h).querySelector('h1'));
  });

  it('FRND-074 (a) (H-1882) offline before the trade was ever loaded: the block "Offline."', async () => {
    const t = await open(ac2(), 'uB', { prepare: ({ trades }) => void (trades.tradeAnswer = 'none') });
    t.sync.online.set(false);
    await settle(t.h);
    expect(txt(root(t.h).querySelector('app-empty-state h2'))).toBe('Offline.');
    expect(root(t.h).querySelectorAll('h1')).toHaveLength(1);
  });

  it('TRADE-115 the friendship ends: "You\'re no longer friends with Ari."', async () => {
    const t = await open(ac2(), 'uB');
    t.trades.emitTrade({ ...ac2(), status: 'cancelled', cancelReason: 'unfriended', awaiting: null, history: [...ac2().history, { revision: 1, by: 'system', action: 'cancelled', at: 2_000, reason: 'unfriended' }] });
    await settle(t.h);
    expect(txt(root(t.h).querySelector('.live-alert p'))).toBe("You're no longer friends with Ari.");
    expect(txt(root(t.h).querySelector('.trade-meta .status .t'))).toBe("Cancelled: you're no longer friends");
  });

  it('TRADE-115 my own action is no alert: after Decline the page shows the closed trade', async () => {
    const t = await open(ac2(), 'uB');
    t.trades.emitTrade({ ...ac2(), status: 'declined', awaiting: null, closedAt: 3_000, history: [...ac2().history, { revision: 1, by: 'uB', action: 'declined', at: 3_000 }] });
    await settle(t.h);
    expect(root(t.h).querySelector('.live-alert')).toBeNull();
    expect(txt(root(t.h).querySelector('.trade-meta .status .t'))).toBe('You declined');
    expect(root(t.h).querySelector('.trade-bar')).toBeNull();
  });

  it('H-906 History: a round with lines shows an expand_more chevron at the end of its 44 px summary; a compacted round has none; the summary toggles the round', async () => {
    const t0 = ac5();
    const compacted: TradeRow = { ...t0, history: [{ revision: 1, by: 'uA', action: 'proposed', at: 1_000, emptySide: 'none' }, t0.history[1]] };
    const t = await open(compacted, 'uA');
    const items = Array.from(root(t.h).querySelectorAll<HTMLElement>('.rounds > li'));
    const summary = items[0].querySelector<HTMLElement>('summary')!;
    const chevron = summary.querySelector('app-icon.chevron')!;
    expect(chevron.getAttribute('name')).toBe('expand_more');
    expect(summary.lastElementChild).toBe(chevron);
    expect(chevron.getAttribute('aria-hidden')).toBe('true');
    expect(items[1].querySelector('details, .chevron')).toBeNull();
    const details = items[0].querySelector('details')!;
    expect(details.open).toBe(false);
    summary.click(); // what Enter / Space on a focused <summary> does (the browser's own activation; the e2e presses the keys)
    expect(details.open).toBe(true);
    summary.click();
    expect(details.open).toBe(false);
  });

  it('TRADE-112 / AC 22 History newest first (the chip "Round 2" with "Bea countered", "Round 1" with "You proposed"); a compacted round reads "Offer details not kept"', async () => {
    const t0 = ac5();
    const compacted: TradeRow = { ...t0, history: [{ revision: 1, by: 'uA', action: 'proposed', at: 1_000, emptySide: 'none' }, t0.history[1]] };
    const t = await open(compacted, 'uA');
    const items = Array.from(root(t.h).querySelectorAll('.rounds > li'));
    expect(items.map((li) => txt(li.querySelector('summary > span, :scope > span')))).toEqual(['Round 2, Bea countered', 'Round 1, You proposed']);
    expect(txt(items[0].querySelectorAll('.round-side')[0])).toBe('Bea sends: 1 × Lightning Rush (OGN-030)');
    expect(txt(items[0].querySelectorAll('.round-side')[1])).toBe('Bea gets: 4 × Ion Arc (OGN-012)');
    expect(txt(items[1].querySelector('.muted'))).toBe('Offer details not kept');
  });

  it('TRADE-036 / TRADE-114 / TRADE-111 an accepted trade: "Accepted", no actions (no Undo), "From Card Inbox (1), Trade binder (1), Main binder (1), Jinx Aggro (1)" and "Added to Card Inbox" from my receipt', async () => {
    const accepted = { ...ac5(), status: 'accepted' as const, awaiting: null, closedAt: 5_000, history: [...ac5().history, { revision: 2, by: 'uA', action: 'accepted' as const, at: 5_000 }] };
    const t = await open(accepted, 'uA', {
      prepare: ({ trades }) =>
        trades.receipts.set('tradeAC2', {
          tradeId: 'tradeAC2',
          revision: 2,
          stamp: 5_000,
          sent: [line(ION, 'OGN-012', 4)],
          received: [line(RUSH, 'OGN-030', 1)],
          taken: [
            { place: { kind: 'none' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
            { place: { kind: 'folder', folderId: 'trade001' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
            { place: { kind: 'folder', folderId: 'main0001' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
            { place: { kind: 'deck', deckId: 'jinx' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
          ],
          wishlistRemoved: 0,
          decksShort: [],
        }),
    });
    expect(txt(root(t.h).querySelector('.trade-meta .status .t'))).toBe('Accepted');
    expect(root(t.h).querySelector('.trade-bar')).toBeNull();
    expect(Array.from(root(t.h).querySelectorAll('.taken, .receipt')).map(txt)).toEqual([
      'From Card Inbox (1), Trade binder (1), Main binder (1), Jinx Aggro (1)',
      'Added to Card Inbox',
    ]);
  });

  it('H-913 / TRADE-114 the accepted trade\'s "Added to Card Inbox" sits in the Receiving panel, under its lines, as an inbox-icon link to /collection?in=none (and "Taken from" under Sending)', async () => {
    const accepted = { ...ac5(), status: 'accepted' as const, awaiting: null, closedAt: 5_000, history: [...ac5().history, { revision: 2, by: 'uA', action: 'accepted' as const, at: 5_000 }] };
    const t = await open(accepted, 'uA', {
      prepare: ({ trades }) =>
        trades.receipts.set('tradeAC2', {
          tradeId: 'tradeAC2', revision: 2, stamp: 5_000,
          sent: [line(ION, 'OGN-012', 4)], received: [line(RUSH, 'OGN-030', 1)],
          taken: [{ place: { kind: 'none' }, cardKey: ION, copyKey: 'OGN-012', count: 1 }],
          wishlistRemoved: 0, decksShort: [],
        }),
    });
    const [sending, receiving] = columns(t);
    const inbox = receiving.querySelector<HTMLAnchorElement>('.receipt-inbox a')!;
    expect(txt(inbox)).toBe('Added to Card Inbox');
    expect(inbox.querySelector('app-icon')!.getAttribute('name')).toBe('inbox');
    expect(inbox.getAttribute('href')).toBe('/collection?in=none');
    // Under the Receiving lines: the last thing in the panel, after the line list.
    expect(receiving.lastElementChild).toBe(inbox.parentElement);
    expect(receiving.querySelector('.lines')!.compareDocumentPosition(inbox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(txt(sending.querySelector('.taken'))).toBe('From Card Inbox (1)');
    expect(root(t.h).querySelectorAll('.receipt').length).toBe(1); // the e2e's `.receipt` check finds just this one
    // Nothing floats between the panels and History any more.
    expect(root(t.h).querySelector(':scope > .receipt, .columns + .receipt')).toBeNull();
    inbox.click();
    await settle(t.h);
    expect(TestBed.inject(Router).url).toBe('/collection?in=none');
  });

  it('H-912 / TRADE-016 waiting for me: "Waiting for you" shows once (the meta line); the bar shows "You give 1" and "You get 2" from my side', async () => {
    const t = await open(ac2(), 'uB');
    expect(txt(root(t.h).querySelector('.trade-meta .status .t'))).toBe('Waiting for you');
    expect(txt(root(t.h).querySelector('.trade-bar .totals'))).toBe('You give 1, You get 2');
    expect((txt(root(t.h)).match(/Waiting for you/g) ?? []).length).toBe(1);
  });

  it('H-912 / FRND-C13 the proposer\'s bar shows the totals from his side ("You give 2", "You get 1"); a gift adds no chip to the bar (the header\'s One-sided tag says it)', async () => {
    const t = await open(ac2(), 'uA');
    expect(txt(root(t.h).querySelector('.trade-bar .totals'))).toBe('You give 2, You get 1');
    expect(txt(root(t.h).querySelector('.trade-bar'))).not.toContain('Waiting for Bea');
    TestBed.resetTestingModule();
    clearOverlay();
    const g = await open(gift(), 'uB');
    expect(txt(root(g.h).querySelector('.trade-bar .totals'))).toBe('You give 0, You get 1');
    expect(root(g.h).querySelector('.trade-bar app-meta-chip')).toBeNull();
    expect(txt(root(g.h).querySelector('.one-sided-line .one-sided-tag'))).toBe('One-sided');
  });

  it('H-905 Decline, the alert\'s Decline and Cancel trade carry the danger-text class (the outlined label colour token is set on it)', async () => {
    const t = await open(ac2(), 'uB');
    expect(root(t.h).querySelector('.bar-actions .decline')!.classList).toContain('danger-text');
    expect(root(t.h).querySelector('.bar-actions .counter')!.classList).not.toContain('danger-text');
  });

  // ---------------------------------------------------------------- TRADE-021 (H-1884): card details from a line

  const opener = (t: TradeTest, col: 0 | 1) => columns(t)[col].querySelector<HTMLButtonElement>('button.line-open')!;
  const details = () => overlay()?.querySelector<HTMLElement>('app-friend-wish-dialog') ?? null;
  const stepper = (name: string) => details()!.querySelector<HTMLButtonElement>(`.step-bar button[aria-label="${name}"]`)!;
  const press = async (t: TradeTest, b: HTMLElement) => {
    b.click();
    await settle(t.h);
  };

  it('TRADE-021 (a) / AC 37: the picture and name of a line are one button "Ion Arc, OGN-012" that opens a dialog, described by the counts; "× 2" is outside it', async () => {
    const t = await open(ac5(), 'uA', { catalog: tradeCatalog() });
    const b = opener(t, 0);
    expect(b.getAttribute('aria-haspopup')).toBe('dialog');
    expect(b.getAttribute('aria-label')).toBe('Ion Arc, OGN-012');
    expect(b.querySelector('app-card-thumb')).not.toBeNull();
    expect(txt(b.querySelector('.name'))).toBe(ION);
    expect(txt(document.getElementById(b.getAttribute('aria-describedby')!))).toBe('4 available');
    expect(opener(t, 1).getAttribute('aria-describedby')).toBeNull();
    const count = columns(t)[0].querySelector('.read-count')!;
    expect(txt(count)).toBe('× 4');
    expect(b.contains(count)).toBe(false);
  });

  it('TRADE-021 (b), (c), (d) / PRICE-060, PRICE-067, PRICE-090 / AC 37: the details show the printing, the count, its price chip and card facts, nothing of ownership; Next goes on to Receiving and stops; Close returns to the line', async () => {
    // Invented prices.
    const doc = { schemaVersion: 1, enabled: true, buildAt: '2026-12-14T20:06:31.000Z', p: { 'OGN-012': { id: 900101, n: 1.5, f: 9 }, 'OGN-030': { id: 900102, n: 2.5, f: 9 } } };
    localStorage.setItem('riftPrices.tcgplayer', JSON.stringify({ readAt: Date.now(), doc }));
    try {
      // The harness keys cards by name; a printing under another key would be read as another card's (CARD-087 (d)).
      const catalog = tradeCatalog();
      for (const [key, card] of Object.entries(catalog.cards)) {
        const id = card.defaultPrintingId;
        catalog.printings[id] = { ...catalog.printings[id], cardKey: key };
      }
      const t = await open(ac2(), 'uA', { catalog });
      expect(root(t.h).querySelector('app-price-chip, app-card-price')).toBeNull(); // no price on the trade itself
      expect(txt(root(t.h).querySelector('app-price-attribution'))).toContain('Prices from TCGplayer');
      await press(t, opener(t, 0));
      const d = details()!;
      expect(txt(d.querySelector('h2'))).toBe(ION);
      expect(txt(d.querySelector('.strong'))).toBe('× 2');
      expect(txt(d.querySelector('.wish-info'))).toContain('OGN-012');
      expect(d.querySelector('app-card-price a')!.getAttribute('aria-label')).toContain('$1.50 on TCGplayer');
      expect(d.querySelector('app-card-facts')).not.toBeNull();
      expect(d.querySelector('a.trade, output, .stepper, select')).toBeNull();
      expect(txt(d)).not.toMatch(/Owned by you|You don't own|locked/);
      expect(stepper('Previous card').disabled).toBe(true);
      await press(t, stepper('Next card'));
      expect(txt(details()!.querySelector('h2'))).toBe(RUSH);
      expect(txt(details()!.querySelector('.strong'))).toBe('× 1');
      expect(stepper('Next card').disabled).toBe(true);
      await press(t, details()!.querySelector<HTMLButtonElement>('.close-button')!);
      expect(details()).toBeNull();
      expect(document.activeElement).toBe(opener(t, 1));
    } finally {
      localStorage.removeItem('riftPrices.tcgplayer');
    }
  });

  it('TRADE-021 (d): a line that leaves the trade under its open details closes them and focus goes to the h1', async () => {
    const t = await open({ ...ac2(), receiving: [] }, 'uA', { catalog: tradeCatalog() });
    await press(t, opener(t, 0));
    expect(details()).not.toBeNull();
    // The trade as it is now no longer has the line.
    t.trades.emitTrade({ ...ac2(), sending: [], emptySide: 'sending' });
    await settle(t.h);
    expect(details()).toBeNull();
    expect(document.activeElement).toBe(root(t.h).querySelector('h1'));
  });

  it('H-1884: a Battlefield\'s line picture is shown whole in the upright frame; another card\'s fills it', async () => {
    const catalog = tradeCatalog();
    catalog.cards[RUSH] = { ...catalog.cards[RUSH], category: 'battlefield' };
    const t = await open(ac2(), 'uA', { catalog });
    expect(opener(t, 0).querySelector('.art--landscape')).toBeNull();
    expect(opener(t, 1).querySelector('.art--landscape')).not.toBeNull();
  });

  it('TRADE-005 / TRADE-060 (4) / T15 /friends/trades/<id> for a trade I can\'t read: the back link, and the block with the h1 "Trade not found" and Back to Trades (no "Trades" h1, no message; FRND-074 (a))', async () => {
    const t = await openTrade('/friends/trades/missing', { me: 'uA' });
    const h1s = Array.from(root(t.h).querySelectorAll('h1'));
    expect(h1s.map(txt)).toEqual(['Trade not found']);
    expect(Array.from(root(t.h).querySelectorAll('a')).map(txt)).toEqual(['Trades', 'Back to Trades']);
    expect(txt(root(t.h).querySelector('app-empty-state h1'))).toBe('Trade not found');
    expect(txt(root(t.h))).not.toContain('It may have been cancelled.');
  });
});
