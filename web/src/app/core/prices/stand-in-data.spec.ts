/**
 * H-1765: SPEC-021 PRICE-145, PRICE-146, ACs 42 and 43, SPEC-001 CARD-092 in the browser: `StandInData`, when
 * `prices/standins` is read, its cache, and which printings have a promo version. Invented fixture data; no network.
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { hasPromoVersion } from '../../shared/collection/foil-option';
import { readStandInDoc } from '../../shared/prices/stand-in-doc';
import { SyncService } from '../sync/sync.service';
import { PRICE_CACHE_KEY, PRICE_ENV } from './price-notice';
import { STAND_IN_CACHE_KEY, StandInData } from './stand-in-data';
import { STAND_IN_READER } from './stand-in-reader';

const RUNE = 'OGN-007/298';
const DOC = { schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, buildAt: '2026-12-24T20:06:31.000Z', syncedAt: '2026-12-24T21:00:00.000Z', s: {}, was: {}, promo: [RUNE] };
const MIN = 60_000;
const HOUR = 60 * MIN;

let now: number;
let map: Map<string, string>;
let read: ReturnType<typeof vi.fn<() => Promise<unknown>>>;
let signedIn: ReturnType<typeof signal<boolean>>;
let showPrices: ReturnType<typeof signal<boolean>>;

/** A page load: a new service on the same browser storage. */
function load(cache?: { readAt: number; doc: unknown }): StandInData {
  if (cache) map.set(STAND_IN_CACHE_KEY, JSON.stringify(cache));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: SyncService, useValue: { signedIn, showPrices } },
      { provide: STAND_IN_READER, useValue: read },
      { provide: PRICE_ENV, useValue: { now: () => now, storage: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) } } },
    ],
  });
  return TestBed.inject(StandInData);
}
const promo = (d: StandInData) => hasPromoVersion(RUNE, d.promo());

beforeEach(() => {
  now = Date.UTC(2026, 11, 25, 12);
  map = new Map();
  read = vi.fn(async (): Promise<unknown> => DOC);
  signedIn = signal(true);
  showPrices = signal(true);
});

describe('SPEC-021 PRICE-145: when the stand-in list is read (H-1765)', () => {
  it('PRICE-145 / AC 42: nothing until a screen asks; then one read per 24 hours per browser, a reload included; the price switch does not stop it', async () => {
    showPrices.set(false);
    let d = load();
    expect(read).not.toHaveBeenCalled();
    d.want();
    d.want(); // one read at a time
    await d.settled();
    expect(promo(d)).toBe(true);
    now += 24 * HOUR - 1;
    d.want();
    d = load();
    d.want();
    expect(read).toHaveBeenCalledTimes(1);
    expect(promo(d)).toBe(true); // from the cache
    now += 1;
    d.want();
    await d.settled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(JSON.parse(map.get(STAND_IN_CACHE_KEY)!)).toEqual({ readAt: now, doc: DOC });
  });

  it('PRICE-145 / AC 42: a signed-out visitor causes no read', () => {
    signedIn.set(false);
    load().want();
    expect(read).not.toHaveBeenCalled();
  });

  it('PRICE-145, CARD-092 / AC 42: a failed read keeps the cached list; no second try within 5 minutes, then one', async () => {
    read.mockRejectedValue(new Error('offline'));
    const d = load({ readAt: now - 30 * HOUR, doc: DOC });
    d.want();
    await d.settled();
    expect(promo(d)).toBe(true);
    now += 5 * MIN - 1;
    d.want();
    expect(read).toHaveBeenCalledTimes(1);
    now += 1;
    read.mockResolvedValue({ ...DOC, promo: [] });
    d.want();
    await d.settled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(promo(d)).toBe(false);
  });

  it('PRICE-145: a missing document is remembered for 1 hour, a reload included', async () => {
    read.mockResolvedValueOnce(null);
    let d = load();
    d.want();
    await d.settled();
    expect(d.promo()).toBeNull();
    now += HOUR - 1;
    d = load();
    d.want();
    expect(read).toHaveBeenCalledTimes(1);
    now += 1;
    d.want();
    await d.settled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(promo(d)).toBe(true);
  });

  it('PRICE-145: a list that is switched off or unusable is a document: it keeps its 24 hours', () => {
    for (const doc of [{ ...DOC, enabled: false }, { ...DOC, schemaVersion: 2 }]) {
      const d = load({ readAt: now - 2 * HOUR, doc });
      d.want();
      expect(d.promo()).toBeNull();
    }
    expect(read).not.toHaveBeenCalled();
  });

  it('SYNC-091, SYNC-141 (e) (as the price document): its own key, outside rift.*, so sign-out keeps it; a broken cache or full storage does no harm', async () => {
    expect(STAND_IN_CACHE_KEY.startsWith('rift.')).toBe(false);
    expect(STAND_IN_CACHE_KEY).not.toBe(PRICE_CACHE_KEY);
    map.set(STAND_IN_CACHE_KEY, '{not json');
    const d = load();
    map.set = () => {
      throw new Error('full');
    };
    d.want();
    await d.settled();
    expect(promo(d)).toBe(true);
  });
});

describe('SPEC-021 PRICE-142, PRICE-146, SPEC-001 CARD-092: a list the app can use (H-1765)', () => {
  it('PRICE-146 / AC 43: enabled not true, no list, or no usable promo: no printing has a promo version', () => {
    const { enabled: _e, ...noSwitch } = DOC;
    const { promo: _p, ...noPromo } = DOC;
    void _e;
    void _p;
    for (const doc of [{ ...DOC, enabled: false }, { ...DOC, enabled: 'true' }, noSwitch, noPromo, { ...DOC, promo: RUNE }, { ...DOC, s: undefined }, null, 'x', []]) expect(promo(load({ readAt: now, doc }))).toBe(false);
    expect(promo(load({ readAt: now, doc: DOC }))).toBe(true);
  });

  it('CARD-092: another schemaVersion or no s is unusable; a switched-off list can still be read (CARD-091); ids that are not text are left out of promo', () => {
    expect(readStandInDoc({ ...DOC, schemaVersion: 2 })).toBeNull();
    expect(readStandInDoc({ ...DOC, s: [] })).toBeNull();
    expect(readStandInDoc({ ...DOC, enabled: false })).toMatchObject({ enabled: false, promo: [RUNE] });
    expect(readStandInDoc({ ...DOC, promo: [RUNE, 7, null] })!.promo).toEqual([RUNE]);
  });
});
