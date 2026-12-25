/**
 * SPEC-019 TRADE-020 / AC 32, SPEC-001 CARD-086 (d) (H-1810): "Stand-in picture" on the lines and in the pickers of a
 * trade. Ari (uA) owns SFD-R01, a stand-in; Bea (uB) owns Riot's OGN-007/298. Invented stand-in list on the committed card
 * data. The harness shows a card by its key and a printing by its id.
 */
import type { CollectionCatalogView } from '../../core/decks';
import { tradeRow } from '../../core/trades/testing/fake-trades';
import { withStandIns } from '../../shared/cards/stand-ins';
import { ENTRIES, FURY, R01, REAL, RUNE, listDoc } from '../../shared/cards/testing/stand-in-fixtures';
import type { FriendView } from '../../shared/friends/friend-view';
import type { TradeLine } from '../../shared/trades/trades';
import { ariView, beaView, clearOverlay, click, openTrade, overlay, placeRow, root, settle, txt, type Mine, type TradeTest } from './testing/trade-harness';

const LISTED = withStandIns(REAL, listDoc()).view;
const GONE = withStandIns(REAL, listDoc({ s: { [R01]: { ...ENTRIES[R01], gone: true } } })).view;
const OFF = withStandIns(REAL, listDoc({ enabled: false })).view;

const mineOf = (copyKey: string): Mine => ({
  places: { byCard: { [FURY]: { cardKey: FURY, owned: 1, rows: [placeRow({ kind: 'none' }, copyKey, 1)] } }, byDeck: {} } as unknown as Mine['places'],
  info: { folders: {}, decks: {} },
});
const friendWith = (base: FriendView, copyKey: string): FriendView => ({ ...base, collection: { [FURY]: { [copyKey]: 1 } }, decks: [] }) as FriendView;
const [ARI, BEA] = [mineOf(R01), mineOf(RUNE)];
const [ARI_SEEN, BEA_SEEN] = [friendWith(ariView(), R01), friendWith(beaView(), RUNE)];

const column = (t: TradeTest, i: 0 | 1) => root(t.h).querySelectorAll<HTMLElement>('.column')[i];
const meta = (t: TradeTest, i: 0 | 1) => txt(column(t, i).querySelector('.line .meta'));
const result = () => overlay()!.querySelector<HTMLElement>('app-trade-picker .result')!;

/** Opens a column's picker, reads its one result's lines, adds it and closes. */
async function pick(t: TradeTest, i: 0 | 1): Promise<string[]> {
  (column(t, i).querySelector('.add-cards') as HTMLElement).click();
  await settle(t.h);
  const lines = Array.from(result().querySelectorAll('.line')).map(txt);
  expect(txt(result().querySelector('.face'))).not.toContain('Stand-in');
  expect(result().querySelector('app-stand-in-chip')).toBeNull();
  (result().querySelector('.half--add') as HTMLElement).click();
  await settle(t.h);
  await click(t, 'app-trade-picker .close-button', true);
  return lines;
}

const line = (copyKey: string): TradeLine => ({ cardKey: FURY, copyKey, count: 1 });
const TRADE = tradeRow({ id: 'tradeR01', sending: [line(R01)], receiving: [line(RUNE)] });
const openIt = (me: 'uA' | 'uB', catalog: CollectionCatalogView) =>
  openTrade('/friends/trades/tradeR01', {
    me,
    catalog,
    mine: me === 'uA' ? ARI : BEA,
    view: me === 'uA' ? BEA_SEEN : ARI_SEEN,
    prepare: (x) => void x.trades.stored.set(TRADE.id, TRADE),
  });

describe('SPEC-019 the stand-in label on a trade (H-1810)', () => {
  beforeEach(() => clearOverlay());

  it.each<[string, CollectionCatalogView, boolean]>([
    ['listed', LISTED, true],
    ['gone', GONE, true],
    ['the list off', OFF, false],
  ])('TRADE-020, CARD-086 (d) / AC 32 (%s): the SFD-R01 result and editor line, directly after the printing label; OGN-007 has none', async (_what, catalog, has) => {
    const words = has ? ['Stand-in picture'] : [];
    const t = await openTrade('/friends/trades/new?with=uB', { catalog, mine: ARI, view: BEA_SEEN });
    expect(await pick(t, 0)).toEqual([R01, ...words, '1 available']);
    expect(await pick(t, 1)).toEqual([RUNE, 'Can send 1']);
    expect(meta(t, 0)).toBe([R01, ...words, '1 available'].join(', '));
    expect(meta(t, 1)).toBe(`${RUNE}, 1 available`);
    expect(root(t.h).querySelector('app-stand-in-chip')).toBeNull();
  });

  it.each<[string, CollectionCatalogView, boolean]>([
    ['listed', LISTED, true],
    ['gone', GONE, true],
    ['the list off', OFF, false],
  ])('TRADE-020, TRADE-018 / AC 32 (%s): the trade page, Ari’s Sending; the OGN-007 line has none', async (_what, catalog, has) => {
    const words = has ? ', Stand-in picture' : '';
    const ari = await openIt('uA', catalog);
    expect(meta(ari, 0)).toBe(`${R01}${words}, 1 available`);
    expect(meta(ari, 1)).toBe(RUNE);
    expect(root(ari.h).querySelector('app-stand-in-chip')).toBeNull();
  });

  it.each<[string, CollectionCatalogView, boolean]>([
    ['listed', LISTED, true],
    ['the list off', OFF, false],
  ])('TRADE-020 / AC 32 (%s): the trade page, Bea’s Receiving; her OGN-007 line has none', async (_what, catalog, has) => {
    const bea = await openIt('uB', catalog);
    expect(meta(bea, 1)).toBe(has ? `${R01}, Stand-in picture` : R01);
    expect(meta(bea, 0)).toBe(`${RUNE}, 1 available`);
  });
});
