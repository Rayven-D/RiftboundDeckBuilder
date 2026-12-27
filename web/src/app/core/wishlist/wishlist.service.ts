import { Injectable, inject } from '@angular/core';
import { Subject } from 'rxjs';
import type {
  CardKey,
  PrintingId,
  StoredCollection,
  StoredTags,
  StoredWishlist,
  UserDeck,
  WishlistEntryId,
} from '../../shared/storage/records';
import { CardData } from '../cards/card-data';
import { COPIES_UNREADABLE, Copies } from '../copies/copies.service';
import { computePlaces } from '../copies';
import type { CollectionCatalogView } from '../decks/types';
import { AppStores } from '../storage/app-stores';
import type { BrowserStores } from '../storage/browser-stores';
import type { AddMissingResult, WishlistUndo } from './types';
import {
  AddCardOutcome,
  WISH_TEXT,
  addCard,
  addMissing,
  addMissingNotice,
  applyArrivals,
  emptyWishlist,
  RemoveOneOutcome,
  removeEntry,
  removeOneCard,
  setPrinting,
  setWant,
  undoRecord,
  undoWishlist,
} from './wishlist';

/** SPEC-007 COLL-090: the reason shown while the card data is not loaded (WISH-022, WISH-055). */
/** W9 (H-1423): the disabled Add cards reason when the card data didn't load. */
export const CARD_DATA_REASON = "Card data didn't load.";

/** What an import commit did to the wishlist (WISH-070, WISH-074, WISH-076); kept with the import's Undo. */
export interface ImportWishlistChange {
  /** e in the WISH-074 sentence. */
  removedCount: number;
  undo: WishlistUndo;
}

/**
 * SPEC-016 in the browser (H-727): the stores side of the Wishlist. Every write is one save of the wishlist record
 * through the tracked store (one user action = one debounced `update()`, WISH-092, SYNC-121); none of them is a
 * SYNC-126 major action (WISH-056). An unreadable record (newer or damaged, WISH-083) is never written. The screens are
 * H-728 (Wishlist page) and H-729 (Deck detail "Add missing to wishlist").
 */
@Injectable({ providedIn: 'root' })
export class Wishlist {
  private readonly app = inject(AppStores);
  private readonly cardData = inject(CardData);
  private readonly copies = inject(Copies);
  /** Clock seam for tests. */
  now: () => string = () => new Date().toISOString();
  /** Emits after this service wrote the wishlist. */
  readonly changed = new Subject<void>();

  /** The record (an empty one when there is none yet), or 'unreadable' (WISH-083). */
  async load(stores: BrowserStores = this.app.stores): Promise<StoredWishlist | 'unreadable'> {
    try {
      return (await stores.wishlist.load()) ?? emptyWishlist(this.now());
    } catch {
      return 'unreadable';
    }
  }

  private async save(w: StoredWishlist, stores: BrowserStores = this.app.stores): Promise<void> {
    await stores.wishlist.save(w);
    this.changed.next();
  }

  private async catalog(): Promise<CollectionCatalogView | null> {
    const c = await this.cardData.loadCatalog().catch(() => null);
    return c?.status === 'ok' ? c.catalog : null;
  }

  /** WISH-021: Add (Add cards). 'unavailable' while the record can't be read. */
  async addCard(card: { cardKey: CardKey; defaultPrintingId: PrintingId }): Promise<AddCardOutcome | 'unavailable'> {
    const w = await this.load();
    if (w === 'unreadable') return 'unavailable';
    const r = addCard(w, card, this.now());
    if (r.outcome === 'added') await this.save(r.wishlist);
    return r.outcome;
  }

  /** WISH-028: "Remove 1" in Add cards lowers one entry of the card by 1 (the Any entry first); one save, no Undo. */
  async removeOneCard(cardKey: CardKey): Promise<RemoveOneOutcome | 'unavailable'> {
    const w = await this.load();
    if (w === 'unreadable') return 'unavailable';
    const decks = await this.app.stores.decks.list();
    const r = removeOneCard(w, cardKey, decks, this.now(), await this.app.stores.decks.unreadableIds());
    if (r.outcome !== 'none') await this.save(r.wishlist);
    return r.outcome;
  }

  /** WISH-040 / WISH-043: the Want stepper. */
  async setWant(id: WishlistEntryId, want: number): Promise<boolean> {
    const w = await this.load();
    if (w === 'unreadable') return false;
    const decks = await this.app.stores.decks.list();
    const next = setWant(w, id, want, decks, this.now(), await this.app.stores.decks.unreadableIds());
    if (next !== w) await this.save(next);
    return true;
  }

  /** WISH-012 / WISH-014: the Printing select; returns the merge notice and the entry the details stay on. */
  async setPrinting(
    id: WishlistEntryId,
    choice: PrintingId | 'any',
  ): Promise<{ mergedInto: WishlistEntryId | null; notice: string | null } | 'unavailable'> {
    const catalog = await this.catalog(); // first: it can take a while, and the wishlist read here is saved again
    const w = await this.load();
    if (w === 'unreadable' || !catalog) return 'unavailable';
    const decks = await this.app.stores.decks.list();
    const r = setPrinting(w, id, choice, catalog, decks, this.now(), await this.app.stores.decks.unreadableIds());
    if (r.wishlist !== w) await this.save(r.wishlist);
    return { mergedInto: r.mergedInto, notice: r.notice };
  }

  /** WISH-042: Remove, no confirmation; the returned Undo puts the entry back as it was. */
  async remove(id: WishlistEntryId): Promise<WishlistUndo | 'unavailable'> {
    const w = await this.load();
    if (w === 'unreadable') return 'unavailable';
    const r = removeEntry(w, id, this.now());
    if (r.removed) await this.save(r.wishlist);
    return r.undo;
  }

  /** Undo of Remove or Add missing (WISH-042, WISH-054 (a)): one write; `partial` when an entry had changed since. */
  async undo(undo: WishlistUndo): Promise<{ partial: boolean } | 'unavailable'> {
    const w = await this.load();
    if (w === 'unreadable') return 'unavailable';
    const r = undoWishlist(w, undo, this.now());
    if (r.restored) await this.save(r.wishlist);
    return { partial: r.partial };
  }

  /**
   * WISH-050…056: Add missing on Deck detail, one click, one write, no dialog. `unavailable` carries the WISH-055 reason
   * (wishlist unreadable, folders unreadable (COPY-026), card data not loaded). Works on read-only decks (it doesn't
   * change the deck): the deck list leaves a newer record out (DECK-091), so the page passes it as `readOnlyDeck`.
   */
  async addMissing(
    deckId: string,
    readOnlyDeck?: UserDeck,
  ): Promise<
    | { status: 'done'; result: AddMissingResult; notice: { kind: 'success' | 'info'; text: string }; undo: WishlistUndo }
    | { status: 'unavailable'; reason: string }
  > {
    const input = await this.copies.input(); // first: it waits for the card data, and the wishlist read here is saved again
    const w = await this.load();
    if (w === 'unreadable') return { status: 'unavailable', reason: WISH_TEXT.addMissingUnreadable };
    if (!input) return { status: 'unavailable', reason: COPIES_UNREADABLE };
    if (!input.catalog) return { status: 'unavailable', reason: CARD_DATA_REASON };
    const extra = readOnlyDeck && !input.decks.some((d) => d.id === readOnlyDeck.id) ? readOnlyDeck : null;
    const decks = extra ? [...input.decks, extra] : input.decks;
    const places = computePlaces(
      extra ? { ...input, decks, readOnlyDeckIds: new Set([...(input.readOnlyDeckIds ?? []), extra.id]) } : input,
    );
    const keptDeckIds = await this.app.stores.decks.unreadableIds();
    const r = addMissing(
      { wishlist: w, decks, keptDeckIds, places, catalog: input.catalog, banStatus: () => 'unknown' },
      deckId,
      this.now(),
    );
    if (r.wishlist !== w) await this.save(r.wishlist);
    return {
      status: 'done',
      result: r.result,
      notice: addMissingNotice(r.result),
      undo: undoRecord(w, r.wishlist),
    };
  }

  /**
   * WISH-070…076: the automatic update of an import commit, run inside the commit's save (after the collection is
   * written) on the same stores. Skipped while the record is unreadable (WISH-083: never applied later). Not a major
   * action itself: the import's own SYNC-126 pass pushes it (WISH-092). Returns null when nothing changed.
   */
  async applyImport(
    stores: BrowserStores,
    before: StoredCollection | null,
    after: StoredCollection,
    tags: StoredTags | null,
    decks: readonly UserDeck[],
    catalog: CollectionCatalogView | null,
  ): Promise<ImportWishlistChange | null> {
    let w: StoredWishlist | null;
    try {
      w = await stores.wishlist.load();
    } catch {
      return null; // WISH-083
    }
    if (!w || !w.entries.length) return null;
    const noTags: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
    const kept = await stores.decks.unreadableIds();
    const r = applyArrivals(w, before, after, tags ?? noTags, decks, this.now(), catalog, kept);
    if (r.wishlist === w) return null;
    await stores.wishlist.save(r.wishlist);
    this.changed.next();
    return { removedCount: r.result.removedCount, undo: undoRecord(w, r.wishlist) };
  }

  /** WISH-076: the import's Undo restores each entry the commit counted down or removed, when unchanged since. */
  async undoImport(stores: BrowserStores, change: ImportWishlistChange): Promise<void> {
    let w: StoredWishlist | null;
    try {
      w = await stores.wishlist.load();
    } catch {
      return; // WISH-083: never overwritten
    }
    const r = undoWishlist(w ?? emptyWishlist(this.now()), change.undo, this.now());
    if (!r.restored) return;
    await stores.wishlist.save(r.wishlist);
    this.changed.next();
  }
}
