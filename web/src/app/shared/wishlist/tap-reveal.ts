import { signal } from '@angular/core';

/**
 * SPEC-016 WISH-025 v0.2.4 (touch; RJ 2026-12-09: "On the phone, it only shows the overlay when that card is in focus
 * (the user taps the card). It goes away once focus is lost"): which result's overlay a tap revealed. Shared by the
 * Wishlist's Add cards and the Collection add search, which follows it (SPEC-014 SEARCH-065 (a), v0.5.1).
 *
 * A tap on a result (`li.result`) reveals it (the hidden overlay takes no tap, so the first tap lands on the card and
 * adds nothing); a tap on another result moves it; a tap anywhere else in the dialog hides it. A scroll is no click, so
 * scrolling over the cards reveals nothing. Focus moving off the revealed result hides it. The CSS reads the
 * `result--revealed` class only under `(hover: none)`; desktop keeps the hover / focus rule.
 *
 * `attr` is the result's `data-*` key (`card` → `data-card`).
 */
export class TapReveal {
  readonly revealed = signal<string | null>(null);

  constructor(private readonly attr: string) {}

  tapped(e: Event): void {
    const result = (e.target as Element | null)?.closest<HTMLElement>('li.result');
    this.revealed.set(result?.dataset[this.attr] ?? null);
  }

  focusLeft(e: FocusEvent): void {
    const to = e.relatedTarget as Element | null;
    const key = this.revealed();
    if (!to || key === null) return;
    if (to.closest<HTMLElement>('li.result')?.dataset[this.attr] !== key) this.revealed.set(null);
  }
}
