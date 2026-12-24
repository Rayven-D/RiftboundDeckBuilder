// The stand-in list (H-1763, ADR-0017): SPEC-001 CARD-081 to CARD-083, CARD-088, CARD-090 and SPEC-021 PRICE-011,
// PRICE-013, PRICE-014, PRICE-140 to PRICE-142, PRICE-144, PRICE-146 (the function's part). Pure tests: no network, no emulator
// (`npx vitest run test/stand-ins.test.ts`). Product ids and prices are invented; numbers and names are the spec's own
// examples. The atomic write itself is tested in price-sync-firestore.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { printingRefs, setSizes, type CardSnapshotLike, type GroupData, type PrintingRef } from '../src/price-link';
import { runPriceSync } from '../src/price-sync';
import { buildStandIns, parseCollector, PROMO_GROUPS, readStandInList, type StandInList } from '../src/stand-ins';
import {
  BUILD_1,
  BUILD_2,
  emptyStandIns,
  fixtureGroups,
  fixturePrintings,
  fixtureRoutes,
  FIXTURE_SETS,
  price,
  product,
  recorder,
  ref,
  type FixtureGroup,
} from './price-fixtures';

/** SPEC-001 "Stand-ins (0.9.0)" fixture snapshot, plus the cards its criteria name. */
const PRINTINGS: PrintingRef[] = [
  ref('OGN-007/298', 'Fury Rune'),
  ref('OGN-214/298', 'Body Rune'),
  ref('OGN-276/298', "Aspirant's Climb"),
  ref('OGN-279/298', 'Fortified Position'),
  ref('RAD-155/167', 'Exemplar of Demacia', 'Jarvan IV, Exemplar of Demacia'),
  ref('RAD-164/167', 'Packed Amphitheater'),
  ref('RAD-171/167', 'Lady of Clockwork', 'Orianna, Lady of Clockwork'),
  ref('RAD-176/167', 'Exemplar of Demacia', 'Jarvan IV, Exemplar of Demacia'),
  ref('RAD-179/167', 'Aphelios, Exalted', 'Aphelios'),
  ref('OGN-101/298', 'Ahri, Alluring', 'Ahri'),
  ref('OGN-102/298', 'Ahri, Confident', 'Ahri'),
];

/** One product: group abbreviation, `Number`, name, productId, Normal price, Foil price. */
type Row = [group: string, number: string | null, name: string, id: number, n?: number, f?: number];

function groupsOf(rows: Row[]): GroupData[] {
  return [...new Set(rows.map((r) => r[0]))].map((abbreviation, i) => {
    const own = rows.filter((r) => r[0] === abbreviation);
    return {
      group: { groupId: 3000 + i, abbreviation },
      products: own.map(([, number, name, id]) => product(id, name, number)),
      prices: own.flatMap(([, , , id, n, f]) => [
        ...(n === undefined ? [] : [price(id, 'Normal', n)]),
        ...(f === undefined ? [] : [price(id, 'Foil', f)]),
      ]),
    };
  });
}

/** One run on the stored result of the run before it, checking what must hold after every run (CARD-088, CARD-090). */
function run(rows: Row[], stored: StandInList | null = null, printings = PRINTINGS) {
  const before = structuredClone(stored);
  const out = buildStandIns(groupsOf(rows), printings, FIXTURE_SETS, stored);
  expect(stored).toEqual(before);
  for (const [old, now] of Object.entries(out.was)) {
    expect(out.s[now], `was ${old} -> ${now} is a current entry`).toBeDefined();
    expect(out.s[old], `${old} is not in both maps`).toBeUndefined();
  }
  const cardOf = (list: StandInList, id: string) => (list.s[id] ?? list.s[list.was[id]])?.cardKey;
  if (stored) {
    for (const id of [...Object.keys(stored.s), ...Object.keys(stored.was)]) {
      expect(cardOf(out, id), `${id} still belongs to its card`).toBe(cardOf(stored, id));
    }
  }
  expect(readStandInList({ ...emptyStandIns(BUILD_1), s: out.s, was: out.was })).toEqual({ s: out.s, was: out.was });
  return out;
}

const ids = (list: StandInList) => Object.keys(list.s);
const RUNE: Row = ['SFD', 'R01', 'Fury Rune', 900001, 0.1];

describe('SPEC-001 CARD-081 which products become stand-ins', () => {
  it('CARD-081 AC 22: the set is the group for R01 and the set of that size for n/TOTAL', () => {
    const { s } = run([
      RUNE,
      ['OPP', '007b/298', 'Fury Rune (B)', 900002],
      ['RFTB', '276a/298', "Aspirant's Climb", 900003],
      ['PR', '164a/167', 'Packed Amphitheater', 900004],
    ]);
    expect(Object.keys(s)).toEqual(['OGN-007b/298', 'OGN-276a/298', 'RAD-164a/167', 'SFD-R01']);
    expect(s['OGN-007b/298']).toEqual({ set: 'OGN', number: '007b/298', name: 'Fury Rune (B)', cardKey: 'fury rune', id: 900002 });
    expect(s['RAD-164a/167'].cardKey).toBe('packed amphitheater');
  });

  it('CARD-081 AC 22: a Riot code, no set, a pair, an unknown name and a name of two cards are left out', () => {
    const cases: Row[] = [
      ['OGS', '279/298', 'Fortified Position (Oversized)', 900010],
      ['OPP', '007/298', 'Fury Rune', 900011],
      ['RFTB', '001/003', 'Fury Rune', 900012],
      ['RFTB', 'T1A 001/005', 'Fury Rune', 900013],
      ['GRFT', 'R04c', 'Body Rune (R04c)', 900014],
      ['UNL', 'T01 // T05', 'Fury Rune // Body Rune', 900015],
      ['SFD', 'R09', 'Not A Riot Card', 900016],
      ['SFD', 'R10', 'Ahri', 900017],
      ['SFD', null, 'Fury Rune', 900018],
    ];
    for (const row of cases) expect(ids(run([row])), row.join(' ')).toEqual([]);
    expect(run(cases).stats.leftOut).toEqual({ pair: 1, noSet: 3, name: 2 });
  });

  it('CARD-081 (d): a total that two sets share, or none has, gives no set', () => {
    const rows = groupsOf([['PR', '050/298', 'Fury Rune', 900020]]);
    expect(Object.keys(buildStandIns(rows, PRINTINGS, FIXTURE_SETS, null).s)).toEqual(['OGN-050/298']);
    expect(buildStandIns(rows, PRINTINGS, [...FIXTURE_SETS, { code: 'NEW', size: 298 }], null).s).toEqual({});
    expect(buildStandIns(rows, PRINTINGS, [{ code: 'OGN', size: null }], null).s).toEqual({});
  });

  it('CARD-081 (c), CARD-037: the number parser agrees with the snapshot on every Riot printing; set sizes come from it', () => {
    const snap = JSON.parse(readFileSync(join(__dirname, '..', '..', 'data', 'cards.json'), 'utf8')) as CardSnapshotLike & {
      printings: { printingId: string; collector: { key: string; suffix: string | null } }[];
    };
    const wrong = snap.printings.filter((p) => {
      const c = parseCollector(p.collectorNumber);
      return c?.key !== p.collector.key || c?.suffix !== p.collector.suffix;
    });
    expect(wrong.map((p) => p.printingId)).toEqual([]);
    expect(setSizes(snap)).toEqual(snap.sets.map(({ code, size }) => ({ code, size })));
    // Riot's own printings make no stand-in, whatever the products are called.
    const refs = printingRefs(snap);
    const riot = groupsOf(refs.map((p, i): Row => [p.setCode, p.collectorNumber, p.names[0], 910000 + i]));
    expect(buildStandIns(riot, refs, setSizes(snap), null).s).toEqual({});
  });
});

describe('SPEC-001 CARD-082, CARD-083 identity and merging', () => {
  const JARVAN: Row = ['RAD', '179*/167', 'Jarvan IV, Exemplar of Demacia (Signature)', 900030];
  const APHELIOS: Row = ['RAD', '179*/167', 'Aphelios, Exalted (Heartsteel Signature)', 900031];
  const JARVAN_ID = 'RAD-179*/167!exemplar of demacia';

  it('CARD-082 AC 23: two cards on one code are two stand-ins; removing either product leaves the other id as it is', () => {
    const both = run([JARVAN, APHELIOS]);
    expect(both.s[JARVAN_ID]).toMatchObject({ set: 'RAD', number: '179*/167', cardKey: 'exemplar of demacia', id: 900030 });
    expect(both.s['RAD-179*/167']).toMatchObject({ set: 'RAD', number: '179*/167', cardKey: 'aphelios exalted', id: 900031 });
    expect(both.stats).toMatchObject({ listed: 2, codes: 1 });
    expect(ids(run([JARVAN]))).toEqual([JARVAN_ID]);
    expect(ids(run([APHELIOS]))).toEqual(['RAD-179*/167']);
    const less = run([JARVAN], both);
    expect(ids(less)).toEqual(ids(both));
    expect(less.s[JARVAN_ID].gone).toBeUndefined();
  });

  it('CARD-082: two new stand-ins of different cards that would share an id both take the ! form, in any order', () => {
    const rows: Row[] = [RUNE, ['SFD', 'R01', 'Body Rune', 900032]];
    const want = ['SFD-R01!body rune', 'SFD-R01!fury rune'];
    expect(ids(run(rows))).toEqual(want);
    expect(ids(run([...rows].reverse()))).toEqual(want);
  });

  it('CARD-083 AC 23: a normal and an (Oversized) product of one card and code are one stand-in, linked to the normal one', () => {
    const normal: Row = ['RFTB', '276a/298', "Aspirant's Climb", 900010, 1.5];
    const oversized: Row = ['RFTB', '276a/298', "Aspirant's Climb (Oversized)", 900011, 9];
    for (const rows of [[normal, oversized], [oversized, normal]]) {
      expect(run(rows).s).toEqual({
        'OGN-276a/298': { set: 'OGN', number: '276a/298', name: "Aspirant's Climb", cardKey: 'aspirants climb', id: 900010, n: 1.5 },
      });
    }
    // The normal one wins with the higher productId too.
    const lowOversized: Row = ['RFTB', '276a/298', "Aspirant's Climb (Oversized)", 900009, 9];
    expect(run([lowOversized, normal]).s['OGN-276a/298']).toMatchObject({ id: 900010, n: 1.5 });
  });

  it('CARD-083: otherwise the lowest productId; the id does not depend on the product, across runs', () => {
    const a: Row = ['RFTB', '276a/298', "Aspirant's Climb", 900012];
    const b: Row = ['PR', '276A/298', "Aspirant's Climb (Alternate Art)", 900013];
    const first = run([b, a]);
    expect(first.s['OGN-276a/298'].id).toBe(900012);
    const second = run([b], first);
    expect(ids(second)).toEqual(['OGN-276a/298']);
    expect(second.s['OGN-276a/298']).toMatchObject({ id: 900013 });
    expect(second.s['OGN-276a/298'].gone).toBeUndefined();
  });
});

describe('SPEC-001 CARD-088, CARD-090 an id stays with its card: sequences of runs', () => {
  it('CARD-090 AC 28: a product that vanishes leaves a gone entry without a price; when it returns, gone is removed', () => {
    const one = run([RUNE]);
    const two = run([], one);
    expect(two.s).toEqual({ 'SFD-R01': { set: 'SFD', number: 'R01', name: 'Fury Rune', cardKey: 'fury rune', id: 900001, gone: true } });
    expect(two.stats.gone).toEqual(['SFD-R01']);
    expect(run([], two).s).toEqual(two.s);
    expect(run([RUNE], two).s).toEqual(one.s);
    // Another product of the same card and code brings it back too.
    expect(run([['SFD', 'R01', 'Fury Rune', 900077]], two).s['SFD-R01']).toEqual({ ...one.s['SFD-R01'], id: 900077, n: undefined });
  });

  it('CARD-082 CARD-090 AC 31: renamed to another card and back', () => {
    const one = run([RUNE]);
    const two = run([['SFD', 'R01', 'Body Rune', 900001]], one);
    expect(two.s['SFD-R01']).toMatchObject({ cardKey: 'fury rune', name: 'Fury Rune', gone: true });
    expect(two.s['SFD-R01!body rune']).toMatchObject({ cardKey: 'body rune', number: 'R01', id: 900001 });
    expect(two.was).toEqual({});
    const three = run([RUNE], two);
    expect(three.s['SFD-R01']).toEqual(one.s['SFD-R01']);
    expect(three.s['SFD-R01!body rune']).toMatchObject({ cardKey: 'body rune', gone: true });
    expect(three.was).toEqual({});
  });

  it('CARD-088 AC 31: renumbered, then another card takes the old number', () => {
    const one = run([RUNE]);
    const two = run([['SFD', 'R09', 'Fury Rune', 900001]], one);
    expect(ids(two)).toEqual(['SFD-R09']);
    expect(two.was).toEqual({ 'SFD-R01': 'SFD-R09' });
    expect(two.stats.wasAdded).toEqual(['SFD-R01']);
    const three = run([['SFD', 'R09', 'Fury Rune', 900001], ['SFD', 'R01', 'Body Rune', 900040]], two);
    expect(ids(three)).toEqual(['SFD-R01!body rune', 'SFD-R09']);
    expect(three.was).toEqual({ 'SFD-R01': 'SFD-R09' });
    expect(three.stats.wasAdded).toEqual([]);
  });

  it('CARD-088: renumbered twice points every old id straight at the current entry; back to the first number drops its was key', () => {
    const one = run([RUNE]);
    const two = run([['SFD', 'R09', 'Fury Rune', 900001]], one);
    const three = run([['SFD', 'R10', 'Fury Rune', 900001]], two);
    expect(ids(three)).toEqual(['SFD-R10']);
    expect(three.was).toEqual({ 'SFD-R01': 'SFD-R10', 'SFD-R09': 'SFD-R10' });
    const back = run([RUNE], three);
    expect(back.s).toEqual(one.s);
    expect(back.was).toEqual({ 'SFD-R09': 'SFD-R01', 'SFD-R10': 'SFD-R01' });
  });

  it("CARD-082 CARD-088: renumbered onto another card's id takes the ! form, also when that id is gone or only in was", () => {
    const body: Row = ['SFD', 'R02', 'Body Rune', 900041];
    const moved: Row = ['SFD', 'R02', 'Fury Rune', 900001];
    const one = run([RUNE, body]);
    const live = run([moved, body], one);
    expect(ids(live)).toEqual(['SFD-R02', 'SFD-R02!fury rune']);
    expect(live.s['SFD-R02'].cardKey).toBe('body rune');
    expect(live.was).toEqual({ 'SFD-R01': 'SFD-R02!fury rune' });
    const goneFirst = run([moved], one);
    expect(goneFirst.s['SFD-R02']).toMatchObject({ cardKey: 'body rune', gone: true });
    expect(goneFirst.was).toEqual({ 'SFD-R01': 'SFD-R02!fury rune' });
    const inWas = run([moved, ['SFD', 'R05', 'Body Rune', 900041]], one);
    expect(ids(inWas)).toEqual(['SFD-R02!fury rune', 'SFD-R05']);
    expect(inWas.was).toEqual({ 'SFD-R01': 'SFD-R02!fury rune', 'SFD-R02': 'SFD-R05' });
  });

  it('CARD-088: a move onto an id the same card holds merges the two into one entry that is not gone', () => {
    const second: Row = ['SFD', 'R02', 'Fury Rune', 900042];
    const one = run([RUNE, second]);
    expect(ids(one)).toEqual(['SFD-R01', 'SFD-R02']);
    const goneTarget = run([RUNE], one);
    expect(goneTarget.s['SFD-R02'].gone).toBe(true);
    const merged = run([['SFD', 'R02', 'Fury Rune', 900001]], goneTarget);
    expect(merged.s).toEqual({ 'SFD-R02': { set: 'SFD', number: 'R02', name: 'Fury Rune', cardKey: 'fury rune', id: 900001 } });
    expect(merged.was).toEqual({ 'SFD-R01': 'SFD-R02' });
    // Both products on the one number: linked by CARD-083.
    expect(run([['SFD', 'R02', 'Fury Rune', 900001], second], one).s['SFD-R02'].id).toBe(900001);
  });

  it('CARD-088 CARD-090: a vanished product that returns under another number moves its gone entry', () => {
    const gone = run([], run([RUNE]));
    const back = run([['SFD', 'R09', 'Fury Rune', 900001]], gone);
    expect(ids(back)).toEqual(['SFD-R09']);
    expect(back.s['SFD-R09'].gone).toBeUndefined();
    expect(back.was).toEqual({ 'SFD-R01': 'SFD-R09' });
  });

  it('CARD-088: while a product is left for the code, the entry stays; two products that swap numbers move nothing', () => {
    const one = run([RUNE, ['SFD', 'R02', 'Fury Rune', 900042]]);
    const swapped = run([['SFD', 'R02', 'Fury Rune', 900001], ['SFD', 'R01', 'Fury Rune', 900042]], one);
    expect(swapped.was).toEqual({});
    expect(swapped.s['SFD-R01'].id).toBe(900042);
    expect(swapped.s['SFD-R02'].id).toBe(900001);
  });

  it('CARD-088 AC 27: Jarvan IV renumbered to 176*/167 becomes RAD-176*/167 and was maps the old id', () => {
    const name = 'Jarvan IV, Exemplar of Demacia (Signature)';
    const two = run([['RAD', '176*/167', name, 900030]], run([['RAD', '179*/167', name, 900030]]));
    expect(ids(two)).toEqual(['RAD-176*/167']);
    expect(two.was).toEqual({ 'RAD-179*/167!exemplar of demacia': 'RAD-176*/167' });
  });

  it('CARD-087 CARD-090 AC 32: a Riot printing with the code in the function snapshot leaves the listed entry as it is', () => {
    const one = run([RUNE]);
    for (const card of ['Fury Rune', 'Body Rune']) {
      const two = run([RUNE], one, [...PRINTINGS, ref('SFD-R01', card)]);
      expect(two.s).toEqual(one.s);
      expect(two.was).toEqual({});
    }
  });

  it('CARD-088: renumbered to a code Riot already has moves nothing; the entry is gone (known limit, SPEC-001 question 31)', () => {
    const two = run([['OPP', '007/298', 'Fury Rune', 900001]], run([RUNE]));
    expect(ids(two)).toEqual(['SFD-R01']);
    expect(two.s['SFD-R01'].gone).toBe(true);
    expect(two.was).toEqual({});
  });
});

describe('SPEC-021 PRICE-141, PRICE-144 prices', () => {
  it('PRICE-141 PRICE-144: n and f are the market prices in cents, absent when there is none, and refreshed by each run', () => {
    const one = run([['SFD', 'R01', 'Fury Rune', 900001, 0.104, 1.25], ['SFD', 'R02', 'Fury Rune', 900042, undefined, 3]]);
    expect(one.s['SFD-R01']).toMatchObject({ n: 0.1, f: 1.25 });
    expect(one.s['SFD-R02']).toMatchObject({ f: 3 });
    expect(one.s['SFD-R02']).not.toHaveProperty('n');
    const two = run([['SFD', 'R01', 'Fury Rune', 900001, 0.2]], one);
    expect(two.s['SFD-R01'].n).toBe(0.2);
    expect(two.s['SFD-R01']).not.toHaveProperty('f');
    expect(two.s['SFD-R02']).not.toHaveProperty('f');
  });
});

describe('SPEC-021 PRICE-146 Riot printings that have a promo version', () => {
  it('PRICE-146: a product in OPP, PR or JDG under a Riot code and name lists that printing, sorted', () => {
    expect(PROMO_GROUPS).toEqual(['OPP', 'PR', 'JDG']);
    const out = run([
      ['PR', '171/167', 'Lady of Clockwork (Champion)', 900050],
      ['OPP', '007/298', 'Fury Rune', 900051],
      ['JDG', '276/298', "Aspirant's Climb (Judge)", 900052],
    ]);
    expect(out.promo).toEqual(['OGN-007/298', 'OGN-276/298', 'RAD-171/167']);
    expect(out.stats.promo).toBe(3);
    expect(out.s).toEqual({});
  });

  it('PRICE-146: an OGS (Oversized) product and an ordinary set product are not listed', () => {
    expect(run([['OGS', '279/298', 'Fortified Position (Oversized)', 900053], ['OGN', '007/298', 'Fury Rune', 900054]]).promo).toEqual([]);
  });

  it('PRICE-146: a name that is another card, no card or two cards is not listed', () => {
    for (const name of ['Body Rune', 'Not A Riot Card', 'Ahri']) expect(run([['PR', '007/298', name, 900055]]).promo, name).toEqual([]);
  });

  it('PRICE-146: a promo with its own code is a stand-in and not listed; the same number without a suffix is not either', () => {
    const out = run([['OPP', '007b/298', 'Fury Rune (B)', 900056]]);
    expect(ids(out)).toEqual(['OGN-007b/298']);
    expect(out.promo).toEqual([]);
  });

  it('PRICE-146: two products on one code list it once; a number without a total has no set in a promo group', () => {
    expect(run([['PR', '007/298', 'Fury Rune', 900057], ['OPP', '007/298', 'Fury Rune (Metal)', 900058]]).promo).toEqual(['OGN-007/298']);
    expect(run([['PR', '007', 'Fury Rune', 900059]]).promo).toEqual([]);
  });

  it('PRICE-146 AC 43: exactly OGN-007/298 is listed, the 007b promo is a stand-in only, and a later run without them lists nothing', () => {
    const rest: Row[] = [
      ['OGS', '279/298', 'Fortified Position (Oversized)', 900062],
      ['JDG', '276/298', 'Fury Rune', 900063],
      ['OPP', '007b/298', 'Fury Rune (B)', 900064],
    ];
    const one = run([['OPP', '007/298', 'Fury Rune', 900060], ['PR', '007/298', 'Fury Rune (B)', 900061], ...rest]);
    expect(one.promo).toEqual(['OGN-007/298']);
    expect(ids(one)).toEqual(['OGN-007b/298']);
    expect(run(rest, one).promo).toEqual([]);
  });

  it('PRICE-146: rebuilt whole by every run', () => {
    const one = run([['PR', '007/298', 'Fury Rune', 900057]]);
    expect(run([], one).promo).toEqual([]);
  });
});

/**
 * AC 1's fixture run plus the AC 38 product. The AC names product 900001, which the fixture already uses for AC 28's
 * Gust, and one id can't be two products: Gust is 900033 here.
 */
function groupsWithRune(): FixtureGroup[] {
  const groups = fixtureGroups();
  for (const row of [...groups[0].products, ...groups[0].prices]) if (row.productId === 900001) row.productId = 900033;
  groups.push({
    group: { groupId: 1004, abbreviation: 'SFD', name: 'Spiritforged' },
    products: [product(900001, 'Fury Rune', 'R01')],
    prices: [price(900001, 'Normal', 0.1)],
  });
  // And a promo version of a Riot printing, so `promo` is not empty.
  groups[2].products.push(product(900602, 'Ion Arc (Promo)', '012/298'));
  return groups;
}
const SYNC_PRINTINGS = [...fixturePrintings(), ref('OGN-007/298', 'Fury Rune')];
const STORED = { buildAt: BUILD_1, enabled: true };

async function sync(standIns: Record<string, unknown> | null, opts: { build?: string; sets?: typeof FIXTURE_SETS; stored?: typeof STORED | null } = {}) {
  const stored = opts.stored === undefined ? STORED : opts.stored;
  const r = recorder(fixtureRoutes(groupsWithRune(), opts.build ?? BUILD_2), stored, SYNC_PRINTINGS, standIns, opts.sets);
  const result = await runPriceSync(r.deps);
  return { r, result };
}

describe('SPEC-021 the run writes the stand-in list beside the price document', () => {
  it('PRICE-140 PRICE-141 AC 38: SFD-R01 is listed with its price; not in p, counted as unlinked, no extra request', async () => {
    const { r } = await sync(null, { stored: null });
    expect(r.standInWrites).toEqual([
      {
        schemaVersion: 1,
        enabled: true,
        source: 'tcgcsv',
        categoryId: 89,
        buildAt: r.writes[0].buildAt,
        syncedAt: r.writes[0].syncedAt,
        s: { 'SFD-R01': { set: 'SFD', number: 'R01', name: 'Fury Rune', cardKey: 'fury rune', id: 900001, n: 0.1 } },
        was: {},
        promo: ['OGN-012/298'],
      },
    ]);
    expect(r.writes[0].p['SFD-R01']).toBeUndefined();
    // The PR product, the UNL pair product, the promo version and 900001.
    expect(r.writes[0].stats.unlinkedProducts).toBe(4);
    // last-updated.txt, groups, then products and prices of the four groups.
    expect(r.requests).toHaveLength(10);
  });

  it('PRICE-140 AC 38: the whole price document is what it was without stand-ins', async () => {
    // Written out in full: this is what the run before H-1763 gives on the same products.
    const want = {
      schemaVersion: 1,
      enabled: true,
      source: 'tcgcsv',
      categoryId: 89,
      currency: 'USD',
      buildAt: '2026-12-21T20:05:10.000Z',
      syncedAt: '2026-12-21T21:00:01.357Z',
      p: {
        'OGN-012/298': { id: 900012, n: 0.4, f: 1.1 },
        'OGN-012a/298': { id: 900013, f: 2.5 },
        'OGN-030/298': { id: 900030, n: 5.57 },
        'OGN-099a/298': { id: 652799, f: 2.35 },
        'OGN-271/298': { id: 900271, n: 0.12 },
        'OGN-033/298': { id: 900033 },
      },
      stats: { linked: 5, nameMismatch: ['OGN-271/298'], noMatch: ['OGN-007/298', 'UNL-T01', 'UNL-T02'], unlinkedProducts: 4, requests: 10 },
    };
    const none = await sync(null, { sets: [] }); // no set sizes: no stand-in can be made
    expect(none.r.standInWrites[0].s).toEqual({});
    const first = await sync(null);
    expect(ids(first.r.standInWrites[0])).toEqual(['SFD-R01']);
    const later = await sync({
      ...emptyStandIns(BUILD_1),
      enabled: false,
      s: { 'SFD-R05': { set: 'SFD', number: 'R05', name: 'Fury Rune', cardKey: 'fury rune', id: 900001, n: 7 } },
      was: { 'SFD-R06': 'SFD-R05' },
    });
    expect(later.r.standInWrites[0].was).toEqual({ 'SFD-R05': 'SFD-R01', 'SFD-R06': 'SFD-R01' });
    for (const { r } of [none, first, later]) {
      expect(r.writes).toEqual([want]);
      expect(JSON.stringify(r.writes[0])).toBe(JSON.stringify(want));
    }
  });

  it('PRICE-141 CARD-080: the list holds no image address and only the contract fields', async () => {
    const list = (await sync(null)).r.standInWrites[0];
    expect(JSON.stringify(list)).not.toMatch(/https?:|image/i);
    for (const e of Object.values(list.s)) {
      for (const k of Object.keys(e)) expect(['set', 'number', 'name', 'cardKey', 'id', 'n', 'f', 'gone']).toContain(k);
    }
  });

  it('PRICE-011 AC 39: a current price document is not skipped when the list is missing or older; both current is skipped', async () => {
    for (const list of [null, emptyStandIns('2026-12-07T20:00:00.000Z')]) {
      const { r, result } = await sync(list, { build: BUILD_1 });
      expect(result.status).toBe('written');
      expect([r.writes.length, r.standInWrites.length]).toEqual([1, 1]);
    }
    const { r, result } = await sync(emptyStandIns(BUILD_1), { build: BUILD_1 });
    expect(result.status).toBe('skipped');
    expect(r.requests).toHaveLength(1);
    expect(r.writes).toEqual([]);
  });

  const GOOD = { set: 'SFD', number: 'R01', name: 'Fury Rune', cardKey: 'fury rune', id: 900001 };
  const UNUSABLE = [
    [{ schemaVersion: 2 }, 'schemaVersion 2'],
    [{ schemaVersion: undefined }, 'schemaVersion undefined'],
    [{ s: undefined }, 'no s or was map'],
    [{ s: { 'SFD-R01': { ...GOOD, cardKey: undefined } } }, 'entry SFD-R01'],
    [{ s: { 'SFD-R01': GOOD }, was: { 'SFD-R05': 'SFD-R06' } }, 'was SFD-R05'],
  ] as const;

  it('PRICE-013 AC 39: an unusable stored list is left as it is, logged as an error, and the prices are written as usual', async () => {
    const usual = (await sync(null)).r.writes;
    for (const [bad, why] of UNUSABLE) {
      const { r, result } = await sync({ ...emptyStandIns(BUILD_1), ...bad });
      const reason = `unusable: ${why}`;
      expect(result).toMatchObject({ status: 'written', standIns: null, standInsSkipped: reason });
      expect(r.writes).toEqual(usual);
      expect(r.standInWrites).toEqual([]);
      expect(r.logs.map((l) => l.level)).toEqual(['error', 'info']);
      expect(r.logs[0].data).toMatchObject({ document: 'prices/standins', reason });
      expect(r.logs[1].data).toMatchObject({ standIns: { skipped: reason } });
    }
  });

  it('PRICE-011: with an unusable list the price document alone decides the skip, whatever the list says', async () => {
    for (const [bad, why] of UNUSABLE) {
      for (const buildAt of ['2026-12-07T20:00:00.000Z', undefined]) {
        const { r, result } = await sync({ ...emptyStandIns(BUILD_1), buildAt, ...bad }, { build: BUILD_1 });
        expect(result).toMatchObject({ status: 'skipped', standInsSkipped: `unusable: ${why}` });
        expect(r.requests).toHaveLength(1);
        expect([r.writes.length, r.standInWrites.length]).toEqual([0, 0]);
        expect(r.logs[0]).toMatchObject({ level: 'error', data: { document: 'prices/standins' } });
      }
    }
    // No price document: the run goes on.
    expect((await sync({ ...emptyStandIns(BUILD_1), schemaVersion: 2 }, { build: BUILD_1, stored: null })).result.status).toBe('written');
  });

  it('PRICE-013: when building the list throws, the prices are written as usual and the stored list is left as it is', async () => {
    const usual = (await sync(null)).r.writes;
    const r = recorder(fixtureRoutes(groupsWithRune(), BUILD_2), STORED, SYNC_PRINTINGS);
    // Linking doesn't use the set sizes, so this breaks the stand-in step only.
    r.deps.snapshot = () => ({ sets: null as unknown as typeof FIXTURE_SETS, printings: SYNC_PRINTINGS });
    const result = await runPriceSync(r.deps);
    expect(result).toMatchObject({ status: 'written', standIns: null });
    expect((result as { standInsSkipped?: string }).standInsSkipped).toMatch(/^could not be built: /);
    expect(r.writes).toEqual(usual);
    expect(r.standInWrites).toEqual([]);
    expect(r.logs[0]).toMatchObject({ level: 'error', data: { document: 'prices/standins' } });
  });

  it('PRICE-013: a normal run says nothing about skipped stand-ins', async () => {
    expect((await sync(null)).result).not.toHaveProperty('standInsSkipped');
  });

  it('PRICE-013: stored documents that can not be read write nothing and the log names them', async () => {
    const r = recorder(fixtureRoutes(groupsWithRune(), BUILD_2), STORED);
    r.deps.readStored = async () => {
      throw new Error('UNAVAILABLE');
    };
    expect(await runPriceSync(r.deps)).toMatchObject({ status: 'failed', document: 'prices/tcgplayer, prices/standins' });
    expect(r.writes).toEqual([]);
    expect(r.logs[0]).toMatchObject({ level: 'error', data: { reason: "can't be read: UNAVAILABLE" } });
  });

  it('PRICE-142 AC 39: a stored enabled: false stays while the entries update; a missing field becomes true; the price switch is separate', async () => {
    const off = (await sync({ ...emptyStandIns(BUILD_1), enabled: false })).r;
    expect(off.standInWrites[0].enabled).toBe(false);
    expect(ids(off.standInWrites[0])).toEqual(['SFD-R01']);
    expect(off.writes[0].enabled).toBe(true);
    const noField = emptyStandIns(BUILD_1);
    delete noField['enabled'];
    expect((await sync(noField)).r.standInWrites[0].enabled).toBe(true);
    const priceOff = (await sync(null, { stored: { ...STORED, enabled: false } })).r;
    expect([priceOff.writes[0].enabled, priceOff.standInWrites[0].enabled]).toEqual([false, true]);
  });

  it('PRICE-014: the run log carries the stand-in counts, and the price document does not', async () => {
    const { r } = await sync(null);
    expect(r.logs).toHaveLength(1);
    expect(r.logs[0].data).toMatchObject({
      standIns: { listed: 1, codes: 1, gone: [], wasAdded: [], leftOut: { pair: 1, noSet: 1, name: 0 }, promo: 1 },
    });
    expect(r.writes[0].stats).not.toHaveProperty('standIns');
  });
});
