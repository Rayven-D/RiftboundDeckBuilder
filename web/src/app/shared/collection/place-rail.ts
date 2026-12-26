import { Component, ElementRef, afterNextRender, effect, inject, input, output, signal, viewChild, Injector } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CardSheet } from '../card-sheet/card-sheet';
import { Icon } from '../icon';
import { FOLDER_TEXT, type PlaceSel, type RailRow, placeParam, samePlaceSel } from './places-view';
import { PriceChip } from '../prices/price-chip';

/**
 * One place row (Brief H-707 §2.1): icon · name (ellipsis, full name in `title`) · count; a folder not used for decks
 * adds the `block` glyph. The accessible name is the row's label ("Main binder, 612 copies, not used for decks").
 */
@Component({
  selector: 'app-place-row',
  imports: [Icon, PriceChip],
  template: `
    <app-icon [name]="row().icon" class="row-icon" />
    <span class="row-name" [attr.title]="row().name">{{ row().name }}</span>
    @if (row().notForDecks) {
      <app-icon name="block" class="row-block" />
    }
    @if (row().hidden) {
      <!-- H-833 FRND-042 (brief H-830 §6.3): beside the block glyph; the label says it. -->
      <app-icon name="visibility_off" class="row-block row-hidden" />
    }
    <span class="row-count">{{ row().count.toLocaleString('en-US') }}</span>
    @if (row().total !== undefined) {
      <!-- PRICE-064 (a) / Brief H-1511 §3.2: the amount only, lighter border; the row's name already says it. On a second
           line, right aligned: the 14rem rail cuts "Master collection" when the chip sits beside it. -->
      <app-price-chip class="row-total" aria-hidden="true" [text]="row().total!" [loading]="!row().total" [tooltip]="row().totalTooltip ?? null" [icon]="false" [quiet]="true" />
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    .row-icon {
      flex: none;
      font-size: 20px;
    }
    .row-name {
      flex: 1 1 0;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row-block {
      flex: none;
      font-size: 14px;
      color: var(--color-text-muted);
    }
    .row-total {
      flex: 0 0 100%;
      justify-content: flex-end;
    }
    .row-count {
      flex: none;
      font-size: var(--font-size-xs);
      font-variant-numeric: tabular-nums;
      color: var(--color-text-muted);
    }
  `,
})
export class PlaceRow {
  readonly row = input.required<RailRow>();
}

/** The bar sits 8 px in from the top and bottom of the active row (the old ::before offsets). */
export function barTarget(rowTop: number, rowHeight: number): { top: number; height: number } {
  return { top: rowTop + 8, height: Math.max(0, rowHeight - 16) };
}

/** Shared row styles for the rail and the phone sheet. */
const ROW_STYLES = `
  .place-link {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-control);
    color: var(--color-text);
    font-size: var(--font-size-sm);
    text-decoration: none;
  }
  .place-link--priced {
    flex-wrap: wrap;
    row-gap: 2px;
    padding-block: var(--space-2);
  }
  .place-link:hover {
    background: color-mix(in srgb, var(--color-surface-raised) 60%, transparent);
  }
  /* Redesign B round 2 (RJ 2026-12-04: "keep it uniform"): the current place is a filled rounded row, like the
     sidebar's active item; no accent stripe on its left edge. */
  .place-link[aria-current='page'] {
    background: var(--color-sidebar-active);
    font-weight: 600;
  }
  .eyebrow {
    margin: var(--space-3) 0 var(--space-1);
    padding: 0 var(--space-3);
    font-size: var(--font-size-xs);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text-muted);
  }
  .new {
    justify-content: flex-start;
    min-height: 44px;
    margin-top: var(--space-1);
    /* H-778: the button is already 44px tall; Material's 48px touch-target span stuck out 2px below it and gave the rail a scrollbar. */
    --mat-button-text-touch-target-display: none;
    /* H-1954: the padding stays 12px with the icon in Material's slot, so the icon lines up with the rows'. */
    --mat-button-text-with-icon-horizontal-padding: 12px;
  }
  .limit {
    margin: 0;
    padding: 0 var(--space-3);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
`;

/**
 * SPEC-015 COPY-075 / SPEC-007 COLL-112 (Brief H-707 §2.1): the desktop location rail. A `nav` "Collection places" of
 * links (`aria-current="page"` on the shown place): Master collection, Card Inbox, In decks, FOLDERS, each folder in
 * creation order, New folder. A click is handed to the page (`picked`), which keeps the search keys in the address.
 */
@Component({
  selector: 'app-place-rail',
  imports: [PlaceRow, MatButton, Icon],
  template: `
    <nav #nav aria-label="Collection places" class="rail" [attr.aria-busy]="loading() ? 'true' : null">
      @if (loading()) {
        <!-- H-753: skeleton rows while the folders load (no shimmer; the grid skeleton does the same). -->
        <ul class="skeleton-list" aria-hidden="true">
          @for (n of skeletonRows; track n) {
            <li class="skeleton-row"></li>
          }
        </ul>
        <span class="visually-hidden">Loading your places…</span>
      } @else {
      <span class="bar" aria-hidden="true" [class.bar--on]="bar() !== null" [class.bar--anim]="animate()" [style.transform]="bar() ? 'translateY(' + bar()!.top + 'px)' : null" [style.height.px]="bar()?.height ?? null"></span>
      <ul>
        @for (row of fixed(); track $index) {
          <li>
            <a
              class="place-link"
              [class.place-link--priced]="row.total !== undefined"
              [attr.href]="href(row.sel)"
              [attr.aria-current]="isActive(row.sel) ? 'page' : null"
              [attr.aria-label]="row.label"
              (click)="$event.preventDefault(); picked.emit(row.sel)"
              ><app-place-row [row]="row"
            /></a>
          </li>
        }
      </ul>
      @if (folders().length > 0) {
        <p class="eyebrow" aria-hidden="true">Folders</p>
        <ul aria-label="Folders">
          @for (row of folders(); track $index) {
            <li>
              <a
                class="place-link"
              [class.place-link--priced]="row.total !== undefined"
                [attr.href]="href(row.sel)"
                [attr.aria-current]="isActive(row.sel) ? 'page' : null"
                [attr.aria-label]="row.label"
                (click)="$event.preventDefault(); picked.emit(row.sel)"
                ><app-place-row [row]="row"
              /></a>
            </li>
          }
        </ul>
      }
      @if (showFolders()) {
        <button
          matButton
          type="button"
          class="new"
          [attr.aria-disabled]="atLimit() ? 'true' : null"
          [attr.aria-describedby]="atLimit() ? 'folder-limit' : null"
          (click)="!atLimit() && newFolder.emit()"
        >
          <app-icon matButtonIcon name="add" />New folder
        </button>
        @if (atLimit()) {
          <p class="limit" id="folder-limit">{{ text.limit }}</p>
        }
      }
      }
    </nav>
  `,
  styles: `
    :host {
      display: block;
    }
    .rail {
      position: relative;
    }
    /* H-753 (Brief H-707 section 13): the active bar is one element that slides between rows. Reduced motion: the
       global block removes the transition, so it jumps. */
    /* Redesign B round 6 (RM-06 a): the H-753 bar is back as the filled row itself, behind the row's text, and slides
       to the new place. The script still places it 8 px inside the row (barTarget); the negative margin and the
       padding give it the row's full height. Reduced motion: the global block removes the transition. */
    .rail {
      isolation: isolate;
    }
    .bar {
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      z-index: -1;
      box-sizing: content-box;
      margin-top: -8px;
      padding-block: 8px;
      border-radius: var(--radius-control);
      background: var(--color-sidebar-active);
      opacity: 0;
      pointer-events: none;
    }
    .rail:has(.bar--on) .place-link[aria-current='page'] {
      background: transparent;
    }
    .bar--on {
      opacity: 1;
    }
    .bar--anim {
      transition: transform var(--dur-med) var(--ease-out), height var(--dur-med) var(--ease-out);
    }
    .skeleton-list {
      display: block;
    }
    .skeleton-row {
      height: 20px;
      margin: 12px var(--space-3);
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    ${ROW_STYLES}
  `,
})
export class PlaceRail {
  /** H-753: skeleton rows while the folders load. */
  readonly loading = input(false);
  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];
  private readonly nav = viewChild<ElementRef<HTMLElement>>('nav');
  private readonly injector = inject(Injector);
  protected readonly bar = signal<{ top: number; height: number } | null>(null);
  /** False for the first placement, so the bar appears in place instead of sliding in. */
  protected readonly animate = signal(false);
  constructor() {
    effect(() => {
      this.rows();
      this.active();
      this.loading();
      afterNextRender(() => this.place(), { injector: this.injector });
    });
  }
  private place(): void {
    const el = this.nav()?.nativeElement.querySelector<HTMLElement>('.place-link[aria-current="page"]');
    if (!el) {
      this.bar.set(null);
      return;
    }
    const t = barTarget(el.offsetTop, el.offsetHeight);
    this.bar.set(t);
    // Slide only once a first position is set.
    if (!this.animate()) setTimeout(() => this.animate.set(true));
  }

  readonly rows = input.required<readonly RailRow[]>();
  readonly active = input.required<PlaceSel>();
  /** False while the folders can't be read (Master only, no New folder, COLL-119). */
  readonly showFolders = input(true);
  readonly atLimit = input(false);
  /** H-902: the page the links point to (a friend's Collection keeps the friend's space in the address). */
  readonly baseHref = input('/collection');
  readonly newFolder = output<void>();
  readonly picked = output<PlaceSel>();
  protected readonly text = FOLDER_TEXT;
  /** A plain link (middle-click opens the place); a click is handled by the page, which keeps the search keys. */
  protected href(sel: PlaceSel): string {
    const v = placeParam(sel);
    return v ? `${this.baseHref()}?in=${encodeURIComponent(v)}` : this.baseHref();
  }
  protected fixed(): RailRow[] {
    return this.rows().filter((r) => !r.folder);
  }
  protected folders(): RailRow[] {
    return this.rows().filter((r) => r.folder);
  }
  protected isActive(sel: PlaceSel): boolean {
    return samePlaceSel(sel, this.active());
  }
}

export interface PlaceSheetData {
  readonly rows: readonly RailRow[];
  readonly active: PlaceSel;
  readonly showFolders: boolean;
  readonly atLimit: boolean;
}

/** Closed with the place picked, or 'new' for New folder. */
export type PlaceSheetResult = PlaceSel | 'new';

/**
 * Brief H-707 §2.2 (phones): the location button opens an H-698 sheet titled "Show" with the same rows (52 px) and
 * New folder at the bottom; Back, swipe and Escape close it.
 */
@Component({
  selector: 'app-place-sheet',
  imports: [PlaceRow, MatButton, MatIconButton, Icon],
  template: `
    <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" id="place-sheet-title">Show</h2>
        <button matIconButton type="button" class="close-button" aria-label="Close" (click)="close()">
          <app-icon name="close" />
        </button>
      </div>
    </div>
    <div class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
      <ul class="sheet-list">
        @for (row of data.rows; track $index) {
          @if (row.folder && $index > 0 && !data.rows[$index - 1].folder) {
            <li class="eyebrow" aria-hidden="true">Folders</li>
          }
          <li>
            <a
              class="place-link sheet-link"
              href=""
              [attr.aria-current]="isActive(row.sel) ? 'page' : null"
              [attr.aria-label]="row.label"
              (click)="$event.preventDefault(); pick(row.sel)"
              ><app-place-row [row]="row"
            /></a>
          </li>
        }
      </ul>
      @if (data.showFolders) {
        <button
          matButton
          type="button"
          class="new"
          [attr.aria-disabled]="data.atLimit ? 'true' : null"
          (click)="!data.atLimit && ref.close('new')"
        >
          <app-icon matButtonIcon name="add" />New folder
        </button>
        @if (data.atLimit) {
          <p class="limit">{{ text.limit }}</p>
        }
      }
    </div>
  `,
  styles: `
    /* OWN-163 (b), H-1300: as tall as its content up to the shared sheet cap; past the cap the head stays and the
       body scrolls (the host shrinks in the dialog surface's column instead of being clipped). */
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      padding: var(--space-4);
      background: var(--color-surface);
      color: var(--color-text);
    }
    .head {
      flex: none;
    }
    .head-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }
    .title {
      margin: 0;
      font-size: var(--font-size-lg);
    }
    .sheet-body {
      display: block;
      flex: 1 1 auto;
      min-height: 0;
      overflow: auto;
      padding: var(--space-2) 0 var(--space-4);
    }
    .sheet-link {
      min-height: 52px;
    }
    .sheet-handle {
      width: 36px;
      height: 4px;
      margin: 0 auto var(--space-2);
      border-radius: 2px;
      background: var(--color-border-strong);
    }
    ${ROW_STYLES}
  `,
})
export class PlaceSheet {
  protected readonly data = inject<PlaceSheetData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<PlaceSheet, PlaceSheetResult>>(MatDialogRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());
  protected readonly text = FOLDER_TEXT;

  protected isActive(sel: PlaceSel): boolean {
    return samePlaceSel(sel, this.data.active);
  }

  protected pick(sel: PlaceSel): void {
    this.ref.close(sel);
  }

  protected close(): void {
    this.sheet.dismiss();
  }
}
