import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogConfig, MatDialogRef } from '@angular/material/dialog';
import { MatOption, MatSelect, MatSelectTrigger } from '@angular/material/select';
import type { CollectionCatalogView } from '../../core/decks/types';
import { AddCardsShell, addCardsDialogConfig } from '../add-cards/add-cards-shell';
import { CardCountTile } from '../add-cards/card-count-tile';
import { CardSheet } from '../card-sheet/card-sheet';
import { STAND_IN_LINE_TEXT } from '../cards/stand-in-text';
import { confirmDialog } from '../dialog/confirm-dialog';
import { Icon } from '../icon';
import { ADD_LIST_MAX, ADD_LIST_TEXT, AddList, addOne, atLimit, listCount, listTotals, listTotalsText, preparedFromList, removeOne } from '../import/add-list';
import type { CommitHooks, CommitOutcome, PreparedOk } from '../import/collection-commit';
import { FILL_TEXT, type FillAnswer, type FillNote, type FillStep } from '../import/fill-step';
import { MetaChip } from '../meta-chip';
import { OnePress } from '../second-press';
import { CHECKLIST_TEXT, ChecklistTile, buildChecklist, findNumber } from './set-checklist';

/** What the Collection page gives the checklist (as the add search's data). */
export interface SetChecklistDialogData {
  /** The card snapshot catalog the import commit resolves against (ADR-0013). */
  readonly catalog: CollectionCatalogView;
  readonly phone: boolean;
  /** SEARCH-075: the set shown last on this device by this account (null = none), and where a new choice is kept. */
  readonly lastSet: string | null;
  rememberSet(code: string): void;
  /** Copies of this printing the user owns now (0 = none). */
  ownedCopies(printingId: string): number;
  /** IMP-086: the list, as an Add, through the existing import commit (`CollectionImport.commit`). */
  commit(prepared: PreparedOk, hooks: CommitHooks): Promise<CommitOutcome>;
  /** SEARCH-078: the write failed after the checklist was closed, so the page says it. */
  failedAfterClose(message: string): void;
}

/** What the checklist closes with: `'committed'` after a written commit; nothing otherwise. */
export type SetChecklistResult = 'committed';

export const SET_CHECKLIST_TITLE_ID = 'set-checklist-title';

/** The Add cards shell's size; above 40rem focus opens in the No. box, on a phone on the sheet (SEARCH-079 (c)). */
export function setChecklistDialogConfig(phone: boolean): MatDialogConfig {
  return { ...addCardsDialogConfig(phone), autoFocus: phone ? 'dialog' : '.number-box' };
}

/** SEARCH-077: as the search bar's wait after the last key. */
const JUMP_DELAY_MS = 150;
/** Quick presses speak only the latest count (as the add search). */
const STATUS_COALESCE_MS = 300;
/** Tiles that come into view take their real height, so a jump is corrected over a few frames. */
const ALIGN_FRAMES = 5;

/** A scroll position kept as a tile and its distance from the top: it holds while tile heights are estimates. */
interface Spot {
  readonly printingId: string;
  readonly top: number;
}

/**
 * SPEC-014 SEARCH-075 to SEARCH-079 and SEARCH-082 (H-1101, Brief H-1101 direction A): the Set checklist. One Riot set at a time, every
 * printing as a picture with its number; a tap adds a copy to a list over all sets, − takes one off, and the No. box goes
 * to a number (Enter adds it). Nothing is written until **Add `<c>` copies**, which commits the list as an Add through the
 * import commit (SPEC-003 IMP-086) with its fill step, notice and Undo. Closing asks only while the list holds copies and
 * no write runs; a write that runs goes on after the checklist is closed.
 */
@Component({
  selector: 'app-set-checklist-dialog',
  imports: [AddCardsShell, CardCountTile, Icon, MatButton, MatOption, MatSelect, MatSelectTrigger, MetaChip, OnePress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-add-cards-shell [heading]="words.title" [headingId]="titleId" [sheet]="sheet" [footer]="true" [top]="true">
      <div addCardsTop class="top">
        @if (!fill()) {
          <div class="bar">
            @if (listed()) {
              <h3 class="list-heading" id="checklist-list-heading" tabindex="-1">{{ words.yourList }}</h3>
              <app-meta-chip [text]="totalsText()" />
            } @else {
              <span class="visually-hidden" id="checklist-set-label">{{ words.set }}</span>
              <mat-select class="set-select" aria-labelledby="checklist-set-label" [value]="current()?.code" [disabled]="busy()" (valueChange)="pickSet($event)">
                <mat-select-trigger
                  ><span class="opt-row"><span class="opt-name">{{ current()?.name }}<span class="visually-hidden sr-zero">, </span></span><span class="opt-attr">{{ current()?.tiles?.length }}</span></span></mat-select-trigger
                >
                @for (s of checklist.sets; track s.code) {
                  <mat-option [value]="s.code"
                    ><span class="opt-row"><span class="opt-name">{{ s.name }}<span class="visually-hidden sr-zero">, </span></span><span class="opt-attr">{{ s.tiles.length }}</span></span></mat-option
                  >
                }
              </mat-select>
              <span class="num">
                <app-icon name="search" />
                <input
                  #box
                  class="number-box"
                  type="text"
                  inputmode="numeric"
                  enterkeyhint="done"
                  autocomplete="off"
                  [value]="typed()"
                  [placeholder]="words.numberPlaceholder"
                  [attr.aria-label]="words.numberName"
                  [readonly]="busy()"
                  (click)="box.select()"
                  (input)="onType(box.value)"
                  (keydown.enter)="onEnter($event, box)"
                />
              </span>
            }
          </div>
          @if (!listed() && missed(); as text) {
            <p class="miss">{{ text }}</p>
          }
        }
      </div>

      <!-- The set's grid stays while the list or the fill step shows: coming back builds nothing and loads nothing. -->
      <div class="grid-box" [hidden]="!!fill() || !!listed()">
        <ul class="grid set-grid" [attr.aria-label]="current()?.name">
          @for (t of current()?.tiles; track t.printingId) {
            @let count = counts().get(t.printingId) ?? 0;
            @let own = owned().get(t.printingId) ?? 0;
            <li class="tile" [attr.data-printing]="t.printingId">
              <app-card-count-tile
                [name]="t.name"
                [number]="t.number"
                [nameShown]="false"
                [own]="own"
                [said]="count > 0 ? words.onList(count) : null"
                [note]="t.standIn ? standInText : null"
                [count]="count"
                [imageUrl]="t.imageUrl"
                [landscape]="t.landscape"
                [variant]="t.variant"
                [recordTypes]="t.recordTypes"
                [ringed]="ring() === t.printingId"
                [minusFromOne]="true"
                [addLabel]="own > 0 ? t.addLabel + ', you own ' + own : t.addLabel"
                [removeLabel]="t.removeLabel"
                [addDisabled]="busy() || count >= max"
                [removeDisabled]="busy()"
                [help]="count >= max ? listWords.atMax : null"
                [helpId]="count >= max ? 'checklist-help-' + $index : null"
                (add)="add(t)"
                (remove)="remove(t)"
              />
            </li>
          }
        </ul>
      </div>
      @if (listed(); as rows) {
        <div class="grid-box" [hidden]="!!fill()">
          <ul class="grid list-grid" aria-labelledby="checklist-list-heading">
            @for (t of rows; track t.printingId) {
              @let count = counts().get(t.printingId) ?? 0;
              @let own = owned().get(t.printingId) ?? 0;
              <li class="tile" [attr.data-printing]="t.printingId">
                <app-card-count-tile
                  [name]="t.name"
                  [number]="t.code"
                  [own]="own"
                  [said]="count > 0 ? words.onList(count) : null"
                  [note]="t.standIn ? standInText : null"
                  [count]="count"
                  [imageUrl]="t.imageUrl"
                  [landscape]="t.landscape"
                  [variant]="t.variant"
                  [recordTypes]="t.recordTypes"
                  [minusFromOne]="true"
                  [addLabel]="own > 0 ? t.addLabel + ', you own ' + own : t.addLabel"
                  [removeLabel]="t.removeLabel"
                  [addDisabled]="busy() || count >= max"
                  [removeDisabled]="busy()"
                  [help]="count >= max ? listWords.atMax : null"
                  [helpId]="count >= max ? 'checklist-list-help-' + $index : null"
                  (add)="add(t)"
                  (remove)="remove(t)"
                />
              </li>
            }
          </ul>
        </div>
      }
      @if (fill(); as f) {
        <!-- SPEC-003 IMP-081 / IMP-086: "Fill your decks?" in the grid's place, as in the add search. -->
        <section class="fill-content">
          <h3 class="fill-heading" id="checklist-fill-heading" tabindex="-1">{{ fillWords.title }}</h3>
          <p class="lede">{{ fillWords.lede }}</p>
          <p class="fill-total"><strong>{{ f.step.total }}</strong></p>
          <div role="status" class="fill-status">
            @if (f.note.changed) {
              <p class="fill-changed"><app-icon name="warning" /><span>{{ fillWords.changed }}</span></p>
            }
          </div>
          <ul class="fill-decks" aria-labelledby="checklist-fill-heading">
            @for (g of f.step.groups; track g.deckId) {
              <li class="fill-deck">
                <h4 class="fill-deck-name">{{ g.deckName }}</h4>
                <ul class="fill-rows">
                  @for (row of g.rows; track $index) {
                    <li class="fill-row"><span class="fill-card">{{ row.card }}<span class="visually-hidden sr-zero">, </span></span><span class="fill-count">{{ row.count }}<span class="visually-hidden sr-zero">, </span></span><span class="fill-from" aria-hidden="true">{{ row.from }}</span><span class="visually-hidden">{{ 'f' + row.from.slice(1) }}</span></li>
                  }
                </ul>
              </li>
            }
          </ul>
          @if (f.note.error; as err) {
            <p class="error commit-error" role="alert"><app-icon name="error" />{{ err }}</p>
          }
        </section>
      }

      <div addCardsFoot class="foot-content">
        <p class="visually-hidden checklist-status" role="status" aria-live="polite">{{ status() }}</p>
        @if (fill()) {
          <div class="actions">
            <button matButton type="button" class="fill-back" [disabled]="busy()" disabledInteractive appOnePress (click)="answerFill('back')">{{ fillWords.back }}</button>
            <span class="grow"></span>
            <button matButton="outlined" type="button" class="fill-skip" [disabled]="busy()" disabledInteractive appOnePress (click)="answerFill('skip')">
              {{ busy() && fillPressed() === 'skip' ? listWords.saving : fillWords.skip.add }}
            </button>
            <button matButton="filled" type="button" class="fill-accept" [disabled]="busy()" disabledInteractive appOnePress (click)="answerFill('fill')">
              {{ busy() && fillPressed() === 'fill' ? listWords.saving : fillWords.fill.add }}
            </button>
          </div>
        } @else {
          @if (error(); as err) {
            <p class="error commit-error" role="alert"><app-icon name="error" />{{ err }}</p>
          }
          <div class="foot-row">
            @if (totals().copies === 0 && !listed()) {
              <p class="hint">{{ words.hint }}</p>
            } @else {
              <button matButton type="button" class="show-list" [disabled]="busy()" disabledInteractive (click)="toggleList()">
                {{ listed() ? listWords.hideList : listWords.showList }}
              </button>
              <button matButton="filled" type="button" class="commit" [disabled]="busy() || totals().copies === 0" disabledInteractive appOnePress (click)="commit()">
                {{ busy() ? listWords.saving : listWords.add(totals().copies || 1) }}
              </button>
            }
          </div>
        }
      </div>
    </app-add-cards-shell>
  `,
  // The error line and the fill step look the same as the add search's; only its own rules are here.
  styleUrls: ['../import/collection-add-dialog.scss', './set-checklist-dialog.scss'],
})
export class SetChecklistDialog {
  protected readonly data = inject<SetChecklistDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<SetChecklistDialog, SetChecklistResult>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly words = CHECKLIST_TEXT;
  protected readonly listWords = ADD_LIST_TEXT;
  protected readonly fillWords = FILL_TEXT;
  protected readonly standInText = STAND_IN_LINE_TEXT;
  protected readonly titleId = SET_CHECKLIST_TITLE_ID;
  protected readonly max = ADD_LIST_MAX;

  protected readonly checklist = buildChecklist(this.data.catalog);
  private readonly setCode = signal(this.data.lastSet);
  /** SEARCH-075: the set picked last, else the newest. */
  protected readonly current = computed(() => this.checklist.sets.find((s) => s.code === this.setCode()) ?? this.checklist.sets.at(0));
  /** Copies owned per printing, only those from 1; the list never changes it. */
  protected readonly owned = computed(() => {
    const out = new Map<string, number>();
    for (const id of this.checklist.tiles.keys()) {
      const n = this.data.ownedCopies(id);
      if (n > 0) out.set(id, n);
    }
    return out;
  });

  /** SEARCH-082: the list over all sets; it lives only while the checklist is open. */
  private readonly list = signal<AddList>([]);
  protected readonly counts = computed(() => new Map(this.list().map((l) => [l.printingId, l.count] as const)));
  protected readonly totals = computed(() => listTotals(this.list()));
  protected readonly totalsText = computed(() => listTotalsText(this.list()));
  /** SEARCH-078: the printings Show list found on the list (a tile taken to 0 stays until it is hidden); null = the set. */
  protected readonly listed = signal<readonly ChecklistTile[] | null>(null);

  // SEARCH-077: the No. box.
  protected readonly typed = signal('');
  protected readonly ring = signal<string | null>(null);
  protected readonly missed = signal<string | null>(null);
  private jumpTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly status = signal('');
  private statusTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fill = signal<{ readonly step: FillStep; readonly note: FillNote } | null>(null);
  protected readonly fillPressed = signal<FillAnswer | null>(null);
  private fillAnswer: ((a: FillAnswer) => void) | null = null;
  /** The checklist is going away (it may still slide down): nothing more is asked or shown in it. */
  private leaving = false;
  private written = false;

  /** Where the set and the list were scrolled to when something else took their place. */
  private setSpot: Spot | null = null;
  private listSpot: Spot | null = null;
  private align = 0;

  protected readonly sheet = new CardSheet(
    this.ref,
    () => this.ref.close(this.written ? 'committed' : undefined),
    {},
    () => this.mayClose(),
  );

  constructor() {
    // Close, Escape, Back, a swipe and the backdrop all go through the sheet, which asks `mayClose`.
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      this.sheet.dismiss();
    });
    // A page change closes without asking; a write that runs still finishes.
    this.ref.beforeClosed().subscribe(() => (this.leaving = true));
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.jumpTimer);
      clearTimeout(this.statusTimer);
      this.fillAnswer?.('cancel'); // IMP-081 (c): a close on the fill step writes nothing
    });
  }

  /** SEARCH-078: at once while a write runs and with an empty list; otherwise "Discard your list?". */
  private async mayClose(): Promise<boolean> {
    const t = this.totals();
    const ok =
      this.busy() ||
      t.copies === 0 ||
      (await confirmDialog(this.dialog, {
        title: ADD_LIST_TEXT.discardTitle,
        body: ADD_LIST_TEXT.discardBody(t.copies, t.cards),
        cancel: ADD_LIST_TEXT.keepAdding,
        confirm: ADD_LIST_TEXT.discard,
        danger: true,
      }));
    if (ok) this.leaving = true;
    return ok;
  }

  // ---------------------------------------------------------------- the set and the No. box

  protected pickSet(code: string): void {
    if (this.busy() || code === this.current()?.code) return;
    this.scrollToTop(); // before the new pictures are there, so only the first rows load
    this.setCode.set(code);
    this.data.rememberSet(code);
    this.setSpot = null;
    clearTimeout(this.jumpTimer);
    this.jumpTimer = undefined;
    this.typed.set('');
    this.ring.set(null);
    this.missed.set(null);
  }

  protected onType(text: string): void {
    if (this.busy()) return;
    this.typed.set(text);
    clearTimeout(this.jumpTimer);
    this.jumpTimer = setTimeout(() => this.jump(), JUMP_DELAY_MS);
  }

  /** Enter adds 1 of the ringed card and selects the number, so the next one can be typed over it. */
  protected onEnter(e: Event, box: HTMLInputElement): void {
    e.preventDefault();
    if (this.busy() || (e as KeyboardEvent).repeat) return;
    this.jumpNow();
    box.select();
    const hit = this.checklist.tiles.get(this.ring() ?? '');
    const missed = this.missed();
    if (hit) this.add(hit);
    else if (missed) this.announce(missed);
  }

  /** The text typed less than 150 ms ago is read now (Enter, or before the grid makes room for something else). */
  private jumpNow(): void {
    if (this.jumpTimer !== undefined) this.jump();
  }

  /** SEARCH-077: rings the card the text names and brings its row to the top; no match leaves the grid where it is. */
  private jump(): void {
    clearTimeout(this.jumpTimer);
    this.jumpTimer = undefined;
    const text = this.typed().trim();
    const hit = text ? findNumber(this.current()?.tiles ?? [], text) : null;
    this.ring.set(hit?.printingId ?? null);
    this.missed.set(text && !hit ? CHECKLIST_TEXT.noCard(text) : null);
    if (hit) {
      this.announce(CHECKLIST_TEXT.found(hit));
      this.restore({ printingId: hit.printingId, top: 0 }, '.set-grid');
    } else if (text) this.announce(CHECKLIST_TEXT.noCard(text));
  }

  // ---------------------------------------------------------------- the list

  /** The list decides, not what the tile last drew: two quick presses add two. */
  protected add(t: ChecklistTile): void {
    if (this.busy()) return;
    if (atLimit(this.list(), t.printingId)) return this.announce(ADD_LIST_TEXT.atMax);
    this.change(addOne(this.list(), t), t);
  }

  protected remove(t: ChecklistTile): void {
    if (this.busy() || listCount(this.list(), t.printingId) === 0) return;
    this.change(removeOne(this.list(), t.printingId), t);
  }

  private change(next: AddList, t: ChecklistTile): void {
    this.list.set(next);
    this.error.set(null);
    this.announce(ADD_LIST_TEXT.status(t.name, listCount(next, t.printingId)));
  }

  protected toggleList(): void {
    if (this.busy()) return;
    if (this.listed()) {
      this.listed.set(null);
      this.afterRender(() => {
        this.restore(this.setSpot, '.set-grid');
        // With no copies left the footer has no Show list to go back to.
        (this.root.querySelector<HTMLElement>('.show-list') ?? this.root.querySelector<HTMLElement>('.set-select'))?.focus();
      });
      return;
    }
    this.jumpNow();
    this.setSpot = this.spot('.set-grid');
    const rank = (t: ChecklistTile) => this.checklist.rank.get(t.printingId) ?? 0;
    const tiles = this.list().flatMap((l) => this.checklist.tiles.get(l.printingId) ?? []);
    this.listed.set(tiles.sort((a, b) => rank(a) - rank(b)));
    this.afterRender(() => {
      this.scrollToTop();
      this.root.querySelector<HTMLElement>('.list-heading')?.focus();
    });
  }

  // ---------------------------------------------------------------- Add (SPEC-003 IMP-086)

  protected async commit(): Promise<void> {
    if (this.busy() || this.totals().copies === 0) return;
    this.jumpNow();
    this.busy.set(true);
    this.error.set(null);
    try {
      const out = await this.data.commit(preparedFromList(this.list(), this.data.catalog), {
        askFill: (step, note) => this.askFill(step, note),
      });
      this.written = out.status === 'written';
      if (this.leaving) {
        if (out.status === 'error') this.data.failedAfterClose(out.message);
        return;
      }
      if (out.status === 'written') return this.ref.close('committed');
      if (out.status === 'error') this.error.set(out.message);
      if (this.fill()) this.leaveFill();
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * IMP-081: the step in place of the grid. Closed while saving, before the step could show: the write goes on without
   * filling a deck; after a failed write there is nothing left to answer, and the page says it.
   */
  private askFill(step: FillStep, note: FillNote): Promise<FillAnswer> {
    if (this.leaving) {
      if (note.error) this.data.failedAfterClose(note.error);
      return Promise.resolve(note.error ? 'cancel' : 'skip');
    }
    this.fillAnswer?.('cancel');
    if (!this.fill()) {
      if (this.listed()) this.listSpot = this.spot('.list-grid');
      else this.setSpot = this.spot('.set-grid');
    }
    this.fill.set({ step, note });
    this.fillPressed.set(null);
    this.busy.set(false);
    this.afterRender(() => {
      if (note.error) this.root.querySelector<HTMLElement>('.fill-content .commit-error')?.scrollIntoView?.({ block: 'nearest' });
      else {
        this.scrollToTop();
        this.root.querySelector<HTMLElement>('.fill-heading')?.focus();
      }
    });
    return new Promise<FillAnswer>((resolve) => (this.fillAnswer = resolve));
  }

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

  /** Back on the grid or the list with every count and its scroll position; focus on Add. */
  private leaveFill(): void {
    this.fill.set(null);
    this.fillPressed.set(null);
    this.afterRender(() => {
      if (this.listed()) this.restore(this.listSpot, '.list-grid');
      else this.restore(this.setSpot, '.set-grid');
      this.root.querySelector<HTMLElement>('.commit')?.focus();
    });
  }

  // ---------------------------------------------------------------- scrolling, focus, announcements

  private afterRender(run: () => void): void {
    afterNextRender(run, { injector: this.injector });
  }

  private body(): HTMLElement | null {
    return this.root.querySelector<HTMLElement>('.sheet-body');
  }

  private scrollToTop(): void {
    this.align++;
    const body = this.body();
    if (body) body.scrollTop = 0;
  }

  /** The first tile in view and how far its top is from the body's. */
  private spot(grid: string): Spot | null {
    const top = this.body()?.getBoundingClientRect().top ?? 0;
    for (const li of this.root.querySelectorAll<HTMLElement>(`${grid} > li`)) {
      const box = li.getBoundingClientRect();
      if (box.bottom > top) return { printingId: li.dataset['printing'] ?? '', top: box.top - top };
    }
    return null;
  }

  /**
   * Puts a tile `top` px below the body's top, with no animation. Tiles outside the view have an estimated height until
   * they are drawn, so the position is measured again over the next frames; a newer move, or the user's own, ends it.
   */
  private restore(spot: Spot | null, grid: string): void {
    const run = ++this.align;
    const body = this.body();
    const li = Array.from(this.root.querySelectorAll<HTMLElement>(`${grid} > li`)).find((e) => e.dataset['printing'] === spot?.printingId);
    if (!body || !li || !spot) return;
    let frames = ALIGN_FRAMES;
    const stop = () => {
      if (this.align === run) this.align++;
    };
    body.addEventListener('wheel', stop, { once: true, passive: true });
    body.addEventListener('touchstart', stop, { once: true, passive: true });
    const step = () => {
      if (run === this.align && li.isConnected) {
        const off = li.getBoundingClientRect().top - body.getBoundingClientRect().top - spot.top;
        if (Math.abs(off) >= 1) body.scrollTop += off;
        if (--frames > 0) return void requestAnimationFrame(step);
      }
      body.removeEventListener('wheel', stop);
      body.removeEventListener('touchstart', stop);
    };
    step();
  }

  /** Cleared first (two equal texts are announced twice); quick presses speak only the latest. */
  private announce(text: string): void {
    this.status.set('');
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => this.status.set(text), STATUS_COALESCE_MS);
  }
}
