/**
 * SPEC-001 CARD-082, CARD-092 (H-1764): a trade line for a stand-in whose id has a "!" part. The part never shows, with
 * the list, with no list (the printing isn't found), and while the card data is still loading or failed.
 */
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../../core/cards/card-data';
import { withStandIns } from '../../shared/cards/stand-ins';
import { APHELIOS, ENTRIES, FURY, JARVAN, JARVAN_ID, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../../shared/cards/testing/stand-in-fixtures';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { TradeCards } from './trade-cards';

function setup(loadCatalog: () => Promise<CatalogResult>): TradeCards {
  const stores = createBrowserStores(new MemoryBackend(), { now: () => 0, changed: () => undefined, readOnly: () => false });
  TestBed.configureTestingModule({ providers: [TradeCards, provideTestStores(stores), { provide: CardData, useValue: { loadCatalog, sourceChanged: new Subject<void>() } satisfies Partial<CardData> }] });
  return TestBed.inject(TradeCards);
}

describe('TradeCards: the text of a stand-in (H-1764)', () => {
  it('CARD-082, CARD-092: with no list the line reads the code without the part from "!"', async () => {
    const cards = setup(async () => ({ status: 'ok', catalog: REAL }));
    await vi.waitFor(() => expect(cards.catalog()).toBe(REAL));
    expect(cards.printing(JARVAN_ID)).toBe('RAD-179*/167');
    expect(cards.label(JARVAN, JARVAN_ID)).toBe('Jarvan IV, Exemplar of Demacia (RAD-179*/167)');
    expect(cards.printing('SFD-R77')).toBe('SFD-R77');
    expect(cards.printing(RUNE)).toBe(RUNE);
  });

  it('CARD-082: with the list the line reads the stand-in’s label', async () => {
    const { view } = withStandIns(REAL, listDoc());
    const cards = setup(async () => ({ status: 'ok', catalog: view }));
    await vi.waitFor(() => expect(cards.catalog()).toBe(view));
    expect(cards.printing(JARVAN_ID)).toBe('RAD-179*/167 Overnumber, Signature');
  });

  it('CARD-088 (4), CARD-087 (d): Riot gave Aphelios’s id to Jarvan IV: the line never shows Jarvan IV’s art; with the list, Aphelios’s own', async () => {
    const taken = catalogWith(riotPrinting('RAD-179*/167', JARVAN, 'RAD-176/167'));
    let catalog = taken;
    const cards = setup(async () => ({ status: 'ok', catalog }));
    await vi.waitFor(() => expect(cards.catalog()).toBe(taken));
    expect(cards.thumb(JARVAN, 'RAD-179*/167')).toBe(REAL.printings['RAD-176/167'].art.thumbnailUrl);
    expect(cards.thumb(APHELIOS, 'RAD-179*/167')).toBeNull();
    TestBed.resetTestingModule();
    catalog = withStandIns(taken, listDoc()).view;
    const listed = setup(async () => ({ status: 'ok', catalog }));
    await vi.waitFor(() => expect(listed.catalog()).toBe(catalog));
    expect(listed.thumb(APHELIOS, 'RAD-179*/167')).toBe(REAL.printings['RAD-179/167'].art.thumbnailUrl);
  });

  it('CARD-082: while the card data loads, and when it failed, the part from "!" does not show either', async () => {
    const cards = setup(async () => ({ status: 'error' }));
    expect(cards.printing(JARVAN_ID)).toBe('RAD-179*/167');
    await vi.waitFor(() => expect(cards.catalogFailed()).toBe(true));
    expect(cards.printing(JARVAN_ID)).toBe('RAD-179*/167');
  });

  it('TRADE-020, CARD-086 (a): standIn follows the printing the line reads as: a stand-in and a gone one yes; Riot’s, no printing, the list off, no list and Riot’s own SFD-R01 no', async () => {
    const doc = { ...ENTRIES[R01], gone: true as const };
    for (const [what, catalog, want] of [
      ['listed', withStandIns(REAL, listDoc()).view, true],
      ['gone', withStandIns(REAL, listDoc({ s: { [R01]: doc } })).view, true],
      ['off', withStandIns(REAL, listDoc({ enabled: false })).view, false],
      ['no list', REAL, false],
      ['Riot has it', withStandIns(catalogWith(riotPrinting(R01, FURY, RUNE)), listDoc()).view, false],
    ] as const) {
      TestBed.resetTestingModule();
      const cards = setup(async () => ({ status: 'ok', catalog }));
      expect(cards.standIn(FURY, R01), `${what}, still loading`).toBe(false);
      await vi.waitFor(() => expect(cards.catalog()).toBe(catalog));
      expect(cards.standIn(FURY, R01), what).toBe(want);
      expect([cards.standIn(FURY, RUNE), cards.standIn(FURY, 'u')], what).toEqual([false, false]);
    }
  });
});
