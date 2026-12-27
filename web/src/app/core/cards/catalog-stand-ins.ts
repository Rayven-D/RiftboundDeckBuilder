/**
 * SPEC-001 CARD-080 to CARD-093, SPEC-021 PRICE-145 (H-1764): keeps the snapshot catalog joined to the stand-in list this
 * browser holds. Never waits for a read: the catalog comes with the cached list at once, and `changed` emits when a
 * newer list gives other printings.
 */
import { Injectable, inject } from '@angular/core';
import type { StandInDoc } from '@shared/stand-ins';
import { Subject } from 'rxjs';
import { withStandIns } from '../../shared/cards/stand-ins';
import { isTestCollection } from '../../shared/collection/test-data';
import { printingOf } from '../decks/printing-of';
import type { CollectionCatalogView } from '../decks/types';
import { StandInData } from '../prices/stand-in-data';
import { StandInPrices } from '../prices/stand-in-prices';
import { AppStores } from '../storage/app-stores';

/** What the printings come from: a list that differs only in prices and dates gives the same ones. */
const shapeOf = (d: StandInDoc | null): string =>
  d ? JSON.stringify([d.enabled, d.was, Object.entries(d.s).map(([id, e]) => [id, e?.set, e?.number, e?.cardKey, e?.gone, e?.promo])]) : '';

@Injectable({ providedIn: 'root' })
export class CatalogStandIns {
  private readonly list = inject(StandInData);
  private readonly prices = inject(StandInPrices);
  private readonly app = inject(AppStores);
  private made: { base: CollectionCatalogView; doc: StandInDoc | null; view: CollectionCatalogView } | null = null;
  /** The printings changed: pages read the catalog again. */
  readonly changed = new Subject<void>();

  constructor() {
    this.list.changed.subscribe(() => {
      const old = this.made;
      if (!old) return;
      const doc = this.list.doc();
      const join = withStandIns(old.base, doc);
      this.prices.map.set(join.prices);
      const same = shapeOf(old.doc) === shapeOf(doc);
      this.made = { base: old.base, doc, view: same ? old.view : join.view };
      if (!same) this.changed.next();
    });
  }

  /** The catalog with stand-ins (`base` itself without a usable list); asks for the list (PRICE-145). */
  apply(base: CollectionCatalogView): CollectionCatalogView {
    this.list.want();
    const doc = this.list.doc();
    if (!this.made || this.made.base !== base || this.made.doc !== doc) {
      const join = withStandIns(base, doc);
      this.prices.map.set(join.prices);
      this.made = { base, doc, view: join.view };
    }
    void this.rereadForStored(this.made.view);
    return this.made.view;
  }

  /** PRICE-145 Early re-read: ids of a trade's lines that resolve to no printing (H-1776); the list keeps the limits. */
  checkPrintings(lines: readonly { cardKey: string; copyKey: string }[]): void {
    const view = this.made?.view;
    if (!view || !this.list.mayReread()) return;
    const unknown = lines.filter((l) => l.copyKey !== 'u' && !printingOf(view, l.cardKey, l.copyKey));
    this.list.reread([...new Set(unknown.map((l) => l.copyKey))]);
  }

  /** PRICE-145 Early re-read: stored printing ids of the collection and the wishlist that resolve to no printing. */
  private async rereadForStored(view: CollectionCatalogView): Promise<void> {
    if (!this.list.mayReread()) return;
    try {
      const stores = this.app.stores.raw;
      const [collection, wishlist] = await Promise.all([stores.collection.load(), stores.wishlist.load()]);
      const ids = new Set<string>();
      if (!isTestCollection(collection)) {
        for (const [cardKey, card] of Object.entries(collection?.cards ?? {})) {
          for (const id of Object.keys(card.byPrinting)) if (!printingOf(view, cardKey, id)) ids.add(id);
        }
      }
      for (const e of wishlist?.entries ?? []) if (!e.anyPrinting && !printingOf(view, e.cardKey, e.printingId)) ids.add(e.printingId);
      this.list.reread([...ids]);
    } catch {
      // Unreadable records are the page's to report (COLL-071).
    }
  }
}
