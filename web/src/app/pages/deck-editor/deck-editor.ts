import { displayName } from '../../core/cards/display-names';
import { DeckStatsSection } from '../../shared/deck-stats/deck-stats';
import { openTestDraw } from '../../shared/test-draw/open-test-draw';
import { computeDeckStats } from '../../core/decks/deck-stats';
import { FillNotices } from '../../shared/deck/fill-notices';
import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT, Location, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  InjectionToken,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  PendingTasks,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Title } from '@angular/platform-browser';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, Router } from '@angular/router';
import { filter, firstValueFrom, map, takeUntil, timer } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import { pageTitle } from '../../core/page-title';
import {
  ZONE_ORDER,
  banStatus,
  cachedDeckOwnership,
  computeDeckPool,
  ownedForDecksOf,
  storedLockState,
  zoneEntries,
  type CollectionCatalogView,
  type DeckOwnershipInput,
  type DeckZone,
  type AnyLock,
  type SharedPool,
  type StoredCollection,
  type UserDeck,
} from '../../core/decks';
import { tagTargets } from '../../core/decks/tag-targets';
import { DECK_SAVE_TEXT, NEW_DECK_ID } from '../../core/import/deck-import';
import type { LegalityData } from '../../core/legality/types';
import { AppStores } from '../../core/storage/app-stores';
import { DeckStoreError, STORAGE_KEYS } from '../../core/storage/local-stores';
import { ignoredNotice } from '../../shared/collection/collection-view';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { DETAIL_TEXT, ZONE_LABEL, isReadOnlyDeck } from '../../shared/deck-detail/detail-view';
import { dialogEntryRemoved } from '../../shared/dialog-history';
import { routeSettled, routeTransitionDone, routeTransitionRunning } from '../../shared/route-transition';
import { askConflict, confirmDiscard } from '../../shared/deck-editor/editor-dialogs';
import {
  DECK_FORMATS,
  EDITOR_TEXT,
  addCard,
  addLabel,
  addToZone,
  allowedZones,
  copiesInDeck,
  entryOf,
  freeCopies,
  hasChanges,
  isCardChange,
  moveCard,
  newDeckName,
  newDraft,
  ownershipText,
  removeEntry,
  savedRecord,
  setQty,
  totalCopies,
  zoneCount,
  zonesOf,
} from '../../shared/deck-editor/editor-draft';
import { editorLegality, verdictLine } from '../../shared/deck-editor/editor-legality';
import { sortEditorItems } from '../../shared/deck-editor/editor-sort';
import { type GuideHost, type GuideOwned, GuideQueries } from '../../shared/deck-editor/guide-host';
import { GuideView } from '../../shared/deck-editor/guide-view';
import {
  GUIDE_TEXT,
  type GuideStep,
  firstUnfinishedStep,
  guideAllows,
  guideRules,
  isGuideStep,
  mayOpenInGuide,
  opensInGuide,
  stepOpen,
} from '../../shared/deck-editor/guided-deck';
import { KeptDraftStore } from '../../shared/deck-editor/kept-draft';
import { sessionStore } from '../../shared/scan/scan-list';
import { deckRulesOf, zoneTarget } from '../../shared/deck-detail/format-legality';
import type { EditorResultView } from '../../shared/deck-editor/editor-result';
import { EditorRow, RowMove } from '../../shared/deck-editor/editor-row';
import { EditorSearch, EditorSearchContext } from '../../shared/deck-editor/editor-search';
import { type EditorCardData, type EditorTray, openEditorCard, openEditorSearchSheet } from '../../shared/deck-editor/editor-sheets';
import { EmptyState } from '../../shared/empty-state';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { PageNotices } from '../../shared/notice/page-notices';
import {
  CardFilters,
  CardSearchInput,
  buildGroups,
  cardCountLine,
  catalogItems,
  emptyFilters,
  hasFilters,
  matchItems,
} from '../../shared/search/card-search';
import type { FormatId, StoredTags } from '../../shared/storage/records';
import { noticeOptions } from '../../shared/sync/notice';
import { ReadOnlyAreaError } from '../../shared/sync/tracked-stores';
import { GuestBanner } from '../collection/guest-banner';
import { afterPaint, skeletonSlots } from '../../shared/skeleton';
import { BackLink } from '../../shared/back-link';
import { PriceAttribution } from '../../shared/prices/card-price';
import { printingLabelOf } from '../../core/wishlist/wishlist';

/** DECK-117: the legality re-run waits this long after the last draft change. Replaceable in tests. */
export const EDITOR_DEBOUNCE_MS = new InjectionToken<number>('EDITOR_DEBOUNCE_MS', { providedIn: 'root', factory: () => 150 });

/** DECK-168: the guide's polite line comes this long after the last change. Replaceable in tests. */
export const GUIDE_SAY_MS = new InjectionToken<number>('GUIDE_SAY_MS', { providedIn: 'root', factory: () => 1000 });

type Phase = 'loading' | 'ready' | 'not-found';
type TabletTab = 'find' | 'deck';

interface Loaded {
  /** The stored deck the draft started from; null = New deck. */
  stored: UserDeck | null;
  catalog: CollectionCatalogView | null;
  legality: LegalityData | null;
  collection: StoredCollection | null;
  /** The collection and tags could be read (an empty account's collection is null too). */
  readable: boolean;
  pool: SharedPool | null;
  ownedForDecks: (k: string) => number;
  /** SEARCH-036: the account's tags; null = not loaded (Your tags hidden). */
  tags: StoredTags | null;
  /** SEARCH-036 (e): the card's owned tag targets; null when the collection or tags couldn't be read. */
  ownedTargets: ((cardKey: string) => readonly string[]) | null;
}

const PHONE = '(max-width: 39.99rem)';
const DESKTOP = '(min-width: 64rem)';
/** Key in `history.state`: how many addresses of this visit to the editor lie before this one (H-1834). */
const STEPS_BEFORE = 'guideStepsBefore';
/** The longest `leave` waits for the browser to go back. */
const BACK_WAIT_MS = 1000;
const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The deck editor at `/decks/:id/edit` and `/decks/new` (SPEC-006 section P, DECK-110…128; SPEC-005 OWN-125; Brief
 * H-706 Part B). The stored deck is copied into a draft in memory (DECK-111); every control changes only the draft;
 * **Save** writes it once (DECK-119). Desktop: search column and a sticky deck panel; tablet: Find cards / Deck (n)
 * tabs; phone: the deck is the page and Add cards opens the search sheet.
 *
 * Not in this item: SPEC-015 copy auto-fill on Save (H-722), version history and fork (H-712; the 2v2 rules and
 * zone targets came with H-720). The deck stats (DECK-145, H-730) sit under the legality block as a closed
 * disclosure (Brief H-731 §5.2).
 *
 * The guided New deck (SPEC-006 P2, H-1829) is the other view of the same page: this component stays the owner of the
 * draft, loading, Save, the leave guard and conflicts, and shows either `app-guide` (through `guideHost`) or the full
 * editor below the shared name row.
 */
@Component({
  selector: 'app-deck-editor',
  imports: [BackLink, GuideView, NgTemplateOutlet, EditorRow, EditorSearch, EmptyState, Icon, MetaChip, GuestBanner, MatIconButton, MatMenu, MatMenuItem, MatMenuTrigger, MatSelect, MatOption, DeckStatsSection, PriceAttribution],
  templateUrl: './deck-editor.html',
  styleUrl: './deck-editor.scss',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class DeckEditor {
  /** R-06 (H-788): the pre-load paint wait counts as pending work (shared/skeleton.ts). */
  private readonly pendingTasks = inject(PendingTasks);
  /** The deck id; null = New deck (`/decks/new`). */
  readonly deckId = input<string | null>(null);
  /** `?step=`, the guide's step, and `?editor=full` (DECK-153). */
  readonly stepParam = input<string | undefined>(undefined);
  readonly editorParam = input<string | undefined>(undefined);

  private readonly app = inject(AppStores);
  protected readonly guest = this.app.guest;
  private readonly stores = this.app.stores;
  private readonly cardData = inject(CardData);
  private readonly gate = inject(SignInGate);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = injectNotices();
  private readonly pageNotices = inject(PageNotices);
  private readonly fillNotices = inject(FillNotices);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly title = inject(Title);
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly newId = inject(NEW_DECK_ID);
  private readonly debounceMs = inject(EDITOR_DEBOUNCE_MS);
  private readonly sayMs = inject(GUIDE_SAY_MS);
  private readonly breakpoints = inject(BreakpointObserver);

  protected readonly text = EDITOR_TEXT;
  protected readonly keptText = GUIDE_TEXT;
  protected readonly zoneLabel = ZONE_LABEL;
  protected readonly zones = ZONE_ORDER;
  protected readonly formats = DECK_FORMATS;
  protected readonly phase = signal<Phase>('loading');
  protected readonly loaded = signal<Loaded | null>(null);
  protected readonly draft = signal<UserDeck>(newDraft(''));
  /** DECK-124: a name the user typed for a new deck; null = follows the Legend. */
  protected readonly typedName = signal<string | null>(null);
  protected readonly renaming = signal(false);
  protected readonly saving = signal(false);
  /** Polite status for "<name> is now the Legend." (DECK-113), separate from the verdict line. */
  protected readonly status = signal('');
  protected readonly problemsOpen = signal(false);
  protected readonly tab = signal<TabletTab>('find');
  /** The last row added, for its one-time highlight (Brief H-706 B3). */
  protected readonly added = signal<string | null>(null);
  protected readonly notFound = { heading: DETAIL_TEXT.notFoundHeading };

  protected readonly isPhone = toSignal(this.breakpoints.observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly isDesktop = toSignal(this.breakpoints.observe(DESKTOP).pipe(map((s) => s.matches)), { initialValue: true });

  // ---- search state (kept while the phone sheet closes and reopens, SEARCH-072; empty at each open)
  private readonly searchText = signal('');
  private readonly searchFilters = signal<CardFilters>(emptyFilters());
  private readonly searchSort = signal('name');
  private readonly searchRef = viewChild<EditorSearch>('search');
  private readonly nameField = viewChild<ElementRef<HTMLInputElement>>('nameField');
  private sheetRef: MatDialogRef<unknown> | null = null;
  /** Set once the editor leaves on purpose (after Save, Reload, a confirmed Discard): the guard lets it go. */
  private leaving = false;
  private destroyed = false;
  private loadSeq = 0;
  private readonly today = localToday();

  // ---- derived
  protected readonly isNew = computed(() => this.deckId() === null);
  protected readonly stored = computed(() => this.loaded()?.stored ?? null);
  protected readonly name = computed(() => {
    const s = this.stored();
    const legend = this.draft().legend;
    // H-1412: a new deck is named after its Legend's shown name (`Evelynn, Agony's Embrace`).
    const shown = legend ? { ...legend, name: displayName(this.cardOf(legend.cardKey) ?? legend) } : null;
    return s ? s.name : newDeckName(shown, this.typedName());
  });
  protected readonly changed = computed(() => this.phase() === 'ready' && hasChanges(this.stored(), this.draft()));
  protected readonly total = computed(() => totalCopies(this.draft()));
  /** DECK-124: a new deck needs one card before Save. */
  protected readonly needsCard = computed(() => this.isNew() && this.total() === 0);
  protected readonly backLink = computed(() => (this.isNew() ? ['/decks'] : ['/decks', this.deckId()]));
  /** H-788 (R-05): the back link shows the destination's name: "Decks" for a new deck, else the deck's name. */
  protected readonly backLabel = computed(() => (this.isNew() ? 'Decks' : (this.stored()?.name ?? 'Deck')));
  /** R-06 (H-788, Brief H-786 §2.3): the editor skeleton's 8 result tiles and 6 deck rows. */
  protected readonly skeletonTiles = skeletonSlots(8);
  protected readonly skeletonRows = skeletonSlots(6);

  /** DECK-117: the draft the legality runs on, about 150 ms behind the last change. */
  private readonly checkedDraft = signal<UserDeck | null>(null);
  protected readonly legality = computed(() => {
    const d = this.checkedDraft();
    const l = this.loaded();
    if (!d || !l) return null;
    return editorLegality(l.legality, l.catalog, d, d.format, this.today);
  });
  /** The verdict line's live text: verdict and format only, so a recount alone is not announced (DECK-117). */
  /**
   * DECK-145 / OWN-138 (b): the stats of the draft, from the same ~150 ms-behind draft the legality uses (no
   * announcement; the chart's own text updates). null = card data not loaded.
   */
  protected readonly deckStats = computed(() => {
    const d = this.checkedDraft() ?? this.draft();
    const cat = this.loaded()?.catalog ?? null;
    return cat ? computeDeckStats(d, cat.cards) : null;
  });
  /** SPEC-023 DRAW-011: Test draw, from the draft as it is now (unsaved changes included). */
  protected testDraw(e: Event): void {
    const from = e.currentTarget as HTMLElement;
    this.whenSettled(() => void openTestDraw(this.dialog, this.snackBar, { main: this.draft().main, catalog: this.loaded()?.catalog ?? null }, from));
  }
  protected readonly verdictLabel = computed(() => this.legality()?.label ?? '');
  protected readonly verdictText = computed(() => {
    const l = this.legality();
    return l ? verdictLine(l) : '';
  });

  protected readonly zoneRows = computed(() => {
    const d = this.draft();
    const cat = this.loaded()?.catalog ?? null;
    // DECK-117 (H-720): targets only from the draft format's SPEC-002 deckRules; Main Deck counts the Chosen Champion
    // (LEGAL-003: 40 including it), as the phone tray does.
    const rules = deckRulesOf(this.loaded()?.legality ?? null, d.format);
    return ZONE_ORDER.map((zone) => ({
      zone,
      count: zoneCount(d, zone) + (zone === 'main' ? zoneCount(d, 'champion') : 0),
      target: zoneTarget(rules, zone),
      rows: zoneEntries(d, zone).map((entry) => {
        const card = cat?.cards[entry.cardKey] ?? null;
        return {
          // H-1415: the row shows the card's display name (a Legend's friendlyName); the stored entry is unchanged.
          entry: card ? { ...entry, name: displayName(card) } : entry,
          imageUrl: card ? (cat?.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null) : null,
          moves: allowedZones(cat ? card : null).filter((z) => z !== zone),
        };
      }),
    }));
  });

  private readonly searchInput = computed((): CardSearchInput | null => {
    const l = this.loaded();
    if (!l?.catalog) return null;
    const format = this.draft().format;
    // OWN-155 (H-780): no ban status while the draft is 2v2.
    const bans = format === '2v2' ? null : (l.legality?.bans ?? null);
    return {
      host: 'deck-editor',
      items: catalogItems(l.catalog, 'deck-editor'),
      sets: l.catalog.sets,
      ownedQuantity: (k) => l.collection?.cards[k]?.quantity ?? 0,
      banStatus: bans ? (k) => banStatus(bans, k, format, 'global', this.today).status : null,
      tags: l.tags,
      ...(l.ownedTargets && { ownedTargets: l.ownedTargets }),
    };
  });
  private readonly groups = computed(() => {
    const i = this.searchInput();
    return i ? buildGroups(i) : [];
  });
  private readonly matched = computed(() => {
    const i = this.searchInput();
    if (!i) return [];
    const ids = new Set(matchItems(i, this.groups(), { ...this.searchFilters(), text: this.searchText() }));
    const items = i.items.filter((it) => ids.has(it.id));
    const cat = this.loaded()!.catalog!;
    return sortEditorItems(items, cat, this.searchSort());
  });
  private readonly results = computed((): EditorResultView[] => {
    const l = this.loaded();
    const d = this.draft();
    if (!l?.catalog) return [];
    const bans = d.format === '2v2' ? null : (l.legality?.bans ?? null);
    return this.matched().map(({ card }) => {
      const inDeck = copiesInDeck(d, card.cardKey);
      const owned = l.collection?.cards[card.cardKey]?.quantity ?? 0;
      const free = freeCopies(l.pool, d.id, card.cardKey, l.ownedForDecks(card.cardKey));
      const ban = bans ? banStatus(bans, card.cardKey, d.format, 'global', this.today) : null;
      return {
        cardKey: card.cardKey,
        name: displayName(card),
        imageUrl: l.catalog!.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null,
        landscape: card.category === 'battlefield',
        inDeck,
        ownership: ownershipText(owned, inDeck, free),
        addLabel: addLabel(card),
        banned: ban?.status === 'banned' ? 'Banned' : null,
      };
    });
  });

  protected readonly searchCtx: EditorSearchContext = {
    text: this.searchText,
    filters: this.searchFilters,
    sort: this.searchSort,
    groups: this.groups,
    countMatches: computed(() => {
      const i = this.searchInput();
      const t = this.searchText();
      return (f: CardFilters) => (i ? matchItems(i, this.groups(), { ...f, text: t }).length : 0);
    }),
    results: this.results,
    countText: computed(() => cardCountLine(this.results().length, this.searchInput()?.items.length ?? 0, hasFilters(this.searchFilters()) || this.searchText().trim() !== '')),
    phone: this.isPhone,
    catalogMissing: computed(() => this.phase() === 'ready' && !this.loaded()?.catalog),
    add: (k) => this.add(k),
    details: (k) => this.openDetails(k),
    retry: () => void this.retryCatalog(),
  };

  /** Phone sheet tray (DECK-112 v0.35): "Main Deck" with the chip "37 / 40" and "52 cards" muted at the right (the
   *  target from the format data only, DECK-117). */
  protected readonly tray = computed((): EditorTray => {
    const main = this.zoneRows().find((z) => z.zone === 'main');
    const n = main?.count ?? 0;
    // H-1422 (Editor finding 1): "1 card", singular.
    const t = this.total();
    return { label: ZONE_LABEL.main, count: main?.target ? `${n} / ${main.target}` : `${n}`, total: `${t} ${t === 1 ? 'card' : 'cards'}` };
  });

  // ---- the guided New deck (SPEC-006 P2, H-1829)

  private readonly rules = computed(() => guideRules(this.loaded()?.legality ?? null, this.loaded()?.catalog ?? null, this.today));
  /** DECK-152: this deck opens in the guide; decided when the page opens, not again when the deck is finished. */
  private readonly guideDeck = signal(false);
  /** A saved deck was let in before the rules were loaded, so it is still to be decided (DECK-167). */
  private undecided = false;
  /** DECK-153 (d): the draft holds only what the guide allows; unknown rules don't stand in the way. */
  private readonly guideFits = computed(() => {
    const g = this.rules();
    return !g || guideAllows(g, this.draft());
  });
  protected readonly guided = computed(() => this.held()?.guided ?? (this.guideDeck() && this.editorParam() !== 'full' && this.guideFits()));
  /** What stays on screen while `leave` goes back over the guide's own addresses (H-1834). */
  private readonly held = signal<{ readonly guided: boolean; readonly step: GuideStep } | null>(null);
  /** DECK-167: which skeleton shows: a new deck, or an address with a step, is the guide's. */
  protected readonly guideLoading = computed(() => this.editorParam() !== 'full' && (this.isNew() || isGuideStep(this.stepParam())));
  /** DECK-153 (d): Back to steps in the full editor. */
  protected readonly canSwitch = computed(() => this.guideDeck() && this.guideFits());
  /** The step when the address has none that can show: Legend, or the first unfinished one (DECK-151, DECK-152). */
  private readonly openStep = signal<GuideStep>('legend');
  protected readonly step = computed((): GuideStep => {
    const held = this.held();
    if (held) return held.step;
    const p = this.stepParam();
    if (isGuideStep(p) && stepOpen(p, this.draft())) return p;
    return stepOpen(this.openStep(), this.draft()) ? this.openStep() : 'legend';
  });
  /** The step the user left for the full editor (DECK-153 (d)). */
  private leftStep: GuideStep | null = null;
  private sayTimer: ReturnType<typeof setTimeout> | undefined;

  /** DECK-166: "Earlier deck kept." with the draft it is about; it goes with the first change or step. */
  private readonly keptFrom = signal<{ readonly draft: UserDeck; readonly typed: string | null; readonly step: GuideStep } | null>(null);
  protected readonly kept = computed(() => {
    const k = this.keptFrom();
    return k !== null && k.draft === this.draft() && k.typed === this.typedName();
  });
  /** The kept draft was looked for (it needs the card data); before that nothing may overwrite it. */
  private readonly keptRead = signal(false);
  /** The account whose draft this is: the one signed in when the page loaded. */
  private keptUid: string | null = null;

  private readonly ownership = computed((): GuideOwned | null => {
    const l = this.loaded();
    if (!l?.readable) return null;
    return {
      owned: (k) => l.collection?.cards[k]?.quantity ?? 0,
      free: (k) => freeCopies(l.pool, this.draft().id, k, l.ownedForDecks(k)),
    };
  });

  /** The guide's last notice, the step it answers a press on, and whether its reason still holds (SYNC-087). */
  private readonly guideNotice = signal<{ readonly close: () => void; readonly step: GuideStep; readonly holds: () => boolean } | null>(null);

  protected readonly guideHost: GuideHost = {
    draft: this.draft,
    catalog: computed(() => this.loaded()?.catalog ?? null),
    rules: this.rules,
    ownership: this.ownership,
    tags: computed(() => ({ tags: this.loaded()?.tags ?? null, ownedTargets: this.loaded()?.ownedTargets ?? null })),
    step: this.step,
    isNew: this.isNew,
    phone: this.isPhone,
    desktop: this.isDesktop,
    saving: this.saving,
    name: this.name,
    kept: this.kept,
    legality: this.legality,
    stats: this.deckStats,
    queries: new GuideQueries(),
    change: (deck) => {
      this.draft.set(deck);
      void this.nameStep(); // so a reload comes back to it (DECK-166 (b))
    },
    rename: (name) => this.typedName.set(name.trim() || null),
    go: (step) => void this.moveOn(this.nameStep().then(() => this.destroyed || this.navigate({ step }))),
    fullEditor: () => this.pressSwitch(),
    save: () => void this.save(),
    startOver: () => void this.startOver(),
    retryCatalog: () => void this.retryCatalog(),
    retryRules: () => void this.retryRules(),
    settled: () => this.settled(),
    mayOpen: () => this.mayOpen(),
    say: (text) => {
      clearTimeout(this.sayTimer);
      this.sayTimer = setTimeout(() => this.announce(text), this.sayMs);
    },
    notice: (text, holds) => {
      const ref = this.pageNotices.info(this.snackBar, text);
      this.guideNotice.set({ close: () => ref?.dismiss(), step: this.step(), holds });
    },
    cardData: (k) => this.detailsOf(k),
  };

  constructor() {
    effect(() => {
      const id = this.deckId();
      untracked(() => void this.load(id));
    });
    // DECK-153 (a), DECK-166 (b): an address with no step (New deck pressed again, Back) opens at the default one.
    effect(() => {
      const none = !isGuideStep(this.stepParam());
      untracked(() => {
        if (none && this.phase() === 'ready') this.openStep.set(this.defaultStep());
      });
    });
    // DECK-153 (a): an address with a step that can't show gets the shown one, so a Legend chosen there jumps nowhere.
    effect(() => {
      const p = this.stepParam();
      if (this.phase() !== 'ready' || !this.guided() || !this.rules() || (this.isNew() && !this.keptRead())) return;
      if (isGuideStep(p) && p !== this.step()) untracked(() => void this.nameStep());
    });
    // DECK-153 (d): Back from the full editor with something the guide doesn't allow stays in the full editor, for good.
    effect(() => {
      if (this.phase() !== 'ready' || !this.guideDeck() || this.guided() || this.editorParam() === 'full') return;
      if (this.leaving) return; // `leave` goes back over the steps
      untracked(() => this.navigate({ editor: 'full' }, true));
    });
    // H-1834: a leave the user took back ("Keep editing") makes the router write this address again, without our state.
    // After a Back it is an earlier address, the first of the guide's from now on; where shared/refused-back.ts goes back to
    // our own entry (H-1970), that entry still has its state, and the router says so with a skip.
    let before = 0;
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationEnd || e instanceof NavigationSkipped) before = this.stepsBefore();
      else if (e instanceof NavigationCancel && before > 0 && this.stepsBefore() === 0) {
        if (this.router.currentNavigation()?.trigger === 'popstate') before = 0;
        else this.location.replaceState(this.location.path(true), '', { ...(this.location.getState() as object | null), [STEPS_BEFORE]: before });
      }
    });
    // DECK-166 (b): the first step takes "Earlier deck kept." away.
    effect(() => {
      const step = this.step();
      untracked(() => {
        const k = this.keptFrom();
        if (k && k.step !== step) this.keptFrom.set(null);
      });
    });
    // DECK-166 (a): a new deck's draft is kept after every change, in either view.
    effect(() => {
      const draft = this.draft();
      const typed = this.typedName();
      if (this.phase() !== 'ready' || !this.isNew() || !this.keptRead()) return;
      untracked(() => {
        if (this.leaving) return;
        if (totalCopies(draft) > 0) this.keptStore().save(draft, typed);
        else this.keptStore().clear();
      });
    });
    // SYNC-087: a guide notice goes with its step or its reason; `close` never touches a newer notice.
    effect(() => {
      const n = this.guideNotice();
      if (!n || (this.guided() && this.step() === n.step && n.holds())) return;
      untracked(() => {
        this.guideNotice.set(null);
        n.close();
      });
    });
    // DECK-117: re-run legality about 150 ms after the last change.
    effect((onCleanup) => {
      const d = this.draft();
      if (this.phase() !== 'ready') return;
      if (untracked(this.checkedDraft) === null || this.debounceMs <= 0) {
        this.checkedDraft.set(d);
        return;
      }
      const t = setTimeout(() => this.checkedDraft.set(d), this.debounceMs);
      onCleanup(() => clearTimeout(t));
    });
    effect(() => {
      this.router.currentNavigation(); // a step change puts the route's own title back when it ends
      if (this.phase() === 'ready') this.title.setTitle(pageTitle(this.isNew() ? this.name() : `Edit ${this.name()}`));
    });
    // SPEC-007 0.28 COLL-129 (c), (d) / SEARCH-036 (j) (H-1029): a tag edit on Collection (another tab, or a pull) reaches
    // the open editor: the Your tags options follow, and a deleted tag leaves the selection with the COLL-062 notice.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.tags || e.key === null) void this.refreshTags();
    };
    addEventListener('storage', onStorage);
    this.app.written.pipe(takeUntilDestroyed()).subscribe(() => void this.refreshTags());
    // H-1776: the stand-in list arrived or changed.
    this.cardData.sourceChanged.pipe(takeUntilDestroyed()).subscribe(() => void this.refreshCatalog());
    effect(() => {
      const groups = this.groups();
      untracked(() => {
        const f = this.searchFilters();
        if (f.tag.length === 0 || this.phase() !== 'ready') return;
        const offered = new Set(groups.find((g) => g.id === 'tag')?.options.map((o) => o.value) ?? []);
        const kept = f.tag.filter((id) => offered.has(id));
        if (kept.length === f.tag.length) return;
        this.searchFilters.set({ ...f, tag: kept });
        const text = ignoredNotice(f.tag.length - kept.length);
        if (text) this.pageNotices.info(this.snackBar, text);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      removeEventListener('storage', onStorage);
      this.destroyed = true;
      clearTimeout(this.sayTimer);
      this.sheetRef?.close();
    });
  }

  // ---------------------------------------------------------------- loading

  /** H-1029: re-reads the tags only (Your tags options, owned targets, the exclude flag in `ownedForDecks`). */
  private async refreshTags(): Promise<void> {
    const l = this.loaded();
    if (!l || this.phase() !== 'ready' || l.tags === null) return;
    const tags = await this.stores.tags.load().catch(() => undefined);
    const cur = this.loaded();
    if (tags === undefined || !cur || cur !== l || this.destroyed) return;
    const next = tags ?? EMPTY_TAGS;
    if (cur.tags && next.updatedAt === cur.tags.updatedAt && JSON.stringify(next) === JSON.stringify(cur.tags)) return;
    let ownedTargets = cur.ownedTargets;
    if (ownedTargets && cur.catalog) ownedTargets = ownedTargetsOf(ownershipInput(cur.collection, next, cur.catalog));
    this.loaded.set({ ...cur, tags: next, ownedTargets, ownedForDecks: ownedForDecksOf({ collection: cur.collection, tags: next, catalog: cur.catalog }) });
  }

  /** H-1776: swaps the catalog only; the draft, the search, the scroll and open dialogs stay as they are. */
  private async refreshCatalog(): Promise<void> {
    const c = await this.cardData.loadCatalog().catch(() => null);
    const cur = this.loaded();
    if (!cur || c?.status !== 'ok' || c.catalog === cur.catalog || this.destroyed) return;
    const ownedTargets = cur.ownedTargets && ownedTargetsOf(ownershipInput(cur.collection, cur.tags, c.catalog));
    const ownedForDecks = ownedForDecksOf({ collection: cur.collection, tags: cur.tags ?? EMPTY_TAGS, catalog: c.catalog });
    this.loaded.set({ ...cur, catalog: c.catalog, ownedTargets, ownedForDecks });
    this.settleGuide();
    void this.refreshTags(); // one that was reading meanwhile gave way to this
  }

  private async load(id: string | null): Promise<void> {
    const seq = ++this.loadSeq;
    const current = () => seq === this.loadSeq && !this.destroyed;
    this.phase.set('loading');
    // R-06 (H-788): while nothing is shown yet, let the frame with the (delayed) skeleton paint before the work.
    if (this.phase() === 'loading') {
      await afterPaint(this.pendingTasks);
      if (!current()) return;
    }
    const s = this.stores;
    let stored: UserDeck | null = null;
    if (id !== null) {
      try {
        stored = await s.decks.get(id);
      } catch {
        // DECK-091 / DECK-110: a newer record is read-only; its /edit route goes to Deck detail.
        if (current()) void this.leave(['/decks', id]);
        return;
      }
      if (!stored) {
        if (current()) this.phase.set('not-found');
        return;
      }
      if (isReadOnlyDeck(stored)) {
        if (current()) void this.leave(['/decks', id]);
        return;
      }
    }
    let collectionUnreadable = false;
    const [decks, locks, collection, tags] = await Promise.all([
      s.decks.list().catch((): UserDeck[] => []),
      s.locks.load().then(
        (l): readonly AnyLock[] => l?.locks ?? [],
        () => null,
      ),
      s.collection.load().catch(() => {
        collectionUnreadable = true;
        return null;
      }),
      s.tags.load().catch(() => {
        collectionUnreadable = true;
        return null;
      }),
    ]);
    if (!current()) return;
    // DECK-123: a locked deck's cards can't be edited; /edit goes to Deck detail with the notice.
    if (stored && storedLockState(locks, stored)?.locked) {
      void this.leave(['/decks', stored.id]);
      this.snackBar.open(EDITOR_TEXT.lockedEdit, undefined, noticeOptions('info'));
      return;
    }
    const legality = await Promise.resolve()
      .then(() => this.cardData.loadLegalityData())
      .catch(() => null);
    const folders = await s.folders.load().catch(() => null);
    // The catalog last, with no wait before it is shown, so one that changes meanwhile is not missed (H-1776).
    const catalogResult = await Promise.resolve()
      .then(() => this.cardData.loadCatalog())
      .catch(() => null);
    const catalog = catalogResult?.status === 'ok' ? catalogResult.catalog : null;
    if (!current()) return;
    let pool: SharedPool | null = null;
    let ownedTargets: Loaded['ownedTargets'] = null;
    if (!collectionUnreadable && catalog) {
      const input = ownershipInput(collection, tags, catalog);
      pool = computeDeckPool({ decks, locks, folders, ownership: input });
      ownedTargets = ownedTargetsOf(input);
    }
    this.loaded.set({
      stored,
      catalog,
      legality,
      collection: collectionUnreadable ? null : collection,
      readable: !collectionUnreadable,
      pool,
      ownedForDecks: ownedForDecksOf({ collection: collectionUnreadable ? null : collection, tags: tags ?? EMPTY_TAGS, catalog }),
      tags: collectionUnreadable ? null : tags,
      ownedTargets,
    });
    this.draft.set(stored ? structuredClone(stored) : newDraft(catalog?.catalogVersion ?? ''));
    this.typedName.set(null);
    this.checkedDraft.set(null);
    this.keptFrom.set(null);
    this.keptRead.set(false);
    this.keptUid = this.signedInUid();
    if (id === null) this.restoreKept();
    this.decideGuide();
    this.openStep.set(this.defaultStep());
    if (this.kept()) this.keptFrom.update((k) => k && { ...k, step: this.step() });
    this.phase.set('ready');
  }

  // ---------------------------------------------------------------- the guided New deck (SPEC-006 P2)

  /** DECK-152 (a), DECK-151: which of the two this deck opens in. */
  private decideGuide(): void {
    const stored = this.stored();
    const may = stored === null || mayOpenInGuide(stored);
    const g = may ? this.rules() : null;
    this.undecided = may && !g && stored !== null;
    // A new deck is the guide's unless a kept draft from the full editor holds something the guide doesn't allow; that
    // is `guideFits`, so it can come back once the draft fits (DECK-153 (d)).
    this.guideDeck.set(may && (stored === null || !g || opensInGuide(g, stored)));
  }

  private defaultStep(): GuideStep {
    const g = this.guideDeck() ? this.rules() : null;
    return g ? firstUnfinishedStep(g, this.draft()) : 'legend';
  }

  private navigate(queryParams: { step?: GuideStep; editor?: 'full' }, replaceUrl = false): Promise<boolean> {
    const id = this.deckId();
    const state = { [STEPS_BEFORE]: this.stepsBefore() + (replaceUrl ? 0 : 1) };
    return this.router.navigate(id === null ? ['/decks/new'] : ['/decks', id, 'edit'], { queryParams, replaceUrl, state });
  }

  /** Read from the history entry itself, so a reload keeps it. */
  private stepsBefore(): number {
    const n = (this.location.getState() as Record<string, unknown> | null)?.[STEPS_BEFORE];
    return typeof n === 'number' ? n : 0;
  }

  private naming: Promise<void> | null = null;

  /**
   * DECK-165 (c): the address names the step on screen before anything goes on top of it, so Back finds that step again.
   * A dialog has a history entry of its own: written while one is open, the step would replace that entry instead.
   */
  private nameStep(): Promise<void> {
    if (!this.naming && this.stepParam() === this.step()) return Promise.resolve();
    return (this.naming ??= (async () => {
      try {
        do {
          if (this.dialog.openDialogs.length > 0) await firstValueFrom(this.dialog.afterAllClosed);
          await dialogEntryRemoved();
        } while (this.dialog.openDialogs.length > 0);
        if (this.destroyed || this.leaving || !this.guided() || this.stepParam() === this.step()) return;
        await this.navigate({ step: this.step() }, true);
      } finally {
        this.naming = null;
      }
    })());
  }

  /**
   * Before the guide opens a dialog: a step change, and the step still to be written to the address, have finished with
   * their transition (a dialog opened during one crashes Chromium, shared/route-transition.ts). From inside a dialog the
   * address waits for that dialog, so only a running navigation counts. False when the page is gone.
   */
  private async settled(): Promise<boolean> {
    if (this.dialog.openDialogs.length === 0) await (this.moving ?? this.naming);
    await routeSettled(this.router);
    return !this.destroyed;
  }

  /** A step change or a switch that was pressed; from that press on, a dialog waits for it (`settled`). */
  private moving: Promise<unknown> | null = null;

  private moveOn(move: Promise<unknown>): void {
    const m = move.finally(() => {
      if (this.moving === m) this.moving = null;
    });
    this.moving = m;
  }

  protected pressSwitch(): void {
    this.moveOn(this.switchEditor());
  }

  /** DECK-153 (c), (d): the other view with the same draft; focus goes to what switches back. */
  private async switchEditor(): Promise<void> {
    const full = this.guided();
    if (full) {
      this.leftStep = this.step();
      await this.nameStep();
      if (this.destroyed) return;
    }
    await this.navigate(full ? { editor: 'full' } : { step: this.leftStep && stepOpen(this.leftStep, this.draft()) ? this.leftStep : this.defaultStep() }).then((ok) => {
      if (ok && !this.destroyed) this.focusAfter(full ? '.switch-editor' : '.deck-options');
    });
  }

  private focusAfter(selector: string): void {
    afterNextRender(() => this.doc.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }

  /** DECK-166 (b): asks, then an empty new deck at Legend. `opener`: the menu's button, when it was asked for there. */
  protected async startOver(opener?: string): Promise<void> {
    if (!(await this.settled()) || this.dialog.openDialogs.length > 0) return;
    if (!(await confirmDiscard(this.dialog, false, opener)) || this.destroyed) return;
    await dialogEntryRemoved(); // the question's own history entry, before the address changes
    if (this.destroyed) return;
    this.keptStore().clear();
    this.keptFrom.set(null);
    this.leftStep = null;
    this.guideHost.queries.reset();
    this.typedName.set(null);
    this.draft.set(newDraft(this.loaded()?.catalog?.catalogVersion ?? ''));
    this.openStep.set('legend');
    await this.navigate({ step: 'legend' }, true);
    if (!this.destroyed) this.focusAfter('#guide-heading');
  }

  private async retryRules(): Promise<void> {
    const legality = await Promise.resolve()
      .then(() => this.cardData.loadLegalityData())
      .catch(() => null);
    const cur = this.loaded();
    if (!legality || !cur || this.destroyed) return;
    this.loaded.set({ ...cur, legality });
    this.settleGuide();
  }

  /** The rules or the card data came after the page opened: what they were needed for is decided now. */
  private settleGuide(): void {
    if (this.isNew() && !this.keptRead()) this.restoreKept();
    if (this.undecided) this.decideGuide();
    if (!isGuideStep(this.stepParam())) this.openStep.set(this.defaultStep());
    if (this.kept()) this.keptFrom.update((k) => k && { ...k, step: this.step() });
  }

  /** DECK-166 (a), (f): per signed-in user; test data (guest) keeps nothing. */
  private keptStore(): KeptDraftStore {
    // Another tab may have signed out or switched account while this deck is on screen: it is never kept for them.
    const uid = this.signedInUid();
    return new KeptDraftStore(sessionStore(), this.guest() || uid !== this.keptUid ? null : uid);
  }

  private signedInUid(): string | null {
    return this.app.account.log.peek()?.uid ?? null;
  }

  /** DECK-166 (b): the kept draft becomes the draft. It needs the card data, to give the cards their names. */
  private restoreKept(): void {
    const cat = this.loaded()?.catalog;
    if (!cat) return;
    this.keptRead.set(true);
    if (totalCopies(this.draft()) > 0) return;
    const kept = this.keptStore().load((k, zone) => {
      const card = cat.cards[k];
      return card && allowedZones(card).includes(zone) ? card.name : null;
    });
    if (!kept) return;
    this.draft.set({ ...this.draft(), ...kept.zones });
    this.typedName.set(kept.name);
    this.keptFrom.set({ draft: this.draft(), typed: kept.name, step: this.step() });
  }

  protected async retryCatalog(): Promise<void> {
    await this.cardData.reload();
    await this.refreshCatalog();
  }

  // ---------------------------------------------------------------- draft changes

  private cardOf(k: string) {
    return this.loaded()?.catalog?.cards[k] ?? null;
  }

  /** DECK-112 / DECK-113 Add: one copy into the default zone; a new Legend replaces the old one, announced. */
  protected add(cardKey: string): void {
    const card = this.cardOf(cardKey);
    if (!card) return;
    const r = addCard(this.draft(), card);
    if (!r.zone) return;
    this.draft.set(r.deck);
    this.flash(r.zone, cardKey);
    if (r.replacedLegend) this.announce(EDITOR_TEXT.nowLegend(displayName(card)));
  }

  protected inc(zone: DeckZone, cardKey: string): void {
    const e = entryOf(this.draft(), zone, cardKey);
    if (e) this.draft.set(setQty(this.draft(), zone, cardKey, e.qty + 1));
  }

  protected dec(zone: DeckZone, cardKey: string): void {
    const e = entryOf(this.draft(), zone, cardKey);
    if (!e) return;
    if (e.qty <= 1) this.focusNextRow(zone, cardKey);
    this.draft.set(setQty(this.draft(), zone, cardKey, e.qty - 1));
  }

  protected remove(zone: DeckZone, cardKey: string): void {
    this.focusNextRow(zone, cardKey);
    this.draft.set(removeEntry(this.draft(), zone, cardKey));
  }

  /**
   * DECK-116: a row is about to go. Focus: the card button of the next row, else of the row before, else the zone's
   * heading. Never the next bin: Enter held or pressed twice would take out more cards.
   */
  private focusNextRow(zone: DeckZone, cardKey: string): void {
    const rows = this.zoneRows().find((z) => z.zone === zone)?.rows ?? [];
    const i = rows.findIndex((r) => r.entry.cardKey === cardKey);
    const near = rows[i + 1] ?? rows[i - 1];
    this.focusAfter(near ? `[data-row="${CSS.escape(this.rowId(zone, near.entry.cardKey))}"] .open` : `#zone-${zone}`);
  }

  protected move(zone: DeckZone, cardKey: string, m: RowMove): void {
    const r = moveCard(this.draft(), zone, cardKey, m.to, m.count);
    this.draft.set(r.deck);
    if (r.replacedLegend) {
      const e = entryOf(r.deck, 'legend', cardKey);
      if (e) this.announce(EDITOR_TEXT.nowLegend(displayName(this.cardOf(cardKey) ?? e)));
    }
  }

  protected setFormat(format: FormatId): void {
    this.draft.update((d) => ({ ...d, format }));
  }

  private announce(text: string): void {
    this.status.set('');
    queueMicrotask(() => this.status.set(text));
  }

  private flash(zone: DeckZone, cardKey: string): void {
    this.added.set(`${zone}|${cardKey}`);
  }

  protected rowId(zone: DeckZone, cardKey: string): string {
    return `${zone}|${cardKey}`;
  }

  // ---------------------------------------------------------------- name (New deck, DECK-124)

  protected startRename(): void {
    this.renaming.set(true);
    afterNextRender(
      () => {
        const field = this.nameField()?.nativeElement;
        field?.focus(); // `select` alone doesn't move the focus in every browser
        field?.select();
      },
      { injector: this.injector },
    );
  }

  protected commitRename(value: string): void {
    if (!this.renaming()) return;
    this.renaming.set(false);
    const t = value.trim();
    this.typedName.set(t ? t : null);
  }

  protected onRenameKey(e: KeyboardEvent, value: string): void {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    if (e.key === 'Enter') this.commitRename(value);
    else this.renaming.set(false);
    if (this.guided()) this.focusAfter('.deck-options'); // DECK-171 (c)
  }

  // ---------------------------------------------------------------- problems (DECK-117)

  protected goToProblem(cardKey: string | null, zone: DeckZone | null): void {
    if (!cardKey) return;
    if (!this.isDesktop() && !this.isPhone()) this.tab.set('deck');
    const z = zone ?? zonesOf(this.draft(), cardKey)[0];
    if (!z) return;
    afterNextRender(
      () => {
        const row = this.doc.querySelector<HTMLElement>(`[data-row="${CSS.escape(this.rowId(z, cardKey))}"]`);
        row?.scrollIntoView?.({ block: 'center' });
        row?.querySelector<HTMLElement>('button')?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Tablet tabs: Left / Right (and Home / End) move between Find cards and Deck (ARIA tabs pattern). */
  protected onTabKey(e: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next: TabletTab = e.key === 'Home' ? 'find' : e.key === 'End' ? 'deck' : this.tab() === 'find' ? 'deck' : 'find';
    this.tab.set(next);
    afterNextRender(() => this.doc.getElementById(next === 'find' ? 'tab-find' : 'tab-deck')?.focus(), { injector: this.injector });
  }

  protected skipToDeck(): void {
    this.doc.querySelector<HTMLElement>('.deck-panel .format-select, .deck-panel h2')?.focus();
  }

  // ---------------------------------------------------------------- overlays

  private opening = false;

  /** Waits as `settled`, for the guide and the full editor together; false for a second press meanwhile. */
  private async mayOpen(): Promise<boolean> {
    if (this.opening) return false;
    this.opening = true;
    return this.settled().finally(() => (this.opening = false));
  }

  /** The full editor's dialogs: at once, except right after Full editor was pressed (see `settled`). */
  private whenSettled(open: () => void): void {
    if (!this.moving && this.router.currentNavigation() === null && !routeTransitionRunning()) return open();
    void this.mayOpen().then((may) => may && open());
  }

  protected openSheet(): void {
    this.whenSettled(() => {
      if (this.sheetRef) return;
      this.sheetRef = openEditorSearchSheet(this.dialog, { ctx: this.searchCtx, tray: this.tray });
      this.sheetRef.afterClosed().subscribe(() => (this.sheetRef = null));
    });
  }

  protected openDetails(cardKey: string): void {
    this.whenSettled(() => openEditorCard(this.dialog, this.isPhone(), this.detailsOf(cardKey)));
  }

  private detailsOf(cardKey: string): EditorCardData {
    const card = () => this.cardOf(cardKey);
    return {
      cardKey,
      card,
      name: () => {
        const c = card();
        return c ? displayName(c) : (zonesOf(this.draft(), cardKey).map((z) => entryOf(this.draft(), z, cardKey)!.name)[0] ?? cardKey);
      },
      imageUrl: () => {
        const c = card();
        return c ? (this.loaded()?.catalog?.printings[c.defaultPrintingId]?.art.fullUrl ?? this.loaded()?.catalog?.printings[c.defaultPrintingId]?.art.thumbnailUrl ?? null) : null;
      },
      printingId: () => card()?.defaultPrintingId ?? null,
      printingLabel: () => {
        const id = card()?.defaultPrintingId;
        const cat = this.loaded()?.catalog;
        return (id && cat ? printingLabelOf(cat, id) : null) ?? id ?? '';
      },
      inZones: () => zonesOf(this.draft(), cardKey).map((zone) => ({ zone, qty: entryOf(this.draft(), zone, cardKey)!.qty })),
      addable: () => {
        const inZ = new Set(zonesOf(this.draft(), cardKey));
        return allowedZones(this.loaded()?.catalog ? card() : null).filter((z) => !inZ.has(z));
      },
      setQty: (zone, qty) => this.draft.set(setQty(this.draft(), zone, cardKey, qty)),
      addTo: (zone) => {
        const r = addToZone(this.draft(), card() ?? { cardKey, name: cardKey }, zone);
        this.draft.set(r.deck);
        this.flash(zone, cardKey);
        if (r.replacedLegend) {
          const c = card();
          this.announce(EDITOR_TEXT.nowLegend(c ? displayName(c) : cardKey));
        }
      },
    };
  }

  // ---------------------------------------------------------------- Save / Discard / leaving (DECK-119, DECK-120)

  /** Counts the leaves asked for, so that only the latest one opens the question. */
  private leaves = 0;
  /** Discard in Deck options: the menu's button gets the focus back, also from the question a Back asks in its place. */
  private leaveOpener: string | undefined;

  /** The route guard (DECK-120): true = leave. With changes, asks first. */
  async canLeave(): Promise<boolean> {
    if (this.leaving || !this.changed()) return true;
    const leave = ++this.leaves;
    await routeTransitionDone(); // a dialog opened during a step's transition crashes Chromium (shared/route-transition.ts)
    if (leave !== this.leaves) return false; // a newer Back or link took this one's place and asks itself
    if (this.leaving || !this.changed()) return true; // saved or undone meanwhile: nothing left to ask about
    const ok = await confirmDiscard(this.dialog, true, this.leaveOpener);
    if (leave === this.leaves) this.leaveOpener = undefined;
    if (ok) {
      this.leaving = true;
      if (this.isNew()) this.keptStore().clear(); // DECK-166 (c)
    }
    return ok;
  }

  protected onBeforeUnload(e: BeforeUnloadEvent): void {
    if (this.leaving || !this.changed()) return;
    e.preventDefault();
    e.returnValue = '';
  }

  protected discard(): void {
    if (this.guided()) this.leaveOpener = '.deck-options';
    void this.router.navigate(this.backLink());
  }

  /**
   * The page `target` takes the editor's place in the history. The guide's steps are addresses of their own (DECK-165 (c)),
   * so it first goes back to the first of them: else Back would walk through steps of an empty New deck (H-1834). One
   * entry for `target` on top, left again at once, drops the later steps: Forward finds the deck too, never a step.
   */
  private async leave(target: unknown[]): Promise<void> {
    this.leaving = true;
    if (this.held()) return; // a second press while the first one still goes back
    if (this.guideDeck() || this.stepsBefore() > 0) {
      this.held.set({ guided: this.guided(), step: this.step() });
      await this.settled(); // a step change may still be running
      await dialogEntryRemoved();
      if (this.destroyed) return;
      const back = this.stepsBefore();
      if (back > 0 && !(await this.goBack(back))) return;
      this.location.go(this.router.serializeUrl(this.router.createUrlTree(target)));
      if (!(await this.goBack(1))) return;
    }
    void this.router.navigate(target, { replaceUrl: true });
  }

  /** `n` history entries back, and the router has followed. False when the page is gone. */
  private async goBack(n: number): Promise<boolean> {
    const there = firstValueFrom(
      this.router.events.pipe(
        filter((e) => e instanceof NavigationEnd || e instanceof NavigationSkipped || e instanceof NavigationCancel || e instanceof NavigationError),
        takeUntil(timer(BACK_WAIT_MS)),
      ),
      { defaultValue: null },
    );
    this.location.historyGo(-n);
    await there;
    await routeSettled(this.router);
    return !this.destroyed;
  }

  protected async save(): Promise<void> {
    const from = this.pageNotices.current();
    if (this.saving() || this.phase() !== 'ready') return;
    if (this.needsCard()) {
      // Brief H-706 B8: a press while disabled moves to the search (desktop / tablet) or opens Add cards (phone).
      if (this.isPhone()) this.openSheet();
      else {
        if (!this.isDesktop()) this.tab.set('find');
        afterNextRender(() => this.searchRef()?.focus(), { injector: this.injector });
      }
      return;
    }
    const stored = this.stored();
    const draft = this.draft();
    if (!hasChanges(stored, draft)) {
      void this.leave(this.backLink()); // DECK-119: no change → close with no write and no notice
      return;
    }
    if (!this.gate.content()) {
      this.snackBar.open(DECK_SAVE_TEXT.signedOut, undefined, noticeOptions('error'));
      return;
    }
    this.saving.set(true);
    try {
      const l = this.loaded()!;
      const catalogVersion = l.catalog?.catalogVersion ?? draft.catalogVersion;
      const now = new Date().toISOString();
      if (!stored) {
        const record = savedRecord(null, draft, { id: this.newId(), now, catalogVersion, name: this.name() });
        await this.stores.decks.create(record);
        await this.done(record.id);
        return;
      }
      // DECK-123: locked on another device while the draft was open → refused, the draft stays.
      const locks = await this.stores.locks.load().then((x) => x?.locks ?? [], () => [] as AnyLock[]);
      const latest = await this.stores.decks.get(stored.id);
      if (!latest) {
        this.snackBar.open(DETAIL_TEXT.deletedElsewhere, undefined, noticeOptions('error'));
        return;
      }
      if (isCardChange(stored, draft) && storedLockState(locks, latest)?.locked) {
        this.pageNotices.info(this.snackBar, EDITOR_TEXT.lockedSave, from);
        return;
      }
      const record = savedRecord(stored, draft, { id: stored.id, now, catalogVersion, name: stored.name });
      const outcome = await this.stores.decks.update(record, stored.updatedAt);
      if (outcome === 'ok') {
        await this.done(stored.id);
        return;
      }
      // DECK-094: changed in another tab since the draft started.
      if (!(await this.settled())) return;
      const choice = await askConflict(this.dialog);
      if (choice === 'overwrite') {
        const again = await this.stores.decks.get(stored.id);
        if (!again) return;
        const over = savedRecord(again, draft, { id: again.id, now: new Date().toISOString(), catalogVersion, name: again.name });
        if ((await this.stores.decks.update(over, again.updatedAt)) === 'ok') await this.done(again.id);
      } else if (choice === 'reload') {
        await this.load(stored.id); // the draft is discarded; the editor reopens on the stored deck
      }
    } catch (err) {
      this.snackBar.open(saveError(err), undefined, noticeOptions('error'));
    } finally {
      this.saving.set(false);
    }
  }

  /** After a written Save: Deck detail with "Deck saved." (DECK-119, DECK-124), and an immediate sync (DECK-127). */
  private async done(id: string): Promise<void> {
    if (this.isNew()) this.keptStore().clear(); // DECK-166 (c)
    await this.leave(['/decks', id]);
    // COPY-030 (a) / DECK-119: auto-fill once for the saved deck, its notice (with Undo when copies moved), then the
    // DECK-127 sync carries the deck and its copies together (COPY-105).
    await this.fillNotices.afterWrite(id, DECK_SAVE_TEXT.saved, undefined, { brief: true });
    this.app.majorAction();
  }
}

function ownershipInput(collection: StoredCollection | null, tags: StoredTags | null, catalog: CollectionCatalogView): DeckOwnershipInput {
  return {
    collection: collection ?? { schemaVersion: 1, updatedAt: '', catalogVersion: catalog.catalogVersion, cards: {} },
    tags: tags ?? EMPTY_TAGS,
    printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} },
    catalog,
  };
}

/** SEARCH-036 (e): owned printings (count >= 1), under any of their ids (CARD-088), and unassigned copies; dormant assignments are no entry. */
const ownedTargetsOf = (input: DeckOwnershipInput) => (k: string) =>
  input.collection.cards[k] ? cachedDeckOwnership(input, k).entries.flatMap((e) => tagTargets(input, k, e.printingId)) : [];

function saveError(err: unknown): string {
  if (err instanceof DeckStoreError) {
    switch (err.code) {
      case 'DECK_LIMIT':
        return DECK_SAVE_TEXT.limit;
      case 'DECK_TOO_LARGE':
        return DECK_SAVE_TEXT.tooLarge;
      case 'STORAGE_FULL':
        return DECK_SAVE_TEXT.storageFull;
      default:
        return DECK_SAVE_TEXT.failed;
    }
  }
  if (err instanceof ReadOnlyAreaError) return err.message;
  return DECK_SAVE_TEXT.failed;
}
