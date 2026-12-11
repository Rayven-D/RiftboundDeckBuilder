/** SPEC-005 OWN-170 (b), (c) / Brief No Middle Dot §2 (H-1212): the shared meta chip. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MetaChip } from './meta-chip';

@Component({
  imports: [MetaChip],
  template: `<h2 id="a">Missing<app-meta-chip text="11 copies" /></h2>
    <p id="b"><app-meta-chip text="52%" [lead]="false" aria-hidden="true" /></p>
    <p id="c">Offline<app-meta-chip text="Locked" icon="lock" /></p>`,
})
class Host {}

function render(): HTMLElement {
  TestBed.configureTestingModule({ imports: [Host] });
  const f = TestBed.createComponent(Host);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('SPEC-005 OWN-170 meta chip (H-1212)', () => {
  it('OWN-170 (b): the chip shows its text in a .meta-chip host with no "·" anywhere', () => {
    const el = render();
    const chip = el.querySelector('#a app-meta-chip')!;
    expect(chip.classList).toContain('meta-chip');
    expect(chip.querySelector('.t')!.textContent).toBe('11 copies');
    expect(el.textContent).not.toContain('·');
  });

  it('OWN-170 (c): a visually hidden ", " leads the text, so "Missing" + chip reads "Missing, 11 copies"', () => {
    const el = render();
    const lead = el.querySelector('#a app-meta-chip .visually-hidden')!;
    expect(lead.textContent).toBe(', ');
    expect(el.querySelector('#a')!.textContent).toBe('Missing, 11 copies');
  });

  it('OWN-170 (c): lead off renders no hidden comma; an aria-hidden chip keeps the attribute (the spoken text lives elsewhere)', () => {
    const el = render();
    const chip = el.querySelector('#b app-meta-chip')!;
    expect(chip.querySelector('.visually-hidden')).toBeNull();
    expect(chip.getAttribute('aria-hidden')).toBe('true');
    expect(chip.textContent).toBe('52%');
  });

  it('OWN-170 (b): an optional icon renders before the text', () => {
    const el = render();
    const chip = el.querySelector('#c app-meta-chip')!;
    expect(chip.querySelector('app-icon')).not.toBeNull();
    expect(chip.querySelector('app-icon')!.nextElementSibling!.classList).toContain('t');
  });
});
