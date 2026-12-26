/**
 * SPEC-018 FRND-043 / FRND-044 (H-833): the card dialog's Friends section, card-level hiding (every printing of the
 * card name, by cardKey).
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { CardDialog, CardDialogData } from './card-dialog';
import { CardDetail } from './collection-view';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

const detail = {
  tile: { standIn: false, thumbnailUrl: null, fullUrl: null, cardKey: 'ion arc' },
  card: { name: 'Ion Arc', card: { category: 'spell', isChampionUnit: null, domains: ['fury'], stats: { energy: 2, might: null, cost: null, power: 1 }, keywords: [], text: '' } },
  printingLine: 'OGN-012 · 3 copies',
  excludedLine: null,
  details: null,
  ownedHeading: null,
  printings: [],
  lockedIn: [],
  couldFit: [],
  couldFitEmpty: 'None of your decks use this card.',
  decksUnreadable: false,
  ban: null,
} as unknown as CardDetail;

function render(withControl: boolean) {
  const hidden = signal(false);
  const calls: [string, boolean][] = [];
  const data: CardDialogData = {
    entryId: 'e1',
    detail: () => detail,
    neighbour: () => null,
    stepping: false,
    ...(withControl
      ? {
          hidden: (k: string) => k === 'ion arc' && hidden(),
          onHide: (k: string, hide: boolean) => {
            calls.push([k, hide]);
            hidden.set(hide);
          },
        }
      : {}),
  };
  const ref = {
    close: () => undefined,
    disableClose: false,
    backdropClick: () => new Subject<MouseEvent>(),
    keydownEvents: () => new Subject<KeyboardEvent>(),
    afterClosed: () => new Subject<unknown>(),
  };
  TestBed.configureTestingModule({
    imports: [CardDialog],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: ref },
    ],
  });
  const fixture = TestBed.createComponent(CardDialog);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, calls };
}

describe('SPEC-018 card dialog Friends section (FRND-043, H-833)', () => {
  it('FRND-043: a visible card offers "Hide from friends" without a helper line (C30); pressing it hides the cardKey', () => {
    const { fixture, el, calls } = render(true);
    const section = el.querySelector('section.friends')!;
    expect(text(section.querySelector('h3'))).toBe('Friends');
    expect(section.querySelector('p')).toBeNull();
    const button = section.querySelector('button')!;
    expect([text(button), button.getAttribute('aria-describedby')]).toEqual(['Hide from friends', null]);
    expect(el.querySelector('app-hidden-badge')).toBeNull();
    button.click();
    fixture.detectChanges();
    expect(calls).toEqual([['ion arc', true]]);
    expect(text(el.querySelector('section.friends p'))).toBe('Hidden from friends.');
    expect(text(el.querySelector('section.friends button'))).toBe('Show to friends');
    expect(text(el.querySelector('app-hidden-badge'))).toBe('Hidden from friends');
  });

  it('FRND-043: Show to friends shows the card again', () => {
    const { fixture, el, calls } = render(true);
    el.querySelector<HTMLButtonElement>('section.friends button')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('section.friends button')!.click();
    fixture.detectChanges();
    expect(calls).toEqual([['ion arc', true], ['ion arc', false]]);
    expect(text(el.querySelector('section.friends button'))).toBe('Hide from friends');
  });

  it('FRND-043 / H-2149: the focus stays on the button when its words change, both ways', () => {
    const { fixture, el } = render(true);
    document.body.appendChild(el);
    const button = el.querySelector<HTMLButtonElement>('section.friends button')!;
    button.focus();
    for (const words of ['Show to friends', 'Hide from friends']) {
      (document.activeElement as HTMLElement).click();
      fixture.detectChanges();
      expect(document.activeElement).toBe(button);
      expect(text(button)).toBe(words);
      expect(el.querySelectorAll('section.friends button')).toHaveLength(1);
    }
  });

  it('FRND-043: without the page wiring (e.g. a guest) there is no Friends section', () => {
    const { el } = render(false);
    expect(el.querySelector('section.friends')).toBeNull();
  });
});
