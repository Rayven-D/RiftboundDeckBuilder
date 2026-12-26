import { Component, ElementRef, Injector, afterNextRender, computed, inject, input, model, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import type { DeckOwnershipView } from '../../core/decks';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { playHeight } from '../motion';
import { DETAIL_TEXT, excludedLine, missingCopies, missingGroups } from './detail-view';
import { OWN_DECK_TITLE } from './own-deck-title';

/** OWN-052 / OWN-053: the two copy actions. */
export type CopyMode = 'sections' | 'merged';

let nextId = 0;

/**
 * The missing list (SPEC-005 OWN-051…053; Decks Components §11 `app-deck-summary`): in the Missing tab of the desktop
 * panel (OWN-111 (c)) and under the header below 64rem, behind the
 * Show / Hide row of OWN-161 (`disclosure`, H-800). The missing list is grouped by section. "Copy missing list" is a split button with "Copy as one list" (OWN-053); hidden when nothing is
 * missing or ownership is unavailable (OWN-116). OWN-152 (H-729): "Add to wishlist" sits right after it and shares its
 * place and visibility; the two wrap together. H-1422 (Copy Review E5, Decks finding 5): the copies and cards counts are
 * in the header only, so the block starts at its list (only the "excluded from decks" note stays, under the heading).
 */
@Component({
  selector: 'app-deck-missing',
  imports: [Icon, MetaChip, MatButton, MatIconButton, MatMenu, MatMenuItem, MatMenuTrigger, NgTemplateOutlet],
  template: `
    @let v = view();
    @if (!v.ownershipAvailable) {
      <p class="muted">{{ text.ownershipUnavailable }}</p>
    } @else {
      @if (v.summary.copiesRequired > 0) {
        @if (v.missing.length === 0) {
          <!-- H-466: nothing missing → a plain "Missing" heading, no "· 0 copies". -->
          <h2 class="missing-title" tabindex="-1">Missing</h2>
          <p class="all"><app-icon name="check_circle" />{{ text.allAvailable }}</p>
        } @else {
          @if (disclosure()) {
            <!-- OWN-161 (H-800): one row with Show / Hide; the block behind it stays hidden (not just clipped). -->
            <div class="missing-row">
              <h2 class="missing-title chip-row" tabindex="-1">Missing<app-meta-chip [text]="totalText()" /></h2>
              <button
                type="button"
                class="toggle"
                data-test="missing-toggle"
                [attr.aria-expanded]="open()"
                [attr.aria-controls]="listId"
                [attr.aria-label]="open() ? 'Hide missing cards' : 'Show missing cards, ' + totalText()"
                (click)="toggle()"
              >
                {{ open() ? 'Hide' : 'Show' }}<app-icon name="expand_more" class="chevron" />
              </button>
            </div>
            <div class="block" [id]="listId" [hidden]="!open()">
              <ng-container [ngTemplateOutlet]="own" />
              <ng-container [ngTemplateOutlet]="excludedNote" />
              <ng-container [ngTemplateOutlet]="list" />
              @if (showCopy()) {
                <ng-container [ngTemplateOutlet]="actions" />
              }
            </div>
          } @else {
            @if (showCopy() && copyPlacement() === 'heading') {
              <!-- H-669 (RJ 2026-11-26): on desktop the split button sits on the Missing heading row, right-aligned. -->
              <div class="missing-head">
                <h2 class="missing-title chip-row" tabindex="-1">Missing<app-meta-chip [text]="totalText()" /></h2>
                <ng-container [ngTemplateOutlet]="own" />
                <ng-container [ngTemplateOutlet]="actions" />
              </div>
            } @else {
              <h2 class="missing-title chip-row" tabindex="-1">Missing<app-meta-chip [text]="totalText()" /></h2>
              <ng-container [ngTemplateOutlet]="own" />
            }
            <ng-container [ngTemplateOutlet]="excludedNote" />
            <ng-container [ngTemplateOutlet]="list" />
            @if (showCopy() && copyPlacement() === 'end') {
              <ng-container [ngTemplateOutlet]="actions" />
            }
          }
        }
      }
    }
    <!-- OWN-174 (H-1104): the first control of the area; absent, not disabled, when the action isn't offered. -->
    <ng-template #own>
      @if (ownable()) {
        <button matButton="filled" type="button" class="own" data-test="own-deck" (click)="ownRequested.emit()">
          <app-icon name="check_circle" />{{ ownText }}
        </button>
      }
    </ng-template>
    <!-- OWN-050: "n copies excluded from decks" (the copies and cards lines are in the header only, H-1422 E5). -->
    <ng-template #excludedNote>
      @if (showCounts() && excluded(); as x) {
        <p class="muted small excluded">{{ x }}</p>
      }
    </ng-template>
    <ng-template #list>
      <div>
        @for (g of groups(); track g.zone) {
          <h3>{{ g.label }}</h3>
          <ul class="lines">
            @for (m of g.lines; track m.cardKey) {
              <li><span class="qty">{{ m.missing }}</span> {{ m.name }}</li>
            }
          </ul>
        }
      </div>
      @if (fillable() > 0) {
        <!-- OWN-143 / COPY-080 (H-722): free copies of missing cards can go in. -->
        <button matButton="tonal" type="button" class="fill" data-test="fill-free" (click)="fillRequested.emit()">
          <app-icon name="library_add" />{{ text.fillFree }}
        </button>
      }
    </ng-template>
    <!-- OWN-052 / OWN-053: one copy control, placed at the end (phone, tablet) or on the heading row (desktop, H-669). -->
    <ng-template #actions>
      <div class="actions" [class.actions--head]="copyPlacement() === 'heading'">
        <div class="copy">
          <button matButton="outlined" type="button" class="copy-main" (click)="copyRequested.emit('sections')">
            <app-icon name="content_copy" />Copy missing list
          </button>
          <button matIconButton type="button" class="copy-more" aria-label="More copy options" [matMenuTriggerFor]="copyMenu">
            <app-icon name="expand_more" />
          </button>
          <mat-menu #copyMenu="matMenu" xPosition="before">
            <button mat-menu-item type="button" (click)="copyRequested.emit('merged')">Copy as one list</button>
          </mat-menu>
        </div>
        @if (wishlist()) {
          <!-- OWN-152 / WISH-050 (H-729): one click, no dialog. Blocked (WISH-055) it stays focusable and the press
               shows the reason, so the press is always sent to the page. -->
          <button
            matButton="outlined"
            type="button"
            class="wishlist-add"
            data-test="add-to-wishlist"
            aria-label="Add missing cards to wishlist"
            [aria-disabled]="wishlistBlocked()"
            (click)="wishlistRequested.emit()"
          >
            <app-icon name="bookmark_add" />Add to wishlist
          </button>
        }
      </div>
    </ng-template>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    p {
      margin: 0;
      font-size: var(--font-size-sm);
    }
    .excluded {
      margin-bottom: var(--space-2);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .small {
      font-size: var(--font-size-xs);
    }
    .fill {
      margin: var(--space-3) 0 var(--space-2);
      min-height: 44px;
    }
    /* OWN-174 (b): full width on phones and in the desktop panel, its content's width between. */
    .own {
      /* At least 44px, and taller when large text wraps. */
      height: auto;
      min-height: 44px;
      margin: 0 0 var(--space-3);
      padding-block: 4px;
    }
    .own app-icon {
      margin-inline-end: var(--space-2);
      font-size: 18px;
    }
    .missing-head .own {
      flex: 1 0 100%;
      margin: 0;
    }
    @media (max-width: 40rem) {
      .own {
        width: 100%;
      }
    }
    .missing-title {
      margin: 0 0 var(--space-2);
      font-size: var(--font-size-md);
    }
    h3 {
      margin: var(--space-3) 0 var(--space-1);
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-weight: 600;
      letter-spacing: 0;
      color: var(--color-text-muted);
    }
    .lines {
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: var(--font-size-sm);
    }
    .lines li {
      padding: 1px 0;
    }
    .qty {
      display: inline-block;
      min-width: 2ch;
      margin-inline-end: var(--space-1);
      text-align: right;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .all {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      color: var(--color-accent-text);
      font-weight: 600;
    }
    /* OWN-161 (b): one full-width row, at least 44px; the Show / Hide button's target covers the whole row. */
    .missing-row {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      min-height: 44px;
    }
    .missing-row .missing-title {
      margin: 0;
    }
    .toggle {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--space-1);
      min-width: 44px;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: var(--color-accent-text);
      font: inherit;
      font-size: var(--font-size-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .toggle::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .toggle:hover {
      text-decoration: underline;
    }
    .toggle:focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: -2px;
    }
    .chevron {
      font-size: 20px;
      transition: transform var(--dur-fast) var(--ease-out);
    }
    .toggle[aria-expanded='true'] .chevron {
      transform: rotate(180deg);
    }
    .block {
      padding: var(--space-2) 0 var(--space-4);
    }
    .block[hidden] {
      display: none;
    }
    /* Brief H-733 S13: the content fades in on open only (the height is played by toggle()). */
    @media (prefers-reduced-motion: no-preference) {
      .block:not([hidden]) {
        animation: missing-block-in var(--dur-fast) var(--ease-out) 60ms backwards;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .chevron {
        transition: none;
      }
    }
    @keyframes missing-block-in {
      from {
        opacity: 0;
      }
    }
    /* OWN-152 (a): Copy missing list, then Add to wishlist; when both don't fit they stack, right-aligned. */
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      margin-top: var(--space-3);
    }
    @container (max-width: 25rem) {
      .actions {
        justify-content: flex-end;
      }
    }
    .copy {
      display: flex;
      align-items: center;
    }
    /* Brief H-708 §5: both buttons the same size, 44px high at every width (H-461 on phones). */
    .wishlist-add {
      --mat-button-outlined-container-height: 44px;
    }
    .wishlist-add app-icon {
      margin-inline-end: var(--space-2);
      font-size: 18px;
    }
    .wishlist-add[aria-disabled='true'] {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .missing-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      margin-bottom: var(--space-2);
    }
    .missing-head .missing-title {
      margin: 0;
    }
    /* H-1422 (Decks finding 10): in the 320 px panel the two actions sit in one column under the heading, same width. */
    .actions--head {
      flex-basis: 100%;
      flex-direction: column;
      flex-wrap: nowrap;
      align-items: stretch;
      margin-top: 0;
    }
    .actions--head .copy-main {
      flex: 1;
    }
    .copy-main {
      --mat-button-outlined-container-height: 44px;
      border-top-right-radius: 0;
      border-bottom-right-radius: 0;
      --mat-button-outlined-container-shape: var(--radius-md) 0 0 var(--radius-md);
    }
    .copy-main app-icon {
      margin-inline-end: var(--space-2);
      font-size: 18px;
    }
    .copy-more {
      width: 44px;
      height: 44px;
      padding: 10px;
      margin-inline-start: -1px;
      border: 1px solid var(--color-border-strong);
      border-radius: 0 var(--radius-md) var(--radius-md) 0;
      font-size: 24px;
    }
  `,
})
export class DeckMissing {
  readonly view = input.required<DeckOwnershipView>();
  /** Show the "excluded from decks" note under the Missing heading (the counts themselves are in the header, E5). */
  readonly showCounts = input(true);
  readonly showCopy = input(true);
  /** Where the copy control goes: after the list (phone and tablet) or on the heading row, right-aligned (desktop, H-669). */
  readonly copyPlacement = input<'heading' | 'end'>('end');
  /** OWN-161 (below 64rem): the block sits behind one Show / Hide row while something is missing. */
  readonly disclosure = input(false);
  /** OWN-161 (c): the open state, held by the page (collapsed when Deck detail opens, never stored). */
  readonly open = model(false);
  readonly copyRequested = output<CopyMode>();
  /** OWN-143: copies Fill with free copies could move (0 = the button is hidden: locked, read-only or nothing free). */
  readonly fillable = input(0);
  readonly fillRequested = output<void>();
  /** OWN-152 (d): offer "Add to wishlist" (it also needs the copy control's own conditions: something missing). */
  readonly wishlist = input(false);
  /** WISH-055: the button is `aria-disabled`; its press still reaches the page, which shows the reason. */
  readonly wishlistBlocked = input(false);
  readonly wishlistRequested = output<void>();
  /** OWN-174 (H-1104): offer "I own this deck" (own Deck detail only). */
  readonly ownable = input(false);
  readonly ownRequested = output<void>();

  protected readonly text = DETAIL_TEXT;
  protected readonly ownText = OWN_DECK_TITLE;
  protected readonly listId = `missing-list-${++nextId}`;
  protected readonly excluded = computed(() => excludedLine(this.view()));
  protected readonly totalText = computed(() => {
    const n = missingCopies(this.view());
    return `${n} ${n === 1 ? 'copy' : 'copies'}`;
  });
  protected readonly groups = computed(() => missingGroups(this.view()));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** OWN-161 (f): the height changes per Brief H-733 S13 (instant under reduced motion); focus stays on the button. */
  protected toggle(): void {
    const el = this.host.nativeElement;
    const from = el.offsetHeight;
    this.open.update((x) => !x);
    afterNextRender(() => playHeight(el, from), { injector: this.injector });
  }
}
