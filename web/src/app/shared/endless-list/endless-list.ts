import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, Injector, type Signal, type WritableSignal, afterNextRender, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { showListFromTop } from '../search/sticky-bar';

/** SEARCH-083: the cards a list starts with, and how many are added at a time. */
export const ENDLESS_PAGE = 60;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]';

/**
 * What an endless list shows (SEARCH-083): the first 60 of `items`, then 60 more per `add()`. `query` gives the parts of
 * the search (text, filters, sort): when one of them changes the list starts again at 60. New items for the same query
 * (a card added, a count) keep what is shown. `atLeast` raises that number for the same query: a host's Tab stop stays
 * listed when a sync puts cards before it.
 */
export class EndlessList<T> {
  readonly query: Signal<readonly unknown[]>;
  readonly shown: Signal<readonly T[]>;
  /** There are cards that are not shown yet. */
  readonly more: Signal<boolean>;
  private readonly limit: WritableSignal<number>;

  constructor(items: () => readonly T[], query: () => readonly unknown[], atLeast: () => number = () => 0) {
    this.query = computed(query, { equal: (a, b) => a.length === b.length && a.every((part, i) => part === b[i]) });
    this.limit = linkedSignal<{ query: readonly unknown[]; atLeast: number }, number>({
      source: () => ({ query: this.query(), atLeast: atLeast() }),
      computation: (now, before) => (before?.source.query === now.query ? Math.max(before.value, now.atLeast) : ENDLESS_PAGE),
    });
    this.shown = computed(() => items().slice(0, this.limit()));
    this.more = computed(() => items().length > this.limit());
  }

  add(): void {
    if (this.more()) this.limit.update((n) => n + ENDLESS_PAGE);
  }
}

/**
 * The element that scrolls `el`; null = the page. An ancestor with `overflow-x: hidden` also computes `overflow-y: auto`
 * without ever scrolling, so only one that has something to scroll and fits the window counts.
 */
export function scrollerOf(el: HTMLElement): HTMLElement | null {
  const { body, documentElement, defaultView } = el.ownerDocument;
  for (let at = el.parentElement; at && at !== body && at !== documentElement; at = at.parentElement) {
    const scrolls = at.scrollHeight > at.clientHeight && at.clientHeight <= (defaultView?.innerHeight ?? 0);
    if (scrolls && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return null;
}

/**
 * `app-endless-end` (SEARCH-083; Brief H-2060 part 2): put right after a list of `state().shown()`. It adds cards before
 * the user reaches the end. Once the keyboard is in the list it waits, so Tab can get past the list; "Show more cards"
 * is the way on there. Its parent element has to start where the list's search does: a new query scrolls back to it.
 */
@Component({
  selector: 'app-endless-end',
  template: `
    @if (state().more()) {
      <button #button type="button" class="button button--outlined more" [class.more--quiet]="!visible()" (click)="press($event)">Show more cards</button>
    }
  `,
  styles: `
    :host {
      display: block;
      overflow-anchor: none;
    }
    :host(:empty) {
      display: none;
    }
    .more {
      display: block;
      min-height: 44px;
      margin: var(--space-4) auto 0;
      scroll-margin: inherit;
    }
    /* Its room stays, so nothing moves when it shows, and screen readers always find it. */
    .more--quiet:not(:focus) {
      opacity: 0;
      pointer-events: none;
    }
  `,
})
export class EndlessEnd {
  readonly state = input.required<EndlessList<unknown>>();
  /** The list's own element: its children are the cards. */
  readonly list = input.required<HTMLElement>();

  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly button = viewChild<ElementRef<HTMLElement>>('button');
  private readonly observes = typeof IntersectionObserver !== 'undefined';
  /**
   * The keyboard is in use in the list. Focus leaving it doesn't end this: cards added then would push what has focus
   * now further down.
   */
  private readonly paused = signal(false);
  protected readonly visible = computed(() => !this.observes || this.paused());

  constructor() {
    this.addNearEnd();
    addEventListener('popstate', () => this.state()['limit'].set(60));
    this.pauseForKeyboard();
    this.leaveAnchoring();
    let first = true;
    effect(() => {
      this.state().query();
      if (!first) untracked(() => this.newQuery());
      first = false;
    });
  }

  private addNearEnd(): void {
    effect((onCleanup) => {
      const end = this.button()?.nativeElement;
      this.state().shown(); // look again after every change: an observer says nothing while the end just stays near
      if (!end || !this.observes || this.paused()) return;
      const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && this.state().add(), {
        root: scrollerOf(end), // a margin doesn't reach through an inner scroller
        rootMargin: '150% 0px',
      });
      io.observe(end);
      onCleanup(() => io.disconnect());
    });
  }

  private pauseForKeyboard(): void {
    effect((onCleanup) => {
      const parts = [this.list(), this.el];
      const onFocusIn = (e: FocusEvent) => (e.target as Element).matches(':focus-visible') && this.paused.set(true);
      for (const p of parts) p.addEventListener('focusin', onFocusIn);
      onCleanup(() => {
        for (const p of parts) p.removeEventListener('focusin', onFocusIn);
      });
    });
    effect((onCleanup) => {
      if (!this.paused()) return;
      const resume = (e: Event) => {
        // A press on the button ends the pause with its click: before that the button would go from under the pointer.
        if (e.type === 'wheel' || !this.el.contains(e.target as Node)) this.paused.set(false);
      };
      const inputs = ['wheel', 'touchstart', 'pointerdown'];
      for (const type of inputs) this.doc.addEventListener(type, resume, { passive: true, capture: true });
      onCleanup(() => {
        for (const type of inputs) this.doc.removeEventListener(type, resume, { capture: true });
      });
    });
  }

  /**
   * While cards remain the browser must not hold on to anything after the list (the page's footer too): it would scroll
   * along with it when cards are added, the end would stay near, and every card would load at once.
   */
  private leaveAnchoring(): void {
    effect((onCleanup) => {
      const end = this.button()?.nativeElement;
      if (!end) return;
      const root = scrollerOf(end);
      const after: HTMLElement[] = [];
      for (let at: HTMLElement | null = this.el; at && at !== root && at !== this.doc.body; at = at.parentElement) {
        for (let next = at.nextElementSibling; next; next = next.nextElementSibling) after.push(next as HTMLElement);
      }
      for (const e of after) e.style.setProperty('overflow-anchor', 'none');
      onCleanup(() => {
        for (const e of after) e.style.removeProperty('overflow-anchor');
      });
    });
  }

  /** A new query shows the list from its top. Only ever scrolls up; focus stays in the search. */
  private newQuery(): void {
    this.paused.set(false);
    const start = this.el.parentElement;
    if (!start) return;
    const root = scrollerOf(this.el);
    if (!root) return showListFromTop(new ElementRef(start));
    const padding = Number.parseFloat(getComputedStyle(root).paddingTop) || 0;
    const top = start === root ? 0 : start.getBoundingClientRect().top - root.getBoundingClientRect().top - root.clientTop - padding + root.scrollTop;
    if (root.scrollTop > top) root.scrollTop = Math.max(0, top);
  }

  protected press(e: MouseEvent): void {
    const pointer = e.detail > 0; // 0: the keyboard or a screen reader
    const last = this.list().lastElementChild;
    this.state().add();
    if (pointer) this.paused.set(false);
    // By pointer focus stays on the button, unless that was the last batch and the button goes.
    if (pointer && this.state().more()) return;
    afterNextRender(
      () => {
        const card = last?.nextElementSibling;
        const target = card?.matches(FOCUSABLE) ? (card as HTMLElement) : card?.querySelector<HTMLElement>(FOCUSABLE);
        target?.focus({ preventScroll: true });
        if (!pointer) target?.scrollIntoView?.({ block: 'nearest' }); // no further than needed to see it
      },
      { injector: this.injector },
    );
  }
}
