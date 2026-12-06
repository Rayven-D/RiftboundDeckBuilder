// SPEC-019 Trades (H-880): the browser's pure trade helpers: the trade id and the TRADE-150 messages.
import { TRADE_ID_PATTERN } from '@shared/trades';
import { listText, newTradeId, tradeErrorText, type TradeCallFailure } from './trades';

const ctx = {
  friend: 'Bea',
  cardLabel: (cardKey: string, copyKey: string) => `${cardKey} · ${copyKey === 'u' ? 'no printing' : copyKey}`,
};
const fail = (details: TradeCallFailure['details']): TradeCallFailure => ({ ok: false, code: 'failed-precondition', details });

describe('SPEC-019 trade id (TRADE-061)', () => {
  it('TRADE-061 a new trade id is 20 characters [0-9A-Za-z], different each time', () => {
    const a = newTradeId();
    const b = newTradeId();
    expect(a).toMatch(TRADE_ID_PATTERN);
    expect(b).toMatch(TRADE_ID_PATTERN);
    expect(a).not.toBe(b);
  });

  it('TRADE-061 bytes of 248 and above are skipped (no modulo bias)', () => {
    let call = 0;
    const id = newTradeId((n) => new Uint8Array(n).fill(call++ === 0 ? 250 : 63));
    expect(id).toBe('1'.repeat(20));
  });
});

describe('SPEC-019 messages (TRADE-150)', () => {
  it('TRADE-150 lists read "a", "a and b", "a, b and c", then "and n more"', () => {
    expect(listText(['a'])).toBe('a');
    expect(listText(['a', 'b'])).toBe('a and b');
    expect(listText(['a', 'b', 'c'])).toBe('a, b and c');
    expect(listText(['a', 'b', 'c', 'd', 'e'])).toBe('a, b, c and 2 more');
  });

  it('TRADE-150 / AC 3 SENDING_UNAVAILABLE names the card and what can be sent', () => {
    const f = fail({ reason: 'SENDING_UNAVAILABLE', lines: [{ side: 'self', cardKey: 'Ion Arc', copyKey: 'OGN-012', available: 4 }] });
    expect(tradeErrorText(f, ctx)).toBe("You don't have enough copies to send: Ion Arc · OGN-012 (you can send 4).");
  });

  it('TRADE-150 / AC 8 ACCEPT_UNAVAILABLE: own lines with counts, the friend’s without', () => {
    const own = fail({ reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'self', cardKey: 'Ion Arc', copyKey: 'OGN-012', available: 3 }] });
    expect(tradeErrorText(own, ctx)).toBe(
      "This trade can't go ahead, so nothing changed. You no longer have enough of: Ion Arc · OGN-012 (you have 3). You can counter or decline it.",
    );
    const theirs = fail({ reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'friend', cardKey: 'Lightning Rush', copyKey: 'OGN-030', available: null }] });
    expect(tradeErrorText(theirs, ctx)).toBe(
      "This trade can't go ahead, so nothing changed. Bea no longer has enough of: Lightning Rush · OGN-030. You can counter or decline it.",
    );
  });

  it('TRADE-150 RECEIVING_UNAVAILABLE, TRADE_CLOSED by status, NOT_YOUR_TURN, DATA_NOT_READY and the friend limit', () => {
    expect(
      tradeErrorText(fail({ reason: 'RECEIVING_UNAVAILABLE', lines: [{ side: 'friend', cardKey: 'Lightning Rush', copyKey: 'u', available: 0 }] }), ctx),
    ).toBe("Bea doesn't have enough copies to trade: Lightning Rush · no printing (0 available).");
    expect(tradeErrorText(fail({ reason: 'TRADE_CLOSED', status: 'cancelled' }), ctx)).toBe('This trade was cancelled.');
    expect(tradeErrorText(fail({ reason: 'TRADE_CLOSED', status: 'accepted' }), ctx)).toBe('This trade was already accepted.');
    expect(tradeErrorText(fail({ reason: 'NOT_YOUR_TURN' }), ctx)).toBe("It's Bea's turn to answer this trade.");
    expect(tradeErrorText(fail({ reason: 'DATA_NOT_READY', whose: 'friend' }), ctx)).toBe("Bea's cards can't be traded right now. Try again later.");
    expect(tradeErrorText(fail({ reason: 'TOO_MANY_OPEN_USER', whose: 'friend' }), ctx)).toBe('Bea has too many open trades right now.');
    expect(tradeErrorText(fail({ reason: 'RECEIVING_REQUIRED' }), ctx)).toBe("Add a card from Bea, or tick 'Bea sends nothing'.");
  });

  it('TRADE-150 / TRADE-101 the client reasons and unknown errors', () => {
    expect(tradeErrorText({ details: null, client: 'OFFLINE' }, ctx)).toBe("You're offline. Connect to the internet to trade.");
    expect(tradeErrorText({ details: null, client: 'NOT_SYNCED' }, ctx)).toBe(
      "Your latest changes haven't synced yet, so nothing was sent. Try again in a moment.",
    );
    expect(tradeErrorText({ details: null }, ctx)).toBe("Couldn't reach Rift Builder, so nothing changed. Try again.");
  });
});
