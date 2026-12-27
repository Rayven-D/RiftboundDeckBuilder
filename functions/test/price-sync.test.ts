// SPEC-021 TCGplayer Prices, sync and linking (H-1512): PRICE-001, 002, 010 to 014, 020 to 025, 030, 041, 100, 110.
// Pure tests on hand-made fixture JSON (test/price-fixtures.ts): no network, no emulator needed
// (`npx vitest run test/price-sync.test.ts`); they also run inside `npm run test:functions`.
import { describe, expect, it } from 'vitest';
import { linkPrices, marketPrices, nameMatches, normName, stripTrailingParens } from '../src/price-link';
import {
  PRICE_SYNC_PACE_MS,
  PRICE_SYNC_USER_AGENT,
  parseBuildTime,
  runPriceSync,
  syncTcgPrices,
} from '../src/price-sync';
import {
  BUILD_1,
  BUILD_2,
  fixtureGroups,
  fixturePrintings,
  fixtureRoutes,
  price,
  product,
  recorder,
  ref,
  type FixtureGroup,
} from './price-fixtures';

const STORED_1 = { buildAt: BUILD_1, enabled: true };

function linkFixture(groups: FixtureGroup[] = fixtureGroups(), printings = fixturePrintings()) {
  return linkPrices(printings, groups);
}

async function writtenRun(stored: { buildAt: unknown; enabled: unknown } | null = STORED_1) {
  const r = recorder(fixtureRoutes(fixtureGroups(), BUILD_2), stored);
  const result = await runPriceSync(r.deps);
  return { r, result };
}

describe('SPEC-021 sync: schedule and check (PRICE-010, PRICE-011)', () => {
  it('PRICE-010 AC 25: the deployed definition fires every day at 21:00 UTC and at no other time, no retries', () => {
    const trigger = (syncTcgPrices as unknown as { __endpoint: { scheduleTrigger: Record<string, unknown>; region: string[] } }).__endpoint;
    expect(trigger.scheduleTrigger['schedule']).toBe('0 21 * * *');
    expect(trigger.scheduleTrigger['timeZone']).toBe('UTC');
    expect(trigger.scheduleTrigger['retryConfig']).toEqual({ retryCount: 0 });
    expect(trigger.region).toEqual(['us-south1']);
  });

  it('PRICE-011 AC 1: same build time as stored makes exactly 1 request, writes nothing, logs "skipped: not newer"', async () => {
    const r = recorder(fixtureRoutes(fixtureGroups(), BUILD_1), STORED_1);
    const result = await runPriceSync(r.deps);
    expect(result.status).toBe('skipped');
    expect(r.requests.map((q) => q.url)).toEqual(['https://tcgcsv.com/last-updated.txt']);
    expect(r.writes).toEqual([]);
    expect(r.standInWrites).toEqual([]);
    expect(r.logs).toHaveLength(1);
    expect(r.logs[0].msg).toContain('skipped: not newer');
  });

  it('PRICE-011: an older build than stored (ISO form stored) is skipped too', async () => {
    const r = recorder(fixtureRoutes(fixtureGroups(), BUILD_1), { buildAt: '2026-12-21T20:05:10.000Z', enabled: true });
    expect((await runPriceSync(r.deps)).status).toBe('skipped');
    expect(r.requests).toHaveLength(1);
    expect(r.writes).toEqual([]);
  });

  it('PRICE-011: no stored document runs the full sync', async () => {
    const { r, result } = await writtenRun(null);
    expect(result.status).toBe('written');
    expect(r.writes).toHaveLength(1);
  });

  it('PRICE-011: parses TCGCSV\'s "+0000" offset and stores buildAt as an ISO UTC string', async () => {
    expect(parseBuildTime(BUILD_1)).toBe(Date.parse('2026-12-14T20:06:31Z'));
    expect(parseBuildTime('2026-12-14T20:06:31.000Z')).toBe(Date.parse('2026-12-14T20:06:31Z'));
    expect(parseBuildTime('nonsense')).toBeNaN();
    const { r } = await writtenRun();
    expect(r.writes[0].buildAt).toBe('2026-12-21T20:05:10.000Z');
  });
});

describe('SPEC-021 sync: fetching (PRICE-001, PRICE-012)', () => {
  it('PRICE-012 AC 1: newer build fetches groups, then products and prices per group, in sequence, >= 150 ms apart, with the User-Agent, and writes once', async () => {
    const { r, result } = await writtenRun();
    expect(result.status).toBe('written');
    expect(r.requests.map((q) => q.url)).toEqual([
      'https://tcgcsv.com/last-updated.txt',
      'https://tcgcsv.com/tcgplayer/89/groups',
      'https://tcgcsv.com/tcgplayer/89/1001/products',
      'https://tcgcsv.com/tcgplayer/89/1001/prices',
      'https://tcgcsv.com/tcgplayer/89/1002/products',
      'https://tcgcsv.com/tcgplayer/89/1002/prices',
      'https://tcgcsv.com/tcgplayer/89/1003/products',
      'https://tcgcsv.com/tcgplayer/89/1003/prices',
    ]);
    for (let i = 1; i < r.requests.length; i++) {
      expect(r.requests[i].at - r.requests[i - 1].at).toBeGreaterThanOrEqual(PRICE_SYNC_PACE_MS);
    }
    for (const q of r.requests) expect(q.headers['User-Agent']).toMatch(/^RiftBuilder\/\d+\.\d+\.\d+$/);
    expect(PRICE_SYNC_USER_AGENT).toMatch(/^RiftBuilder\//);
    expect(r.writes).toHaveLength(1);
    expect(r.standInWrites).toHaveLength(1);
  });

  it('PRICE-001 PRICE-012 AC 24: every request goes to last-updated.txt or under /tcgplayer/89/; no archives', async () => {
    const { r } = await writtenRun();
    for (const q of r.requests) {
      expect(q.url === 'https://tcgcsv.com/last-updated.txt' || q.url.startsWith('https://tcgcsv.com/tcgplayer/89/')).toBe(true);
      expect(q.url).not.toContain('archive');
    }
  });
});

describe('SPEC-021 sync: all or nothing (PRICE-013)', () => {
  it('PRICE-013 AC 2: the third group\'s prices returning 500 writes nothing and the log names the failed request', async () => {
    const routes = fixtureRoutes(fixtureGroups(), BUILD_2);
    routes.set('https://tcgcsv.com/tcgplayer/89/1003/prices', { status: 500, body: 'Internal Server Error' });
    const r = recorder(routes, STORED_1);
    const result = await runPriceSync(r.deps);
    expect(result).toMatchObject({ status: 'failed', url: 'https://tcgcsv.com/tcgplayer/89/1003/prices', reason: 'HTTP 500' });
    expect(r.writes).toEqual([]);
    const err = r.logs.find((l) => l.level === 'error');
    expect(err?.data).toMatchObject({ url: 'https://tcgcsv.com/tcgplayer/89/1003/prices' });
  });

  it('PRICE-013: a non-JSON body writes nothing', async () => {
    const routes = fixtureRoutes(fixtureGroups(), BUILD_2);
    routes.set('https://tcgcsv.com/tcgplayer/89/1002/products', { status: 200, body: '<html>busy</html>' });
    const r = recorder(routes, STORED_1);
    expect(await runPriceSync(r.deps)).toMatchObject({ status: 'failed', reason: 'not JSON' });
    expect(r.writes).toEqual([]);
  });

  it('PRICE-013: category 89 with no groups writes nothing', async () => {
    const routes = fixtureRoutes([], BUILD_2);
    const r = recorder(routes, STORED_1);
    expect(await runPriceSync(r.deps)).toMatchObject({ status: 'failed', reason: 'no groups' });
    expect(r.writes).toEqual([]);
  });

  it('PRICE-013: a network error, an unreadable last-updated.txt and success:false all write nothing', async () => {
    for (const [url, reply] of [
      ['https://tcgcsv.com/tcgplayer/89/1001/products', new Error('ECONNRESET')],
      ['https://tcgcsv.com/last-updated.txt', { status: 200, body: 'soon' }],
      ['https://tcgcsv.com/tcgplayer/89/groups', { status: 200, body: JSON.stringify({ success: false, errors: ['x'], results: [] }) }],
    ] as const) {
      const routes = fixtureRoutes(fixtureGroups(), BUILD_2);
      routes.set(url, reply);
      const r = recorder(routes, STORED_1);
      expect((await runPriceSync(r.deps)).status).toBe('failed');
      expect(r.writes).toEqual([]);
    }
  });
});

describe('SPEC-021 sync: the written document and the run log (PRICE-002, PRICE-014, PRICE-100, PRICE-110)', () => {
  it('PRICE-002 PRICE-110 AC 24: the document has exactly the contract keys and each p value only id, n, f', async () => {
    const { r } = await writtenRun();
    const doc = r.writes[0];
    expect(Object.keys(doc).sort()).toEqual(['buildAt', 'categoryId', 'currency', 'enabled', 'p', 'schemaVersion', 'source', 'stats', 'syncedAt']);
    expect(doc).toMatchObject({ schemaVersion: 1, source: 'tcgcsv', categoryId: 89, currency: 'USD' });
    expect(Object.keys(doc.stats).sort()).toEqual(['linked', 'nameMismatch', 'noMatch', 'requests', 'unlinkedProducts']);
    for (const v of Object.values(doc.p)) {
      for (const k of Object.keys(v)) expect(['id', 'n', 'f']).toContain(k);
    }
    expect(JSON.stringify(doc)).not.toMatch(/Ion Arc|Darius|Rarity|imageUrl|lowPrice|midPrice|highPrice/);
    expect(doc.syncedAt).toMatch(/^2026-12-21T21:00:\d\d\.\d{3}Z$/);
  });

  it('PRICE-014 AC 25: one log entry carries the build time and every count, equal to the written stats', async () => {
    const { r } = await writtenRun();
    const doc = r.writes[0];
    expect(r.logs).toHaveLength(1);
    const data = r.logs[0].data as Record<string, unknown>;
    expect(data).toMatchObject({
      tcgcsvBuild: doc.buildAt,
      groups: 3,
      productsRead: 9,
      singlesRead: 8,
      linked: doc.stats.linked,
      nameMismatch: doc.stats.nameMismatch,
      noMatch: doc.stats.noMatch,
      unlinkedProducts: doc.stats.unlinkedProducts,
      requests: doc.stats.requests,
    });
    expect(doc.stats.requests).toBe(8);
  });

  it('PRICE-100: a run keeps the stored enabled value; the first document is enabled', async () => {
    expect((await writtenRun({ buildAt: BUILD_1, enabled: false })).r.writes[0].enabled).toBe(false);
    expect((await writtenRun({ buildAt: BUILD_1, enabled: true })).r.writes[0].enabled).toBe(true);
    expect((await writtenRun(null)).r.writes[0].enabled).toBe(true);
    expect((await writtenRun({ buildAt: BUILD_1, enabled: undefined })).r.writes[0].enabled).toBe(true);
    // A switch typed by hand as text is not turned back on either (H-1766).
    expect((await writtenRun({ buildAt: BUILD_1, enabled: 'false' })).r.writes[0].enabled).toBe('false');
  });
});

describe('SPEC-021 linking (PRICE-020 to PRICE-025)', () => {
  it('PRICE-020 PRICE-021 AC 3: Darius 652799 links to OGN-099a/298 as { id: 652799, f: 2.35 } and counts in stats.linked', () => {
    const r = linkFixture();
    expect(r.p['OGN-099a/298']).toEqual({ id: 652799, f: 2.35 });
    expect(r.stats.nameMismatch).not.toContain('OGN-099a/298');
    // Linked with matching names: OGN-012, OGN-012a, OGN-030, OGN-099a, OGN-033.
    expect(r.stats.linked).toBe(5);
  });

  it('PRICE-020: sealed products (no Number) are never candidates; the group abbreviation must equal the set code', () => {
    const groups = fixtureGroups();
    groups[0].group.abbreviation = 'OGX';
    const r = linkFixture(groups);
    expect(r.p['OGN-012/298']).toBeUndefined();
    expect(r.stats.noMatch).toContain('OGN-012/298');
    expect(linkFixture().singlesRead).toBe(8);
  });

  it('PRICE-021: strips all trailing parenthesised groups and compares letters and digits only, against name, friendlyName or riotName', () => {
    expect(stripTrailingParens('Darius, Trifarian (Alternate Art)')).toBe('Darius, Trifarian');
    expect(stripTrailingParens('Invented Card (Metal) (Prize Wall)')).toBe('Invented Card');
    expect(stripTrailingParens('Recruit (271) // Buff')).toBe('Recruit (271) // Buff');
    expect(normName("Kai'Sa, Évolué")).toBe('kaisaevolue');
    expect(nameMatches('Darius, Trifarian (Alternate Art)', ['Darius, Trifarian'])).toBe(true);
    expect(nameMatches('Friendly Name (Overnumbered)', ['Card Name', 'Friendly-Name'])).toBe(true);
    expect(nameMatches('Recruit (271) // Buff', ['Recruit'])).toBe(false);
  });

  it('PRICE-022 AC 4: "Recruit (271) // Buff" on OGN-271/298 is linked and listed in stats.nameMismatch', () => {
    const r = linkFixture();
    expect(r.p['OGN-271/298']).toEqual({ id: 900271, n: 0.12 });
    expect(r.stats.nameMismatch).toEqual(['OGN-271/298']);
  });

  it('PRICE-023 AC 5: a pair product T01 // T02 leaves UNL-T01 and UNL-T02 out of p and in stats.noMatch', () => {
    const r = linkFixture();
    expect(r.p['UNL-T01']).toBeUndefined();
    expect(r.p['UNL-T02']).toBeUndefined();
    expect(r.stats.noMatch).toEqual(['UNL-T01', 'UNL-T02']);
  });

  it('PRICE-023 AC 5: two products in one group both with Number 179*/167 make that printing no match', () => {
    const groups: FixtureGroup[] = [
      {
        group: { groupId: 2001, abbreviation: 'RAD', name: 'Invented' },
        products: [product(901791, 'Invented Sig', '179*/167'), product(901792, 'Invented Sig (Signature)', '179*/167')],
        prices: [price(901791, 'Foil', 10), price(901792, 'Foil', 20)],
      },
    ];
    const r = linkPrices([ref('RAD-179*/167', 'Invented Sig')], groups);
    expect(r.p).toEqual({});
    expect(r.stats.noMatch).toEqual(['RAD-179*/167']);
    expect(r.stats.unlinkedProducts).toBe(2);
  });

  it('PRICE-025: two printings that would link to one product both stay unlinked and are named', () => {
    const groups: FixtureGroup[] = [
      {
        group: { groupId: 2002, abbreviation: 'OGN', name: 'Invented' },
        products: [product(902001, 'Twin', '050/298')],
        prices: [price(902001, 'Normal', 1)],
      },
    ];
    const twin = ref('OGN-050/298', 'Twin');
    const r = linkPrices([twin, { ...twin, printingId: 'OGN-050/298-copy' }], groups);
    expect(r.p).toEqual({});
    expect(r.stats.noMatch).toEqual(['OGN-050/298', 'OGN-050/298-copy']);
    expect(r.sharedProduct).toEqual(['OGN-050/298', 'OGN-050/298-copy']);
    expect(r.stats.unlinkedProducts).toBe(1);
  });

  it('PRICE-024 AC 7: a PR-group product with no printing of ours is not stored and counts in stats.unlinkedProducts, pair products too', () => {
    const r = linkFixture();
    expect(Object.values(r.p).map((v) => v.id)).not.toContain(900601);
    // The PR product and the UNL pair product; the sealed box is not counted.
    expect(r.stats.unlinkedProducts).toBe(2);
  });
});

describe('SPEC-021 which price is stored (PRICE-030, PRICE-041)', () => {
  it('PRICE-030: keeps the Normal and Foil marketPrice only, rounded to cents; other sub-types and low/mid/high dropped', () => {
    const m = marketPrices([
      price(1, 'Normal', 0.404),
      price(1, 'Foil', 1.105),
      price(1, '1st Edition', 7),
      price(2, 'Foil', 2.5),
    ]);
    expect(m.get(1)).toEqual({ n: 0.4, f: 1.11 });
    expect(m.get(2)).toEqual({ f: 2.5 });
    const r = linkFixture();
    expect(r.p['OGN-012/298']).toEqual({ id: 900012, n: 0.4, f: 1.1 });
    expect(r.p['OGN-012a/298']).toEqual({ id: 900013, f: 2.5 });
    expect(r.p['OGN-030/298']).toEqual({ id: 900030, n: 5.57 });
  });

  it('PRICE-041 AC 28: invented product 900001 linked to OGN-033 (Gust) with no marketPrice is stored as { id: 900001 }', () => {
    expect(linkFixture().p['OGN-033/298']).toEqual({ id: 900001 });
  });
});
