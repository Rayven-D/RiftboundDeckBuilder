import { Component, input } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import type { MatDialogConfig } from '@angular/material/dialog';
import { CardSheet, cardDialogConfig } from '../card-sheet/card-sheet';
import { Icon } from '../icon';

/**
 * SEARCH-067 (a), (d): the MatDialog config of every Add cards shell. Above 40rem a dialog 64rem wide (at most the
 * viewport less 2rem) and 90vh tall, focus in the search box; at 40rem and below the OWN-163 tall sheet, focus on the
 * sheet (its title), so the keyboard does not open over the results. The host adds its data, label and focus return.
 */
export function addCardsDialogConfig(phone: boolean): MatDialogConfig {
  return {
    ...cardDialogConfig(phone, { width: 'min(64rem, calc(100vw - 2rem))', maxHeight: '90vh' }),
    autoFocus: phone ? 'dialog' : 'input[type="search"]',
  };
}

/**
 * The shell of the shared Add cards element (SPEC-014 SEARCH-067; H-1191; RJ 2026-12-10: "i thought we would use the
 * same reusable elemtn for both and for decks too"; every number *default, proposed*, Open question 18): above 40rem
 * the 64rem x 90vh dialog, at 40rem and below the OWN-163 tall sheet with the H-698 chrome (handle, title row, Close
 * 44 x 44, the head as the drag zone, the divider only while the body is scrolled). Only the body scrolls; an optional
 * footer bar (`[addCardsFoot]`, `footer` set) does not. Close goes through the host's `CardSheet` (its close rule).
 * `[addCardsTop]` (H-1892) is a host's own part between the head and the body that doesn't scroll and has its own divider.
 * The body is the host's `app-add-cards-body` (and Collection's fill step), projected.
 */
@Component({
  selector: 'app-add-cards-shell',
  imports: [Icon, MatIconButton],
  host: { '[class.add-cards-shell--foot]': 'footer()' },
  template: `
    <div class="head" [class.head--scrolled]="sheet().scrolled() && !top()" (pointerdown)="sheet().onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" [id]="headingId()">{{ heading() }}</h2>
        <div class="head-actions">
          <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
            <app-icon name="close" />
          </button>
        </div>
      </div>
    </div>
    <ng-content select="[addCardsTop]" />
    <div class="sheet-body" (scroll)="sheet().onBodyScroll($event)">
      <ng-content />
    </div>
    @if (footer()) {
      <div class="foot add-cards-foot">
        <ng-content select="[addCardsFoot]" />
      </div>
    }
  `,
  styleUrl: './add-cards-shell.scss',
})
export class AddCardsShell {
  readonly heading = input.required<string>();
  readonly headingId = input.required<string>();
  /** The host's sheet behaviour (Back, swipe, the animated close through the host's close rule; SEARCH-067 (c)). */
  readonly sheet = input.required<CardSheet>();
  /** The host has a footer bar (Collection's list footer). */
  readonly footer = input(false);
  /** The host shows an `[addCardsTop]` part, whose divider replaces the head's (Your Displayed Cards, H-1892). */
  readonly top = input(false);

  protected closeClicked(): void {
    const sheet = this.sheet();
    if (!sheet.swallowClick()) sheet.dismiss();
  }
}
