import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, Injector, type Signal, type WritableSignal, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { EmptyState } from '../empty-state';
import { Icon } from '../icon';
import { type CardFilters, type FilterGroup, NO_MATCH_FILTERS, emptyFilters, hasNoMatchFilters } from '../search/card-search';
import { CardSearchBar } from '../search/card-search-bar';
import { EDITOR_SORTS, RESULT_PAGE } from './editor-search';
import { GuideCard, type GuideCardView } from './guide-card';
import { GuidePanel } from './guide-panel';
import type { CardStep } from './guided-deck';

/** The step's heading in the tools row (DECK-154): "24 of 40", read "Main Deck, 24 of 40". */
export interface GuideHeading {
  readonly title: string;
  readonly value: string | null;
  /** "Optional" or "Full". */
  readonly note: string | null;
  /** The value alone says which step it is ("Choose a Legend"). */
  readonly plain: boolean;
}

/** The one line under the tools row (DECK-154). */
export interface GuideStatus {
  readonly text: string;
  readonly startOver: boolean;
}

/** What one card step shows and does; the guide owns the query, so it outlives this component (DECK-165 (e)). */
export interface GuideCardsContext {
  readonly step: CardStep;
  /** "Cards for Main Deck". */
  readonly label: string;
  readonly text: WritableSignal<string>;
  readonly filters: WritableSignal<CardFilters>;
  readonly sort: WritableSignal<string>;
  readonly groups: Signal<readonly FilterGroup[]>;
  readonly countMatches: Signal<(f: CardFilters) => number>;
  readonly cards: Signal<readonly GuideCardView[]>;
  readonly countText: Signal<string>;
  readonly phone: Signal<boolean>;
  /** DECK-160: the My cards switch; `off` = nothing that fits is owned. null = no switch. */
  readonly mine: Signal<{ readonly on: boolean; readonly off: boolean } | null>;
  /** On My cards with no match: all cards would have one (SEARCH-074 (e)). */
  readonly allWouldMatch: Signal<boolean>;
  setMine(on: boolean): void;
  /** Choose, add, or take a battlefield out. */
  press(card: GuideCardView): void;
  inc(cardKey: string): void;
  dec(cardKey: string): void;
  details(cardKey: string): void;
  /** DECK-169 (c): true once for each visit to the guide. */
  firstPanel(): boolean;
}

export const GUIDE_STATUS_ID = 'guide-status';

/**
 * `app-guide-cards` (SPEC-006 DECK-154 to DECK-160, DECK-169, SPEC-014 SEARCH-074; Brief H-1829 A3 to A5): one card step
 * of the guided New deck: the tools row, the status line, the cards with the panel under the pressed one, and Next.
 */
@Component({
  selector: 'app-guide-cards',
  imports: [CardSearchBar, EmptyState, GuideCard, GuidePanel, Icon, NgTemplateOutlet],
  templateUrl: './guide-cards.html',
  styleUrl: './guide-cards.scss',
  host: {
    '(document:click)': 'pressedOutside($event)',
    '(document:keydown.escape)': 'onEscape($event)',
    '(window:resize)': 'place()',
  },
})
export class GuideCards {
  readonly ctx = input.required<GuideCardsContext>();
  readonly heading = input.required<GuideHeading>();
  readonly status = input<GuideStatus | null>(null);
  /** "Next: Battlefields". */
  readonly nextLabel = input.required<string>();
  readonly complete = input(false);
  readonly canNext = input(false);
  readonly next = output<void>();
  readonly startOver = output<void>();

  private readonly doc = inject(DOCUMENT);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly forward = viewChild<ElementRef<HTMLElement>>('forward');

  protected readonly sorts = EDITOR_SORTS;
  protected readonly noMatchFilters = NO_MATCH_FILTERS;
  protected readonly statusId = GUIDE_STATUS_ID;
  protected readonly panelId = 'guide-panel';
  protected readonly limit = signal(RESULT_PAGE);
  protected readonly shown = computed(() => this.ctx().cards().slice(0, this.limit()));
  protected readonly filtering = computed(() => hasNoMatchFilters(this.ctx().filters()));
  /** The card whose panel is open (one at a time). */
  protected readonly open = signal<string | null>(null);
  /** Where the panel's point is: the middle of its card, from the list's left edge. */
  protected readonly point = signal(0);

  constructor() {
    // A new query starts again at the first page.
    effect(() => {
      this.ctx().text();
      this.ctx().filters();
      this.ctx().sort();
      untracked(() => this.limit.set(RESULT_PAGE));
    });
    // DECK-169 (e): the panel goes with its card.
    effect(() => {
      const k = this.open();
      if (k !== null && !this.shown().some((c) => c.cardKey === k)) untracked(() => this.open.set(null));
    });
  }

  protected clear(): CardFilters {
    return emptyFilters();
  }

  protected more(): void {
    this.limit.update((n) => n + RESULT_PAGE);
  }

  /** DECK-160 (d): the pressed button goes away; focus moves to the switch, above the new list. */
  protected showAll(): void {
    this.ctx().setMine(false);
    this.after(() => this.find('.mine')?.focus());
  }

  protected skip(): void {
    this.forward()?.nativeElement.focus();
  }

  // ---------------------------------------------------------------- a card and its panel (DECK-169, DECK-170)

  protected press(c: GuideCardView): void {
    const ctx = this.ctx();
    ctx.press(c);
    if (c.mode !== 'count' || this.open() !== null) return;
    const now = ctx.cards().find((x) => x.cardKey === c.cardKey);
    if (!now || now.count <= c.count || !ctx.firstPanel()) return;
    this.open.set(c.cardKey);
    this.after(() => {
      this.place();
      this.reveal(c.cardKey);
    });
  }

  protected corner(c: GuideCardView): void {
    if (c.mode !== 'count' || c.count === 0) return this.ctx().details(c.cardKey);
    // A panel that closes above moves the rows: the pressed card stays where it is.
    const card = this.card(c.cardKey);
    const top = card?.getBoundingClientRect().top ?? 0;
    this.open.set(this.open() === c.cardKey ? null : c.cardKey);
    this.after(() => {
      this.scrollBy((card?.getBoundingClientRect().top ?? 0) - top);
      this.place();
      if (this.open() !== null) this.reveal(c.cardKey);
      this.find('.corner', card)?.focus({ preventScroll: true });
    });
  }

  protected place(): void {
    const k = this.open();
    const list = this.find('.cards');
    const card = k === null ? null : this.card(k);
    if (!list || !card) return;
    const r = card.getBoundingClientRect();
    this.point.set(r.left + r.width / 2 - list.getBoundingClientRect().left);
  }

  /** Scrolls just enough to show the open panel, and never its card out of view. */
  private reveal(cardKey: string): void {
    const panel = this.doc.getElementById(this.panelId);
    const card = this.card(cardKey);
    const view = this.doc.defaultView;
    if (!panel || !card || !view) return;
    const margin = getComputedStyle(panel);
    const below = panel.getBoundingClientRect().bottom + (Number.parseFloat(margin.scrollMarginBottom) || 0) - view.innerHeight;
    const room = card.getBoundingClientRect().top - (Number.parseFloat(margin.scrollMarginTop) || 0);
    if (below > 0 && room > 0) this.scrollBy(Math.min(below, room));
  }

  protected pressedOutside(e: Event): void {
    if (this.open() === null) return;
    const at = e.target as Element | null;
    if (!at?.isConnected || at.closest('button, a, input, .panel-row, .cdk-overlay-container')) return;
    this.open.set(null);
  }

  protected onEscape(e: Event): void {
    const k = this.open();
    if (k === null || e.defaultPrevented || this.dialog.openDialogs.length > 0) return;
    e.preventDefault();
    this.open.set(null);
    this.after(() => this.find('.corner', this.card(k))?.focus());
  }

  private card(k: string): HTMLElement | null {
    return this.find(`[data-result="${CSS.escape(k)}"]`);
  }

  private find(selector: string, inside: HTMLElement | null = this.el.nativeElement): HTMLElement | null {
    return inside?.querySelector<HTMLElement>(selector) ?? null;
  }

  private scrollBy(y: number): void {
    if (Math.abs(y) >= 1) this.doc.defaultView?.scrollBy(0, y);
  }

  private after(run: () => void): void {
    afterNextRender(run, { injector: this.injector });
  }
}
