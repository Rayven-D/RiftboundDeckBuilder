import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, type MatDialog, MatDialogRef } from '@angular/material/dialog';
import type { CollectionCatalogView } from '../../core/decks/types';
import { CardSheet, cardDialogConfig } from '../card-sheet/card-sheet';
import { keepStepFocus } from '../card-sheet/step-focus';
import { Icon } from '../icon';
import { playEnter } from '../motion';
import { isTyping } from '../wishlist/wishlist-dialog';
import { type FriendCardRow, FriendWishDetails } from './friend-wish-details';

/** What the page gives the dialog: its rows in page order, read live from the page. */
export interface FriendWishDialogData {
  readonly entryId: string;
  row(entryId: string): FriendCardRow | null;
  neighbour(entryId: string, step: -1 | 1): string | null;
  catalog(): CollectionCatalogView | null;
}

/** Closed result: the row to return focus to; `navigated` = Trade was followed. */
export interface FriendWishDialogResult {
  readonly entryId: string;
  readonly navigated?: boolean;
}

export const FRIEND_WISH_DIALOG_TITLE_ID = 'friend-wish-dialog-title';

/**
 * Opens the details of `data.entryId`. After closing, `focus` gets the row last shown, then the row pressed, until it
 * returns true (FRND-071 (b), TRADE-021 (d)).
 */
export function openFriendWishDialog(dialog: MatDialog, phone: boolean, data: FriendWishDialogData, focus: (entryId: string) => boolean): void {
  const ref = dialog.open<FriendWishDialog, FriendWishDialogData, FriendWishDialogResult>(FriendWishDialog, {
    ...cardDialogConfig(phone, { width: '40rem', maxHeight: '90vh' }),
    data,
    ariaLabelledBy: FRIEND_WISH_DIALOG_TITLE_ID,
    restoreFocus: false,
  });
  ref.afterClosed().subscribe((r) => {
    if (r?.navigated) return;
    if (!focus(r?.entryId ?? data.entryId)) focus(data.entryId);
  });
}

/**
 * The read-only card details of a friend's wishlist entry (brief H-830 §5.5; FRND-071) and of a trade line (TRADE-021):
 * the frame of your own Wishlist's card details (the centred dialog, the H-698 bottom sheet on phones with the step
 * bar) around `app-friend-wish-details`. Previous / Next in the page's order, no wrap.
 */
@Component({
  selector: 'app-friend-wish-dialog',
  imports: [FriendWishDetails, Icon, MatButton, MatIconButton],
  template: `
    @if (row(); as r) {
      <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="head-row">
          <h2 #title class="title" [id]="titleId">{{ r.name }}</h2>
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
        <app-friend-wish-details #content [row]="r" [catalog]="data.catalog()" (navigated)="leave()" />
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
  styleUrl: './friend-wish-dialog.scss',
})
export class FriendWishDialog {
  protected readonly data = inject<FriendWishDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<FriendWishDialog, FriendWishDialogResult>>(MatDialogRef);
  private readonly injector = inject(Injector);
  protected readonly titleId = FRIEND_WISH_DIALOG_TITLE_ID;
  private readonly entryId = signal(this.data.entryId);
  protected readonly row = computed(() => this.data.row(this.entryId()));
  protected readonly prev = computed(() => this.data.neighbour(this.entryId(), -1));
  protected readonly next = computed(() => this.data.neighbour(this.entryId(), 1));
  private readonly sheetBody = viewChild<ElementRef<HTMLElement>>('sheetBody');
  private readonly content = viewChild('content', { read: ElementRef });
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  /** Brief H-698: the phone bottom sheet (animated close, swipe down, head divider) and Back closing it. */
  protected readonly sheet = new CardSheet(this.ref, () => this.report());

  constructor() {
    // The row left the page (a Refresh, a new round of the trade): close, focus goes back to the page.
    effect(() => {
      if (!this.row()) this.report();
    });
    this.ref.disableClose = true; // Escape and backdrop go through close() to report the row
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
    this.ref.close({ entryId: this.entryId() });
  }

  /** Trade: the dialog closes and the page follows the link. */
  protected leave(): void {
    this.ref.close({ entryId: this.entryId(), navigated: true });
  }

  /** FRND-071 (f): Previous / Next in the page's order; the body starts at its top (Brief H-698 S5, H-733 S6). */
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
