/**
 * Tournaments before real data (SPEC-004 CAT-080; H-789, Brief H-786 §3.6; H-1420 H10 / H11 no lede, no line): Home's example Top 8 panel in
 * the shared wrapper, labelled "example", inert, no deck controls, signed in or out.
 */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { TournamentsPage } from './tournaments-page';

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
    it(`CAT-080 / H-1420 H10 H11 ${signedIn ? 'signed in' : 'signed out'}: the h1 then the example Top 8 panel (no lede, no "Winning decks will appear here." line), captioned with the "Example" chip, with its body inert and no tab stop or deck control; no empty-state box`, () => {
      const el = render(signedIn);
      expect(text(el.querySelector('h1'))).toBe('Tournaments');
      expect(el.querySelector('.page-lede')).toBeNull();
      expect(el.querySelector('p.example-line')).toBeNull();
      expect(text(el)).not.toContain('Winning decks will appear here.');
      expect(text(el)).not.toContain('Recent events and their Top 8 decks.');
      const figure = el.querySelector('figure.panel')!;
      expect(el.querySelector('h1')!.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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

  it('H-1420 HOME-C4: Top 8 rows name the event without "Example " and carry no per-row "Top 8" chip', () => {
    const el = render(false);
    const rows = Array.from(el.querySelectorAll('details.event .event-summary'));
    expect(rows.map((r) => text(r.querySelector('.event-name')))).toEqual(['Regional Championship', 'Regional Qualifier', 'Store Championship']);
    for (const r of rows) {
      expect(r.querySelector('app-meta-chip')).toBeNull();
      expect(text(r)).not.toContain('Top 8');
    }
  });
});
