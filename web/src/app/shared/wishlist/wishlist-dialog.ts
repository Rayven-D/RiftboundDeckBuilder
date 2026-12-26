import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { CollectionCatalogView } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import type { Folder, UserDeck } from '../storage/records';
import { CardSheet } from '../card-sheet/card-sheet';
import { keepStepFocus } from '../card-sheet/step-focus';
import { Icon } from '../icon';
import { playEnter } from '../motion';
import { WishlistDetails } from './wishlist-details';
import { entryName } from './wishlist-page-view';

/** What the page gives the dialog; the functions read the page's signals, so the dialog stays live (WISH-077). */
export interface WishlistDialogData {
  readonly entryId: string;
  view(entryId: string): WishlistEntryView | null;
  neighbour(entryId: string, step: -1 | 1): string | null;
  catalog(): CollectionCatalogView;
  folders(): readonly Folder[];
  decks(): readonly UserDeck[];
  onWant(entryId: string, want: number): void;
  /** Resolves to the entry the details stay on (a merge moves them, WISH-014). */
  onPrinting(entryId: string, choice: string): Promise<string>;
  onRemove(entryId: string): void;
}

/** Closed result: the tile to return focus to; `gone` = the entry left while open (WISH-034). */
export interface WishlistDialogResult {
  readonly entryId: string;
  readonly gone: boolean;
  readonly navigated?: boolean;
}

export const WISHLIST_DIALOG_TITLE_ID = 'wishlist-dialog-title';

/**
 * The Wishlist card details below 64rem (WISH-030, WISH-031, WISH-034): the centred `.card-dialog-panel` on tablets
 * and, on phones, the H-698 bottom sheet (the shared `CardSheet` chrome: handle, swipe down, Back, step bar). The
 * content is the shared `app-wishlist-details`.
 */
@Component({
  selector: 'app-wishlist-dialog',
  imports: [WishlistDetails, Icon, MatButton, MatIconButton],
  template: `
    @if (view(); as v) {
      <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="head-row">
          <h2 #title class="title" [id]="titleId">{{ name() }}</h2>
          <div class="head-actions">
            <button matIconButton type="button" class="head-step" aria-label="Previous card" [disabled]="!prev()" (click)="step(-1, $event)">
              <app-icon name="chevron_left" />
            </button>
            <button matIconButton type="button" class="head-step" aria-label="Next card" [disabled]="!next()" (click)="step(1, $event)">
              <app-icon name="chevron_right" />
            </button>
            <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
              <app-icon name="close" />
            </button>
          </div>
        </div>
      </div>
      <div #sheetBody class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
        <app-wishlist-details
          #content
          ids="wish-dialog"
          [view]="v"
          [catalog]="data.catalog()"
          [folders]="data.folders()"
          [decks]="data.decks()"
          (want)="data.onWant(entryId(), $event)"
          (printing)="choose($event)"
          (remove)="data.onRemove(entryId())"
          (navigated)="leave()"
        />
      </div>
      <!-- Brief H-698 S5: on phones Previous / Next live in a bar at the bottom of the sheet (last in tab order). -->
      <div class="step-bar">
        <button matButton type="button" aria-label="Previous card" [disabled]="!prev()" (click)="step(-1, $event)">
          <span class="step-label"><app-icon name="chevron_left" />Previous</span>
        </button>
        <button matButton type="button" class="step-next" aria-label="Next card" [disabled]="!next()" (click)="step(1, $event)">
          <span class="step-label">Next<app-icon name="chevron_right" /></span>
        </button>
      </div>
    }
  `,
  styleUrl: './wishlist-dialog.scss',
})
export class WishlistDialog {
  protected readonly data = inject<WishlistDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<WishlistDialog, WishlistDialogResult>>(MatDialogRef);
  private readonly injector = inject(Injector);
  protected readonly titleId = WISHLIST_DIALOG_TITLE_ID;
  readonly entryId = signal(this.data.entryId);
  protected readonly view = computed(() => this.data.view(this.entryId()));
  protected readonly name = computed(() => {
    const v = this.view();
    return v ? entryName(v) : '';
  });
  protected readonly prev = computed(() => this.data.neighbour(this.entryId(), -1));
  protected readonly next = computed(() => this.data.neighbour(this.entryId(), 1));
  private readonly sheetBody = viewChild<ElementRef<HTMLElement>>('sheetBody');
  private readonly content = viewChild('content', { read: ElementRef });
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  /** Brief H-698: the phone bottom sheet (animated close, swipe down, head divider) and Back closing it. */
  protected readonly sheet = new CardSheet(this.ref, () => this.report());
  /** A printing change is in flight: the entry may be merged away, so "gone" waits for its answer. */
  private choosing = false;

  constructor() {
    // WISH-034: the entry left while open → close; the page shows "That card left your wishlist."
    effect(() => {
      if (!this.view() && !this.choosing) this.ref.close({ entryId: this.entryId(), gone: true });
    });
    this.ref.disableClose = true; // Escape and backdrop go through close() to report the tile
    this.ref.backdropClick().subscribe(() => this.close());
    this.ref.keydownEvents().subscribe((e) => this.onKey(e));
  }

  protected close(): void {
    this.sheet.dismiss();
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.close();
  }

  private report(): void {
    this.ref.close({ entryId: this.entryId(), gone: false });
  }

  /** A "Needed for" link: the dialog closes and the page follows the link. */
  protected leave(): void {
    this.ref.close({ entryId: this.entryId(), gone: false, navigated: true });
  }

  /** WISH-012 / WISH-014: the details stay open, on the merged entry when the change merged two. */
  protected async choose(choice: string): Promise<void> {
    this.choosing = true;
    try {
      this.entryId.set(await this.data.onPrinting(this.entryId(), choice));
    } finally {
      this.choosing = false;
    }
    if (!this.view()) this.ref.close({ entryId: this.entryId(), gone: true });
  }

  /** WISH-034: Previous / Next in the shown order; the body starts at its top (Brief H-698 S5). */
  protected step(dir: -1 | 1, press?: Event): void {
    const id = dir === -1 ? this.prev() : this.next();
    if (!id) return;
    keepStepFocus(press, this.injector);
    this.entryId.set(id);
    this.sheetBody()?.nativeElement.scrollTo?.({ top: 0 });
    afterNextRender(
      () => {
        playEnter(this.content()?.nativeElement, { axis: 'x', shift: '--move-shift', sign: dir });
        playEnter(this.title()?.nativeElement, { dur: '--dur-fast' });
      },
      { injector: this.injector },
    );
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    } else if ((e.key === '[' || e.key === ']') && !isTyping(e.target)) {
      e.preventDefault();
      this.step(e.key === '[' ? -1 : 1);
    }
  }
}

/** `[` / `]` never step while the user types or picks in a field. */
export function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}
