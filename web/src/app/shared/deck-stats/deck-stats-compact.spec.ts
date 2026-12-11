/**
 * The compact Deck stats card for the Deck detail header and its dialog (RJ 2026-12-01).
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { computeDeckStats, type DeckStats } from '../../core/decks/deck-stats';
import { statsFixtureCatalog, statsFixtureDeck } from '../../core/decks/deck-stats-fixtures';
import { DeckStatsCompact, openDeckStats } from './deck-stats-compact';

const sample = () => computeDeckStats(statsFixtureDeck(), statsFixtureCatalog().cards);
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

@Component({
  imports: [DeckStatsCompact],
  template: `<app-deck-stats-compact [stats]="stats()" (expand)="expanded = expanded + 1" />`,
})
class Host {
  readonly stats = signal<DeckStats | null>(sample());
  expanded = 0;
}

async function render(stats: DeckStats | null = sample()) {
  TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
  const f = TestBed.createComponent(Host);
  f.componentInstance.stats.set(stats);
  f.detectChanges();
  await f.whenStable();
  return f;
}

describe('DeckStatsCompact (RJ 2026-12-01)', () => {
  it('shows the count and average might, a mini energy chart and the domain bar', async () => {
    const f = await render();
    const el = f.nativeElement as HTMLElement;
    expect(text(el.querySelector('h2'))).toBe('Deck stats');
    expect(text(el.querySelector('.line'))).toBe('13 cards, Average might 2.2');
    expect(el.querySelectorAll('.bars .col').length).toBe(9);
    expect(el.querySelectorAll('.stack .seg').length).toBe(5);
    // The drawn charts are hidden from screen readers; one sentence per chart stands in.
    expect(el.querySelector('.bars')!.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.stack')!.getAttribute('aria-hidden')).toBe('true');
    expect(text(el.querySelectorAll(':not(app-meta-chip) > .visually-hidden')[0])).toMatch(/^Energy: 0: 2, 1: 3/);
    expect(text(el.querySelectorAll(':not(app-meta-chip) > .visually-hidden')[1])).toMatch(/^Domains: /);
  });

  it('Expand emits once per click and says it opens a dialog', async () => {
    const f = await render();
    const btn = (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.expand')!;
    expect(text(btn)).toBe('Expand');
    expect(btn.getAttribute('aria-haspopup')).toBe('dialog');
    btn.click();
    expect(f.componentInstance.expanded).toBe(1);
  });

  it('HOME-041 / Brief H-786 §1.4: expandable false renders no Expand control (Home example); the charts stay', async () => {
    TestBed.configureTestingModule({});
    const f = TestBed.createComponent(DeckStatsCompact);
    f.componentRef.setInput('stats', sample());
    f.componentRef.setInput('expandable', false);
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.expand')).toBeNull();
    expect(el.querySelector('button')).toBeNull();
    expect(text(el.querySelector('.line'))).toBe('13 cards, Average might 2.2');
    expect(el.querySelectorAll('.bars .col').length).toBe(9);
  });

  it('card data not loaded / no Main Deck cards: one line, no charts', async () => {
    for (const [stats, line] of [
      [null, "Stats need the card data, which isn't loaded."],
      [computeDeckStats({ ...statsFixtureDeck(), champion: null, main: [] }, statsFixtureCatalog().cards), 'No Main Deck cards yet.'],
    ] as const) {
      TestBed.resetTestingModule();
      const f = await render(stats);
      const el = f.nativeElement as HTMLElement;
      expect(text(el.querySelector('.line'))).toBe(line);
      expect(el.querySelector('.bars')).toBeNull();
      expect(el.querySelector('.stack')).toBeNull();
      expect(el.querySelector('.expand')).not.toBeNull();
    }
  });

  it('the dialog shows the full section, embedded (no second heading or frame), and follows the stats', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
    const stats = signal<DeckStats | null>(sample());
    const ref = openDeckStats(TestBed.inject(MatDialog), stats);
    await new Promise((r) => setTimeout(r));
    TestBed.tick();
    const box = document.querySelector('mat-dialog-container')!;
    expect(Array.from(box.querySelectorAll('h2')).map(text)).toEqual(['Deck stats']);
    expect(box.querySelector('app-deck-stats .stats--embedded')).not.toBeNull();
    expect(box.querySelectorAll('app-deck-stats .chart .col').length).toBe(9);
    stats.set(null);
    TestBed.tick();
    expect(text(box.querySelector('app-deck-stats .body'))).toBe("Stats need the card data, which isn't loaded.");
    ref.close();
  });
});
