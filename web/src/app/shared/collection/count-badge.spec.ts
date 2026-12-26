/**
 * H-1200 (RJ 2026-12-09: "slightly bigger", "Move it to the bottom right"): the one `×N` copy-count badge (SPEC-007 COLL-125) and
 * how each host stacks it above its bottom overlay. jsdom has no layout, so this checks the component, its rule and
 * the DOM each host builds; the measured place and size on real card art are in e2e/count-badge-h1200.e2e.ts.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { OwnershipCard } from '../../core/decks/types';
import { DeckCardTile } from '../deck-detail/deck-card-tile';
import { CollectionTile } from './collection-tile';
import type { CollectionTile as TileModel } from './collection-view';
import { CountBadge } from './count-badge';
import { LockBand } from './lock-band';
import type { DeckBand } from './places-view';

@Component({
  imports: [CountBadge],
  template: `<div class="art"><app-count-badge [count]="count()" [from]="from()" [bump]="bump()" [middle]="middle()" [topLeft]="topLeft()" [note]="note()" [plus]="plus()" /></div>`,
})
class BadgeHost {
  readonly count = signal(3);
  readonly from = signal(2);
  readonly bump = signal(false);
  readonly middle = signal(false);
  readonly topLeft = signal(false);
  readonly note = signal('');
  readonly plus = signal(false);
}

const TILE: TileModel = {
  entryId: 'p:OGN-012',
  kind: 'printing',
  cardKey: 'ion arc',
  name: 'Ion Arc',
  printingId: 'OGN-012',
  printingLabel: 'OGN-012',
  details: null,
  count: 3,
  excluded: false,
  thumbnailUrl: null,
  fullUrl: null,
  standIn: false,
  order: 0,
};

@Component({
  imports: [CollectionTile],
  template: `<app-collection-tile [tile]="tile()" [band]="band()" />`,
})
class TileHost {
  readonly tile = signal<TileModel>(TILE);
  readonly band = signal<DeckBand | null | undefined>(null);
}

const RUSH = {
  cardKey: 'lightning rush',
  zone: 'main',
  name: 'Lightning Rush',
  required: 3,
  allocated: 2,
  fill: 2 / 3,
  state: 'partial',
  label: '2 of 3 available',
  banStatus: { status: 'unknown' },
  card: null,
  imageUrl: null,
  flags: [],
  nameLocked: false,
} as unknown as OwnershipCard;

@Component({
  imports: [DeckCardTile],
  template: `<app-deck-card-tile [card]="card()" />`,
})
class DeckTileHost {
  readonly card = signal<OwnershipCard>(RUSH);
}

/** A component's own CSS (Angular's compiled styles), whitespace and the custom-property namespace mark removed. */
const stylesOf = (c: unknown) =>
  ((c as { ɵcmp: { styles?: string[] } }).ɵcmp.styles ?? []).join('\n').replace(/\s+/g, ' ').replace(/%NS%/g, '');
const css = () => stylesOf(CountBadge);
/** The first top-level rule whose selector is exactly `sel` (plus Angular's scoping attribute). */
const rule = (sel: string) => {
  const s = css();
  const m = new RegExp(`(^|[}\\s])${sel.replace('.', '\\.')}(\\[[^\\]]*\\])? \\{([^}]*)\\}`).exec(s);
  return m ? m[3] : '';
};

describe('CountBadge (COLL-125)', () => {
  it('COLL-016 / OWN-040 / SPEC-007 AC 73: ×N from 2 copies, none at 1, the text hidden from assistive technology', () => {
    const f = TestBed.createComponent(BadgeHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×3');
    expect(el.querySelector('.badge')!.getAttribute('aria-hidden')).toBe('true');
    f.componentInstance.count.set(1);
    f.detectChanges();
    expect(el.querySelector('.badge')).toBeNull();
  });

  it('SPEC-005 OWN-175 (d): `plus` shows a slate + at 0 and ×N as before above it', () => {
    const f = TestBed.createComponent(BadgeHost);
    f.componentInstance.from.set(1);
    f.componentInstance.plus.set(true);
    f.componentInstance.count.set(0);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.badge')!.classList).toContain('slate');
    expect(el.querySelector('.badge app-icon')).not.toBeNull();
    expect(el.querySelector('.badge')!.getAttribute('aria-hidden')).toBe('true');
    f.componentInstance.count.set(2);
    f.detectChanges();
    expect(el.querySelectorAll('.badge')).toHaveLength(1);
    expect(el.querySelector('.badge')!.classList).not.toContain('slate');
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×2');
  });

  it('WISH-024: Wishlist Add cards shows the badge from 1 (`from` 1), none at 0, at the middle right (`middle`, RJ "Put it on the middle right")', () => {
    const f = TestBed.createComponent(BadgeHost);
    f.componentInstance.from.set(1);
    f.componentInstance.middle.set(true);
    f.componentInstance.count.set(0);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.badge')).toBeNull();
    f.componentInstance.count.set(1);
    f.detectChanges();
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×1');
    expect(el.querySelector('.badge')!.classList).toContain('middle');
    expect(css()).toMatch(/\.badge\.middle(\[[^\]]*\])? \{ top: 0(px)?; bottom: 0(px)?; margin-block: auto; \}/);
  });

  it('SPEC-020 SCAN-123 (b), (c) / AC 95: the scan strip shows the same badge from 1 in the top left corner (`topLeft`), 4 px in; every other host has no such class', () => {
    const f = TestBed.createComponent(BadgeHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.badge')!.classList).not.toContain('top-left');
    f.componentInstance.topLeft.set(true);
    f.componentInstance.from.set(1);
    f.componentInstance.count.set(1);
    f.detectChanges();
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×1');
    expect(el.querySelector('.badge')!.classList).toContain('top-left');
    expect(css()).toMatch(/\.badge\.top-left(\[[^\]]*\])? \{ [^}]*inset: 4px auto auto 4px;[^}]*height: 24px;[^}]*font-size: clamp\(14px, 0?\.875rem, 17px\);/); // the tag px at every text size, the number up to 17 px (SCAN-123 (b), (d))
  });

  it('COLL-125 (c): a short word can follow the number in the same tag; none by default', () => {
    const f = TestBed.createComponent(BadgeHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('small')).toBeNull();
    f.componentInstance.note.set('Max');
    f.detectChanges();
    expect(el.querySelector('.badge small')!.textContent).toBe('Max');
  });

  it('DECK-125 / SPEC-006 AC 68: the editor shows it from 1 copy (`from` 1), none at 0, and the count-up bump is a class on the same badge', () => {
    const f = TestBed.createComponent(BadgeHost);
    f.componentInstance.from.set(1);
    f.componentInstance.count.set(1);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×1');
    expect(el.querySelector('.badge')!.classList).not.toContain('bump');
    f.componentInstance.bump.set(true);
    f.detectChanges();
    expect(el.querySelector('.badge')!.classList).toContain('bump');
    f.componentInstance.count.set(0);
    f.detectChanges();
    expect(el.querySelector('.badge')).toBeNull();
  });

  it('COLL-125 (a)–(c), (e) / SPEC-007 AC 73: the rule is bottom right (right edge 4 px in, no transform), 4 px above the host lift, 1.5rem (1.625rem at 40rem and below), min 36 px, 14 px bold tabular; a slanted green tag with white figures (H-1843); the only transform is the bump', () => {
    const badge = rule('.badge');
    expect(badge).toContain('right: 4px');
    expect(badge).not.toMatch(/inset-inline|margin-inline|\bleft:/);
    expect(badge).toContain('bottom: calc(var(--count-badge-lift, 0px) + 4px)');
    expect(badge).toContain('height: 1.5rem');
    expect(badge).toContain('min-width: 36px');
    expect(badge).toContain('max-width: calc(100% - 8px)');
    expect(badge).toContain('font-size: var(--font-size-sm)');
    expect(badge).toContain('font-weight: 700');
    expect(badge).toContain('font-variant-numeric: tabular-nums');
    expect(badge).toContain('color: #ffffff');
    expect(badge).toContain('clip-path: polygon(var(--slant) 0, 100% 0, calc(100% - var(--slant)) 100%, 0 100%)');
    expect(css()).toMatch(/\.badge(\[[^\]]*\])?::before \{[^}]*inset: 1\.5px;[^}]*background: #0b836b;/);
    expect(badge).not.toMatch(/\btop:|transform/);
    expect(css().replace(/\s+/g, ' ')).toMatch(/max-width: 40rem\) \{ \.badge[^{]* \{ height: 1\.625rem;/);
    // Only the keyframes scale it, so the bottom-right placement holds while the bump plays.
    expect(css().match(/transform:/g)).toHaveLength(1);
    expect(css()).toMatch(/transform: scale\(1\.15\)/);
    // COLL-125 (d): in forced colours a plain box.
    expect(css().replace(/\s+/g, ' ')).toMatch(/forced-colors: active\) \{ \.badge[^{]* \{ border: 1px solid CanvasText; background: Canvas; clip-path: none; color: CanvasText;/);
  });
});

describe('Hosts stack the badge above their bottom overlay (COLL-125 (b))', () => {
  it('COLL-125 (b) / COLL-122 / SPEC-007 AC 73: a Collection tile with a deck band puts the badge inside the band (4 px above its top edge, any height); without a band it sits on the art', () => {
    const f = TestBed.createComponent(TileHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.band')).toBeNull();
    const plain = el.querySelector('.frame > app-count-badge .badge');
    expect(plain!.textContent!.trim()).toBe('×3');

    f.componentInstance.band.set({ copies: 2, decks: ['Jinx Aggro'] });
    f.detectChanges();
    expect(el.querySelectorAll('app-count-badge .badge')).toHaveLength(1);
    expect(el.querySelector('.band app-count-badge .badge')!.textContent!.trim()).toBe('×3');
    expect(el.querySelector('.frame > app-count-badge')).toBeNull();
    // The band's lift is its own height (100%), so the badge stacks 4 px above a one- or two-line band.
    expect(stylesOf(LockBand)).toMatch(/\.band[^{]* \{[^}]*--count-badge-lift: 100%;/);

    // A band with no copies shows nothing, and the badge goes back to the art.
    f.componentInstance.band.set({ copies: 0, decks: [] });
    f.detectChanges();
    expect(el.querySelector('.band')).toBeNull();
    expect(el.querySelector('.frame > app-count-badge .badge')).not.toBeNull();

    // COLL-016: no badge at 1 copy, with or without a band.
    f.componentInstance.tile.set({ ...TILE, count: 1 });
    f.componentInstance.band.set({ copies: 1, decks: ['Jinx Aggro'] });
    f.detectChanges();
    expect(el.querySelector('.band')).not.toBeNull();
    expect(el.querySelector('.badge')).toBeNull();
  });

  it('OWN-158 (b) / OWN-040 / SPEC-005 AC 91: the Deck detail tile lifts the badge over the compact ownership chip (frame--chip); with ownership unavailable (no chip) it does not', () => {
    const f = TestBed.createComponent(DeckTileHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.frame')!.classList).toContain('frame--chip');
    expect(el.querySelector('.frame app-count-badge .badge')!.textContent!.trim()).toBe('×3');
    expect(el.querySelector('.compact-chip')).not.toBeNull();
    // Chip 20 px tall, 4 px in: lift 24 px, so the badge's bottom edge is 28 px up at 40rem and below (the chip shows only there).
    expect(stylesOf(DeckCardTile)).toMatch(/max-width: 40rem\) \{.*\.frame--chip[^{]* \{ --count-badge-lift: 24px; \}/);

    f.componentInstance.card.set({ ...RUSH, label: '' });
    f.detectChanges();
    expect(el.querySelector('.frame')!.classList).not.toContain('frame--chip');
    expect(el.querySelector('.compact-chip')).toBeNull();
    expect(el.querySelector('.frame app-count-badge .badge')).not.toBeNull();

    f.componentInstance.card.set({ ...RUSH, required: 1 });
    f.detectChanges();
    expect(el.querySelector('.badge')).toBeNull();
  });
});
