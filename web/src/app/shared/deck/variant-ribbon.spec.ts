/**
 * H-1401 (SPEC-007 COLL-135 / AC 81, COLL-115 / AC 82, SPEC-016 WISH-005 / AC 32, SPEC-005 OWN-164 / AC 93): the shared
 * AA / ON variant ribbon on `app-card-art` and what each host passes it. jsdom has no layout, so place and size are
 * checked as the component's CSS; the measured place on real art is the visual check in the build note.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { OwnershipCard } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { CollectionTile } from '../collection/collection-tile';
import type { CollectionTile as TileModel } from '../collection/collection-view';
import type { DeckBand } from '../collection/places-view';
import { DeckCardRow } from '../deck-detail/deck-card-row';
import { DeckCardTile } from '../deck-detail/deck-card-tile';
import { WishlistTile } from '../wishlist/wishlist-tile';
import { CardArt } from './card-art';

@Component({
  imports: [CardArt],
  template: `<app-card-art name="Ion Arc" state="full" [fill]="1" [variant]="kind()" decorative />`,
})
class ArtHost {
  readonly kind = signal<string | null>(null);
}

const stylesOf = (c: unknown) =>
  ((c as { ɵcmp: { styles?: string[] } }).ɵcmp.styles ?? []).join('\n').replace(/\s+/g, ' ').replace(/\[_ng[^\]]*\]/g, '').replace(/%NS%/g, '');

const TILE: TileModel = {
  entryId: 'p:OGN-010',
  kind: 'printing',
  cardKey: 'ion arc',
  name: 'Ion Arc',
  printingId: 'OGN-010',
  printingLabel: 'OGN-010 Alt art',
  details: null,
  count: 3,
  excluded: false,
  thumbnailUrl: null,
  fullUrl: null,
  variantKind: 'alt-art',
  standIn: false,
  order: 0,
};
const BAND: DeckBand = { copies: 1, decks: ['Jinx Aggro'] };

@Component({
  imports: [CollectionTile],
  template: `<app-collection-tile [tile]="tile()" [band]="band" [showBand]="showBand()" [ribbon]="ribbon()" />`,
})
class TileHost {
  readonly tile = signal<TileModel>(TILE);
  readonly band = BAND;
  readonly showBand = signal(false);
  readonly ribbon = signal(true);
}

function wishView(kind: string | null, label: string): WishlistEntryView {
  return {
    entry: { id: 'w1', cardKey: 'ion arc', printingId: 'OGN-010', anyPrinting: false, want: 2, fromDecks: {}, manual: 2 },
    cardName: 'Ion Arc',
    printingLabel: label,
    imageUrl: null,
    variantKind: kind,
    deckLinked: false,
    neededFor: [],
    chipText: null,
    owned: 0,
    ownedThisPrinting: 0,
    places: null,
    ban: { status: 'not-banned' },
  } as unknown as WishlistEntryView;
}

@Component({ imports: [WishlistTile], template: `<app-wishlist-tile [view]="view()" />` })
class WishHost {
  readonly view = signal(wishView('alt-art', 'OGN-010 Alt art'));
}

const card = (variantKind: string | null, over: Partial<OwnershipCard> = {}) =>
  ({
    cardKey: 'ion arc',
    zone: 'main',
    name: 'Ion Arc',
    required: 3,
    allocated: 2,
    fill: 2 / 3,
    state: 'partial',
    label: '2 of 3 available',
    banStatus: { status: 'unknown' },
    card: null,
    imageUrl: null,
    variantKind,
    flags: [],
    nameLocked: false,
    ...over,
  }) as unknown as OwnershipCard;

@Component({
  imports: [DeckCardTile, DeckCardRow],
  template: `<app-deck-card-tile [card]="card()" /><app-deck-card-row [card]="card()" />`,
})
class DeckHost {
  readonly card = signal<OwnershipCard>(card('alt-art'));
}

const chips = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.ribbon')];

describe('Variant ribbon (COLL-135)', () => {
  it('COLL-135 / AC 81: alt-art draws a blue "AA", overnumbered a green "ON"; base, showcase, unknown, null none; aria-hidden', () => {
    const f = TestBed.createComponent(ArtHost);
    const el = f.nativeElement as HTMLElement;
    const seen: Record<string, string | null> = {};
    for (const k of ['alt-art', 'overnumbered', 'showcase', 'signature', 'promo', 'base', 'unknown', null]) {
      f.componentInstance.kind.set(k);
      f.detectChanges();
      const c = chips(el);
      seen[String(k)] = c.length ? `${c[0].textContent!.trim()}|${c[0].className}|${c[0].getAttribute('aria-hidden')}` : null;
    }
    expect(seen['alt-art']).toBe('AA|ribbon ribbon--aa|true');
    expect(seen['overnumbered']).toBe('ON|ribbon ribbon--on|true');
    expect(seen['signature']).toBe('SIG|ribbon ribbon--sig|true'); // RJ 2026-12-09: signature is "SIG", purple
    expect(seen['promo']).toBe('PROMO|ribbon ribbon--promo|true'); // COLL-135 (m) (7) (v0.50): a promo stand-in
    for (const k of ['showcase', 'base', 'unknown', 'null']) expect(seen[k]).toBeNull();
  });

  it('COLL-135 (c)(f)(h) / AC 81: small chip (18 px), right edge 4 px in, bottom 28 px (32 px above a badge; 30 / 34 px at 40rem and below), lifted with the badge, token pairs, forced-colours text kept', () => {
    const css = stylesOf(CardArt);
    expect(css).toMatch(/\.ribbon \{[^}]*right: var\(--space-1\);[^}]*bottom: calc\(var\(--count-badge-lift, 0px\) \+ 4px \+ 1\.5rem\);[^}]*height: 18px;[^}]*font-weight: 700/);
    expect(css).toMatch(/\.ribbon--badge \{ bottom: calc\(var\(--count-badge-lift, 0px\) \+ 8px \+ 1\.5rem\); \}/);
    expect(css).toMatch(/max-width: 40rem\) \{ \.ribbon \{ bottom: calc\(var\(--count-badge-lift, 0px\) \+ 4px \+ 1\.625rem\); \} \.ribbon--badge \{ bottom: calc\(var\(--count-badge-lift, 0px\) \+ 8px \+ 1\.625rem\)/);
    expect(css).not.toContain('--ribbon-shift');
    expect(css).toContain('var(--color-variant-aa)');
    expect(css).toContain('var(--color-variant-on)');
    expect(css).toContain('var(--color-variant-sig)');
    expect(css).toMatch(/forced-colors: active\) \{ \.ribbon(\[[^\]]*\])? \{[^}]*CanvasText/);
  });

  it('COLL-135 (d) / COLL-115: the Collection tile shows the chip when `ribbon` is on, none when off (a friend\'s collection, Home), and its name is unchanged', () => {
    const f = TestBed.createComponent(TileHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(chips(el).map((c) => c.textContent!.trim())).toEqual(['AA']);
    expect(el.querySelector('button')!.getAttribute('aria-label')).toBe('Ion Arc, OGN-010 Alt art, 3 copies, 1 in Jinx Aggro');
    f.componentInstance.ribbon.set(false);
    f.detectChanges();
    expect(chips(el)).toHaveLength(0);
  });

  it('COLL-115 / AC 82: `showBand` off draws no band and keeps the ×N badge alone; on (friend, Home) still draws it; the name keeps ", n in <deck>"', () => {
    const f = TestBed.createComponent(TileHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.band')).toBeNull();
    expect(el.querySelector('app-lock-band')).toBeNull();
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×3');
    expect(el.querySelector('button')!.getAttribute('aria-label')).toContain(', 1 in Jinx Aggro');
    f.componentInstance.showBand.set(true);
    f.detectChanges();
    expect(el.querySelector('.band')!.textContent).toContain('1 in Jinx Aggro');
  });

  it('COLL-135 (f) / AC 81: the Collection chip sits above the ×N badge only when the badge shows (2+ copies); with one copy it is where the badge top would be', () => {
    const f = TestBed.createComponent(TileHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.ribbon')!.classList).toContain('ribbon--badge');
    f.componentInstance.tile.set({ ...TILE, count: 1 });
    f.detectChanges();
    expect(el.querySelector('.badge')).toBeNull();
    expect(el.querySelector('.ribbon')!.classList).not.toContain('ribbon--badge');
  });

  it('WISH-005 / COLL-135 / AC 32: the Wishlist tile shows "AA" on an alt-art entry and "ON" on an overnumbered one, none on showcase; the line has no variant word; the name keeps it', () => {
    const f = TestBed.createComponent(WishHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(chips(el).map((c) => c.textContent!.trim())).toEqual(['AA']);
    expect(el.querySelector('.art app-count-badge .badge')!.textContent!.trim()).toBe('×2'); // the count is on the card (H-1843)
    expect(el.querySelector('.ribbon')!.classList).toContain('ribbon--badge');
    expect(el.textContent).not.toContain('Want');
    expect(el.querySelector('.printing')!.textContent!.trim()).toBe('OGN-010');
    expect(el.querySelector('button')!.getAttribute('aria-label')).toBe('Ion Arc, OGN-010 Alt art, want 2');
    f.componentInstance.view.set(wishView('overnumbered', 'OGN-031 Overnumbered'));
    f.detectChanges();
    expect(chips(el).map((c) => c.textContent!.trim())).toEqual(['ON']);
    expect(el.querySelector('.printing')!.textContent!.trim()).toBe('OGN-031');
    f.componentInstance.view.set(wishView('showcase', 'OGN-012a Showcase'));
    f.detectChanges();
    expect(chips(el)).toHaveLength(0);
    expect(el.querySelector('.printing')!.textContent!.trim()).toBe('OGN-012a Showcase');
  });

  it('OWN-164 / AC 93: Deck detail tiles and list rows carry the chip for alt-art and overnumbered; none for base or unknown; names unchanged', () => {
    const f = TestBed.createComponent(DeckHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(chips(el).map((c) => c.textContent!.trim())).toEqual(['AA', 'AA']); // tile + row
    expect(el.querySelector('app-deck-card-tile button')!.getAttribute('aria-label')).toBe('Ion Arc, Main Deck, 2 of 3 available, ban status unknown');
    f.componentInstance.card.set(card('overnumbered'));
    f.detectChanges();
    expect(chips(el).map((c) => c.textContent!.trim())).toEqual(['ON', 'ON']);
    // OWN-164 (c): drawn on a partly filled / darkened tile too, never changing the fill.
    expect(el.querySelector('app-card-art .art')!.classList).toContain('art--partial');
    for (const k of ['base', 'unknown', null]) {
      f.componentInstance.card.set(card(k));
      f.detectChanges();
      expect(chips(el)).toHaveLength(0);
    }
  });

  it('OWN-164 (b) / AC 93: the Deck detail tile chip sits above the ×N badge (3 required) and is not moved by a ban label; the row has none', () => {
    const f = TestBed.createComponent(DeckHost);
    f.componentInstance.card.set(card('alt-art', { banStatus: { status: 'banned' } } as Partial<OwnershipCard>));
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-deck-card-tile .ribbon')!.classList).toContain('ribbon--badge');
    expect(el.querySelector('app-deck-card-row .ribbon')!.classList).not.toContain('ribbon--badge');
    expect(stylesOf(DeckCardTile)).not.toContain('--ribbon-shift');
    f.componentInstance.card.set(card('alt-art', { required: 1 }));
    f.detectChanges();
    expect(el.querySelector('app-deck-card-tile .ribbon')!.classList).not.toContain('ribbon--badge');
  });
});
