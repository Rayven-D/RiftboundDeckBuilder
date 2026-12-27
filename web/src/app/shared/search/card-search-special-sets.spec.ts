/**
 * SPEC-014 0.8.3 SEARCH-015, SEARCH-027, SEARCH-030, AC 26 (H-1769 part B): the special sets of SPEC-001 CARD-093 in the
 * number search, the Set filter and the Variant filter. Invented stand-in list on the committed card data.
 */
import { withStandIns } from '../cards/stand-ins';
import { REAL, RUNE, listDoc } from '../cards/testing/stand-in-fixtures';
import { type CardFilters, type CardSearchInput, type SearchItem, catalogItems, emptyFilters, printingItems, searchCards } from './card-search';

const VIEW = withStandIns(REAL, listDoc()).view;
const entry = (id: string): SearchItem => ({ id: `p:${id}`, card: VIEW.cards[VIEW.printings[id].cardKey], printings: [VIEW.printings[id]] });
const [T1A, T1S, KDA] = ['T1A-001/005', 'T1S-001/005', 'KDA-001*/005'];
const INPUT: CardSearchInput = { host: 'collection', items: [RUNE, T1A, T1S, KDA].map(entry), sets: VIEW.sets, banStatus: null };
const run = (text = '', f: Partial<CardFilters> = {}) => searchCards(INPUT, { ...emptyFilters(), ...f, text });
const labels = (id: string) => run().groups.find((g) => g.id === id)?.options.map((o) => o.label);
const value = (id: string, label: string) => run().groups.find((g) => g.id === id)!.options.find((o) => o.label === label)!.value;

describe('SPEC-014 0.8.3 AC 26: special sets in search (H-1769)', () => {
  it('SEARCH-015 / AC 26: "KDA-001" finds only KDA-001*/005; "T1S 001/005" finds T1S-001/005 and not T1A-001/005', () => {
    expect(run('KDA-001').results).toEqual([`p:${KDA}`]);
    expect(run('T1S 001/005').results).toEqual([`p:${T1S}`]);
    expect(run('t1a-001').results).toEqual([`p:${T1A}`]);
  });

  it('SEARCH-027 / AC 26: the Set filter lists the owned special sets after the Riot sets, in their order, and no Secret Garden', () => {
    expect(labels('set')).toEqual(['Origins (OGN)', 'T1 Player Bundle (T1A)', 'T1 Signature Edition (T1S)', 'K/DA Couture (KDA)']);
    expect(run('', { set: ['T1S'] }).results).toEqual([`p:${T1S}`]);
  });

  it('SEARCH-030 / AC 26: the Variant filter offers Base and Showcase; Showcase leaves the special-set entries', () => {
    expect(labels('variant')).toEqual(['Base', 'Showcase']);
    expect(run('', { variant: [value('variant', 'Showcase')] }).results).toEqual([`p:${T1A}`, `p:${T1S}`, `p:${KDA}`]);
  });

  it('SEARCH-030: the Variant options are in VariantKind order whatever the entries’ order: Ultimate, Showcase, then Promo', () => {
    // No Riot printing in the card data has the kind `ultimate` yet, so one is given it here.
    const ultimate = entry('RAD-184/167');
    const items = [entry('OGN-276a/298'), entry(KDA), { ...ultimate, printings: ultimate.printings.map((p) => ({ ...p, variant: { ...p.variant, kind: 'ultimate' as const } })) }, entry('OGN-299/298'), entry(RUNE)];
    const variant = searchCards({ ...INPUT, items }, { ...emptyFilters(), text: '' }).groups.find((g) => g.id === 'variant')!;
    expect(variant.options.map((o) => o.label)).toEqual(['Base', 'Overnumbered', 'Ultimate', 'Showcase', 'Promo']);
  });

  it('CARD-093, SEARCH-027: Riot sets keep their order (newest first) and labels with the list', () => {
    const setLabels = (catalog: typeof REAL) => searchCards({ host: 'collection-add', items: printingItems(catalog), sets: catalog.sets, banStatus: null }, { ...emptyFilters(), text: '' }).groups.find((g) => g.id === 'set')!.options.map((o) => o.label);
    const without = setLabels(REAL);
    expect(setLabels(VIEW).slice(0, without.length)).toEqual(without);
    expect(setLabels(VIEW).slice(without.length)).toEqual(['Secret Garden (SGN)', 'T1 Player Bundle (T1A)', 'T1 Signature Edition (T1S)', 'K/DA Couture (KDA)']);
  });

  it('CARD-080, CARD-090, CARD-091: a live stand-in is offered in search; a gone or switched-off one is not', () => {
    const find = (catalog: typeof REAL) => searchCards({ host: 'collection-add', items: printingItems(catalog), sets: catalog.sets, banStatus: null }, { ...emptyFilters(), text: 'KDA-001' }).results;
    const s = listDoc().s;
    expect(find(VIEW)).toEqual([KDA]);
    expect(find(withStandIns(REAL, listDoc({ s: { ...s, [KDA]: { ...s[KDA], gone: true } } })).view)).toEqual([]);
    expect(find(withStandIns(REAL, listDoc({ enabled: false })).view)).toEqual([]);
    expect(catalogItems(VIEW, 'deck-editor')).toHaveLength(catalogItems(REAL, 'deck-editor').length); // card-level hosts: the same cards
  });
});
