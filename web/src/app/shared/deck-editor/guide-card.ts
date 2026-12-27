import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';
import { StatusLabel } from '../status-label';
import type { AddBlock } from './guided-deck';

/** One fact under the art; the first one is the only one phones show (DECK-170 (d)). */
export interface GuideFact {
  readonly text: string;
  readonly kind: 'missing' | 'place' | 'owned';
}

/** What one card of a step shows (SPEC-006 DECK-170). */
export interface GuideCardView {
  readonly cardKey: string;
  readonly name: string;
  readonly imageUrl: string | null;
  /** Battlefields: the wide frame, with the name on phones too. */
  readonly wide: boolean;
  /** `choose`: Legend and champion; `toggle`: battlefields; `count`: Main Deck and Sideboard. */
  readonly mode: 'choose' | 'toggle' | 'count';
  /** `choose`: the chosen card; `toggle`: in the deck. */
  readonly on: boolean;
  /** `count`: the copies in this step's zone. */
  readonly count: number;
  /** DECK-159: why one more can't be added; null = it can. */
  readonly block: AddBlock | null;
  readonly banSoon: boolean;
  /** The card button's accessible name. */
  readonly label: string;
  /** The corner button's accessible name. */
  readonly cornerLabel: string;
  /** Most important first. */
  readonly facts: readonly GuideFact[];
  /** The panel's line under the name (DECK-169 (b)); null = the collection can't be read. */
  readonly ownership: string | null;
}

let nextReason = 0;

/**
 * `app-guide-card` (SPEC-006 DECK-157 to DECK-161, DECK-170; Brief H-1829 A3): a card in the guided New deck. Two
 * buttons side by side: the card itself (choose, add, take out) and its corner, which is (i) for Card details or, once
 * the step's zone holds copies, the count tag that opens the panel.
 */
@Component({
  selector: 'app-guide-card',
  imports: [CardArt, CountBadge, Icon, StatusLabel],
  template: `
    @let c = card();
    <button
      type="button"
      class="card"
      [attr.aria-label]="c.label"
      [attr.aria-pressed]="c.mode === 'choose' ? c.on : null"
      [attr.aria-disabled]="c.block ? 'true' : null"
      [attr.aria-describedby]="c.block ? reasonId : null"
      (click)="press.emit()"
    >
      <span class="art">
        <app-card-art [name]="c.name" state="full" [fill]="1" [imageUrl]="c.imageUrl" [landscape]="c.wide" decorative />
        @if (c.on) {
          <span class="tag" aria-hidden="true">{{ c.mode === 'choose' ? 'Chosen' : 'In deck' }}</span>
        }
      </span>
      <span class="name" [class.name--always]="c.wide" aria-hidden="true">{{ c.name }}</span>
    </button>
    <!-- One element for (i) and the count tag, so focus stays on it when the count changes. -->
    <button
      type="button"
      class="corner"
      [class.corner--count]="counted()"
      [class.corner--max]="counted() && max()"
      [attr.aria-label]="c.cornerLabel"
      [attr.aria-haspopup]="counted() ? null : 'dialog'"
      [attr.aria-expanded]="counted() ? panelId() !== null : null"
      [attr.aria-controls]="counted() ? panelId() : null"
      (click)="corner.emit()"
    >
      @if (counted()) {
        <app-count-badge [count]="c.count" [from]="1" [note]="max() ? 'Max' : ''" [bump]="bump()" />
      } @else {
        <span class="info"><app-icon name="info" /></span>
      }
    </button>
    @if (c.block; as b) {
      <span hidden [id]="reasonId">{{ b.text }}</span>
    }
    @if (c.facts.length > 0) {
      <!-- On Main Deck and Sideboard the card's name says all of this. -->
      <p class="facts" [attr.aria-hidden]="c.mode === 'count' ? 'true' : null">
        @for (f of c.facts; track f.text) {
          <span [class]="'fact fact--' + f.kind">{{ f.text }}</span>
        }
      </p>
    }
    @if (c.banSoon) {
      <app-status-label variant="upcoming" text="Ban soon" />
    }
  `,
  host: { '[class.wide]': 'card().wide', '[class.open]': 'panelId() !== null' },
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-content: start;
      justify-items: start;
      min-width: 0;
      container-type: inline-size;
    }
    /* The card covers the art (row 1) and the name (row 2); the corner lies on the art only. */
    .card {
      display: grid;
      grid-area: 1 / 1 / 3 / 2;
      grid-template-rows: subgrid;
      width: 100%;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .card[aria-disabled='true'] {
      cursor: default;
    }
    .card,
    .corner {
      scroll-margin-top: var(--guide-top, 0px);
      scroll-margin-bottom: var(--guide-bottom, 0px);
    }
    .art {
      position: relative;
      display: block;
      min-width: 0;
      border-radius: var(--radius-md);
    }
    :host(.wide) {
      --card-aspect-ratio: 88 / 63;
    }
    :host(.open) .art {
      outline: 3px solid var(--color-accent-text);
      outline-offset: 2px;
    }
    /* "Chosen" and "In deck": the count tag's look (COLL-125), at the other corner. */
    .tag {
      position: absolute;
      bottom: 4px;
      left: 4px;
      z-index: 1;
      display: flex;
      align-items: center;
      max-width: calc(100% - 52px);
      height: 1.5rem;
      padding: 0 11px;
      background: #ffffff;
      color: #ffffff;
      font-family: var(--font-display);
      font-size: var(--font-size-sm);
      font-weight: 700;
      line-height: 1;
      white-space: nowrap;
      clip-path: polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%);
    }
    .tag::before {
      content: '';
      position: absolute;
      inset: 1.5px;
      z-index: -1;
      background: var(--tag-green);
      clip-path: inherit;
    }
    .corner {
      position: relative;
      z-index: 2;
      grid-area: 1 / 1;
      place-self: end;
      min-width: 44px;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-control-inner);
      background: none;
      color: var(--color-text);
      font: inherit;
      cursor: pointer;
    }
    /* The count tag keeps inside its corner, so the corner grows with the text. */
    .corner--count {
      min-width: min(100%, max(44px, 2.75rem));
      min-height: max(44px, 2rem);
    }
    .corner--max {
      min-width: min(100%, 5.25rem);
    }
    /* Large text on a small card: the number only; the panel and the reason still say it. */
    @container (max-width: 5.2rem) {
      .corner--max {
        min-width: min(100%, max(44px, 2.75rem));
      }
      .corner--max ::ng-deep small {
        display: none;
      }
    }
    .corner:hover {
      filter: brightness(0.85);
    }
    .corner:active {
      transform: translateY(1px);
    }
    .corner:focus-visible {
      outline-offset: -2px;
    }
    .info {
      position: absolute;
      right: 5px;
      bottom: 5px;
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border: 1px solid var(--color-border-strong);
      border-radius: 50%;
      background: var(--color-surface);
      font-size: 20px;
    }
    .name {
      display: -webkit-box;
      overflow: hidden;
      margin-top: var(--space-1);
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      font-size: var(--font-size-sm);
      font-weight: 600;
      line-height: 1.3;
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-2);
      margin: 2px 0 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    .fact--owned {
      order: -1;
    }
    .fact--missing {
      color: var(--color-text);
      font-weight: 600;
    }
    app-status-label {
      margin-top: var(--space-1);
    }
    @media (max-width: 40rem) {
      .tag {
        height: 1.625rem;
      }
      .name:not(.name--always),
      .fact:not(:first-child) {
        display: none;
      }
    }
    @media (forced-colors: active) {
      .tag {
        border: 1px solid CanvasText;
        background: Canvas;
        clip-path: none;
        color: CanvasText;
      }
      .tag::before {
        display: none;
      }
    }
  `,
})
export class GuideCard {
  readonly card = input.required<GuideCardView>();
  /** The id of this card's open panel; null = closed. */
  readonly panelId = input<string | null>(null);
  readonly press = output<void>();
  readonly corner = output<void>();
  protected readonly reasonId = `guide-reason-${++nextReason}`;
  /** DECK-159: the card's own limit is reached (a full zone reads "Full" in the tools row). */
  protected readonly max = computed(() => this.card().block?.word === 'Max');
  protected readonly counted = computed(() => this.card().mode === 'count' && this.card().count > 0);

  /** The tag bumps when the count goes up (COLL-125 (e)). */
  protected readonly bump = signal(false);
  private last = -1;

  constructor() {
    effect(() => {
      const n = this.card().count;
      untracked(() => {
        if (this.last >= 0 && n > this.last) {
          this.bump.set(false);
          queueMicrotask(() => this.bump.set(true));
        }
        this.last = n;
      });
    });
  }
}
