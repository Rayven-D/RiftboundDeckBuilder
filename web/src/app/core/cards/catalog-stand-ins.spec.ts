/**
 * SPEC-001 CARD-080, CARD-085, CARD-091, CARD-092, SPEC-021 PRICE-145, ACs 42 and 44 (H-1764): the catalog every page
 * reads holds the stand-ins of the list this browser has; when the list is read; and nothing without a list.
 */
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { R01, FURY, SNAPSHOT, listDoc } from '../../shared/cards/testing/stand-in-fixtures';
import { PRICE_ENV } from '../prices/price-notice';
import { STAND_IN_CACHE_KEY, StandInData } from '../prices/stand-in-data';
import { StandInPrices } from '../prices/stand-in-prices';
import { STAND_IN_READER } from '../prices/stand-in-reader';
import { createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { SignInGate } from '../sync/sign-in-gate';
import { SyncService } from '../sync/sync.service';
import { provideOpenGate } from '../sync/testing/open-gate';
import { CardData } from './card-data';
import { catalogFromSnapshot } from './card-snapshot';
import { provideCardSnapshot } from './testing/card-snapshot';

const MIN = 60_000;
const HOUR = 60 * MIN;
let now: number;
let kept: Map<string, string>;
let read: ReturnType<typeof vi.fn<() => Promise<unknown>>>;

function setup(o: { cache?: { readAt: number; doc: unknown }; signedOut?: boolean } = {}) {
  if (o.cache) kept.set(STAND_IN_CACHE_KEY, JSON.stringify(o.cache));
  const stores = createBrowserStores(new MemoryBackend(), { now: () => now, changed: () => undefined, readOnly: () => false });
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideTestStores(stores),
      provideCardSnapshot(async () => SNAPSHOT),
      ...(o.signedOut ? [] : [provideOpenGate()]),
      { provide: SyncService, useValue: { signedIn: signal(!o.signedOut), showPrices: signal(true) } },
      { provide: STAND_IN_READER, useValue: read },
      { provide: PRICE_ENV, useValue: { now: () => now, storage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } } },
    ],
  });
  const cardData = TestBed.inject(CardData);
  const catalog = async () => {
    const r = await cardData.loadCatalog();
    if (r.status !== 'ok') throw new Error('no catalog');
    return r.catalog;
  };
  return { stores, cardData, catalog };
}

beforeEach(() => {
  now = Date.UTC(2026, 11, 25, 12);
  kept = new Map();
  read = vi.fn(async (): Promise<unknown> => listDoc());
});

describe('SPEC-001 CARD-080: the catalog with stand-ins (H-1764)', () => {
  it('CARD-080, PRICE-145 / AC 42: the list this browser holds is in the catalog at once, with no read; the same catalog object every time', async () => {
    const { catalog } = setup({ cache: { readAt: now - HOUR, doc: listDoc() } });
    const c = await catalog();
    expect(c.printings[R01]).toMatchObject({ standIn: true, cardKey: FURY });
    expect(await catalog()).toBe(c);
    expect(read).not.toHaveBeenCalled();
    expect(TestBed.inject(StandInPrices).map()!.own[R01]).toEqual({ id: 900033, n: 0.3, f: 0.9 });
  });

  it('CARD-080, PRICE-145 / AC 42: with no list yet the catalog comes without waiting; when the read ends, pages are told and get the stand-ins', async () => {
    let arrive: (doc: unknown) => void = () => undefined;
    read.mockImplementation(() => new Promise((r) => (arrive = r)));
    const { catalog, cardData } = setup();
    const told = vi.fn();
    cardData.sourceChanged.subscribe(told);
    expect((await catalog()).printings[R01]).toBeUndefined();
    expect(read).toHaveBeenCalledTimes(1);
    arrive(listDoc());
    await TestBed.inject(StandInData).settled();
    expect(told).toHaveBeenCalledTimes(1);
    expect((await catalog()).printings[R01].standIn).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('CARD-080: a new list with only other prices and dates keeps the catalog object and tells nobody, but the prices are new', async () => {
    const { catalog, cardData } = setup({ cache: { readAt: now - 25 * HOUR, doc: listDoc() } });
    const s = listDoc().s;
    read.mockResolvedValue(listDoc({ syncedAt: '2026-12-25T21:00:00.000Z', s: { ...s, [R01]: { ...s[R01], n: 0.35 } } }));
    const told = vi.fn();
    cardData.sourceChanged.subscribe(told);
    const before = await catalog();
    await TestBed.inject(StandInData).settled();
    expect(await catalog()).toBe(before);
    expect(told).not.toHaveBeenCalled();
    expect(TestBed.inject(StandInPrices).map()!.own[R01].n).toBe(0.35);
  });
});

describe('SPEC-001 CARD-092, PRICE-143: without a usable list nothing changes (H-1764)', () => {
  for (const [name, doc] of [['a missing document', null], ['schemaVersion 2', { ...listDoc(), schemaVersion: 2 }]] as const)
    it(`CARD-092 / AC 30: ${name}: the catalog is the snapshot’s, no stand-in and no error`, async () => {
      const { catalog } = setup({ cache: { readAt: now, doc } });
      const c = await catalog();
      expect(c).toEqual(catalogFromSnapshot(SNAPSHOT));
      expect(c.riot).toBeUndefined();
      expect(TestBed.inject(StandInPrices).map()).toBeNull();
    });

  it('CARD-092 / AC 30: a failed first read gives the snapshot’s catalog and no error', async () => {
    read.mockRejectedValue(new Error('offline'));
    const { catalog } = setup();
    expect(await catalog()).toEqual(catalogFromSnapshot(SNAPSHOT));
    await TestBed.inject(StandInData).settled();
    expect((await catalog()).riot).toBeUndefined();
  });

  it('PRICE-143, PRICE-145 / AC 42: a signed-out visitor gets the snapshot’s catalog, with no read, even when a list is cached', async () => {
    const { catalog } = setup({ signedOut: true, cache: { readAt: now - 30 * HOUR, doc: listDoc() } });
    expect((await catalog()).printings[R01]).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
  });
});

describe('SPEC-021 PRICE-145: signing in on an open page (H-1826)', () => {
  const signIn = async () => {
    (TestBed.inject(SyncService).signedIn as unknown as WritableSignal<boolean>).set(true);
    TestBed.inject(SignInGate).set('open');
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 20));
    await TestBed.inject(StandInData).settled();
  };

  it('PRICE-145: with no list held: it is read once, and pages are told once, when it is there', async () => {
    const { catalog, cardData } = setup({ signedOut: true });
    const told = vi.fn();
    cardData.sourceChanged.subscribe(told);
    await catalog();
    await signIn();
    expect(read).toHaveBeenCalledTimes(1);
    expect(told).toHaveBeenCalledTimes(1);
    expect((await catalog()).printings[R01].standIn).toBe(true);
  });

  it('PRICE-145: with a list held: pages are told once, without a read', async () => {
    const { catalog, cardData } = setup({ signedOut: true, cache: { readAt: now - HOUR, doc: listDoc() } });
    const told = vi.fn();
    cardData.sourceChanged.subscribe(told);
    await catalog();
    await signIn();
    expect(read).not.toHaveBeenCalled();
    expect(told).toHaveBeenCalledTimes(1);
    expect((await catalog()).printings[R01].standIn).toBe(true);
  });

  it('PRICE-145: no page asked for the cards yet, or there is no list: nobody is told', async () => {
    const a = setup({ signedOut: true, cache: { readAt: now - HOUR, doc: listDoc() } });
    const told = vi.fn();
    a.cardData.sourceChanged.subscribe(told);
    await signIn();
    const b = setup({ signedOut: true, cache: { readAt: now, doc: null } });
    b.cardData.sourceChanged.subscribe(told);
    await b.catalog();
    await signIn();
    expect(told).not.toHaveBeenCalled();
  });
});

describe('SPEC-021 PRICE-145: signing in again after a lost session on an open page (H-1828)', () => {
  const signInAgain = async () => {
    (TestBed.inject(SyncService).signedIn as unknown as WritableSignal<boolean>).set(true);
    TestBed.inject(SignInGate).set('open');
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 20));
    await TestBed.inject(StandInData).settled();
  };
  const lost = (cache?: { readAt: number; doc: unknown }) => {
    const o = setup({ signedOut: true, cache });
    TestBed.inject(SignInGate).set('session-lost');
    const told = vi.fn();
    o.cardData.sourceChanged.subscribe(told);
    return { ...o, told };
  };

  it('PRICE-145 (H-1828): with no list held: nothing is read while the session is lost; then it is read once, and pages are told once', async () => {
    const { catalog, told } = lost();
    expect((await catalog()).printings[R01]).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
    await signInAgain();
    expect(read).toHaveBeenCalledTimes(1);
    expect(told).toHaveBeenCalledTimes(1);
    expect((await catalog()).printings[R01].standIn).toBe(true);
  });

  it('PRICE-145 (H-1828): with a list older than 24 hours held: pages have it at once; the new one is asked for after signing in', async () => {
    const { catalog, told } = lost({ readAt: now - 30 * HOUR, doc: listDoc() });
    expect((await catalog()).printings[R01].standIn).toBe(true);
    expect(read).not.toHaveBeenCalled();
    await signInAgain();
    expect(read).toHaveBeenCalledTimes(1);
    expect(told).not.toHaveBeenCalled(); // the same stand-ins: nothing to read again
  });
});

describe('SPEC-021 PRICE-145: the early re-read from stored ids (H-1764)', () => {
  const owned = (id: string) => ({ schemaVersion: 1 as const, updatedAt: '2026-12-24T10:00:00.000Z', catalogVersion: 'x', cards: { [FURY]: { quantity: 1, byPrinting: { [id]: 1 } } } });
  /** Loads the catalog and lets the check of the stored ids and any read end. */
  const look = async (catalog: () => Promise<unknown>) => {
    await catalog();
    await new Promise((r) => setTimeout(r, 20));
    await TestBed.inject(StandInData).settled();
  };

  it('PRICE-145 / AC 44: an owned id the held list lacks makes one read; the list then resolves it and no further read follows', async () => {
    const { [R01]: _r01, ...without } = listDoc().s;
    void _r01;
    const { catalog, stores } = setup({ cache: { readAt: now - 6 * MIN, doc: listDoc({ s: without }) } });
    await stores.raw.collection.save(owned(R01));
    await look(catalog);
    expect(read).toHaveBeenCalledTimes(1);
    expect((await catalog()).printings[R01].standIn).toBe(true);
    now += 10 * MIN;
    await look(catalog);
    expect(read).toHaveBeenCalledTimes(1);
  });

  /** What a trade page does with its lines once the catalog is there. */
  const lookAtTrade = async (o: ReturnType<typeof setup>, ...copyKeys: string[]) => {
    await look(o.catalog);
    o.cardData.checkPrintings(copyKeys.map((copyKey) => ({ cardKey: FURY, copyKey })));
    await new Promise((r) => setTimeout(r, 20));
    await TestBed.inject(StandInData).settled();
  };

  it('PRICE-145 (H-1776): an unknown id in a trade makes one read, pages are told and then know it; an id that never resolves makes one read per 24 hours', async () => {
    const { [R01]: _r01, ...without } = listDoc().s;
    void _r01;
    const o = setup({ cache: { readAt: now - 6 * MIN, doc: listDoc({ s: without }) } });
    const told = vi.fn();
    o.cardData.sourceChanged.subscribe(told);
    await lookAtTrade(o, R01, 'SFD-R77');
    expect(read).toHaveBeenCalledTimes(1);
    expect(told).toHaveBeenCalledTimes(1);
    expect((await o.catalog()).printings[R01].standIn).toBe(true);
    now += 10 * MIN;
    await lookAtTrade(o, R01, 'SFD-R77');
    expect(read).toHaveBeenCalledTimes(1);
    await lookAtTrade(o, 'SFD-R78'); // another id has its own try
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('PRICE-145 (H-1776): a trade makes no read within 5 minutes of the last one, for ids that resolve, or for copies with no printing', async () => {
    const o = setup({ cache: { readAt: now - 4 * MIN, doc: listDoc() } });
    await lookAtTrade(o, 'SFD-R77');
    expect(read).not.toHaveBeenCalled();
    now += 2 * MIN;
    await lookAtTrade(o, R01, 'OGN-007/298', 'u');
    expect(read).not.toHaveBeenCalled();
    await lookAtTrade(o, 'SFD-R77');
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('PRICE-145: a wishlist entry for one printing counts too; an owned id that resolves makes no read', async () => {
    const { catalog, stores } = setup({ cache: { readAt: now - 6 * MIN, doc: listDoc() } });
    await stores.raw.collection.save(owned(R01));
    await look(catalog);
    expect(read).not.toHaveBeenCalled();
    const at = '2026-12-24T10:00:00.000Z';
    await stores.raw.wishlist.save({ schemaVersion: 1, updatedAt: at, entries: [{ id: 'w_abcdef', cardKey: FURY, printingId: 'SFD-R77', anyPrinting: false, want: 1, fromDecks: {}, createdAt: at, updatedAt: at }] });
    await look(catalog);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
