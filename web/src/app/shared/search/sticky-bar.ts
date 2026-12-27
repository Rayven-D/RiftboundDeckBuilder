import { DOCUMENT } from '@angular/common';
import { type ElementRef, type Signal, effect, inject, signal } from '@angular/core';

/**
 * True once a sticky search bar is stuck under the page header: `sentinel` is the 1 px line right above the bar. The
 * same rule as on Collection and Decks. Call it in an injection context.
 */
export function stuckUnderHeader(sentinel: Signal<ElementRef<HTMLElement> | undefined>): Signal<boolean> {
  const doc = inject(DOCUMENT);
  const stuck = signal(false);
  effect((onCleanup) => {
    const el = sentinel()?.nativeElement;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const header = Number.parseFloat(getComputedStyle(doc.documentElement).getPropertyValue('--header-height')) || 4;
    const io = new IntersectionObserver(([e]) => stuck.set(!e.isIntersecting), {
      rootMargin: `-${header * 16 + 1}px 0px 0px 0px`,
    });
    io.observe(el);
    onCleanup(() => io.disconnect());
  });
  return stuck.asReadonly();
}

/** COLL-093 (d): a new query shows the list from its top. Only ever scrolls back up to the bar. */
export function showListFromTop(sentinel: ElementRef<HTMLElement> | undefined): void {
  const el = sentinel?.nativeElement;
  if (!el) return;
  const header = el.ownerDocument.querySelector('.site-header')?.getBoundingClientRect().height ?? 64;
  const top = Math.max(0, el.getBoundingClientRect().top + scrollY - header);
  if (scrollY > top) scrollTo({ top });
}
