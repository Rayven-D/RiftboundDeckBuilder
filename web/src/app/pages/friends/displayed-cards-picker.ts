import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PendingTasks,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialogRef } from '@angular/material/dialog';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { map, merge } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import { displayName } from '../../core/cards/display-names';
import type { BanListFile, CollectionCatalogView } from '../../core/decks';
import { printingOf } from '../../core/decks/printing-of';
import { ProfileCards } from '../../core/friends/profile-cards.service';
import { Sharing } from '../../core/sharing/sharing.service';
import { AppStores } from '../../core/storage/app-stores';
import { SyncService } from '../../core/sync/sync.service';
import { printingLabelOf } from '../../core/wishlist/wishlist';
import { AddCardsBody, AddCardsResultDef } from '../../shared/add-cards/add-cards-body';
import { AddCardsShell } from '../../shared/add-cards/add-cards-shell';
import { Banner } from '../../shared/banner';
import { CardSheet, PHONE } from '../../shared/card-sheet/card-sheet';
import {
  type CollectionListQuery,
  type CollectionQueryBase,
  collectionSearchInput,
  countCollection,
  queryCollection,
} from '../../shared/collection/collection-query';
import { CollectionTile } from '../../shared/collection/collection-tile';
import {
  type CollectionSort,
  type CollectionTile as TileModel,
  SORTS,
  buildCollectionView,
  countLine,
  distinctCards,
  gridMove,
  showingLine,
} from '../../shared/collection/collection-view';
import { NO_PRICE_RANGE } from '../../shared/collection/price-filter';
import { CardThumb } from '../../shared/deck/card-thumb';
import { EmptyState } from '../../shared/empty-state';
import {
  DISPLAYED_CARDS_TEXT,
  type OwnRecords,
  type Places,
  addToPlaces,
  clearPlace,
  friendsSee,
  friendsSeeCard,
  hiddenReason,
  movePlace,
  pickedCards,
  placeOf,
  sameCards,
  toPlaces,
} from '../../shared/friends/displayed-cards';
import { tilePictures } from '../../shared/friends/friend-tile-view';
import type { ProfileCard } from '../../shared/friends/profile-cards';
import { Icon } from '../../shared/icon';
import { type CardFilters, buildGroups, emptyFilters, hasFilters } from '../../shared/search/card-search';
import { afterPaint, skeletonSlots } from '../../shared/skeleton';
import type { StoredTags } from '../../shared/storage/records';
import { MESSAGES } from '../../shared/sync/sync-engine';
import { readableKey } from '../trades/trade-cards';

export const DISPLAYED_CARDS_TITLE_ID = 'displayed-cards-title';

/** What the picker closes with after a save; nothing otherwise. */
export type DisplayedCardsResult = 'saved';

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface Records extends OwnRecords {
  readonly tags: StoredTags;
  /** Null when the card data couldn't load. */
  readonly catalog: CollectionCatalogView | null;
  readonly banData: BanListFile | null;
}

/** A filled place as shown. */
interface FilledPlace {
  readonly name: string;
  readonly imageUrl: string | null;
  readonly turned: boolean;
  /** FRND-080 (f): why friends don't see it now. */
  readonly reason: string | null;
  readonly label: string;
}

/**
 * SPEC-018 FRND-079 to FRND-083 (H-1892; Brief H-1892 §2 to §4): Your Displayed Cards. The user's own printings as
 * Collection tiles in their Select look, in the shared Add cards frame, with the three places above them. The choices
 * live here until Save, which writes all of them through `ProfileCards`; closing any other way drops them.
 */
@Component({
  selector: 'app-displayed-cards-picker',
  imports: [
    AddCardsBody,
    AddCardsResultDef,
    AddCardsShell,
    Banner,
    CardThumb,
    CollectionTile,
    EmptyState,
    Icon,
    MatButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
  ],
  templateUrl: './displayed-cards-picker.html',
  styleUrl: './displayed-cards-picker.scss',
})
export class DisplayedCardsPicker {
  private readonly ref = inject<MatDialogRef<DisplayedCardsPicker, DisplayedCardsResult>>(MatDialogRef);
  private readonly saves = inject(ProfileCards);
  private readonly stores = inject(AppStores);
  private readonly cardData = inject(CardData);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly text = DISPLAYED_CARDS_TEXT;
  protected readonly offlineText = MESSAGES.offline;
  protected readonly titleId = DISPLAYED_CARDS_TITLE_ID;
  protected readonly hintId = 'displayed-cards-hint';
  protected readonly sorts = SORTS;
  protected readonly skeletons = skeletonSlots(12);
  protected readonly phone = toSignal(inject(BreakpointObserver).observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly online = inject(SyncService).online;
  protected readonly saving = this.saves.saving;
  protected readonly retrying = this.saves.retrying;

  private saved = false;
  private destroyed = false;
  private loadSeq = 0;
  /** Nothing closes it while a save runs (FRND-081 (b)). */
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close(this.saved ? 'saved' : undefined), {}, () => !this.saving());

  // ---- the three places (FRND-080)
  /** Null until the saved cards are known. */
  private readonly places = signal<Places | null>(null);
  /** There were saved cards when the picker opened: with an empty collection the places and Save stay (FRND-082 (f)). */
  private readonly hadCards = signal(false);
  protected readonly saveFailed = signal(false);
  /** A hidden tile was pressed last: the line at the top says why nothing happened. */
  private readonly pressedHidden = signal(false);
  /** Read out politely. */
  protected readonly status = signal('');

  // ---- the user's own records
  /** Null while they load, or when the collection can't be read. */
  private readonly records = signal<Records | null>(null);
  protected readonly unreadable = signal(false);
  protected readonly loading = computed(() => !this.records() && !this.unreadable());
  protected readonly catalogMissing = computed(() => this.records()?.catalog === null);
  private readonly friendView = computed(() => {
    const r = this.records();
    return r && friendsSee(r);
  });
  /** The owned printings; copies with no printing, or one the card data doesn't know, are not listed. */
  private readonly view = computed(() => {
    const r = this.records();
    if (!r?.catalog || !r.collection) return null;
    const view = buildCollectionView({
      ownership: { collection: r.collection, tags: r.tags, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog: r.catalog },
      // Decks, locks and folders only make the lock band, which these tiles don't have.
      decks: [],
      locks: [],
      banData: r.banData,
      today: localToday(),
    });
    return { ...view, tiles: view.tiles.filter((t) => t.kind === 'printing') };
  });
  protected readonly emptyCollection = computed(() => {
    const r = this.records();
    return !!r && Object.keys(r.collection?.cards ?? {}).length === 0;
  });
  /** There is nothing to pick from. */
  protected readonly nothingToPick = computed(() => this.emptyCollection() || this.view()?.tiles.length === 0);

  // ---- search, filters, sort (FRND-079 (c)): in this dialog only
  protected readonly query = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly sort = signal<string>('set');
  private readonly body = viewChild(AddCardsBody);
  private readonly base = computed((): CollectionQueryBase | null => {
    const view = this.view();
    const r = this.records();
    if (!view || !r?.catalog) return null;
    const input = collectionSearchInput(view, r.catalog, r.tags);
    return { input, groups: buildGroups(input), tiles: view.tiles, prices: null };
  });
  protected readonly groups = computed(() => this.base()?.groups ?? []);
  private readonly listQuery = computed(
    (): CollectionListQuery => ({ text: this.query(), filters: this.filters(), price: NO_PRICE_RANGE, sort: this.sort() as CollectionSort }),
  );
  protected readonly results = computed(() => {
    const base = this.base();
    return base ? queryCollection(base, this.listQuery()) : [];
  });
  protected readonly countText = computed(() => {
    const all = this.base()?.tiles ?? [];
    return this.query().trim() || hasFilters(this.filters())
      ? showingLine(distinctCards(this.results()), distinctCards(all))
      : countLine(all.reduce((n, t) => n + t.count, 0), distinctCards(all));
  });
  protected readonly countMatches = computed(() => {
    const base = this.base();
    const q = this.listQuery();
    return (filters: CardFilters) => (base ? countCollection(base, { ...q, filters }) : 0);
  });
  protected readonly key = (t: TileModel) => t.entryId;

  /** The grid is one Tab stop with arrow keys, as on Collection: this tile, or the first one. */
  private readonly activeId = signal<string | null>(null);
  protected readonly activeIndex = computed(() => Math.max(0, this.results().findIndex((t) => t.entryId === this.activeId())));

  // ---- what is shown (FRND-082)
  protected readonly topState = computed((): 'places' | 'loading' | 'offline' | 'failed' => {
    if (this.places()) return this.loading() ? 'loading' : 'places';
    const status = this.saves.status();
    return status === 'offline' || status === 'failed' ? status : 'loading';
  });
  /** FRND-082 (f): nothing to pick and nothing to remove: only Close. */
  protected readonly closeOnly = computed(() => this.nothingToPick() && !(this.places() && this.hadCards()));
  protected readonly topShown = computed(() => !this.closeOnly() || this.topState() === 'failed' || this.topState() === 'offline');
  protected readonly slots = computed((): (FilledPlace | null)[] => {
    const r = this.records();
    const view = this.friendView();
    const catalog = r?.catalog ?? null;
    return (this.places() ?? []).map((c, i) => {
      if (!c) return null;
      const card = catalog?.cards[c.cardKey];
      const name = card ? displayName(card) : readableKey(c.cardKey);
      const printing = (catalog && printingLabelOf(catalog, c.printingId, c.cardKey)) ?? c.printingId.split('!')[0];
      const reason = r && view ? hiddenReason(view, r.collection, c) : null;
      return {
        name,
        imageUrl: (catalog && printingOf(catalog, c.cardKey, c.printingId)?.art.thumbnailUrl) || null,
        turned: card?.category === 'battlefield',
        reason,
        label: DISPLAYED_CARDS_TEXT.place(i + 1, name, printing, reason),
      };
    });
  });
  private readonly count = computed(() => pickedCards(this.places() ?? []).length);
  protected readonly full = computed(() => this.places() !== null && !this.places()!.includes(null));
  /** FRND-080 (b). */
  protected readonly hint = computed(() => {
    if (this.pressedHidden()) return DISPLAYED_CARDS_TEXT.hidden;
    if (this.full()) return DISPLAYED_CARDS_TEXT.full;
    const view = this.friendView();
    if (this.count() > 0 || !view) return '';
    const catalog = this.records()?.catalog;
    const legends = catalog ? tilePictures(view, catalog).length > 0 : view.decks.some((d) => d.legend);
    return legends ? DISPLAYED_CARDS_TEXT.noneDecks : DISPLAYED_CARDS_TEXT.noneInitial;
  });
  private readonly changed = computed(() => {
    const places = this.places();
    return !!places && !sameCards(pickedCards(places), this.saves.cards());
  });
  protected readonly canSave = computed(() => this.changed() && this.online() && !this.saving());

  constructor() {
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.loadSeq++; // a read still running changes nothing
    });

    void this.load(true);
    // A pull, a hide or show, or newer card data while it is open.
    merge(this.stores.written, inject(Sharing).changed, this.cardData.sourceChanged)
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.load(false));

    // The saved cards go in their places once; from then on the places are the user's draft.
    effect(() => {
      const status = this.saves.status();
      untracked(() => {
        if (this.places()) return;
        if (status === 'refused') this.sheet.dismiss(); // opened before the answer was there: the menu entry has gone too
        if (status !== 'ready') return;
        const cards = this.saves.cards();
        const fromRetry = document.activeElement?.classList.contains('retry');
        this.hadCards.set(cards.length > 0);
        this.places.set(toPlaces(cards));
        if (fromRetry) afterNextRender(() => this.focusPlaceFrom(0), { injector: this.injector }); // Try again has gone
      });
    });
    // SEARCH-067 (d): above phones focus starts in the search box, which comes with the cards.
    effect(() => {
      if (!this.body() || untracked(this.phone)) return;
      afterNextRender(() => !this.host.contains(document.activeElement) && this.body()?.focus(), { injector: this.injector });
    });
    // A new list starts its Tab stop at the first tile.
    effect(() => {
      this.listQuery();
      untracked(() => this.activeId.set(null));
    });
  }

  private async load(first: boolean): Promise<void> {
    const seq = ++this.loadSeq;
    if (first) await afterPaint(this.pendingTasks); // the dialog paints before the work
    const s = this.stores.stores;
    const collection = await s.collection.load().catch(() => 'unreadable' as const);
    if (seq !== this.loadSeq) return;
    if (collection === 'unreadable') {
      this.records.set(null);
      this.unreadable.set(true);
      return;
    }
    const [tags, folders, decks, sharing, cards, banData] = await Promise.all([
      s.tags.load().catch(() => null),
      s.folders.load().catch(() => null),
      s.decks.list().catch(() => []),
      s.sharing.load().catch(() => null),
      this.cardData.loadCatalog().catch(() => ({ status: 'error' as const })),
      this.cardData.loadBans().catch(() => null),
    ]);
    if (seq !== this.loadSeq) return;
    this.unreadable.set(false);
    this.records.set({ collection, tags: tags ?? EMPTY_TAGS, folders, decks, sharing, catalog: cards.status === 'ok' ? cards.catalog : null, banData });
  }

  // ---------------------------------------------------------------- tiles

  protected cardOf(t: TileModel) {
    return this.view()?.cards.get(t.cardKey);
  }

  protected isPicked(t: TileModel): boolean {
    return placeOf(this.places() ?? [], this.pickOf(t)) >= 0;
  }

  /** FRND-079 (d). */
  protected isHidden(t: TileModel): boolean {
    const view = this.friendView();
    return !!view && !friendsSeeCard(view, this.pickOf(t));
  }

  protected isDisabled(t: TileModel): boolean {
    return !this.places() || this.isHidden(t) || (this.full() && !this.isPicked(t));
  }

  /** The printing as the collection stores it: the server compares that id (FRND-084 (b)). */
  private pickOf(t: TileModel): ProfileCard {
    return { cardKey: t.cardKey, printingId: t.printingId ?? '' };
  }

  protected toggle(t: TileModel): void {
    const places = this.places();
    if (!places || this.saving()) return;
    if (this.isHidden(t)) {
      this.pressedHidden.set(true);
      this.say(DISPLAYED_CARDS_TEXT.hidden);
      return;
    }
    this.pressedHidden.set(false);
    const at = placeOf(places, this.pickOf(t));
    const next = at >= 0 ? clearPlace(places, at) : addToPlaces(places, this.pickOf(t));
    if (!next) return;
    this.change(next, at >= 0 ? DISPLAYED_CARDS_TEXT.removed(t.name) : DISPLAYED_CARDS_TEXT.added(t.name));
  }

  protected onGridKey(e: KeyboardEvent): void {
    const tiles = Array.from(this.host.querySelectorAll<HTMLElement>('app-collection-tile'));
    const index = tiles.indexOf((e.target as HTMLElement).closest<HTMLElement>('app-collection-tile')!);
    if (index < 0) return;
    const second = tiles.findIndex((x) => x.offsetTop !== tiles[0].offsetTop);
    const next = gridMove(e.key, e.ctrlKey || e.metaKey, index, tiles.length, second < 0 ? tiles.length : second);
    if (next === null) return;
    e.preventDefault();
    this.activeId.set(this.results()[next].entryId);
    const tile = tiles[next].querySelector<HTMLElement>('[data-entry]');
    tile?.focus();
    tile?.scrollIntoView?.({ block: 'nearest' });
  }

  protected onGridFocus(e: FocusEvent): void {
    const id = (e.target as HTMLElement).dataset['entry'];
    if (id) this.activeId.set(id);
  }

  // ---------------------------------------------------------------- places (FRND-080 (e))

  protected move(from: number, to: number): void {
    const places = this.places();
    const name = this.slots()[from]?.name;
    if (!places || !name || this.saving()) return;
    this.pressedHidden.set(false);
    this.change(movePlace(places, from, to), DISPLAYED_CARDS_TEXT.moved(name, to + 1));
    afterNextRender(() => this.placeButton(to)?.focus(), { injector: this.injector });
  }

  protected removeAt(at: number): void {
    const places = this.places();
    const name = this.slots()[at]?.name;
    if (!places || !name || this.saving()) return;
    this.pressedHidden.set(false);
    this.change(clearPlace(places, at), DISPLAYED_CARDS_TEXT.removed(name));
    afterNextRender(() => this.focusPlaceFrom(at + 1), { injector: this.injector });
  }

  private change(places: Places, said: string): void {
    this.places.set(places);
    this.saveFailed.set(false);
    this.say(said);
  }

  private placeButton(at: number): HTMLElement | null {
    return this.host.querySelector<HTMLElement>(`[data-place="${at}"]`);
  }

  /** The first filled place from `at` on, else the search box, else the button that ends the dialog. */
  private focusPlaceFrom(at: number): void {
    const next = this.slots().findIndex((p, i) => i >= at && p !== null);
    const button = next < 0 ? null : this.placeButton(next);
    if (button) button.focus();
    else if (this.body()) this.body()!.focus();
    else this.host.querySelector<HTMLElement>('.save, .close-text')?.focus();
  }

  /** Cleared first, so the same words twice are read twice. */
  private say(text: string): void {
    this.status.set('');
    queueMicrotask(() => this.status.set(text));
  }

  // ---------------------------------------------------------------- save (FRND-081)

  protected retry(): void {
    this.saves.retry();
  }

  protected async save(): Promise<void> {
    const places = this.places();
    if (!places || !this.canSave()) return;
    this.saveFailed.set(false);
    const result = await this.saves.save(pickedCards(places));
    if (this.destroyed) return;
    if (result === 'ok') {
      this.saved = true;
      this.sheet.dismiss();
    } else this.saveFailed.set(true);
  }
}
