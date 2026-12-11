/**
 * `app-editor-result` (SPEC-006 DECK-125, DECK-146, DECK-147; ACs 63 and 65; H-789, Brief H-786 §3.1, §3.5): the
 * "In deck" badge, full-colour art in every state, and the accessible name that carries what the compact phone tile
 * does not show. Layout (three across, the 44 px Add) is checked in a real browser (e2e/redesign-h789.e2e.ts).
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EditorResult, EditorResultView, resultAccessibleName } from './editor-result';

const RUSH: EditorResultView = {
  cardKey: 'lightning rush',
  name: 'Lightning Rush',
  imageUrl: null,
  landscape: false,
  inDeck: 2,
  ownership: ['Own 6', '2 in deck'],
  addLabel: 'Add Lightning Rush to Main Deck',
  banned: null,
};
const VOID: EditorResultView = {
  ...RUSH,
  cardKey: 'void gate',
  name: 'Void Gate',
  inDeck: 0,
  ownership: ['Not owned'],
  addLabel: 'Add Void Gate to Main Deck',
};

@Component({
  imports: [EditorResult],
  template: `<app-editor-result [result]="result()" />`,
})
class Host {
  readonly result = signal<EditorResultView>(RUSH);
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('EditorResult (DECK-146, DECK-147)', () => {
  it('DECK-146 / DECK-147 / SPEC-006 AC 65: the accessible name is the name, the ownership text as a list, then "in deck"', () => {
    expect(resultAccessibleName(RUSH)).toBe('Lightning Rush, Own 6, 2 in deck, in deck');
    expect(resultAccessibleName(VOID)).toBe('Void Gate, Not owned');
    expect(resultAccessibleName({ ...RUSH, ownership: ['Own 3', '2 in deck', '1 free'] })).toBe(
      'Lightning Rush, Own 3, 2 in deck, 1 free, in deck',
    );
    expect(resultAccessibleName({ ...VOID, banned: 'Banned' })).toBe('Void Gate, Banned, Not owned');
  });

  it('DECK-146 / SPEC-006 AC 63: a card in the draft shows the "In deck" badge (text and check icon) apart from ×n; one with none shows neither; the art is always full colour; removing the copies drops the badge at once', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const badge = el.querySelector('.art .in-deck')!;
    expect(text(badge)).toBe('In deck');
    expect(badge.querySelector('app-icon')).not.toBeNull();
    expect(badge.getAttribute('aria-hidden')).toBe('true');
    expect(text(el.querySelector('.art .badge'))).toBe('×2');
    expect(el.querySelector('app-card-art .art')!.classList).toContain('art--full');
    const body = el.querySelector('button.body')!;
    expect(body.getAttribute('aria-label')).toMatch(/, in deck$/);
    expect(body.getAttribute('aria-haspopup')).toBe('dialog');
    // DECK-125 v0.36 (H-1212): "Own 6" with the chip "2 in deck", no "·".
    expect(el.querySelector('.own')!.firstChild!.textContent!.trim()).toBe('Own 6');
    expect(Array.from(el.querySelectorAll('.own app-meta-chip')).map((c) => text(c))).toEqual(['2 in deck']);
    expect(el.querySelector('.own')!.textContent).not.toContain('·');
    // DECK-147: Add stays its own button with its accessible name (icon only on phones, CSS).
    expect(el.querySelector('button.add')!.getAttribute('aria-label')).toBe('Add Lightning Rush to Main Deck');

    fixture.componentInstance.result.set({ ...RUSH, inDeck: 0, ownership: ['Own 6', '0 in deck'] });
    fixture.detectChanges();
    expect(el.querySelector('.in-deck')).toBeNull();
    expect(el.querySelector('.art .badge')).toBeNull();
    expect(el.querySelector('app-card-art .art')!.classList).toContain('art--full');
    expect(body.getAttribute('aria-label')).toBe('Lightning Rush, Own 6, 0 in deck');

    fixture.componentInstance.result.set(VOID);
    fixture.detectChanges();
    expect(el.querySelector('.in-deck')).toBeNull();
    expect(el.querySelector('app-card-art .art')!.classList).toContain('art--full');
  });

  it('DECK-125 / DECK-146 / DECK-147 / COLL-125 / SPEC-006 AC 68: ×n is the shared count badge from 1 copy, stacked 24 px up over the "In deck" pill (bottom edge at 28 px), and it bumps when the count goes up', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.result.set({ ...RUSH, inDeck: 1, ownership: ['Own 6', '1 in deck'] });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    // The same component as every other host (COLL-125: one shared badge), shown at 1 together with the pill.
    expect(text(el.querySelector('.art > app-count-badge .badge'))).toBe('×1');
    expect(el.querySelector('.art .in-deck')).not.toBeNull();
    const styles = ((EditorResult as unknown as { ɵcmp: { styles?: string[] } }).ɵcmp.styles ?? []).join(' ').replace(/\s+/g, ' ').replace(/%NS%/g, '');
    expect(styles).toMatch(/\.art[^{]* \{[^}]*--count-badge-lift: 24px;/);
    // The pill keeps its place: 20 px tall, 4 px in from the art's bottom-left.
    expect(styles).toMatch(/\.in-deck[^{]* \{ position: absolute; bottom: 4px; left: 4px;[^}]*height: 20px;/);
    expect(el.querySelector('.badge')!.classList).not.toContain('bump');

    fixture.componentInstance.result.set({ ...RUSH, inDeck: 2 });
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    expect(text(el.querySelector('.art .badge'))).toBe('×2');
    expect(el.querySelector('.art .badge')!.classList).toContain('bump');

    fixture.componentInstance.result.set({ ...RUSH, inDeck: 0, ownership: ['Own 6', '0 in deck'] });
    fixture.detectChanges();
    expect(el.querySelector('app-count-badge')).toBeNull();
    expect(el.querySelector('.in-deck')).toBeNull();
  });
});
