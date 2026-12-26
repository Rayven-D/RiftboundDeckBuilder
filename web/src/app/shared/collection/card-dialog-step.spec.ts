/**
 * SPEC-007 0.43 COLL-136 (H-1471) in the rendered Collection card dialog: Previous card / Next card in the head and in
 * the phone step bar (the CSS shows one or the other; jsdom renders both), the disabled ends with no wrap, the `[` / `]`
 * keys, and no step while a text field (the Tags field, COLL-128) has focus. The page's sequence (sort, filter, search,
 * place) is covered in collection-page.spec.ts.
 */
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import committedSnapshot from '../../../../../data/cards.json';
import type { CardSnapshotFile } from '../../core/cards/card-snapshot';
import type { PlayableCard } from '../../core/decks/types';
import { CardDialog, CardDialogData } from './card-dialog';
import { CardDetail } from './collection-view';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const cards = (committedSnapshot as unknown as CardSnapshotFile).cards as PlayableCard[];
const ORDER = ['e1', 'e2', 'e3'];

function detail(id: string): CardDetail {
  const card = cards[ORDER.indexOf(id)];
  return {
    tile: { standIn: false, thumbnailUrl: null, fullUrl: null, cardKey: card.cardKey },
    card: { name: card.name, card },
    printingLabel: `P-${id}`,
    printingCount: '1 copy',
    rarityLine: null,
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
}

let keys: Subject<KeyboardEvent>;

function render(entryId: string, order: readonly string[] = ORDER) {
  keys = new Subject<KeyboardEvent>();
  const data: CardDialogData = {
    entryId,
    detail: (id) => (ORDER.includes(id) ? detail(id) : null),
    neighbour: (id, step) => {
      const i = order.indexOf(id);
      return i < 0 ? null : (order[i + step] ?? null);
    },
    stepping: true,
  };
  TestBed.configureTestingModule({
    imports: [CardDialog],
    providers: [
      provideRouter([]),
      { provide: MAT_DIALOG_DATA, useValue: data },
      {
        provide: MatDialogRef,
        useValue: {
          close: () => undefined,
          disableClose: false,
          backdropClick: () => new Subject<MouseEvent>(),
          keydownEvents: () => keys,
          afterClosed: () => new Subject<unknown>(),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(CardDialog);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return {
    el,
    fixture,
    title: () => text(el.querySelector('h2.title')),
    head: (name: string) => el.querySelector<HTMLButtonElement>(`.head-actions button[aria-label="${name}"]`)!,
    bar: (name: string) => el.querySelector<HTMLButtonElement>(`.step-bar button[aria-label="${name}"]`)!,
    key: (key: string, target: EventTarget | null = el) => {
      const e = new KeyboardEvent('keydown', { key, cancelable: true });
      Object.defineProperty(e, 'target', { value: target });
      keys.next(e);
      fixture.detectChanges();
      return e;
    },
  };
}

describe('SPEC-007 COLL-136 Previous card / Next card in the Collection card dialog (H-1471)', () => {
  it('COLL-136 AC 89: Previous card is disabled on the first tile, Next card steps in place, and is disabled on the last (no wrap)', () => {
    const d = render('e1');
    expect(d.title()).toBe(cards[0].name);
    expect(d.head('Previous card').disabled).toBe(true);
    expect(d.head('Next card').disabled).toBe(false);
    d.head('Next card').click();
    d.fixture.detectChanges();
    expect(d.title()).toBe(cards[1].name);
    expect(text(d.el.querySelector('p.printing'))).toContain('P-e2');
    d.head('Next card').click();
    d.fixture.detectChanges();
    expect(d.title()).toBe(cards[2].name);
    expect(d.head('Next card').disabled).toBe(true);
    d.head('Next card').click();
    d.fixture.detectChanges();
    expect(d.title()).toBe(cards[2].name);
  });

  it('COLL-136 AC 89: `[` steps to the previous tile and `]` to the next; at an end the key does nothing', () => {
    const d = render('e2');
    d.key('[');
    expect(d.title()).toBe(cards[0].name);
    d.key('[');
    expect(d.title()).toBe(cards[0].name);
    d.key(']');
    d.key(']');
    expect(d.title()).toBe(cards[2].name);
  });

  it('COLL-136 AC 89: with one tile shown both buttons are disabled', () => {
    const d = render('e2', ['e2']);
    expect(d.head('Previous card').disabled).toBe(true);
    expect(d.head('Next card').disabled).toBe(true);
    expect(d.bar('Previous card').disabled).toBe(true);
    expect(d.bar('Next card').disabled).toBe(true);
  });

  it('COLL-136 AC 91: the phone step bar has the visible labels Previous / Next with the accessible names, last in tab order', () => {
    const d = render('e1');
    const prev = d.bar('Previous card');
    const next = d.bar('Next card');
    expect(text(prev)).toBe('Previous');
    expect(text(next)).toBe('Next');
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);
    // Last in the tab order: the bar's buttons are the dialog's last focusable elements, after the body.
    const focusable = [...d.el.querySelectorAll<HTMLElement>('button, a[href], input, select, [tabindex]:not([tabindex="-1"])')];
    expect(focusable.slice(-2)).toEqual([prev, next]);
    // The head's own buttons carry the class the phone CSS hides (no Previous / Next in the sheet's head).
    expect(d.head('Previous card').classList).toContain('head-step');
    expect(d.head('Next card').classList).toContain('head-step');
    next.click();
    d.fixture.detectChanges();
    expect(d.title()).toBe(cards[1].name);
    expect(d.bar('Previous card').disabled).toBe(false);
  });

  it('COLL-136 AC 91 / (e): `[` typed in a text field of the dialog (the Tags field) is entered and does not step', () => {
    const d = render('e2');
    const input = document.createElement('input');
    const e = d.key('[', input);
    expect(e.defaultPrevented).toBe(false);
    expect(d.title()).toBe(cards[1].name);
    const e2 = d.key(']', input);
    expect(e2.defaultPrevented).toBe(false);
    expect(d.title()).toBe(cards[1].name);
    // From the dialog itself (not a field) the key steps.
    d.key(']');
    expect(d.title()).toBe(cards[2].name);
  });

  it.each(['head', 'bar'] as const)('COLL-136 / H-2154: in the %s, a press that reaches the first or the last tile moves the focus to the other button; before the end it stays', (pair) => {
    const d = render('e1');
    // The style sheet hides the bar at jsdom's width, and jsdom puts no focus on what is hidden.
    d.el.querySelector<HTMLElement>('.step-bar')!.style.display = 'flex';
    const press = (name: string) => {
      d[pair](name).focus();
      d[pair](name).click();
      d.fixture.detectChanges();
    };
    press('Next card');
    expect(document.activeElement).toBe(d[pair]('Next card'));
    press('Next card');
    expect(d[pair]('Next card').disabled).toBe(true);
    expect(document.activeElement).toBe(d[pair]('Previous card'));
    press('Previous card');
    expect(document.activeElement).toBe(d[pair]('Previous card'));
    press('Previous card');
    expect(d[pair]('Previous card').disabled).toBe(true);
    expect(document.activeElement).toBe(d[pair]('Next card'));
  });

  it('COLL-136 / H-2154: a step by key, or a press on a button without the focus, never moves the focus', () => {
    const d = render('e2');
    const close = d.el.querySelector<HTMLButtonElement>('.close-button')!;
    close.focus();
    d.key(']');
    expect(d.title()).toBe(cards[2].name);
    expect(document.activeElement).toBe(close);
    d.key('[');
    d.head('Previous card').click();
    d.fixture.detectChanges();
    expect(d.title()).toBe(cards[0].name);
    expect(d.head('Previous card').disabled).toBe(true);
    expect(document.activeElement).toBe(close);
  });

  it('COLL-136 (h): an entry no longer among the tiles shown keeps the dialog on it with both buttons disabled', () => {
    const d = render('e3', ['e1', 'e2']);
    expect(d.title()).toBe(cards[2].name);
    expect(d.head('Previous card').disabled).toBe(true);
    expect(d.head('Next card').disabled).toBe(true);
    d.key('[');
    expect(d.title()).toBe(cards[2].name);
  });
});
