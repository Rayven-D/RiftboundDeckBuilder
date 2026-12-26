import { Component, Signal, computed, inject } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import type { DeckZone, PlayableCard } from '../../core/decks';
import { CardSheet, SHEET_HEIGHT, cardDialogConfig } from '../card-sheet/card-sheet';
import { CardArt } from '../deck/card-art';
import { CardFactsSection } from '../card-facts/card-facts-section';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { LIMITS } from '../storage/records';
import { EditorSearch, EditorSearchContext } from './editor-search';
import { CardPrice } from '../prices/card-price';
import type { AddBlock } from './guided-deck';

// ---------------------------------------------------------------- phone "Add cards" sheet (Brief H-706 B2 phone)

export interface EditorSearchSheetData {
  readonly ctx: EditorSearchContext;
  /** "Main Deck" [37 / 40] … "52 cards" (muted, not a live region). */
  readonly tray: Signal<EditorTray>;
}

/** DECK-112 v0.35 (H-1212): the tray's parts, the zone label, its count chip and the total muted at the right. */
export interface EditorTray {
  readonly label: string;
  readonly count: string;
  readonly total: string;
}

/**
 * Phones: **Add cards** opens the search as a full-height sheet (H-698 shell: handle, swipe down, Back closes) with a
 * sticky tray and **Done**. Adding keeps it open; the query lives in the editor, so it is kept (SEARCH-072).
 */
@Component({
  selector: 'app-editor-search-sheet',
  imports: [EditorSearch, Icon, MetaChip, MatButton, MatIconButton],
  template: `
    <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" id="editor-search-sheet-title">Add cards</h2>
        <div class="head-actions">
          <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
            <app-icon name="close" />
          </button>
        </div>
      </div>
    </div>
    <div class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
      <app-editor-search class="in-sheet" [ctx]="data.ctx" />
    </div>
    <div class="tray">
      @let t = data.tray();
      <span class="tray-text chip-row">{{ t.label }}<app-meta-chip [text]="t.count" /><span class="visually-hidden sr-zero">, </span></span>
      <span class="tray-total">{{ t.total }}</span>
      <button matButton="filled" type="button" (click)="close()">Done</button>
    </div>
  `,
  styleUrl: './editor-sheets.scss',
})
export class EditorSearchSheet {
  protected readonly data = inject<EditorSearchSheetData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<EditorSearchSheet>>(MatDialogRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());

  constructor() {
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.close());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      }
    });
  }

  protected close(): void {
    this.sheet.dismiss();
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.close();
  }
}

export function openEditorSearchSheet(dialog: MatDialog, data: EditorSearchSheetData): MatDialogRef<EditorSearchSheet> {
  return dialog.open(EditorSearchSheet, {
    // OWN-163 (H-1300): the card sheet's height and top (--sheet-height), as every tall phone sheet.
    ...cardDialogConfig(true, { width: '100vw', maxHeight: SHEET_HEIGHT }),
    ariaLabelledBy: 'editor-search-sheet-title',
    data,
  });
}

// ---------------------------------------------------------------- Card details in the editor (Brief H-706 B6)

export interface EditorCardData {
  readonly cardKey: string;
  card(): PlayableCard | null;
  name(): string;
  imageUrl(): string | null;
  /** DECK-150 (H-1513): the printing the details show (the card's default printing, PRICE-032) and its label. */
  printingId?(): string | null;
  printingLabel?(): string;
  /** The draft's entries of the card, Riot order. */
  inZones(): readonly { zone: DeckZone; qty: number }[];
  /** Allowed zones (DECK-114) the card is not in yet. */
  addable(): readonly DeckZone[];
  setQty(zone: DeckZone, qty: number): void;
  addTo(zone: DeckZone): void;
  /**
   * DECK-155 (f), DECK-159 (H-1829), the guided New deck: why one more can't go into `zone` (null = it can). + and Add
   * then stay focusable, `aria-disabled`, and a press still calls `setQty` / `addTo`, which shows the reason. Absent =
   * the full editor.
   */
  block?(zone: DeckZone): AddBlock | null;
}

/**
 * Card details from a result or a row: the card in full colour (DECK-125), its facts and rules text, and the editor
 * block "In this deck" (one row per zone with its stepper, or the single-slot label) plus "Add to <zone>" for the
 * allowed zones it isn't in. Changes apply to the draft at once. Phones: the H-698 bottom sheet.
 */
@Component({
  selector: 'app-editor-card-dialog',
  imports: [CardArt, Icon, MatIconButton, CardFactsSection, CardPrice],
  template: `
    <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" id="editor-card-title">{{ data.name() }}</h2>
        <div class="head-actions">
          <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
            <app-icon name="close" />
          </button>
        </div>
      </div>
    </div>
    <div class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
      <div class="card-body">
        <div class="art">
          <app-card-art [name]="data.name()" state="full" [fill]="1" [imageUrl]="data.imageUrl()" [landscape]="landscape()" />
        </div>
        <div class="info">
          @if (data.printingId?.(); as pid) {
            <!-- DECK-150 (H-1513): the shown printing's link chip, no marks (PRICE-033); under the name, before In this deck. -->
            <app-card-price class="price" [cardName]="data.name()" [printingLabel]="data.printingLabel?.() ?? pid" [printingId]="pid" />
          }
          <section class="in-deck" aria-labelledby="editor-card-in-deck">
            <h3 id="editor-card-in-deck">In this deck</h3>
            @for (z of data.inZones(); track z.zone) {
              <div class="zone-row">
                <span>{{ label[z.zone] }}</span>
                @if (z.zone === 'legend' || z.zone === 'champion') {
                  <span class="muted">1</span>
                } @else {
                  <span class="stepper">
                    <button matIconButton type="button" [attr.aria-label]="'Remove one from ' + label[z.zone]" (click)="data.setQty(z.zone, z.qty - 1)">
                      <app-icon [name]="z.qty <= 1 ? 'delete' : 'remove'" />
                    </button>
                    <span class="qty">{{ z.qty }}</span>
                    @if (data.block) {
                      @let b = data.block(z.zone);
                      @if (b) {
                        <span hidden [id]="'details-reason-' + z.zone">{{ b.text }}</span>
                      }
                      <button
                        type="button"
                        class="guide-step"
                        [attr.aria-label]="'Add one to ' + label[z.zone]"
                        [attr.aria-disabled]="b ? 'true' : null"
                        [attr.aria-describedby]="b ? 'details-reason-' + z.zone : null"
                        (click)="data.setQty(z.zone, z.qty + 1)"
                      >
                        @if (b) {
                          {{ b.word }}
                        } @else {
                          <app-icon name="add" />
                        }
                      </button>
                    } @else {
                      <button matIconButton type="button" [attr.aria-label]="'Add one to ' + label[z.zone]" [disabled]="z.qty >= max" (click)="data.setQty(z.zone, z.qty + 1)">
                        <app-icon name="add" />
                      </button>
                    }
                  </span>
                }
              </div>
            }
            <!-- H-1422 (Copy Review I11): no "Not in this deck yet." line; the Add to buttons say it. -->
            @for (z of data.addable(); track z) {
              @let b = data.block?.(z) ?? null;
              @if (b) {
                <span hidden [id]="'details-reason-' + z">{{ b.text }}</span>
              }
              <button
                type="button"
                class="button button--outlined add-to"
                [attr.aria-disabled]="b ? 'true' : null"
                [attr.aria-describedby]="b ? 'details-reason-' + z : null"
                (click)="data.addTo(z)"
              >Add to {{ label[z] }}</button>
            }
          </section>
          @if (data.card(); as c) {
            <!-- DECK-149 / SPEC-005 OWN-014a: the one Card facts block every card dialog shows. -->
            <app-card-facts class="facts" [card]="c" />
          }
        </div>
      </div>
    </div>
  `,
  styleUrl: './editor-sheets.scss',
})
export class EditorCardDialog {
  protected readonly data = inject<EditorCardData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<EditorCardDialog>>(MatDialogRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());
  protected readonly label = ZONE_LABEL;
  protected readonly max = LIMITS.maxDeckQty;
  protected readonly landscape = computed(() => (this.data.card()?.category === 'battlefield' ? true : null));

  constructor() {
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }
}

export function openEditorCard(dialog: MatDialog, phone: boolean, data: EditorCardData): MatDialogRef<EditorCardDialog> {
  return dialog.open(EditorCardDialog, {
    ...cardDialogConfig(phone, { width: 'min(40rem, calc(100vw - 2 * var(--content-gutter)))', maxHeight: 'min(90svh, 48rem)' }),
    ariaLabelledBy: 'editor-card-title',
    data,
  });
}
