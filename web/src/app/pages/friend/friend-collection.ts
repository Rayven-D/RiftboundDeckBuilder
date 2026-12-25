import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { computePlaces } from '../../core/copies/copies';
import { type BanListFile, type CollectionCatalogView, printingOf } from '../../core/decks';
import { AppStores } from '../../core/storage/app-stores';
import type { StoredCollection, StoredPrintingCodes, StoredTags } from '../../shared/storage/records';
import { PHONE as SHEET_PHONE, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import {
  CARD_DIALOG_TITLE_ID,
  CardDialog,
  type CardDialogData,
  type CardDialogResult,
} from '../../shared/collection/card-dialog';
import { CollectionTile } from '../../shared/collection/collection-tile';
import { buildCollectionView, cardDetail } from '../../shared/collection/collection-view';
import { PlaceRail } from '../../shared/collection/place-rail';
import {
  parsePlace,
  placeParam,
  cardPlaceDetail,
  copyKeyOf,
  deckBandOf,
  placeName,
  placeTiles,
  railRows,
  type DeckBand,
  type PlaceNames,
  type PlaceSel,
} from '../../shared/collection/places-view';
import { foldName } from '../../shared/deck/deck-list';
import { filterByNameOrNumber } from '../../shared/search/card-number';
import { EmptyState } from '../../shared/empty-state';
import {
  FRIEND_TEXT,
  askQuery,
  sendable,
  type FriendStores,
  type FriendView,
} from '../../shared/friends/friend-view';

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const EMPTY_CODES: StoredPrintingCodes = { schemaVersion: 1, updatedAt: '', codes: {} };

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const samePlace = (a: PlaceSel, b: PlaceSel): boolean =>
  a.kind === b.kind && (a.kind !== 'folder' || (b.kind === 'folder' && a.folderId === b.folderId));

/**
 * SPEC-018 FRND-050, FRND-051, FRND-054, FRND-058 (H-860; Brief H-830 §5.2): a friend's collection, read-only. The
 * friend's visible copies go through the owner's own engines (`buildCollectionView`, `computePlaces`), so the place
 * rail (Master collection, Card Inbox, In decks, the visible folders), the tiles with their `×N` badge and the deck
 * band ("2 in Jinx Aggro", the "in a deck" marker; locked decks show in the card dialog with the lock) read as on your
 * own Collection. No New folder, Move, Remove, Delete, Hide or Select. The card dialog opens in friend mode with Ask
 * for this card (SPEC-019).
 */
@Component({
  selector: 'app-friend-collection',
  imports: [CollectionTile, EmptyState, PlaceRail],
  template: `
    @if (!catalog()) {
      <p class="muted" role="status">Loading…</p>
    } @else if (total() === 0) {
      <app-empty-state [message]="text.emptyCollection" />
    } @else {
      <div class="layout" [class.layout--rail]="wide()">
        @if (wide()) {
          <app-place-rail class="rail" [rows]="rows()" [active]="place()" [showFolders]="false" [baseHref]="'/friends/' + uid() + '/collection'" (picked)="pick($event)" />
        }
        <div class="main">
          <div class="toolbar">
            @if (!wide()) {
              <label class="place-select">
                <span class="visually-hidden">Place</span>
                <select [value]="placeIndex()" (change)="pickIndex($any($event.target).value)">
                  @for (r of rows(); track $index) {
                    <option [value]="$index">{{ r.name }} ({{ r.count }})</option>
                  }
                </select>
              </label>
            }
            <label class="search">
              <span class="visually-hidden">{{ text.search }}</span>
              <input type="search" [placeholder]="text.search" [value]="query()" (input)="query.set($any($event.target).value)" />
            </label>
          </div>
          <h2 class="place-heading">{{ placeLabel() }}</h2>
          <p class="count-line" role="status">{{ countLine() }}</p>
          @if (tiles().length === 0) {
            <p class="muted">{{ text.noMatch }}</p>
          } @else {
            <div class="grid" role="list" [attr.aria-label]="placeLabel()">
              @for (t of tiles(); track t.entryId; let i = $index) {
                <app-collection-tile
                  [tile]="t"
                  [card]="cardOf(t.cardKey)"
                  [band]="bandOf(t.entryId)"
                  [eager]="i < 6"
                  [setSize]="tiles().length"
                  [posInSet]="i + 1"
                  (open)="openCard(t.entryId)"
                />
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './friend-sections.scss',
})
export class FriendCollection {
  readonly view = input.required<FriendView>();
  readonly stores = input.required<FriendStores>();
  readonly catalog = input<CollectionCatalogView | null>(null);
  readonly banData = input<BanListFile | null>(null);
  readonly uid = input.required<string>();
  readonly name = input.required<string>();

  private readonly dialog = inject(MatDialog);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly appStores = inject(AppStores);
  protected readonly text = FRIEND_TEXT;
  protected readonly wide = toSignal(this.breakpoints.observe('(min-width: 64rem)').pipe(map((s) => s.matches)), { initialValue: false });
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly rawPlace = toSignal(this.route.queryParamMap.pipe(map((p) => p.get('in'))), { initialValue: null });
  /** H-902: the place is the `in` of the address (as on your own Collection), so Back, a new tab and a copied link work. */
  protected readonly place = computed<PlaceSel>(() => parsePlace(this.rawPlace(), this.stores().folders.folders).place);
  protected readonly query = signal('');
  /** The viewer's own collection, for "You own N of this card" (never sent anywhere, FRND-056). */
  private readonly mine = signal<StoredCollection | null>(null);

  constructor() {
    void this.appStores.stores.collection.load().then(
      (c) => this.mine.set(c),
      () => this.mine.set(null),
    );
  }

  private readonly model = computed(() => {
    const catalog = this.catalog();
    if (!catalog) return null;
    const st = this.stores();
    const ownership = { collection: st.collection, tags: EMPTY_TAGS, printingCodes: EMPTY_CODES, catalog };
    const view = buildCollectionView({ ownership, decks: st.decks, locks: st.locks.locks, folders: st.folders, banData: this.banData(), today: localToday() });
    const places = computePlaces({ collection: st.collection, tags: EMPTY_TAGS, folders: st.folders, decks: st.decks, locks: st.locks, catalog });
    const labels = new Map(view.tiles.map((t) => [`${t.cardKey}|${copyKeyOf(t.entryId)}`, t.printingLabel] as const));
    const names: PlaceNames = {
      folders: st.folders.folders,
      decks: st.decks,
      locked: new Set(st.locks.locks.map((l) => l.deckId)),
      tags: EMPTY_TAGS,
      printingLabel: (cardKey, ck) => labels.get(`${cardKey}|${ck}`) ?? (ck === 'u' ? 'Printing not specified' : ck),
    };
    return { view, places, names, deckNames: new Map(st.decks.map((d) => [d.id, d.name] as const)) };
  });

  protected readonly total = computed(() => this.model()?.view.tiles.length ?? 0);
  protected readonly rows = computed(() => {
    const m = this.model();
    return m ? railRows(m.view.totals.copies, m.places, this.stores().folders.folders) : [];
  });
  protected readonly placeIndex = computed(() => String(Math.max(0, this.rows().findIndex((r) => samePlace(r.sel, this.place())))));
  protected readonly placeLabel = computed(() => placeName(this.place(), this.stores().folders.folders));
  protected readonly tiles = computed(() => {
    const m = this.model();
    if (!m) return [];
    const all = placeTiles(m.view, m.places, this.place());
    const catalog = this.catalog();
    const printing = (t: (typeof all)[number]) => (catalog && t.printingId ? printingOf(catalog, t.cardKey, t.printingId) : undefined);
    return filterByNameOrNumber(
      all,
      this.query(),
      // SEARCH-015 (b) (v0.8.3): also the special sets (CARD-093) of the tiles shown.
      catalog ? [...catalog.sets.map((x) => x.code), ...all.map(printing).flatMap((p) => (p?.setName ? [p.setCode] : []))] : [],
      (t) => t.name,
      printing,
      foldName,
      (t) => catalog?.cards[t.cardKey],
    );
  });
  /** Brief §5.2: "Ana has 375 copies of 50 cards" (the tiles shown). */
  protected readonly countLine = computed(() => {
    const ts = this.tiles();
    return FRIEND_TEXT.countLine(ts.reduce((s, t) => s + t.count, 0), new Set(ts.map((t) => t.cardKey)).size);
  });
  /** COLL-115 / FRND-054: the deck band in Master and In decks. */
  private readonly bands = computed((): ReadonlyMap<string, DeckBand | null> | null => {
    const m = this.model();
    const kind = this.place().kind;
    if (!m || (kind !== 'master' && kind !== 'decks')) return null;
    const out = new Map<string, DeckBand | null>();
    for (const t of this.tiles()) {
      const b = deckBandOf(m.places, m.deckNames, t.cardKey, copyKeyOf(t.entryId));
      out.set(t.entryId, b.copies > 0 ? b : null);
    }
    return out;
  });

  protected bandOf(entryId: string): DeckBand | null {
    return this.bands()?.get(entryId) ?? null;
  }

  protected cardOf(cardKey: string) {
    return this.model()?.view.cards.get(cardKey);
  }

  protected pick(sel: PlaceSel): void {
    if (samePlace(sel, this.place())) return;
    void this.router.navigate([], { relativeTo: this.route, queryParams: { in: placeParam(sel) }, queryParamsHandling: 'merge' });
  }

  protected pickIndex(i: string): void {
    const r = this.rows()[Number(i)];
    if (r) this.pick(r.sel);
  }

  /** FRND-054 / FRND-058: the read-only card dialog (brief §5.2): no Move, Remove, Delete or Hide. */
  protected openCard(entryId: string): void {
    const name = this.name();
    const uid = this.uid();
    const data: CardDialogData = {
      entryId,
      // FRND-071 (f) / COLL-136: Previous / Next on every screen size (the step bar on the phone sheet).
      stepping: true,
      detail: (id) => {
        const m = this.model();
        const d = m ? cardDetail(m.view, id) : null;
        return d ? { ...d, excludedLine: null, ownedHeading: d.ownedHeading ? FRIEND_TEXT.ownsAll(d.card.owned) : null } : null;
      },
      neighbour: (id, step) => {
        const ts = this.tiles();
        const i = ts.findIndex((t) => t.entryId === id);
        return i < 0 ? null : (ts[i + step]?.entryId ?? null);
      },
      places: (id) => {
        const m = this.model();
        const tile = m?.view.tiles.find((t) => t.entryId === id);
        if (!m || !tile) return null;
        const d = cardPlaceDetail(m.places, m.names, this.place(), tile.cardKey, copyKeyOf(id));
        return { ...d, canMove: false, remove: null, deleteLabel: null, needs: [] };
      },
      friend: {
        uid,
        name,
        askText: FRIEND_TEXT.ask,
        whereHeading: FRIEND_TEXT.whereHeading,
        ownLine: (cardKey) => {
          const n = this.mine()?.cards[cardKey]?.quantity ?? 0;
          return n > 0 ? FRIEND_TEXT.youOwn(n) : FRIEND_TEXT.youDontOwn;
        },
        ask: (id) => {
          const m = this.model();
          const tile = m?.view.tiles.find((t) => t.entryId === id);
          if (!m || !tile) return null;
          const ck = copyKeyOf(id);
          // This tile's own id only (no catalog): the trade asks for exactly that copy key, and each id has its own tile.
          const s = sendable(m.places, tile.cardKey, ck);
          if (s.owned === 0) return null;
          if (s.count === 0) return { locked: FRIEND_TEXT.allLocked };
          return { query: askQuery(uid, tile.cardKey, ck), label: FRIEND_TEXT.askName(tile.name, tile.printingLabel) };
        },
      },
    };
    const ref = this.dialog.open<CardDialog, CardDialogData, CardDialogResult>(CardDialog, {
      data,
      ariaLabelledBy: CARD_DIALOG_TITLE_ID,
      restoreFocus: false,
      ...cardDialogConfig(this.breakpoints.isMatched(SHEET_PHONE), {
        width: this.wide() ? 'min(56rem, calc(100vw - 2 * var(--content-gutter)))' : 'min(40rem, calc(100vw - 2 * var(--content-gutter)))',
        maxHeight: 'min(90svh, 52rem)',
      }),
    });
    // FRND-071 (b) / COLL-136 (g): focus returns to the tile of the card last shown (the pressed one if it is gone).
    ref.afterClosed().subscribe((r) => {
      if (r?.navigated) return;
      const ts = this.tiles();
      const shown = r?.entryId ?? ref.componentInstance?.entryId() ?? entryId;
      const target = ts.find((t) => t.entryId === shown) ?? ts.find((t) => t.entryId === entryId) ?? ts[0];
      if (!target) return;
      const el = this.host.querySelector<HTMLElement>(`[data-entry="${CSS.escape(target.entryId)}"]`);
      el?.scrollIntoView?.({ block: 'nearest' });
      el?.focus();
    });
  }
}
