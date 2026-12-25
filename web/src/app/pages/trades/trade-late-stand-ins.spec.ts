/**
 * SPEC-021 PRICE-145, SPEC-019 TRADE-020, SPEC-001 CARD-086 (H-1776): a trade page opened in a new browser, before the
 * stand-in list is read. When the list arrives the page shows the stand-in without reopening, and keeps what the user is
 * doing. The real TradeCards over test stores: Ari (uA) owns 2 of SFD-R01. Invented list on the committed card data.
 */
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import type { CatalogResult } from '../../core/cards/card-data';
import { signInLater } from '../../core/cards/testing/sign-in-later';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { tradeRow } from '../../core/trades/testing/fake-trades';
import { withStandIns } from '../../shared/cards/stand-ins';
import { FURY, R01, REAL, listDoc } from '../../shared/cards/testing/stand-in-fixtures';
import { CardArt } from '../../shared/deck/card-art';
import type { TradeLine } from '../../shared/trades/trades';
import { clearOverlay, click, openTrade, overlay, root, settle, txt, type TradeTest } from './testing/trade-harness';

const LISTED = withStandIns(REAL, listDoc()).view;
const PICTURE = LISTED.printings[R01].art.thumbnailUrl;
const line = (copyKey: string, count: number): TradeLine => ({ cardKey: FURY, copyKey, count });
const NEW_URL = `/friends/trades/new?with=uB&card=${encodeURIComponent(FURY)}&printing=${R01}&count=1`;

async function open(url: string, prepare?: NonNullable<Parameters<typeof openTrade>[1]>['prepare']) {
  const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  await stores.raw.collection.save({ schemaVersion: 1, updatedAt: '2026-12-24T10:00:00.000Z', catalogVersion: '', cards: { [FURY]: { quantity: 2, byPrinting: { [R01]: 2 } } } });
  let catalog = REAL;
  const sourceChanged = new Subject<void>();
  const checkPrintings = vi.fn<(lines: readonly { cardKey: string; copyKey: string }[]) => void>();
  const loadCatalog = async (): Promise<CatalogResult> => ({ status: 'ok', catalog });
  const t = await openTrade(url, { prepare, real: { stores, cardData: { sourceChanged, checkPrintings, loadCatalog } } });
  await settle(t.h);
  return {
    t,
    checkPrintings,
    arrive: async () => {
      catalog = LISTED;
      sourceChanged.next();
      await settle(t.h);
    },
  };
}

const sending = (t: TradeTest) => root(t.h).querySelector<HTMLElement>('.column')!;
const meta = (t: TradeTest) => txt(sending(t).querySelector('.line .meta'));
const picture = (t: TradeTest) => (t.h.routeDebugElement!.query(By.directive(CardArt)).componentInstance as CardArt).imageUrl();
const picker = () => overlay()!.querySelector<HTMLElement>('app-trade-picker')!;

describe('Trade pages: the stand-in list arrives while the page is open (H-1776)', () => {
  beforeEach(() => clearOverlay());

  it('TRADE-020, PRICE-145: the trade page: the line gets its name, picture and "Stand-in picture" without reopening; the focus stays; its ids were checked for the early re-read', async () => {
    const trade = tradeRow({
      id: 'tradeR01',
      sending: [line(R01, 1)],
      receiving: [line('SFD-R77', 1)],
      history: [{ revision: 1, by: 'uA', action: 'proposed', at: 1_000, sending: [line('SFD-R78', 1)], receiving: [], emptySide: 'receiving' }],
    });
    const { t, checkPrintings, arrive } = await open('/friends/trades/tradeR01', (x) => void x.trades.stored.set(trade.id, trade));
    expect(txt(sending(t).querySelector('.name'))).toBe('Fury Rune');
    expect(meta(t)).toBe('SFD-R01, 2 available');
    expect(picture(t)).toBeNull();
    // The trade's lines and its rounds'.
    expect(checkPrintings.mock.lastCall![0].map((l) => l.copyKey)).toEqual([R01, 'SFD-R77', 'SFD-R78']);
    const button = root(t.h).querySelector<HTMLElement>('.cancel-trade')!;
    button.focus();
    await arrive();
    expect(meta(t)).toBe('SFD-R01, Stand-in picture, 2 available');
    expect(picture(t)).toBe(PICTURE);
    expect(document.activeElement).toBe(button);
  });

  it('TRADE-020, TRADE-013, PRICE-145: the trade screen: the changed line, its count and the focus stay', async () => {
    const { t, checkPrintings, arrive } = await open(NEW_URL);
    await click(t, '.line .more');
    expect(checkPrintings.mock.lastCall![0]).toEqual([line(R01, 2)]);
    const fewer = sending(t).querySelector<HTMLElement>('.line .fewer')!;
    fewer.focus();
    expect(picture(t)).toBeNull();
    await arrive();
    expect(meta(t)).toBe('SFD-R01, Stand-in picture, 2 available');
    expect(picture(t)).toBe(PICTURE);
    expect(sending(t).querySelectorAll('.line')).toHaveLength(1);
    expect(txt(sending(t).querySelector('output'))).toBe('2');
    expect(document.activeElement).toBe(fewer);
  });

  it('TRADE-020, TRADE-011, PRICE-145: the open picker: it stays open with its search text and focus, and its result becomes the stand-in’s', async () => {
    const { t, arrive } = await open(NEW_URL);
    await click(t, '.column .add-cards');
    const [box, field] = [picker(), picker().querySelector<HTMLInputElement>('input[type="search"]')!];
    field.focus();
    field.value = 'fury';
    field.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 200)); // the search's debounce
    await settle(t.h);
    const lines = () => Array.from(picker().querySelectorAll('.result .line')).map(txt);
    expect(lines()).toEqual(['SFD-R01', '2 available']);
    await arrive();
    expect(picker()).toBe(box);
    expect(lines()).toEqual(['SFD-R01', 'Stand-in picture', '2 available']);
    expect(field.value).toBe('fury');
    expect(document.activeElement).toBe(field);
    await click(t, 'app-trade-picker .close-button', true);
    expect(txt(sending(t).querySelector('output'))).toBe('1');
  });

  it('PRICE-145, TRADE-020 (H-1826): opened signed out in a new browser, then signed in on that page: the stand-in’s name and picture come without reopening', async () => {
    const trade = tradeRow({ id: 'tradeR01', sending: [line(R01, 1)], receiving: [line('SFD-R77', 1)] });
    const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
    const later = signInLater();
    const t = await openTrade('/friends/trades/tradeR01', { prepare: (x) => void x.trades.stored.set(trade.id, trade), real: { stores, cardData: later.providers } });
    expect(root(t.h).querySelector('.column')).toBeNull();
    expect(later.reads()).toBe(0);
    later.signIn();
    await vi.waitFor(async () => {
      await settle(t.h);
      expect(meta(t)).toContain('SFD-R01, Stand-in picture');
    });
    expect(picture(t)).toBe(PICTURE);
    expect(later.reads()).toBe(1);
  });

  it('PRICE-145, TRADE-020 (H-1828): opened after the session was lost, with no list held, then signed in again on that page: the stand-in’s name and picture come without reopening', async () => {
    const trade = tradeRow({ id: 'tradeR01', sending: [line(R01, 1)], receiving: [line('SFD-R77', 1)] });
    const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
    const later = signInLater('session-lost');
    const prepare: NonNullable<Parameters<typeof openTrade>[1]>['prepare'] = (x) => {
      x.trades.stored.set(trade.id, trade);
      x.sync.signedIn.set(false);
    };
    const t = await openTrade('/friends/trades/tradeR01', { prepare, real: { stores, cardData: later.providers } });
    expect(root(t.h).querySelector('.column')).toBeNull();
    expect(later.reads()).toBe(0);
    later.signIn();
    await vi.waitFor(async () => {
      await settle(t.h);
      expect(meta(t)).toContain('SFD-R01, Stand-in picture');
    });
    expect(picture(t)).toBe(PICTURE);
    expect(later.reads()).toBe(1);
  });
});
