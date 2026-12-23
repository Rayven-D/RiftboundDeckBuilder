import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PlaceRail, barTarget } from './place-rail';
import type { PlaceSel, RailRow } from './places-view';

const row = (name: string, sel: PlaceSel, folder = false): RailRow => ({
  sel,
  icon: 'inventory_2' as RailRow['icon'],
  name,
  count: 3,
  notForDecks: false,
  folder,
  label: `${name}, 3 copies`,
});
const ROWS = [row('Master collection', { kind: 'master' }), row('Card Inbox', { kind: 'none' })];

@Component({
  imports: [PlaceRail],
  template: `<app-place-rail [rows]="rows" [active]="active()" [loading]="loading()" />`,
})
class Host {
  rows: RailRow[] = ROWS;
  active = signal<PlaceSel>({ kind: 'master' });
  loading = signal(false);
}

describe('H-753 Collection rail motion and loading (Brief H-707 section 13)', () => {
  it('H-753 / COPY-075: the active bar sits 8 px inside the active row', () => {
    expect(barTarget(100, 44)).toEqual({ top: 108, height: 28 });
  });

  it('H-753 / COLL-112: skeleton rows replace the places while loading, with a busy nav and a hidden status line', () => {
    const f = TestBed.createComponent(Host);
    f.componentInstance.loading.set(true);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelectorAll('.skeleton-row').length).toBeGreaterThan(0);
    expect(el.querySelector('.place-link')).toBeNull();
    expect(el.querySelector('nav')!.getAttribute('aria-busy')).toBe('true');
    expect(el.querySelector('.skeleton-list')!.getAttribute('aria-hidden')).toBe('true');
    expect(el.textContent).toContain('Loading your places');
  });

  it('H-753 / COLL-112: with no loading the links show and there is one bar element', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelectorAll('.skeleton-row').length).toBe(0);
    expect(el.querySelectorAll('.place-link').length).toBe(2);
    expect(el.querySelectorAll('.bar').length).toBe(1);
    expect(el.querySelector('nav')!.hasAttribute('aria-busy')).toBe(false);
  });

  it('PRICE-071 / AC 15 / COLL-138 (b): a total that includes copies with no price has the tooltip "2 copies with no price info"; another total has none', () => {
    const f = TestBed.createComponent(Host);
    f.componentInstance.rows = [{ ...ROWS[0], total: '$4.40' }, { ...ROWS[1], total: '$0.00', totalTooltip: '2 copies with no price info' }];
    f.detectChanges();
    const chips = [...(f.nativeElement as HTMLElement).querySelectorAll('.row-total .chip')];
    expect(chips.map((c) => c.textContent!.trim())).toEqual(['$4.40', '$0.00']);
    expect(chips.map((c) => c.getAttribute('title'))).toEqual([null, '2 copies with no price info']);
  });
});
