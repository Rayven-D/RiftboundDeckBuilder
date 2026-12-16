import { describe, expect, it } from 'vitest';
import { CardIndex, parsePublicCode } from '../src/domain/lookup.ts';
import { fixture, normalize, rawCard, rawResponse } from './helpers.ts';

describe('CARD-036 lookupPrinting (live-shape fixture)', () => {
  const index = new CardIndex(normalize(fixture()).snapshot);

  it.each([
    ['OGN', '205/298'],
    ['ogn', '205'],
    ['OGN', ' 0205'],
  ])('(%j, %j) → found, no-suffix printing first', (set, num) => {
    expect(index.lookupPrinting(set, num)).toEqual({ status: 'found', cardKey: 'yasuo windrider', printingIds: ['OGN-205/298', 'OGN-205a/298'] });
  });

  it('CARD-036/043: a suffix narrows the printings; the cardKey is unchanged', () => {
    expect(index.lookupPublicCode('OGN-205a/298')).toEqual({ status: 'found', cardKey: 'yasuo windrider', printingIds: ['OGN-205a/298', 'OGN-205/298'] });
    expect(index.lookupPublicCode('OGN-310*/298')).toEqual({ status: 'found', cardKey: 'the boss', printingIds: ['OGN-310*/298', 'OGN-310/298'] });
  });

  it('unknown suffix → found with variant-not-found note', () => {
    expect(index.lookupPublicCode('OGN-205s/298')).toEqual({ status: 'found', cardKey: 'yasuo windrider', printingIds: ['OGN-205/298', 'OGN-205a/298'], note: 'variant-not-found' });
  });

  it('AC6: special alt by fields, by zeros/case and by public code', () => {
    const found = { status: 'found', cardKey: 'kaisa survivor', printingIds: ['VEN-SP1/006'] };
    expect(index.lookupPrinting('VEN', 'SP1/006')).toEqual(found);
    expect(index.lookupPrinting('ven', 'sp1/6')).toEqual(found);
    expect(index.lookupPublicCode('VEN-SP1/006')).toEqual(found);
  });

  it('AC9/AC10: prefixed form (tokens, runes) by public code', () => {
    expect(index.lookupPublicCode('SFD-T01')).toEqual({ status: 'found', cardKey: 'mech', printingIds: ['SFD-T01'] });
    expect(index.lookupPublicCode('RAD-R02a')).toEqual({ status: 'found', cardKey: 'calm rune', printingIds: ['RAD-R02a', 'RAD-R02'] });
    expect(index.lookupPrinting('RAD', 'r2')).toEqual({ status: 'found', cardKey: 'calm rune', printingIds: ['RAD-R02', 'RAD-R02a'] });
  });

  it('TTS token drops the trailing art number', () => {
    expect(parsePublicCode('OGN-205-1')).toEqual({ setCode: 'OGN', collectorNumber: '205' });
    expect(index.lookupPublicCode('OGN-205-1')).toMatchObject({ status: 'found', cardKey: 'yasuo windrider' });
    expect(parsePublicCode('RAD-SP2/005')).toEqual({ setCode: 'RAD', collectorNumber: 'SP2/005' });
  });

  it('missing number → not-found', () => {
    expect(index.lookupPublicCode('OGN-999/298')).toEqual({ status: 'not-found' });
    expect(index.lookupPublicCode('nonsense')).toEqual({ status: 'not-found' });
  });

  it('ambiguous when numbers collide across cards', () => {
    const i = new CardIndex(normalize(rawResponse([{ id: 'OGN', cards: [rawCard({ id: '1', name: 'A' }), rawCard({ id: '001', name: 'B' })] }])).snapshot);
    expect(i.lookupPrinting('OGN', '1')).toEqual({ status: 'ambiguous', cardKeys: ['a', 'b'] });
  });
});

describe('CARD-034 article step (SPEC-001 0.5 AC17: unchanged rules)', () => {
  const idx = (...names: string[]) =>
    new CardIndex(normalize(rawResponse([{ id: 'OGN', cards: names.map((n, i) => rawCard({ id: String(i + 1), name: n })) }])).snapshot);
  it('AC17 CARD-034: Dreaming Tree finds The Dreaming Tree; the reverse too', () => {
    expect(idx('The Dreaming Tree').findCard('Dreaming Tree')?.cardKey).toBe('the dreaming tree');
    expect(idx('Dreaming Tree').findCard('The Dreaming Tree')?.cardKey).toBe('dreaming tree');
  });
  it('AC17 CARD-033/034: exact wins, partial name is no article match, absent is not-found', () => {
    expect(idx('The Mirror', 'Mirror').findCard('The Mirror')?.cardKey).toBe('the mirror');
    expect(idx('Echo, Twice').lookupName('Echo')).toEqual({ status: 'not-found' });
    expect(idx('The Echo', 'Echo, Twice').findCard('Echo')?.cardKey).toBe('the echo');
  });
  it('AC17 CARD-034: article ambiguity, A Pit and The Pit → ambiguous for Pit, exact for each', () => {
    const i = idx('A Pit', 'The Pit');
    expect(i.lookupName('Pit')).toEqual({ status: 'ambiguous', cardKeys: ['a pit', 'the pit'] });
    expect(i.findCard('Pit')).toBeUndefined();
    expect(i.findCard('The Pit')?.cardKey).toBe('the pit');
    expect(i.findCard('A Pit')?.cardKey).toBe('a pit');
  });
  it('AC17 CARD-034: article ambiguity, A Pit and Pit, asked for The Pit → ambiguous', () => {
    expect(idx('A Pit', 'Pit').lookupName('The Pit')).toEqual({ status: 'ambiguous', cardKeys: ['a pit', 'pit'] });
  });
});

describe('CARD-033 / CARD-039 name lookup (live-shape fixture)', () => {
  const index = new CardIndex(normalize(fixture()).snapshot);
  it('CARD-031: nameKey is for lookups only; the card keeps its canonical name for display', () => {
    const found = index.lookupName('KAI’SA,   survivor');
    expect(found).toMatchObject({ status: 'found', card: { cardKey: 'kaisa survivor', name: "Kai'Sa, Survivor" } });
    // No card's display name is its lookup key.
    expect(index.snapshot.cards.filter((c) => c.name === c.cardKey)).toEqual([]);
    expect(index.findCard('the dreaming tree')?.name).toBe('The Dreaming Tree');
  });

  it('CARD-033: lookup by key or name, display by canonical name', () => {
    expect(index.findCard('kaisa survivor')?.name).toBe("Kai'Sa, Survivor");
    expect(index.findCard('Kai’Sa, Survivor')?.cardKey).toBe('kaisa survivor');
  });
  it('AC7: a partial name is not found (fuzzy matching is SPEC-003\'s job)', () => {
    expect(index.lookupName("Kai'Sa")).toEqual({ status: 'not-found' });
    expect(index.findCard('Survivor')).toBeUndefined();
  });
  it('AC17 CARD-034: Dreaming Tree finds The Dreaming Tree (OGN-292/298)', () => {
    expect(index.lookupName('Dreaming Tree')).toMatchObject({ status: 'found', method: 'article', card: { cardKey: 'the dreaming tree' } });
  });
  it('AC11 CARD-039: a Legend by "<champion>, <Legend name>"', () => {
    expect(index.lookupName("Kai'Sa, Daughter of the Void")).toMatchObject({ status: 'found', method: 'legend', card: { cardKey: 'daughter of the void', name: 'Daughter of the Void', friendlyName: "Kai'Sa, Daughter of the Void" } });
    expect(index.findCard('Riven, The Exile')?.cardKey).toBe('the exile');
    // looseKey drops a leading article only (CARD-034), so "Riven, Exile" is not an alias.
    expect(index.findCard('Riven, Exile')).toBeUndefined();
    expect(index.findCard('Daughter of the Void')?.cardKey).toBe('daughter of the void');
    // The Boss (Sett) has no Sett unit in the fixture: no alias.
    expect(index.findCard('Sett, The Boss')).toBeUndefined();
  });
  it('CARD-039: two Legends of one champion with the same alias → ambiguous; units that disagree → no alias', () => {
    const legend = (id: string, name: string, tag: string) => rawCard({ id, name, cardTypeIds: ['legend'], tagIds: [tag] });
    const unit = (id: string, name: string, subtitle: string, tag: string) => rawCard({ id, name, subtitle, cardTypeIds: ['unit'], superTypeIds: ['champion'], tagIds: [tag] });
    const snap = normalize(rawResponse([
      { id: 'OGN', cards: [unit('1', 'Ahri', 'Fox', 'ahri'), legend('2', 'Nine-Tailed Fox', 'ahri')] },
      { id: 'SFD', cards: [legend('3', 'The Nine-Tailed Fox', 'ahri'), unit('4', 'Vi', 'Brawler', 'vi'), unit('5', 'Karma', 'Channeler', 'vi'), legend('6', 'Piltover Enforcer', 'vi')] },
    ])).snapshot;
    const i = new CardIndex(snap);
    expect(i.lookupName('Ahri, Nine-Tailed Fox')).toEqual({ status: 'found', card: expect.objectContaining({ cardKey: 'ninetailed fox' }), method: 'legend' });
    expect(i.lookupName('Ahri, The Nine-Tailed Fox')).toMatchObject({ status: 'found', card: { cardKey: 'the ninetailed fox' } });
    expect(i.lookupName('Vi, Piltover Enforcer')).toEqual({ status: 'not-found' });
  });
});
