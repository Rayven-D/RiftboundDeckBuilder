/**
 * The Deck stats section (H-730): SPEC-005 OWN-131…137 ACs 55, 57, 58 and the editor disclosure (SPEC-006 DECK-145,
 * Brief H-731 §3.1). Engine figures are in core/decks/deck-stats.spec.ts.
 */
import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { computeDeckStats, type DeckStats } from '../../core/decks/deck-stats';
import { statsFixtureCatalog, statsFixtureDeck } from '../../core/decks/deck-stats-fixtures';
import { cssRules } from '../testing/css-rules';
import { DeckStatsSection } from './deck-stats';
import { categoryFill } from './deck-stats-view';

@Component({
  imports: [DeckStatsSection],
  template: `<app-deck-stats [stats]="stats()" [disclosure]="disclosure()" /><button id="outside">outside</button>`,
})
class Host {
  readonly stats = signal<DeckStats | null>(null);
  readonly disclosure = signal(false);
}

const fixtureStats = () => computeDeckStats(statsFixtureDeck(), statsFixtureCatalog().cards);
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const row = (e: Element) => Array.from(e.children).map(text).filter(Boolean).join(' ');

let fixture: ComponentFixture<Host>;
let el: HTMLElement;

async function mount(stats: DeckStats | null = fixtureStats(), disclosure = false): Promise<void> {
  TestBed.configureTestingModule({ imports: [Host] });
  fixture = TestBed.createComponent(Host);
  fixture.componentInstance.stats.set(stats);
  fixture.componentInstance.disclosure.set(disclosure);
  document.body.appendChild(fixture.nativeElement);
  await settle();
  el = fixture.nativeElement as HTMLElement;
}

async function settle(): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((r) => setTimeout(r, 0));
  fixture.detectChanges();
}

afterEach(() => fixture?.nativeElement.remove());

const cols = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.chart .col'));
const col = (label: string) => cols().find((c) => c.dataset['key'] === label)!;
const tip = () => el.querySelector('.tip');
const tipLines = () => [text(el.querySelector('.tip-h')), ...Array.from(el.querySelectorAll('.tip-line')).map(text)].filter(Boolean);

function pointer(target: Element, type: string, pointerType: string): void {
  const e = new MouseEvent(type, { bubbles: type !== 'pointerenter' && type !== 'pointerleave' });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  target.dispatchEvent(e);
}

async function tap(target: HTMLElement): Promise<void> {
  pointer(target, 'pointerdown', 'touch');
  target.focus();
  target.click();
  await settle();
}

async function key(target: HTMLElement, k: string): Promise<void> {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  await settle();
}

describe('SPEC-005 OWN-131 / OWN-133 energy bars and tooltip (AC 54, AC 55)', () => {
  it('OWN-131 bars 0, 1 … 7, 8+, each with its count above and level below; empty levels drawn as a tick', async () => {
    await mount();
    expect(cols().map((c) => text(c.querySelector('.level')))).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8+']);
    expect(cols().map((c) => text(c.querySelector('.count')))).toEqual(['2', '3', '4', '2', '1', '0', '0', '0', '1']);
    expect(col('5').querySelector('.tick')).not.toBeNull();
    expect(col('5').querySelector('.bar')).toBeNull();
    // OWN-132 order in bar 2, bottom up (column-reverse): Fury, Calm, Fury + Calm, each with its pattern class.
    expect(Array.from(col('2').querySelectorAll('.seg')).map((s) => s.className.match(/fill--[\w-]+/)![0])).toEqual(['fill--solid', 'fill--dots', 'fill--bands']);
    // One scale: bar 2 (4 copies) is full height, bar 1 (3 copies) is 75%.
    expect((col('2').querySelector('.bar') as HTMLElement).style.height).toContain('100%');
    expect((col('1').querySelector('.bar') as HTMLElement).style.height).toContain('75%');
  });

  it('OWN-133 (c) hover on bar 2 opens the exact ratios; moving onto the tooltip keeps it; Escape closes', async () => {
    await mount();
    pointer(col('2'), 'pointerenter', 'mouse');
    await settle();
    expect(tipLines()).toEqual(['Energy 2: 4 cards', 'Fury: 1 of 4 (25%)', 'Calm: 2 of 4 (50%)', 'Fury + Calm: 1 of 4 (25%)']);
    pointer(col('2'), 'pointerleave', 'mouse');
    pointer(tip()!, 'pointerenter', 'mouse');
    await new Promise((r) => setTimeout(r, 200));
    await settle();
    expect(tip()).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(tip()).toBeNull();
  });

  it('OWN-133 (c) leaving the bar (not onto the tooltip) closes it', async () => {
    await mount();
    pointer(col('3'), 'pointerenter', 'mouse');
    await settle();
    expect(tipLines()[0]).toBe('Energy 3: 2 cards');
    pointer(col('3'), 'pointerleave', 'mouse');
    await new Promise((r) => setTimeout(r, 200));
    await settle();
    expect(tip()).toBeNull();
  });

  it('OWN-133 (d) tap opens bar 2, tapping bar 3 moves it, tapping the same bar or outside closes it', async () => {
    await mount();
    await tap(col('2'));
    expect(tipLines()[0]).toBe('Energy 2: 4 cards');
    await tap(col('3'));
    expect(tipLines()).toEqual(['Energy 3: 2 cards', 'No domain: 2 of 2 (100%)']);
    await tap(col('3'));
    expect(tip()).toBeNull();
    await tap(col('8+'));
    expect(tipLines()).toEqual(['Energy 8+: 1 card', 'Chaos: 1 of 1 (100%)', 'Off-domain']); // H-1422 E16
    pointer(document.getElementById('outside')!, 'pointerdown', 'touch');
    await settle();
    expect(tip()).toBeNull();
  });

  it('OWN-133 (e) one tab stop; focus opens the tooltip; Right / End / Home move; bar 5 reads "Energy 5: 0 cards"; Escape hides', async () => {
    await mount();
    expect(cols().map((c) => c.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1, -1]);
    cols()[0].focus();
    await settle();
    expect(tipLines()).toEqual(['Energy 0: 2 cards', 'Calm: 2 of 2 (100%)']);
    for (let i = 0; i < 5; i++) await key(document.activeElement as HTMLElement, 'ArrowRight');
    expect(document.activeElement).toBe(col('5'));
    expect(tipLines()).toEqual(['Energy 5: 0 cards']);
    expect(cols().map((c) => c.tabIndex).filter((t) => t === 0)).toHaveLength(1);
    await key(col('5'), 'End');
    expect(document.activeElement).toBe(col('8+'));
    await key(col('8+'), 'Home');
    expect(document.activeElement).toBe(col('0'));
    await key(col('0'), 'Escape');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(tip()).toBeNull();
    expect(document.activeElement).toBe(col('0'));
    await key(col('0'), 'ArrowRight');
    expect(tipLines()[0]).toBe('Energy 1: 3 cards');
  });

  it('OWN-136 (d) / (e) each bar is named "Energy n: t cards" and described by the tooltip lines; the tooltip is no live region', async () => {
    await mount();
    expect(col('2').getAttribute('aria-label')).toBe('Energy 2: 4 cards');
    const desc = document.getElementById(col('2').getAttribute('aria-describedby')!)!;
    expect(text(desc)).toBe('Fury: 1 of 4 (25%). Calm: 2 of 4 (50%). Fury + Calm: 1 of 4 (25%)');
    expect(el.querySelector('.chart')!.getAttribute('role')).toBe('group');
    expect(el.querySelector('.chart')!.getAttribute('aria-label')).toBe('Energy distribution');
    pointer(col('2'), 'pointerenter', 'mouse');
    await settle();
    expect(tip()!.getAttribute('aria-live')).toBeNull();
    expect(tip()!.getAttribute('role')).toBeNull();
    expect(el.querySelector('[title]')).toBeNull();
  });

  it('OWN-133 (e) tab order follows the phone reading order: energy bars, then the stacked bar, then Show as table (WCAG 2.4.3)', async () => {
    await mount();
    const order = Array.from(el.querySelectorAll('.col, .stack-hit, .table-toggle')).map((e) => e.className.split(' ')[0]);
    expect(order.indexOf('stack-hit')).toBeGreaterThan(order.lastIndexOf('col'));
    expect(order.at(-1)).toBe('table-toggle');
  });

  it('OWN-133 (g) every column spans the full chart height (count, plot, level) and is a button', async () => {
    await mount();
    for (const c of cols()) {
      expect(c.tagName).toBe('BUTTON');
      expect(c.querySelector('.count') && c.querySelector('.plot') && c.querySelector('.level')).toBeTruthy();
    }
    const colRule = cssRules((s) => s === '.col').find((r) => r.style.minWidth);
    expect(colRule?.style.minWidth).toBe('24px');
  });
});

describe('SPEC-005 OWN-134 / OWN-135 average and distribution (AC 56, AC 57)', () => {
  it('OWN-134 reads "2.2" with "Over 13 cards. Cards with no might count as 0." and a screen reader sentence', async () => {
    await mount();
    expect(text(el.querySelector('.might-value'))).toBe('2.2');
    expect(text(el.querySelector('.might .note'))).toBe('Over 13 cards.'); // H-1422 E15
    expect(text(el.querySelector('.might .visually-hidden'))).toBe('Average might 2.2, over 13 cards');
  });

  it('OWN-135 list header "13 cards", rows in order with copies, percent and the outside note', async () => {
    await mount();
    expect(text(el.querySelector('.list-head'))).toBe('13 cards');
    expect(Array.from(el.querySelectorAll('.dist-list li')).map(row)).toEqual([
      'Fury 5 cards 38%',
      'Calm 4 cards 31%',
      'Fury + Calm 1 card 8%',
      'No domain 2 cards 15%',
      'Chaos Off-domain 1 card 8%',
    ]);
    expect(el.querySelectorAll('.stack .stack-hit')).toHaveLength(5);
  });

  it('OWN-135 the stacked bar is a second tab stop; focus opens its one-line tooltip', async () => {
    await mount();
    const hits = Array.from(el.querySelectorAll<HTMLButtonElement>('.stack-hit'));
    expect(hits.map((b) => b.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    hits[0].focus();
    await settle();
    expect(tipLines()).toEqual(['Fury: 5 of 13 (38%)']);
    await key(hits[0], 'ArrowRight');
    expect(tipLines()).toEqual(['Calm: 4 of 13 (31%)']);
    expect(hits[4].getAttribute('aria-label')).toBe('Chaos: 1 of 13 (8%), off-domain');
  });
});

describe('SPEC-005 OWN-136 colour, patterns and the table (AC 58)', () => {
  it('OWN-136 (c) each category has its own pattern; swatches in legend, list and table share it', async () => {
    await mount();
    const s = fixtureStats();
    const patterns = s.distribution.map((d) => categoryFill(d).pattern);
    expect(new Set(patterns).size).toBe(patterns.length);
    expect(patterns).toEqual(['solid', 'dots', 'bands', 'vstripes', 'cross']);
    expect(Array.from(el.querySelectorAll('.legend .swatch')).map((x) => x.className.match(/fill--[\w-]+/)![0])).toEqual(patterns.map((p) => `fill--${p}`));
    expect(Array.from(el.querySelectorAll('.dist-list .swatch')).map((x) => x.className.match(/fill--[\w-]+/)![0])).toEqual(patterns.map((p) => `fill--${p}`));
    // Colours are design tokens, never hard-coded in the component (Brief H-731 §1).
    expect(categoryFill({ kind: 'deck-domain', domains: ['Fury'] }).c1).toBe('var(--chart-fury)');
    expect(categoryFill({ kind: 'outside', domains: ['Shadow'] })).toEqual({ pattern: 'bigdots', c1: 'var(--chart-unmapped)', c2: null });
    expect(categoryFill({ kind: 'dual', domains: ['Fury', 'Calm'] })).toEqual({ pattern: 'bands', c1: 'var(--chart-fury)', c2: 'var(--chart-calm)' });
  });

  it('OWN-136 (a) no Riot logos, symbols or images in the chart', async () => {
    await mount();
    expect(el.querySelectorAll('img')).toHaveLength(0);
  });

  it('OWN-136 (d) Show as table toggles aria-expanded; rows 0…8+ and All; columns Energy, Total and each category; cells match', async () => {
    await mount();
    const btn = el.querySelector<HTMLButtonElement>('.table-toggle')!;
    expect(text(btn)).toBe('Show as table');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('table')).toBeNull();
    btn.click();
    await settle();
    expect(text(btn)).toBe('Hide table');
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.chart')).not.toBeNull(); // the table does not replace the chart
    expect(text(el.querySelector('caption'))).toBe('By domain'); // H-1422 E17
    expect(Array.from(el.querySelectorAll('thead th')).map(text)).toEqual(['Energy', 'Total', 'Fury', 'Calm', 'Fury + Calm', 'No domain', 'Chaos']);
    const rows = Array.from(el.querySelectorAll('tbody tr')).map((r) => Array.from(r.children).map(text));
    expect(rows).toEqual([
      ['0', '2', '0', '2', '0', '0', '0'],
      ['1', '3', '3', '0', '0', '0', '0'],
      ['2', '4', '1', '2', '1', '0', '0'],
      ['3', '2', '0', '0', '0', '2', '0'],
      ['4', '1', '1', '0', '0', '0', '0'],
      ['5', '0', '0', '0', '0', '0', '0'],
      ['6', '0', '0', '0', '0', '0', '0'],
      ['7', '0', '0', '0', '0', '0', '0'],
      ['8+', '1', '0', '0', '0', '0', '1'],
      ['All', '13', '5', '4', '1', '2', '1'],
    ]);
    expect(el.querySelector('.table-wrap')!.getAttribute('role')).toBe('region');
    btn.click();
    await settle();
    expect(el.querySelector('table')).toBeNull();
  });
});

describe('SPEC-005 OWN-137 states (AC 58)', () => {
  it('OWN-137 (a) no Main Deck cards: "No Main Deck cards yet." and no chart', async () => {
    await mount(computeDeckStats({ ...statsFixtureDeck(), champion: null, main: [] }, statsFixtureCatalog().cards));
    expect(text(el.querySelector('.body'))).toBe('No Main Deck cards yet.');
    expect(el.querySelector('.chart')).toBeNull();
  });

  it('OWN-137 (b) card data not loaded', async () => {
    await mount(null);
    expect(text(el.querySelector('.body'))).toBe("Stats need card data that isn't loaded yet.");
  });

  it('OWN-137 (c)-(e) / OWN-139, H-1422 E15: the live payload (no energy, might or domains) shows one line and no empty charts', async () => {
    const live = Object.fromEntries(
      Object.values(statsFixtureCatalog().cards).map((c) => [c.cardKey, { ...c, domains: null, stats: { energy: null, might: null, cost: null, power: null } }]),
    );
    await mount(computeDeckStats(statsFixtureDeck(), live));
    expect(text(el.querySelector('.body'))).toBe("Stats need card data that isn't loaded yet.");
    expect(el.querySelector('.chart')).toBeNull();
    expect(el.querySelector('.energy')).toBeNull();
    expect(el.querySelector('.might')).toBeNull();
    expect(el.querySelector('.dist-list')).toBeNull();
  });

  it('OWN-137 (c)-(e): only energy missing keeps the other stats and says so', async () => {
    const noEnergy = Object.fromEntries(
      Object.values(statsFixtureCatalog().cards).map((c) => [c.cardKey, { ...c, stats: { ...c.stats, energy: null } }]),
    );
    await mount(computeDeckStats(statsFixtureDeck(), noEnergy));
    expect(text(el.querySelector('.energy .note'))).toBe("Energy isn't in the card data yet.");
    expect(el.querySelector('.might')).not.toBeNull();
  });

  it('OWN-137 (c), (d) the counted-set notes', async () => {
    const d = statsFixtureDeck();
    const cat = statsFixtureCatalog();
    const cards = { ...cat.cards, 'st-e': { ...cat.cards['st-e'], stats: { ...cat.cards['st-e'].stats, energy: null } } };
    await mount(computeDeckStats({ ...d, main: [...d.main, { cardKey: 'ghost', name: 'Ghost', qty: 3 }] }, cards));
    expect(text(el.querySelector('.might'))).toContain('3 cards not counted.'); // H-1422 E15
    expect(text(el.querySelector('.energy'))).toContain('2 cards have no energy.');
  });
});

describe('SPEC-006 DECK-145 editor disclosure (Brief H-731 §3.1, §5.2)', () => {
  it('DECK-145 closed by default with the live summary; opens to the chart; the summary hides while open', async () => {
    await mount(fixtureStats(), true);
    const btn = el.querySelector<HTMLButtonElement>('.disclosure')!;
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(btn.closest('h2')).not.toBeNull();
    expect(text(btn.querySelector('.title'))).toBe('Deck stats');
    expect(text(btn.querySelector('.summary'))).toBe('13 cards, Average might 2.2');
    expect(el.querySelector('.body')).toBeNull();
    btn.click();
    await settle();
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.summary')).toBeNull();
    expect(el.querySelector('.body')!.getAttribute('role')).toBe('region');
    expect(el.querySelectorAll('.chart .col')).toHaveLength(9);
  });

  it('DECK-145 new stats update in place: an open tooltip stays on the same level', async () => {
    await mount(fixtureStats(), true);
    el.querySelector<HTMLButtonElement>('.disclosure')!.click();
    await settle();
    pointer(col('1'), 'pointerenter', 'mouse');
    await settle();
    expect(tipLines()).toEqual(['Energy 1: 3 cards', 'Fury: 3 of 3 (100%)']);
    const d = statsFixtureDeck();
    fixture.componentInstance.stats.set(computeDeckStats({ ...d, main: [...d.main, { cardKey: 'st-gust', name: 'Gust', qty: 1 }] }, statsFixtureCatalog().cards));
    await settle();
    expect(tipLines()).toEqual(['Energy 1: 4 cards', 'Fury: 4 of 4 (100%)']);
    expect(text(el.querySelector('.might-value'))).toBe('2.0');
  });
});
