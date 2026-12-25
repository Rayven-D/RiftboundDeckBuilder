/** SPEC-018 FRND-075, FRND-076 (H-1883): what a friend's tile shows of their view. Pure: no Angular, no storage. */
import { displayName } from '../../core/cards/display-names';
import { printingOf } from '../../core/decks/printing-of';
import type { CardKey, CollectionCatalogView, PrintingId } from '../../core/decks/types';
import type { FriendView } from './friend-view';

/** FRND-076: never more than this many pictures. */
export const MAX_TILE_PICTURES = 3;

export interface TilePicture {
  /** Unique on a tile: two printings of one card can both be picked. */
  readonly printingId: string;
  readonly name: string;
  readonly imageUrl: string;
  /** A Battlefield is turned a quarter clockwise. */
  readonly turned: boolean;
}

/** FRND-075 (c): "3 decks", "306 copies", "7 wanted"; a part at 0 is left out, all at 0 is "Nothing shared yet.", or nothing when parts of the view couldn't be read. */
export function tileCounts(view: FriendView): string[] {
  const decks = view.decks.length;
  const copies = Object.values(view.collection).reduce((sum, byKey) => sum + Object.values(byKey).reduce((s, n) => s + n, 0), 0);
  const wanted = view.wishlist.reduce((s, w) => s + w.want, 0);
  const num = (n: number) => n.toLocaleString('en-US');
  const parts: string[] = [];
  if (decks) parts.push(`${num(decks)} ${decks === 1 ? 'deck' : 'decks'}`);
  if (copies) parts.push(`${num(copies)} ${copies === 1 ? 'copy' : 'copies'}`);
  if (wanted) parts.push(`${num(wanted)} wanted`);
  return parts.length || view.partial ? parts : ['Nothing shared yet.'];
}

/**
 * FRND-076: the pictures, first on top. The first step that gives a picture wins; steps are never mixed.
 * (a) The cards the friend picked (`profileCards`, H-1892), in their order, exactly the picked printing.
 * (b) The Legends of the decks you may see, in deck order, each once, in their default printing.
 * (c) None: the tile shows the initial.
 */
export function tilePictures(view: FriendView, catalog: CollectionCatalogView): TilePicture[] {
  const picked = pictures(view.profileCards ?? [], catalog);
  return picked.length ? picked : legendPictures(view, catalog);
}

function legendPictures(view: FriendView, catalog: CollectionCatalogView): TilePicture[] {
  const keys = new Set(view.decks.flatMap((d) => (d.legend ? [d.legend.cardKey] : [])));
  return pictures(
    [...keys].flatMap((cardKey) => {
      const card = catalog.cards[cardKey];
      return card ? [{ cardKey, printingId: card.defaultPrintingId }] : [];
    }),
    catalog,
  );
}

/** Up to three pictures; a card or printing the card data doesn't know, or one without an image, is skipped. */
function pictures(picks: readonly { cardKey: CardKey; printingId: PrintingId }[], catalog: CollectionCatalogView): TilePicture[] {
  const out: TilePicture[] = [];
  for (const { cardKey, printingId } of picks) {
    const card = catalog.cards[cardKey];
    const printing = card && printingOf(catalog, cardKey, printingId);
    if (!printing?.art.thumbnailUrl) continue;
    out.push({
      printingId: printing.printingId,
      name: displayName(card),
      imageUrl: printing.art.thumbnailUrl,
      turned: card.category === 'battlefield',
    });
    if (out.length === MAX_TILE_PICTURES) break;
  }
  return out;
}
