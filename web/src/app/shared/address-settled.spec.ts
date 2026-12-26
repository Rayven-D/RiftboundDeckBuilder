import { Component, type Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import {
  ActivatedRoute,
  type Event as RouterEvent,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
  type Navigation,
  convertToParamMap,
} from '@angular/router';
import { Subject, of } from 'rxjs';
import { addressSettled } from './address-settled';
import { DEFAULT_DECK_QUERY, type DeckListQuery } from './deck/deck-list';
import { DeckToolbar } from './deck/deck-toolbar';
import { FRIEND_WISH_QUERY } from './friends/friend-queries';
import { AddressState } from './search/address-state';
import { emptyFilters } from './search/card-search';
import { CardSearchBar } from './search/card-search-bar';
import type { CardFiltersSheetResult } from './search/card-filters-sheet';

/** H-2177: filters chosen in a phone's sheet wait for the navigation that the closing sheet's Back starts. */
function fakeRouter(id: number | null) {
  const events = new Subject<RouterEvent>();
  const router = {
    id,
    currentNavigation: (): Navigation | null => (router.id === null ? null : ({ id: router.id } as Navigation)),
    events,
    /** As the router does it: the event first, and in the same step the navigation is over (or a newer one is running). */
    end(event: RouterEvent, next: number | null = null): void {
      events.next(event);
      router.id = next;
    },
  };
  return router;
}
const tick = () => new Promise<void>((r) => setTimeout(r, 20));
async function waiting(router: ReturnType<typeof fakeRouter>) {
  const state = { done: false };
  void addressSettled(router as unknown as Router).then(() => (state.done = true));
  await tick();
  return state;
}
const ends: [string, (id: number) => RouterEvent][] = [
  ['NavigationEnd', (id) => new NavigationEnd(id, '/a', '/a')],
  ['NavigationCancel', (id) => new NavigationCancel(id, '/a', '')],
  ['NavigationError', (id) => new NavigationError(id, '/a', new Error('x'))],
  ['NavigationSkipped', (id) => new NavigationSkipped(id, '/a', '')],
];

describe('addressSettled (H-2177, SEARCH-053, SEARCH-070)', () => {
  it('goes on at once when no navigation is running', async () => {
    expect((await waiting(fakeRouter(null))).done).toBe(true);
  });

  it.each(ends)('waits for the running navigation and goes on at its %s', async (_name, event) => {
    const router = fakeRouter(1);
    const state = await waiting(router);
    router.events.next(new NavigationStart(1, '/a'));
    await tick();
    expect(state.done).toBe(false);
    router.end(event(1));
    await tick();
    expect(state.done).toBe(true);
  });

  it('waits for the newer navigation when it replaces the running one', async () => {
    const router = fakeRouter(1);
    const state = await waiting(router);
    router.end(new NavigationCancel(1, '/a', ''), 2);
    await tick();
    expect(state.done).toBe(false);
    router.end(new NavigationEnd(2, '/b', '/b'));
    await tick();
    expect(state.done).toBe(true);
  });

  it('never waits for a second end of the same navigation, and goes on when the app is torn down', async () => {
    const same = fakeRouter(1);
    const first = await waiting(same);
    same.end(new NavigationEnd(1, '/a', '/a'), 1);
    const gone = fakeRouter(1);
    const second = await waiting(gone);
    gone.events.complete();
    await tick();
    expect([first.done, second.done]).toEqual([true, true]);
  });
});

@Component({ template: '' })
class Host {
  readonly address = new AddressState(signal('friend'), FRIEND_WISH_QUERY);
}

/** Closes a sheet with a filter while a navigation runs. `applied` tells whether the filter has reached the list. */
interface Case {
  readonly name: string;
  readonly start: () => { applied: () => boolean; destroy: () => void };
}
const closed = <T>(result: T) => ({ open: () => ({ afterClosed: () => of(result) }) });
function create<T>(type: Type<T>, dialog: unknown = {}) {
  TestBed.overrideProvider(MatDialog, { useValue: dialog });
  return TestBed.createComponent(type);
}
const cases: Case[] = [
  {
    name: 'the card search bar',
    start: () => {
      const result: CardFiltersSheetResult = { filters: { ...emptyFilters(), cat: ['unit'] }, price: null, cleared: false };
      const f = create(CardSearchBar, closed(result));
      f.componentRef.setInput('phone', true);
      f.detectChanges();
      (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.filters-button')!.click();
      return { applied: () => f.componentInstance.filters().cat.length > 0, destroy: () => f.destroy() };
    },
  },
  {
    name: 'the decks toolbar',
    start: () => {
      const query: DeckListQuery = { ...DEFAULT_DECK_QUERY, lock: 'locked' };
      const f = create(DeckToolbar, closed(query));
      const changes: DeckListQuery[] = [];
      const inputs: Record<string, unknown> = {
        query: DEFAULT_DECK_QUERY,
        entries: [],
        formatName: 'Standard',
        phone: true,
        change: (q: DeckListQuery) => {
          changes.push(q);
          return Promise.resolve(false);
        },
      };
      for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
      f.detectChanges();
      (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[aria-label="Filters"]')!.click();
      return { applied: () => changes.some((q) => q.lock === 'locked'), destroy: () => f.destroy() };
    },
  },
  {
    name: "a friend's page",
    start: () => {
      const f = create(Host);
      let ran = false;
      void f.componentInstance.address.afterDialog(() => (ran = true));
      return { applied: () => ran, destroy: () => f.destroy() };
    },
  },
];

describe.each(cases)('$name (H-2177, SEARCH-070, OWN-105, FRND-058)', ({ start }) => {
  let router: ReturnType<typeof fakeRouter>;
  beforeEach(() => {
    router = fakeRouter(1);
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
      ],
    });
  });

  it('applies the filters only once the running navigation has ended', async () => {
    const { applied } = start();
    await tick();
    expect(applied()).toBe(false);
    router.end(new NavigationEnd(1, '/a', '/a'));
    await tick();
    expect(applied()).toBe(true);
  });

  it('writes nothing when it is gone by the time the navigation ends', async () => {
    const { applied, destroy } = start();
    await tick();
    destroy();
    router.end(new NavigationEnd(1, '/a', '/a'));
    await tick();
    expect(applied()).toBe(false);
  });
});
