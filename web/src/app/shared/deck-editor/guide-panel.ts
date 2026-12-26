import { Component, input, output } from '@angular/core';
import { MatDivider } from '@angular/material/divider';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import type { DeckZone } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { Icon } from '../icon';
import type { RowMove } from './editor-row';
import type { AddBlock } from './guided-deck';

/** The ⋮ of a deck row's panel (DECK-172 (c)): only moves that fit. */
export interface GuidePanelMenu {
  readonly all: readonly DeckZone[];
  /** "Move 1 to"; empty with a single copy. */
  readonly one: readonly DeckZone[];
}

let nextReason = 0;

/**
 * `app-guide-panel` (SPEC-006 DECK-169, DECK-172; Brief H-1829 A4, A8): − number +, Card details and, in the deck list,
 * ⋮. Under a card it also shows the name and what the user owns; under a deck row those are in the row.
 */
@Component({
  selector: 'app-guide-panel',
  imports: [Icon, MatDivider, MatMenu, MatMenuItem, MatMenuTrigger],
  template: `
    @if (titled()) {
      <div class="who">
        <p class="name">{{ name() }}</p>
        @if (ownership()) {
          <p class="own">{{ ownership() }}</p>
        }
      </div>
    }
    @if (count() !== null) {
      <span class="stepper">
        <button type="button" class="round minus" [attr.aria-label]="'Remove one ' + name()" [attr.aria-disabled]="count() === 0 ? 'true' : null" (click)="count() && dec.emit()">
          <app-icon name="remove" />
        </button>
        <span class="qty">{{ count() }}</span>
        @if (block(); as b) {
          <span hidden [id]="reasonId">{{ b.text }}</span>
        }
        <!-- DECK-159: stays focusable at a limit, with the reason as its description. -->
        <button
          type="button"
          class="round plus"
          [attr.aria-label]="'Add one ' + name()"
          [attr.aria-disabled]="block() ? 'true' : null"
          [attr.aria-describedby]="block() ? reasonId : null"
          (click)="inc.emit()"
        >
          @if (block(); as b) {
            {{ b.word }}
          } @else {
            <app-icon name="add" />
          }
        </button>
      </span>
    }
    <button type="button" class="details" aria-haspopup="dialog" (click)="details.emit()">Card details</button>
    @if (menu(); as m) {
      <button type="button" class="round more" [attr.aria-label]="'More actions for ' + name()" [matMenuTriggerFor]="more"><app-icon name="more_vert" /></button>
      <mat-menu #more="matMenu" xPosition="before">
        @for (z of m.all; track z) {
          <button mat-menu-item type="button" (click)="move.emit({ to: z, count: 'all' })">Move to {{ label[z] }}</button>
        }
        @for (z of m.one; track z) {
          <button mat-menu-item type="button" (click)="move.emit({ to: z, count: 1 })">Move 1 to {{ label[z] }}</button>
        }
        @if (m.all.length > 0 || m.one.length > 0) {
          <mat-divider />
        }
        <button mat-menu-item type="button" class="danger" (click)="remove.emit()">Remove from deck</button>
      </mat-menu>
    }
  `,
  host: { role: 'group', '[attr.aria-label]': 'name()' },
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--space-2);
      animation: panel-in var(--dur-fast) var(--ease-out);
    }
    @keyframes panel-in {
      from {
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none;
      }
    }
    .who {
      flex: 1 1 8rem;
      min-width: 0;
      padding: var(--space-1) 0;
    }
    .name,
    .own {
      margin: 0;
      font-size: var(--font-size-sm);
      line-height: 1.3;
    }
    .name {
      font-weight: 600;
    }
    .own {
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    .stepper {
      display: inline-flex;
      align-items: center;
    }
    .round {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 44px;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--color-accent-text);
      font: inherit;
      font-size: 24px;
      cursor: pointer;
    }
    .round:hover {
      background: var(--color-surface-raised);
    }
    .round[aria-disabled='true'] {
      background: none;
      color: var(--color-text-muted);
      cursor: default;
    }
    .plus[aria-disabled='true'] {
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .qty {
      min-width: 2.25rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      text-align: center;
    }
    .details {
      min-height: 44px;
      padding: 0 var(--space-2);
      border: 0;
      background: none;
      color: var(--color-accent-text);
      font: inherit;
      font-size: var(--font-size-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .more {
      margin-left: auto;
    }
    .danger {
      color: var(--color-danger);
    }
  `,
})
export class GuidePanel {
  readonly name = input.required<string>();
  /** The name and ownership on screen (under a card). */
  readonly titled = input(false);
  readonly ownership = input<string | null>(null);
  /** null = no − and + (the Chosen Champion). */
  readonly count = input<number | null>(null);
  readonly block = input<AddBlock | null>(null);
  readonly menu = input<GuidePanelMenu | null>(null);
  readonly inc = output<void>();
  readonly dec = output<void>();
  readonly details = output<void>();
  readonly move = output<RowMove>();
  readonly remove = output<void>();
  protected readonly label = ZONE_LABEL;
  protected readonly reasonId = `panel-reason-${++nextReason}`;
}
