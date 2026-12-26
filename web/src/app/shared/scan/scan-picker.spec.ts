/**
 * SPEC-020 SCAN-054, SPEC-014 SEARCH-083 (H-2060): the search in the scan picker lists 60 and loads more. jsdom has no
 * layout, so every card is in one row here; Tab order and real scrolling: e2e/scan-picker-list-h2060.e2e.ts.
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeObserver, fakeFocusVisible } from '../endless-list/testing/fake-near-end';
import type { ScanPrinting } from './scan-catalog';
import { ScanPicker, type ScanPickerData, gridMove } from './scan-picker';

const printings = (name: string, n: number): ScanPrinting[] =>
  Array.from({ length: n }, (_, i) => ({
    printingId: `${name}-${i}`,
    cardKey: `${name} ${i}`.toLowerCase(),
    code: `${name}-${i}`,
    name: `${name} ${i}`,
    riotName: `${name} ${i}`,
    subtitle: null,
    variant: 'base',
    variantLabel: null,
    recordTypes: null,
    landscape: false,
    imageUrl: null,
    standIn: false,
    foilOnly: false,
  }));
/** Invented cards: "a" finds all 300, "beta" the second 150. */
const ALL = [...printings('Alpha', 150), ...printings('Beta', 150)];
const DATA: ScanPickerData = {
  mode: 'change',
  title: 'Change printing',
  reason: 'Alpha 0',
  best: ALL[0],
  options: [],
  search: (q) => ALL.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())),
};

describe('Scan picker: its search list (SCAN-054, SEARCH-083, H-2060)', () => {
  let restoreFocus: () => void;
  beforeEach(() => {
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    restoreFocus = fakeFocusVisible(() => true);
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
  });
  afterEach(async () => {
    TestBed.inject(MatDialog).closeAll();
    await settle();
    restoreFocus();
    vi.unstubAllGlobals();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  async function settle(): Promise<void> {
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
    TestBed.tick();
  }
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(`app-scan-picker ${sel}`);
  const cards = () => Array.from(document.querySelectorAll<HTMLElement>('app-scan-picker .grid .opt'));
  const near = () => {
    FakeObserver.report(true);
    TestBed.tick();
  };
  const focus = (el: HTMLElement) => {
    el.focus();
    TestBed.tick();
  };
  const press = (key: string) => {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(e);
    TestBed.tick();
    return e;
  };
  function type(value: string): void {
    const field = $<HTMLInputElement>('.search-input')!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    TestBed.tick();
  }
  /** None of these, then "a". */
  async function open(): Promise<void> {
    TestBed.inject(MatDialog).open(ScanPicker, { data: DATA });
    await settle();
    $('.none')!.click();
    await settle();
    type('a');
    expect(cards()).toHaveLength(60);
  }

  it('SCAN-054 / SEARCH-083 (b), (f) / AC 37: 60 of 300 matches are listed, 60 more when the end is near; the spoken count stays "300 results"', async () => {
    await open();
    expect($('#scan-picker-search-hint')!.textContent).toBe('300 results');
    near();
    expect(cards()).toHaveLength(120);
    near();
    expect(cards()).toHaveLength(180);
    expect($('#scan-picker-search-hint')!.textContent).toBe('300 results');
  });

  it('SCAN-054 / SEARCH-083 (c) / AC 38: with 120 listed, a new query shows the first 60 of its own matches', async () => {
    await open();
    near();
    expect(cards()).toHaveLength(120);
    type('beta');
    expect(cards().map((c) => c.querySelector('.name')!.textContent)).toEqual(ALL.slice(150, 210).map((p) => p.name));
  });

  it('SCAN-054 / SEARCH-083 (e) / AC 39: with focus on the last card listed nothing is added and the right and down arrows stay on it', async () => {
    await open();
    const last = cards()[59];
    focus(last);
    near();
    expect(cards()).toHaveLength(60);
    for (const key of ['ArrowRight', 'ArrowDown']) {
      expect(press(key).defaultPrevented, key).toBe(true);
      expect(document.activeElement, key).toBe(last);
    }
    press('ArrowLeft'); // the arrows do work here
    expect(document.activeElement).toBe(cards()[58]);
  });

  it('SCAN-054 / SEARCH-083 (e) / AC 39: Enter on Show more cards adds 60 and puts focus on the first new card; adding stays paused', async () => {
    await open();
    focus($('.more')!);
    $('.more')!.click(); // detail 0, as from the keyboard
    await settle();
    expect(cards()).toHaveLength(120);
    expect(document.activeElement).toBe(cards()[60]);
    near();
    expect(cards()).toHaveLength(120);
  });

  it('SCAN-055 / SEARCH-083 (e) / AC 39: gridMove stops at the last card: to the right, and down from the last row', () => {
    const boxes = Array.from({ length: 60 }, (_, i) => ({ top: Math.floor(i / 4) * 200, left: (i % 4) * 100 }));
    expect(gridMove(boxes, 59, 'ArrowRight')).toBe(59);
    for (const at of [56, 57, 58, 59]) expect(gridMove(boxes, at, 'ArrowDown')).toBe(at);
    expect(gridMove(boxes, 55, 'ArrowDown')).toBe(59);
  });
});
