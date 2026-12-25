import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { displayName, domainDisplayName } from '../../core/cards/display-names';
import { ZONE_ORDER, type DeckZone } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { zoneTarget } from '../deck-detail/format-legality';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { PriceAttribution } from '../prices/card-price';
import { type CardFilters, type CardSearchInput, type SearchItem, buildGroups, cardCountLine, catalogItems, hasFilters, matchItems } from '../search/card-search';
import { DomainSwatch } from '../search/domain-swatch';
import { LIMITS } from '../storage/records';
import { EDITOR_TEXT, copiesInDeck, entryOf, totalCopies, zoneCount } from './editor-draft';
import { EDITOR_LEGALITY_TEXT } from './editor-legality';
import type { EditorResultView, GuideTile } from './editor-result';
import { EditorSearch, type EditorSearchContext } from './editor-search';
import { sortEditorItems } from './editor-sort';
import {
  GUIDE_STEPS,
  GUIDE_TEXT,
  type CardStep,
  type GuideStep,
  addBlock,
  fitsZone,
  guideOwnership,
  mainCount,
  missingInDeck,
  missingOf,
  runesLine,
  runesOf,
  stepCount,
  stepOpen,
} from './guided-deck';
import { GuideActions } from './guide-actions';
import { GuideDeckList, openGuideDeck } from './guide-deck-list';
import type { GuideHost } from './guide-host';

const CARD_STEPS = GUIDE_STEPS.filter((s): s is CardStep => s !== 'review');
/** The short names of the step row; everywhere else a step has its zone's usual name. */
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
  legend: "You don't own any legends yet.",
  champion: '',
  main: "You don't own any cards for this step yet.",
  battlefields: "You don't own any battlefields yet.",
  sideboard: "You don't own any cards for this step yet.",
};

const nameOf = (step: GuideStep) => (step === 'review' ? STEP_NAME.review : ZONE_LABEL[step]);

/**
 * `app-guide` (SPEC-006 P2 DECK-151 to DECK-168, SPEC-014 SEARCH-074; Brief H-1829): the guided New deck's six steps, the
 * bottom bar, the deck so far and Review. The deck editor page is its host: the draft, Save, the leave guard and the
 * name row are there and shared with the full editor. The search and tiles are the editor's (`app-editor-search`).
 */
@Component({
  selector: 'app-guide',
  imports: [DomainSwatch, EditorSearch, GuideDeckList, Icon, MetaChip, PriceAttribution],
  templateUrl: './guide-view.html',
  styleUrl: './guide-view.scss',
})
export class GuideView implements OnInit {
  readonly host = input.required<GuideHost>();

  private readonly dialog = inject(MatDialog);
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly forward = viewChild<ElementRef<HTMLElement>>('forward');

  protected actions!: GuideActions;
  protected readonly text = GUIDE_TEXT;
  protected readonly noCatalog = EDITOR_TEXT.noCatalog;
  protected readonly noRules = EDITOR_LEGALITY_TEXT.notLoaded;
  protected readonly zoneLabel = ZONE_LABEL;
  protected readonly maxName = LIMITS.maxDeckName;
  /** The way the last step change went, for the step's slide; null = none yet. */
  protected readonly turn = signal<'next' | 'back' | null>(null);

  protected readonly step = computed(() => this.host().step());
  protected readonly cardStep = computed(() => {
    const s = this.step();
    return s === 'review' ? null : s;
  });
  protected readonly ready = computed(() => this.host().rules() !== null);

  // ---------------------------------------------------------------- the step row and the heading

  protected readonly steps = computed(() => {
    const h = this.host();
    const g = h.rules();
    const d = h.draft();
    return GUIDE_STEPS.map((id, i) => {
      const n = g && id !== 'review' ? stepCount(g, d, id) : null;
      // An empty Sideboard is never unfinished, but it has nothing to tick off yet (the brief's drawings).
      const done = !!n?.complete && n.count > 0;
      const state = !n ? '' : done && id !== 'sideboard' ? ', complete' : `, ${n.count} of ${n.target}`;
      return { id, number: i + 1, name: STEP_NAME[id], done, off: !g || !stepOpen(id, d), current: id === h.step(), label: `Step ${i + 1}, ${nameOf(id)}${state}` };
    });
  });

  protected readonly title = computed(() => {
    const h = this.host();
    const g = h.rules();
    const step = this.cardStep();
    return { name: nameOf(this.step()), count: g && step ? this.count(step) : null };
  });

  /** "25 / 40"; "1" for the Legend and Chosen Champion, as in the editor (DECK-117). */
  private count(zone: DeckZone): string {
    const h = this.host();
    const n = zone === 'main' ? mainCount(h.draft()) : zoneCount(h.draft(), zone);
    const target = zoneTarget(h.rules()?.rules ?? null, zone);
    return target ? `${n} / ${target}` : `${n}`;
  }

  /** The muted line under the heading (DECK-158 (a), DECK-162 (b)). */
  protected readonly line = computed(() => {
    const h = this.host();
    const g = h.rules();
    const d = h.draft();
    if (!g || !d.legend) return null;
    if (this.step() === 'legend' || this.step() === 'champion') {
      const runes = runesLine(g, d);
      return runes ? `Runes added: ${runes}` : null;
    }
    return this.step() === 'main' && !d.champion ? GUIDE_TEXT.championSpot : null;
  });

  // ---------------------------------------------------------------- cards of a step (DECK-156, DECK-160, SEARCH-074)

  private readonly legendKey = computed(() => this.host().draft().legend?.cardKey ?? null);
  private readonly items = computed(() => {
    const cat = this.host().catalog();
    return cat ? catalogItems(cat, 'deck-editor') : [];
  });

  private readonly sources = Object.fromEntries(CARD_STEPS.map((s) => [s, this.source(s)])) as Record<CardStep, ReturnType<GuideView['source']>>;
  protected readonly contexts = Object.fromEntries(CARD_STEPS.map((s) => [s, this.context(s)])) as Record<CardStep, EditorSearchContext>;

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

  private context(step: CardStep): EditorSearchContext {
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
    const results = computed(() => matched().map((i) => this.tile(step, i)));
    return {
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
      results,
      countText: computed(() => cardCountLine(results().length, src.shown().length, hasFilters(q().filters()) || q().text().trim() !== '')),
      phone: computed(() => this.host().phone()),
      catalogMissing: computed(() => false), // the guide has its own banner (DECK-167)
      add: (k) => this.add(step, k),
      details: (k) => void this.actions.details(k),
      retry: () => this.host().retryCatalog(),
      guide: {
        bar: step !== 'champion',
        wide: step === 'legend' || step === 'champion' || step === 'battlefields',
        label: `Cards for ${ZONE_LABEL[step]}`,
        showAll: computed(() => src.scope() === 'mine'),
        allWouldMatch: computed(() => src.scope() === 'mine' && match(src.all(), q().filters()).length > 0),
        all: () => this.showAll(),
        dec: (k) => this.actions.dec(step, k),
      },
    };
  }

  /** DECK-160 (d): the pressed Show all cards goes away; focus moves to All cards, above the new list. */
  private showAll(): void {
    this.host().queries.scope.set('all');
    afterNextRender(() => this.doc.querySelector<HTMLElement>('app-guide .switch [aria-pressed="true"]')?.focus(), { injector: this.injector });
  }

  private tile(step: CardStep, { card, id }: SearchItem): EditorResultView {
    const h = this.host();
    const g = h.rules()!;
    const d = h.draft();
    const own = h.ownership();
    const name = displayName(card);
    const inDeck = copiesInDeck(d, id);
    const held = entryOf(d, step, id);
    const ownership = own ? guideOwnership(own.owned(id), inDeck, own.free(id)) : [];
    const missing = own ? missingOf(inDeck, own.free(id)) : 0;
    const mode = step === 'legend' || step === 'champion' ? 'choose' : step === 'battlefields' ? 'toggle' : 'split';
    const on = mode !== 'split' && held !== null;
    const guide: GuideTile = {
      mode,
      on,
      count: mode === 'split' ? (held?.qty ?? 0) : 0,
      block: on || mode === 'choose' ? null : addBlock(g, d, id, step),
      banSoon: g.banSoon(id),
      phoneLine: own ? (missing > 0 ? GUIDE_TEXT.missing(missing) : ownership[0]) : null,
      named: mode !== 'split',
    };
    return {
      cardKey: id,
      name,
      imageUrl: h.catalog()?.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null,
      landscape: card.category === 'battlefield',
      inDeck,
      ownership,
      addLabel: `Add ${name} to ${ZONE_LABEL[step]}`,
      banned: null,
      guide,
    };
  }

  /** The switch My cards | All cards, and the line when none of the user's cards fit (DECK-160). */
  protected readonly switcher = computed(() => {
    const step = this.cardStep();
    if (!step || step === 'champion' || !this.ready()) return null;
    const { all, mine, scope } = this.sources[step];
    const own = mine();
    return own === null ? null : { scope: scope(), none: own.length === 0 && all().length > 0 ? NONE_OWNED[step] : null };
  });

  private add(step: CardStep, cardKey: string): void {
    if (step === 'legend') void this.actions.chooseLegend(cardKey);
    else if (step === 'champion') this.actions.chooseChampion(cardKey);
    else this.actions.inc(step, cardKey);
  }

  // ---------------------------------------------------------------- the bottom bar

  protected readonly total = computed(() => {
    const n = totalCopies(this.host().draft());
    return `${n} ${n === 1 ? 'card' : 'cards'}`;
  });
  protected readonly canNext = computed(() => this.ready() && this.host().draft().legend !== null);
  protected readonly complete = computed(() => {
    const g = this.host().rules();
    const step = this.cardStep();
    return !!g && !!step && stepCount(g, this.host().draft(), step).complete;
  });

  protected next(): void {
    this.open(GUIDE_STEPS[GUIDE_STEPS.indexOf(this.step()) + 1]);
  }

  protected back(): void {
    this.open(GUIDE_STEPS[GUIDE_STEPS.indexOf(this.step()) - 1]);
  }

  protected open(step: GuideStep): void {
    if (!this.ready() || step === this.step()) return;
    if (stepOpen(step, this.host().draft())) this.host().go(step);
    else this.host().notice(GUIDE_TEXT.chooseLegend);
  }

  protected async openDeck(): Promise<void> {
    if (await this.actions.mayOpen()) openGuideDeck(this.dialog, this.host().phone(), { host: this.host(), actions: this.actions });
  }

  protected skipToNext(): void {
    this.forward()?.nativeElement.focus();
  }

  // ---------------------------------------------------------------- Review (DECK-164)

  protected readonly zones = computed(() => ZONE_ORDER.map((zone) => ({ zone, label: ZONE_LABEL[zone], count: this.count(zone), step: zone === 'runes' ? null : zone })));

  protected readonly runes = computed(() => {
    const h = this.host();
    const g = h.rules();
    const d = h.draft();
    if (!g) return [];
    return runesOf(g, d.legend?.cardKey ?? null).map((c) => ({
      cardKey: c.cardKey,
      name: c.name,
      domain: domainDisplayName(c.domains?.[0] ?? ''),
      qty: entryOf(d, 'runes', c.cardKey)?.qty ?? 0,
      block: addBlock(g, d, c.cardKey, 'runes'),
    }));
  });

  protected readonly missing = computed(() => {
    const h = this.host();
    const own = h.ownership();
    const n = own ? missingInDeck(h.draft(), (k) => own.free(k)) : 0;
    return n > 0 ? `${n} ${n === 1 ? 'copy' : 'copies'}` : null;
  });

  protected problems(n: number): string {
    return `${n} ${n === 1 ? 'problem' : 'problems'}`;
  }

  protected rename(field: HTMLInputElement): void {
    this.host().rename(field.value);
    field.value = this.host().name(); // an emptied field shows the Legend's name again
  }

  // ---------------------------------------------------------------- moving between steps (DECK-168)

  constructor() {
    this.doc.documentElement.classList.add('has-guide-bar');
    inject(DestroyRef).onDestroy(() => this.doc.documentElement.classList.remove('has-guide-bar'));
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
            this.heading()?.nativeElement.focus({ preventScroll: true });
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
