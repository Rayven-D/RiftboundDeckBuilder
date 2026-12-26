/**
 * SPEC-014 SEARCH-083, ACs 37 to 39 (H-2060): lists that add cards before the user reaches the end. jsdom has no layout
 * and no IntersectionObserver: a fake one says when the end is near. The real scrolling is in e2e/endless-lists-h2060.e2e.ts.
 */
import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENDLESS_PAGE, EndlessEnd, EndlessList, scrollerOf } from './endless-list';
import { FakeObserver, fakeFocusVisible } from './testing/fake-near-end';

interface Item {
  readonly id: number;
  readonly count: number;
}
const items = (n: number): Item[] => Array.from({ length: n }, (_, id) => ({ id, count: 0 }));

@Component({
  imports: [EndlessEnd],
  template: `
    <div class="sheet">
      <div class="search">
        <input type="search" />
        <ul #grid>
          @for (c of list.shown(); track c.id) {
            <li>
              <button type="button">{{ c.id }}</button>
            </li>
          }
        </ul>
        <app-endless-end [state]="list" [list]="grid" />
      </div>
      <a class="after" href="#after">After</a>
    </div>
  `,
})
class Host {
  readonly cards = signal(items(150));
  readonly text = signal('');
  readonly mine = signal({ on: true });
  readonly atLeast = signal(0);
  readonly list = new EndlessList(
    () => this.cards(),
    () => [this.text(), this.mine().on],
    () => this.atLeast(),
  );
}

describe('SEARCH-083 the endless list (H-2060)', () => {
  let f: ComponentFixture<Host>;
  let host: Host;
  let keyboard: boolean;
  let restoreFocus: () => void;

  beforeEach(() => {
    keyboard = true;
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    restoreFocus = fakeFocusVisible(() => keyboard);
  });
  afterEach(() => {
    f?.nativeElement.remove();
    restoreFocus();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => (f.nativeElement as HTMLElement).querySelector<T>(selector);
  const count = () => (f.nativeElement as HTMLElement).querySelectorAll('li').length;
  const card = (i: number) => (f.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('li button')[i];
  const more = () => $('.more');
  const quiet = () => more()!.classList.contains('more--quiet');
  const near = (yes = true) => {
    FakeObserver.report(yes);
    TestBed.tick();
  };
  const fire = (target: EventTarget, type: string) => {
    target.dispatchEvent(new Event(type, { bubbles: true }));
    TestBed.tick();
  };
  const press = (detail: number) => {
    more()!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
    TestBed.tick();
  };
  const focus = (el: HTMLElement) => {
    el.focus();
    TestBed.tick();
  };

  function render(n = 150): void {
    f = TestBed.createComponent(Host);
    host = f.componentInstance;
    host.cards.set(items(n));
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    TestBed.tick();
  }
  /** Makes the sheet scroll inside itself, as a phone sheet does. */
  function scrolls(el: HTMLElement, scrollHeight = 5000, clientHeight = 600): void {
    el.style.overflowY = 'auto';
    Object.defineProperties(el, { scrollHeight: { value: scrollHeight, configurable: true }, clientHeight: { value: clientHeight, configurable: true } });
  }

  it('SEARCH-083 (b) / AC 37: 60 first, 60 more each time the end is near, until every card is there; then no button and no observer', () => {
    render();
    expect(ENDLESS_PAGE).toBe(60);
    expect(count()).toBe(60);
    near(false);
    expect(count()).toBe(60);
    near();
    expect(count()).toBe(120);
    near();
    expect(count()).toBe(150);
    expect(more()).toBeNull();
    expect(FakeObserver.live).toEqual([]);
  });

  it('SEARCH-083 (b), (d) / AC 37: looks again after each batch, and stops as soon as the room is filled', () => {
    render(600);
    // The end stays near for two batches; a browser reports that only to a new observer.
    for (let i = 0; i < 6; i++) near(count() < 180);
    expect(count()).toBe(180);
    expect(FakeObserver.live).toHaveLength(1);
  });

  it('SEARCH-083 (b): one and a half screens ahead, measured from the page when that scrolls', () => {
    render();
    const [io] = FakeObserver.live;
    expect(io.target).toBe(more());
    expect(io.options).toEqual({ root: null, rootMargin: '150% 0px' });
  });

  it('SEARCH-083 (b): measured from the sheet or dialog body when that scrolls', () => {
    render();
    scrolls($('.sheet')!);
    near();
    expect(FakeObserver.live[0].options.root).toBe($('.sheet'));
  });

  it('SEARCH-083 (b): an ancestor that only looks like a scroller (overflow-x: hidden, as tall as the list) is passed over', () => {
    render();
    const end = more()!;
    const search = $('.search')!;
    const sheet = $('.sheet')!;
    scrolls(sheet);
    scrolls(search, 5000, 5000); // nothing to scroll
    expect(scrollerOf(end)).toBe(sheet);
    scrolls(search, 5010, 5000); // something sticks out, but it is taller than the window
    expect(scrollerOf(end)).toBe(sheet);
    sheet.style.overflowY = 'visible';
    expect(scrollerOf(end)).toBeNull();
  });

  it('SEARCH-083 (c) / AC 38: a new text or My cards starts again at 60; a changed count, or the same query, does not', () => {
    render();
    near();
    expect(count()).toBe(120);
    host.cards.update((all) => all.map((c) => ({ ...c, count: 1 })));
    host.mine.set({ on: true });
    TestBed.tick();
    expect(count()).toBe(120);
    host.text.set('a');
    TestBed.tick();
    expect(count()).toBe(60);
    near();
    host.mine.set({ on: false });
    TestBed.tick();
    expect(count()).toBe(60);
  });

  /** The host's Tab stop is now card `n`: a sync put cards before it, or it moved. */
  const tabStop = (n: number) => {
    host.atLeast.set(n);
    TestBed.tick();
  };

  it('SEARCH-083 (b) / AC 37 (H-2104): after a sync raised what is shown to 130, the next batch is a full 60 and the list goes on loading', () => {
    render(300);
    tabStop(130);
    expect(count()).toBe(130);
    near();
    expect(count()).toBe(190);
    near();
    expect(count()).toBe(250);
  });

  it('SEARCH-083 (e) / AC 39 (H-2104): after a sync raised what is shown to 130, the first Enter on the button adds 60 and focuses the first new card', () => {
    render(300);
    tabStop(130);
    focus(more()!);
    press(0);
    expect(count()).toBe(190);
    expect(document.activeElement).toBe(card(130));
  });

  it('SEARCH-083 (c) / AC 38 (H-2104): for the same query the list only grows, also when the Tab stop moves up; a new query starts again at 60', () => {
    render(300);
    tabStop(130);
    tabStop(1);
    expect(count()).toBe(130);
    near();
    tabStop(140);
    tabStop(2);
    expect(count()).toBe(190);
    tabStop(200);
    host.text.set('a'); // the old Tab stop is still there for a moment
    TestBed.tick();
    expect(count()).toBe(60);
    tabStop(1);
    expect(count()).toBe(60);
  });

  it('SEARCH-083 (c) / AC 38: a new query scrolls the sheet back to the list\'s top and leaves focus in the search; nothing else scrolls it', () => {
    render();
    const sheet = $('.sheet')!;
    scrolls(sheet);
    sheet.style.paddingTop = '8px';
    sheet.scrollTop = 2000;
    // The search starts 8 px (the padding) + 100 px into the sheet.
    vi.spyOn(sheet, 'getBoundingClientRect').mockReturnValue({ top: 50 } as DOMRect);
    vi.spyOn($('.search')!, 'getBoundingClientRect').mockImplementation(() => ({ top: 50 + 108 - sheet.scrollTop }) as DOMRect);
    near();
    host.cards.update((all) => all.map((c) => ({ ...c, count: 1 })));
    TestBed.tick();
    expect(sheet.scrollTop).toBe(2000);
    focus($('input')!);
    host.text.set('a');
    TestBed.tick();
    expect(sheet.scrollTop).toBe(100);
    expect(document.activeElement).toBe($('input'));
    sheet.scrollTop = 40;
    host.text.set('ab');
    TestBed.tick();
    expect(sheet.scrollTop).toBe(40); // never down
  });

  it('SEARCH-083 (d) / AC 37: while cards remain nothing after the list can hold the scroll position', () => {
    render();
    const anchor = () => $('.after')!.style.getPropertyValue('overflow-anchor');
    expect(anchor()).toBe('none');
    near();
    expect(anchor()).toBe('none');
    near();
    expect(anchor()).toBe('');
  });

  it('SEARCH-083 (e) / AC 39: at rest the button is there for a screen reader but can\'t be seen; keyboard focus in the list shows it and stops the adding', () => {
    render();
    expect([more()!.textContent, quiet()]).toEqual(['Show more cards', true]);
    focus(card(3));
    expect(quiet()).toBe(false);
    expect(FakeObserver.live).toEqual([]);
  });

  it('SEARCH-083 (e) / AC 39: the search box, or a mouse press on a card, doesn\'t stop it', () => {
    render();
    focus($('input')!);
    expect([quiet(), FakeObserver.live.length]).toEqual([true, 1]);
    keyboard = false;
    focus(card(3));
    expect([quiet(), FakeObserver.live.length]).toEqual([true, 1]);
  });

  it('SEARCH-083 (e) / AC 39: focus that moves on past the button doesn\'t end the pause, so nothing pushes it down', () => {
    render();
    focus(card(59));
    focus(more()!);
    focus($('.after')!);
    expect(quiet()).toBe(false);
    expect(FakeObserver.live).toEqual([]);
    near();
    expect(count()).toBe(60);
  });

  it('SEARCH-083 (e) / AC 39: the wheel, a touch, a pointer press or a new query ends the pause', () => {
    render();
    for (const type of ['wheel', 'touchstart', 'pointerdown']) {
      focus(card(3));
      expect(quiet(), type).toBe(false);
      fire(card(5), type);
      expect([quiet(), FakeObserver.live.length], type).toEqual([true, 1]);
      card(3).blur();
    }
    focus(card(3));
    host.text.set('a');
    TestBed.tick();
    expect([quiet(), FakeObserver.live.length]).toEqual([true, 1]);
  });

  it('SEARCH-083 (e) / AC 39: Enter on the button (or a screen reader) adds 60 and moves focus to the first new card; the pause goes on', () => {
    render();
    focus(more()!);
    press(0);
    expect(count()).toBe(120);
    expect(document.activeElement).toBe(card(60));
    expect([quiet(), FakeObserver.live.length]).toEqual([false, 0]);
    focus(more()!);
    press(0);
    expect(count()).toBe(150);
    expect(document.activeElement).toBe(card(120));
    expect(more()).toBeNull();
  });

  it('SEARCH-083 (e) / AC 39: a mouse press on the button ends the pause only with its click; it adds 60 and focus stays', () => {
    render();
    focus(card(59));
    keyboard = false;
    fire(more()!, 'pointerdown');
    focus(more()!);
    expect(quiet()).toBe(false);
    press(1);
    expect(count()).toBe(120);
    expect(document.activeElement).toBe(more());
    expect([quiet(), FakeObserver.live.length]).toEqual([true, 1]);
  });

  it('SEARCH-083 (e) / AC 39: a mouse press on the button for the last batch lists every card; the button is gone and focus is on the first new card, with nothing scrolled', () => {
    render();
    near();
    expect(count()).toBe(120);
    const scrolled = vi.fn();
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView'); // jsdom has none
    Object.defineProperty(Element.prototype, 'scrollIntoView', { value: scrolled, configurable: true, writable: true });
    try {
      keyboard = false;
      focus(more()!);
      const focused = vi.spyOn(HTMLElement.prototype, 'focus');
      press(1);
      expect(count()).toBe(150);
      expect(more()).toBeNull();
      expect(document.activeElement).toBe(card(120));
      expect(focused.mock.calls).toEqual([[{ preventScroll: true }]]);
      expect(scrolled).not.toHaveBeenCalled();
    } finally {
      if (own) Object.defineProperty(Element.prototype, 'scrollIntoView', own);
      else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
  });

  it('SEARCH-083 (e) / AC 39: with no IntersectionObserver the button can always be seen and each press adds 60', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render();
    expect(quiet()).toBe(false);
    press(1);
    expect([count(), quiet()]).toEqual([120, false]);
    press(1);
    expect(count()).toBe(150);
    expect(more()).toBeNull();
  });

  it('SEARCH-083: closing the list stops watching and listening', () => {
    render();
    const after = $('.after')!;
    const removed = vi.spyOn(document, 'removeEventListener');
    f.destroy();
    expect(FakeObserver.live).toEqual([]);
    expect(after.style.getPropertyValue('overflow-anchor')).toBe('');

    render();
    focus(card(3));
    f.destroy();
    expect(removed.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(['wheel', 'touchstart', 'pointerdown']));
  });
});
