// H-1512: small hand-made TCGCSV fixtures for the price sync tests. Every price here is invented test data
// (SPEC-021 AC fixture values), not copied from TCGplayer, and so are product ids 900xxx and group ids 1001-1003.
// The one real row is Darius: product 652799, "Darius, Trifarian (Alternate Art)" and number 099a/298 are the
// real SPEC-021 AC 3 example (research 7.9); only its price (2.35) is made up. Nothing from the real pull is committed.
import type { PrintingRef, SetSize, TcgGroup, TcgPriceRow, TcgProduct } from '../src/price-link';
import type { FetchReply, PriceSyncDeps } from '../src/price-sync';
import type { StandInDoc } from '../../shared/stand-ins';
import type { TcgPriceDoc } from '../../shared/tcg-prices';

export const BUILD_1 = '2026-12-14T20:06:31+0000';
export const BUILD_2 = '2026-12-21T20:05:10+0000';

export function product(productId: number, name: string, number: string | null): TcgProduct {
  return {
    productId,
    name,
    extendedData: number === null ? [] : [
      { name: 'Number', value: number },
      { name: 'Rarity', value: 'Common' },
    ],
  };
}

export function price(productId: number, subTypeName: string, marketPrice: number | null): TcgPriceRow & Record<string, unknown> {
  // low / mid / high / directLow are present like TCGCSV's rows, so tests can check they are dropped (PRICE-030).
  return { productId, subTypeName, marketPrice, lowPrice: 0.01, midPrice: 9.99, highPrice: 99.99, directLowPrice: null };
}

export function ref(printingId: string, ...names: string[]): PrintingRef {
  const [setCode, collectorNumber] = [printingId.slice(0, printingId.indexOf('-')), printingId.slice(printingId.indexOf('-') + 1)];
  // The cardKey as SPEC-001 CARD-030 makes it, for the plain names used here: lower case, letters, digits and spaces.
  const cardKey = (names[0] ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
  return { printingId, cardKey, setCode, collectorNumber, names };
}

/** Riot's set sizes as in the SPEC-001 stand-in fixture snapshot (acceptance criteria, 0.9.0). */
export const FIXTURE_SETS: SetSize[] = [
  { code: 'OGN', size: 298 },
  { code: 'OGS', size: 24 },
  { code: 'RAD', size: 167 },
  { code: 'SFD', size: 221 },
  { code: 'UNL', size: 219 },
];

/** A stored stand-in list with no entries. */
export function emptyStandIns(buildAt: string): Record<string, unknown> {
  return { schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, buildAt, syncedAt: buildAt, s: {}, was: {}, promo: [] };
}

export interface FixtureGroup {
  group: TcgGroup & { name: string };
  products: TcgProduct[];
  prices: TcgPriceRow[];
}

/** Three groups: OGN, UNL and PR (a promo group with nothing of ours). */
export function fixtureGroups(): FixtureGroup[] {
  return [
    {
      group: { groupId: 1001, abbreviation: 'OGN', name: 'Origins' },
      products: [
        product(900000, 'Origins Booster Box', null),
        product(900012, 'Ion Arc', '012/298'),
        product(900013, 'Ion Arc (Alternate Art)', '012a/298'),
        product(900030, 'Lightning Rush', '030/298'),
        product(652799, 'Darius, Trifarian (Alternate Art)', '099a/298'),
        product(900271, 'Recruit (271) // Buff', '271/298'),
        product(900001, 'Gust', '033/298'),
      ],
      prices: [
        price(900012, 'Normal', 0.4),
        price(900012, 'Foil', 1.1),
        price(900013, 'Foil', 2.5),
        price(900030, 'Normal', 5.57),
        price(652799, 'Foil', 2.35),
        price(900271, 'Normal', 0.12),
        price(900001, 'Normal', null),
        price(900001, 'Foil', null),
      ],
    },
    {
      group: { groupId: 1002, abbreviation: 'UNL', name: 'Unleashed' },
      products: [product(900501, 'Token Pair (T01) // Token Pair (T02)', 'T01 // T02')],
      prices: [price(900501, 'Normal', 0.25)],
    },
    {
      group: { groupId: 1003, abbreviation: 'PR', name: 'Promos' },
      products: [product(900601, 'Invented Promo', '007')],
      prices: [price(900601, 'Foil', 3.33)],
    },
  ];
}

export function fixturePrintings(): PrintingRef[] {
  return [
    ref('OGN-012/298', 'Ion Arc'),
    ref('OGN-012a/298', 'Ion Arc'),
    ref('OGN-030/298', 'Lightning Rush'),
    ref('OGN-099a/298', 'Darius, Trifarian'),
    ref('OGN-271/298', 'Recruit'),
    ref('OGN-033/298', 'Gust'),
    ref('UNL-T01', 'Token One'),
    ref('UNL-T02', 'Token Two'),
  ];
}

/** URL → reply for a fixture TCGCSV; unknown URLs are 404. */
export type Routes = Map<string, FetchReply | Error>;

export function fixtureRoutes(groups: FixtureGroup[], lastUpdated: string): Routes {
  const ok = (o: unknown): FetchReply => ({ status: 200, body: JSON.stringify(o) });
  const m: Routes = new Map();
  m.set('https://tcgcsv.com/last-updated.txt', { status: 200, body: `${lastUpdated}` });
  m.set('https://tcgcsv.com/tcgplayer/89/groups', ok({ totalItems: groups.length, success: true, errors: [], results: groups.map((g) => g.group) }));
  for (const g of groups) {
    m.set(`https://tcgcsv.com/tcgplayer/89/${g.group.groupId}/products`, ok({ totalItems: g.products.length, success: true, errors: [], results: g.products }));
    m.set(`https://tcgcsv.com/tcgplayer/89/${g.group.groupId}/prices`, ok({ success: true, errors: [], results: g.prices }));
  }
  return m;
}

export interface Recorder {
  deps: PriceSyncDeps;
  requests: { url: string; at: number; headers: Record<string, string> }[];
  /** The price documents and the stand-in lists written; one `write` adds one to each, or no list when it is null. */
  writes: TcgPriceDoc[];
  standInWrites: StandInDoc[];
  sleeps: number[];
  logs: { level: 'info' | 'error'; msg: string; data?: object }[];
}

/**
 * Fake dependencies: a fake clock that only moves when `sleep` is called (plus 7 ms per request, so the pacing is
 * measured against real elapsed time), the stored documents, and the fixture routes. Unless `standIns` is given, a
 * stored price document comes with an empty stand-in list of the same build.
 */
export function recorder(
  routes: Routes,
  stored: { buildAt: unknown; enabled: unknown } | null,
  printings: PrintingRef[] = fixturePrintings(),
  standIns: Record<string, unknown> | null = stored ? emptyStandIns(String(stored.buildAt)) : null,
  sets: SetSize[] = FIXTURE_SETS,
): Recorder {
  let clock = Date.parse('2026-12-21T21:00:00Z');
  const r: Recorder = {
    requests: [],
    writes: [],
    standInWrites: [],
    sleeps: [],
    logs: [],
    deps: {
      get: async (url, headers) => {
        r.requests.push({ url, at: clock, headers });
        clock += 7;
        const reply = routes.get(url);
        if (reply instanceof Error) throw reply;
        return reply ?? { status: 404, body: 'Not found' };
      },
      sleep: async (ms) => {
        r.sleeps.push(ms);
        clock += ms;
      },
      now: () => clock,
      readStored: async () => ({ price: stored, standIns }),
      write: async (price, list) => {
        r.writes.push(structuredClone(price));
        if (list) r.standInWrites.push(structuredClone(list));
      },
      snapshot: () => ({ sets, printings }),
      log: {
        info: (msg, data) => r.logs.push({ level: 'info', msg, data }),
        error: (msg, data) => r.logs.push({ level: 'error', msg, data }),
      },
    },
  };
  return r;
}
