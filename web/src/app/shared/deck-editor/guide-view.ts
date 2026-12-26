import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, Injector, OnInit, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { displayName } from '../../core/cards/display-names';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { KEYWORD_FILLS } from '../card-text/keyword-colors';
import { PriceAttribution } from '../prices/card-price';
import { type CardFilters, type CardSearchInput, type SearchItem, buildGroups, cardCountLine, catalogItems, hasFilters, matchItems } from '../search/card-search';
import { stuckUnderHeader } from '../search/sticky-bar';
import { PageFab } from '../page-fab';
import { EDITOR_TEXT, copiesInDeck, entryOf } from './editor-draft';
import { EDITOR_LEGALITY_TEXT } from './editor-legality';
import { sortEditorItems } from './editor-sort';
import {
  GUIDE_STEPS,
  GUIDE_TEXT,
  type CardStep,
  type GuideStep,
  addBlock,
  firstUnfinishedStep,
  fitsZone,
  missingOf,
  runesLine,
  stepCount,
  stepOpen,
} from './guided-deck';
import { GuideActions, shownName } from './guide-actions';
import type { GuideCardView, GuideFact } from './guide-card';
import { GUIDE_STATUS_ID, GuideCards, type GuideCardsContext, type GuideHeading, type GuideStatus } from './guide-cards';
import { GuideChain, type GuideChainStep } from './guide-chain';
import { GuideDeckList, openGuideDeck } from './guide-deck-list';
import type { GuideHost } from './guide-host';
import { GuideReview } from './guide-review';

const CARD_STEPS = GUIDE_STEPS.filter((s): s is CardStep => s !== 'review');
/** The short names of the chain; everywhere else a step has its zone's usual name. */
const STEP_NAME: Readonly<Record<GuideStep, string>> = {
  legend: 'Legend',
  champion: 'Champion',
  main: 'Main Deck',
  battlefields: 'Battlefields',
  sideboard: 'Sideboard',
  review: 'Review',
};
/** SEARCH-074 (b): the filter groups of a step; `null` = the editor's, without Owned and Ban status. */
const STEP_GROUPS: Readonly<Record<CardStep, readonly string[] | null>> = { legend: ['domain', 'set'], champion: [], main: null, battlefields: ['set'], sideboard: null };
const LEFT_OUT: readonly string[] = ['owned', 'ban'];
/** DECK-160 (b). */
const NONE_OWNED: Readonly<Record<CardStep, string>> = {
  legend: "You don't own any legends yet. Showing all.",
  champion: '',
  main: "You don't own any cards for this step yet. Showing all.",
  battlefields: "You don't own any battlefields yet. Showing all.",
  sideboard: "You don't own any cards for this step yet. Showing all.",
};

/** DECK-169 (c): too low for a card, its panel and Next one above the other; guide-cards.scss has the same height. */
const LOW = '(max-height: 36rem)';

const nameOf = (step: GuideStep) => (step === 'review' ? STEP_NAME.review : ZONE_LABEL[step]);

/**
 * `app-guide` (SPEC-006 P2 DECK-151 to DECK-172, SPEC-014 SEARCH-074; Brief H-1829 "Second look (A)"): the guided New
 * deck: the chain of six steps, the step itself (`app-guide-cards` or `app-guide-review`) and the deck so far. The deck
 * editor page is its host: the draft, Save, the leave guard and the name line (projected here, so it can stand above
 * the deck list on a desktop) are there and shared with the full editor.
 */
@Component({
  selector: 'app-guide',
  imports: [GuideCards, GuideChain, GuideDeckList, GuideReview, PageFab, PriceAttribution],
  templateUrl: './guide-view.html',
  styleUrl: './guide-view.scss',
  host: { '[style.--tag-green]': 'tagGreen', '(focusin)': 'typing.set(isSearch($event.target))', '(focusout)': 'typing.set(false)' },
})
export class GuideView implements OnInit {
  readonly host = input.required<GuideHost>();

  private readonly dialog = inject(MatDialog);
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');

  protected actions!: GuideActions;
  protected readonly text = GUIDE_TEXT;
  protected readonly noCatalog = EDITOR_TEXT.noCatalog;
  protected readonly noRules = EDITOR_LEGALITY_TEXT.notLoaded;
  protected readonly statusId = GUIDE_STATUS_ID;
  /** The keyword tags' green, in both themes; the count tag (COLL-125) has the same. */
  protected readonly tagGreen = KEYWORD_FILLS.timing;
  /** The chain is stuck under the app header. */
  protected readonly stuck = stuckUnderHeader(this.sentinel);
  /** The way the last step change went, for the step's slide; null = none yet. */
  protected readonly turn = signal<'next' | 'back' | null>(null);

  protected readonly step = computed(() => this.host().step());
  protected readonly cardStep = computed(() => {
    const s = this.step();
    return s === 'review' ? null : s;
  });
  protected readonly ready = computed(() => this.host().rules() !== null);

  // ---------------------------------------------------------------- the chain and the tools row (DECK-154)

  protected readonly steps = computed((): GuideChainStep<GuideStep>[] => {
    const h = this.host();
    const g = h.rules();
    const d = h.draft();
    const at = GUIDE_STEPS.indexOf(h.step());
    const ready = this.complete();
    return GUIDE_STEPS.map((id, i) => {
      const n = g && id !== 'review' ? stepCount(g, d, id) : null;
      // An empty Sideboard is optional: it gets its check once the steps before it are complete, but stays "Next" right after Battlefields.
      const done = !!n?.complete && (n.count > 0 || (firstUnfinishedStep(g!, d) === 'review' && i !== at + 1));
      const state = !n ? '' : id === 'sideboard' && n.count === 0 ? ', optional' : done && id !== 'sideboard' ? ', complete' : `, ${n.count} of ${n.target}`;
      const off = !g || !stepOpen(id, d);
      const current = i === at;
      const look = off ? 'off' : current ? 'current' : done ? 'done' : ready && i === at + 1 ? 'next' : 'todo';
      return { id, number: i + 1, name: STEP_NAME[id], done, off, current, look, label: `Step ${i + 1}, ${nameOf(id)}${state}` };
    });
  });

  protected readonly heading = computed((): GuideHeading => {
    const h = this.host();
    const g = h.rules();
    const d = h.draft();
    const step = this.step();
    const title = nameOf(step);
    if (!g || step === 'review') return { title, value: null, note: null, plain: false };
    if (step === 'legend' || step === 'champion') {
      const e = d[step];
      return { title, value: e ? shownName(h.catalog()?.cards[e.cardKey], e.name) : GUIDE_TEXT.choose[step], note: null, plain: !e };
    }
    const n = stepCount(g, d, step);
    return { title, value: `${n.count} of ${n.target}`, note: n.count >= n.target ? 'Full' : step === 'sideboard' ? 'Optional' : null, plain: false };
  });

  /** The one line under the tools row; the first that applies (DECK-154). */
  protected readonly status = computed((): GuideStatus | null => {
    const h = this.host();
    const g = h.rules();
    const d = h.draft();
    const step = this.cardStep();
    const say = (text: string | null) => (text ? { text, startOver: false } : null);
    if (h.kept()) return { text: GUIDE_TEXT.kept, startOver: true };
    if (!g || !step) return null;
    const { all, mine } = this.sources[step];
    if (step !== 'champion' && mine()?.length === 0 && all().length > 0) return say(NONE_OWNED[step]);
    if (!d.legend) return null;
    if (step === 'legend' || step === 'champion') {
      const runes = runesLine(g, d);
      return say(runes && `Runes added: ${runes}`);
    }
    return say(step === 'main' && !d.champion ? GUIDE_TEXT.championSpot : null);
  });

  // ---------------------------------------------------------------- cards of a step (DECK-156, DECK-160, SEARCH-074)

  private readonly legendKey = computed(() => this.host().draft().legend?.cardKey ?? null);
  private readonly items = computed(() => {
    const cat = this.host().catalog();
    return cat ? catalogItems(cat, 'deck-editor') : [];
  });

  private readonly sources = Object.fromEntries(CARD_STEPS.map((s) => [s, this.source(s)])) as Record<CardStep, ReturnType<GuideView['source']>>;
  protected readonly contexts = Object.fromEntries(CARD_STEPS.map((s) => [s, this.context(s)])) as Record<CardStep, GuideCardsContext>;

  /** The step's cards: all that fit, the user's own, and which of the two show. */
  private source(step: CardStep) {
    const all = computed((): readonly SearchItem[] => {
      const g = this.host().rules();
      const legend = step === 'legend' ? null : this.legendKey();
      return g ? this.items().filter((i) => fitsZone(g, i.id, step, legend)) : [];
    });
    const mine = computed(() => {
      const own = this.host().ownership();
      return own ? all().filter((i) => own.owned(i.id) > 0) : null;
    });
    const scope = computed((): 'mine' | 'all' => (step === 'champion' || !mine()?.length ? 'all' : this.host().queries.scope()));
    const shown = computed(() => (scope() === 'mine' ? (mine() ?? []) : all()));
    const input = computed((): CardSearchInput | null => {
      const h = this.host();
      const cat = h.catalog();
      const t = h.tags();
      return cat && { host: 'deck-editor', items: all(), sets: cat.sets, banStatus: null, tags: t.tags, ...(t.ownedTargets && { ownedTargets: t.ownedTargets }) };
    });
    const groups = computed(() => {
      const i = input();
      const ids = STEP_GROUPS[step];
      return i ? buildGroups(i).filter((g) => g.options.length > 1 && !LEFT_OUT.includes(g.id) && (!ids || ids.includes(g.id))) : [];
    });
    return { all, mine, scope, shown, input, groups };
  }

  private context(step: CardStep): GuideCardsContext {
    const src = this.sources[step];
    const q = computed(() => this.host().queries.steps[step]);
    const match = (items: readonly SearchItem[], filters: CardFilters) => {
      const i = src.input();
      return i ? matchItems({ ...i, items }, src.groups(), { ...filters, text: q().text() }) : [];
    };
    const matched = computed(() => {
      const cat = this.host().catalog();
      if (!cat) return [];
      const ids = new Set(match(src.shown(), q().filters()));
      const sorted = sortEditorItems(
        src.shown().filter((i) => ids.has(i.id)),
        cat,
        q().sort(),
      );
      if (step !== 'champion') return sorted;
      const mine = new Set((src.mine() ?? []).map((i) => i.id)); // DECK-157: the user's own first
      return [...sorted.filter((i) => mine.has(i.id)), ...sorted.filter((i) => !mine.has(i.id))];
    });
    const cards = computed(() => matched().map((i) => this.card(step, i)));
    return {
      step,
      label: `Cards for ${ZONE_LABEL[step]}`,
      // Signals of the step's own query (DECK-165 (e)); read through, since the host is an input.
      get text() {
        return q().text;
      },
      get filters() {
        return q().filters;
      },
      get sort() {
        return q().sort;
      },
      groups: src.groups,
      countMatches: computed(() => {
        const items = src.shown();
        return (f: CardFilters) => match(items, f).length;
      }),
      cards,
      countText: computed(() => cardCountLine(cards().length, src.shown().length, hasFilters(q().filters()) || q().text().trim() !== '')),
      phone: computed(() => this.host().phone()),
      mine: computed(() => {
        const own = step === 'champion' ? null : src.mine();
        return own && { on: src.scope() === 'mine', off: own.length === 0 };
      }),
      allWouldMatch: computed(() => src.scope() === 'mine' && match(src.all(), q().filters()).length > 0),
      setMine: (on) => this.host().queries.scope.set(on ? 'mine' : 'all'),
      press: (c) => this.press(step, c),
      inc: (k) => this.actions.inc(step, k),
      dec: (k) => this.actions.dec(step, k),
      details: (k) => void this.actions.details(k),
      firstPanel: () => {
        const queries = this.host().queries;
        const first = !queries.panelShown;
        queries.panelShown = true;
        return first;
      },
    };
  }

  private card(step: CardStep, { card, id }: SearchItem): GuideCardView {
    const h = this.host();
    const g = h.rules()!;
    const d = h.draft();
    const own = h.ownership();
    const name = displayName(card);
    const zone = ZONE_LABEL[step];
    const mode = step === 'legend' || step === 'champion' ? 'choose' : step === 'battlefields' ? 'toggle' : 'count';
    const here = entryOf(d, step, id)?.qty ?? 0;
    const on = mode !== 'count' && here > 0;
    const count = mode === 'count' ? here : 0;
    const inDeck = copiesInDeck(d, id);
    const owned = own?.owned(id) ?? 0;
    const missing = own ? missingOf(inDeck, own.free(id)) : 0;
    const ownText = owned > 0 ? `Own ${owned}` : 'Not owned';

    const facts: GuideFact[] = [];
    if (missing > 0) facts.push({ text: GUIDE_TEXT.missing(missing), kind: 'missing' });
    if (mode === 'count') {
      const other = step === 'main' ? 'sideboard' : 'main';
      const there = entryOf(d, other, id)?.qty ?? 0;
      if (there > 0) facts.push({ text: `${there} in ${ZONE_LABEL[other]}`, kind: 'place' });
      if (d.champion?.cardKey === id) facts.push({ text: 'Champion', kind: 'place' });
    }
    if (own) facts.push({ text: ownText, kind: 'owned' });

    const verb = mode === 'choose' ? `Choose ${name}` : mode === 'toggle' ? `${on ? 'Remove' : 'Add'} ${name}` : count > 0 ? `Add one ${name}` : `Add ${name} to ${zone}`;
    const said = [verb];
    if (mode === 'count') {
      if (inDeck > 0) said.push(`${inDeck} in deck`);
      if (own) said.push(ownText.toLowerCase());
      if (missing > 0) said.push(GUIDE_TEXT.missing(missing));
    }
    const free = own?.free(id) ?? 0;
    return {
      cardKey: id,
      name,
      imageUrl: h.catalog()?.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null,
      wide: step === 'battlefields',
      mode,
      on,
      count,
      block: on || mode === 'choose' ? null : addBlock(g, d, id, step),
      banSoon: g.banSoon(id),
      label: said.join(', '),
      cornerLabel: count > 0 ? `${name}, ${count} in ${zone}. Change number or see details` : `Card details: ${name}`,
      facts,
      ownership: own && [ownText, ...(owned > 0 && free !== owned ? [`${free} free`] : []), ...(missing > 0 ? [GUIDE_TEXT.missing(missing)] : [])].join(', '),
    };
  }

  private press(step: CardStep, { cardKey, on }: GuideCardView): void {
    if (step === 'legend') void this.actions.chooseLegend(cardKey);
    else if (step === 'champion') this.actions.chooseChampion(cardKey);
    else if (step === 'battlefields' && on) this.actions.dec(step, cardKey);
    else this.actions.inc(step, cardKey);
  }

  // ---------------------------------------------------------------- Next, and the deck on phones and tablets (DECK-155, DECK-173)

  private readonly fab = viewChild(PageFab);
  /** The search field has focus: Next stays folded on phones. */
  protected readonly typing = signal(false);
  private readonly low = toSignal(inject(BreakpointObserver).observe(LOW));
  private readonly cards = viewChild(GuideCards);
  /** Next is its icon only, on phones: while the user searches, and beside an open panel in a low window. */
  protected readonly folded = computed(() => this.typing() || (!!this.low()?.matches && !!this.cards()?.open()));
  /** The floating Next is there. */
  protected readonly canNext = computed(() => this.ready() && this.host().catalog() !== null && this.cardStep() !== null && this.host().draft().legend !== null);
  protected readonly complete = computed(() => {
    const g = this.host().rules();
    const step = this.cardStep();
    return !!g && !!step && stepCount(g, this.host().draft(), step).complete;
  });
  private readonly following = computed((): GuideStep => GUIDE_STEPS[GUIDE_STEPS.indexOf(this.step()) + 1] ?? 'review');
  protected readonly nextLabel = computed(() => `Next: ${STEP_NAME[this.following()]}`);

  protected next(): void {
    this.open(this.following());
  }

  /** Skip to Next (DECK-168 (f)). It is in view already; the page would scroll to clear it of itself (H-1831). */
  protected focusNext(): void {
    this.fab()?.element().focus({ preventScroll: true });
  }

  protected isSearch(target: EventTarget | null): boolean {
    return (target as Element).matches('app-card-search input');
  }

  protected open(step: GuideStep): void {
    if (!this.ready() || step === this.step()) return;
    if (stepOpen(step, this.host().draft())) this.host().go(step);
    else this.host().notice(GUIDE_TEXT.chooseLegend, () => this.host().draft().legend === null);
  }

  /** The Deck button in the page's name line. */
  async openDeck(): Promise<void> {
    if (await this.host().mayOpen()) openGuideDeck(this.dialog, this.host().phone(), { host: this.host(), actions: this.actions });
  }

  // ---------------------------------------------------------------- moving between steps (DECK-168)

  constructor() {
    let last: GuideStep | null = null;
    effect(() => {
      const step = this.step();
      untracked(() => {
        const from = last;
        last = step;
        if (from === null || from === step) return;
        this.turn.set(GUIDE_STEPS.indexOf(step) > GUIDE_STEPS.indexOf(from) ? 'next' : 'back');
        afterNextRender(
          () => {
            this.doc.defaultView?.scrollTo?.(0, 0);
            this.doc.getElementById('guide-heading')?.focus({ preventScroll: true });
          },
          { injector: this.injector },
        );
      });
    });
  }

  ngOnInit(): void {
    this.actions = new GuideActions(this.host(), this.dialog);
  }
}
