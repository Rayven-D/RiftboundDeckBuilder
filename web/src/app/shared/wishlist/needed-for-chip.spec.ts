/**
 * H-1052 (SPEC-016 WISH-060): the "Needed for" chip shows the deck name on narrow tiles. The lead-in "Needed for"
 * is hidden by a container query below 12rem (6 columns at 1440, phones), so only the name is cut with an ellipsis.
 * The pixel check at 1440 is a real-browser one; here: the markup, the text and the rule that hides the lead-in.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { NeededForChip } from './wishlist-tile';

@Component({
  imports: [NeededForChip],
  template: `<app-needed-for-chip [text]="text()" [title]="text()" />`,
})
class Host {
  readonly text = signal('Needed for Generated Open');
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  return { fixture, chip: fixture.nativeElement.querySelector('app-needed-for-chip') as HTMLElement };
}

const css = () => Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join(' ');

describe('NeededForChip (H-1052, WISH-060)', () => {
  it('WISH-060 / H-1052: one deck → lead-in and deck name in separate spans; the text still reads "Needed for <deck>"', () => {
    const { chip } = render();
    expect(chip.querySelector('.lead')!.textContent).toBe('Needed for ');
    expect(chip.querySelector('.rest')!.textContent).toBe('Generated Open');
    expect(chip.textContent!.replace(/\s+/g, ' ').trim()).toBe('Needed for Generated Open');
    // WISH-060: the full text in the tooltip; the tile's accessible name carries it (the chip is aria-hidden).
    expect(chip.getAttribute('title')).toBe('Needed for Generated Open');
    expect(chip.getAttribute('aria-hidden')).toBe('true');
  });

  it('WISH-060 / H-1052: "Needed for 2 decks" splits the same way', () => {
    const { fixture, chip } = render();
    fixture.componentInstance.text.set('Needed for 2 decks');
    fixture.detectChanges();
    expect(chip.querySelector('.rest')!.textContent).toBe('2 decks');
  });

  it('H-1052: the chip is a size container; below 12rem the lead-in is visually hidden, and the name ends in an ellipsis', () => {
    render();
    const all = css();
    expect(all).toMatch(/container-type:\s*inline-size/);
    expect(all).toMatch(/@container\s*\(max-width:\s*12rem\)\s*\{\s*\.lead\[_ngcontent-[^\]]+\]\s*\{[^}]*clip-path:\s*inset\(50%\)/);
    expect(all).toMatch(/\.text\[_ngcontent-[^\]]+\]\s*\{[^}]*text-overflow:\s*ellipsis/);
  });
});
