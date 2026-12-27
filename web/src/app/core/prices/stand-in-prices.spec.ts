/**
 * SPEC-021 PRICE-112, PRICE-144, SPEC-001 CARD-085 (H-1764): the stand-ins' prices beside Riot's never change when the
 * price document is read. The same day of use is run with no list, a switched-off list and a full list.
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { withStandIns } from '../../shared/cards/stand-ins';
import { R01, REAL, RUNE, listDoc } from '../../shared/cards/testing/stand-in-fixtures';
import { SyncService } from '../sync/sync.service';
import { PriceData } from './price-data';
import { PRICE_ENV, PRICE_READER } from './price-notice';
import { StandInPrices } from './stand-in-prices';

const DOC: TcgPriceDoc = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-24T20:06:31+0000',
  syncedAt: '2026-12-24T21:00:00.000Z',
  p: { [RUNE]: { id: 900007, n: 0.4, f: 1.1 } },
  stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};
const MIN = 60_000;
const HOUR = 60 * MIN;
const LISTS = {
  'no list': withStandIns(REAL, null).prices,
  'a switched-off list': withStandIns(REAL, listDoc({ enabled: false })).prices,
  'a full list': withStandIns(REAL, listDoc()).prices,
};

/** Runs two days of use; `lists` are the stand-in prices set one after the other between the steps. */
async function reads(lists: (typeof LISTS)[keyof typeof LISTS][]): Promise<number[]> {
  TestBed.resetTestingModule();
  let now = 0;
  let fail = false;
  const at: number[] = [];
  const kept = new Map<string, string>();
  const showPrices = signal(true);
  TestBed.configureTestingModule({
    providers: [
      { provide: SyncService, useValue: { signedIn: signal(true), showPrices } },
      { provide: PRICE_READER, useValue: () => (at.push(now), fail ? Promise.reject(new Error('offline')) : Promise.resolve(DOC)) },
      { provide: PRICE_ENV, useValue: { now: () => now, storage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } } },
    ],
  });
  const prices = TestBed.inject(PriceData);
  const map = TestBed.inject(StandInPrices).map;
  let i = 0;
  const step = async (t: number) => {
    now = t;
    map.set(lists[i++ % lists.length]);
    TestBed.tick();
    prices.want();
    prices.want();
    await prices.settled();
    TestBed.tick();
  };
  await step(0);
  await step(3 * HOUR);
  await step(24 * HOUR - 1);
  await step(24 * HOUR);
  fail = true;
  await step(48 * HOUR);
  await step(48 * HOUR + 4 * MIN);
  await step(48 * HOUR + 5 * MIN);
  fail = false;
  showPrices.set(false);
  await step(49 * HOUR);
  showPrices.set(true);
  await step(50 * HOUR);
  return at;
}
const AS_BEFORE = [0, 24 * HOUR, 48 * HOUR, 48 * HOUR + 5 * MIN, 50 * HOUR];

describe('SPEC-021 PRICE-112 with the stand-in list (H-1764)', () => {
  for (const [name, map] of Object.entries(LISTS))
    it(`PRICE-112, CARD-085: ${name}: the price document is read at the same times as before stand-ins`, async () => {
      expect(await reads([map])).toEqual(AS_BEFORE);
    });

  it('PRICE-112, PRICE-144: a list that arrives, goes off and comes back while a page is open causes no read of the price document', async () => {
    expect(await reads(Object.values(LISTS))).toEqual(AS_BEFORE);
  });

  it('PRICE-144: with no list the document is the one the cache gives; a full list adds the stand-ins’ entries and changes none of Riot’s', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: SyncService, useValue: { signedIn: signal(true), showPrices: signal(true) } },
        { provide: PRICE_READER, useValue: async () => DOC },
        { provide: PRICE_ENV, useValue: { now: () => 0, storage: null } },
      ],
    });
    const prices = TestBed.inject(PriceData);
    const map = TestBed.inject(StandInPrices).map;
    prices.want();
    await prices.settled();
    expect(prices.doc()!.p).toEqual(DOC.p);
    map.set(LISTS['a full list']);
    expect(prices.doc()!.p[RUNE]).toEqual(DOC.p[RUNE]);
    expect(prices.doc()!.p[R01]).toEqual({ id: 900033, n: 0.3, f: 0.9 });
    map.set(LISTS['a switched-off list']);
    expect(prices.doc()!.p).toEqual(DOC.p);
  });
});
