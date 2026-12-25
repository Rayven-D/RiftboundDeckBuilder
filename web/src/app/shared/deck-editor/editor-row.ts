import { Component, computed, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import type { DeckCard, DeckZone } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { Icon } from '../icon';
import { LIMITS } from '../storage/records';
import type { AddBlock } from './guided-deck';

export interface RowMove {
  readonly to: DeckZone;
  readonly count: number | 'all';
}

/** SPEC-006 DECK-159, DECK-163 (H-1829): a row's limits in the guided New deck. */
export interface GuideRow {
  /** Why + adds no more; null = it does. */
  readonly block: AddBlock | null;
  /** The zones "Move 1 to" lists (`moves` are the ones for all copies). */
  readonly moveOne: readonly DeckZone[];
  /** false: no Remove from deck (the Legend is changed by choosing another). */
  readonly removable: boolean;
}

let nextReason = 0;

/**
 * `app-editor-row` (Brief H-706 B3; SPEC-006 DECK-115, DECK-116, DECK-126): one draft entry in the deck panel, full
 * colour. Thumbnail and name open Card details; − / + outside the single slots (− at 1 is a delete icon, + disabled at
 * 999); ⋮ holds Move to / Move 1 to (only the DECK-114 zones), Card details and Remove from deck.
 */
@Component({
  selector: 'app-editor-row',
  host: { '[class.counted]': '!slot()' },
  imports: [Icon, MatIconButton, MatMenu, MatMenuItem, MatMenuTrigger, MatDivider],
  template: `
    @let e = entry();
    <button type="button" class="open" [attr.aria-label]="'Card details: ' + e.name" (click)="details.emit()">
      <span class="thumb">
        @if (imageUrl(); as url) {
          <img [src]="url" [alt]="e.name" loading="lazy" (error)="$any($event.target).style.display = 'none'" />
        }
        <span class="thumb-text" aria-hidden="true">{{ e.name }}</span>
      </span>
      <span class="name" [attr.title]="e.name">{{ e.name }}</span>
    </button>
    @if (!slot()) {
      <span class="stepper">
        <button matIconButton type="button" class="step" [attr.aria-label]="e.qty <= 1 ? 'Remove ' + e.name : 'Remove one ' + e.name" (click)="dec.emit()">
          <app-icon [name]="e.qty <= 1 ? 'delete' : 'remove'" />
        </button>
        <span class="qty">{{ e.qty }}</span>
        @if (guide(); as g) {
          <!-- DECK-159: one button that stays focusable at a limit, with the reason as its description. -->
          @if (g.block; as b) {
            <span hidden [id]="reasonId">{{ b.text }}</span>
          }
          <button
            type="button"
            class="guide-step"
            [attr.aria-label]="'Add one ' + e.name"
            [attr.aria-disabled]="g.block ? 'true' : null"
            [attr.aria-describedby]="g.block ? reasonId : null"
            (click)="inc.emit()"
          >
            @if (g.block; as b) {
              {{ b.word }}
            } @else {
              <app-icon name="add" />
            }
          </button>
        } @else {
          <button matIconButton type="button" class="step" [attr.aria-label]="'Add one ' + e.name" [disabled]="e.qty >= max" (click)="inc.emit()">
            <app-icon name="add" />
          </button>
        }
      </span>
    }
    <button matIconButton type="button" class="more" [attr.aria-label]="'More actions for ' + e.name" [matMenuTriggerFor]="menu">
      <app-icon name="more_vert" />
    </button>
    <mat-menu #menu="matMenu" xPosition="before">
      @for (z of moves(); track z) {
        <button mat-menu-item type="button" (click)="move.emit({ to: z, count: 'all' })">Move to {{ label[z] }}</button>
      }
      @if (e.qty > 1) {
        @for (z of guide()?.moveOne ?? moves(); track z) {
          <button mat-menu-item type="button" (click)="move.emit({ to: z, count: 1 })">Move 1 to {{ label[z] }}</button>
        }
      }
      @if (moves().length > 0 || (e.qty > 1 && guide()?.moveOne?.length)) {
        <mat-divider />
      }
      <button mat-menu-item type="button" (click)="details.emit()">Card details</button>
      @if (guide()?.removable ?? true) {
        <button mat-menu-item type="button" class="danger" (click)="remove.emit()">Remove from deck</button>
      }
    </mat-menu>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 52px;
      padding: 0 var(--space-1);
      border-radius: var(--radius-sm);
    }
    :host(.added) {
      animation: row-added var(--dur-slow) var(--ease-out) 400ms both;
    }
    @keyframes row-added {
      from {
        background: var(--color-surface-raised);
      }
      to {
        background: transparent;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host(.added) {
        animation: none;
      }
    }
    .open {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 44px;
      align-items: center;
      gap: var(--space-2);
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .thumb {
      position: relative;
      flex: none;
      width: 32px;
      aspect-ratio: var(--card-aspect-ratio);
      overflow: hidden;
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
    }
    .thumb img {
      position: absolute;
      inset: 0;
      z-index: 1;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .thumb-text {
      display: block;
      padding: 1px;
      font-size: 6px;
      line-height: 1.1;
      color: var(--color-text-muted);
      overflow: hidden;
    }
    /* Two lines, so names that start the same can be told apart. */
    .name {
      display: -webkit-box;
      overflow: hidden;
      font-size: var(--font-size-sm);
      font-weight: 600;
      line-height: 1.3;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    .stepper {
      display: inline-flex;
      align-items: center;
    }
    .qty {
      min-width: 2ch;
      font-variant-numeric: tabular-nums;
      text-align: center;
      font-size: var(--font-size-sm);
    }
    .step,
    .more {
      --mat-icon-button-state-layer-size: 44px;
      width: 44px;
      height: 44px;
      padding: 10px;
    }
    .guide-step {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 24px;
      cursor: pointer;
    }
    .guide-step:hover {
      background: var(--color-surface-raised);
    }
    .guide-step[aria-disabled='true'] {
      background: none;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
      font-weight: 600;
      cursor: default;
    }
    /* On the narrowest phones the name has its own line, with the count and the menu below it. */
    @media (max-width: 22.5rem) {
      :host(.counted) {
        flex-wrap: wrap;
        row-gap: 0;
      }
      :host(.counted) .open {
        flex: 1 0 100%;
      }
      .stepper {
        margin-left: calc(32px + var(--space-2)); /* under the name */
      }
      :host(.counted) .more {
        margin-left: auto;
      }
    }
    .danger {
      color: var(--color-danger);
    }
  `,
})
export class EditorRow {
  readonly entry = input.required<DeckCard>();
  readonly zone = input.required<DeckZone>();
  readonly imageUrl = input<string | null>(null);
  /** DECK-114: the other zones the card may go to. */
  readonly moves = input<readonly DeckZone[]>([]);
  /** The guided New deck's limits; null = the full editor. */
  readonly guide = input<GuideRow | null>(null);
  readonly inc = output<void>();
  readonly dec = output<void>();
  readonly remove = output<void>();
  readonly move = output<RowMove>();
  readonly details = output<void>();

  protected readonly reasonId = `row-reason-${++nextReason}`;
  protected readonly label = ZONE_LABEL;
  protected readonly max = LIMITS.maxDeckQty;
  /** DECK-115: Legend and Chosen Champion have no stepper. */
  protected readonly slot = computed(() => this.zone() === 'legend' || this.zone() === 'champion');
}
