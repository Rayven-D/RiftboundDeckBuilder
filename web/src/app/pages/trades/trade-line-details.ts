import type { MatDialog } from '@angular/material/dialog';
import { landscapeFor } from '../../shared/collection/collection-view';
import type { FriendCardRow } from '../../shared/friends/friend-wish-details';
import { openFriendWishDialog } from '../../shared/friends/friend-wish-dialog';
import { focusHeading } from '../../shared/trades/focus-heading';
import type { Side } from '../../shared/trades/trade-screen';
import type { TradeLine } from '../../shared/trades/trades';
import type { TradeCards } from './trade-cards';

/** What a line of the trade page and of the editor has in common. */
export interface DetailsLine {
  readonly side: Side;
  readonly line: TradeLine;
  readonly name: string;
  readonly printing: string;
  readonly standIn: boolean;
  readonly thumb: string | null;
}

/** The line's id on its page (`data-line`): a card and printing can be on both sides. */
export const lineId = (side: Side, l: Pick<TradeLine, 'cardKey' | 'copyKey'>): string => `${side}|${l.cardKey}|${l.copyKey}`;

/** A Battlefield's art lies on its side: it is shown whole in the small upright frame, as on the trade tiles. */
export const lineLandscape = (cards: TradeCards, cardKey: string): boolean | null => landscapeFor(cards.catalog()?.cards[cardKey]?.category);

/** TRADE-021 (b): "× 2", the printing and its price; no ownership. `u` is priced as the card's default printing. */
function detailsRow(cards: TradeCards, l: DetailsLine): FriendCardRow {
  const { cardKey, copyKey, count } = l.line;
  const printingId = copyKey === 'u' ? (cards.catalog()?.cards[cardKey]?.defaultPrintingId ?? null) : copyKey;
  return {
    id: lineId(l.side, l.line),
    cardKey,
    name: l.name,
    imageUrl: l.thumb,
    standInPicture: l.standIn,
    amount: `× ${count}`,
    printing: l.printing,
    printingLabel: printingId ? cards.printing(printingId, cardKey) : l.printing,
    printingId,
    mine: null,
  };
}

/**
 * TRADE-021 (H-1883): the read-only card details of a line, in the dialog of a friend's Wishlist. `lines` = Sending, then
 * Receiving, read live. Closing returns focus to the line shown last; if it has left the trade, to the page's h1.
 */
export function openLineDetails(dialog: MatDialog, phone: boolean, cards: TradeCards, host: HTMLElement, lines: () => readonly DetailsLine[], id: string): void {
  const rows = () => lines().map((l) => detailsRow(cards, l));
  openFriendWishDialog(
    dialog,
    phone,
    {
      entryId: id,
      row: (rowId) => rows().find((r) => r.id === rowId) ?? null,
      neighbour: (rowId, step) => {
        const ids = lines().map((l) => lineId(l.side, l.line));
        const i = ids.indexOf(rowId);
        return i < 0 ? null : (ids[i + step] ?? null);
      },
      catalog: () => cards.catalog(),
    },
    (rowId) => {
      const line = host.querySelector<HTMLElement>(`[data-line="${CSS.escape(rowId)}"]`);
      line?.focus();
      return !!line || (rowId === id && focusHeading(host));
    },
  );
}
