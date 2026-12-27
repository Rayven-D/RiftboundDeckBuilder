import { Injectable, inject } from '@angular/core';
import type { MatSnackBarRef } from '@angular/material/snack-bar';
import type { CardKey } from '../storage/records';
import { COPIES_UNREADABLE, Copies, PARTIAL_UNDO_NOTICE, fillMovedNotice } from '../../core/copies/copies.service';
import { copiesWord } from '../../core/copies/notices';
import type { CopyMove, PlaceRef } from '../../core/copies/types';
import { AppStores } from '../../core/storage/app-stores';
import { injectNotices, openTwoActionNotice } from '../notice/notice-snack-bar';
import { NOTICE_POSITION, noticeOptions } from '../sync/notice';

/** COPY-035 (b), *default, proposed*: the fill notice's Undo lasts 10 s, at the top (SYNC-161). */
export const FILL_UNDO_MS = 10_000;
export const UNDO = 'Undo';

/** A notice's own action (View deck, Open), kept beside Undo (COPY-035 (a)). */
export interface NoticeAction {
  label: string;
  run: () => void;
}

/** COPY-023 wording for Move here (H-722 reading, *default, proposed*): "Moved 1 copy of Ion Arc to Kennen Tempo." */
export const movedHereNotice = (n: number, cardName: string, deckName: string): string =>
  `Moved ${copiesWord(n)} of ${cardName} to ${deckName}.`;

/**
 * H-722: the deck side of SPEC-015 auto-fill. After a deck is written (editor Save, Restore, Fork, Duplicate, Import
 * deck, Add to your decks; COPY-030 (a)–(d)) it runs auto-fill for that deck and shows the COPY-035 notice: the first
 * sentence, the copy sentences and, when copies moved, **Undo** (RJ 2026-11-30, H-725), which puts every copy back
 * where it came from (`Copies.undo`, COPY-035 (c)–(f)). Fill with free copies (COPY-080) and Move here (COPY-079)
 * use the same notice and Undo.
 */
@Injectable({ providedIn: 'root' })
export class FillNotices {
  private readonly copies = inject(Copies);
  private readonly app = inject(AppStores);
  private readonly snackBar = injectNotices();

  /**
   * COPY-030 (a)–(d): auto-fill for a deck just written, then its notice. When auto-fill can't run (data unreadable,
   * COPY-026) or its write fails, the deck stays saved and the notice is the first sentence alone. `brief`: the notice
   * is the first sentence alone even when copies moved (Undo still offered): the editor's and Deck Import's "Deck
   * saved." (H-1422, Copy Review EDIT-C12).
   */
  async afterWrite(deckId: string, first: string, action?: NoticeAction, opts: { brief?: boolean; copiesWord?: boolean } = {}): Promise<void> {
    const pin = this.app.pin();
    let moves: CopyMove[] = [];
    let text = first;
    try {
      const o = await this.copies.fill(deckId);
      if (o !== 'unavailable') {
        moves = o.moves;
        if (!opts.brief) text = o.text(first, opts.copiesWord);
      }
    } catch {
      // the deck is saved; its copies stay where they were (COPY-034: a failed write changes nothing)
    }
    this.show(text, moves, pin, action);
  }

  /**
   * COPY-080 / OWN-143: Fill with free copies (all cards, or `only` one). Notice "Moved 1 copy into <deck> from …".
   * `undoEnded`: its Undo has run, whichever way it ended.
   */
  async fillFree(deckId: string, deckName: string, only?: CardKey, undoEnded?: () => void): Promise<void> {
    const pin = this.app.pin();
    let o;
    try {
      o = await this.copies.fill(deckId, { only, major: true });
    } catch {
      this.snackBar.open(COPIES_UNREADABLE, undefined, noticeOptions('error'));
      return;
    }
    if (o === 'unavailable') {
      this.snackBar.open(COPIES_UNREADABLE, undefined, noticeOptions('error'));
      return;
    }
    if (o.result.taken === 0) return;
    this.show(fillMovedNotice(o.result.taken, deckName, o.places()), o.moves, pin, undefined, undoEnded);
  }

  /** COPY-079 Move here (*default, proposed*: moves at once, up to the deck's missing count). */
  async moveHere(deckId: string, deckName: string, cardKey: CardKey, cardName: string, from: PlaceRef): Promise<void> {
    const pin = this.app.pin();
    let r;
    try {
      r = await this.copies.moveHere(deckId, cardKey, from);
    } catch {
      r = 'unavailable' as const;
    }
    if (r === 'unavailable') {
      this.snackBar.open(COPIES_UNREADABLE, undefined, noticeOptions('error'));
      return;
    }
    if (r.taken === 0) return;
    this.show(movedHereNotice(r.taken, cardName, deckName), r.moves, pin);
  }

  /** H-723 (COPY-023, COPY-072): a move's notice with the same 10 s Undo (puts the copies back as far as it can). */
  movedNotice(text: string, moves: CopyMove[]): void {
    this.show(text, moves, this.app.pin());
  }

  private show(text: string, moves: CopyMove[], pin: ReturnType<AppStores['pin']>, action?: NoticeAction, undoEnded?: () => void): void {
    if (moves.length === 0) {
      // COPY-035 (a): no copy moved → no Undo; the notice keeps its own action, if any.
      const ref = this.snackBar.open(text, action?.label, noticeOptions('success'));
      if (action) ref.onAction().subscribe(() => action.run());
      return;
    }
    const ref: MatSnackBarRef<unknown> = action
      ? openTwoActionNotice(this.snackBar, text, UNDO, action, { duration: FILL_UNDO_MS, politeness: 'polite', ...NOTICE_POSITION })
      : this.snackBar.open(text, UNDO, { duration: FILL_UNDO_MS, politeness: 'polite', ...NOTICE_POSITION });
    // H-681: a sign-in, sign-out or guest switch inside the window ends the Undo.
    const ended = pin.ended.subscribe(() => ref.dismiss());
    ref.afterDismissed().subscribe(() => ended.unsubscribe());
    ref.onAction().subscribe(() => {
      if (pin.valid()) void this.undo(moves).then(undoEnded);
    });
  }

  /** COPY-035 Undo: copies only; "Partly undone." when not all could go back. */
  private async undo(moves: readonly CopyMove[]): Promise<void> {
    let r;
    try {
      r = await this.copies.undo(moves);
    } catch {
      r = 'unavailable' as const;
    }
    if (r === 'unavailable') this.snackBar.open(COPIES_UNREADABLE, undefined, noticeOptions('error'));
    else if (r.partial) this.snackBar.open(PARTIAL_UNDO_NOTICE, undefined, noticeOptions('info'));
  }
}
