import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { StyleguideSearch } from './search-preview';

/** H-744: the /styleguide preview of app-card-search has every group filled (SEARCH-004, SEARCH-060, SEARCH-062). */
describe('H-744 /styleguide card search preview', () => {
  it('SEARCH-004: every group button shows, with sample data', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
    const fixture = TestBed.createComponent(StyleguideSearch);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const ids = [...el.querySelectorAll('.filter-button')].map((b) => b.getAttribute('data-group'));
    expect(ids).toEqual(['domain', 'cat', 'rarity', 'cost', 'might', 'set', 'kw', 'more']);
    expect(el.querySelectorAll('.sg-results li')).toHaveLength(4);
  });
});
