/**
 * SPEC-014 SEARCH-083 (c), AC 38 (H-2060): the places that list cards hand every part of their search to the endless list,
 * so a new filter or sort starts at the first 60 again. The text and My cards: endless-list.spec.ts, e2e/endless-lists-h2060.e2e.ts.
 */
import { Component, computed, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddCardsBody, AddCardsResultDef } from '../add-cards/add-cards-body';
import type { EditorResultView } from '../deck-editor/editor-result';
import { EditorSearch, type EditorSearchContext } from '../deck-editor/editor-search';
import type { GuideCardView } from '../deck-editor/guide-card';
import { GuideCards, type GuideCardsContext } from '../deck-editor/guide-cards';
import { type CardFilters, emptyFilters } from '../search/card-search';
import { CardSearchBar } from '../search/card-search-bar';
import { FakeObserver } from './testing/fake-near-end';

const FURY: CardFilters = { ...emptyFilters(), domain: { values: ['fury'], mode: 'any' } };

/** A search over c0 to c299: Fury keeps the even ones, Set & number turns the order round. */
class Search {
  readonly text = signal('');
  readonly filters = signal<CardFilters>(emptyFilters());
  readonly sort = signal('name');
  readonly ids = computed(() => {
    const fury = this.filters().domain.values.includes('fury');
    const ids = Array.from({ length: 300 }, (_, i) => i).filter((i) => !fury || i % 2 === 0);
    return (this.sort() === 'set' ? ids.reverse() : ids).map((i) => `c${i}`);
  });
}

interface Place {
  readonly s: Search;
}

@Component({
  imports: [AddCardsBody, AddCardsResultDef],
  template: `
    <app-add-cards-body [(text)]="s.text" [(filters)]="s.filters" [(sort)]="s.sort" countId="count" [results]="s.ids()" [trackKey]="key">
      <ng-template appAddCardsResult let-r>
        <li [attr.data-result]="r"><button type="button">{{ r }}</button></li>
      </ng-template>
    </app-add-cards-body>
  `,
})
class AddCardsPlace implements Place {
  readonly s = new Search();
  readonly key = (id: string) => id;
}

const common = (s: Search) => ({
  text: s.text,
  filters: s.filters,
  sort: s.sort,
  groups: signal([]),
  countMatches: signal(() => 0),
  countText: signal(''),
  phone: signal(false),
  details: () => undefined,
});

@Component({ imports: [EditorSearch], template: `<app-editor-search [ctx]="ctx" />` })
class EditorPlace implements Place {
  readonly s = new Search();
  readonly ctx: EditorSearchContext = {
    ...common(this.s),
    results: computed(() =>
      this.s.ids().map((cardKey): EditorResultView => ({ cardKey, name: cardKey, imageUrl: null, landscape: false, inDeck: 0, ownership: [], addLabel: `Add ${cardKey}`, banned: null })),
    ),
    catalogMissing: signal(false),
    add: () => undefined,
    retry: () => undefined,
  };
}

@Component({ imports: [GuideCards], template: `<app-guide-cards [ctx]="ctx" [heading]="heading" />` })
class GuidePlace implements Place {
  readonly s = new Search();
  readonly heading = { title: 'Main Deck', value: '0 of 40', note: null, plain: false };
  readonly ctx: GuideCardsContext = {
    ...common(this.s),
    step: 'main',
    label: 'Cards for Main Deck',
    cards: computed(() =>
      this.s.ids().map((cardKey): GuideCardView => ({
        cardKey, name: cardKey, imageUrl: null, wide: false, mode: 'count', on: false, count: 0, block: null, banSoon: false,
        label: `Add ${cardKey}`, cornerLabel: `Details of ${cardKey}`, facts: [], ownership: null,
      })),
    ),
    mine: signal(null),
    allWouldMatch: signal(false),
    setMine: () => undefined,
    press: () => undefined,
    inc: () => undefined,
    dec: () => undefined,
    firstPanel: () => false,
  };
}

const PLACES: { name: string; host: Type<Place> }[] = [
  { name: 'the Add cards body', host: AddCardsPlace },
  { name: "the deck editor's search", host: EditorPlace },
  { name: "the guide's cards", host: GuidePlace },
];

describe('SEARCH-083 the places with an endless list (H-2060)', () => {
  beforeEach(() => {
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
  });
  afterEach(() => vi.unstubAllGlobals());

  for (const { name, host } of PLACES) {
    function render() {
      const f = TestBed.createComponent(host);
      f.detectChanges();
      TestBed.tick();
      const bar = f.debugElement.query(By.directive(CardSearchBar)).componentInstance as CardSearchBar;
      const listed = () => Array.from((f.nativeElement as HTMLElement).querySelectorAll('li[data-result]'), (li) => li.getAttribute('data-result'));
      const loadMore = () => {
        FakeObserver.report(true);
        TestBed.tick();
        expect(listed()).toHaveLength(120);
      };
      expect(listed()).toHaveLength(60);
      loadMore();
      return { all: f.componentInstance.s.ids, bar, listed };
    }

    it(`SEARCH-083 (c) / AC 38: ${name}: with 120 listed, another sort shows the first 60 of the new order`, () => {
      const { all, bar, listed } = render();
      bar.sort.set('set');
      TestBed.tick();
      expect(all()[0]).toBe('c299');
      expect(listed()).toEqual(all().slice(0, 60));
    });

    it(`SEARCH-083 (c) / AC 38: ${name}: with 120 listed, a filter shows the first 60 of what is left`, () => {
      const { all, bar, listed } = render();
      bar.filters.set(FURY);
      TestBed.tick();
      expect(all()).toHaveLength(150);
      expect(listed()).toEqual(all().slice(0, 60));
    });
  }
});
