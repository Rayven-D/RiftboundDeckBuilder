import { Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatOption, MatSelect, MatSelectTrigger } from '@angular/material/select';
import type { CopyMove, PlaceRef } from '../../core/copies/types';
import type { CardKey, CopyKey } from '../storage/records';
import { Icon } from '../icon';
import { MARK_WORD, copiesText } from './collection-view';
import { type PlaceMark, PLACE_MARK_ORDER, kindCount, markedCount } from '@shared/marks';
import type { MoveDestination, MoveSource } from './places-view';
import { DialogShell } from '../dialog/dialog-shell';

/** One printing to move in Select mode (COPY-024): all its copies in the current place by default. */
export interface MoveItem {
  readonly cardKey: CardKey;
  readonly copyKey: CopyKey;
  /** Plain text for names (OWN-170 B6): "Ion Arc (OGN-012)". */
  readonly label: string;
  /** H-1212 (B3): shown as the name with the printing code on a muted second line; absent = `label` alone. */
  readonly name?: string;
  readonly code?: string;
  readonly max: number;
  /** COPY-108 (c) (H-1514): the tile's kind; the move takes only copies of it. Absent = not split by marks. */
  readonly mark?: PlaceMark;
}

/** COPY-108 (c) (H-1536): one Printing option, a (copy key, mark kind) pair the From place holds. */
export interface MovePick {
  /** The copy key for unmarked copies, else `<copy key>~<kind>`. */
  readonly id: string;
  readonly copyKey: CopyKey;
  readonly mark: PlaceMark;
  readonly count: number;
}

const pickId = (ck: CopyKey, mark: PlaceMark): string => (mark === 'n' ? ck : `${ck}~${mark}`);

/** One row per card, printing and mark kind: a plain and a foil tile of one printing are two rows (COPY-108 (c)). */
const itemKey = (it: MoveItem): string => `${it.cardKey} ${pickId(it.copyKey, it.mark ?? 'n')}`;

/** COPY-108 (c): the (copy key, mark kind) pairs a From place holds, each printing's kinds in the order n, f, p, fp. */
export function movePicks(source: MoveSource | null): MovePick[] {
  const out: MovePick[] = [];
  for (const [ck, total] of source?.byKey ?? []) {
    const m = source?.marks?.get(ck);
    for (const mark of PLACE_MARK_ORDER) {
      const count = kindCount(total, m, mark);
      if (count > 0) out.push({ id: pickId(ck, mark), copyKey: ck, mark, count });
    }
  }
  return out;
}

export interface MoveDialogData {
  /** Single mode: the card's name ("Move Ion Arc"). */
  readonly cardName: string;
  readonly cardKey: CardKey;
  /** Places the copies can leave, with their counts per copy key (COPY-021 From). */
  readonly sources: readonly MoveSource[];
  /** Fixed From (opened from a row, or from a folder / Card Inbox view); null = a select (Master, In decks). */
  readonly from: PlaceRef | null;
  /** The printing opened, preselected when the From place holds it. */
  readonly copyKey: CopyKey | null;
  /** COPY-108 (c) (H-1536): the kind of the tile opened (`n` unmarked), preselected with `copyKey`; absent = `n`. */
  readonly mark?: PlaceMark;
  printingLabel(ck: CopyKey): string;
  destinations(from: PlaceRef | null, picks: readonly { cardKey: CardKey; copyKey: CopyKey }[]): MoveDestination[];
  /** Select mode (COPY-024): several printings from one place; `cardName` is then unused. */
  readonly items?: readonly MoveItem[];
}

const refKey = (p: PlaceRef) => (p.kind === 'none' ? 'none' : p.kind === 'folder' ? `f:${p.folderId}` : `d:${p.deckId}`);

/**
 * SPEC-015 COPY-021 / COPY-024 (Brief H-707 §8, §10): Move dialog. From (fixed text or a select), Printing (only when
 * From holds several copy keys of the card), Copies stepper, and To as a radio group: Card Inbox, folders, then the
 * decks that need the card ("needs m more"); disabled rows keep their reason as visible text. The stepper's maximum
 * follows the From count and a chosen deck's missing count. Closes with the requested moves (the service caps them).
 */
@Component({
  selector: 'app-move-dialog',
  imports: [DialogShell, MatButton, MatIconButton, MatSelect, MatOption, MatSelectTrigger, Icon],
  template: `
    <app-dialog-shell [title]="title()">
      <div class="form">
        @if (!multi) {
          <div class="row">
            <span class="label" id="move-from-label">From</span>
            @if (data.from || data.sources.length <= 1) {
              <!-- H-1212 (idea B B3): the place left, its copies muted at the right (here, in the options and the trigger). -->
              <span class="value opt-row"><span class="opt-name">{{ source()?.name }}<span class="visually-hidden sr-zero">, </span></span><span class="opt-attr">{{ copies(fromCount()) }}</span></span>
            } @else {
              <!-- H-788 (OWN-159, Dialog Conventions 8): a Material select like the page's Sort, not a native select. -->
              <mat-select class="select" aria-labelledby="move-from-label" [value]="sourceIndex()" (valueChange)="pickSource($event)">
                <mat-select-trigger
                  ><span class="opt-row"><span class="opt-name">{{ source()?.name }}<span class="visually-hidden sr-zero">, </span></span><span class="opt-attr">{{ copies(source() ? total(source()!) : 0) }}</span></span></mat-select-trigger
                >
                @for (s of data.sources; track $index) {
                  <mat-option [value]="$index"
                    ><span class="opt-row"><span class="opt-name">{{ s.name }}<span class="visually-hidden sr-zero">, </span></span><span class="opt-attr">{{ copies(total(s)) }}</span></span></mat-option
                  >
                }
              </mat-select>
            }
          </div>
          @if (picks().length > 1) {
            <!-- COPY-108 (c) (H-1536): one option per (printing, mark kind) the From place holds. -->
            <div class="row">
              <span class="label" id="move-printing-label">Printing</span>
              <mat-select class="select" aria-labelledby="move-printing-label" [value]="current()?.id" (valueChange)="pickKey($event)">
                @if (current(); as sk) {
                  <mat-select-trigger
                    ><span class="opt-row"><span class="opt-name">{{ pickLabel(sk) }}<span class="visually-hidden sr-zero">, </span></span><span class="opt-attr">{{ copies(sk.count) }}</span></span></mat-select-trigger
                  >
                }
                @for (k of picks(); track k.id) {
                  <mat-option [value]="k.id"
                    ><span class="opt-row"><span class="opt-name">{{ pickLabel(k) }}<span class="visually-hidden sr-zero">, </span></span><span class="opt-attr">{{ copies(k.count) }}</span></span></mat-option
                  >
                }
              </mat-select>
            </div>
          }
          <div class="row">
            <span class="label" id="move-count-label">Copies</span>
            <div class="stepper" role="group" aria-labelledby="move-count-label">
              <button matIconButton type="button" aria-label="Fewer copies" [disabled]="count() <= 1" (click)="setCount(count() - 1)">
                <app-icon name="remove" />
              </button>
              <span class="num" aria-live="polite">{{ count() }}</span>
              <button matIconButton type="button" aria-label="More copies" [disabled]="count() >= max()" (click)="setCount(count() + 1)">
                <app-icon name="add" />
              </button>
              <span class="of">of {{ max() }}</span>
            </div>
          </div>
        } @else {
          <ul class="items">
            @for (it of data.items; track it.copyKey + it.cardKey; let i = $index) {
              <li>
                @if (it.name) {
                  <!-- H-1212 (B3, second line because the row has a stepper): the name over its printing code. -->
                  <span class="item-label"><span>{{ it.name }}<span class="visually-hidden sr-zero">, </span></span><span class="item-code">{{ it.code }}</span></span>
                } @else {
                  <span class="item-label">{{ it.label }}</span>
                }
                <div class="stepper" role="group" [attr.aria-label]="'Copies of ' + it.label">
                  <button matIconButton type="button" aria-label="Fewer copies" [disabled]="counts()[i] <= 0" (click)="setItem(i, counts()[i] - 1)">
                    <app-icon name="remove" />
                  </button>
                  <span class="num">{{ counts()[i] }}</span>
                  <button matIconButton type="button" aria-label="More copies" [disabled]="counts()[i] >= it.max" (click)="setItem(i, counts()[i] + 1)">
                    <app-icon name="add" />
                  </button>
                </div>
              </li>
            }
          </ul>
        }
        <span class="visually-hidden" role="status" aria-live="polite">{{ status() }}</span>

        <fieldset class="to">
          <legend class="label">To</legend>
          <div role="radiogroup" aria-label="Move to" class="dests">
            @for (d of dests(); track d.key) {
              <label class="dest" [class.dest--off]="!!d.disabled">
                <input
                  type="radio"
                  name="move-to"
                  [value]="d.key"
                  [checked]="d.key === to()"
                  [attr.aria-disabled]="d.disabled ? 'true' : null"
                  [attr.aria-describedby]="d.disabled || d.note ? 'dest-note-' + $index : null"
                  (change)="pickTo(d, $any($event.target))"
                />
                <app-icon [name]="d.icon" class="dest-icon" />
                <!-- H-1212 (idea B B3): the reason or note on a muted second line under the name (no "·"). -->
                <span class="dest-text">
                  <span class="dest-name">{{ d.name }}@if (d.disabled || d.note) {<span class="visually-hidden sr-zero">, </span>}</span>
                  @if (d.disabled || d.note) {
                    <span class="dest-note" [id]="'dest-note-' + $index">
                      @if (d.disabled === 'Locked, complete') {
                        <app-icon name="lock" class="small" />
                      } @else if (d.note === 'not used for decks') {
                        <app-icon name="block" class="small" />
                      }
                      {{ d.disabled ?? d.note }}
                    </span>
                  }
                </span>
              </label>
            }
          </div>
        </fieldset>
      </div>
      <ng-container dialogActions>
        <button matButton type="button" (click)="ref.close()">Cancel</button>
        <button
          matButton="filled"
          type="button"
          [disabled]="!canMove()"
          disabledInteractive
          (click)="submit()"
        >
          {{ action() }}
        </button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .form {
      display: grid;
      gap: var(--space-3);
      padding-top: var(--space-1);
    }
    .row {
      display: grid;
      grid-template-columns: 5.5rem minmax(0, 1fr);
      align-items: center;
      gap: var(--space-2);
    }
    .label {
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .value {
      overflow-wrap: anywhere;
    }
    /* The page's Sort control (card-search-bar.scss .sort-select) at 44 px. */
    .select {
      display: flex;
      align-items: center;
      box-sizing: border-box;
      min-width: 0;
      max-width: 100%;
      height: 44px;
      padding: 0 var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
    }
    .stepper {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }
    .num {
      min-width: 2ch;
      text-align: center;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .of {
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
    .items {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--space-1);
    }
    .items li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }
    .item-label {
      overflow-wrap: anywhere;
    }
    .item-code {
      display: block;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
    /* H-1212 (idea B B3): name left, attribute muted and right-aligned; options, trigger and the fixed From value. */
    .opt-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: var(--space-3);
      width: 100%;
      min-width: 0;
    }
    /* H-1221: room for a name like "Generated Binder" at 390 px. */
    @media (max-width: 40rem) {
      .opt-row { gap: var(--space-2); }
    }
    .opt-name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .opt-attr {
      flex: none;
      color: var(--color-text-muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .to {
      margin: 0;
      padding: 0;
      border: 0;
    }
    .to legend {
      margin-bottom: var(--space-2);
    }
    .dests {
      display: grid;
    }
    .dest {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 44px;
      padding: 0 var(--space-1);
      border-radius: var(--radius-md);
      cursor: pointer;
      flex-wrap: wrap;
    }
    .dest:hover {
      background: var(--color-surface-raised);
    }
    .dest input {
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--color-accent);
    }
    .dest--off {
      cursor: default;
      color: var(--color-text-muted);
    }
    .dest--off:hover {
      background: none;
    }
    .dest-icon {
      font-size: 20px;
    }
    .dest-text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      padding-block: var(--space-1);
    }
    .dest-name {
      overflow-wrap: anywhere;
    }
    .dest-note {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
    .small {
      font-size: 14px;
    }
  `,
})
export class MoveDialog {
  protected readonly data = inject<MoveDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<MoveDialog, CopyMove[]>>(MatDialogRef);
  protected readonly multi = !!this.data.items?.length;
  protected readonly itemKey = itemKey;
  protected readonly copies = copiesText;

  protected readonly sourceIndex = signal(this.initialSource());
  protected readonly source = computed(() => this.data.sources[this.sourceIndex()] ?? null);
  protected readonly picks = computed(() => movePicks(this.source()));
  /** The picked option id (null = the opened tile's printing and kind). */
  protected readonly key = signal<string | null>(null);
  protected readonly count = signal(1);
  protected readonly counts = signal<number[]>(this.data.items?.map((i) => i.max) ?? []);
  protected readonly to = signal<string | null>(null);
  protected readonly status = signal('');

  /** COPY-108 (c): the stepper's maximum is the copies of the picked kind in From. */
  protected readonly fromCount = computed(() => this.current()?.count ?? 0);
  /** The picked (copy key, kind): the user's pick, else the opened tile's printing and kind, else its printing, else the first. */
  protected readonly current = computed((): MovePick | null => {
    const picks = this.picks();
    const k = this.key();
    const ck = this.data.copyKey ?? '';
    return (
      (k ? picks.find((p) => p.id === k) : undefined) ??
      picks.find((p) => p.id === pickId(ck, this.data.mark ?? 'n')) ??
      picks.find((p) => p.copyKey === ck) ??
      picks[0] ??
      null
    );
  });
  private readonly currentKey = computed(() => this.current()?.copyKey ?? null);
  protected readonly dests = computed(() => {
    const from = this.multi ? this.data.from : (this.source()?.place ?? null);
    const picks = this.multi
      ? (this.data.items ?? []).map((i) => ({ cardKey: i.cardKey, copyKey: i.copyKey }))
      : this.currentKey()
        ? [{ cardKey: this.data.cardKey, copyKey: this.currentKey()! }]
        : [];
    return this.data.destinations(from, picks);
  });
  private readonly dest = computed(() => this.dests().find((d) => d.key === this.to() && !d.disabled) ?? null);
  protected readonly max = computed(() => {
    const cap = this.dest()?.cap;
    return Math.max(1, cap != null ? Math.min(cap, this.fromCount()) : this.fromCount());
  });
  private readonly total$ = computed(() => (this.multi ? this.counts().reduce((s, n) => s + n, 0) : this.count()));
  protected readonly canMove = computed(() => !!this.dest() && this.total$() > 0);
  protected readonly title = computed(() =>
    this.multi ? `Move ${this.data.items!.length} ${this.data.items!.length === 1 ? 'card' : 'cards'}` : `Move ${this.data.cardName}`,
  );
  protected readonly action = computed(() => `Move ${copiesText(this.total$())}`);

  private initialSource(): number {
    const f = this.data.from;
    if (!f) return 0;
    const i = this.data.sources.findIndex((s) => refKey(s.place) === refKey(f));
    return Math.max(0, i);
  }

  protected total(s: MoveSource): number {
    return [...s.byKey.values()].reduce((t, n) => t + n, 0);
  }

  protected pickSource(i: number): void {
    this.sourceIndex.set(i);
    this.key.set(null);
    this.to.set(null);
    this.count.set(1);
  }

  /** "OGN-007a Alt art Foil" (COPY-108 (c): the printing label plus "Foil", "Promo" or "Promo foil"). */
  protected pickLabel(p: MovePick): string {
    const label = this.data.printingLabel(p.copyKey);
    return p.mark === 'n' ? label : `${label} ${MARK_WORD[p.mark]}`;
  }

  protected pickKey(k: string): void {
    this.key.set(k);
    this.to.set(null);
    this.count.set(1);
  }

  protected setCount(n: number): void {
    this.count.set(Math.max(1, Math.min(n, this.max())));
  }

  protected setItem(i: number, n: number): void {
    const max = this.data.items![i].max;
    this.counts.update((c) => c.map((v, j) => (j === i ? Math.max(0, Math.min(n, max)) : v)));
  }

  protected pickTo(d: MoveDestination, input: HTMLInputElement): void {
    if (d.disabled) {
      input.checked = false;
      const cur = this.to();
      const prev = cur ? input.closest('[role="radiogroup"]')?.querySelector<HTMLInputElement>(`input[value="${CSS.escape(cur)}"]`) : null;
      if (prev) prev.checked = true;
      this.status.set(`${d.name}: ${d.disabled}`);
      return;
    }
    this.to.set(d.key);
    if (!this.multi && d.cap != null && this.count() > Math.min(d.cap, this.fromCount())) {
      const n = Math.max(1, Math.min(d.cap, this.fromCount()));
      this.count.set(n);
      // Brief H-707 §8 (default, proposed).
      this.status.set(`Moving ${n.toLocaleString('en-US')} (all ${d.name} needs).`);
    }
  }

  protected submit(): void {
    const d = this.dest();
    if (!d || !this.canMove()) return;
    if (this.multi) {
      // RJ 2026-12-10: null From (Master, In decks): the page takes the copies from where they are (spreadMoves).
      const from: PlaceRef = this.data.from ?? { kind: 'none' };
      this.ref.close(
        this.data.items!
          .map((it, i): CopyMove => ({ cardKey: it.cardKey, copyKey: it.copyKey, ...(it.mark ? { mark: it.mark } : {}), count: this.counts()[i], from, to: d.place }))
          .filter((m) => m.count > 0),
      );
      return;
    }
    const src = this.source();
    const p = this.current();
    if (!src || !p) return;
    // COPY-108 (c): the move carries its kind when From holds marked copies of that printing (else every copy is unmarked).
    const mark = p.mark !== 'n' || markedCount(src.marks?.get(p.copyKey)) > 0 ? { mark: p.mark } : {};
    this.ref.close([{ cardKey: this.data.cardKey, copyKey: p.copyKey, ...mark, count: Math.min(this.count(), this.max()), from: src.place, to: d.place }]);
  }
}
