/**
 * Tournaments before real data (SPEC-004 CAT-080; H-789, Brief H-786 §3.6; H-1420 H10 / H11 no lede, no line): Home's Top 8 panel of one
 * real event (H-2000) in the shared wrapper, labelled "Real results", inert, no deck controls, signed in or out.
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
    it(`CAT-080 / H-1420 H10 H11 ${signedIn ? 'signed in' : 'signed out'}: the h1 then the real Top 8 panel (no lede, no "Winning decks will appear here." line), captioned with the "Real results" chip, with its body inert and no tab stop or deck control; no empty-state box`, () => {
      const el = render(signedIn);
      expect(text(el.querySelector('h1'))).toBe('Tournaments');
      expect(el.querySelector('.page-lede')).toBeNull();
      expect(el.querySelector('p.example-line')).toBeNull();
      expect(text(el)).not.toContain('Winning decks will appear here.');
      expect(text(el)).not.toContain('Recent events and their Top 8 decks.');
      const figure = el.querySelector('figure.panel')!;
      expect(el.querySelector('h1')!.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // CAT-080: the caption's own text is exactly the place and the chip (the chip's hidden ", " included).
      expect(text(figure.querySelector('.panel-caption'))).toBe('Rift Builder / Tournaments, Real results');
      expect(figure.querySelector('.panel-caption .sr-zero')).toBeNull();
      // The text alternative follows the caption in flow (.sr-zero), so Chrome reads no space before its "." (H-1219).
      expect(text(figure.querySelector('figcaption > .visually-hidden.sr-zero'))).toBe(
        ". Results of the Riftbound Regional Championship: Europe, Nov 6, 2026 to Nov 8, 2026, as published by Riot Games: 1st Kennen; 2nd, 3rd and 4th Riven; 5th Kai'Sa; 6th Riven; 7th and 8th Kennen.",
      );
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

  it('CAT-080 / SPEC-004 AC 27: one real event, always open: its name and dates, eight placings with their Legends, the source line; no player name, no expand control, none of the old examples', () => {
    const el = render(false);
    const panel = el.querySelector('app-top-eight-panel')!;
    expect(text(panel.querySelector('.event-name'))).toBe('Riftbound Regional Championship: Europe');
    expect(text(panel.querySelector('.event-when'))).toBe('Nov 6, 2026 to Nov 8, 2026');
    const entries = Array.from(panel.querySelectorAll('.entry'));
    expect(entries.map((e) => text(e.querySelector('.placing')))).toEqual(['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th']);
    expect(entries.map((e) => text(e.querySelector('.legend')))).toEqual(['Kennen', 'Riven', 'Riven', 'Riven', "Kai'Sa", 'Riven', 'Kennen', 'Kennen']);
    // Named placeholders until the pictures are there (HOME-081).
    expect(entries.map((e) => text(e.querySelector('.placeholder:not(.dimmed)')))).toEqual(entries.map((e) => text(e.querySelector('.legend'))));
    expect(text(panel.querySelector('.source'))).toBe('Source: Riot Games, Best Ofs for the European Championship, Nov 11, 2026. Played before the Nov 23, 2026 bans.');
    expect(panel.querySelector('details, summary, a, button')).toBeNull();
    expect(text(el)).not.toMatch(/ASC Evansrhim|Sonecon|DiamondHat|BQO Caravaggio|CTCG DZiden|lets see lol|HXN Gonkra|On Curve Willy|Player \d|Example|Regional Qualifier|Store Championship|\d\s?%/);
  });

  // The CAT-030 list and the loading of event files (CAT-020) are not built yet.
  it.todo('CAT-080 / SPEC-004 AC 28: with one event loaded the panel is gone and the CAT-030 list shows each pilot as published');
});
