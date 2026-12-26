import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  type Signal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { MatButton, MatIconButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import type { MarkName } from '../../core/copies/set-mark';
import type { PlaceRef } from '../../core/copies/types';
import { type CardPlaceDetail } from './places-view';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CardArt } from '../deck/card-art';
import { CardFactsSection } from '../card-facts/card-facts-section';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { StatusLabel } from '../status-label';
import { CardDetail, DECKS_UNREADABLE, baseEntryId, landscapeFor, markNameSuffix, otherMarkTile } from './collection-view';
import { STAND_IN_PICTURE_TEXT } from '../cards/stand-in-text';
import { CardPrice } from '../prices/card-price';
import type { TagTarget } from '../storage/records';
import { KEYWORD_INDEX, KeywordList, keywordRowsFor } from './keyword-list';
import { CardSheet } from '../card-sheet/card-sheet';
import { keepStepFocus } from '../card-sheet/step-focus';
import { playEnter } from '../motion';
import { OnePress } from '../second-press';
import { HiddenBadge } from '../deck/hidden-badge';
import { type CardDialogTags, CardTagsSection } from './card-tags';
import { isTyping } from '../wishlist/wishlist-dialog';
import { MARK_TEXT, typedCopies } from './foil-option';

/** The mark rows in their order (COLL-143 (a): Promo copies directly under Foil copies). */
const MARKS: readonly MarkName[] = ['foil', 'promo'];

/** COLL-144: a change asked for whose write hasn't ended: the number, for the printing (base entry id) it is for. */
interface WantedCopies {
  readonly base: string;
  readonly n: number;
  readonly seq: number;
}

/** What the page gives the dialog. `detail` reads the page's signals, so the dialog stays in sync (S13). */
export interface CardDialogData {
  readonly entryId: string;
  detail(entryId: string): CardDetail | null;
  /** The previous / next tile in the current results, or null at the ends. */
  neighbour(entryId: string, step: -1 | 1): string | null;
  /**
   * Previous / Next and the `[` / `]` keys (COLL-136, every screen size: head buttons from 40rem, the step bar on
   * phones). False only where a host has no sequence.
   */
  readonly stepping: boolean;
  /** Reopened from its history entry (Back from a page a link led to): that entry's token (dialog-history). */
  readonly historyToken?: string | null;
  /** H-723 (COLL-116, COLL-117): the place block, "Where your copies are" and "Decks that need this card". */
  places?(entryId: string): CardPlaceDetail | null;
  /** Move… (from = a row's place, or null for the dialog's own button). */
  onMove?(entryId: string, from: PlaceRef | null): void;
  /** Remove from folder (COPY-072), n copies of the opened printing. */
  onRemove?(entryId: string, count: number): void;
  /** Delete from collection (COPY-073). */
  onDelete?(entryId: string): void;
  /** H-833 SPEC-018 FRND-043: whether the card (by cardKey, every printing) is hidden from friends; absent = no control. */
  hidden?(cardKey: string): boolean;
  /** H-833 FRND-043: Hide from friends / Show to friends for the whole card. */
  onHide?(cardKey: string, hide: boolean): void;
  /**
   * H-860 SPEC-018 FRND-054 / FRND-058 (brief H-830 §5.2): the read-only dialog on a friend's collection. Rows read
   * "Where {name}'s copies are" with no Move, deck rows link to the friend's deck, "Decks that need this card" is left
   * out, and the lead block shows the viewer's own count and Ask for this card (SPEC-019).
   */
  friend?: CardDialogFriend;
  /** SPEC-007 0.28 COLL-128 (H-1029): the Tags section; the Collection page only (COLL-126 (b)). */
  tags?: CardDialogTags;
  /**
   * SPEC-007 0.49 COLL-139 (H-1641): the Foil copies control for a tile, or null where it is hidden (a print with no
   * non-foil version (COLL-140), the data unreadable). Only the Collection page passes it and `promo`, so a friend's, the
   * Wishlist's and a deck's dialog never show them.
   */
  foil?(entryId: string): MarkControl | null;
  /**
   * COLL-143 (H-1765): the Promo copies control for a tile, or null where it is hidden (a printing with no promo version
   * and no promo copy). Once shown it stays while the dialog is on that printing, also at 0.
   */
  promo?(entryId: string): MarkControl | null;
  /** COLL-139 (d), COLL-144: one `setMark` (IMP-083 (m)) from this tile; resolves once the page shows the result. */
  onSetMark?(entryId: string, mark: MarkName, n: number): Promise<void>;
  /** COLL-139 (d): whether the place in view shows this tile (the dialog switches to the printing's other tile if not). */
  shownHere?(entryId: string): boolean;
}

/** COLL-139 (b), COLL-143 (c): what a Foil copies or Promo copies row shows. */
export interface MarkControl {
  /** The copies in the place in view that carry the mark (a foil and promo copy counts in both rows). */
  readonly count: number;
  /** `<m>`: all the place's copies of the printing. */
  readonly max: number;
  /** The printing label without a mark word (the group's name, COLL-139 (f)). */
  readonly printingLabel: string;
}

/** H-860: what the friend mode of the card dialog needs. */
export interface CardDialogFriend {
  readonly uid: string;
  readonly name: string;
  /** "You own 2 of this card" / "You don't own this card" (the viewer's own collection, every printing). */
  ownLine(cardKey: string): string;
  /** Ask for this card for the opened entry: the trade link, or the "all in locked decks" line, or nothing. */
  ask(entryId: string): { query: Record<string, string>; label: string } | { locked: string } | null;
  readonly askText: string;
  readonly whereHeading: string;
}

/** Closed result: the tile to return focus to, and whether the card left the collection. */
export interface CardDialogResult {
  readonly entryId: string;
  readonly gone: boolean;
  /** A deck link in the dialog left the page (H-699: no focus return, the history entry stays). */
  readonly navigated?: boolean;
}

/** The dialog's title id; the page passes it as `ariaLabelledBy` (one card dialog at a time). */
export const CARD_DIALOG_TITLE_ID = 'card-dialog-title';

/** The dialog's kind in a history entry's reopen record (dialog-history). */
export const CARD_DIALOG_KIND = 'collection-card';

/**
 * Read-only card dialog for one entry (brief §5; Collection Components §6): the clicked printing's
 * art and count, the card's other printings, Locked in, Could fit in, the ban label, Keywords (SPEC-011 0.3.0: the
 * reminder text Riot prints in the card text, tier 1 or tier 2; hidden when the card has none, KW-053).
 */
@Component({
  selector: 'app-card-dialog',
  imports: [CardArt, StatusLabel, Icon, MetaChip, MatIconButton, MatButton, KeywordList, RouterLink, HiddenBadge, NgTemplateOutlet, CardFactsSection, CardTagsSection, CardPrice, OnePress],
  template: `
    @if (detail(); as d) {
      <div
        class="head"
        [class.head--scrolled]="sheet.scrolled()"
        (pointerdown)="sheet.onPointerDown($event)"
      >
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="head-row">
        <h2 #title class="title" [id]="titleId">{{ d.card.name }}</h2>
        <div class="head-actions">
          @if (data.stepping) {
            <button
              matIconButton
              type="button"
              class="head-step"
              aria-label="Previous card"
              [disabled]="!prev()"
              (click)="step(-1, $event)"
            >
              <app-icon name="chevron_left" />
            </button>
            <button
              matIconButton
              type="button"
              class="head-step"
              aria-label="Next card"
              [disabled]="!next()"
              (click)="step(1, $event)"
            >
              <app-icon name="chevron_right" />
            </button>
          }
          <button
            matIconButton
            type="button"
            class="close-button"
            aria-label="Close"
            (click)="closeClicked()"
          >
            <app-icon name="close" />
          </button>
        </div>
        </div>
      </div>
      <div #sheetBody class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
      <div #content class="body">
        <div class="art-col">
          <div class="art-frame" [class.art-frame--stand-in]="d.tile.standIn">
            <app-card-art
              [name]="d.card.name"
              state="full"
              [fill]="1"
              [imageUrl]="artUrl()"
              [landscape]="landscape()"
            />
          </div>
          @if (d.tile.standInPicture) {<p class="muted stand-in-note">{{ standInPictureText }}</p>}
          @if (d.ban; as ban) {
            <app-status-label class="ban" [variant]="ban.variant" [text]="ban.text" />
          }
        </div>
        <div class="info">
          <div class="section">
            <!-- COLL-103 (c) v0.40 (H-1212): the printing label with the copies chip, no "·". -->
            <p #printingLine class="printing chip-row" tabindex="-1">{{ d.printingLabel }}<app-meta-chip [text]="d.printingCount" /></p>
            <!-- SPEC-021 PRICE-060 / COLL-138 (a) (H-1513, Brief H-1511 §2): the price link chip on its own line; a mark
                 tile's copy price (PRICE-031); a friend's view has no marks. -->
            <app-card-price
              [cardName]="d.card.name"
              [printingLabel]="d.tile.printingLabel + markSuffix(d.tile.mark)"
              [printingId]="d.tile.priceId ?? d.tile.printingId ?? d.card.card.defaultPrintingId"
              [mark]="d.tile.mark ?? null"
            />
            @if (cardHidden()) {
              <!-- H-833 FRND-043 (brief H-830 §6.4): the mark shows without scrolling. -->
              <p class="hidden-mark"><app-hidden-badge /></p>
            }
            @if (d.details) {
              <p class="muted details-line">{{ d.details }}</p>
            }
            @if (d.rarityLine) {
              <p class="muted rarity-line">{{ d.rarityLine }}</p>
            }
            @for (row of markRows(); track row.mark) {
              <!-- SPEC-007 COLL-139, COLL-143 (H-1641, H-1765, brief H-1640 §3): Foil copies, then Promo copies: the last
                   rows of the heading section, above the place block; a hidden one is not rendered at all (no reserved
                   height or gap). -->
              <div class="mark-row" [class]="row.mark + '-row'" role="group" [attr.aria-label]="row.text.group(row.printingLabel)">
                <span class="mark-label" [class]="row.mark + '-label'" [id]="row.mark + '-copies-label'">{{ row.text.label }}</span>
                <span class="stepper">
                  <button
                    matIconButton
                    type="button"
                    [class]="row.mark + '-fewer'"
                    [attr.aria-label]="row.text.fewer"
                    [disabled]="row.shown <= 0"
                    disabledInteractive
                    (click)="stepMark(row.mark, -1)"
                  >
                    <app-icon name="remove" />
                  </button>
                  <input
                    class="mark-box"
                    [class]="row.mark + '-box'"
                    type="text"
                    inputmode="numeric"
                    pattern="[0-9]*"
                    autocomplete="off"
                    [attr.aria-labelledby]="row.mark + '-copies-label'"
                    [attr.aria-describedby]="row.mark + '-copies-of'"
                    [value]="row.draft ?? row.shown"
                    (input)="onMarkInput(row.mark, $event)"
                    (keydown)="onMarkKey(row.mark, $event)"
                    (blur)="commitMark(row.mark)"
                  />
                  <button
                    matIconButton
                    type="button"
                    [class]="row.mark + '-more'"
                    [attr.aria-label]="row.text.more"
                    [disabled]="row.shown >= row.max"
                    disabledInteractive
                    (click)="stepMark(row.mark, 1)"
                  >
                    <app-icon name="add" />
                  </button>
                  <span class="muted mark-of" [class]="row.mark + '-of'" [id]="row.mark + '-copies-of'">{{ row.text.of(row.max) }}</span>
                </span>
              </div>
            }
            @if (data.friend; as f) {
              <!-- H-860 (brief H-830 §5.2): your own count, then Ask for this card (SPEC-019; the dialog only, §11.24). -->
              <p class="muted own-line">{{ f.ownLine(d.tile.cardKey) }}</p>
              @if (askFor(); as a) {
                @if ('query' in a) {
                  <a matButton="filled" class="ask" [routerLink]="tradeNew" [queryParams]="a.query" [attr.aria-label]="a.label" (click)="leave()"
                    ><app-icon matButtonIcon name="swap_horiz" />{{ f.askText }}</a
                  >
                } @else {
                  <p class="muted note"><app-icon name="lock" class="inline-icon" />{{ a.locked }}</p>
                }
              }
            }
          </div>
          @if (placeDetail(); as p) {
            <!-- COLL-116 / COPY-071 (Brief H-707 §7.3): the place block. -->
            <div class="section place-block">
              @if (p.lead) {
                <p class="lead">{{ p.lead }}</p>
              }
              @if (p.unavailable) {
                <p class="muted note"><app-icon name="info" class="inline-icon" />{{ p.unavailable }}</p>
              } @else if (p.canMove || p.remove || p.deleteLabel) {
                <div class="place-actions">
                  @if (p.canMove) {
                    <button matButton="outlined" type="button" (click)="move(null)">Move…</button>
                  }
                  @if (p.remove) {
                    <button
                      matButton="outlined"
                      type="button"
                      [attr.aria-expanded]="p.remove > 1 ? removing() : null"
                      (click)="startRemove(p.remove)"
                    >
                      Remove from folder
                    </button>
                  }
                  @if (p.deleteLabel) {
                    <button matButton type="button" class="danger" (click)="deleteCopies()">{{ p.deleteLabel }}</button>
                  }
                </div>
                @if (removing() && p.remove && p.remove > 1) {
                  <div class="remove-panel" role="group" aria-labelledby="remove-how-many">
                    <span id="remove-how-many">Remove how many?</span>
                    <span class="stepper">
                      <button matIconButton type="button" aria-label="Fewer copies" [disabled]="removeCount() <= 1" (click)="removeCount.set(removeCount() - 1)">
                        <app-icon name="remove" />
                      </button>
                      <span class="num">{{ removeCount() }}</span>
                      <button matIconButton type="button" aria-label="More copies" [disabled]="removeCount() >= p.remove" (click)="removeCount.set(removeCount() + 1)">
                        <app-icon name="add" />
                      </button>
                      <span class="muted">of {{ p.remove }}</span>
                    </span>
                    <button matButton="filled" type="button" (click)="remove(removeCount())">Remove</button>
                  </div>
                }
              }
            </div>
          }
          @if (d.ownedHeading) {
            <section class="section">
              <h3>{{ d.ownedHeading }}</h3>
              <ul class="plain printings">
                @for (row of d.printings; track row.entryId) {
                  <li>
                    @if (row.current) {
                      <span aria-current="true">{{ row.text }} (this one)</span>
                    } @else {
                      <button
                        type="button"
                        class="link"
                        [attr.aria-label]="row.ariaLabel"
                        (click)="show(row.entryId)"
                      >
                        {{ row.text }}
                      </button>
                    }
                  </li>
                }
              </ul>
            </section>
          }
          <!-- COLL-C4 (UI sweep 2026-12-13): no "1 not counted in your decks" line here (the chip and the Where row's
               "Not used for decks: tagged <tag>" say it), so the Card block keeps the usual section gap (finding 9). -->
          <!-- COLL-103 (i) / SPEC-005 OWN-014a: the one Card facts block every card dialog shows (place: after the
               printing lines, before the places and Keywords; *default, proposed*). -->
          <app-card-facts class="section card-facts" [card]="d.card.card" />
          @if (data.tags && data.tags.tags()) {
            <!-- SPEC-007 0.28 COLL-128 (H-1029): the Tags section, Collection only (COLL-126 (b): no other host passes
                 tags); after the Card section, before the places (*default, proposed*). -->
            <app-card-tags class="section" [target]="tagTarget()" [api]="data.tags" />
          }
          @if (placeDetail(); as p) {
            @if (p.where.length > 0) {
              <section class="section">
                <h3>{{ data.friend?.whereHeading ?? 'Where your copies are' }}</h3>
                <ul class="plain where">
                  @for (row of p.where; track row.key) {
                    <li>
                      <div class="where-row">
                        <app-icon [name]="row.icon" class="place-icon" />
                        <span class="where-name">
                          @if (row.deckId) {
                            <a class="deck-link" [routerLink]="deckLink(row.deckId)" (click)="leave()"><span>{{ row.name }}</span><app-icon name="chevron_right" class="inline-icon" /></a>@if (row.printing) {<span class="visually-hidden sr-zero">, </span>}
                          } @else {<span>{{ row.name }}@if (row.printing) {<span class="visually-hidden sr-zero">, </span>}</span>}
                          <!-- COLL-116 v0.40 (H-1212, B3): the printing on a muted second line (the row has a count column).
                               The hidden ", " ends the name, in flow (.sr-zero, H-1219). -->
                          @if (row.printing) {
                            <span class="muted where-printing">{{ row.printing }}</span>
                          }
                        </span>
                        <span class="where-count">{{ row.count }}</span>
                        @if (row.locked) {
                          <span class="locked"><app-icon name="lock" class="inline-icon" />Locked</span>
                        } @else if (row.readOnly) {
                          <span class="locked">Read-only</span>
                        } @else if (!p.unavailable && !data.friend) {
                          <button
                            matButton
                            type="button"
                            class="row-move"
                            [attr.aria-label]="'Move copies from ' + row.name"
                            (click)="move(row.place)"
                          >
                            Move
                          </button>
                        }
                      </div>
                      @if (row.excludedLine) {
                        <p class="excluded"><app-icon name="info" class="inline-icon" />{{ row.excludedLine }}</p>
                      }
                    </li>
                  }
                </ul>
              </section>
            }
            <ng-container [ngTemplateOutlet]="friends" [ngTemplateOutletContext]="{ $implicit: d }" />
            <!-- COLL-117 (v0.42, C32): the section is left out when no deck needs the card. -->
            @if (!data.friend && (d.decksUnreadable || p.needs.length > 0)) {
            <section class="section">
              <h3>Decks that need this card</h3>
              @if (d.decksUnreadable) {
                <p class="muted">{{ decksUnreadableText }}</p>
              } @else if (p.needs.length > 0) {
                <ul class="plain rows">
                  @for (row of p.needs; track row.deckId) {
                    <li>
                      <a class="deck-link" [routerLink]="['/decks', row.deckId]" (click)="leave()"><span>{{ row.deckName }}<span class="visually-hidden sr-zero">, needs {{ row.missing }} more</span></span></a>
                      <!-- COLL-117 v0.40 (H-1212, B3): "Needs 2 more" muted at the right; the link reads "Kennen Tempo, needs 2
                           more" (the hidden text in flow after the name, .sr-zero, as OWN-126's holds rows, H-1219). -->
                      <span class="end" aria-hidden="true">Needs {{ row.missing }} more</span>
                    </li>
                  }
                </ul>
              }
            </section>
            }
          }
          @if (!placeDetail()) {
            <ng-container [ngTemplateOutlet]="friends" [ngTemplateOutletContext]="{ $implicit: d }" />
          }
          @if (keywordRows().length > 0) {
            <section class="section">
              <h3>Keywords</h3>
              <app-keyword-list [rows]="keywordRows()" [asOf]="keywordIndex().asOf" [domains]="d.card.card.domains" />
            </section>
          }
        </div>
      </div>
      </div>
      @if (data.stepping) {
        <!-- COLL-136 (d) (Brief H-698 S5): on phones Previous / Next live in a bar at the bottom of the sheet, last in
             tab order, as the deck sheet's (OWN-113 (a)); hidden from 40rem up, where the head buttons show. -->
        <div class="step-bar">
          <button matButton type="button" aria-label="Previous card" [disabled]="!prev()" (click)="step(-1, $event)">
            <span class="step-label"><app-icon name="chevron_left" />Previous</span>
          </button>
          <button matButton type="button" class="step-next" aria-label="Next card" [disabled]="!next()" (click)="step(1, $event)">
            <span class="step-label">Next<app-icon name="chevron_right" /></span>
          </button>
        </div>
      }
    }
    <!-- H-833 FRND-043 (brief H-830 §6.4): card-level hiding, after "Where your copies are" (shown even when the
         places can't be read: hiding needs no places). Hide is not a lock (FRND-044): nothing moves, locks or unlocks. -->
    <ng-template #friends let-d>
      @if (data.onHide) {
        <section class="section friends" aria-labelledby="card-friends-heading">
          <h3 id="card-friends-heading">Friends</h3>
          @if (cardHidden()) {
            <p class="muted">Hidden from friends.</p>
          }
          <!-- H-2149: one button that changes its words, so the focus stays on it. -->
          <button matButton="outlined" type="button" appOnePress (click)="toggleHidden(!cardHidden())">
            <app-icon matButtonIcon [name]="cardHidden() ? 'visibility' : 'visibility_off'" />{{ cardHidden() ? 'Show to friends' : 'Hide from friends' }}
          </button>
        </section>
      }
    </ng-template>
  `,
  styleUrl: './card-dialog.scss',
})
export class CardDialog {
  protected readonly data = inject<CardDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<CardDialog, CardDialogResult>>(MatDialogRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly printingLine = viewChild<ElementRef<HTMLElement>>('printingLine');
  private readonly sheetBody = viewChild<ElementRef<HTMLElement>>('sheetBody');
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  /** H-699 (Brief H-698): the phone bottom sheet (animated close, swipe down, head divider) and Back closing it. */
  protected readonly sheet = new CardSheet(this.ref, () => this.report(), {
    reopen: () => ({ kind: CARD_DIALOG_KIND, id: this.entryId() }),
    adopt: this.data.historyToken,
  });

  protected readonly titleId = CARD_DIALOG_TITLE_ID;
  protected readonly decksUnreadableText = DECKS_UNREADABLE;
  readonly entryId = signal(this.data.entryId);
  protected readonly detail = computed(() => {
    const id = this.entryId();
    const d = this.data.detail(id);
    const mark = this.changing();
    if (d || !mark) return d;
    // COLL-144 (d): the tile a change took the last copy of gives way to the one those copies went to, in place.
    return this.data.detail(otherMarkTile(id, mark));
  });
  protected readonly markSuffix = markNameSuffix;
  protected readonly standInPictureText = STAND_IN_PICTURE_TEXT;
  /** COLL-137 (g) (H-1514): a mark tile shows and edits its printing's tags (the entry id without `~kind`). */
  protected readonly tagTarget = computed(() => baseEntryId(this.entryId()) as TagTarget);
  protected readonly landscape = computed(() => landscapeFor(this.detail()?.card.card.category));
  /** SPEC-011 KW-030…053: rows from the card text's reminders (or `keywords[]`); none hides the section and its heading. */
  protected readonly keywordIndex = inject(KEYWORD_INDEX);
  protected readonly keywordRows = keywordRowsFor(this.keywordIndex, () => this.detail()?.card.card);
  /** H-723: the place block and sections, read from the page (so they refresh after a move). */
  protected readonly placeDetail = computed(() => this.data.places?.(this.entryId()) ?? null);
  /** H-833 FRND-043: the opened card is hidden from friends (read from the page, so it follows a hide or Undo). */
  protected readonly cardHidden = computed(() => {
    const d = this.detail();
    return !!d && !!this.data.hidden?.(d.tile.cardKey);
  });
  /** H-860: Ask for this card for the opened entry (follows the printing switch). */
  protected readonly askFor = computed(() => this.data.friend?.ask(this.entryId()) ?? null);
  protected readonly tradeNew = ['/friends', 'trades', 'new'];
  /** H-860: deck rows open the friend's deck in friend mode. */
  protected deckLink(deckId: string): unknown[] {
    const f = this.data.friend;
    return f ? ['/friends', f.uid, 'decks', deckId] : ['/decks', deckId];
  }
  /** COLL-139, COLL-143: the mark controls of the tile shown (null = hidden). */
  private readonly controls: Record<MarkName, Signal<MarkControl | null>> = {
    foil: computed(() => this.data.foil?.(this.entryId()) ?? null),
    promo: computed(() => this.data.promo?.(this.entryId()) ?? null),
  };
  /** COLL-139 (d): the numbers asked for while their writes run, so two quick presses count twice. */
  private readonly wanted = signal<Partial<Record<MarkName, WantedCopies>>>({});
  /** COLL-139 (d): typed numbers not yet committed (Enter or blur commits, Escape discards). */
  private readonly drafts = signal<Partial<Record<MarkName, string>>>({});
  protected readonly markRows = computed(() =>
    MARKS.flatMap((mark) => {
      const c = this.controls[mark]();
      return c ? [{ mark, text: MARK_TEXT[mark], printingLabel: c.printingLabel, max: c.max, shown: this.shownCopies(mark), draft: this.drafts()[mark] }] : [];
    }),
  );
  private readonly announcer = inject(LiveAnnouncer);
  /** COLL-144 (e): the changes of both controls, one after another in the order made. */
  private markQueue: Promise<void> = Promise.resolve();
  private markSeq = 0;
  /** The tile the last change left each printing on, for a change queued before Previous / Next left that printing. */
  private readonly leftOn = new Map<string, string>();
  /** The mark being changed: a tile the change empties is followed, not closed (COLL-144 (d)). */
  private readonly changing = signal<MarkName | null>(null);
  protected readonly removing = signal(false);
  protected readonly removeCount = signal(1);
  protected readonly prev = computed(() => this.data.neighbour(this.entryId(), -1));
  protected readonly next = computed(() => this.data.neighbour(this.entryId(), 1));

  /** Thumbnail first, swapped for the full image once it has loaded (no layout shift). */
  private readonly loadedFull = signal<string | null>(null);
  protected readonly artUrl = computed(() => {
    const t = this.detail()?.tile;
    if (!t) return null;
    return t.fullUrl && this.loadedFull() === t.fullUrl ? t.fullUrl : (t.thumbnailUrl ?? t.fullUrl);
  });

  constructor() {
    effect(() => {
      const d = this.detail();
      if (!d) {
        this.ref.close({ entryId: this.entryId(), gone: true });
        return;
      }
      // COLL-144 (d): a mark change emptied the tile shown and `detail` shows the one its copies went to: follow it.
      const shown = d.tile.entryId;
      if (shown && untracked(this.changing) && shown !== untracked(this.entryId)) untracked(() => this.entryId.set(shown));
      const full = d.tile.fullUrl;
      if (full && full !== d.tile.thumbnailUrl && typeof Image !== 'undefined') {
        const img = new Image();
        img.onload = () => this.loadedFull.set(full);
        img.src = full;
      }
    });
    this.ref.disableClose = true; // Escape and backdrop go through close() to report the tile
    this.ref.backdropClick().subscribe(() => this.close());
    // Keys from anywhere in the dialog, the container included (phones focus the container on open, Brief H-698).
    this.ref.keydownEvents().subscribe((e) => this.onKey(e));
    // Dialog Conventions §8 (UI sweep 2026-12-13 finding 4): above phone width the dialog surface scrolls under the
    // sticky head; its scroll drives the head's hairline, as the sheet body's does on phones.
    afterNextRender(
      () => this.surface()?.addEventListener('scroll', (e) => this.sheet.onBodyScroll(e), { passive: true }),
      { injector: this.injector },
    );
  }

  /** The Material dialog surface (the scroll container above phone width). */
  private surface(): HTMLElement | null {
    return this.host.closest<HTMLElement>('.mat-mdc-dialog-surface');
  }

  /** Close, Escape, backdrop, swipe and Back: on phones the sheet slides away first (Brief H-698 Motion). */
  protected close(): void {
    this.sheet.dismiss();
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.close();
  }

  /**
   * Close, Escape, backdrop, swipe and Back end here; a link in the dialog ends in `leave()`. Both save a typed number
   * first; Escape has already dropped it.
   */
  private report(): void {
    this.commitMarks();
    this.ref.close({ entryId: this.entryId(), gone: false });
  }

  protected move(from: PlaceRef | null): void {
    this.data.onMove?.(this.entryId(), from);
  }

  /** COPY-072: one copy at once; with several here, "Remove how many?" first (Brief H-707 §9, default, proposed). */
  protected startRemove(max: number): void {
    if (max <= 1) return this.remove(1);
    this.removeCount.set(1);
    this.removing.update((v) => !v);
    if (!this.removing()) return;
    // H-2134: it opens under the buttons, which may be the last thing in view.
    afterNextRender(() => this.host.querySelector('.remove-panel')?.scrollIntoView?.({ block: 'nearest' }), { injector: this.injector });
  }

  protected remove(n: number): void {
    this.removing.set(false);
    this.data.onRemove?.(this.entryId(), n);
  }

  // ---- COLL-139 Foil copies (H-1641), COLL-143 Promo copies (H-1765), COLL-144

  /** The number a control shows: the one asked for while its write runs, else the stored one. */
  private shownCopies(mark: MarkName): number {
    const w = this.wanted()[mark];
    return w && w.base === baseEntryId(this.entryId()) ? w.n : (this.controls[mark]()?.count ?? 0);
  }

  protected stepMark(mark: MarkName, step: -1 | 1): void {
    this.commitMarks();
    const c = this.controls[mark]();
    if (!c) return;
    const n = this.shownCopies(mark) + step;
    if (n < 0 || n > c.max) return; // disabledInteractive still sends the press
    this.setMark(mark, n);
  }

  /** COLL-144 (e): typed numbers are committed before a press applies or the dialog closes (a browser may not blur the box). */
  private commitMarks(): void {
    for (const m of MARKS) this.commitMark(m);
  }

  /** H-1773: the boxes show the new card's own numbers, also when a typed text was never rendered (`[value]` sees no change). */
  private resetBoxes(): void {
    for (const r of this.markRows()) {
      const box = this.host.querySelector<HTMLInputElement>(`.${r.mark}-box`);
      if (box) box.value = r.draft ?? String(r.shown);
    }
  }

  /** COLL-139 (d): digits only; other keys do nothing. */
  protected onMarkInput(mark: MarkName, e: Event): void {
    const el = e.target as HTMLInputElement;
    const digits = el.value.replace(/\D/g, '');
    if (digits !== el.value) el.value = digits;
    this.setDraft(mark, digits);
  }

  protected onMarkKey(mark: MarkName, e: KeyboardEvent): void {
    if (e.key === 'Enter') {
      e.preventDefault();
      this.commitMark(mark);
    } else if (e.key === 'Escape') this.setDraft(mark, undefined); // the dialog closes (its own key handler); nothing is saved
  }

  private setDraft(mark: MarkName, text: string | undefined): void {
    this.drafts.update((d) => ({ ...d, [mark]: text }));
  }

  /**
   * COLL-139 (d): Enter and blur commit; empty or unchanged writes nothing; above `<m>` becomes `<m>`. A number whose row
   * is gone is dropped, so it never applies to another card (H-1773).
   */
  protected commitMark(mark: MarkName): void {
    const draft = this.drafts()[mark];
    if (draft === undefined) return;
    this.setDraft(mark, undefined);
    const c = this.controls[mark]();
    if (!c) return;
    const shown = this.shownCopies(mark);
    const n = typedCopies(draft, c.max) ?? shown;
    const box = this.host.querySelector<HTMLInputElement>(`.${mark}-box`);
    if (box) box.value = String(n);
    if (n !== shown) this.setMark(mark, n);
  }

  /**
   * COLL-144 (d), (e): queues one change. When its turn comes it applies from the tile then shown (which may no longer be
   * the one pressed on: an earlier change can have emptied that), so it is never lost.
   */
  private setMark(mark: MarkName, n: number): void {
    const pressed = this.entryId();
    const base = baseEntryId(pressed);
    const seq = ++this.markSeq;
    this.wanted.update((w) => ({ ...w, [mark]: { base, n, seq } }));
    this.markQueue = this.markQueue.then(async () => {
      const id = baseEntryId(this.entryId()) === base ? this.entryId() : (this.leftOn.get(base) ?? pressed);
      this.changing.set(mark);
      try {
        await this.data.onSetMark?.(id, mark, n);
        // COLL-144 (d): the tile it was on while the place still shows it, else the one its copies went to, in place.
        const other = otherMarkTile(id, mark);
        const now = this.data.shownHere && !this.data.shownHere(id) && this.data.shownHere(other) ? other : id;
        this.leftOn.set(base, now);
        if (this.entryId() === id) this.entryId.set(now);
      } catch {
        // The write failed: the control shows the stored count again.
      } finally {
        this.changing.set(null);
        if (seq === this.markSeq) this.leftOn.clear();
      }
      if (this.wanted()[mark]?.seq !== seq) return; // a later press on this control shows and announces its own number
      this.wanted.update((w) => ({ ...w, [mark]: undefined }));
      const c = this.controls[mark]();
      if (c && baseEntryId(this.entryId()) === base) this.announcer.announce(MARK_TEXT[mark].announce(c.count, c.max), 'polite');
    });
  }

  protected toggleHidden(hide: boolean): void {
    const d = this.detail();
    if (d) this.data.onHide?.(d.tile.cardKey, hide);
  }

  protected deleteCopies(): void {
    this.data.onDelete?.(this.entryId());
  }

  /** H-699: a deck link closes the dialog; its history entry stays so Back reopens it. */
  protected leave(): void {
    this.commitMarks();
    this.ref.close({ entryId: this.entryId(), gone: false, navigated: true });
  }

  protected show(entryId: string): void {
    this.commitMarks(); // to the printing still shown (H-1773)
    this.entryId.set(entryId);
    this.removing.set(false);
    afterNextRender(
      () => {
        this.resetBoxes();
        this.printingLine()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  /** Brief H-733 S6: the content enters from the side you moved to (12 px, --dur-med), the title fades; body to top. */
  protected step(dir: -1 | 1, press?: Event): void {
    this.commitMarks(); // to the tile still shown (H-1773)
    const id = dir === -1 ? this.prev() : this.next();
    if (!id) return;
    keepStepFocus(press, this.injector);
    this.entryId.set(id);
    this.sheetBody()?.nativeElement.scrollTo?.({ top: 0 });
    this.surface()?.scrollTo?.({ top: 0 });
    afterNextRender(
      () => {
        this.resetBoxes();
        playEnter(this.content()?.nativeElement, { axis: 'x', shift: '--move-shift', sign: dir });
        playEnter(this.title()?.nativeElement, { dur: '--dur-fast' });
      },
      { injector: this.injector },
    );
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.drafts.set({}); // COLL-139 (d): Escape discards
      this.close();
    } else if (this.data.stepping && (e.key === '[' || e.key === ']') && !isTyping(e.target)) {
      // COLL-136 (e): never while a text field of the dialog (the Tags field, COLL-128) has focus.
      e.preventDefault();
      this.step(e.key === '[' ? -1 : 1);
    }
  }
}
