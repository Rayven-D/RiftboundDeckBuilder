/**
 * Tournaments before real data (SPEC-004 CAT-080; H-789, Brief H-786 §3.6): one line and Home's example Top 8 panel in
 * the shared wrapper, labelled "example", inert, no deck controls, signed in or out.
 */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { TOURNAMENTS_EXAMPLE_LINE, TournamentsPage } from './tournaments-page';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

function render(deckControls: boolean): HTMLElement {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: SignInGate, useValue: { deckControls: () => deckControls } }],
  });
  const fixture = TestBed.createComponent(TournamentsPage);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('TournamentsPage (CAT-080)', () => {
  for (const signedIn of [false, true]) {
    it(`CAT-080 ${signedIn ? 'signed in' : 'signed out'}: the line "Winning decks will appear here." then the example Top 8 panel, captioned with the "Example" chip, with its body inert and no tab stop or deck control; no empty-state box`, () => {
      const el = render(signedIn);
      expect(text(el.querySelector('h1'))).toBe('Tournaments');
      expect(TOURNAMENTS_EXAMPLE_LINE).toBe('Winning decks will appear here.');
      const line = el.querySelector('p.example-line')!;
      expect(text(line)).toBe(TOURNAMENTS_EXAMPLE_LINE);
      const figure = el.querySelector('figure.panel')!;
      expect(line.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // CAT-080: the caption's own text is exactly the place and the Example chip (the chip's hidden ", " included).
      expect(text(figure.querySelector('.panel-caption'))).toBe('Rift Builder / Tournaments, Example');
      expect(figure.querySelector('.panel-caption .sr-zero')).toBeNull();
      // The text alternative follows the caption in flow (.sr-zero), so Chrome reads no space before its "." (H-1219).
      expect(text(figure.querySelector('figcaption > .visually-hidden.sr-zero'))).toMatch(/^\. Example: .+\.$/);
      expect(figure.querySelector('figcaption')!.closest('[inert]')).toBeNull();
      expect(figure.querySelector('.panel-body')!.hasAttribute('inert')).toBe(true);
      expect(figure.querySelector('.panel-body app-top-eight-panel')).not.toBeNull();
      const focusable = Array.from(
        el.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]'),
      ).filter((n) => !n.closest('[inert]'));
      expect(focusable).toHaveLength(0);
      expect(text(el)).not.toMatch(/Add to your decks|In your decks/);
      expect(el.querySelector('app-empty-state')).toBeNull();
    });
  }
});
