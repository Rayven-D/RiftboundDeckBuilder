import { Component, computed, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import type { DeckCard, DeckZone } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { Icon } from '../icon';
import { LIMITS } from '../storage/records';

export interface RowMove {
  readonly to: DeckZone;
  readonly count: number | 'all';
}

/**
 * `app-editor-row` (Brief H-706 B3; SPEC-006 DECK-115, DECK-116, DECK-126): one draft entry in the deck panel, full
 * colour. Thumbnail and name open Card details; − / + outside the single slots (− at 1 is a delete icon, + disabled at
 * 999); ⋮ holds Move to / Move 1 to (only the DECK-114 zones), Card details and Remove from deck.
 */
@Component({
  selector: 'app-editor-row',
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
        <button matIconButton type="button" class="step" [attr.aria-label]="'Add one ' + e.name" [disabled]="e.qty >= max" (click)="inc.emit()">
          <app-icon name="add" />
        </button>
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
        @for (z of moves(); track z) {
          <button mat-menu-item type="button" (click)="move.emit({ to: z, count: 1 })">Move 1 to {{ label[z] }}</button>
        }
      }
      @if (moves().length > 0) {
        <mat-divider />
      }
      <button mat-menu-item type="button" (click)="details.emit()">Card details</button>
      <button mat-menu-item type="button" class="danger" (click)="remove.emit()">Remove from deck</button>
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
    .name {
      overflow: hidden;
      font-size: var(--font-size-sm);
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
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
  readonly inc = output<void>();
  readonly dec = output<void>();
  readonly remove = output<void>();
  readonly move = output<RowMove>();
  readonly details = output<void>();

  protected readonly label = ZONE_LABEL;
  protected readonly max = LIMITS.maxDeckQty;
  /** DECK-115: Legend and Chosen Champion have no stepper. */
  protected readonly slot = computed(() => this.zone() === 'legend' || this.zone() === 'champion');
}
