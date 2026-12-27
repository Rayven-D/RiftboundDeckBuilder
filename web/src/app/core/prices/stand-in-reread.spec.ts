/**
 * SPEC-021 0.4.0 PRICE-145 "Early re-read", AC 44 (H-1764): an owned id that resolves to no printing makes the app read
 * the stand-in list once more, once per id per 24 hours. Invented fixture data; no network.
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SyncService } from '../sync/sync.service';
import { PRICE_ENV } from './price-notice';
import { STAND_IN_CACHE_KEY, StandInData } from './stand-in-data';
import { STAND_IN_READER } from './stand-in-reader';

const DOC = { schemaVersion: 1, enabled: true, s: {}, was: {}, promo: [] };
const MIN = 60_000;
const HOUR = 60 * MIN;
const X = 'SFD-R77';

let now: number;
let map: Map<string, string>;
let read: ReturnType<typeof vi.fn<() => Promise<unknown>>>;
let signedIn: ReturnType<typeof signal<boolean>>;

function load(cache?: { readAt: number; doc: unknown }): StandInData {
  if (cache) map.set(STAND_IN_CACHE_KEY, JSON.stringify(cache));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: SyncService, useValue: { signedIn, showPrices: signal(true) } },
      { provide: STAND_IN_READER, useValue: read },
      { provide: PRICE_ENV, useValue: { now: () => now, storage: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) } } },
    ],
  });
  return TestBed.inject(StandInData);
}

beforeEach(() => {
  now = Date.UTC(2026, 11, 25, 12);
  map = new Map();
  read = vi.fn(async (): Promise<unknown> => DOC);
  signedIn = signal(true);
});

describe('SPEC-021 PRICE-145: the early re-read (H-1764)', () => {
  it('PRICE-145 / AC 44: a list read 6 minutes ago is read once more, then not again for the same id within 24 hours, a reload included', async () => {
    let d = load({ readAt: now - 6 * MIN, doc: DOC });
    d.reread([X]);
    await d.settled();
    expect(read).toHaveBeenCalledTimes(1);
    now += 10 * MIN;
    d.reread([X]);
    d = load();
    d.reread([X]);
    now += 23 * HOUR + 49 * MIN;
    d.reread([X]);
    await d.settled();
    expect(read).toHaveBeenCalledTimes(1);
    now += 2 * MIN; // past 24 hours since that id's try
    d.reread([X]);
    await d.settled();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('PRICE-145 / AC 44: the same holds when the re-read fails; the held list stays', async () => {
    read.mockRejectedValue(new Error('offline'));
    let d = load({ readAt: now - 6 * MIN, doc: DOC });
    d.reread([X]);
    await d.settled();
    expect(d.doc()).not.toBeNull();
    now += 10 * MIN;
    d.reread([X]);
    d = load();
    d.reread([X]);
    await d.settled();
    expect(read).toHaveBeenCalledTimes(1);
    d.reread(['SFD-R78']); // another id has its own try
    await d.settled();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('SYNC-091: signing out drops the ids tried, held and stored, also while a read still runs; the list stays', async () => {
    let answer!: (doc: unknown) => void;
    read.mockImplementationOnce(() => new Promise((r) => (answer = r)));
    const d = load({ readAt: now - 6 * MIN, doc: DOC });
    TestBed.tick();
    d.reread([X]);
    expect(map.get(STAND_IN_CACHE_KEY)).toContain(X);
    signedIn.set(false);
    TestBed.tick();
    expect(map.get(STAND_IN_CACHE_KEY)).not.toContain(X);
    answer(DOC);
    await d.settled();
    expect(JSON.parse(map.get(STAND_IN_CACHE_KEY)!)).toEqual({ readAt: now, doc: DOC });
    expect(d.doc()).not.toBeNull();
  });

  it('PRICE-145 / AC 44: two unresolved ids at once cause one read', async () => {
    const d = load({ readAt: now - 6 * MIN, doc: DOC });
    d.reread([X, 'SFD-R78']);
    d.reread(['SFD-R78']);
    await d.settled();
    now += 6 * MIN;
    d.reread([X, 'SFD-R78']);
    await d.settled();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('PRICE-145: none within 5 minutes of the last read, and none with no unresolved id', () => {
    const d = load({ readAt: now - 5 * MIN + 1, doc: DOC });
    d.reread([X]);
    now += 1;
    d.reread([]);
    expect(read).not.toHaveBeenCalled();
    d.reread([X]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('PRICE-145 / AC 44: none for a remembered missing document, a switched-off or unusable list, no list, or a signed-out visitor', () => {
    for (const doc of [null, { ...DOC, enabled: false }, { ...DOC, schemaVersion: 2 }]) load({ readAt: now - 6 * MIN, doc }).reread([X]);
    map.clear();
    load().reread([X]);
    signedIn.set(false);
    load({ readAt: now - 6 * MIN, doc: DOC }).reread([X]);
    expect(read).not.toHaveBeenCalled();
  });
});
