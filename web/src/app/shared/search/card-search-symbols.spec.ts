/**
 * SPEC-022 SYM-020, SYM-023, AC A11 (H-1793): symbols in the filter options and chips, switch on, made-up shapes. With
 * the switch off: the SEARCH-056 tests in card-search.spec.ts.
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { EMPTY } from 'rxjs';
import { CARD_SYMBOLS } from '../card-text/card-symbols';
import { TEST_ART, TEST_SYMBOLS } from '../card-text/card-text-fixtures';
import type { RuneName, SingleSymbolName } from '../card-text/symbol-art.types';
import { CardFiltersSheet } from './card-filters-sheet';
import { type CardFilters, buildGroups, emptyFilters } from './card-search';
import { CardSearchBar } from './card-search-bar';
import { catalogOf, fixtureCard } from './search-fixtures';

const cards = [
  fixtureCard('A', { domains: ['fury'], category: 'unit', stats: { energy: 2, might: 3, power: 1 } }),
  fixtureCard('B', { domains: ['calm', 'mind'], category: 'gear' }),
  fixtureCard('C', { domains: [], category: 'token' }),
  fixtureCard('D', { domains: null, category: 'spell' }),
];
const groups = buildGroups({
  host: 'deck-editor',
  items: cards.map((c) => ({ id: c.card.cardKey, card: c.card, printings: c.printings })),
  sets: catalogOf(cards).sets,
  banStatus: null,
});
const animations = { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } };
const symbolsOn = { provide: CARD_SYMBOLS, useValue: signal(TEST_SYMBOLS) };

const text = (el: Element) => el.textContent!.trim();
/** What each drawing in `el` is: a disc color, or a single symbol's viewBox. */
const drawn = (el: Element) =>
  [...el.querySelectorAll('app-card-symbol svg')].map((s) => s.querySelector('.disc')?.getAttribute('fill') ?? s.getAttribute('viewBox'));
const disc = (name: RuneName) => TEST_ART[name].disc;
const shape = (name: SingleSymbolName) => TEST_ART[name].viewBox;

async function bar(filters: CardFilters) {
  TestBed.configureTestingModule({ providers: [animations, symbolsOn] });
  const fixture = TestBed.createComponent(CardSearchBar);
  fixture.componentRef.setInput('groups', groups);
  fixture.componentRef.setInput('filters', filters);
  await fixture.whenStable();
  return fixture;
}

/** The labels of an open desktop menu, by their text. */
async function menuLabels(group: string): Promise<Map<string, HTMLElement>> {
  const fixture = await bar(emptyFilters());
  fixture.nativeElement.querySelector(`[data-group="${group}"]`).click();
  await fixture.whenStable();
  return new Map([...document.querySelectorAll<HTMLElement>('.search-menu .row-label')].map((l) => [text(l), l]));
}

async function chips(filters: Partial<CardFilters>): Promise<HTMLElement[]> {
  const fixture = await bar({ ...emptyFilters(), ...filters });
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.chip')];
}

describe('SPEC-022 symbols in filters and chips (H-1793)', () => {
  it('A11 / SYM-020: Domain menu: a disc before each domain; No domain and Unknown keep the blank; no dots', async () => {
    const labels = await menuLabels('domain');
    expect(drawn(labels.get('Fury')!)).toEqual([disc('fury')]);
    expect(drawn(labels.get('Mind')!)).toEqual([disc('mind')]);
    for (const name of ['No domain', 'Unknown']) {
      expect(drawn(labels.get(name)!), name).toEqual([]);
      expect(labels.get(name)!.querySelector('.mark'), name).not.toBeNull();
    }
    expect(document.querySelector('app-domain-swatch')).toBeNull();
  });

  it('SYM-020: Type menu: the type symbol; Token stays text beside the blank', async () => {
    const labels = await menuLabels('cat');
    expect(['Unit', 'Gear', 'Spell'].map((n) => drawn(labels.get(n)!))).toEqual([[shape('unit')], [shape('gear')], [shape('spell')]]);
    expect(drawn(labels.get('Token')!)).toEqual([]);
    expect(labels.get('Token')!.querySelector('.mark')).not.toBeNull();
  });

  it('SYM-020 / SYM-023 / SYM-024: phone sheet: Domain and Type pills only, number buttons as before, names unchanged, no blank', async () => {
    TestBed.configureTestingModule({
      providers: [
        animations,
        symbolsOn,
        { provide: MAT_DIALOG_DATA, useValue: { groups, filters: { ...emptyFilters(), cat: ['unit'] }, count: () => 1 } },
        { provide: MatDialogRef, useValue: { close: () => undefined, afterClosed: () => EMPTY, backdropClick: () => EMPTY, keydownEvents: () => EMPTY } },
      ],
    });
    const fixture = TestBed.createComponent(CardFiltersSheet);
    await fixture.whenStable();
    const pills = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.opt')];
    const pill = (name: string) => pills.find((p) => text(p) === name)!;
    expect(drawn(pill('Fury'))).toEqual([disc('fury')]);
    expect(pill('Unit').getAttribute('aria-checked')).toBe('true');
    expect(drawn(pill('Unit'))).toEqual([shape('unit')]);
    expect(pill('Unit').querySelector('app-card-symbol path')!.getAttribute('fill')).toBe('currentColor'); // the label color when selected
    for (const name of ['Token', 'No domain']) expect(pill(name).querySelector('.mark, app-domain-swatch'), name).toBeNull();
    const numbers = pills.filter((p) => p.classList.contains('opt--num'));
    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers.flatMap(drawn)).toEqual([]);
  });

  it('A11 / SYM-020: chips: a disc per domain in order, the type, Might, a one-color any rune for Power; Energy is text', async () => {
    const all = await chips({
      domain: { values: ['calm', 'fury'], mode: 'fits' },
      cat: ['gear', 'token'],
      energy: ['2'],
      power: ['1'],
      might: ['3'],
    });
    const byName = new Map(all.map((c) => [c.getAttribute('aria-label'), c]));
    const chip = (name: string) => byName.get(`Remove filter: ${name}`)!;
    expect(drawn(chip('Fits: Calm, Fury'))).toEqual([disc('calm'), disc('fury')]);
    expect(drawn(chip('Gear'))).toEqual([shape('gear')]);
    expect(drawn(chip('Might 3'))).toEqual([shape('might')]);
    expect(drawn(chip('Power 1'))).toEqual([TEST_ART.any.viewBox]);
    expect(chip('Power 1').querySelector('linearGradient')).toBeNull();
    expect(chip('Power 1').querySelector('path')!.getAttribute('fill')).toBe('currentColor');
    for (const name of ['Token', 'Energy 2']) expect(drawn(chip(name)), name).toEqual([]);
  });

  it('A11 / SYM-013: a Fury chip is still named "Remove filter: Fury" and holds no hidden word', async () => {
    const [chip] = await chips({ domain: { values: ['fury'], mode: 'any' } });
    expect(chip.getAttribute('aria-label')).toBe('Remove filter: Fury');
    expect(text(chip.querySelector('span')!)).toBe('Fury');
    expect(chip.querySelector('.sr-zero')).toBeNull();
  });
});
