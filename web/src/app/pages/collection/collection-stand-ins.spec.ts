/**
 * SPEC-007 0.50 COLL-135 (m), COLL-140, COLL-143, ACs 107 and 108, SPEC-001 CARD-086 (H-1764, H-1769 part B): stand-ins on
 * the rendered Collection page, with prices off. Invented stand-in list on the committed card data.
 */
import { TestBed } from '@angular/core/testing';
import type { CollectionCatalogView } from '../../core/decks/types';
import { PRICE_READER } from '../../core/prices/price-notice';
import { StandInPrices } from '../../core/prices/stand-in-prices';
import { withStandIns } from '../../shared/cards/stand-ins';
import { APHELIOS, ENTRIES, FURY, JARVAN, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../../shared/cards/testing/stand-in-fixtures';
import { baseEntryId, buildCollectionView, otherMarkTile, searchItems, tagTargetOf } from '../../shared/collection/collection-view';
import { copyKeyOf } from '../../shared/collection/places-view';
import { type CardSearchInput, emptyFilters, searchCards } from '../../shared/search/card-search';
import type { CollectionCard, StoredTags, StoredWishlist } from '../../shared/storage/records';
import { P, clearOverlays, markPage } from './testing/mark-page';

const VIEW = withStandIns(REAL, listDoc()).view;
const LABEL = 'Stand-in picture. This printing may look different.';
const [SGN, T1S, KDA, FIELD, B, C] = ['SGN-001/003', 'T1S-001/005', 'KDA-001*/005', 'OGN-276a/298', 'OGN-007b/298', 'UNL-R01c'];

/** The page with one Ion Arc and these copies: printing id to its count and marks. */
async function open(copies: Record<string, { n: number; marks?: { f?: number; p?: number; fp?: number } }>) {
  const cards: Record<string, CollectionCard> = {};
  const catalog: { cards: typeof VIEW.cards; printings: typeof VIEW.printings } = { cards: {}, printings: {} };
  for (const [id, { n, marks }] of Object.entries(copies)) {
    const { cardKey } = VIEW.printings[id];
    const c = (cards[cardKey] ??= { quantity: 0, byPrinting: {} });
    c.quantity += n;
    c.byPrinting[id] = n;
    if (marks) (c.marks ??= {})[id] = marks;
    catalog.cards[cardKey] = VIEW.cards[cardKey];
    for (const x of VIEW.cards[cardKey].printingIds) catalog.printings[x] = VIEW.printings[x];
  }
  const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } }, cards, catalog, signedIn: { showPrices: false } });
  const tile = (id: string) => t.page().querySelector<HTMLElement>(`[data-entry="${id}"]`)!;
  return { ...t, tile, chip: (id: string) => tile(id).querySelector('.ribbon')?.textContent?.trim() ?? null };
}

afterEach(() => {
  clearOverlays();
  vi.restoreAllMocks();
});

describe('CollectionPage: special-set stand-ins (H-1769, AC 107)', () => {
  it('COLL-135 (m), COLL-140 / AC 107: the tiles read SGN, T1S, T1S, KDA in that order; names hold the set; no dialog has a Foil or Promo row', async () => {
    const t = await open({ [KDA]: { n: 1 }, [T1S]: { n: 2, marks: { f: 1 } }, [SGN]: { n: 1 } });
    const ids = [`p:${SGN}`, `p:${T1S}`, `p:${T1S}~f`, `p:${KDA}`];
    expect(t.tiles().filter((id) => id !== `p:${P}`)).toEqual(ids); // Ion Arc is in no known set here, so it is last
    expect(ids.map(t.chip)).toEqual(['SGN', 'T1S', 'T1S', 'KDA']);
    expect(t.tile(`p:${SGN}`).getAttribute('aria-label')).toContain('Secret Garden');
    expect(t.tile(`p:${T1S}~f`).getAttribute('aria-label')).toContain('T1 Signature Edition, foil');
    expect(t.tile(`p:${T1S}`).getAttribute('aria-label')).not.toContain('foil');
    for (const id of ids) {
      await t.open(id);
      expect([t.reads('foil'), t.reads('promo')], id).toEqual([null, null]);
      expect(t.heading().includes('Foil'), id).toBe(id.endsWith('~f'));
      expect(t.heading(), id).toContain('1 copy');
      expect(t.q('.stand-in-note')!.textContent, id).toContain(LABEL);
      await t.close();
    }
  });

  it('COLL-135 (m), COLL-143 (b) / AC 107: a promo-marked copy keeps the chip SGN and has the Promo row "1 of 1", no Foil row', async () => {
    const t = await open({ [SGN]: { n: 1, marks: { p: 1 } } });
    expect(t.chip(`p:${SGN}~p`)).toBe('SGN');
    await t.open(`p:${SGN}~p`);
    expect(t.heading()).toContain('SGN-001/003 Secret Garden Promo');
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '1 of 1']);
  });

  it('COLL-135 (m), COLL-143 (b): a copy marked both foil and promo keeps the chip T1S, reads "Promo foil" and has only the Promo row', async () => {
    const t = await open({ [T1S]: { n: 1, marks: { fp: 1 } } });
    expect(t.chip(`p:${T1S}~fp`)).toBe('T1S');
    await t.open(`p:${T1S}~fp`);
    expect(t.heading()).toContain('T1 Signature Edition Promo foil');
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '1 of 1']);
  });
});

/** One card of a catalog with all its printings and these ids beside them. */
const only = (view: CollectionCatalogView, cardKey: string, ...ids: string[]) => ({
  cards: { [cardKey]: view.cards[cardKey] },
  printings: Object.fromEntries([...view.cards[cardKey].printingIds, ...ids].map((id) => [id, view.printings[id]])),
});

describe('CollectionPage: Riot adds a printing under another id, or reuses a stand-in’s id (H-1764)', () => {
  it('CARD-088 / AC 32: 2 copies under SFD-R01 and 1 under Riot’s SFD-R01/221: the add search says "You own 3"', async () => {
    const view = withStandIns(catalogWith({ ...riotPrinting('SFD-R01/221', FURY, RUNE), collectorNumber: 'R01' }), listDoc()).view;
    const t = await markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [FURY]: { quantity: 3, byPrinting: { [R01]: 2, 'SFD-R01/221': 1 } } },
      catalog: only(view, FURY, R01),
    });
    t.page().querySelector<HTMLElement>('app-page-fab button')!.click();
    await t.settle();
    document.querySelector<HTMLElement>('app-add-menu [data-action="search"]')!.click();
    const owned = (id: string) => document.querySelector(`app-collection-add-dialog li.result[data-printing="${id}"] .owned`)?.textContent?.trim();
    await vi.waitFor(async () => {
      await t.settle();
      expect(owned('SFD-R01/221')).toBe('You own 3');
    });
    expect(owned(P)).toBe('You own 1');
    expect(owned(RUNE)).toBeUndefined();
  });

  it('CARD-087 (d), PRICE-130, PRICE-065: Riot gave Aphelios’s id to Jarvan IV: the Aphelios copy has its own price, not Jarvan IV’s', async () => {
    const id = 'RAD-179*/167';
    const view = withStandIns(catalogWith(riotPrinting(id, JARVAN, 'RAD-176/167')), listDoc()).view;
    const doc = {
      schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, currency: 'USD',
      buildAt: '2026-12-14T20:06:31+0000', syncedAt: '2026-12-14T21:00:00.000Z',
      p: { [P]: { id: 900012, n: 0.4 }, [id]: { id: 900099, n: 99 }, [`${id}!${APHELIOS}`]: { id: 900037, f: 5 } },
      stats: { linked: 3, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
    };
    const t = await markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [APHELIOS]: { quantity: 1, byPrinting: { [id]: 1 } } },
      catalog: only(view, APHELIOS, id),
      url: '/collection?sort=price-asc',
      signedIn: { showPrices: true },
      providers: [{ provide: PRICE_READER, useValue: async () => doc }],
    });
    expect(t.page().textContent).toContain('$5.00');
    expect(t.page().textContent).toContain('$5.40'); // the place's total, with Ion Arc
    expect(t.page().textContent).not.toContain('$99');
  });
});

describe('CollectionPage: the stand-in label (H-1810, COLL-145)', () => {
  it.each([
    ['listed', {}, true],
    ['gone', { s: { [R01]: { ...ENTRIES[R01], gone: true as const } } }, true],
    ['the list off', { enabled: false }, false],
  ])('COLL-145, CARD-086 / AC 110 (%s): the chip, the name and the sentence directly under the picture; Select keeps the chip and names it', async (_what, over, has) => {
    const t = await markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [FURY]: { quantity: 2, byPrinting: { [R01]: 2 } } },
      catalog: only(withStandIns(REAL, listDoc(over)).view, FURY, R01),
    });
    const tile = () => t.page().querySelector<HTMLElement>(`[data-entry="p:${R01}"]`)!;
    const chip = () => tile().querySelector('app-stand-in-chip')?.textContent?.trim() ?? null;
    const label = has ? 'SFD-R01, stand-in picture' : 'OGN-007/298';
    expect(chip()).toBe(has ? 'Stand-in' : null);
    expect(tile().getAttribute('aria-label')).toBe(`Fury Rune, ${label}, 2 copies`);
    expect(t.page().querySelector(`[data-entry="p:${P}"] app-stand-in-chip`)).toBeNull();
    await t.open(`p:${R01}`);
    expect(t.q('.art-frame + .stand-in-note')?.textContent ?? null).toBe(has ? LABEL : null);
    expect(t.q('.stand-in-note') !== null).toBe(has);
    await t.close();
    t.page().querySelector<HTMLElement>('button.select-button')!.click();
    await t.settle();
    expect(chip()).toBe(has ? 'Stand-in' : null);
    expect(tile().getAttribute('aria-label')).toBe(`Select Fury Rune, ${label}`);
  });
});

describe('The label on a page changes nothing else (H-1815, CARD-086 (e))', () => {
  /** The same catalog with `standIn` taken off every printing: the same data, no label. */
  const plain = (v: CollectionCatalogView): CollectionCatalogView => ({
    ...v,
    printings: Object.fromEntries(Object.entries(v.printings).map(([id, p]) => [id, { ...p, standIn: undefined }])),
  });
  const PRICES = {
    schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, currency: 'USD',
    buildAt: '2026-12-14T20:06:31+0000', syncedAt: '2026-12-14T21:00:00.000Z',
    p: { [RUNE]: { id: 900007, n: 0.25 }, [R01]: { id: 900033, n: 0.3 }, [P]: { id: 900012, n: 0.4 }, [B]: { id: 900035, f: 5 } },
    stats: { linked: 4, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
  };
  const OWNED = { quantity: 5, byPrinting: { [R01]: 2, [B]: 1, [RUNE]: 2 } };
  const at = '2026-12-25T10:00:00.000Z';
  const WISHES: StoredWishlist = {
    schemaVersion: 1,
    updatedAt: at,
    entries: [R01, RUNE].map((printingId, i) => ({ id: `w_00000${i}`, cardKey: FURY, printingId, anyPrinting: false, want: 2, fromDecks: {}, createdAt: at, updatedAt: at })),
  };
  const start = (view: CollectionCatalogView, url: string) =>
    markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [FURY]: structuredClone(OWNED) },
      catalog: only(view, FURY, R01, B),
      wishlist: structuredClone(WISHES),
      url,
      signedIn: { showPrices: true },
      providers: [{ provide: PRICE_READER, useValue: async () => PRICES }],
    });
  const names = (page: HTMLElement) => [...page.querySelectorAll('button.tile')].map((b) => b.getAttribute('aria-label')!);
  async function recordsAsStored(t: Awaited<ReturnType<typeof start>>) {
    expect((await t.stores.raw.collection.load())!.cards).toEqual({ 'ion arc': { quantity: 1, byPrinting: { [P]: 1 } }, [FURY]: OWNED });
    expect(await t.stores.raw.wishlist.load()).toEqual(WISHES);
  }

  it('CARD-086 (e) / AC 37: Collection in a price sort: the same order, price chips, count line and names (but for the label) with and without it; the stored records stay as they were', async () => {
    const seen = [];
    for (const view of [VIEW, plain(VIEW)]) {
      clearOverlays();
      TestBed.resetTestingModule();
      const t = await start(view, '/collection?sort=price-asc');
      const chips = [...t.page().querySelectorAll('app-collection-tile')].map((x) => x.querySelector('app-price-chip')!.textContent!.trim());
      seen.push({ order: t.tiles(), chips, count: t.page().querySelector('#count-line')!.textContent, names: names(t.page()) });
      expect(t.page().querySelectorAll('app-stand-in-chip')).toHaveLength(view === VIEW ? 2 : 0);
      await t.open(`p:${R01}`);
      expect(t.q('.stand-in-note') !== null).toBe(view === VIEW);
      await t.close();
      await recordsAsStored(t);
    }
    const [labelled, without] = seen;
    expect(labelled.order).toEqual([`p:${RUNE}`, `p:${R01}`, `p:${P}`, `p:${B}`]);
    expect(labelled.chips.map((x) => x.match(/\$[\d.]+/)?.[0])).toEqual(['$0.25', '$0.30', '$0.40', '$5.00']);
    expect({ ...labelled, names: labelled.names.map((n) => n.replace(', stand-in picture', '')) }).toEqual(without);
  });

  it('CARD-086 (e) / AC 37: Wishlist: the same tiles with and without the label; the stored records stay as they were', async () => {
    const seen: string[][] = [];
    for (const view of [VIEW, plain(VIEW)]) {
      clearOverlays();
      TestBed.resetTestingModule();
      const t = await start(view, '/wishlist');
      seen.push(names(t.page()));
      expect(t.page().querySelectorAll('app-stand-in-chip')).toHaveLength(view === VIEW ? 1 : 0);
      t.page().querySelector<HTMLElement>('button.tile')!.click();
      await t.settle();
      await recordsAsStored(t);
    }
    expect(seen[0]).toHaveLength(2);
    expect(seen[0].map((n) => n.replace(', stand-in picture', ''))).toEqual(seen[1]);
  });
});

describe('CollectionPage: the price of an owned stand-in (PRICE-144, SPEC-021 AC 41)', () => {
  const NONE = { text: 'No Price Info', link: null };
  it.each([
    ['listed', {}, {}, true, { text: '$0.10', link: 'https://www.tcgplayer.com/product/900033' }],
    ['gone', { gone: true as const }, {}, true, NONE],
    ['the stand-in list off', {}, { enabled: false }, true, NONE],
    ['the price switch off', {}, {}, false, null],
    ['the price document off', {}, {}, true, null],
  ])('SPEC-021 AC 41: %s: the chip and link in SFD-R01’s card details; the copy is still there', async (what, entry, list, showPrices, chip) => {
    const { view, prices } = withStandIns(REAL, listDoc({ s: { [R01]: { ...ENTRIES[R01], n: 0.1, ...entry } }, ...list }));
    const doc = {
      schemaVersion: 1, enabled: what !== 'the price document off', source: 'tcgcsv', categoryId: 89, currency: 'USD',
      buildAt: '2026-12-14T20:06:31+0000', syncedAt: '2026-12-14T21:00:00.000Z',
      p: { [P]: { id: 900012, n: 0.4 } },
      stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
    };
    const t = await markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [FURY]: { quantity: 1, byPrinting: { [R01]: 1 } } },
      catalog: only(view, FURY, R01),
      signedIn: { showPrices },
      providers: [{ provide: PRICE_READER, useValue: async () => doc }],
    });
    TestBed.inject(StandInPrices).map.set(prices); // as the app does when it builds the catalog
    await t.settle();
    await t.open(`p:${R01}`);
    expect(t.heading()).toContain('1 copy');
    const el = t.q('app-card-price app-price-chip');
    const shown = el && { text: el.querySelector('a, .chip')!.textContent!.replace('open_in_new', '').trim(), link: el.querySelector('a')?.getAttribute('href') ?? null };
    expect(shown).toEqual(chip);
    if (what === 'listed') expect(t.page().textContent).toContain('$0.50'); // the place's total, with Ion Arc
  });
});

describe('CollectionPage: the Foil row of a stand-in with prices on (COLL-140 (1))', () => {
  it.each([
    [{ f: 5 }, null],
    [{ n: 0.3, f: 5 }, '0 of 1'],
  ])('COLL-140 / AC 96: a stand-in whose entry has the prices %o: Foil row %s', async (price, foil) => {
    const { n: _n, f: _f, ...entry } = ENTRIES[C];
    void _n;
    void _f;
    const { view, prices } = withStandIns(REAL, listDoc({ s: { [C]: { ...entry, ...price } } }));
    const t = await markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [FURY]: { quantity: 1, byPrinting: { [C]: 1 } } },
      catalog: only(view, FURY, C),
      signedIn: { showPrices: true },
    });
    TestBed.inject(StandInPrices).map.set(prices);
    await t.settle();
    await t.open(`p:${C}`);
    expect(t.heading()).toContain('1 copy');
    expect(t.reads('foil')).toBe(foil);
  });
});

describe('CollectionPage: promo stand-ins (H-1769, AC 108)', () => {
  it('COLL-135 (m) (7), CARD-086 / AC 108: an unmarked promo battlefield: chip PROMO, the label, no Foil or Promo row', async () => {
    const t = await open({ [FIELD]: { n: 1 } });
    expect(t.chip(`p:${FIELD}`)).toBe('PROMO');
    expect(t.tile(`p:${FIELD}`).querySelector('img')!.getAttribute('src')).toBe(REAL.printings['OGN-276/298'].art.thumbnailUrl);
    await t.open(`p:${FIELD}`);
    expect(t.q('.stand-in-note')!.textContent).toContain(LABEL);
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, null]);
  });

  it('COLL-143 (b) / AC 108: with a copy marked promo the Promo row shows "1 of 1"', async () => {
    const t = await open({ [FIELD]: { n: 1, marks: { p: 1 } } });
    await t.open(`p:${FIELD}~p`);
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '1 of 1']);
  });

  it('COLL-140 (2) / AC 108: prices off: no Foil row for suffix B, one for suffix C; a Riot printing has no stand-in label', async () => {
    const t = await open({ [B]: { n: 1 }, [C]: { n: 1 } });
    await t.open(`p:${B}`);
    expect(t.reads('foil')).toBeNull();
    await t.close();
    await t.open(`p:${C}`);
    expect(t.reads('foil')).toBe('0 of 1');
    await t.close();
    await t.open(`p:${P}`);
    expect(t.q('.stand-in-note')).toBeNull();
  });
});

describe('CollectionPage: two owned cards under one stored id (CARD-087 (d))', () => {
  const id = 'RAD-179*/167'; // Riot gave it to Jarvan IV; the Aphelios copies were stored while it was a stand-in
  const [J, A] = [`p:${id}`, `p:${id}|${APHELIOS}`];
  const VIEW_J = withStandIns(catalogWith(riotPrinting(id, JARVAN, 'RAD-176/167')), listDoc()).view;
  const both = { cards: {} as typeof VIEW.cards, printings: {} as typeof VIEW.printings };
  for (const k of [JARVAN, APHELIOS]) {
    both.cards[k] = VIEW_J.cards[k];
    for (const x of [...VIEW_J.cards[k].printingIds, id, `${id}!${APHELIOS}`]) both.printings[x] = VIEW_J.printings[x];
  }
  const doc = {
    schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, currency: 'USD',
    buildAt: '2026-12-14T20:06:31+0000', syncedAt: '2026-12-14T21:00:00.000Z',
    p: { [P]: { id: 900012, n: 0.4 }, [id]: { id: 900099, f: 99 }, [`${id}!${APHELIOS}`]: { id: 900037, f: 5 } },
    stats: { linked: 3, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
  };
  const bothOwned = (aphelios: CollectionCard = { quantity: 2, byPrinting: { [id]: 2 } }) =>
    markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [JARVAN]: { quantity: 3, byPrinting: { [id]: 3 } }, [APHELIOS]: aphelios },
      catalog: both,
      url: '/collection?sort=price-asc',
      signedIn: { showPrices: true },
      providers: [{ provide: PRICE_READER, useValue: async () => doc }],
    });
  const title = (t: Awaited<ReturnType<typeof bothOwned>>) => t.q('#card-dialog-title')!.textContent!;

  it('CARD-087 (d), COLL-001 / AC 109: each card has its own tile, price and details; every other tile id is as before', async () => {
    const t = await bothOwned();
    expect(t.tiles().sort()).toEqual([`p:${P}`, J, A].sort());
    const text = (entry: string) => t.page().querySelector(`[data-entry="${entry}"]`)!.closest('app-collection-tile')!.textContent!;
    expect(text(J)).toContain('$99');
    expect(text(A)).toContain('$5');
    expect(text(A)).not.toContain('$99');
    await t.open(A);
    expect(title(t)).toContain('Aphelios');
    expect(t.heading()).toContain('2 copies');
    expect(t.q('app-card-price')!.textContent).toMatch(/\$5(?!\d)/); // its own price, not the $99 of the card that has the id now
    await t.close();
    await t.open(J);
    expect(title(t)).toContain('Exemplar of Demacia');
    expect(t.q('app-card-price')!.textContent).toContain('$99');
    expect(t.heading()).toContain('3 copies');
  });

  it.each([
    [A, { [JARVAN]: { [id]: 3 }, [APHELIOS]: undefined }],
    [J, { [JARVAN]: undefined, [APHELIOS]: { [id]: 2 } }],
  ])('CARD-087 (d), COLL-118: selecting only the tile %s and deleting removes only that card’s copies', async (entry, left) => {
    const t = await bothOwned();
    t.page().querySelector<HTMLElement>('button.select-button')!.click();
    await t.settle();
    await t.open(entry); // in Select mode a press picks the tile
    [...t.page().querySelectorAll<HTMLElement>('.selection-actions button.danger')].at(-1)!.click();
    await t.settle();
    document.querySelector<HTMLElement>('app-confirm-dialog .confirm')!.click();
    await t.settle();
    const { cards } = (await t.stores.collection.load())!;
    expect({ [JARVAN]: cards[JARVAN]?.byPrinting, [APHELIOS]: cards[APHELIOS]?.byPrinting }).toEqual(left);
    expect(cards['ion arc'].byPrinting).toEqual({ [P]: 1 });
  });

  it('CARD-087 (d), COLL-137 / AC 109: a foil tile keeps its own card, and its stored key and tag target stay the raw id', async () => {
    const t = await bothOwned({ quantity: 2, byPrinting: { [id]: 2 }, marks: { [id]: { f: 1 } } });
    expect(t.tiles().sort()).toEqual([`p:${P}`, J, A, `${A}~f`].sort());
    await t.open(`${A}~f`);
    expect(title(t)).toContain('Aphelios');
    for (const x of [J, A, `${A}~f`, `${A}~fp`]) expect([copyKeyOf(x), tagTargetOf(x)], x).toEqual([id, `p:${id}`]);
    expect([baseEntryId(`${A}~f`), otherMarkTile(`${A}~f`, 'foil')]).toEqual([A, A]);
    expect([copyKeyOf(`u:${APHELIOS}`), tagTargetOf(`u:${APHELIOS}~p`)]).toEqual(['u', `u:${APHELIOS}`]);
  });

  it('SEARCH-036 (d), COLL-137 (g): Your tags finds these tiles, a foil tile too, by the stored target', () => {
    const at = '2026-12-24T12:00:00.000Z';
    const tags: StoredTags = {
      schemaVersion: 3,
      updatedAt: at,
      tags: [{ id: 't_sell00', label: 'Sell', key: 'sell', colour: null, excludeFromDecks: false, createdAt: at }],
      assignments: { [`p:${id}`]: ['t_sell00'] },
    };
    const collection = {
      schemaVersion: 1 as const, updatedAt: at, catalogVersion: '',
      cards: { [APHELIOS]: { quantity: 2, byPrinting: { [id]: 2 }, marks: { [id]: { f: 1 } } } },
    };
    const ownership = { catalog: VIEW_J, collection, tags, printingCodes: { schemaVersion: 1 as const, updatedAt: '', codes: {} } };
    const view = buildCollectionView({ ownership, decks: [], locks: [], banData: null, today: '2026-12-24', splitMarks: true });
    const input: CardSearchInput = { host: 'collection', items: searchItems(view, VIEW_J), sets: VIEW_J.sets, banStatus: null, tags };
    expect(searchCards(input, { ...emptyFilters(), tag: ['t_sell00'], text: '' }).results).toEqual([A, `${A}~f`]);
    // SEARCH-002, SEARCH-061: the filters read the tile's own printing, not the one Riot gave the id to.
    expect(input.items.map((i) => i.printings.map((p) => p.cardKey))).toEqual([[APHELIOS], [APHELIOS]]);
  });
});
