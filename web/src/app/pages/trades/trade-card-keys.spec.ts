/**
 * SPEC-001 CARD-087 (d), CARD-088 (4) (H-1764): every printing text on the trade pages is asked for with its card, so an
 * id Riot gave to another card is never read as that card's printing. The harness's cards answer with both.
 */
import { tradeRow } from '../../core/trades/testing/fake-trades';
import { TradeCards } from './trade-cards';
import { clearOverlay, click, openTrade, overlay, root, settle, txt, type TradeTest } from './testing/trade-harness';

const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const columns = (t: TradeTest) => Array.from(root(t.h).querySelectorAll<HTMLElement>('.column'));
const metas = (t: TradeTest) => columns(t).map((c) => txt(c.querySelector('.line .meta')));

/** From here on a printing's text is "<copy key> of <card key>". */
async function nameTheCard(t: TradeTest): Promise<void> {
  const cards = t.h.routeDebugElement!.injector.get(TradeCards) as { printing: (copyKey: string, cardKey?: string) => string };
  cards.printing = (copyKey, cardKey) => `${copyKey} of ${cardKey}`;
  t.cards.places.update((p) => (p ? { ...p } : p)); // the lines are built again
  await settle(t.h);
}

beforeEach(() => clearOverlay());

describe('Trade pages: a printing is read for its card (H-1764)', () => {
  it('CARD-088 (4), TRADE-018: one trade’s lines, both sides', async () => {
    const give = { cardKey: ION, copyKey: 'OGN-012', count: 2 };
    const get = { cardKey: RUSH, copyKey: 'OGN-030', count: 1 };
    const trade = tradeRow({
      id: 'tradeAC2',
      sending: [give],
      receiving: [get],
      history: [{ revision: 1, by: 'uA', action: 'proposed', at: 1_000, sending: [give], receiving: [get], emptySide: 'none' }],
    });
    const t = await openTrade('/friends/trades/tradeAC2', { me: 'uA', prepare: (x) => void x.trades.stored.set(trade.id, trade) });
    await nameTheCard(t);
    const [sending, receiving] = metas(t);
    expect(sending).toContain('OGN-012 of Ion Arc');
    expect(receiving).toContain('OGN-030 of Lightning Rush');
  });

  it('CARD-088 (4), TRADE-011, TRADE-014, TRADE-015: the trade screen’s lines, its picker and Review trade', async () => {
    const t = await openTrade(`/friends/trades/new?with=uB&card=${encodeURIComponent(ION)}&printing=OGN-012&count=2`);
    await nameTheCard(t);
    columns(t)[1].querySelector<HTMLElement>('.add-cards')!.click();
    await settle(t.h);
    const result = Array.from(overlay()!.querySelectorAll<HTMLElement>('.result')).find((r) => txt(r.querySelector('.name')) === RUSH)!;
    expect(txt(result)).toContain('OGN-030 of Lightning Rush');
    result.querySelector<HTMLElement>('.half--add')!.click();
    await settle(t.h);
    overlay()!.querySelector<HTMLElement>('app-trade-picker .close-button')!.click();
    await settle(t.h);
    const [sending, receiving] = metas(t);
    expect(sending).toContain('OGN-012 of Ion Arc');
    expect(receiving).toContain('OGN-030 of Lightning Rush');
    await click(t, '.review');
    expect(Array.from(overlay()!.querySelectorAll('app-trade-review .code')).map(txt)).toEqual(['OGN-012 of Ion Arc', 'OGN-030 of Lightning Rush']);
  });
});
