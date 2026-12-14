import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { IngestionError } from '../src/domain/errors.ts';
import { mediaUrl, normalizeContents, toStableJson } from '../src/domain/normalize.ts';
import type { PlayableCard, Printing } from '../src/domain/types.ts';
import { parseVariantRules } from '../src/domain/variant-rules.ts';
import { FIXTURE_LAST_UPDATED, fixture, normalize, opts, rawCard, rawResponse, setsOf } from './helpers.ts';

describe('SPEC-001 0.5 normalize (live-shape fixture)', () => {
  const { snapshot, report } = normalize(fixture());
  const card = (k: string): PlayableCard => {
    const c = snapshot.cards.find((x) => x.cardKey === k);
    if (!c) throw new Error(`no card ${k}`);
    return c;
  };
  const printing = (id: string): Printing => {
    const p = snapshot.printings.find((x) => x.printingId === id);
    if (!p) throw new Error(`no printing ${id}`);
    return p;
  };

  it('AC1 CARD-009/062/068: unwraps data, records version and lastUpdated verbatim, metadata is not new', () => {
    expect(snapshot.schemaVersion).toBe('0.3');
    expect(snapshot.source).toEqual({
      api: 'riftbound-content-v1',
      region: 'AMERICAS',
      locale: 'en',
      apiVersion: '1.5.21',
      lastUpdated: '2026-12-07T17:46:38.000000+00:00',
      mediaBaseUrl: null,
    });
    expect(snapshot.catalogVersion).toBe('0.3+2026-12-07T17:46:38.000000+00:00');
    expect(report.newProperties).toEqual([]);
    expect(snapshot.variantRulesVersion).toBe('1');
  });

  it('AC2 CARD-020/071: live set → code, longName, size, API position', () => {
    expect(snapshot.sets.find((s) => s.code === 'RAD')).toEqual({
      code: 'RAD',
      name: 'Radiance',
      size: 167,
      setOrder: 2,
      releaseStatus: null,
      printingCount: 8,
    });
    expect(Object.fromEntries(snapshot.sets.map((s) => [s.code, s.setOrder]))).toEqual({ OGN: 0, OGS: 1, RAD: 2, SFD: 3, UNL: 4, VEN: 5 });
  });

  it('AC3 CARD-010/011/012/013/016/018/045: base and alt art of Yasuo, Windrider are one card; the default is the base', () => {
    const c = card('yasuo windrider');
    expect(c).toMatchObject({ name: 'Yasuo, Windrider', riotName: 'Yasuo', subtitle: 'Windrider', isChampionUnit: true, defaultPrintingId: 'OGN-205/298' });
    expect(c.printingIds).toEqual(['OGN-205/298', 'OGN-205a/298']);
    expect(printing('OGN-205/298')).toMatchObject({ collectorNumber: '205/298', variant: { kind: 'base', label: 'Base', evidence: 'VR-006' } });
    expect(printing('OGN-205a/298')).toMatchObject({ collectorNumber: '205a/298', cardKey: 'yasuo windrider', variant: { kind: 'alt-art', evidence: 'VR-004' } });
    // CARD-011: Riot's numeric collectorNumber drops the suffix; it is kept only in extra.
    expect(printing('OGN-205a/298').extra['collectorNumber']).toBe(205);
  });

  it('AC4 CARD-016/027/040/070: the * Legend printing of The Boss; default OGN-269/298', () => {
    const c = card('the boss');
    expect(c.isSignature).toBe(false);
    expect(c.category).toBe('legend');
    expect(c.printingIds).toEqual(['OGN-269/298', 'OGN-310/298', 'OGN-310*/298']);
    expect(c.defaultPrintingId).toBe('OGN-269/298');
    const star = printing('OGN-310*/298');
    expect(star.variant).toEqual({ kind: 'overnumbered', label: 'Overnumber, Signature', evidence: 'VR-001' });
    expect(star.collector).toMatchObject({ key: '310', suffix: '*' });
    expect(star.recordTypes).toEqual(['Overnumber', 'Signature']);
  });

  it('AC5 CARD-045: overnumbered by recordType and by set size', () => {
    expect(printing('OGN-303/298').variant).toMatchObject({ kind: 'overnumbered', evidence: 'VR-001' });
    expect(printing('UNL-238/219').variant).toMatchObject({ kind: 'overnumbered', evidence: 'VR-002', label: 'Ultimate' });
    expect(printing('RAD-184/167').variant).toMatchObject({ kind: 'overnumbered', evidence: 'VR-001' });
    expect(printing('VEN-190*/166').variant).toMatchObject({ kind: 'overnumbered', label: 'Signature, Overnumber' });
  });

  it('AC6 CARD-036/037/045: special alt of Kai\'Sa, Survivor', () => {
    expect(card('kaisa survivor').printingIds).toEqual(['OGN-039/298', 'VEN-SP1/006']);
    expect(printing('VEN-SP1/006')).toMatchObject({
      collectorNumber: 'SP1/006',
      collector: { key: 'SP1/6', block: 'SP1', form: 'block' },
      variant: { kind: 'special-alt', evidence: 'VR-003' },
    });
  });

  it('AC7 CARD-012/014: the three Kai\'Sa units are three cards', () => {
    for (const k of ['kaisa survivor', 'kaisa evolutionary', 'kaisa rebel']) expect(card(k).riotName).toBe("Kai'Sa");
  });

  it('AC8 CARD-018/026/027: Signature card keeps its name; subtitle beside it', () => {
    expect(card('icathian rain')).toMatchObject({
      name: 'Icathian Rain',
      subtitle: "Kai'Sa",
      isSignature: true,
      isChampionUnit: false,
      championTag: 'kaisa',
      category: 'spell',
    });
  });

  it('AC9 CARD-013a/024/037/046: token Mech', () => {
    expect(card('mech')).toMatchObject({ category: 'token', type: 'unit', domains: [] });
    expect(printing('SFD-T01')).toMatchObject({
      rarity: null,
      collectorNumber: 'T01',
      collector: { form: 'prefixed', block: 'T', number: 1, key: 'T1', suffix: null },
    });
    // A token with no cardTypeIds is still a token (CARD-024), not unmapped.
    expect(card('buff')).toMatchObject({ category: 'token', type: '', typeIds: [] });
    expect(report.unmappedTypes.map((u) => u.printingId)).not.toContain('UNL-T04');
  });

  it('AC10 CARD-025/037/047: Calm Rune printings are one rune card', () => {
    const c = card('calm rune');
    expect(c).toMatchObject({ category: 'rune', domains: ['calm'], superTypeIds: ['basic'] });
    expect(c.printingIds).toEqual(['OGN-042/298', 'OGN-042a/298', 'RAD-R02', 'RAD-R02a', 'VEN-R02']);
    expect(printing('RAD-R02a')).toMatchObject({
      collector: { form: 'prefixed', block: 'R', number: 2, suffix: 'A', key: 'R2' },
      variant: { kind: 'alt-art' },
    });
    expect(report.fieldConflicts).toContainEqual({ cardKey: 'calm rune', field: 'text', printingIds: ['OGN-042/298', 'OGN-042a/298', 'RAD-R02', 'RAD-R02a', 'VEN-R02'] });
  });

  it("AC11 CARD-024/025/026 H-1412: Legend Daughter of the Void, friendlyName Kai'Sa, Daughter of the Void; Starter Legend is no champion unit", () => {
    expect(card('daughter of the void')).toMatchObject({
      category: 'legend',
      domains: ['fury', 'mind'],
      championTag: 'kaisa',
      isChampionUnit: false,
      riotName: 'Daughter of the Void',
      subtitle: null,
      name: 'Daughter of the Void',
      friendlyName: "Kai'Sa, Daughter of the Void",
      defaultPrintingId: 'OGN-247/298',
    });
    expect(printing('OGN-299/298').cardKey).toBe('daughter of the void');
    expect(card('the exile')).toMatchObject({ name: 'The Exile', friendlyName: 'Riven, The Exile' });
    // friendlyName is for Legends only.
    expect(snapshot.cards.filter((c) => c.friendlyName !== null).map((c) => c.cardKey)).toEqual(['daughter of the void', 'the exile']);
    // No Annie unit in the fixture, so the Starter Legend has no friendlyName and is reported (legend-no-champion).
    expect(card('dark child')).toMatchObject({ category: 'legend', isChampionUnit: false, subtitle: 'Starter', name: 'Dark Child', friendlyName: null });
    expect(report.legendNoChampion).toEqual(['butcher of the sands', 'dark child', 'ninetailed fox', 'the boss']);
  });

  it('AC12 CARD-024/025/028: battlefield Hallowed Tomb', () => {
    expect(card('hallowed tomb')).toMatchObject({ category: 'battlefield', domains: [], stats: { cost: null, power: null, powerPips: null } });
    expect(printing('OGN-281/298').orientation).toBe('landscape');
  });

  it('AC13 CARD-024/025/065: blank type and domain are filled from altText and colors, and reported', () => {
    expect(card('antagonistic apparatus')).toMatchObject({ category: 'unit', domains: ['fury'], isChampionUnit: false, type: 'unit', typeIds: ['unit'] });
    expect(card('protectors shield')).toMatchObject({ category: 'gear', domains: ['order'] });
    expect(report.unmappedTypes).toEqual([]);
    expect(report.sourceOverrides).toEqual([
      { printingId: 'RAD-009/167', field: 'cardTypeIds', riot: [], used: ['unit'] },
      { printingId: 'RAD-009/167', field: 'domainIds', riot: [], used: ['fury'] },
      { printingId: 'RAD-123/167', field: 'cardTypeIds', riot: [], used: ['gear'] },
      { printingId: 'RAD-123/167', field: 'domainIds', riot: [], used: ['order'] },
    ]);
    expect(report.nullCounts.domains).toBe(0);
  });

  const one = (over: Record<string, unknown>) =>
    normalize(rawResponse([{ id: 'RAD', cards: [rawCard({ id: 'x', name: 'X', ...over })] }]));

  it('AC13 CARD-024/025/065: wrong type and domain are corrected (Supernova: unit/order, printed Spell/Mind)', () => {
    const r = one({ cardTypeIds: ['unit'], domainIds: ['order'], colors: ['Mind'], altText: 'Riftbound Spell: X. text' });
    expect(r.snapshot.cards[0]).toMatchObject({ category: 'spell', type: 'spell', domains: ['mind'], isChampionUnit: false });
    expect(r.report.sourceOverrides).toEqual([
      { printingId: 'RAD-x', field: 'cardTypeIds', riot: ['unit'], used: ['spell'] },
      { printingId: 'RAD-x', field: 'domainIds', riot: ['order'], used: ['mind'] },
    ]);
  });

  it('AC13 CARD-025/065: colors "Red" is not a domain name, so domainIds stay and there is no override', () => {
    const r = one({ colors: ['Red'], domainIds: ['fury'], altText: 'alt' });
    expect(r.snapshot.cards[0]?.domains).toEqual(['fury']);
    expect(r.report.sourceOverrides).toEqual([]);
  });

  it('AC13 CARD-025/065: the order of domainIds is kept and a different order alone is no override', () => {
    const r = one({ colors: ['Mind', 'Calm'], domainIds: ['calm', 'mind'], cardTypeIds: ['legend'] });
    expect(r.snapshot.cards[0]?.domains).toEqual(['calm', 'mind']);
    expect(r.report.sourceOverrides).toEqual([]);
  });

  it('AC13 CARD-025: colors "Colorless" gives no domain ([]), not unknown', () => {
    const r = one({ colors: ['Colorless'], domainIds: [] });
    expect(r.snapshot.cards[0]?.domains).toEqual([]);
  });

  it('AC13 CARD-024/065: altText "Unit, Gear" names two types, so cardTypeIds stay and there is no override', () => {
    const r = one({ cardTypeIds: ['unit'], altText: 'Riftbound Unit, Gear: X. text' });
    expect(r.snapshot.cards[0]).toMatchObject({ category: 'unit', typeIds: ['unit'] });
    expect(r.report.sourceOverrides).toEqual([]);
  });

  it('AC13 CARD-024: altText type is case-insensitive; "None" and an unknown word fall back to cardTypeIds', () => {
    expect(one({ cardTypeIds: [], altText: 'Riftbound GEAR: X. t' }).snapshot.cards[0]?.category).toBe('gear');
    expect(one({ cardTypeIds: ['spell'], altText: 'Riftbound None: X. t' }).snapshot.cards[0]?.category).toBe('spell');
    expect(one({ cardTypeIds: ['spell'], altText: 'Riftbound Champion: X. t' }).snapshot.cards[0]?.category).toBe('spell');
  });

  it('AC13 CARD-024/025/029: nothing usable gives unknown, null domains, and is listed in unmappedTypes', () => {
    const r = one({ cardTypeIds: [], domainIds: [], colors: [], altText: 'alt' });
    expect(r.snapshot.cards[0]).toMatchObject({ category: 'unknown', domains: null, isChampionUnit: null, type: '' });
    expect(r.report.unmappedTypes).toEqual([{ printingId: 'RAD-x', typeIds: [] }]);
    expect(r.report.sourceOverrides).toEqual([]);
  });

  it('AC13 CARD-065: sourceOverrides are sorted by printingId, then field', () => {
    const r = normalize(
      rawResponse([
        { id: 'RAD', cards: [rawCard({ id: 'b', name: 'B', cardTypeIds: [], altText: 'Riftbound Unit: B.' }), rawCard({ id: 'a', name: 'A', cardTypeIds: [], colors: ['Mind'], domainIds: [], altText: 'Riftbound Unit: A.' })] },
      ]),
    );
    expect(r.report.sourceOverrides.map((o) => `${o.printingId} ${o.field}`)).toEqual(['RAD-a cardTypeIds', 'RAD-a domainIds', 'RAD-b cardTypeIds']);
  });

  it('AC14 CARD-028: stats as pip strings and pip count; keywords always []', () => {
    expect(card('icathian rain').stats).toEqual({ energy: 7, might: null, mightBonus: null, cost: '7CCC', powerPips: 'CCC', power: 3 });
    expect(card('arcane shift').stats).toMatchObject({ powerPips: 'C', power: 1 });
    expect(card('raging soul').stats).toMatchObject({ energy: 4, powerPips: null, power: 0 });
    expect(card('protectors shield').stats.mightBonus).toBe(1);
    expect(card('protectors shield').effect).toBe('[Tank] (I must be assigned combat damage first.)');
    expect(snapshot.cards.every((c) => c.keywords.length === 0)).toBe(true);
  });

  it('AC15 CARD-005/055/056: images on the default Riot media host; mockup shown, illustration art only; override and off', () => {
    // Base unknown to normalize (no setting passed): relative media kept, no absolute address.
    expect(printing('OGN-205a/298')).toMatchObject({
      media: { cardImage: 'media/en/ogn205a298card_image_mockup.png', illustration: 'media/en/ogn205a298illustration.png' },
      art: { fullUrl: null, thumbnailUrl: null, illustrationUrl: null, artist: null },
    });
    // RIOT_MEDIA_BASE_URL not set: the ingest's config gives the default host.
    const def = normalize(fixture(), { mediaBaseUrl: loadConfig({}).riotMediaBaseUrl }).snapshot;
    const at = (s: typeof def, id: string): Printing => {
      const p = s.printings.find((x) => x.printingId === id);
      if (!p) throw new Error(`no printing ${id}`);
      return p;
    };
    const base = `https://map.rgpub.io/public/riftbound/${def.source.apiVersion}/`;
    expect(def.source.mediaBaseUrl).toBe(base);
    expect(at(def, 'OGN-205a/298').art.fullUrl).toBe(`${base}media/en/ogn205a298card_image_mockup.png`);
    expect(at(def, 'OGN-205a/298').art.thumbnailUrl).toBe(at(def, 'OGN-205a/298').art.fullUrl);
    expect(at(def, 'OGN-281/298').media.illustration).toBe('media/en/ogn281298illustration.png');
    expect(at(def, 'OGN-281/298').art.fullUrl).toBe(`${base}media/en/ogn281298card_image_mockup.png`);
    expect(at(def, 'OGN-281/298').art.illustrationUrl).toBe(`${base}media/en/ogn281298illustration.png`);
    expect(at(def, 'RAD-063/167').media.illustration).toBeNull();
    expect(at(def, 'RAD-063/167').art.illustrationUrl).toBeNull();
    expect(at(def, 'RAD-063/167').art.fullUrl).not.toBeNull();
    expect(def.catalogVersion).toBe(snapshot.catalogVersion);
    // Override, with or without the trailing slash.
    for (const v of ['https://example.test/', 'https://example.test']) {
      const o = normalize(fixture(), { mediaBaseUrl: loadConfig({ RIOT_MEDIA_BASE_URL: v }).riotMediaBaseUrl }).snapshot;
      expect(at(o, 'OGN-205a/298').art.fullUrl).toBe('https://example.test/media/en/ogn205a298card_image_mockup.png');
    }
    // Empty value: images off.
    const off = normalize(fixture(), { mediaBaseUrl: loadConfig({ RIOT_MEDIA_BASE_URL: '' }).riotMediaBaseUrl }).snapshot;
    expect(off.source.mediaBaseUrl).toBeNull();
    expect(off.printings.every((x) => x.art.fullUrl === null && x.art.thumbnailUrl === null && x.art.illustrationUrl === null)).toBe(true);
  });

  it('AC15 CARD-055: with no override the media base is pinned to data.version (1.5.21, 1.5.22); an override still wins; two runs agree', () => {
    const withVersion = (v: string): Record<string, unknown> => {
      const raw = fixture();
      (raw['data'] as Record<string, unknown>)['version'] = v;
      return raw;
    };
    const art = (r: Record<string, unknown>, over: Partial<Parameters<typeof normalize>[1]> = {}) =>
      normalize(r, { mediaBaseUrl: loadConfig({}).riotMediaBaseUrl, ...over }).snapshot.printings.find((x) => x.printingId === 'OGN-205a/298')?.art.fullUrl;
    expect(art(withVersion('1.5.21'))).toBe('https://map.rgpub.io/public/riftbound/1.5.21/media/en/ogn205a298card_image_mockup.png');
    expect(art(withVersion('1.5.22'))).toBe('https://map.rgpub.io/public/riftbound/1.5.22/media/en/ogn205a298card_image_mockup.png');
    expect(art(withVersion('1.5.22'), { mediaBaseUrl: 'https://example.test/' })).toBe('https://example.test/media/en/ogn205a298card_image_mockup.png');
    const a = normalize(withVersion('1.5.21'), { mediaBaseUrl: undefined }).snapshot;
    const b = normalize(withVersion('1.5.21'), { mediaBaseUrl: undefined }).snapshot;
    expect(a).toEqual(b);
    expect(a.catalogVersion).toBe(normalize(withVersion('1.5.22'), { mediaBaseUrl: undefined }).snapshot.catalogVersion);
  });

  it('CARD-055: the image URL is base + media url joined with exactly one slash', () => {
    const rel = 'media/en/ogn281298card_image_mockup.png';
    const want = 'https://map.rgpub.io/public/riftbound/latest/media/en/ogn281298card_image_mockup.png';
    expect(mediaUrl('https://map.rgpub.io/public/riftbound/latest/', rel)).toBe(want);
    expect(mediaUrl('https://map.rgpub.io/public/riftbound/latest', rel)).toBe(want);
    expect(mediaUrl('https://map.rgpub.io/public/riftbound/latest/', `/${rel}`)).toBe(want);
    expect(mediaUrl('https://map.rgpub.io/public/riftbound/latest//', `//${rel}`)).toBe(want);
    expect(mediaUrl(null, rel)).toBeNull();
    expect(mediaUrl('', rel)).toBeNull();
    expect(mediaUrl('https://example.test/', null)).toBeNull();
  });

  it('CARD-056: the shown image is card_image_mockup; illustration is the art-only URL, null when absent', () => {
    const { snapshot: s } = normalize(fixture(), { mediaBaseUrl: 'https://map.rgpub.io/public/riftbound/latest/' });
    const p = s.printings.find((x) => x.printingId === 'OGN-205a/298');
    expect(p?.art).toEqual({
      thumbnailUrl: 'https://map.rgpub.io/public/riftbound/latest/media/en/ogn205a298card_image_mockup.png',
      fullUrl: 'https://map.rgpub.io/public/riftbound/latest/media/en/ogn205a298card_image_mockup.png',
      illustrationUrl: 'https://map.rgpub.io/public/riftbound/latest/media/en/ogn205a298illustration.png',
      artist: null,
    });
    const noIllustration = s.printings.find((x) => x.printingId === 'RAD-063/167');
    expect(noIllustration?.media.illustration).toBeNull();
    expect(noIllustration?.art.illustrationUrl).toBeNull();
    expect(noIllustration?.art.fullUrl).toMatch(/^https:\/\/map\.rgpub\.io\/public\/riftbound\/latest\/media\/en\/[^/]+card_image_mockup\.png$/u);
    expect(s.printings.every((x) => x.art.fullUrl?.endsWith('card_image_mockup.png'))).toBe(true);
  });

  it('AC16 CARD-026 (0.6.6): a champion unit that exists only as OGN-235/298 (Karma tagged vi) gets vi and is reported', () => {
    expect(card('karma channeler').championTag).toBe('vi');
    expect(report.championTagMismatches).toEqual(['OGN-235/298']);
    expect(card('dr mundo expert').championTag).toBe('dr.mundo');
    // Unresolved only where the fixture has no unit of the champion (Sett, Ahri, Annie, Ezreal, Azir).
    expect(report.championTagUnresolved).toEqual(['OGN-269/298', 'OGN-303/298', 'OGN-310*/298', 'OGN-310/298', 'OGS-017/024', 'SFD-200/221', 'VEN-190*/166']);
  });

  it('AC21 CARD-026/029 (0.6.11): RAD-009/167 is a unit from altText, so isChampionUnit is false, not null', () => {
    expect(card('antagonistic apparatus')).toMatchObject({ isChampionUnit: false, category: 'unit' });
    expect(card('icathian rain')).toMatchObject({ category: 'spell', isChampionUnit: false });
  });

  it("CARD-004: card text, flavour text and names are Riot's strings verbatim", () => {
    const rawCards = setsOf(fixture()).flatMap((s) => s.cards);
    for (const c of snapshot.cards.filter((x) => x.printingIds.length === 1)) {
      const rc = rawCards.find((r) => r['id'] === c.printingIds[0]);
      expect(rc, c.cardKey).toBeDefined();
      expect(c.text).toBe(rc?.['description']);
      expect(c.flavorText).toBe(rc?.['flavorText']);
      expect(c.riotName).toBe(rc?.['name']);
      expect(c.name.startsWith(String(rc?.['name']))).toBe(true);
    }
  });

  it('CARD-017: a printing keeps its own setCode, also when the card has printings in other sets', () => {
    for (const s of setsOf(fixture())) {
      for (const rc of s.cards) expect(printing(String(rc['id'])).setCode).toBe(s.id);
    }
    expect(card('calm rune').printingIds.map((id) => printing(id).setCode)).toEqual(['OGN', 'OGN', 'RAD', 'RAD', 'VEN']);
  });

  it('CARD-068 (0.6.6): catalogVersion is schemaVersion, "+", lastUpdated; the text after the first "+" is lastUpdated', () => {
    const live = '2026-12-07T17:46:38.192749+00:00';
    const v = normalize(rawResponse([{ id: 'OGN', cards: [rawCard()] }], live)).snapshot.catalogVersion;
    expect(v).toBe('0.3+2026-12-07T17:46:38.192749+00:00');
    expect(v.slice(v.indexOf('+') + 1)).toBe(live);
    expect(v.slice(v.indexOf('+') + 1, v.indexOf('+') + 11)).toBe('2026-12-07');
  });

  it('CARD-006/029: isPreview is null on every card (no preview flag in the payload)', () => {
    expect(snapshot.cards.every((c) => c.isPreview === null)).toBe(true);
    expect(report.nullCounts.isPreview).toBe(snapshot.cards.length);
  });

  it('CARD-013: every printing references its card by cardKey, and owning any printing counts for that card', () => {
    const byKey = new Map(snapshot.cards.map((c) => [c.cardKey, c]));
    for (const p of snapshot.printings) expect(byKey.get(p.cardKey)?.printingIds).toContain(p.printingId);
    expect(new Set(card('calm rune').printingIds.map((id) => printing(id).cardKey))).toEqual(new Set(['calm rune']));
  });

  it('CARD-016: defaultPrintingId is the first base printing in printingSortKey order, else the first printing', () => {
    for (const c of snapshot.cards) {
      const base = c.printingIds.find((id) => printing(id).variant.kind === 'base');
      expect(c.defaultPrintingId).toBe(base ?? c.printingIds[0]);
    }
    expect(card('daughter of the void').defaultPrintingId).toBe('OGN-247/298');
  });

  it('CARD-043: variant.kind never changes cardKey (same cardKeys with no variant rules at all)', () => {
    const noRules = normalize(fixture(), { variantRules: { version: '0', rules: [] } }).snapshot;
    expect(noRules.printings.map((p) => [p.printingId, p.cardKey])).toEqual(snapshot.printings.map((p) => [p.printingId, p.cardKey]));
    expect(new Set(card('the boss').printingIds.map((id) => printing(id).variant.kind))).toEqual(new Set(['base', 'overnumbered']));
  });

  it('CARD-008/029: releaseStatus is null on every set (no set status in the payload)', () => {
    expect(snapshot.sets).toHaveLength(6);
    expect(snapshot.sets.every((s) => s.releaseStatus === null)).toBe(true);
    expect(report.nullCounts.releaseStatus).toBe(6);
  });

  it(`CARD-019: riotName and subtitle are Riot's strings verbatim; subtitle "" is stored as null`, () => {
    expect(card('kaisa survivor')).toMatchObject({ riotName: "Kai'Sa", subtitle: 'Survivor' });
    expect(card('icathian rain')).toMatchObject({ riotName: 'Icathian Rain', subtitle: "Kai'Sa" });
    expect(card('dark child')).toMatchObject({ riotName: 'Dark Child', subtitle: 'Starter' });
    // Riot sends subtitle "" on every other card (e.g. Calm Rune, The Boss): stored as null, never "".
    for (const raw of setsOf(fixture()).flatMap((set) => set.cards).filter((c) => c['subtitle'] === '')) {
      const p = printing(raw['id'] as string);
      expect(card(p.cardKey)).toMatchObject({ riotName: raw['name'], subtitle: null });
    }
    expect(card('calm rune').subtitle).toBeNull();
    expect(snapshot.cards.some((c) => c.subtitle === '')).toBe(false);
  });

  it('CARD-010/011: publicCode = id, no set-id or public-code mismatch on live entries', () => {
    expect(snapshot.printings.every((p) => p.publicCode === p.printingId)).toBe(true);
    expect(report.publicCodeMismatches).toEqual([]);
    expect(report.setIdMismatches).toEqual([]);
  });

  it('CARD-063: known unmapped live fields are in extra and not reported', () => {
    expect(Object.keys(printing('OGN-205a/298').extra)).toEqual(['availableInProductIds', 'collectorNumber', 'colors', 'watcherText']);
  });

  it('CARD-044 AC17: no printing is marked SAMPLE', () => {
    expect(toStableJson(snapshot)).not.toMatch(/"(isSample|sample)"/u);
  });

  it('CARD-061 AC17: deterministic order and bytes, whatever the API card order', () => {
    const sorted = (xs: string[]) => [...xs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    expect(snapshot.cards.map((c) => c.cardKey)).toEqual(sorted(snapshot.cards.map((c) => c.cardKey)));
    expect(snapshot.printings.map((p) => p.printingId)).toEqual(sorted(snapshot.printings.map((p) => p.printingId)));
    expect(toStableJson(normalize(fixture()).snapshot)).toBe(toStableJson(snapshot));
    const reversed = fixture();
    setsOf(reversed).forEach((s) => s.cards.reverse());
    expect(toStableJson(normalize(reversed).snapshot)).toBe(toStableJson(snapshot));
  });

  it('CARD-065: report counts per set and per variant kind, null counts', () => {
    expect(report.countsBySet).toEqual({ OGN: 20, OGS: 1, RAD: 8, SFD: 2, UNL: 2, VEN: 3 });
    expect(report.variantCounts).toEqual({
      base: 24, 'alt-art': 3, overnumbered: 8, 'special-alt': 1, ultimate: 0, showcase: 0, signature: 0, promo: 0, unknown: 0,
    });
    expect(report.newSets).toEqual(['OGN', 'OGS', 'RAD', 'SFD', 'UNL', 'VEN']);
    expect(report.nullCounts).toMatchObject({ isPreview: snapshot.cards.length, releaseStatus: 6, isSignature: 0 });
  });
});

describe('SPEC-001 0.5 normalize (edge cases)', () => {
  it('AC1 CARD-009/064: a flat {sets} response fails naming data.sets', () => {
    expect(() => normalizeContents({ lastUpdated: 'x', sets: [] }, opts())).toThrow(/data\.sets/u);
    const noSets = rawResponse([]);
    delete (noSets['data'] as Record<string, unknown>)['sets'];
    expect(() => normalizeContents(noSets, opts())).toThrow(/data\.sets is missing/u);
  });

  it('CARD-064/068: missing data.lastUpdated fails', () => {
    expect(() => normalizeContents(rawResponse([{ id: 'OGN', cards: [rawCard()] }], null), opts())).toThrow(/data\.lastUpdated/u);
  });

  it('CARD-063: unknown top-level, data, set, card and stats fields are reported', () => {
    const raw = rawResponse([{ id: 'OGN', cards: [rawCard({ id: 'z', foo: 1, stats: { energy: 1, cost: '1', power: '', bar: 2 } })] }]);
    raw['extraTop'] = true;
    (raw['data'] as Record<string, unknown>)['region'] = 'x';
    const r = normalize(raw);
    expect(r.snapshot.printings[0]?.extra).toMatchObject({ foo: 1, 'stats.bar': 2 });
    expect(r.report.newProperties).toEqual(['data.region', 'extraTop', 'foo', 'stats.bar']);
  });

  it.each(['id', 'name', 'setId'])('CARD-064: a card without %s fails', (field) => {
    const raw = rawResponse([{ id: 'OGN', cards: [rawCard()] }]);
    Reflect.deleteProperty(setsOf(raw)[0]?.cards[0] ?? {}, field);
    expect(() => normalizeContents(raw, opts())).toThrow(new RegExp(`missing required field\\(s\\): ${field}`, 'u'));
  });

  it('CARD-011: an id that does not start with the set code fails', () => {
    const raw = rawResponse([{ id: 'OGN', cards: [rawCard({ id: 'SFD-001/221' })] }]);
    expect(() => normalizeContents(raw, opts())).toThrow(/SFD-001\/221 does not start with OGN-/u);
  });

  it('CARD-010/011: duplicate id fails; setId and publicCode differences are reported', () => {
    expect(() => normalize(rawResponse([{ id: 'OGN', cards: [rawCard({ id: 'dup' }), rawCard({ id: 'dup' })] }]))).toThrow(/duplicate printingId OGN-dup/u);
    const r = normalize(rawResponse([{ id: 'OGN', cards: [rawCard({ id: '001', setId: 'ogs' }), rawCard({ id: '002', publicCode: 'OGN-2' })] }]));
    expect(r.report.setIdMismatches).toEqual(['OGN-001']);
    expect(r.report.publicCodeMismatches).toEqual(['OGN-002']);
    expect(r.snapshot.printings.find((p) => p.printingId === 'OGN-002')?.publicCode).toBe('OGN-2');
  });

  it('CARD-018/032: two identity pairs with the same canonical name fail, naming both', () => {
    const champ = { cardTypeIds: ['unit'], superTypeIds: ['champion'] };
    const raw = rawResponse([{ id: 'OGN', cards: [rawCard({ ...champ, name: 'Ahri', subtitle: 'Fox' }), rawCard({ name: 'Ahri, Fox' })] }]);
    expect(() => normalizeContents(raw, opts())).toThrow(/name key collision \(CARD-032\).*"ahri fox"/u);
  });

  it('CARD-032: Star-Crossed and Star Crossed do not collide; Zhonya\'s and Zhonyas do', () => {
    expect(normalize(rawResponse([{ id: 'OGN', cards: [rawCard({ name: 'Star-Crossed' }), rawCard({ name: 'Star Crossed' })] }])).snapshot.cards).toHaveLength(2);
    const raw = rawResponse([{ id: 'OGN', cards: [rawCard({ name: "Zhonya's Hourglass" }), rawCard({ name: 'Zhonyas Hourglass' })] }]);
    expect(() => normalizeContents(raw, opts())).toThrow(IngestionError);
  });

  it('CARD-015: latest set wins, conflict reported; non-null beats null', () => {
    const raw = rawResponse([
      { id: 'OGN', cards: [rawCard({ id: 'a', name: 'X', description: 'old', domainIds: ['calm'] })] },
      { id: 'SFD', cards: [rawCard({ id: 'b', name: 'X', description: 'new', domainIds: [] })] },
    ]);
    const r = normalize(raw);
    expect(r.snapshot.cards[0]).toMatchObject({ text: 'new', domains: ['calm'] });
    expect(r.report.fieldConflicts).toEqual([{ cardKey: 'x', field: 'text', printingIds: ['OGN-a', 'SFD-b'] }]);
  });

  it('AC16 CARD-015/026 (0.6.6): championTag comes from the kept printing; the vi printing is listed per printing', () => {
    const karma = (id: string, tagIds: string[]) =>
      rawCard({ id, name: 'Karma', subtitle: 'Channeler', tagIds, cardTypeIds: ['unit'], superTypeIds: ['champion'] });
    const vi = rawCard({ id: '036/298', name: 'Vi', subtitle: 'Destructive', tagIds: ['vi'], cardTypeIds: ['unit'], superTypeIds: ['champion'] });
    const r = normalize(
      rawResponse([
        { id: 'OGN', cards: [karma('235/298', ['vi', 'ionia']), vi] },
        { id: 'SFD', cards: [karma('237/221', ['karma']), karma('237*/221', ['karma'])] },
      ]),
    );
    const k = r.snapshot.cards.find((c) => c.cardKey === 'karma channeler');
    expect(k?.championTag).toBe('karma');
    expect(k?.printingIds).toEqual(['OGN-235/298', 'SFD-237/221', 'SFD-237*/221']);
    expect(r.report.championTagMismatches).toEqual(['OGN-235/298']);
  });

  it('AC21 CARD-015 (0.6.6): flavorText "" never wins over text, is no field-conflict, and is never null', () => {
    const r = normalize(
      rawResponse([
        { id: 'OGN', cards: [rawCard({ id: 'a', name: 'X', flavorText: 'Old words.' }), rawCard({ id: 'c', name: 'Y', flavorText: '' })] },
        { id: 'SFD', cards: [rawCard({ id: 'b', name: 'X', flavorText: '' }), rawCard({ id: 'd', name: 'Z' })] },
      ]),
    );
    const byKey = (k: string) => r.snapshot.cards.find((c) => c.cardKey === k);
    expect(byKey('x')?.flavorText).toBe('Old words.');
    expect(byKey('y')?.flavorText).toBe('');
    expect(r.report.fieldConflicts.filter((f) => f.field === 'flavorText')).toEqual([]);
    expect(r.snapshot.cards.every((c) => typeof c.flavorText === 'string')).toBe(true);
    const textConflict = normalize(
      rawResponse([
        { id: 'OGN', cards: [rawCard({ id: 'a', name: 'X', flavorText: 'Old.' })] },
        { id: 'SFD', cards: [rawCard({ id: 'b', name: 'X', flavorText: 'New.' })] },
      ]),
    );
    expect(textConflict.snapshot.cards[0]?.flavorText).toBe('New.');
    expect(textConflict.report.fieldConflicts).toEqual([{ cardKey: 'x', field: 'flavorText', printingIds: ['OGN-a', 'SFD-b'] }]);
  });

  it('AC21 CARD-026/029 (0.6.6): isChampionUnit is null when cardTypeIds is empty, false for a typed non-champion', () => {
    const r = normalize(
      rawResponse([{ id: 'RAD', cards: [rawCard({ id: 'n', name: 'No Type', cardTypeIds: [], altText: 'alt', superTypeIds: ['champion'] }), rawCard({ id: 's', name: 'Spell' })] }]),
    );
    expect(r.snapshot.cards.find((c) => c.cardKey === 'no type')).toMatchObject({ isChampionUnit: null, category: 'unknown' });
    expect(r.snapshot.cards.find((c) => c.cardKey === 'spell')?.isChampionUnit).toBe(false);
    expect(r.report.nullCounts.isChampionUnit).toBe(1);
  });

  it('CARD-026: a champion card with no or two champion tags is unresolved', () => {
    const unit = (name: string, subtitle: string, tagIds: string[]) => rawCard({ name, subtitle, tagIds, cardTypeIds: ['unit'], superTypeIds: ['champion'] });
    const r = normalize(rawResponse([{ id: 'OGN', cards: [unit('Ahri', 'Fox', ['ahri']), unit('Lux', 'Light', ['lux']), rawCard({ id: 'L1', name: 'Both', cardTypeIds: ['legend'], tagIds: ['ahri', 'lux'] }), rawCard({ id: 'L2', name: 'None', cardTypeIds: ['legend'], tagIds: [] })] }]));
    expect(r.report.championTagUnresolved).toEqual(['OGN-L1', 'OGN-L2']);
    expect(r.snapshot.cards.find((c) => c.cardKey === 'both')?.championTag).toBeNull();
  });

  it('CARD-036: collector collision across cards is reported', () => {
    const raw = rawResponse([{ id: 'OGN', cards: [rawCard({ id: '010', name: 'A' }), rawCard({ id: '10', name: 'B' })] }]);
    expect(normalize(raw).report.collectorCollisions).toEqual([{ setCode: 'OGN', collectorKey: '10', cardKeys: ['a', 'b'] }]);
  });

  it('CARD-021 AC17: a new set is reported against the previous snapshot; order changes too', () => {
    const base = [
      { id: 'OGN', cards: [rawCard({ id: 'o1' })] },
      { id: 'SFD', cards: [rawCard({ id: 's1' })] },
    ];
    const prev = normalize(rawResponse(base)).snapshot;
    const next = normalize(rawResponse([...base, { id: 'LGC', longName: 'Legacy', size: 10, cards: [rawCard({ id: 'l1' })] }]), { previous: prev });
    expect(next.report.newSets).toEqual(['LGC']);
    expect(next.snapshot.sets.find((s) => s.code === 'LGC')).toEqual({ code: 'LGC', name: 'Legacy', size: 10, setOrder: 2, releaseStatus: null, printingCount: 1 });
    expect(next.report.addedPrintings).toEqual(['LGC-l1']);
    const swapped = normalize(rawResponse([base[1] as (typeof base)[0], base[0] as (typeof base)[0]]), { previous: prev });
    expect(swapped.report.setOrderChanged).toEqual(['OGN', 'SFD']);
  });

  it('CARD-066: a printing missing now is reported as removed', () => {
    const prev = normalize(rawResponse([{ id: 'OGN', cards: [rawCard({ id: 'keep' }), rawCard({ id: 'gone' })] }])).snapshot;
    const r = normalize(rawResponse([{ id: 'OGN', cards: [rawCard({ id: 'keep' })] }]), { previous: prev });
    expect(r.report.removedPrintings).toEqual(['OGN-gone']);
  });

  it('CARD-041/045: no rules → every variant unknown and counted; rules re-derive without changing catalogVersion', () => {
    const none = normalize(fixture(), { variantRules: { version: '0', rules: [] } });
    expect(none.report.variantCounts.unknown).toBe(none.snapshot.printings.length);
    expect(none.snapshot.catalogVersion).toBe(`0.3+${FIXTURE_LAST_UPDATED}`);
    const rules = parseVariantRules({ version: '9', rules: [{ id: 'X', when: { field: 'rarityId', equals: 'showcase' }, kind: 'showcase', source: 't' }] });
    const r = normalize(fixture(), { variantRules: rules });
    expect(r.snapshot.printings.find((p) => p.printingId === 'OGN-205a/298')?.variant).toEqual({ kind: 'showcase', label: 'Alt Art', evidence: 'X' });
    expect(r.snapshot.variantRulesVersion).toBe('9');
  });
});

describe('H-1412 AC11 Legend friendlyName "<champion>, <name>"', () => {
  const legend = (id: string, name: string, tagIds: string[]) => rawCard({ id, name, cardTypeIds: ['legend'], tagIds });
  const unit = (id: string, name: string, subtitle: string, tag: string) =>
    rawCard({ id, name, subtitle, cardTypeIds: ['unit'], superTypeIds: ['champion'], tagIds: [tag] });
  const { snapshot, report } = normalize(
    rawResponse([
      { id: 'OGS', cards: [legend('019/024', 'Wuju Bladesman', ['masteryi']), unit('001/024', 'Master Yi', 'Honed', 'masteryi')] },
      { id: 'RAD', cards: [legend('153/167', "Agony's Embrace", ['evelynn']), unit('010/167', 'Evelynn', 'Siren', 'evelynn')] },
      { id: 'UNL', cards: [legend('191/219', 'Wuju Master', ['masteryi']), unit('020/219', 'Master Yi', 'Meditative', 'masteryi')] },
    ]),
  );
  const card = (k: string): PlayableCard | undefined => snapshot.cards.find((c) => c.cardKey === k);

  it('AC11 H-1412: the two Master Yi Legends are two cards with friendlyName "Master Yi, <name>", keyed by the name', () => {
    expect(card('wuju bladesman')).toMatchObject({ name: 'Wuju Bladesman', friendlyName: 'Master Yi, Wuju Bladesman', riotName: 'Wuju Bladesman', subtitle: null, category: 'legend' });
    expect(card('wuju master')).toMatchObject({ name: 'Wuju Master', friendlyName: 'Master Yi, Wuju Master', riotName: 'Wuju Master', subtitle: null, category: 'legend' });
    // Champion units get no friendlyName.
    expect(snapshot.cards.filter((c) => c.category !== 'legend').every((c) => c.friendlyName === null)).toBe(true);
    expect(snapshot.printings.find((p) => p.printingId === 'OGS-019/024')?.cardKey).toBe('wuju bladesman');
  });

  it("AC11 H-1412: Agony's Embrace has friendlyName Evelynn, Agony's Embrace and cardKey agonys embrace", () => {
    expect(card('agonys embrace')).toMatchObject({ name: "Agony's Embrace", friendlyName: "Evelynn, Agony's Embrace", riotName: "Agony's Embrace", championTag: 'evelynn' });
    expect(report.legendNoChampion).toEqual([]);
  });

  it('AC11 H-1412: a Legend with no championTag has friendlyName null and is reported (legend-no-champion)', () => {
    const r = normalize(rawResponse([{ id: 'OGN', cards: [legend('L1', 'Lone Title', []), unit('U1', 'Ahri', 'Fox', 'ahri')] }]));
    expect(r.snapshot.cards.find((c) => c.cardKey === 'lone title')).toMatchObject({ name: 'Lone Title', friendlyName: null });
    expect(r.report.legendNoChampion).toEqual(['lone title']);
  });

  it('AC11 H-1412: a Legend whose champion units show two different names has friendlyName null and is reported', () => {
    // Karma tagged vi (OGN-235/298 in the live payload): the vi units disagree, so there is no champion name.
    const r = normalize(
      rawResponse([{ id: 'OGN', cards: [unit('U1', 'Vi', 'Destructive', 'vi'), unit('U2', 'Karma', 'Channeler', 'vi'), legend('L1', 'Piltover Enforcer', ['vi'])] }]),
    );
    expect(r.snapshot.cards.find((c) => c.cardKey === 'piltover enforcer')).toMatchObject({ name: 'Piltover Enforcer', friendlyName: null });
    expect(r.report.legendNoChampion).toEqual(['piltover enforcer']);
  });

  it("CARD-032 H-1412: a Legend's friendlyName that gives another card's name key fails ingestion, naming both", () => {
    const raw = rawResponse([
      { id: 'OGN', cards: [unit('U1', 'Ahri', 'Fox', 'ahri'), legend('L1', 'Nine-Tailed Fox', ['ahri']), rawCard({ id: 'S1', name: 'Ahri Ninetailed Fox' })] },
    ]);
    expect(() => normalize(raw)).toThrow(IngestionError);
    expect(() => normalize(raw)).toThrow(/CARD-032.*Ahri Ninetailed Fox.*Ahri, Nine-Tailed Fox.*ahri ninetailed fox/u);
  });
});
