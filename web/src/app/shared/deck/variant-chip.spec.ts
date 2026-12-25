/// <reference types="node" />
/**
 * H-1114 (SPEC-007 0.32 COLL-135 (k) / AC 83, SPEC-016 WISH-005 / AC 32, SPEC-005 OWN-164 / AC 93): the chip is chosen
 * from the printing's `recordTypes` (SP, ULT, SIG over ON), `variant.kind` is only the fallback and is never changed.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OwnershipCard } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { CollectionTile } from '../collection/collection-tile';
import type { CollectionTile as TileModel } from '../collection/collection-view';
import { DeckCardRow } from '../deck-detail/deck-card-row';
import { DeckCardTile } from '../deck-detail/deck-card-tile';
import { tilePrintingText } from '../wishlist/wishlist-page-view';
import { WishlistTile } from '../wishlist/wishlist-tile';
import { CardArt } from './card-art';
import { variantChipKey } from './variant-chip';

// Real printings (data/cards.json, 2026-12-08 payload): [publicCode, recordTypes, kind, expected chip]
const REAL: [string, string[], string, string | null][] = [
  ['VEN-SP1/006', ['Special Alt'], 'special-alt', 'SP'],
  ['OGN-299*/298', ['Overnumber', 'Signature'], 'overnumbered', 'SIG'],
  ['UNL-238/219', ['Ultimate'], 'overnumbered', 'ULT'],
  ['RAD-184/167', ['Ultimate', 'Overnumber'], 'overnumbered', 'ULT'],
  ['X-AA', ['Alt Art'], 'alt-art', 'AA'],
  ['X-AA-ON', ['Alt Art', 'Overnumber'], 'overnumbered', 'AA'],
  ['X-ON', ['Overnumber'], 'overnumbered', 'ON'],
  ['X-BASE', ['Base'], 'base', null],
];

@Component({
  imports: [CardArt],
  template: `<app-card-art name="Ion Arc" state="full" [fill]="1" [variant]="kind()" [recordTypes]="types()" decorative />`,
})
class ArtHost {
  readonly kind = signal<string | null>(null);
  readonly types = signal<string[] | null>(null);
}

const chipOf = (el: HTMLElement) => {
  const c = el.querySelector<HTMLElement>('.ribbon');
  return c ? `${c.textContent!.trim()}|${c.className}|${c.getAttribute('aria-hidden')}` : null;
};

describe('Variant chip by record type (COLL-135 (k))', () => {
  it('COLL-135 (k) / AC 83: the real printings of the AC get SP, SIG (not ON), ULT (not ON), AA, ON; precedence SIG > ULT > SP > AA > ON', () => {
    for (const [code, types, kind, chip] of REAL) {
      expect({ code, chip: variantChipKey(types, kind)?.toUpperCase() ?? null }).toEqual({ code, chip });
    }
    expect(variantChipKey(['Overnumber', 'Alt Art', 'Special Alt', 'Ultimate', 'Signature'], 'overnumbered')).toBe('sig');
    expect(variantChipKey(['Overnumber', 'Alt Art', 'Special Alt', 'Ultimate'], 'overnumbered')).toBe('ult');
    expect(variantChipKey(['Overnumber', 'Alt Art', 'Special Alt'], 'overnumbered')).toBe('sp');
  });

  it('COLL-135 (k) / AC 83: empty or absent recordTypes fall back to variant.kind (special-alt gives SP)', () => {
    expect(variantChipKey([], 'special-alt')).toBe('sp');
    expect(variantChipKey(null, 'special-alt')).toBe('sp');
    expect(variantChipKey(undefined, 'ultimate')).toBe('ult');
    expect(variantChipKey(undefined, 'showcase')).toBeNull();
    expect(variantChipKey(undefined, null)).toBeNull();
  });

  it('COLL-135 (k) / AC 83: app-card-art draws the orange SP, pink ULT, purple SIG chips, aria-hidden', () => {
    const f = TestBed.createComponent(ArtHost);
    const el = f.nativeElement as HTMLElement;
    const seen: Record<string, string | null> = {};
    for (const [code, types, kind] of REAL) {
      f.componentInstance.kind.set(kind);
      f.componentInstance.types.set(types);
      f.detectChanges();
      seen[code] = chipOf(el);
    }
    expect(seen['VEN-SP1/006']).toBe('SP|ribbon ribbon--sp|true');
    expect(seen['OGN-299*/298']).toBe('SIG|ribbon ribbon--sig|true');
    expect(seen['UNL-238/219']).toBe('ULT|ribbon ribbon--ult|true');
    expect(seen['RAD-184/167']).toBe('ULT|ribbon ribbon--ult|true');
    expect(seen['X-AA-ON']).toBe('AA|ribbon ribbon--aa|true');
    expect(seen['X-ON']).toBe('ON|ribbon ribbon--on|true');
    expect(seen['X-BASE']).toBeNull();
  });

  it('COLL-135 (k) / AC 83: the SP and ULT fills are the spec tokens and each has white text (5.18:1, 6.04:1)', () => {
    const css = ((CardArt as unknown as { ɵcmp: { styles?: string[] } }).ɵcmp.styles ?? []).join('\n').replace(/\s+/g, ' ').replace(/\[_ng[^\]]*\]/g, '').replace(/%NS%/g, '');
    expect(css).toContain('.ribbon--sp { background: var(--color-variant-sp); color: var(--color-variant-sp-text); }');
    expect(css).toContain('.ribbon--ult { background: var(--color-variant-ult); color: var(--color-variant-ult-text); }');
    const scss = readFileSync(resolve(process.cwd(), 'src/styles.scss'), 'utf8');
    expect(scss.match(/--color-variant-sp: #c2410c;/g)?.length).toBe(2); // dark and light theme
    expect(scss.match(/--color-variant-ult: #be185d;/g)?.length).toBe(2);
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (bg: string) => 1.05 / (lum(bg) + 0.05);
    expect(ratio('#c2410c')).toBeGreaterThan(5.1);
    expect(ratio('#be185d')).toBeGreaterThan(6);
  });
});

const TILE = {
  entryId: 'p:VEN-SP1/006', kind: 'printing', cardKey: 'kaisa', name: "Kai'Sa", printingId: 'VEN-SP1/006',
  printingLabel: 'VEN-SP1/006 Special alt', details: null, count: 1, excluded: false, thumbnailUrl: null, fullUrl: null,
  variantKind: 'special-alt', variantRecordTypes: ['Special Alt'], standIn: false,
} as unknown as TileModel;

@Component({ imports: [CollectionTile], template: `<app-collection-tile [tile]="tile" [showBand]="false" [ribbon]="true" />` })
class TileHost {
  readonly tile = TILE;
}

const wish = (kind: string, types: string[], label: string) =>
  ({
    entry: { id: 'w1', cardKey: 'kaisa', printingId: 'VEN-SP1/006', anyPrinting: false, want: 1, fromDecks: {}, manual: 1 },
    cardName: "Kai'Sa", printingLabel: label, imageUrl: null, variantKind: kind, variantRecordTypes: types,
    deckLinked: false, neededFor: [], chipText: null, owned: 0, ownedThisPrinting: 0, places: null, ban: { status: 'not-banned' },
  }) as unknown as WishlistEntryView;

@Component({ imports: [WishlistTile], template: `<app-wishlist-tile [view]="view()" />` })
class WishHost {
  readonly view = signal(wish('special-alt', ['Special Alt'], 'VEN-SP1/006 Special alt'));
}

const card = (kind: string, types: string[]) =>
  ({
    cardKey: 'kaisa', zone: 'main', name: "Kai'Sa", required: 3, allocated: 2, fill: 2 / 3, state: 'partial',
    label: '2 of 3 available', banStatus: { status: 'unknown' }, card: null, imageUrl: null,
    variantKind: kind, variantRecordTypes: types, flags: [], nameLocked: false,
  }) as unknown as OwnershipCard;

@Component({
  imports: [DeckCardTile, DeckCardRow],
  template: `<app-deck-card-tile [card]="c" /><app-deck-card-row [card]="c" />`,
})
class DeckHost {
  readonly c = card('overnumbered', ['Ultimate']);
}

describe('Variant chip hosts (COLL-135 (k), WISH-005, OWN-164)', () => {
  it('COLL-135 (k) / AC 83: the Collection tile passes the printing\'s recordTypes (SP)', () => {
    const f = TestBed.createComponent(TileHost);
    f.detectChanges();
    expect(chipOf(f.nativeElement)).toContain('SP|');
  });

  it('WISH-005 / AC 32: the Wishlist tile shows SP and ULT chips and its line drops the variant word for them', () => {
    const f = TestBed.createComponent(WishHost);
    f.detectChanges();
    expect(chipOf(f.nativeElement)).toContain('SP|');
    expect(tilePrintingText(wish('special-alt', ['Special Alt'], 'VEN-SP1/006 Special alt'))).toBe('VEN-SP1/006');
    expect(tilePrintingText(wish('overnumbered', ['Ultimate'], 'UNL-238/219 Ultimate'))).toBe('UNL-238/219');
    expect(tilePrintingText(wish('showcase', ['Showcase'], 'OGN-012a Showcase'))).toBe('OGN-012a Showcase');
    f.componentInstance.view.set(wish('overnumbered', ['Ultimate'], 'UNL-238/219 Ultimate'));
    f.detectChanges();
    expect(chipOf(f.nativeElement)).toContain('ULT|');
  });

  it('OWN-164 / AC 93: the Deck detail tile and row pass recordTypes (an Ultimate printing is ULT, not ON)', () => {
    const f = TestBed.createComponent(DeckHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-deck-card-tile .ribbon')!.textContent!.trim()).toBe('ULT');
    expect(el.querySelector('app-deck-card-row .ribbon')!.textContent!.trim()).toBe('ULT');
  });
});
