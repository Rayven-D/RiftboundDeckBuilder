/**
 * H-834 SPEC-019 the trade screen (`/friends/trades/new`, `/friends/trades/:id/counter`): TRADE-004, 010…019, 061, 085,
 * 101, 113, 115, 140, 150 and ACs 1, 2, 3, 4, 5, 24 on the screen. Ari = uA, Bea = uB (the spec's example data).
 */
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { FriendViews } from '../../core/friends/friend-view.service';
import { tradeRow } from '../../core/trades/testing/fake-trades';
import { SECOND_PRESS_MS, forgetPress, watchPresses } from '../../shared/second-press';
import { startRefusedBack } from '../../shared/testing/refused-back';
import type { TradeLine } from '../../shared/trades/trades';
import { REDUCE_ON_COUNTER } from './trade-editor';
import { tradeCatalog, ariView, beaMine, clearOverlay, click, openTrade, overlay, root, settle, txt, type TradeTest } from './testing/trade-harness';

const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });
const WISH_URL = `/friends/trades/new?with=uB&card=${encodeURIComponent(ION)}&printing=OGN-012&count=2`;

const columns = (t: TradeTest) => Array.from(root(t.h).querySelectorAll<HTMLElement>('.column'));
const lineEls = (t: TradeTest, col: 0 | 1) => Array.from(columns(t)[col].querySelectorAll<HTMLElement>('.line'));
const boxes = (t: TradeTest) => Array.from(root(t.h).querySelectorAll<HTMLInputElement>('.nothing-box input[type="checkbox"]'));
const review = () => (overlay()?.querySelector('app-trade-review') ?? null) as HTMLElement | null;

/** Lets a guard's dialog render while the navigation waits (whenStable would wait for the navigation). */
async function pause(t: TradeTest): Promise<void> {
  for (let i = 0; i < 4; i++) {
    t.h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function tickBox(t: TradeTest, i: 0 | 1): Promise<void> {
  boxes(t)[i].click();
  await settle(t.h);
}

/** Opens a picker and presses Add on the result named `name`. */
async function addFromPicker(t: TradeTest, col: 0 | 1, name: string): Promise<void> {
  (columns(t)[col].querySelector('.add-cards') as HTMLElement).click();
  await settle(t.h);
  const result = Array.from(overlay()!.querySelectorAll<HTMLElement>('.result')).find((r) => txt(r.querySelector('.name')) === name)!;
  (result.querySelector('.half--add') as HTMLElement).click();
  await settle(t.h);
  await closePicker(t);
}

async function closePicker(t: TradeTest): Promise<void> {
  overlay()!.querySelector<HTMLElement>('app-trade-picker .close-button')!.click();
  await settle(t.h);
}

beforeEach(() => {
  clearOverlay();
  REDUCE_ON_COUNTER.clear();
});

describe('SPEC-019 the trade screen (H-834)', () => {
  it('TRADE-004 (b) / TRADE-011 / TRADE-014 / AC 1 from a wishlist Trade: Sending "Ion Arc (OGN-012)" ×2 with "4 of 5 can be sent" and the "1 in locked decks" chip, Receiving empty, both boxes unticked', async () => {
    const t = await openTrade(WISH_URL);
    expect(txt(root(t.h).querySelector('h1'))).toBe('Trade with Bea');
    const [give] = lineEls(t, 0);
    expect(lineEls(t, 0)).toHaveLength(1);
    expect(txt(give.querySelector('.name'))).toBe(ION);
    expect(txt(give.querySelector('output'))).toBe('2');
    expect(txt(give.querySelector('.meta'))).toBe('OGN-012, 4 available, 1 in locked decks');
    expect(lineEls(t, 1)).toHaveLength(0);
    expect(boxes(t).map((b) => b.checked)).toEqual([false, false]);
    expect(txt(columns(t)[1].querySelector('.nothing-box'))).toBe('Bea sends nothing (a gift)');
  });

  it('TRADE-015 / AC 1 Review trade with Receiving empty: no dialog, and "Add a card from Bea, or tick \'Bea sends nothing\'." shows above the buttons', async () => {
    const t = await openTrade(WISH_URL);
    await click(t, '.review');
    expect(review()).toBeNull();
    const msg = root(t.h).querySelector('.trade-bar .review-msg')!;
    expect(txt(msg)).toBe("Add a card from Bea, or tick 'Bea sends nothing'.");
    expect(msg.getAttribute('role')).toBe('alert');
    expect(t.trades.calls).toHaveLength(0);
  });

  it('TRADE-013 / T13 / T6 / AC 1 the ×2 line has no note (Card Inbox and Trade binder: the quiet "From …" note is gone); at ×4 it reads "1 comes from Jinx Aggro" with the warning icon and + is aria-disabled with no "That\'s all" help', async () => {
    const t = await openTrade(WISH_URL);
    const note = () => lineEls(t, 0)[0].querySelector('.note')!;
    expect(lineEls(t, 0)[0].querySelector('.note')).toBeNull();
    await click(t, '.line .more');
    await click(t, '.line .more');
    expect(txt(lineEls(t, 0)[0].querySelector('output'))).toBe('4');
    expect(txt(note())).toBe('1 comes from Jinx Aggro');
    expect(note().classList).toContain('warn');
    expect(note().querySelector('app-icon')).not.toBeNull();
    const more = lineEls(t, 0)[0].querySelector('.more')!;
    expect(more.getAttribute('aria-disabled')).toBe('true');
    // T6 (H-1423): no "That's all you can send." under the line; the disabled + says it.
    expect(more.getAttribute('aria-describedby')).toBeNull();
    expect(lineEls(t, 0)[0].querySelector('.help')).toBeNull();
    await click(t, '.line .more');
    expect(txt(lineEls(t, 0)[0].querySelector('output'))).toBe('4');
  });

  it('TRADE-013 − stops at 1 and ✕ removes the line', async () => {
    const t = await openTrade(WISH_URL);
    await click(t, '.line .fewer');
    expect(txt(lineEls(t, 0)[0].querySelector('output'))).toBe('1');
    expect(lineEls(t, 0)[0].querySelector('.fewer')!.getAttribute('aria-disabled')).toBe('true');
    await click(t, '.line .fewer');
    expect(txt(lineEls(t, 0)[0].querySelector('output'))).toBe('1');
    expect(lineEls(t, 0)[0].querySelector('.remove')!.getAttribute('aria-label')).toBe('Remove Ion Arc');
    await click(t, '.line .remove');
    expect(lineEls(t, 0)).toHaveLength(0);
    expect(document.activeElement).toBe(columns(t)[0].querySelector('.add-cards')); // AC 34 (H-1889): the only line
  });

  it('TRADE-013 / AC 34 (H-1889) removing a line moves focus to the next line\'s Remove, else the previous one\'s, in that column', async () => {
    const three = tradeRow({ id: 't3', sending: [line(RUSH, 'OGN-030', 1)], receiving: [line('A', 'a1', 1), line('B', 'b1', 1), line('C', 'c1', 1)] });
    const t = await openTrade('/friends/trades/t3/counter', { me: 'uB', prepare: ({ trades }) => trades.stored.set('t3', three) });
    const remove = (i: number) => lineEls(t, 0)[i].querySelector<HTMLElement>('.remove')!;
    const focused = () => document.activeElement?.getAttribute('aria-label');
    expect(lineEls(t, 0)).toHaveLength(3);
    remove(1).click();
    await settle(t.h);
    expect(focused()).toBe('Remove C');
    remove(1).click();
    await settle(t.h);
    expect(focused()).toBe('Remove A');
    remove(0).click();
    await settle(t.h);
    expect(document.activeElement).toBe(columns(t)[0].querySelector('.add-cards'));
  });

  it('TRADE-005 (H-1882) the counter screen with a cold cache: loading, then the failure banner; never "Trade not found"; the server\'s answer opens it', async () => {
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uB', prepare: ({ trades }) => void (trades.tradeAnswer = 'cache') });
    expect(txt(root(t.h).querySelector('.loading'))).toBe('Loading…');
    t.trades.tradeListeners[0].error();
    await settle(t.h);
    expect(root(t.h).querySelector('.load-failed')!.getAttribute('role')).toBe('alert');
    expect(txt(root(t.h))).not.toContain('Trade not found');
    await click(t, '.load-failed button');
    t.trades.emitTrade(tradeRow({ id: 'tradeAC2' }));
    await settle(t.h);
    expect(root(t.h).querySelector('.load-failed')).toBeNull();
    expect(root(t.h).querySelector('.columns')).not.toBeNull();
  });

  it('TRADE-004 (c) / AC 24 Ask for this card: Receiving "Ion Arc (OGN-012)" ×1, Sending empty, "I send nothing" unticked; Review shows "Add a card to send, or tick \'I send nothing\'."', async () => {
    const t = await openTrade(`/friends/trades/new?with=uA&card=${encodeURIComponent(ION)}&ask=OGN-012`, { me: 'uB' });
    expect(txt(root(t.h).querySelector('h1'))).toBe('Trade with Ari');
    expect(lineEls(t, 0)).toHaveLength(0);
    const [get] = lineEls(t, 1);
    expect(txt(get.querySelector('.name'))).toBe(ION);
    expect(txt(get.querySelector('output'))).toBe('1');
    expect(txt(get.querySelector('.meta'))).toBe('OGN-012, 4 available, 1 in locked decks');
    expect(boxes(t)[0].checked).toBe(false);
    await click(t, '.review');
    expect(review()).toBeNull();
    expect(txt(root(t.h).querySelector('.review-msg'))).toBe("Add a card to send, or tick 'I send nothing'.");
  });

  it('TRADE-004 (c) / AC 24 adding Lightning Rush ×1 to Sending and sending gives sending [Lightning Rush ×1], receiving [Ion Arc ×1], emptySide "none"', async () => {
    const t = await openTrade(`/friends/trades/new?with=uA&card=${encodeURIComponent(ION)}&ask=OGN-012`, { me: 'uB' });
    await addFromPicker(t, 0, RUSH);
    await click(t, '.review');
    await click(t, 'app-trade-review .send', true);
    expect(t.trades.calls[0].name).toBe('propose');
    expect(t.trades.calls[0].input).toMatchObject({ friendUid: 'uA', sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 1)], emptySide: 'none' });
  });

  it('TRADE-004 (c) / TRADE-014a / AC 24 ticking "I send nothing" instead sends sending [] with emptySide "sending" and the Review dialog says so', async () => {
    const t = await openTrade(`/friends/trades/new?with=uA&card=${encodeURIComponent(ION)}&ask=OGN-012`, { me: 'uB' });
    await tickBox(t, 0);
    expect(txt(columns(t)[0].querySelector('.nothing-line'))).toBe('Nothing'); // FRND-C9 (H-1423)
    await click(t, '.review');
    expect(txt(review()!.querySelector('.one-sided'))).toBe('One-sided Sending nothing back.');
    // FRND-C12 (H-1423): the empty side's heading and sentence are left out.
    expect(Array.from(review()!.querySelectorAll('h3')).map(txt)).toEqual(['You get (1)']);
    expect(review()!.querySelector('.empty')).toBeNull();
    await click(t, 'app-trade-review .send', true);
    expect(t.trades.calls[0].input).toMatchObject({ sending: [], receiving: [line(ION, 'OGN-012', 1)], emptySide: 'sending' });
  });

  it('TRADE-014 / FRND-C9 / AC 4 boxes: ticking Bea\'s box shows only the "Nothing" box; unticking brings Lightning Rush ×1 back with no confirm', async () => {
    const t = await openTrade(WISH_URL);
    await addFromPicker(t, 1, RUSH);
    expect(lineEls(t, 1)).toHaveLength(1);
    await tickBox(t, 1);
    expect(lineEls(t, 1)).toHaveLength(0);
    expect(columns(t)[1].querySelector('.add-cards')).toBeNull();
    const nothing = columns(t)[1].querySelector('.nothing-line')!;
    expect(txt(nothing)).toBe('Nothing');
    expect(nothing.querySelector('app-icon')).not.toBeNull(); // the gift icon leads the line
    await tickBox(t, 1);
    expect(overlay()?.querySelector('app-confirm-dialog') ?? null).toBeNull();
    expect(lineEls(t, 1)).toHaveLength(1);
    expect(txt(lineEls(t, 1)[0].querySelector('.name'))).toBe(RUSH);
  });

  it('TRADE-014 / T5 / AC 4 while one box is ticked the other is aria-disabled with no help line under it, and pressing it changes nothing', async () => {
    const t = await openTrade(WISH_URL);
    await tickBox(t, 1);
    const other = boxes(t)[0];
    expect(other.getAttribute('aria-disabled')).toBe('true');
    // T5 (H-1423): "A trade needs cards on at least one side." is gone (Review says what's missing).
    expect(root(t.h).querySelector('#give-box-why')).toBeNull();
    expect(txt(root(t.h))).not.toContain('A trade needs cards on at least one side.');
    await tickBox(t, 0);
    expect(boxes(t)[0].checked).toBe(false);
    expect(columns(t)[0].querySelector('.nothing-line')).toBeNull();
  });

  it('TRADE-015 / AC 4 Sending empty with "Bea sends nothing (a gift)" ticked: "Add a card to send. A trade needs cards on at least one side." and no dialog', async () => {
    const t = await openTrade('/friends/trades/new?with=uB');
    await tickBox(t, 1);
    await click(t, '.review');
    expect(review()).toBeNull();
    expect(txt(root(t.h).querySelector('.review-msg'))).toBe('Add a card to send. A trade needs cards on at least one side.');
  });

  it('TRADE-015 / TRADE-014a / TRADE-101 / TRADE-113 / AC 4 a gift: the Review dialog\'s One-sided tag and sentence, then flush → proposeTrade (receiving [], emptySide "receiving"), "Trade sent to Bea." with View, and the Trades tab', async () => {
    const t = await openTrade(`/friends/trades/new?with=uB&card=${encodeURIComponent(ION)}&printing=OGN-012&count=1`);
    await tickBox(t, 1);
    await click(t, '.review');
    const d = review()!;
    expect(txt(d.querySelector('h2'))).toBe('Send this trade to Bea?');
    expect(txt(d.querySelector('.one-sided .tag'))).toBe('One-sided');
    expect(txt(d.querySelector('.one-sided'))).toBe("One-sided A gift: nothing back.");
    // FRND-C12 (H-1423): only the non-empty side. T3 / finding 8: the footer has no Card Inbox clause.
    const heads = Array.from(d.querySelectorAll('h3')).map(txt);
    expect(heads).toEqual(['You give (1)']);
    expect(txt(d.querySelector('ul li'))).toBe('1 × Ion Arc, OGN-012');
    expect(d.querySelector('.empty')).toBeNull();
    expect(txt(d.querySelector('.footer'))).toBe('Nothing changes until Bea accepts.');
    expect(txt(d.querySelector('.send'))).toBe('Send trade');
    await click(t, 'app-trade-review .send', true);
    expect(t.log).toEqual(['flush']);
    expect(t.trades.calls.map((c) => c.name)).toEqual(['propose']);
    expect(t.trades.calls[0].input).toMatchObject({ friendUid: 'uB', sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
    expect(String(t.trades.calls[0].input['tradeId'])).toMatch(/^[0-9A-Za-z]{20}$/);
    expect(t.notices).toContainEqual({ text: 'Trade sent to Bea.', action: 'View' });
    expect(TestBed.inject(Router).url).toBe('/friends/trades');
  });

  it('TRADE-010 / TRADE-015 / TRADE-016 / AC 2 two-sided: the bar reads "You give 2" and "You get 1", the Review lists "You give (2)" / "You get (1)", and proposeTrade gets both sides with emptySide "none"', async () => {
    const t = await openTrade(WISH_URL);
    await addFromPicker(t, 1, RUSH);
    expect(txt(root(t.h).querySelector('.totals'))).toBe('You give 2, You get 1');
    expect(txt(root(t.h).querySelector('#sending-heading'))).toBe('Sending, 2 cards');
    expect(txt(root(t.h).querySelector('#receiving-heading'))).toBe('Receiving, 1 card');
    await click(t, '.review');
    expect(Array.from(review()!.querySelectorAll('h3')).map(txt)).toEqual(['You give (2)', 'You get (1)']);
    expect(review()!.querySelector('.one-sided')).toBeNull();
    await click(t, 'app-trade-review .send', true);
    expect(t.trades.calls[0].input).toMatchObject({ sending: [line(ION, 'OGN-012', 2)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' });
  });

  it('TRADE-016 a gift reads "You give 2", "You get 0" and the "Gift" chip', async () => {
    const t = await openTrade(WISH_URL);
    await tickBox(t, 1);
    expect(txt(root(t.h).querySelector('.totals'))).toBe('You give 2, You get 0, Gift');
  });

  it('TRADE-016 a request reads "You give 0", "You get 1" and the "One-sided" chip', async () => {
    const t = await openTrade('/friends/trades/new?with=uB');
    await addFromPicker(t, 1, RUSH);
    await tickBox(t, 0);
    expect(txt(root(t.h).querySelector('.totals'))).toBe('You give 0, You get 1, One-sided');
  });

  it('TRADE-011 / TRADE-012 / T13 / FRND-C10 pickers: "Add your cards" lists Ion Arc "4 available" with the "1 in locked decks" chip and an all-locked card with Add aria-disabled ("Locked"); "Add Bea\'s cards" shows "Can send 1 · 2 in locked decks"', async () => {
    const t = await openTrade('/friends/trades/new?with=uB');
    (columns(t)[0].querySelector('.add-cards') as HTMLElement).click();
    await settle(t.h);
    const mine = Array.from(overlay()!.querySelectorAll<HTMLElement>('.result'));
    expect(txt(overlay()!.querySelector('app-trade-picker h2'))).toBe('Add your cards');
    const ion = mine.find((r) => txt(r.querySelector('.name')) === ION)!;
    expect(Array.from(ion.querySelectorAll('.line')).map(txt)).toEqual(['OGN-012', '4 available, 1 in locked decks']);
    const lone = mine.find((r) => txt(r.querySelector('.name')) === 'Lone Card')!;
    const add = lone.querySelector('.half--add')!;
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(txt(overlay()!.querySelector(`#${add.getAttribute('aria-describedby')}`))).toBe('Locked');
    (add as HTMLElement).click();
    await settle(t.h);
    expect(lineEls(t, 0)).toHaveLength(0);
    await closePicker(t);
    (columns(t)[1].querySelector('.add-cards') as HTMLElement).click();
    await settle(t.h);
    expect(txt(overlay()!.querySelector('app-trade-picker h2'))).toBe("Add Bea's cards");
    const storm = Array.from(overlay()!.querySelectorAll<HTMLElement>('.result')).find((r) => txt(r.querySelector('.name')) === 'Storm Caller')!;
    expect(Array.from(storm.querySelectorAll('.line')).map(txt)).toEqual(['SGP-007', 'Can send 1, 2 in locked decks']);
    await closePicker(t);
  });

  it('TRADE-011 / FRND-C11 the picker\'s Add adds one copy, keeps the picker open with a polite "Added Ion Arc." and shows the ×1 badge (no "On trade" line)', async () => {
    const t = await openTrade('/friends/trades/new?with=uB');
    (columns(t)[0].querySelector('.add-cards') as HTMLElement).click();
    await settle(t.h);
    const ion = () => Array.from(overlay()!.querySelectorAll<HTMLElement>('.result')).find((r) => txt(r.querySelector('.name')) === ION)!;
    (ion().querySelector('.half--add') as HTMLElement).click();
    await settle(t.h);
    expect(overlay()!.querySelector('app-trade-picker')).not.toBeNull();
    expect(txt(overlay()!.querySelector('app-trade-picker [role="status"]'))).toBe('Added Ion Arc.');
    expect(ion().querySelector('.on-trade')).toBeNull();
    expect(Array.from(ion().querySelectorAll('.line')).map(txt)).toEqual(['OGN-012', '4 available, 1 in locked decks']);
    expect(lineEls(t, 0)).toHaveLength(1);
    await closePicker(t);
  });

  it('TRADE-150 / TRADE-061 / AC 3 a refused send keeps the dialog open with "You don\'t have enough copies to send: Ion Arc (OGN-012) (you can send 4).", marks the line, and a retry reuses the trade id', async () => {
    const t = await openTrade(WISH_URL);
    await tickBox(t, 1);
    t.trades.reply = () => ({
      ok: false,
      code: 'failed-precondition',
      details: { reason: 'SENDING_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 4 }] },
    });
    await click(t, '.review');
    await click(t, 'app-trade-review .send', true);
    expect(review()).not.toBeNull();
    const err = review()!.querySelector('.error')!;
    expect(err.getAttribute('role')).toBe('alert');
    expect(txt(err)).toBe("You don't have enough copies to send: Ion Arc (OGN-012) (you can send 4).");
    expect(t.notices).toEqual([]);
    await click(t, 'app-trade-review .back', true);
    expect(lineEls(t, 0)[0].classList).toContain('short');
    t.trades.reply = (_n, input) => ({ ok: true, value: { tradeId: input['tradeId'], revision: 1, status: 'pending' } });
    await click(t, '.review');
    await click(t, 'app-trade-review .send', true);
    expect(t.trades.calls).toHaveLength(2);
    expect(t.trades.calls[1].input['tradeId']).toBe(t.trades.calls[0].input['tradeId']);
  });

  it('TRADE-101 / TRADE-150 a flush that fails sends nothing: "Your latest changes haven\'t synced yet, so nothing was sent. Try again in a moment."', async () => {
    const t = await openTrade(WISH_URL);
    t.sync.flushForTrade = async () => 'not-synced';
    await tickBox(t, 1);
    await click(t, '.review');
    await click(t, 'app-trade-review .send', true);
    expect(t.trades.calls).toHaveLength(0);
    expect(txt(review()!.querySelector('.error'))).toBe("Changes not synced. Try again.");
  });

  it('TRADE-101 offline: a line "You\'re offline.", Review trade and the Add buttons are aria-disabled, and pressing them sends nothing', async () => {
    const t = await openTrade(WISH_URL);
    t.sync.online.set(false);
    await settle(t.h);
    expect(txt(root(t.h).querySelector('.offline-line'))).toBe("You're offline.");
    expect(root(t.h).querySelector('.review')!.getAttribute('aria-disabled')).toBe('true');
    expect(columns(t)[0].querySelector('.add-cards')!.getAttribute('aria-disabled')).toBe('true');
    await click(t, '.review');
    await click(t, '.add-cards');
    expect(review()).toBeNull();
    expect(overlay()?.querySelector('app-trade-picker') ?? null).toBeNull();
    expect(t.trades.calls).toHaveLength(0);
  });

  it('TRADE-101 double press: Send trade pressed twice while it runs reads "Sending…" and sends one proposeTrade', async () => {
    const t = await openTrade(WISH_URL);
    await tickBox(t, 1);
    let release!: () => void;
    t.trades.hold = new Promise<void>((r) => (release = r));
    await click(t, '.review');
    await click(t, 'app-trade-review .send', true);
    expect(txt(review()!.querySelector('.send'))).toBe('Sending…');
    await click(t, 'app-trade-review .send', true);
    release();
    await settle(t.h);
    expect(t.trades.calls).toHaveLength(1);
  });

  it('TRADE-017 leaving with unsent changes asks "Discard this trade?"; Keep editing stays on the screen', async () => {
    const t = await openTrade(WISH_URL);
    await click(t, '.line .more');
    const left = TestBed.inject(Router).navigateByUrl('/friends');
    await pause(t);
    const dlg = overlay()!.querySelector('app-confirm-dialog')!;
    expect(txt(dlg.querySelector('h2'))).toBe('Discard this trade?');
    expect(txt(dlg.querySelector('.cancel'))).toBe('Keep editing');
    expect(txt(dlg.querySelector('.confirm'))).toBe('Discard');
    (dlg.querySelector('.cancel') as HTMLElement).click();
    expect(await left).toBe(false);
    expect(TestBed.inject(Router).url).toBe(WISH_URL);
  });

  it('TRADE-017 / SPEC-006 AC 90 (H-1970): "Keep editing" after a browser Back keeps the history; Back asks again, and Discard lands on the page before', async () => {
    const t = await openTrade('/friends');
    const navigation = startRefusedBack();
    const router = TestBed.inject(Router);
    router.setUpLocationChangeListener(); // the testing harness doesn't listen for Back
    await router.navigateByUrl(WISH_URL);
    await settle(t.h);
    await click(t, '.line .more');
    const entries = () => navigation.entries().map((e) => e.url);
    const before = entries();
    for (const press of ['.cancel', '.confirm']) {
      TestBed.inject(Location).back();
      await pause(t);
      (overlay()!.querySelector(`app-confirm-dialog ${press}`) as HTMLElement).click();
      await pause(t);
      expect(entries()).toEqual(before);
      expect(TestBed.inject(Location).path()).toBe(press === '.cancel' ? WISH_URL : '/friends');
    }
    expect(router.url).toBe('/friends');
  });

  it('TRADE-017 Discard leaves the screen', async () => {
    const t = await openTrade(WISH_URL);
    await click(t, '.line .more');
    const left = TestBed.inject(Router).navigateByUrl('/friends');
    await pause(t);
    (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
    expect(await left).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/friends');
  });

  it('TRADE-017 an unchanged screen leaves without asking', async () => {
    const t = await openTrade(WISH_URL);
    expect(await TestBed.inject(Router).navigateByUrl('/friends')).toBe(true);
    await settle(t.h);
    expect(overlay()?.querySelector('app-confirm-dialog') ?? null).toBeNull();
  });

  it('TRADE-012 Refresh reloads the friend\'s view', async () => {
    const t = await openTrade(WISH_URL);
    const before = t.friendsRemote.calls.filter((c) => c.name === 'friendView').length;
    await click(t, '.column-head .refresh');
    expect(t.friendsRemote.calls.filter((c) => c.name === 'friendView').length).toBe(before + 1);
  });

  it('FRND-068 / H-865 cold load: the friend view is opened once the session restores (uid null → uid) and kept; one getFriendView call', async () => {
    const t = await openTrade(WISH_URL, { coldLoad: true });
    const calls = () => t.friendsRemote.calls.filter((c) => c.name === 'friendView').length;
    expect(calls()).toBe(0);
    t.sync.uid.set('uA');
    await settle(t.h);
    expect(calls()).toBe(1);
    expect(TestBed.inject(FriendViews).state('uB')().view?.username).toBe('Bea');
    expect(txt(root(t.h).querySelector('h1'))).toBe('Trade with Bea');
  });

  it('FRND-068 an account switch on the trade screen opens the friend view again for the new account', async () => {
    const t = await openTrade(WISH_URL);
    const calls = () => t.friendsRemote.calls.filter((c) => c.name === 'friendView').length;
    expect(calls()).toBe(1);
    t.sync.uid.set('uC');
    await settle(t.h);
    expect(calls()).toBe(2);
    expect(TestBed.inject(FriendViews).state('uB')().view?.username).toBe('Bea');
  });

  it('TRADE-003 no username: the username panel instead of the trade screen', async () => {
    const t = await openTrade(WISH_URL);
    t.sync.username.set(null);
    await settle(t.h);
    expect(root(t.h).querySelector('.columns')).toBeNull();
    expect(txt(root(t.h))).toContain('Choose a username so friends can find you.');
  });
});

describe('SPEC-019 the counter screen (H-834)', () => {
  const ac2 = () => tradeRow({ id: 'tradeAC2', sending: [line(ION, 'OGN-012', 2)], receiving: [line(RUSH, 'OGN-030', 1)] });

  it('TRADE-019 / AC 5 Counter: titled "Counter Ari\'s trade", Sending Lightning Rush ×1, Receiving Ion Arc ×2; ×4 gets the "changed" tag; Send counter-offer → counterTrade at revision 1 and "Counter-offer sent to Ari."', async () => {
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uB', prepare: ({ trades }) => trades.stored.set('tradeAC2', ac2()) });
    expect(txt(root(t.h).querySelector('h1'))).toBe("Counter Ari's trade");
    expect(root(t.h).querySelector('.page-lede')).toBeNull(); // T2 (H-1423): no counter lede
    expect(lineEls(t, 0).map((l) => `${txt(l.querySelector('.name'))} ×${txt(l.querySelector('output'))}`)).toEqual([`${RUSH} ×1`]);
    expect(lineEls(t, 1).map((l) => `${txt(l.querySelector('.name'))} ×${txt(l.querySelector('output'))}`)).toEqual([`${ION} ×2`]);
    expect(root(t.h).querySelector('.change-tag')).toBeNull();
    const more = lineEls(t, 1)[0].querySelector('.more') as HTMLElement;
    more.click();
    await settle(t.h);
    (lineEls(t, 1)[0].querySelector('.more') as HTMLElement).click();
    await settle(t.h);
    expect(txt(lineEls(t, 1)[0].querySelector('output'))).toBe('4');
    expect(txt(lineEls(t, 1)[0].querySelector('.change-tag'))).toBe('changed');
    await click(t, '.review');
    expect(txt(review()!.querySelector('h2'))).toBe('Send this counter-offer to Ari?');
    expect(txt(review()!.querySelector('.send'))).toBe('Send counter-offer');
    await click(t, 'app-trade-review .send', true);
    expect(t.log).toEqual(['flush']);
    expect(t.trades.calls[0]).toMatchObject({
      name: 'counter',
      input: { tradeId: 'tradeAC2', expectedRevision: 1, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 4)], emptySide: 'none' },
    });
    expect(t.notices).toContainEqual({ text: 'Counter-offer sent to Ari.', action: 'View' });
  });

  it('TRADE-019 / H-2143 Counter pressed twice: the second press, just after the page has drawn, never ticks "sends nothing"; elsewhere or later it does', async () => {
    watchPresses();
    /** A pointer's click at a place, `ms` from now. */
    const press = (e: Element, x: number, ms = 0) => {
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: 300 });
      Object.defineProperty(click, 'timeStamp', { value: performance.now() + ms });
      e.dispatchEvent(click);
    };
    try {
      for (const [x, ms, ticked] of [
        [200, 0, false],
        [300, 0, true],
        [200, SECOND_PRESS_MS + 50, true],
      ] as const) {
        forgetPress();
        const t = await openTrade('/friends/trades/tradeAC2', { me: 'uB', prepare: ({ trades }) => trades.stored.set('tradeAC2', ac2()) });
        // The press on Counter is longer ago than the rule's own time: the page had to load.
        press(root(t.h).querySelector('.counter')!, 200, -SECOND_PRESS_MS - 100);
        await settle(t.h);
        expect(TestBed.inject(Router).url).toBe('/friends/trades/tradeAC2/counter');
        press(boxes(t)[1], x, ms);
        await settle(t.h);
        expect(boxes(t)[1].checked, `at ${x}, ${ms} ms later`).toBe(ticked);
        TestBed.resetTestingModule();
      }
    } finally {
      forgetPress();
    }
  });

  it('TRADE-019 a card added to the counter gets the "new" tag', async () => {
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uB', mine: beaMine(3), prepare: ({ trades }) => trades.stored.set('tradeAC2', tradeRow({ id: 'tradeAC2', sending: [line(ION, 'OGN-012', 2)], receiving: [] , emptySide: 'receiving' })) });
    expect(boxes(t)[0].checked).toBe(true);
    await tickBox(t, 0);
    await addFromPicker(t, 0, RUSH);
    expect(txt(lineEls(t, 0)[0].querySelector('.change-tag'))).toBe('new');
  });

  it('TRADE-019 / AC 5 countering a gift: "I send nothing" starts ticked and Receiving holds Ion Arc ×1; adding one more sends sending [], receiving ×2, emptySide "sending"', async () => {
    const gift = tradeRow({ id: 'gift0000000000000001', sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
    const t = await openTrade('/friends/trades/gift0000000000000001/counter', { me: 'uB', prepare: ({ trades }) => trades.stored.set(gift.id, gift) });
    expect(boxes(t).map((b) => b.checked)).toEqual([true, false]);
    expect(txt(columns(t)[0].querySelector('.nothing-line'))).toBe('Nothing'); // FRND-C9 (H-1423)
    expect(lineEls(t, 1).map((l) => txt(l.querySelector('output')))).toEqual(['1']);
    await click(t, '.column:nth-child(2) .line .more');
    await click(t, '.review');
    expect(txt(review()!.querySelector('.one-sided'))).toBe('One-sided Sending nothing back.'); // T10 (H-1423)
    await click(t, 'app-trade-review .send', true);
    expect(t.trades.calls[0].input).toMatchObject({ sending: [], receiving: [line(ION, 'OGN-012', 2)], emptySide: 'sending' });
  });

  it('TRADE-019 / TRADE-099 a counter after a failed accept starts with the amounts reduced to what can be sent now (a line at 0 dropped)', async () => {
    REDUCE_ON_COUNTER.add('tradeAC2');
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uB', mine: beaMine(0), prepare: ({ trades }) => trades.stored.set('tradeAC2', ac2()) });
    expect(lineEls(t, 0)).toHaveLength(0);
    expect(lineEls(t, 1).map((l) => txt(l.querySelector('output')))).toEqual(['2']);
    expect(REDUCE_ON_COUNTER.has('tradeAC2')).toBe(false);
  });

  it('TRADE-019 a Receiving line may go up to what the friend offered in this trade even past what the view shows (allowedReceive)', async () => {
    const view = ariView();
    view.collection['Ion Arc']['OGN-012'] = 1; // hidden since: the view shows 1 (0 after the locked copy)
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uB', view, prepare: ({ trades }) => trades.stored.set('tradeAC2', ac2()) });
    const l = lineEls(t, 1)[0];
    expect(txt(l.querySelector('output'))).toBe('2');
    expect(l.querySelector('.more')!.getAttribute('aria-disabled')).toBe('true');
    expect(l.querySelector('.help')).toBeNull(); // T6 (H-1423)
  });

  it('TRADE-115 the friend cancels while the counter screen is open: "Ari cancelled this trade." (role status) and the actions are aria-disabled', async () => {
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uB', prepare: ({ trades }) => trades.stored.set('tradeAC2', ac2()) });
    t.trades.emitTrade({ ...ac2(), status: 'cancelled', cancelReason: 'byProposer', awaiting: null, history: [...ac2().history, { revision: 1, by: 'uA', action: 'cancelled', at: 2_000 }] });
    await settle(t.h);
    const alert = root(t.h).querySelector('.live-alert')!;
    expect(alert.getAttribute('role')).toBe('status');
    expect(txt(alert)).toBe('Ari cancelled this trade.');
    expect(root(t.h).querySelector('.review')!.getAttribute('aria-disabled')).toBe('true');
    await click(t, '.review');
    expect(review()).toBeNull();
  });

  it('TRADE-115 a newer counter arrives: "Ari sent a counter-offer." with Show it, which opens the trade', async () => {
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uB', prepare: ({ trades }) => trades.stored.set('tradeAC2', ac2()) });
    t.trades.emitTrade({ ...ac2(), revision: 3, history: [...ac2().history, { revision: 3, by: 'uA', action: 'countered', at: 3_000 }] });
    await settle(t.h);
    expect(txt(root(t.h).querySelector('.live-alert p'))).toBe('Ari sent a counter-offer.');
    await click(t, '.live-alert button');
    expect(TestBed.inject(Router).url).toBe('/friends/trades/tradeAC2');
  });

  it('TRADE-032 / T8 (H-1423) a trade that isn\'t waiting for me: the h1 "This trade can\'t be countered" and View, under the back link', async () => {
    const t = await openTrade('/friends/trades/tradeAC2/counter', { me: 'uA', prepare: ({ trades }) => trades.stored.set('tradeAC2', ac2()) });
    expect(root(t.h).querySelector('.columns')).toBeNull();
    expect(Array.from(root(t.h).querySelectorAll('h1')).map(txt)).toEqual(["This trade can't be countered"]);
    expect(Array.from(root(t.h).querySelectorAll('a')).map(txt)).toEqual(['Trades', 'View']); // FRND-074 (a)
    expect(root(t.h).querySelector('app-empty-state a')!.getAttribute('href')).toBe('/friends/trades/tradeAC2');
    expect(txt(root(t.h).querySelector('app-empty-state h1'))).toBe("This trade can't be countered");
  });

  it('TRADE-021 (a), (e) / AC 37 (H-1884) a line\'s picture and name open its read-only details; the draft stays, nothing asks to discard it, and the stepper and Remove stay outside the button', async () => {
    const t = await openTrade(WISH_URL, { catalog: tradeCatalog() });
    await addFromPicker(t, 1, RUSH);
    const [give] = lineEls(t, 0);
    const open = give.querySelector<HTMLButtonElement>('button.line-open')!;
    expect(open.getAttribute('aria-label')).toBe('Ion Arc, OGN-012');
    expect(txt(document.getElementById(open.getAttribute('aria-describedby')!))).toBe('4 available, 1 in locked decks');
    expect(open.querySelector('.stepper, .remove, output')).toBeNull();
    open.click();
    await settle(t.h);
    const details = () => overlay()!.querySelector<HTMLElement>('app-friend-wish-dialog');
    expect(txt(details()!.querySelector('h2'))).toBe(ION);
    expect(txt(details()!.querySelector('.strong'))).toBe('× 2');
    details()!.querySelector<HTMLButtonElement>('.step-bar button[aria-label="Next card"]')!.click();
    await settle(t.h);
    expect(txt(details()!.querySelector('h2'))).toBe(RUSH);
    details()!.querySelector<HTMLButtonElement>('.close-button')!.click();
    await settle(t.h);
    expect(details()).toBeNull();
    expect(overlay()!.querySelector('app-confirm-dialog')).toBeNull();
    expect(document.activeElement).toBe(lineEls(t, 1)[0].querySelector('.line-open'));
    expect([lineEls(t, 0), lineEls(t, 1)].map((ls) => ls.map((l) => txt(l.querySelector('output'))))).toEqual([['2'], ['1']]);
    give.querySelector<HTMLElement>('.more')!.click();
    await settle(t.h);
    expect(details()).toBeNull();
    expect(txt(lineEls(t, 0)[0].querySelector('output'))).toBe('3');
  });

  it('TRADE-060 (4) / T15 (H-1423) a trade that can\'t be read: the h1 "Trade not found" and Back to Trades, under the back link', async () => {
    const t = await openTrade('/friends/trades/nope/counter', { me: 'uB' });
    expect(Array.from(root(t.h).querySelectorAll('h1')).map(txt)).toEqual(['Trade not found']);
    expect(Array.from(root(t.h).querySelectorAll('a')).map(txt)).toEqual(['Trades', 'Back to Trades']);
    expect(root(t.h).querySelector('app-empty-state a')!.getAttribute('href')).toBe('/friends/trades');
  });

  it('TRADE-004 / T7 (H-1423) /friends/trades/new with no friend: the h1 "Pick a friend to trade with" and the Friends button, under the back link', async () => {
    const t = await openTrade('/friends/trades/new', { me: 'uA' });
    expect(root(t.h).querySelector('.columns')).toBeNull();
    expect(Array.from(root(t.h).querySelectorAll('h1')).map(txt)).toEqual(['Pick a friend to trade with']);
    expect(Array.from(root(t.h).querySelectorAll('a')).map(txt)).toEqual(['Trades', 'Friends']);
    expect(root(t.h).querySelector('app-empty-state a')!.getAttribute('href')).toBe('/friends');
  });

  it('TRADE-060 (8) / F8 (H-1423) a trade with someone who isn\'t a friend: the h1 "You\'re not friends." (no "this player") and the Friends button, under the back link', async () => {
    const t = await openTrade('/friends/trades/new?with=uZ', { me: 'uA', prepare: ({ friendsRemote }) => void (friendsRemote.viewReply = () => ({ ok: false, code: 'permission-denied', reason: 'not-friends' })) });
    expect(root(t.h).querySelector('.columns')).toBeNull();
    expect(Array.from(root(t.h).querySelectorAll('h1')).map(txt)).toEqual(["You're not friends."]);
    expect(txt(root(t.h))).not.toContain('this player');
    expect(Array.from(root(t.h).querySelectorAll('a')).map(txt)).toEqual(['Trades', 'Friends']);
  });
});

