/** SPEC-018 FRND-076 (H-1892): the small card picture and its `turned` input. The turned art's size is measured in e2e/displayed-cards-h1892.emu.ts. */
import { TestBed } from '@angular/core/testing';
import { CardThumb } from './card-thumb';

function thumb(inputs: Record<string, unknown> = {}): HTMLElement {
  const f = TestBed.createComponent(CardThumb);
  for (const [k, v] of Object.entries({ name: 'Rift Field', imageUrl: '/a.svg', ...inputs })) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}
const landscape = (el: HTMLElement) => el.querySelector('.art')!.classList.contains('art--landscape');

describe('the small card picture (FRND-076, H-1892)', () => {
  it('without `turned` it is as before: no turned class, and `landscape` reaches the art', () => {
    expect(thumb().classList).not.toContain('quarter');
    expect(landscape(thumb())).toBe(false);
    const wide = thumb({ landscape: true });
    expect(wide.classList).not.toContain('quarter');
    expect(landscape(wide)).toBe(true);
  });

  it('FRND-076 (a) `turned` marks the frame and drops the whole-inside-the-frame look', () => {
    const el = thumb({ turned: true, landscape: true });
    expect(el.classList).toContain('quarter');
    expect(landscape(el)).toBe(false);
    expect(el.querySelector('img')!.getAttribute('src')).toBe('/a.svg');
  });

  it('FRND-076 a turned card without a picture is the same plain box', () => {
    const el = thumb({ turned: true, imageUrl: null });
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.placeholder')!.getAttribute('aria-hidden')).toBe('true');
  });
});
