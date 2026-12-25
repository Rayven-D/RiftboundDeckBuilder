/**
 * SPEC-016 WISH-012, SPEC-001 CARD-087 (d), CARD-088, CARD-090, CARD-091 (H-1774): the rendered details of a wishlist entry
 * for a stand-in: the Printing select, the picture and the price's printing. Invented stand-in list on the committed card data.
 */
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { computePlaces } from '../../core/copies/copies';
import type { CollectionCatalogView } from '../../core/decks/types';
import { computeWishlistView } from '../../core/wishlist/wishlist';
import { withStandIns } from '../cards/stand-ins';
import { APHELIOS, ENTRIES, FURY, JARVAN, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../cards/testing/stand-in-fixtures';
import { CardArt } from '../deck/card-art';
import { NO_TAGS, ionFolders } from '../deck-detail/copies-fixtures';
import { CardPrice } from '../prices/card-price';
import { WishlistDetails } from './wishlist-details';

const T0 = '2026-12-25T10:00:00.000Z';

function render(catalog: CollectionCatalogView, cardKey: string, printingId: string) {
  const entry = { id: 'w_000001', cardKey, printingId, anyPrinting: false, want: 1, fromDecks: {}, createdAt: T0, updatedAt: T0 };
  const collection = { schemaVersion: 1 as const, updatedAt: T0, catalogVersion: '', cards: {} };
  const places = computePlaces({ collection, tags: NO_TAGS, folders: ionFolders({}), decks: [], locks: null, catalog });
  const { entries } = computeWishlistView({ wishlist: { schemaVersion: 1, updatedAt: T0, entries: [entry] }, decks: [], places, catalog, banStatus: () => 'unknown' });
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(WishlistDetails);
  const picked: string[] = [];
  fixture.componentInstance.printing.subscribe((id) => picked.push(id));
  fixture.componentRef.setInput('view', entries[0]);
  fixture.componentRef.setInput('catalog', catalog);
  fixture.detectChanges();
  const select = (fixture.nativeElement as HTMLElement).querySelector('select')!;
  return {
    select,
    picked,
    shown: () => select.selectedOptions[0].textContent!.trim(),
    labels: () => [...select.options].map((o) => o.textContent!.trim()),
    /** The line under the select, or null. */
    line: () => select.parentElement!.querySelector('.help')?.textContent!.trim() ?? null,
    image: () => (fixture.debugElement.query(By.directive(CardArt)).componentInstance as CardArt).imageUrl(),
    priceId: () => (fixture.debugElement.query(By.directive(CardPrice)).componentInstance as CardPrice).printingId(),
  };
}

describe('WishlistDetails: an entry for a stand-in (H-1774)', () => {
  it('SPEC-016 AC 36 (36a), WISH-012, CARD-090: a stand-in that is gone: the select shows its own code, last, not "Any printing", with no "no longer found" line; nothing is saved until another is picked', () => {
    const gone = withStandIns(REAL, listDoc({ s: { [R01]: { ...ENTRIES[R01], gone: true } } })).view;
    const t = render(gone, FURY, R01);
    expect(t.select.value).toBe(R01);
    expect(t.shown()).toBe('SFD-R01');
    expect(t.labels().at(-1)).toBe('SFD-R01');
    expect(t.line()).toBeNull();
    expect(t.picked).toEqual([]);
    t.select.value = RUNE;
    t.select.dispatchEvent(new Event('change'));
    expect(t.picked).toEqual([RUNE]);
  });

  it('SPEC-016 AC 36 (36b), WISH-012, CARD-091: with the list off the select shows the Riot printing the entry shows as, not "Any printing", with no option for SFD-R01 and no "no longer found" line; nothing is saved until another is picked', () => {
    const off = withStandIns(REAL, listDoc({ enabled: false })).view;
    const t = render(off, FURY, R01);
    expect(t.select.value).toBe(REAL.cards[FURY].defaultPrintingId);
    expect(t.shown()).not.toBe('Any printing');
    expect(t.labels()).toHaveLength(1 + REAL.cards[FURY].printingIds.length);
    expect(t.labels().join()).not.toContain('SFD-R01');
    expect(t.line()).toBeNull();
    expect(t.picked).toEqual([]);
    t.select.value = 'any';
    t.select.dispatchEvent(new Event('change'));
    expect(t.picked).toEqual(['any']);
  });

  it('SPEC-016 AC 36 (36c), WISH-012, WISH-082 (c), CARD-092: an id found nowhere: the select shows the stored id alone, cut before the "!", last, with "Printing no longer found: OGN-999" under it; nothing is saved until another is picked', () => {
    const t = render(withStandIns(REAL, listDoc()).view, FURY, `OGN-999!${FURY}`);
    expect(t.shown()).toBe('OGN-999');
    expect(t.labels().at(-1)).toBe('OGN-999');
    expect(t.line()).toBe('Printing no longer found: OGN-999');
    expect(t.picked).toEqual([]);
    t.select.value = RUNE;
    t.select.dispatchEvent(new Event('change'));
    expect(t.picked).toEqual([RUNE]);
  });

  it('CARD-087 (d): an id Riot gave to another card: this card’s own printing, picture and price, never the other card’s', () => {
    const id = 'RAD-179*/167';
    const own = `${id}!${APHELIOS}`;
    const catalog = withStandIns(catalogWith(riotPrinting(id, JARVAN, 'RAD-176/167')), listDoc()).view;
    const t = render(catalog, APHELIOS, id);
    expect(t.select.value).toBe(own);
    expect(t.priceId()).toBe(own);
    const { art } = catalog.printings[own];
    expect(t.image()).toBe(art.thumbnailUrl ?? art.fullUrl);
    expect(t.image()).not.toBe(catalog.printings[id].art.thumbnailUrl);
  });
});
