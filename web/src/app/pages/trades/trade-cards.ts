import { displayName } from '../../core/cards/display-names';
import { DestroyRef, Injectable, Injector, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CardData } from '../../core/cards/card-data';
import { computePlaces } from '../../core/copies/copies';
import type { PlacesView } from '../../core/copies/types';
import { deckLocksFrom, type AnyLock, type CollectionCatalogView } from '../../core/decks';
import { printingOf } from '../../core/decks/printing-of';
import { AppStores } from '../../core/storage/app-stores';
import { printingLabelOf } from '../../core/wishlist/wishlist';
import { keepingFocus } from '../../shared/keep-focus';
import type { StoredCollection, StoredFolders, StoredTags, UserDeck } from '../../shared/storage/records';
import { TRADE_TEXT, type TakeOrderInfo } from '../../shared/trades/trade-screen';
import type { TradeLine } from '../../shared/trades/trades';

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };

interface Mine {
  collection: StoredCollection | null;
  folders: StoredFolders | null;
  decks: UserDeck[];
  locks: readonly AnyLock[];
}

/** Friends finding 11 (H-1423): a cardKey (lower-case name key) shown as a name. */
export const readableKey = (cardKey: string): string => cardKey.replace(/(^|[\s\-(])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/**
 * H-834: what the trade screens need from the viewer's own data and the card data: the catalog (names, printing labels,
 * art), the viewer's places (TRADE-011's counts, TRADE-013's source note) and the folder / deck facts of the TRADE-091
 * take order. Provided per page; read again after every local write (a sync pull after an accept, TRADE-102). The catalog
 * alone is read again when it changes (the stand-in list arrived, H-1776): the page's own state (lines, picker) stays.
 * Tags are left out on purpose: "exclude from decks" doesn't limit trading (TRADE-011, TRADE-080).
 */
@Injectable()
export class TradeCards {
  private readonly app = inject(AppStores);
  private readonly cardData = inject(CardData);
  private readonly injector = inject(Injector);
  private catalogSeq = 0;

  readonly catalog = signal<CollectionCatalogView | null>(null);
  readonly catalogFailed = signal(false);
  private readonly mine = signal<Mine | null>(null);
  /** The viewer's records have been read once. */
  readonly mineLoaded = computed(() => this.mine() !== null);

  readonly places = computed((): PlacesView | null => {
    const m = this.mine();
    const catalog = this.catalog();
    if (!m || !catalog) return null;
    return computePlaces({
      collection: m.collection ?? { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards: {} },
      tags: EMPTY_TAGS,
      folders: m.folders ?? { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null },
      decks: m.decks,
      locks: { schemaVersion: 3, updatedAt: '', locks: deckLocksFrom(m.locks, m.decks) },
      catalog,
    });
  });

  /** TRADE-091: folder and deck facts for the take order and the place names. */
  readonly info = computed((): TakeOrderInfo => {
    const m = this.mine();
    const places = this.places();
    const folders: TakeOrderInfo['folders'] = {};
    for (const f of m?.folders?.folders ?? []) folders[f.id] = { name: f.name, useForDecks: f.useForDecks, createdAt: f.createdAt };
    const decks: TakeOrderInfo['decks'] = {};
    for (const d of m?.decks ?? []) {
      decks[d.id] = { name: d.name, createdAt: d.createdAt, updatedAt: d.updatedAt, copiesUpdatedAt: d.copiesUpdatedAt, locked: !!places?.byDeck[d.id]?.locked };
    }
    return { folders, decks };
  });

  constructor() {
    void this.loadCatalog();
    void this.readMine();
    const sub = this.app.written.subscribe(() => void this.readMine());
    this.cardData.sourceChanged.pipe(takeUntilDestroyed()).subscribe(() => void this.loadCatalog());
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      this.catalogSeq++; // a load still running changes nothing
    });
  }

  private async loadCatalog(): Promise<void> {
    const seq = ++this.catalogSeq;
    const r = await this.cardData.loadCatalog().catch(() => ({ status: 'error' as const }));
    if (seq !== this.catalogSeq) return;
    if (r.status === 'ok') {
      keepingFocus(this.injector, () => this.catalog.set(r.catalog));
      this.catalogFailed.set(false);
    } else if (!this.catalog()) this.catalogFailed.set(true);
  }

  /** SPEC-021 PRICE-145 (H-1776): the trade's lines, once the card data is there; ids it doesn't know may cause a re-read. */
  checkPrintings(lines: readonly Pick<TradeLine, 'cardKey' | 'copyKey'>[]): void {
    if (this.catalog() && lines.length) this.cardData.checkPrintings(lines);
  }

  /** Reads the viewer's records again (also after an accept's sync). */
  async readMine(): Promise<void> {
    const s = this.app.stores;
    const [collection, folders, decks, locks] = await Promise.all([
      s.collection.load().catch(() => null),
      s.folders.load().catch(() => null),
      s.decks.list().catch(() => []),
      s.locks.load().catch(() => null),
    ]);
    this.mine.set({ collection, folders, decks, locks: locks?.locks ?? [] });
  }

  /**
   * The card's name. Friends finding 11 (H-1423): a card the viewer's card data doesn't know reads as a name, its key
   * in title case ("ashen charge 1081" → "Ashen Charge 1081"), not the lower-case key.
   */
  name(cardKey: string): string {
    const card = this.catalog()?.cards[cardKey];
    return card ? displayName(card) : readableKey(cardKey);
  }

  /** SPEC-007 COLL-101 (e): the printing label; "Printing not specified" for `u`. */
  printing(copyKey: string, cardKey?: string): string {
    if (copyKey === 'u') return TRADE_TEXT.printingNotSpecified;
    const catalog = this.catalog();
    return (catalog && printingLabelOf(catalog, copyKey, cardKey)) ?? copyKey.split('!')[0]; // CARD-082: never the part from "!"
  }

  /** TRADE-150 v0.1.19 (H-1212, plain text B6): "`<card name>` (`<printing label>`)" ("(no printing)" for `u`). */
  label(cardKey: string, copyKey: string): string {
    return `${this.name(cardKey)} (${copyKey === 'u' ? 'no printing' : this.printing(copyKey, cardKey)})`;
  }

  /** TRADE-020 / SPEC-001 CARD-086: the art is a stand-in's; false for `u`, which shows the default printing. */
  standIn(cardKey: string, copyKey: string): boolean {
    const catalog = this.catalog();
    return copyKey !== 'u' && !!catalog && printingOf(catalog, cardKey, copyKey)?.standIn === true;
  }

  /** The art of the printing (or the card's default printing for `u`). */
  thumb(cardKey: string, copyKey: string): string | null {
    const catalog = this.catalog();
    if (!catalog) return null;
    const id = copyKey === 'u' ? catalog.cards[cardKey]?.defaultPrintingId : copyKey;
    return (id && printingOf(catalog, cardKey, id)?.art.thumbnailUrl) || null;
  }
}
