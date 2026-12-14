import { displayName } from '../../core/cards/display-names';
import {
  Component,
  ElementRef,
  Injector,
  afterEveryRender,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButton } from '@angular/material/button';
import { type ErrorStateMatcher, MatOptgroup, MatOption } from '@angular/material/core';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import type { CardKey } from '../storage/records';
import {
  DECK_REVIEW_TEXT,
  DECK_ZONE_ORDER,
  type DeckReview as Review,
  type DeckReviewState,
  type DeckZone,
  EMPTY_REVIEW_STATE,
  MAX_SOURCE_TEXT,
  MAX_SOURCE_URL,
  type PreparedDeck,
  type ZoneQuestion,
  deckSource,
  questionKey,
  reviewDeck,
} from './deck-import';
import { SECTION_LABELS } from './parse-card-list';
import { RULE_CHECK_WORDS } from '../deck-detail/detail-view';
import { NotCheckedList } from '../deck-detail/not-checked-list';

/** H-451: the review's one status region; the dialog's Save button is described by it. */
export const DECK_REVIEW_STATUS_ID = 'deck-review-status';

/** Review-step strings for Deck Import (H-253). SPEC-006 words only the ones in `DECK_REVIEW_TEXT`. */
export const DECK_REVIEW_WORDS = {
  /** H-450 (critique H-341 §4): the review's first heading, where focus lands after Continue. */
  check: 'Check the deck',
  name: 'Deck name',
  fix: 'Lines to fix',
  fixNote: 'Remove the line, or go Back.',
  remove: 'Remove line',
  removeLine: (line: number) => `Remove line ${line}`,
  sectionFor: (name: string) => `Section for ${name}`,
  /** H-451: a PICK_ZONE select names its card and line, so three questions never read as three "Section". */
  sectionForLine: (name: string, line: number) => `Section for ${name} (line ${line})`,
  /** H-451 (critique H-341 §4): an open question says so in text, not by its border colour only (WCAG 1.4.1). */
  needsAnswer: 'Needs an answer',
  /** H-451 (§4): the status line when nothing blocks Save. */
  ready: 'Ready to save.',
  /** H-451 (§4): heading of the warnings list (the Owned Cards review's "Check these:" without the colon). */
  checks: 'Check these',
  use: (name: string) => `Use ${name}`,
  legendNone: 'No Legend. Pick one.',
  legendMany: 'Pick the deck\'s Legend. The other Legend lines are left out.',
  championAsk: 'Pick the Chosen Champion.',
  /** H-452 (§4): DECK-034 (b) puts the other cards in the Main Deck ("Also in the Main Deck:" lists them). */
  championMany: 'Pick the Chosen Champion.',
  /** H-452 (§4): heading of the lines the champion slot sent to the Main Deck. */
  alsoMain: 'Also in the Main Deck:',
  zoneAsk: (line: number, name: string) => `Line ${line}: ${name}. Its card type isn't known, so pick its section.`,
  allMain: 'Put all in Main Deck',
  legend: 'Legend',
  champion: 'Chosen Champion',
  section: 'Section',
  leaveEmpty: 'Leave empty',
  fromList: 'From this list',
  otherCards: 'Other cards',
  /** H-452 (§4): the list also holds lines the user placed (critique finding 9). */
  inferred: 'Lines without a section',
  inferredNote: 'Placed by card type. Change if wrong.',
  /** H-452 (§4): the reason on a line the user placed. */
  pickedSection: 'You picked this section',
  moveTo: (zone: string) => `Move to ${zone}`,
  /** H-452 / H-1422 (I7): names the lines left out. `list` = "line 2 (Sorrel, Tide Reader), …". */
  removed: (n: number, list: string) => `${n} ${n === 1 ? 'line' : 'lines'} left out: ${list}.`,
  removedItem: (line: number, name: string) => `line ${line} (${name})`,
  source: 'Source (optional)',
  link: 'Link (optional)',
  /** EDIT-C7 (H-1422): the Rule check's toggle, as the deck editor's (DECK-117). */
  problems: 'Problems',
  notCheckedToggle: 'What was not checked',
} as const;

/**
 * SPEC-006 Deck Import review step (H-253), inside the shared import dialog: name (DECK-070), lines to fix
 * (DECK-041), zone questions (DECK-033…038), inferred zones (DECK-030), section warnings (DECK-022, DECK-023), token
 * and sideboard notices (DECK-026, DECK-037) and the source (DECK-071). The dialog reads `view()` for Save.
 */
@Component({
  selector: 'app-deck-review',
  imports: [NgTemplateOutlet, MatButton, MatFormField, MatLabel, MatError, MatInput, MatSelect, MatOption, MatOptgroup, Icon, MetaChip, NotCheckedList],
  template: `
    @let v = view();
    <h3 class="step-heading review-heading" tabindex="-1">{{ words.check }}</h3>
    <mat-form-field appearance="outline" class="name-field" subscriptSizing="dynamic">
      <mat-label>{{ words.name }}</mat-label>
      <input
        #nameInput
        matInput
        class="deck-name"
        maxlength="80"
        required
        [errorStateMatcher]="nameErrorState"
        [value]="v.name"
        (input)="onName($event)"
      />
      @if (v.nameError; as err) {
        <mat-error class="field-error">{{ err }}</mat-error>
      }
    </mat-form-field>

    <p class="sections zone-counts">
      @for (z of zones; track z) {
        @if (v.byZone[z]) {
          <span>{{ label(z) }} {{ v.byZone[z] }}</span>
        }
      }
    </p>

    <!-- H-451 (WCAG 4.1.3): one status region, always in the DOM, so "Ready to save." is announced too. -->
    <p class="blockers" role="status" [id]="statusId" [class.ready]="v.canSave">
      @if (v.canSave) {
        <span>{{ words.ready }}</span>
      } @else {
        @if (v.blockers.unresolvedLines) {
          <span>{{ text.needAttention(v.blockers.unresolvedLines) }}</span>
        }
        @if (v.blockers.openQuestions) {
          <span>{{ text.questions(v.blockers.openQuestions) }}</span>
        }
        @if (v.nameError; as err) {
          <span>{{ err }}</span>
        }
        @if (v.sourceError; as err) {
          <span>{{ err }}</span>
        }
      }
    </p>

    @if (v.attention.length) {
      <h3 class="step-heading fix-heading" tabindex="-1">{{ words.fix }}</h3>
      <ul class="issues attention">
        @for (l of v.attention; track l.id) {
          <li [attr.data-line]="l.id">
            <app-icon name="error" />
            <span class="grow">
              <strong>Line {{ l.line }}:</strong> {{ l.attention?.message }}
              <span class="line-actions">
                @for (c of l.choices; track c.cardKey) {
                  <button matButton="outlined" type="button" class="pick" (click)="pick(l.id, c.cardKey)">
                    {{ words.use(c.name) }}
                  </button>
                }
                <button
                  matButton
                  type="button"
                  class="remove"
                  [attr.aria-label]="words.removeLine(l.line)"
                  (click)="remove(l.id)"
                >
                  {{ words.remove }}
                </button>
              </span>
            </span>
          </li>
        }
      </ul>
      <p class="note">{{ words.fixNote }}</p>
    }

    @for (q of v.questions; track key(q)) {
      <!-- H-451: each question is a group named by its prompt; an open one says so in text. -->
      <div
        class="question"
        role="group"
        [class.open]="q.answer === null"
        [attr.data-q]="key(q)"
        [attr.aria-labelledby]="promptId(q)"
      >
        @if (q.answer === null) {
          <span class="needs-answer">{{ words.needsAnswer }}</span>
        }
        @switch (q.kind) {
          @case ('PICK_LEGEND') {
            <p [id]="promptId(q)">{{ legendPrompt(q) }}</p>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ words.legend }}</mat-label>
              <mat-select
                class="pick-legend"
                [value]="q.answer"
                [aria-describedby]="promptId(q)"
                (selectionChange)="answerLegend($event.value)"
              >
                @for (c of q.candidates.length ? q.candidates : prepared().legends; track c.cardKey) {
                  <mat-option [value]="c.cardKey">{{ c.name }}</mat-option>
                }
                <mat-option value="empty">{{ words.leaveEmpty }}</mat-option>
              </mat-select>
            </mat-form-field>
          }
          @case ('PICK_CHAMPION') {
            <p [id]="promptId(q)">{{ championPrompt(q) }}</p>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ words.champion }}</mat-label>
              <mat-select
                class="pick-champion"
                [value]="q.answer"
                [aria-describedby]="promptId(q)"
                (selectionChange)="answerChampion($event.value)"
              >
                @if (q.candidates.length && withCatalog(q)) {
                  <mat-optgroup [label]="words.fromList">
                    @for (c of q.candidates; track c.cardKey) {
                      <mat-option [value]="c.cardKey">{{ c.name }}</mat-option>
                    }
                  </mat-optgroup>
                  <mat-optgroup [label]="words.otherCards">
                    @for (c of otherChampions(q); track c.cardKey) {
                      <mat-option [value]="c.cardKey">{{ c.name }}</mat-option>
                    }
                  </mat-optgroup>
                } @else {
                  @for (c of q.candidates.length ? q.candidates : prepared().champions; track c.cardKey) {
                    <mat-option [value]="c.cardKey">{{ c.name }}</mat-option>
                  }
                }
                <mat-option value="empty">{{ words.leaveEmpty }}</mat-option>
              </mat-select>
            </mat-form-field>
            @if (q.answer !== null && !withCatalog(q) && movedToMain().length) {
              <ng-container [ngTemplateOutlet]="alsoMain" />
            }
          }
          @case ('PICK_ZONE') {
            <p [id]="promptId(q)">{{ words.zoneAsk(lineNo(q.lineIds[0]), lineName(q.lineIds[0])) }}</p>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ words.section }}</mat-label>
              <mat-select
                class="pick-zone"
                [value]="q.answer"
                [aria-label]="words.sectionForLine(lineName(q.lineIds[0]), lineNo(q.lineIds[0]))"
                [aria-describedby]="promptId(q)"
                (selectionChange)="answerZone(q, $event.value)"
              >
                @for (z of zones; track z) {
                  <mat-option [value]="z">{{ label(z) }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }
        }
      </div>
    }
    @if (openZoneQuestions()) {
      <button matButton="outlined" type="button" class="all-main" (click)="allMain()">{{ words.allMain }}</button>
    }
    <!-- H-452: extra copies of a single Chosen Champion (DECK-027) have no question to sit under. -->
    @if (movedToMain().length && !sectionChampionQuestion()) {
      <div class="also-main-block"><ng-container [ngTemplateOutlet]="alsoMain" /></div>
    }
    <ng-template #alsoMain>
      <p class="also-main-heading" [id]="alsoMainId">{{ words.alsoMain }}</p>
      <ul class="moved" [attr.aria-labelledby]="alsoMainId">
        @for (l of movedToMain(); track l.id) {
          <li>
            <span class="qty">{{ l.movedToMain }}</span> {{ l.name }}
            <span class="reason">{{ l.zoneReason }}</span>
          </li>
        }
      </ul>
    </ng-template>

    @if (mismatches().length || otherIssues().length || v.notes.length) {
      <h3 class="step-heading checks-heading">{{ words.checks }}</h3>
      <ul class="issues checks">
        @for (l of mismatches(); track l.id) {
          <li class="warn">
            <app-icon name="warning" />
            <span class="grow">
              <strong>Line {{ l.line }}:</strong> {{ l.mismatch!.message }}
              <span class="line-actions">
                <button
                  matButton="outlined"
                  type="button"
                  class="move"
                  [attr.data-line]="l.id"
                  (click)="move(l.id, l.mismatch!.moveTo)"
                >
                  {{ words.moveTo(label(l.mismatch!.moveTo)) }}
                </button>
              </span>
            </span>
          </li>
        }
        @for (i of otherIssues(); track $index) {
          <li [class.warn]="i.severity === 'warning'" [class.info]="i.severity === 'info'">
            <app-icon name="warning" />
            <span>
              @if (i.line) {
                <strong>Line {{ i.line }}:</strong>
              }
              {{ i.message }}
            </span>
          </li>
        }
        @for (n of v.notes; track n.id) {
          <li class="warn">
            <app-icon name="warning" />
            <span class="grow">
              <strong>Line {{ n.line }}:</strong> {{ n.message }}
              <!-- H-452: the code's card was used over the typed name; it can be left out like a line to fix. -->
              @if (n.removable) {
                <span class="line-actions">
                  <button
                    matButton
                    type="button"
                    class="remove remove-used"
                    [attr.data-line]="n.id"
                    [attr.aria-label]="words.removeLine(n.line)"
                    (click)="removeUsed(n.id)"
                  >
                    {{ words.remove }}
                  </button>
                </span>
              }
            </span>
          </li>
        }
      </ul>
    }
    @if (v.removedLines.length) {
      <p class="note removed-note">{{ removedText() }}</p>
    }

    <!-- DECK-050…056 (H-344): SPEC-002 legality as of today, shown with the OWN-117 Rule check words; never blocks Save. -->
    @if (v.legality; as lg) {
      <section class="legality-check" [attr.aria-labelledby]="legalityId">
        <h3 class="step-heading" [id]="legalityId">{{ ruleWords.title }}</h3>
        <p class="verdict" [class]="'verdict legality--' + lg.verdict">
          <app-icon [name]="lg.verdict === 'legal' ? 'check_circle' : lg.verdict === 'illegal' ? 'block' : 'help'" />{{ lg.label }}
        </p>
        <!-- EDIT-C7 (H-1422, RJ 2026-12-13): the details sit behind one closed toggle, as in the deck editor (DECK-117). -->
        @if (lg.unresolved || lg.failed.length || lg.notChecked.length || lg.banned.length) {
          <button
            type="button"
            class="text-button legality-toggle"
            aria-controls="deck-review-problems"
            [attr.aria-expanded]="problemsOpen()"
            (click)="problemsOpen.set(!problemsOpen())"
          >
            <span>{{ lg.failed.length || lg.banned.length ? words.problems : words.notCheckedToggle }}</span>
            <app-icon [name]="problemsOpen() ? 'expand_more' : 'chevron_right'" />
          </button>
        }
        @if (problemsOpen()) {
          <div id="deck-review-problems" class="legality-details">
            @if (lg.unresolved; as u) {
              <p class="note unresolved-note">{{ u }}</p>
            }
            @if (lg.failed.length) {
              <h4 class="legality-sub">{{ ruleWords.failed }}</h4>
              <ul class="legality-list failed">
                @for (f of lg.failed; track $index) {
                  <li>{{ f }}</li>
                }
              </ul>
            }
            @if (lg.notChecked.length) {
              <h4 class="legality-sub">{{ ruleWords.notChecked }}</h4>
              <!-- Editor finding 8 (H-1422): the same list style as "Rules not met" (the component styles its own list). -->
              <app-not-checked-list listClass="legality-list not-checked" [items]="lg.notCheckedItems" />
            }
            @if (lg.banned.length) {
              <h4 class="legality-sub">{{ ruleWords.banned }}</h4>
              <ul class="legality-list banned">
                @for (b of lg.banned; track $index) {
                  <!-- OWN-170 B3 + B2 (H-1212): the card, then its zone on a muted second line with the wave as a chip. -->
                  <li [class.upcoming]="b.upcoming">{{ b.text }}<span class="ban-meta chip-row"><span class="visually-hidden sr-comma">{{ ', ' }}</span><span class="muted">{{ b.zone }}</span>@if (b.waveName) {<app-meta-chip [text]="b.waveName" />}</span></li>
                }
              </ul>
            }
          </div>
        }
      </section>
    }

    @if (inferred().length) {
      <h3 class="step-heading">{{ words.inferred }}</h3>
      <p class="note">{{ words.inferredNote }}</p>
      <ul class="inferred">
        @for (l of inferred(); track l.id) {
          <li>
            <span class="grow">
              <span class="qty">{{ l.qty }}</span> {{ l.name }}
              <span class="reason">{{ l.zoneMethod === 'user' ? words.pickedSection : l.zoneReason }}</span>
            </span>
            <mat-form-field appearance="outline" subscriptSizing="dynamic" class="zone-field">
              <mat-label>{{ words.section }}</mat-label>
              <mat-select
                [value]="l.zone"
                [aria-label]="words.sectionFor(l.name)"
                (selectionChange)="setZone(l.id, $event.value)"
              >
                @for (z of zones; track z) {
                  <mat-option [value]="z">{{ label(z) }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </li>
        }
      </ul>
    }

    <div class="source">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ words.source }}</mat-label>
        <input
          matInput
          class="source-text"
          [attr.maxlength]="maxText"
          [value]="state().sourceText"
          [aria-describedby]="v.sourceError ? sourceErrorId : ''"
          (input)="onSource($event, 'sourceText')"
        />
      </mat-form-field>
      @if (v.sourceError; as err) {
        <!-- Announced by the status line; linked to the Source field. -->
        <p class="error" [id]="sourceErrorId"><app-icon name="error" />{{ err }}</p>
      }
      <div>
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="link-field">
          <mat-label>{{ words.link }}</mat-label>
          <input
            matInput
            class="source-url"
            type="url"
            [attr.maxlength]="maxUrl"
            [value]="state().sourceUrl"
            [aria-describedby]="linkWarning() ? linkWarningId : ''"
            (input)="onSource($event, 'sourceUrl')"
            (blur)="checkLink()"
          />
        </mat-form-field>
        <!-- H-451 (WCAG 3.3.1): SOURCE_URL_INVALID under Link, checked on blur, not on every keystroke. -->
        @if (linkWarning(); as warn) {
          <p class="field-warn" [id]="linkWarningId"><app-icon name="warning" />{{ warn }}</p>
        }
      </div>
    </div>
  `,
  styleUrl: './import-dialog.scss',
  // H-1422: the review's own additions (the shared stylesheet is the import dialog's).
  styles: `
    /* EDIT-C7: the Rule check toggle, as the deck editor's Problems toggle. */
    .legality-toggle {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      min-height: 44px;
      padding: 0;
      border: 0;
      background: none;
      color: var(--color-accent-text);
      font: inherit;
      font-size: var(--font-size-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .legality-toggle:hover {
      text-decoration: underline;
    }
    /* Editor finding 8: the not-checked list reads at the "Rules not met" list's size. */
    app-not-checked-list {
      display: block;
      font-size: var(--font-size-sm);
    }
  `,
})
export class DeckReview {
  readonly prepared = input.required<PreparedDeck>();
  /** The user's local date for the DECK-070 fallback name; a function so tests can pin it. */
  readonly today = input<() => Date>(() => new Date());
  /** DECK-100: the answers kept from the review the user left with Back (`carryReviewAnswers`); empty the first time. */
  readonly initialState = input<DeckReviewState>(EMPTY_REVIEW_STATE);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly words = DECK_REVIEW_WORDS;
  protected readonly ruleWords = RULE_CHECK_WORDS;
  protected readonly legalityId = 'deck-review-legality';
  protected readonly text = DECK_REVIEW_TEXT;
  protected readonly zones = DECK_ZONE_ORDER;
  protected readonly maxText = MAX_SOURCE_TEXT;
  protected readonly maxUrl = MAX_SOURCE_URL;

  protected readonly state = linkedSignal<DeckReviewState>(() => this.initialState());
  readonly view = computed<Review>(() => reviewDeck(this.prepared(), this.state(), this.today()()));

  protected readonly mismatches = computed(() => this.view().lines.filter((l) => l.mismatch));
  /** Mismatches have their own rows; SOURCE_URL_INVALID shows under the Link field (H-451). */
  protected readonly otherIssues = computed(() =>
    this.view().issues.filter((i) => i.code !== 'ZONE_CATEGORY_MISMATCH' && i.code !== 'SOURCE_URL_INVALID'),
  );

  /** H-451: ids the dialog's Save button and the fields point at (one review is open at a time). */
  readonly statusId = DECK_REVIEW_STATUS_ID;
  protected readonly sourceErrorId = 'deck-review-source-error';
  protected readonly linkWarningId = 'deck-review-link-warning';
  /** EDIT-C7: the Rule check details, closed when the review opens (never stored). */
  protected readonly problemsOpen = signal(false);
  /** The Link value as of the last blur; the warning is only for that value (typing hides it until the next blur). */
  private readonly checkedUrl = signal<string | null>(null);
  protected readonly linkWarning = computed(() => {
    const url = this.state().sourceUrl;
    if (this.checkedUrl() !== url) return null;
    return deckSource('', url).urlInvalid ? DECK_REVIEW_TEXT.sourceUrlInvalid : null;
  });

  /** H-451 (WCAG 3.3.1): the name field shows Material's error state while the name is empty. */
  protected readonly nameErrorState: ErrorStateMatcher = { isErrorState: () => this.view().nameError !== null };
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly nameMatInput = viewChild('nameInput', { read: MatInput });
  /** DECK-030: every line placed without a section label (by card type, or by the user's change), changeable. */
  protected readonly inferred = computed(() =>
    this.view().lines.filter(
      (l) => l.zone !== null && (l.zoneMethod === 'inferred' || (l.zoneMethod === 'user' && !this.prepared().lines[l.id]?.section)),
    ),
  );
  protected readonly openZoneQuestions = computed(
    () => this.view().questions.filter((q) => q.kind === 'PICK_ZONE' && q.answer === null).length,
  );

  constructor() {
    // H-451 (WCAG 3.3.1): Material leaves `aria-invalid` off an empty required field; the review's accept check wants
    // the empty name announced as invalid, so it is set after each render (Material doesn't rewrite it while empty).
    afterEveryRender({
      write: () => {
        const el = this.nameInput()?.nativeElement;
        if (el && this.view().nameError && el.getAttribute('aria-invalid') !== 'true') el.setAttribute('aria-invalid', 'true');
      },
    });
  }

  /** H-452: lines the Chosen Champion slot sent to the Main Deck (DECK-027, DECK-034 b), with their reasons. */
  protected readonly movedToMain = computed(() => this.view().lines.filter((l) => l.movedToMain > 0));
  /** H-452: the `Champion:`-section PICK_CHAMPION, under whose select the moved lines are listed once answered. */
  protected readonly sectionChampionQuestion = computed(() =>
    this.view().questions.some((q) => q.kind === 'PICK_CHAMPION' && !this.withCatalog(q)),
  );
  protected readonly alsoMainId = 'deck-review-also-main';
  /** H-452 (§4): the left-out note names its lines. */
  protected readonly removedText = computed(() => {
    const left = this.view().removedLines;
    return this.words.removed(left.length, left.map((l) => this.words.removedItem(l.line, l.name)).join(', '));
  });

  /** DECK-033 / DECK-036. A Legend line in Lines to fix holds the question with no prompt of its own (DECK-104). */
  protected legendPrompt(q: ZoneQuestion): string {
    return q.kind !== 'PICK_ZONE' && q.candidates.length ? this.words.legendMany : this.words.legendNone;
  }

  /** H-452: Remove line on a code-used warning. Focus moves to the next such Remove line, else "Check the deck". */
  protected removeUsed(id: number): void {
    const ids = this.view().notes.filter((n) => n.removable).map((n) => n.id);
    const next = ids.slice(ids.indexOf(id) + 1).map((n) => `button.remove-used[data-line="${n}"]`);
    this.state.update((s) => ({ ...s, removed: new Set([...s.removed, id]) }));
    this.focusFirst(next);
  }

  /** H-451: the prompt's id, which names the question's group and describes its select. */
  protected promptId(q: ZoneQuestion): string {
    return `deck-q-${q.kind}-${q.lineIds[0] ?? 'none'}`;
  }

  /** H-451 (WCAG 3.3.1): the Link warning is checked when the field loses focus, not per keystroke. */
  protected checkLink(): void {
    this.checkedUrl.set(this.state().sourceUrl);
  }

  /**
   * H-451: Save pressed while blocked moves focus to the first open item: a line to fix, else an open question's
   * select, else the name field, else the Source field.
   */
  focusFirstOpen(): void {
    const v = this.view();
    const targets: string[] = [];
    if (v.attention.length) targets.push('ul.attention li button');
    if (v.blockers.openQuestions) targets.push('.question.open mat-select');
    if (v.nameError) targets.push('input.deck-name');
    if (v.sourceError) targets.push('input.source-text');
    this.focusFirst(targets);
  }

  /** H-453 (critique finding 16): the review calls the `champion` zone "Chosen Champion" (display only; the parser's
   * section label stays "Champion"). */
  protected label(z: DeckZone): string {
    return z === 'champion' ? this.words.champion : SECTION_LABELS[z];
  }

  protected lineNo(id: number): number {
    return this.prepared().lines[id]?.line ?? 0;
  }

  protected lineName(id: number): string {
    const l = this.prepared().lines[id];
    return l?.card ? displayName(l.card) : (l?.raw ?? '');
  }

  /** Unsectioned candidates also offer the catalog (DECK-034); a `Champion:` section picks among its lines only. */
  protected withCatalog(q: ZoneQuestion): boolean {
    return q.kind === 'PICK_CHAMPION' && !this.prepared().sections.has('champion');
  }

  protected otherChampions(q: ZoneQuestion): PreparedDeck['champions'] {
    const listed = new Set(q.kind === 'PICK_ZONE' ? [] : q.candidates.map((c) => c.cardKey));
    return this.prepared().champions.filter((c) => !listed.has(c.cardKey));
  }

  protected championPrompt(q: ZoneQuestion): string {
    return this.withCatalog(q) ? this.words.championAsk : this.words.championMany;
  }

  /** DECK-070: once the user types, the name never follows the Legend again. */
  protected onName(event: Event): void {
    const typedName = (event.target as HTMLInputElement).value;
    this.state.update((s) => ({ ...s, typedName }));
    // No form control here, so Material doesn't re-check the error state by itself (H-451).
    this.nameMatInput()?.updateErrorState();
  }

  protected onSource(event: Event, field: 'sourceText' | 'sourceUrl'): void {
    const value = (event.target as HTMLInputElement).value;
    this.state.update((s) => ({ ...s, [field]: value }));
  }

  /** DECK-041 / DECK-042. H-450: focus moves to the next line's Remove line, else "Lines to fix", else the top. */
  protected remove(id: number): void {
    const next = this.fixLinesAfter(id).map((n) => `ul.attention li[data-line="${n}"] button.remove`);
    this.state.update((s) => ({ ...s, removed: new Set([...s.removed, id]) }));
    this.focusFirst([...next, '.fix-heading']);
  }

  /** DECK-015: pick the code's card or the named card. H-450: the resolved line leaves the list, as with remove. */
  protected pick(id: number, cardKey: CardKey): void {
    const next = this.fixLinesAfter(id).map((n) => `ul.attention li[data-line="${n}"] button`);
    this.state.update((s) => ({ ...s, picks: new Map([...s.picks, [id, cardKey]]) }));
    this.focusFirst([...next, '.fix-heading']);
  }

  /** DECK-030 changing an inferred zone (the line stays in its list, so its select keeps focus). */
  protected setZone(id: number, zone: DeckZone): void {
    this.state.update((s) => ({ ...s, zones: new Map([...s.zones, [id, zone]]) }));
  }

  /** DECK-023 "Move to". H-450: focus moves to the next line's Move to, else "Check the deck". */
  protected move(id: number, zone: DeckZone): void {
    const ids = this.mismatches().map((l) => l.id);
    const next = ids.slice(ids.indexOf(id) + 1).map((n) => `button.move[data-line="${n}"]`);
    this.setZone(id, zone);
    this.focusFirst(next);
  }

  /** DECK-035 PICK_ZONE. H-450: the answered question leaves the list; focus moves to the next question's select. */
  protected answerZone(q: ZoneQuestion, zone: DeckZone): void {
    const next = this.questionsAfter(q);
    this.setZone(q.lineIds[0], zone);
    this.focusFirst(next);
  }

  /** DECK-035: one explicit action answers every open PICK_ZONE with `main`. H-450: focus the next open question. */
  protected allMain(): void {
    const questions = this.view().questions;
    const open = questions.filter((q) => q.kind === 'PICK_ZONE' && q.answer === null);
    const after = open.length ? this.questionsAfter(open[0]) : [];
    this.state.update((s) => ({
      ...s,
      zones: new Map([...s.zones, ...open.map((q) => [q.lineIds[0], 'main'] as const)]),
    }));
    this.focusFirst(after);
  }

  /** DECK-100: the user's answers as they stand, read by the dialog when the user presses Back. */
  answers(): DeckReviewState {
    return this.state();
  }

  /** H-450: the review's first heading, focused after Continue (and the last fallback of every focus move). */
  focusStart(): void {
    this.focusFirst([]);
  }

  protected key(q: ZoneQuestion): string {
    return questionKey(q);
  }

  private fixLinesAfter(id: number): number[] {
    const ids = this.view().attention.map((l) => l.id);
    return ids.slice(ids.indexOf(id) + 1);
  }

  private questionsAfter(q: ZoneQuestion): string[] {
    const keys = this.view().questions.map(questionKey);
    return keys.slice(keys.indexOf(questionKey(q)) + 1).map((k) => `[data-q="${k}"] mat-select`);
  }

  /**
   * H-450 (WCAG 2.4.3): once the change has rendered, focus the first target that still exists, else "Check the
   * deck", so focus is never left on `<body>` when the control the user pressed goes away.
   */
  private focusFirst(selectors: readonly string[]): void {
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        const target = [...selectors, '.review-heading']
          .map((s) => root.querySelector<HTMLElement>(s))
          .find((el) => el !== null);
        target?.focus();
      },
      { injector: this.injector },
    );
  }

  protected answerLegend(value: CardKey | 'empty'): void {
    this.state.update((s) => ({ ...s, legend: value }));
  }

  protected answerChampion(value: CardKey | 'empty'): void {
    this.state.update((s) => ({ ...s, champion: value }));
  }
}
