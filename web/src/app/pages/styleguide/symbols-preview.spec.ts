import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CARD_SYMBOLS } from '../../shared/card-text/card-symbols';
import { TEST_SYMBOLS } from '../../shared/card-text/card-text-fixtures';
import { StyleguideSymbols } from './symbols-preview';

/** H-1791 / H-1792: the /styleguide examples of card symbols and keyword tags, with made-up shapes. */
describe('SPEC-022 /styleguide card symbols and keyword tags', () => {
  it('shows all 16 symbols with names, the energy circles, four tag colors, and every tag end and cost position', () => {
    TestBed.configureTestingModule({ providers: [{ provide: CARD_SYMBOLS, useValue: signal(TEST_SYMBOLS) }] });
    const fixture = TestBed.createComponent(StyleguideSymbols);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texts = (selector: string) => [...el.querySelectorAll(selector)].map((e) => e.textContent!.trim());

    expect(texts('.symbols li')).toHaveLength(16);
    expect(texts('.symbols li').every((name) => name !== '')).toBe(true);
    expect(el.querySelectorAll('.symbols svg')).toHaveLength(16);
    expect(texts('.energy li')).toEqual(['0 energy', '1 energy', '9 energy', '10 energy', '12 energy']);
    expect(el.querySelectorAll('.energy svg')).toHaveLength(5);
    const fills = [...el.querySelectorAll<HTMLElement>('.tags app-keyword-tag')].map((t) => t.style.backgroundColor);
    expect(new Set(fills).size).toBe(4);

    const [point, joined, inside, outside] = [...el.querySelectorAll('.texts dd')];
    expect(point.querySelectorAll('app-keyword-tag.point')).toHaveLength(1);
    expect(joined.querySelectorAll('.keep:has(> app-keyword-tag.joined) + .join + .keep > app-keyword-tag.after')).toHaveLength(1);
    expect(inside.querySelectorAll('app-keyword-tag svg')).toHaveLength(2);
    expect(outside.querySelectorAll('app-keyword-tag svg')).toHaveLength(0);
    expect(outside.querySelectorAll('svg')).toHaveLength(2);
  });
});
