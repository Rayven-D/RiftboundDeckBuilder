import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatRadioButton, MatRadioGroup } from '@angular/material/radio';
import { confirmDialog } from '../dialog/confirm-dialog';
import { ADD_LIST_TEXT } from './add-list';
import { Icon } from '../icon';
import { OnePress } from '../second-press';
import {
  CommitMode,
  ImportCommitter,
  type PickLine,
  PreparedOk,
  applyPicks,
  pickAllPreselected,
} from './collection-commit';
import type { CardKey } from '../storage/records';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import {
  type DeckImportCommitter,
  type DeckReviewState,
  EMPTY_REVIEW_STATE,
  type PreparedDeck,
  carryReviewAnswers,
} from './deck-import';
import { DECK_REVIEW_STATUS_ID, DeckReview } from './deck-review';
import { DECK_IMPORT_DIALOG_TEXT, deckFileError, deckFormatLine, deckIssueMessage } from './deck-import-text';
import { FILL_TEXT, type FillAnswer, type FillNote, type FillStep } from './fill-step';
import {
  FORMAT_LABELS,
  OVERRIDE_FORMATS,
  type ParseIssue,
  ParseResult,
  SECTION_LABELS,
  type SourceFormat,
  UploadInfo,
  parseCardText,
  readImportFile,
} from './parse-card-list';

export type ImportKind = 'collection' | 'deck';

export interface ImportDialogData {
  readonly kind: ImportKind;
  /** A file dropped on the Collection or Decks page (COLL-094 i, OWN-094): loaded through the same upload path. */
  readonly file?: File;
  /**
   * Owned Cards Import (H-158): with a committer, Continue goes to the review step (resolved cards, lines left out,
   * Add / Replace) and the dialog closes with `'committed'` only after a written commit (IMP-072). Without one it
   * closes with the ParseResult.
   */
  readonly committer?: ImportCommitter;
  /**
   * Deck Import (H-253, same seam): Continue resolves the list and shows the deck review (name, lines to fix, zone
   * questions, source); Save closes with `'committed'` only after the deck is written (DECK-098).
   */
  readonly deckCommitter?: DeckImportCommitter;
  /**
   * SPEC-003 IMP-084 (H-1229): the Scan cards list. The dialog opens on its review step with these already-resolved
   * entries (no text box, nothing parsed), lists them under "Scanned cards", offers Add only, and closes with `'back'`
   * on Back (Cancel, Escape and closing close with nothing): every way out but a written Add returns to the scan screen.
   */
  readonly scan?: ScanReviewInput;
}

/** SPEC-020 SCAN-175 (c): the marks a row's one chip doesn't say. */
export type MarkWord = 'Foil' | 'Promo' | 'Promo foil';

/** IMP-084 (d): one "Scanned cards" row. */
export interface ScannedRow {
  readonly printingId: string;
  readonly name: string;
  /** The code and the variant when not base (`printingLabel`, no middle dot). */
  readonly label: string;
  readonly count: number;
  /** IMP-084 (c), (d) (H-1641, H-1765): the row's marks (its copies are added with them); up to four rows per printing. */
  readonly foil?: true;
  readonly promo?: true;
  /** The word after the code, as in the scan list: with a chip of the printing's own (AA, a set's code) it says every mark. */
  readonly word?: MarkWord;
}

/** IMP-084 (d): the row's mark chip: FOIL or PROMO, none where the printing's own chip outranks it (then `word` says all). */
export function scannedChip(row: ScannedRow): 'foil' | 'promo' | null {
  if (row.promo) return !row.word || (row.foil && row.word === 'Foil') ? 'promo' : null;
  return row.foil && !row.word ? 'foil' : null;
}

export interface ScanReviewInput {
  readonly prepared: PreparedOk;
  readonly rows: readonly ScannedRow[];
}

/** The way back in "Discard your list?" on the Paste dialog (*default, proposed*; Search for a card says "Keep adding"). */
export const IMPORT_DISCARD_KEEP = 'Keep editing';

/** What the dialog closes with: the parsed list (no committer), `'committed'`, `'back'` (IMP-084), or nothing (Cancel, Escape). */
export type ImportDialogResult = ParseResult | 'committed' | 'back';

/** Review-step strings (H-158; SPEC-003 doesn't word this step, see the H-158 session note). */
export const REVIEW_TEXT = {
  /** C24 (v0.32): "12 cards ready." (n = the copies the import adds). */
  ready: (copies: number) => `${copies.toLocaleString('en-US')} ${copies === 1 ? 'card' : 'cards'} ready.`,
  noneMatched: 'None of these lines match a card. Go back and fix them.',
  /** C24 (UI sweep 2026-12-13): every line the import leaves out, unmatched names and unreadable lines alike. */
  leftOut: 'Left out:',
  notes: 'Check:',
  modeLabel: 'How to add them',
  add: 'Add to your collection',
  replace: 'Replace your collection',
  addAction: 'Add cards',
  replaceAction: 'Replace collection',
  saving: 'Saving…',
  back: 'Back',
  /** H-469: the review's first heading (focus target after Continue). */
  check: 'Check the cards',
  /** Deck Import (H-253). */
  saveDeck: 'Save deck',
  /** H-272 (IMP-026…030, IMP-067, IMP-068 b): the pick list. SPEC-003 gives no wording here (default, proposed). */
  pickHeading: 'Pick the card you meant',
  pickAll: 'Use all best matches',
  bestMatch: 'best match',
  leaveOut: 'Leave it out',
  nothingYet: 'Nothing to add yet. Pick a card for a line below.',
  /** IMP-084 (d) (H-1229): the scanned cards' list heading and a row's count and accessible name. */
  scanned: 'Scanned cards',
  times: (count: number) => `×${count.toLocaleString('en-US')}`,
  scannedRow: (name: string, label: string, count: number, foil = false, promo = false) =>
    `${name}, ${label}, ${count.toLocaleString('en-US')} ${count === 1 ? 'copy' : 'copies'}${promo ? (foil ? ', promo foil' : ', promo') : foil ? ', foil' : ''}`,
  /** IMP-084 (d): a marked row's chip (COLL-135 (l), (m)). */
  foilChip: 'FOIL',
  promoChip: 'PROMO',
} as const;

const COPY: Readonly<Record<ImportKind, { title: string; lede: string; action: string }>> = {
  collection: {
    // SPEC-003 IMP-060 (v0.12, H-174): "Add to your collection" everywhere.
    title: 'Add to your collection',
    // RJ 2026-12-10: no Upload file in this dialog (the Add menu's Import takes files).
    lede: '',
    action: 'Continue',
  },
  deck: {
    title: 'Import deck',
    lede: DECK_IMPORT_DIALOG_TEXT.lede,
    action: 'Continue',
  },
};

const MAX_ISSUES_SHOWN = 50;

/** SPEC-003 IMP-012 / IMP-013 (H-1149, RJ "A"): the format line under the text box and its Change menu. */
export const FORMAT_LINE_TEXT = {
  line: (r: Pick<ParseResult, 'format' | 'formatReason'>) => `Read as ${FORMAT_LABELS[r.format]}: ${r.formatReason}.`,
  change: 'Change',
  /** IMP-012: the button's accessible name. */
  changeName: 'Change format',
  menuName: 'Read the text as',
} as const;

/** True when a drag carries files (not text or a link). */
export function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

/**
 * Paste-or-upload dialog shared by both imports. Uploaded CSV / Excel / text rows are written into
 * the text box, so everything is checked by the same line rule and can be fixed before continuing.
 * Without a committer it closes with the ParseResult; with one (Owned Cards H-158, Deck Import H-253) it closes with
 * `'committed'` after a written save. Parsing writes nothing (IMP-002, DECK-003).
 */
@Component({
  selector: 'app-import-dialog',
  // H-453: the Import deck dialog fills a phone screen with its actions pinned (import-dialog.scss, styles.scss).
  host: {
    '[class.deck-dialog]': "data.kind === 'deck'",
    '[class.collection-dialog]': "data.kind === 'collection'",
  },
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatButton,
    MatFormField,
    MatLabel,
    MatInput,
    MatRadioGroup,
    MatRadioButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    NgTemplateOutlet,
    Icon,
    DeckReview,
    OnePress,
  ],
  template: `
    <h2 mat-dialog-title>{{ copy.title }}</h2>
    @if (deckReview(); as d) {
      <mat-dialog-content class="deck-content">
        <app-deck-review [prepared]="d" [initialState]="deckAnswers()" />
        @if (submitError(); as err) {
          <p class="error commit-error" role="alert"><app-icon name="error" />{{ err }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" class="back" (click)="back()">{{ words.back }}</button>
        <button matButton type="button" mat-dialog-close>Cancel</button>
        <!-- H-451: styled disabled but focusable (disabledInteractive) and described by the review's status line. -->
        <button
          matButton="filled"
          type="button"
          class="commit save-deck"
          [disabled]="busy() || !canSaveDeck()"
          disabledInteractive
          [attr.aria-describedby]="deckStatusId"
          (click)="saveDeck(d)"
        >
          {{ busy() ? words.saving : words.saveDeck }}
        </button>
      </mat-dialog-actions>
    } @else if (fill(); as f) {
      <!-- SPEC-003 IMP-081 / H-959 brief: "Fill your decks?" after the review (and a Replace's confirmations). -->
      <mat-dialog-content class="cards-review-content fill-content">
        <h3 class="step-heading review-heading fill-heading" id="fill-heading" tabindex="-1">{{ fillWords.title }}</h3>
        <p class="lede fill-lede">{{ fillWords.lede }}</p>
        <p class="totals fill-total"><strong>{{ f.step.total }}</strong></p>
        <div role="status" class="fill-status">
          @if (f.note.changed) {
            <p class="fill-changed"><app-icon name="warning" /><span>{{ fillWords.changed }}</span></p>
          }
        </div>
        <ul class="fill-decks" aria-labelledby="fill-heading">
          @for (g of f.step.groups; track g.deckId) {
            <li class="fill-deck">
              <h4 class="fill-deck-name">{{ g.deckName }}</h4>
              <ul class="fill-rows">
                @for (row of g.rows; track $index) {
                  <!-- IMP-081 (b) v0.30 (H-1212): the card and its count at the right, "From <place>" on a second line. -->
                  <li class="fill-row"><span class="fill-card">{{ row.card }}<span class="visually-hidden sr-zero">, </span></span><span class="fill-count">{{ row.count }}<span class="visually-hidden sr-zero">, </span></span><span class="fill-from" aria-hidden="true">{{ row.from }}</span><span class="visually-hidden">{{ 'f' + row.from.slice(1) }}</span></li>
                }
              </ul>
            </li>
          }
        </ul>
        @if (f.note.error; as err) {
          <p class="error commit-error" role="alert"><app-icon name="error" />{{ err }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="fill-actions">
        <button matButton type="button" class="back" [disabled]="busy()" disabledInteractive appOnePress (click)="answerFill('back')">
          {{ fillWords.back }}
        </button>
        <button matButton type="button" mat-dialog-close [disabled]="busy()" disabledInteractive>{{ fillWords.cancel }}</button>
        <button
          matButton="outlined"
          type="button"
          class="commit fill-skip"
          [disabled]="busy()"
          disabledInteractive
          appOnePress
          (click)="answerFill('skip')"
        >
          {{ busy() && fillPressed() === 'skip' ? words.saving : fillWords.skip[f.step.mode] }}
        </button>
        <button
          matButton="filled"
          type="button"
          class="commit fill-accept"
          [disabled]="busy()"
          disabledInteractive
          appOnePress
          (click)="answerFill('fill')"
        >
          {{ busy() && fillPressed() === 'fill' ? words.saving : fillWords.fill[f.step.mode] }}
        </button>
      </mat-dialog-actions>
    } @else if (review(); as r) {
      <mat-dialog-content class="cards-review-content">
        <!-- H-469: the review's first heading, focused after Continue (as the deck review's "Check the deck"). -->
        <h3 class="step-heading review-heading" tabindex="-1">{{ words.check }}</h3>
        @let counted = withPicks()!;
        @if (counted.cardCount) {
          <p class="totals" role="status">
            <strong>{{ readyText(counted) }}</strong>
          </p>
        } @else if (r.resolved.toPick.length) {
          <p class="totals" role="status">{{ words.nothingYet }}</p>
        } @else {
          <p class="error" role="alert"><app-icon name="error" />{{ words.noneMatched }}</p>
        }
        @if (data.scan; as scan) {
          <!-- IMP-084 (d): the scanned cards instead of "Not matched" and "Check these" (nothing can fail to match). -->
          <h3 class="step-heading scanned-heading" id="scanned-heading">{{ words.scanned }}</h3>
          <ul class="scanned" aria-labelledby="scanned-heading">
            <!-- IMP-084 (d) (H-1641, H-1765): one row per printing and mark kind; the word after the code as in the scan list. -->
            @for (row of scan.rows; track row.printingId + (row.foil ? '~f' : '') + (row.promo ? '~p' : '')) {
              <li class="scanned-row" [attr.aria-label]="words.scannedRow(row.name, row.label, row.count, !!row.foil, !!row.promo)">
                <span class="scanned-text" aria-hidden="true">
                  <span class="scanned-name">{{ row.name }}</span>
                  <span class="scanned-code">{{ row.label }}@if (row.word) { {{ row.word }}}@if (chipOf(row); as chip) {<span class="foil-chip scanned-foil" [class.promo-chip]="chip === 'promo'">{{ chip === 'promo' ? words.promoChip : words.foilChip }}</span>}</span>
                </span>
                <span class="scanned-count" aria-hidden="true">{{ words.times(row.count) }}</span>
              </li>
            }
          </ul>
        }
        @if (r.resolved.toPick.length) {
          <!-- H-272: lines that count only once the user picks a card (IMP-027); nothing is picked for them. -->
          <h3 class="step-heading pick-heading" tabindex="-1">{{ words.pickHeading }}</h3>
          @if (canPickAll()) {
            <button matButton="outlined" type="button" class="pick-all" (click)="pickAll(r.resolved.toPick)">
              {{ words.pickAll }}
            </button>
          }
          <ul class="issues to-pick">
            @for (l of r.resolved.toPick; track $index; let i = $index) {
              <li class="warn" [attr.data-pick]="i">
                <app-icon name="warning" />
                <span class="grow">
                  <span [id]="'pick-line-' + i"><strong>Line {{ l.line }}:</strong> {{ l.message }}</span>
                  <mat-radio-group
                    class="pick-choices"
                    [attr.aria-labelledby]="'pick-line-' + i"
                    [value]="picks().get(i) ?? ''"
                    (change)="setPick(i, $event.value)"
                  >
                    @for (c of l.suggestions; track c.cardKey) {
                      <mat-radio-button [value]="c.cardKey">
                        {{ c.displayName }}
                        @if (c.preselected) {
                          <span class="best-match">({{ words.bestMatch }})</span>
                        }
                      </mat-radio-button>
                    }
                    <mat-radio-button value="" class="leave-out">{{ words.leaveOut }}</mat-radio-button>
                  </mat-radio-group>
                </span>
              </li>
            }
          </ul>
        }
        @if (leftOutLines().length) {
          <!-- UI sweep 2026-12-13 finding 15: the lines step 1 could not read are left out too, so they are listed here
               with the unmatched ones, in line order. -->
          <p class="note">{{ words.leftOut }}</p>
          <ul class="issues left-out">
            @for (l of leftOutLines().slice(0, maxIssues); track $index) {
              <li>
                <app-icon name="error" />
                <span>
                  @if (l.line) {
                    <strong>Line {{ l.line }}:</strong>
                  }
                  {{ l.message }}
                  @if (l.raw) {
                    <code>{{ l.raw }}</code>
                  }
                </span>
              </li>
            }
            @if (leftOutLines().length > maxIssues) {
              <li class="more">+{{ leftOutLines().length - maxIssues }} more</li>
            }
          </ul>
        }
        @if (r.resolved.notes.length) {
          <p class="note">{{ words.notes }}</p>
          <ul class="issues">
            @for (l of r.resolved.notes.slice(0, maxIssues); track $index) {
              <li class="warn">
                <app-icon name="warning" /><span><strong>Line {{ l.line }}:</strong> {{ l.message }}</span>
              </li>
            }
          </ul>
        }
        @if (counted.cardCount && !data.scan) {
          <!-- IMP-084 (e): a scan is Add only, no "How to add them". -->
          <mat-radio-group
            class="modes"
            [attr.aria-label]="words.modeLabel"
            [value]="mode()"
            (change)="mode.set($event.value)"
          >
            <mat-radio-button value="add" [aria-label]="words.add">
              <span class="mode-label">{{ words.add }}</span>
            </mat-radio-button>
            <mat-radio-button value="replace" [aria-label]="words.replace">
              <span class="mode-label">{{ words.replace }}</span>
            </mat-radio-button>
          </mat-radio-group>
        }
        @if (submitError(); as err) {
          <p class="error commit-error" role="alert"><app-icon name="error" />{{ err }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" class="back" (click)="back()">{{ words.back }}</button>
        <button matButton type="button" (click)="cancel()">Cancel</button>
        @if (withPicks()?.cardCount) {
          <button
            matButton="filled"
            type="button"
            class="commit"
            [disabled]="busy()"
            disabledInteractive
            appOnePress
            (click)="commit(r)"
          >
            {{ busy() ? words.saving : mode() === 'add' ? words.addAction : words.replaceAction }}
          </button>
        }
      </mat-dialog-actions>
    } @else {
    <mat-dialog-content>
      @if (copy.lede) {
        <p class="lede">{{ copy.lede }}</p>
      }

      @if (data.kind === 'collection') {
        <!-- RJ 2026-12-10: the form style of the other dialogs (label above, plain box, hint below), and no Upload file
             (Import in the Add menu takes files). A file dropped on the page or on the box still loads. -->
        <div class="field">
          <label class="field-label" for="import-list-box">Card list</label>
          <textarea
            id="import-list-box"
            class="field-box"
            #listBox
            rows="12"
            spellcheck="false"
            [value]="text()"
            (beforeinput)="onBeforeInput($event)"
            (input)="onType($event)"
            (dragover)="onDragOver($event)"
            (drop)="onDrop($event)"
            [placeholder]="placeholder"
            aria-describedby="import-format-hint"
          ></textarea>
          <p class="field-hint" id="import-format-hint">e.g. 3x Lightning Rush</p>
          @if (upload(); as u) {
            <p class="field-hint">Loaded <strong>{{ u.fileName }}</strong></p>
          }
        </div>
        <ng-container [ngTemplateOutlet]="formatLine" />
      } @else {
        <mat-form-field appearance="outline" class="list-field" subscriptSizing="dynamic">
          <mat-label>Card list</mat-label>
          <textarea
            #listBox
            matInput
            rows="12"
            spellcheck="false"
            [value]="text()"
            (beforeinput)="onBeforeInput($event)"
            (input)="onType($event)"
            (dragover)="onDragOver($event)"
            (drop)="onDrop($event)"
            [placeholder]="placeholder"
          ></textarea>
          <!-- H-1422 (Copy Review EDIT-C3): no format hint under the deck list; the placeholder shows the format. -->
        </mat-form-field>
        <ng-container [ngTemplateOutlet]="formatLine" />

        <div class="upload">
          <button matButton="outlined" type="button" (click)="fileInput.click()">
            <app-icon matButtonIcon name="upload_file" />
            Upload file
          </button>
          <input
            #fileInput
            type="file"
            accept=".csv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            hidden
            (change)="onFile($event)"
          />
          <span class="upload-hint">
            @if (upload(); as u) {
              Loaded <strong>{{ u.fileName }}</strong>
            } @else {
              {{ deckText.uploadHint }}
            }
          </span>
        </div>
      }
      @if (fileError(); as err) {
        <p class="error" role="alert"><app-icon name="error" />{{ err }}</p>
      }

      @if (text().trim()) {
        <section class="summary" aria-live="polite">
          <!-- H-1212 (idea B B4): the error count is its own item with the error icon, no "·". -->
          <p class="totals fact-row">
            <span
              ><strong>{{ result().summary.totalCopies }}</strong>
              {{ result().summary.totalCopies === 1 ? 'card' : 'cards' }} from
              {{ result().entries.length }}
              {{ result().entries.length === 1 ? 'line' : 'lines' }}@if (errorCount()) {<span class="visually-hidden sr-zero">, </span>}</span
            >
            @if (errorCount()) {
              <span class="bad totals-bad"
                ><app-icon name="error" />{{ errorCount() }}
                {{ errorCount() === 1 ? 'line needs' : 'lines need' }} fixing</span
              >
            }
          </p>
          @if (data.kind === 'deck' && sections().length) {
            <p class="sections">
              @for (s of sections(); track s.label) {
                <span>{{ s.label }} {{ s.count }}</span>
              }
            </p>
          }
          @if (result().issues.length) {
            <ul class="issues">
              @for (issue of shownIssues(); track $index) {
                <li [class.warn]="issue.severity === 'warning'" [class.info]="issue.severity === 'info'">
                  <app-icon [name]="issue.severity === 'error' ? 'error' : issue.severity" />
                  <span>
                    @if (issue.line) {
                      <strong>Line {{ issue.line }}:</strong>
                    }
                    {{ issueText(issue) }}
                    @if (issue.raw) {
                      <code>{{ issue.raw }}</code>
                    }
                  </span>
                </li>
              }
              @if (result().issues.length > shownIssues().length) {
                <li class="more">+{{ result().issues.length - shownIssues().length }} more</li>
              }
            </ul>
            @if (data.kind === 'deck') {
              <p class="note">Lines with problems are left out of the import.</p>
            }
          }
        </section>
      }
      @if (submitError(); as err) {
        <p class="error" role="alert"><app-icon name="error" />{{ err }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" (click)="cancel()">Cancel</button>
      <button matButton="filled" type="button" [disabled]="busy()" disabledInteractive appOnePress (click)="submit()">
        {{ copy.action }}
      </button>
    </mat-dialog-actions>
    }

    <!-- SPEC-003 IMP-012 / IMP-013 (H-1149, RJ "A"): one quiet line under the text box once it holds text, "Read as
         <format>: <reason>." and a Change menu that re-reads at once. Not an alert; the reading is announced politely. -->
    <ng-template #formatLine>
      <!-- COLL-C2 (v0.32): the Add to your collection dialog shows the line only when the reading is not plain text. -->
      @if (text().trim() && (data.kind === 'deck' || result().format !== 'plain-text' || chosenFormat())) {
        <div class="format-line">
          <span class="format-text" id="import-format-line" aria-live="polite">{{ formatLineText() }}</span>
          <button
            matButton
            type="button"
            class="format-change"
            [attr.aria-label]="formatWords.changeName"
            [matMenuTriggerFor]="formatMenu"
          >
            {{ formatWords.change }}
          </button>
        </div>
        <mat-menu #formatMenu="matMenu" class="format-menu" [aria-label]="formatWords.menuName">
          @for (f of formatChoices; track f) {
            <button
              mat-menu-item
              type="button"
              role="menuitemradio"
              [attr.aria-checked]="result().format === f"
              (click)="chooseFormat(f)"
            >
              @if (result().format === f) {
                <app-icon name="check" class="format-check" aria-hidden="true" />
              } @else {
                <span class="format-check" aria-hidden="true"></span>
              }
              <span>{{ formatLabels[f] }}</span>
            </button>
          }
        </mat-menu>
      }
    </ng-template>
  `,
  styleUrl: './import-dialog.scss',
})
export class ImportDialog {
  protected readonly data = inject<ImportDialogData>(MAT_DIALOG_DATA);
  protected readonly fillWords = FILL_TEXT;
  /** SPEC-003 IMP-081: the "Fill your decks?" step while the committer waits for the answer. */
  protected readonly fill = signal<{ readonly step: FillStep; readonly note: FillNote } | null>(null);
  /** Which fill action was pressed (it shows "Saving…"). */
  protected readonly fillPressed = signal<FillAnswer | null>(null);
  private fillAnswer: ((a: FillAnswer) => void) | null = null;
  private destroyed = false;
  private readonly dialogRef = inject<MatDialogRef<ImportDialog, ImportDialogResult>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  /** "Discard your list?" is open (a second Cancel or Escape waits for it). */
  private askingDiscard = false;
  protected readonly words = REVIEW_TEXT;
  protected readonly chipOf = scannedChip;
  protected readonly maxIssues = MAX_ISSUES_SHOWN;
  /** The review step (Owned Cards Import): set by Continue once the list is resolved. */
  protected readonly review = signal<PreparedOk | null>(null);
  /** H-272 (IMP-027): the user's picks on the review's `toPick` lines (index → card); a new review starts empty. */
  protected readonly picks = signal<ReadonlyMap<number, CardKey>>(new Map());
  /** The review's import with the picks counted: what the Ready line shows and the commit writes. */
  protected readonly withPicks = computed(() => {
    const r = this.review();
    return r ? applyPicks(r.resolved, this.picks()) : null;
  });
  /**
   * The review's "Left out:" list: the unmatched lines (`resolved.leftOut`) and the lines the parser could not read
   * (errors on step 1, e.g. "foo bar baz" with no number), in line order (UI sweep 2026-12-13 finding 15).
   */
  protected readonly leftOutLines = computed((): readonly { line: number; message: string; raw?: string }[] => {
    const r = this.review();
    if (!r) return [];
    const unread = this.data.scan
      ? []
      : this.result()
          .issues.filter((i) => i.severity === 'error')
          .map((i) => ({ line: i.line, message: i.message, raw: i.raw || undefined }));
    return [...unread, ...r.resolved.leftOut].sort((a, b) => a.line - b.line);
  });
  /** IMP-028: "Use all best matches" while a line with a pre-selected suggestion has no pick. */
  protected readonly canPickAll = computed(() => {
    const picks = this.picks();
    return (this.review()?.resolved.toPick ?? []).some((l, i) => !picks.has(i) && l.suggestions.some((s) => s.preselected));
  });
  /** The Deck Import review step (H-253): set by Continue once the list is resolved. */
  protected readonly deckReview = signal<PreparedDeck | null>(null);
  private readonly deckReviewStep = viewChild(DeckReview);
  /** DECK-100: the answers the next deck review starts with (kept from the one left with Back). */
  protected readonly deckAnswers = signal<DeckReviewState>(EMPTY_REVIEW_STATE);
  /** DECK-100 / DECK-102: the review the user left with Back, held only while the dialog is open. */
  private leftReview: { readonly prepared: PreparedDeck; readonly answers: DeckReviewState } | null = null;
  private readonly listBox = viewChild<ElementRef<HTMLTextAreaElement>>('listBox');
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly canSaveDeck = computed(() => this.deckReviewStep()?.view().canSave ?? false);
  /** H-451: the review's status region (`DeckReview.statusId`), which describes Save. */
  protected readonly deckStatusId = DECK_REVIEW_STATUS_ID;
  /** IMP-049: Add is the default. */
  protected readonly mode = signal<CommitMode>('add');
  protected readonly busy = signal(false);

  protected readonly copy = COPY[this.data.kind];
  protected readonly placeholder =
    this.data.kind === 'deck'
      ? 'Legend:\n1 Kennen, Heart of the Tempest\nMain Deck:\n3 Lightning Rush\n2x Hextech Ray'
      : '3 Lightning Rush\n2x Hextech Ray\n1 Kennen, Heart of the Tempest';

  protected readonly text = signal('');
  /** The upload the text box content came from (IMP-062); cleared when the box is emptied. */
  protected readonly upload = signal<UploadInfo | null>(null);
  protected readonly fileError = signal<string | null>(null);
  protected readonly submitError = signal<string | null>(null);

  /** IMP-013: the format the user chose with Change; kept while the text is edited, cleared with an empty box or a file. */
  protected readonly chosenFormat = signal<SourceFormat | null>(null);
  protected readonly formatWords = FORMAT_LINE_TEXT;
  protected readonly formatLabels = FORMAT_LABELS;
  protected readonly formatChoices = OVERRIDE_FORMATS;

  protected readonly result = computed(() =>
    parseCardText(this.text(), { upload: this.upload(), deck: this.data.kind === 'deck', format: this.chosenFormat() }),
  );
  /** IMP-012: "Read as <label>: <reason>." */
  protected readonly formatLineText = computed(() =>
    this.data.kind === 'deck' ? deckFormatLine(FORMAT_LABELS[this.result().format]) : FORMAT_LINE_TEXT.line(this.result()),
  );
  /** H-1422: the deck dialog's short texts (deck-import-text.ts); Collection keeps the parser's. */
  protected readonly deckText = DECK_IMPORT_DIALOG_TEXT;
  protected issueText(issue: ParseIssue): string {
    return this.data.kind === 'deck' ? deckIssueMessage(issue) : issue.message;
  }
  protected readonly errorCount = computed(() => this.result().summary.errors);
  protected readonly shownIssues = computed(() => this.result().issues.slice(0, MAX_ISSUES_SHOWN));
  protected readonly sections = computed(() => {
    const counts = new Map<string, number>();
    for (const e of this.result().entries) {
      // "Runes", as the review's counts say; "Rune Pool" is only the label a list is read by.
      const label = e.section === 'runes' ? ZONE_LABEL.runes : e.section ? SECTION_LABELS[e.section] : 'No section';
      counts.set(label, (counts.get(label) ?? 0) + e.quantity);
    }
    return [...counts].map(([label, count]) => ({ label, count }));
  });

  /** Bumped on every file pick, so only the latest pick is applied (overlapping reads). */
  private uploadRequest = 0;
  /** Set by a paste or drop that replaces the whole text box content (see `onType`). */
  private replacingAll = false;

  constructor() {
    // H-453 / H-773 / OWN-163: a tall sheet at 40rem and below, no sheet handle or swipe (.import-deck-panel in styles.scss and
    // NOT_A_SHEET in app-dialog.ts). Desktop: deck up to 720px (45rem, set here); collection keeps the 40rem its opener sets.
    // RJ 2026-12-10: Add to your collection is the phone sheet every other form dialog is (handle, swipe, tall sheet:
    // TALL_SHEET_PANEL from its opener); Import deck keeps the import panel.
    if (this.data.kind === 'deck') this.dialogRef.addPanelClass('import-deck-panel');
    if (this.data.kind === 'deck') this.dialogRef.updateSize('45rem');
    if (this.data.file) void this.loadFile(this.data.file);
    // IMP-084 (b): a scan list opens on the review step, its heading focused (as after Continue, H-469).
    if (this.data.scan) {
      this.review.set(this.data.scan.prepared);
      afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.review-heading')?.focus(), { injector: this.injector });
    }
    // UI sweep 2026-12-13 finding 14: with a typed list, Cancel, Escape and the backdrop ask "Discard your list?" first,
    // as Search for a card does (SEARCH-065 (e)). Collection paste only (not a scan list, not Import deck).
    if (this.guardsDiscard()) {
      this.dialogRef.disableClose = true;
      this.dialogRef.keydownEvents().subscribe((e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        void this.cancel();
      });
      this.dialogRef.backdropClick().subscribe(() => void this.cancel());
    }
    // IMP-081 (c): Cancel, Escape, phone Back or the close button on the fill step write nothing.
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.fillAnswer?.('cancel');
    });
  }

  private guardsDiscard(): boolean {
    return this.data.kind === 'collection' && !this.data.scan;
  }

  /** Cancel (and Escape / the backdrop on the collection paste): asks first when a typed list would be lost. */
  protected async cancel(): Promise<void> {
    if (this.askingDiscard) return;
    // The fill step (IMP-081 (c)) and an empty box close at once.
    if (!this.guardsDiscard() || this.fill() || !this.text().trim()) return this.dialogRef.close();
    this.askingDiscard = true;
    try {
      const ok = await confirmDialog(this.dialog, {
        title: ADD_LIST_TEXT.discardTitle,
        cancel: IMPORT_DISCARD_KEEP,
        confirm: ADD_LIST_TEXT.discard,
        danger: true,
      });
      if (ok) this.dialogRef.close();
    } finally {
      this.askingDiscard = false;
    }
  }

  protected onBeforeInput(event: Event): void {
    const { inputType } = event as InputEvent;
    const box = event.target as HTMLTextAreaElement;
    const wholeSelected = box.selectionStart === 0 && box.selectionEnd === box.value.length;
    this.replacingAll =
      (inputType === 'insertFromPaste' || inputType === 'insertFromDrop') && wholeSelected;
  }

  /**
   * The text box no longer holds the upload, so its file name, CSV format and row limit are
   * dropped, when the box is emptied or a paste / drop replaces its whole content. Other edits
   * keep the upload: they are fixes to the uploaded lines (IMP-062).
   */
  protected onType(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    if (this.replacingAll || !value.trim()) this.upload.set(null);
    if (!value.trim()) this.chosenFormat.set(null);
    this.replacingAll = false;
    this.text.set(value);
    this.fileError.set(null);
    this.submitError.set(null);
  }

  protected onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) void this.loadFile(file);
  }

  /** A file dragged over the text box can be dropped (text drags keep the native behavior). */
  protected onDragOver(event: DragEvent): void {
    if (hasFiles(event)) event.preventDefault();
  }

  /** A dropped file goes through the same upload path as "Upload file" (IMP-061 / IMP-062). */
  protected onDrop(event: DragEvent): void {
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    event.preventDefault();
    void this.loadFile(file);
  }

  /** The one upload path: picked, dropped on the text box, or dropped on the page that opened the dialog. */
  private async loadFile(file: File): Promise<void> {
    const request = ++this.uploadRequest;
    this.fileError.set(null);
    this.submitError.set(null);
    try {
      const { text, upload } = await readImportFile(file);
      if (request !== this.uploadRequest) return;
      this.text.set(text);
      this.upload.set(upload);
      this.chosenFormat.set(null);
    } catch (err) {
      if (request !== this.uploadRequest) return;
      // IMP-061: a rejected file leaves the text box (and where it came from) unchanged.
      const message = err instanceof Error ? err.message : `Couldn't read ${file.name}.`;
      this.fileError.set(this.data.kind === 'deck' ? deckFileError(file.name, message) : message);
    }
  }

  /** IMP-013: re-read the text at once in the chosen format; the menu returns focus to Change as it closes. */
  protected chooseFormat(format: SourceFormat): void {
    this.chosenFormat.set(format);
    this.submitError.set(null);
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    if (this.result().entries.length === 0) {
      this.submitError.set(
        this.data.kind === 'deck' ? DECK_IMPORT_DIALOG_TEXT.noLines : 'Add at least one line with a number and a card name first.',
      );
      return;
    }
    const deckCommitter = this.data.deckCommitter;
    if (deckCommitter) return this.prepareDeck(deckCommitter);
    const committer = this.data.committer;
    if (!committer) {
      this.dialogRef.close(this.result());
      return;
    }
    this.busy.set(true);
    try {
      const prepared = await committer.prepare(this.result(), this.text());
      if (prepared.status === 'error') this.submitError.set(prepared.message);
      else {
        this.submitError.set(null);
        this.picks.set(new Map());
        this.review.set(prepared);
        // H-469: the Continue button is gone; focus the review's first heading, not <body>.
        afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.review-heading')?.focus(), {
          injector: this.injector,
        });
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected readyText(r: { readonly copies: number; readonly cardCount: number }): string {
    return REVIEW_TEXT.ready(r.copies);
  }

  /** IMP-027: the user picks a card for a line, or "Leave it out" (`''`) takes the pick back. Same pick twice: no change. */
  protected setPick(index: number, cardKey: CardKey | ''): void {
    if (this.busy() || (this.picks().get(index) ?? '') === cardKey) return;
    const next = new Map(this.picks());
    if (cardKey) next.set(index, cardKey);
    else next.delete(index);
    this.picks.set(next);
  }

  /** IMP-028 "Accept all pre-selected": one explicit action; picks already made are kept. */
  protected pickAll(toPick: readonly PickLine[]): void {
    if (this.busy()) return;
    this.picks.set(pickAllPreselected(toPick, this.picks()));
    // The button leaves; keep focus in the pick list, not on <body>.
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.pick-heading')?.focus(), {
      injector: this.injector,
    });
  }

  /** DECK-003: Continue resolves the list; nothing is written. */
  private async prepareDeck(committer: DeckImportCommitter): Promise<void> {
    this.busy.set(true);
    try {
      const prepared = await committer.prepare(this.result(), this.text());
      if (prepared.status === 'error') this.submitError.set(prepared.message);
      else {
        this.submitError.set(null);
        // DECK-100 / DECK-101: answers on lines that did not change are kept; the others are asked again.
        const left = this.leftReview;
        this.deckAnswers.set(left ? carryReviewAnswers(left.prepared, left.answers, prepared, new Date()) : EMPTY_REVIEW_STATE);
        this.deckReview.set(prepared);
        // H-450: the Continue button is gone; focus the review's first heading, not <body>.
        afterNextRender(() => this.deckReviewStep()?.focusStart(), { injector: this.injector });
      }
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * DECK-003 / DECK-098: only Save writes; the dialog closes only after the deck is written, and a failed save
   * (DECK_LIMIT, DECK_TOO_LARGE, STORAGE_FULL) keeps it open with the error. Save waits for DECK-038 / DECK-041.
   */
  protected async saveDeck(prepared: PreparedDeck): Promise<void> {
    const committer = this.data.deckCommitter;
    const step = this.deckReviewStep();
    const view = step?.view();
    if (!committer || !view || this.busy()) return;
    // H-451: disabledInteractive still sends the press; while blocked, take the user to what needs doing.
    if (!view.canSave) return step?.focusFirstOpen();
    this.busy.set(true);
    this.submitError.set(null);
    try {
      const out = await committer.commit(prepared, { draft: view.draft });
      if (out.status === 'written') this.dialogRef.close('committed');
      else if (out.status === 'error') this.submitError.set(out.message);
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Back to the list (the text and the upload are kept). DECK-100: the deck review's answers are held so the next
   * Continue keeps those on unchanged lines; the Owned Cards review starts over.
   */
  protected back(): void {
    if (this.busy()) return;
    // IMP-084 (f): Back from a scan's review returns to the scan screen with its list (the dialog has no list step).
    if (this.data.scan) return this.dialogRef.close('back');
    const deck = this.deckReview();
    const step = this.deckReviewStep();
    if (deck && step) this.leftReview = { prepared: deck, answers: step.answers() };
    this.review.set(null);
    this.picks.set(new Map());
    this.deckReview.set(null);
    this.submitError.set(null);
    // H-450: back on the list step, focus the Card list the user came back to fix.
    afterNextRender(() => this.listBox()?.nativeElement.focus(), { injector: this.injector });
  }

  /**
   * IMP-072: the dialog closes only after a written commit; a failed write keeps it open with the error and no
   * notice; a cancelled Replace confirmation keeps it open and writes nothing.
   */
  protected async commit(r: PreparedOk): Promise<void> {
    const committer = this.data.committer;
    if (!committer || this.busy()) return;
    const mode = this.mode();
    // H-764: Replace asks first; "Saving…" starts when the committer reports the confirmation answered yes.
    if (mode === 'add') this.busy.set(true);
    this.submitError.set(null);
    try {
      // H-272: the picked lines count (IMP-027); unpicked ones stay out.
      const prepared: PreparedOk = { ...r, resolved: applyPicks(r.resolved, this.picks()) };
      const out = await committer.commit(prepared, mode, {
        confirmed: () => this.busy.set(true),
        askFill: (step, note) => this.askFill(step, note),
      });
      if (out.status === 'written') this.dialogRef.close('committed');
      else if (out.status === 'error') this.submitError.set(out.message);
      if (out.status !== 'written' && this.fill()) this.leaveFill();
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * IMP-081: shows the fill step (or shows it again with "Your decks changed" or a write error) and resolves with the
   * user's answer. The heading takes focus when the step opens or its plan is shown again (H-959 §4); an error is
   * scrolled into view.
   */
  private askFill(step: FillStep, note: FillNote): Promise<FillAnswer> {
    this.fillAnswer?.('cancel');
    this.fill.set({ step, note });
    this.fillPressed.set(null);
    this.busy.set(false);
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        if (note.error) root.querySelector<HTMLElement>('.fill-content .commit-error')?.scrollIntoView?.({ block: 'nearest' });
        else root.querySelector<HTMLElement>('.fill-heading')?.focus();
      },
      { injector: this.injector },
    );
    return new Promise<FillAnswer>((resolve) => (this.fillAnswer = resolve));
  }

  /** The fill step's actions: fill or skip write ("Saving…" on the pressed one); Back writes nothing. */
  protected answerFill(answer: FillAnswer): void {
    if (this.busy() || !this.fillAnswer) return;
    const resolve = this.fillAnswer;
    this.fillAnswer = null;
    if (answer === 'back') this.leaveFill();
    else {
      this.fillPressed.set(answer);
      this.busy.set(true);
    }
    resolve(answer);
  }

  /** Back on the review step (Add) or under a Replace's confirmation: the review keeps the text and picks. */
  private leaveFill(): void {
    this.fill.set(null);
    this.fillPressed.set(null);
    if (this.destroyed) return;
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.review-heading')?.focus(), {
      injector: this.injector,
    });
  }
}
