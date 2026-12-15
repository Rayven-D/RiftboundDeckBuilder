import { MARK_KINDS } from '@shared/marks';
import type { CardKey, IsoDateTime, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import { CopiesLedger, deckListOrder, deckPlace, folderOrder, folderPlace } from './copies';
import type { MarkRelabel, PlaceRef, PlacesInput } from './types';

/**
 * SPEC-015 0.10 COPY-109 (H-1521): placing marks, the one-time migration and the repair. RJ 2026-12-14, chat: "B. Track
 * where the foils are"; Card Inbox first, the mark order, the kind order, the relabel rule and the silent write are
 * *default, proposed* (Open question 30).
 *
 * For each card k and copy key c, I(x) is Card Inbox's count of kind x (COPY-108 (a): the collection's `marks` minus
 * every folder's and deck's; I(unmarked) = inNone − I(f) − I(p) − I(fp)). When any I(x) < 0, copies are **relabelled
 * where they are** (no copy moves): step 1, for each marked kind x (f, p, fp) with I(x) < 0, −I(x) copies of kind x in
 * folders and decks become unmarked; step 2, while I(unmarked) < 0, an unmarked copy in a folder or deck becomes the
 * first marked kind x (f, p, fp) with I(x) > 0. Places are taken in **mark order**: folders in folder order (COPY-014),
 * then decks in Decks list order (OWN-005), locked and read-only decks included. Pure.
 */
export function placeMarks(input: Pick<PlacesInput, 'collection' | 'folders' | 'decks'>): { relabels: MarkRelabel[] } {
  return run(input).relabels;
}

function run(input: Pick<PlacesInput, 'collection' | 'folders' | 'decks'>) {
  const L = new CopiesLedger(input.collection, input.folders, input.decks);
  const seen = new Set<string>();
  const decks = deckListOrder(input.decks.filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true))));
  const places: PlaceRef[] = [...folderOrder(input.folders.folders).map((f) => folderPlace(f.id)), ...decks.map((d) => deckPlace(d.id))];
  const relabels: MarkRelabel[] = [];

  // Only cards with a marked copy somewhere can break the rule.
  const cards = new Set<CardKey>();
  for (const [k, c] of Object.entries(input.collection.cards)) if (c.marks && Object.keys(c.marks).length) cards.add(k);
  for (const m of [...L.folderMarks.values(), ...L.deckMarks.values()]) for (const k of m.keys()) cards.add(k);

  for (const k of [...cards].sort()) {
    for (const ck of [...L.copyKeys(k)].sort()) {
      const I = (x: (typeof MARK_KINDS)[number]) => L.inboxMarkRaw(k, ck, x);
      const unmarked = () => L.inNone(k, ck) - MARK_KINDS.reduce((s, x) => s + I(x), 0);
      const relabel = (place: PlaceRef, from: MarkRelabel['from'], to: MarkRelabel['to'], count: number) => {
        L.relabel(place, k, ck, from, to, count);
        relabels.push({ cardKey: k, copyKey: ck, place, from, to, count });
      };
      // Step 1: Card Inbox can't hold fewer than 0 copies of a marked kind.
      for (const x of MARK_KINDS) {
        for (const place of places) {
          const need = -I(x);
          if (need <= 0) break;
          const t = Math.min(need, L.kindAt(place, k, ck, x));
          if (t > 0) relabel(place, x, 'n', t);
        }
      }
      // Step 2: Card Inbox can't hold fewer than 0 unmarked copies.
      for (const x of MARK_KINDS) {
        for (const place of places) {
          const short = -unmarked();
          if (short <= 0) break;
          const t = Math.min(short, I(x), L.kindAt(place, k, ck, 'n'));
          if (t > 0) relabel(place, 'n', x, t);
        }
      }
    }
  }
  return { L, relabels: { relabels } };
}

/**
 * COPY-109 on stored records (the app's settle after every load and write, and the sync engine after a pull): runs
 * `placeMarks` and writes the relabels into the folders record and every deck whose `copyMarks` changed, stamped `now`
 * (a deck's `copiesUpdatedAt`, COPY-101, so the Decks list order does not move). Null when nothing changes or the
 * collection is unreadable. No notice (COPY-109).
 */
export function placeMarksStored(args: {
  collection: StoredCollection | null;
  folders: StoredFolders | null;
  decks: readonly UserDeck[];
  now: IsoDateTime;
}): { folders: StoredFolders | null; decks: UserDeck[] } | null {
  if (!args.collection) return null;
  const folders = args.folders ?? { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null };
  const { L, relabels } = run({ collection: args.collection, folders, decks: args.decks });
  if (!relabels.relabels.length) return null;
  return { folders: args.folders ? L.foldersRecord(args.folders, args.now) : null, decks: L.deckRecords(args.decks, args.now) };
}
