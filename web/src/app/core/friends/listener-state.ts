import { effect, signal, type Signal } from '@angular/core';

/**
 * SPEC-018 FRND-021 (c) (H-1882): how long a page waits, online, for the server's first answer before it says the load
 * failed. The listener keeps running, so a later answer still shows and takes the message away.
 */
export const SERVER_ANSWER_LIMIT_MS = 10_000;

/**
 * SPEC-018 FRND-021 (H-1882): what one Firestore listener has told us so far. Firestore can answer first from its local
 * cache, and when the server can't be reached that answer is empty for an account that has friends and trades. So an
 * empty answer only counts once the server gave it, and rows from the cache may show at once.
 *
 * Create it in an injection context: it owns the time limit, which runs only while online and stops on destroy.
 */
export class ListenerState {
  /** There is something to show: rows (also from the cache), or the server's answer. */
  readonly loaded = signal(false);
  /** The server has answered: only now may a page say "none yet". */
  readonly answered = signal(false);
  /** The listener failed, or the server didn't answer in time. It stays set while Try again runs. */
  readonly failed = signal(false);
  /** Try again is running. */
  readonly retrying = signal(false);
  /** The running listener has heard from the server (`answered` can be from the one before Try again). */
  private heard = false;
  /** A new object for each start, so every start gets the whole time limit; null when nothing is waited for. */
  private readonly waiting = signal<object | null>(null);

  constructor(online: Signal<boolean>) {
    effect((onCleanup) => {
      if (!this.waiting()) return;
      if (!online()) {
        // Offline has its own message; the limit starts again once the device is back online.
        this.failed.set(false);
        this.retrying.set(false);
        return;
      }
      const id = setTimeout(() => {
        this.failed.set(true);
        this.retrying.set(false);
      }, SERVER_ANSWER_LIMIT_MS);
      onCleanup(() => clearTimeout(id));
    });
  }

  /** The listener starts for the first time, or for another account. */
  start(): void {
    this.stop();
    this.waiting.set({});
  }

  /** Try again: the listener starts once more. What it told us so far stays until the new answer. */
  restart(): void {
    this.heard = false;
    this.retrying.set(true);
    this.waiting.set({});
  }

  /** An answer with `count` rows. False: an empty answer from the cache, which must be ignored. */
  accept(count: number, fromServer: boolean): boolean {
    if (fromServer) {
      this.heard = true;
      this.answered.set(true);
      this.failed.set(false);
      this.retrying.set(false);
      this.waiting.set(null);
    } else if (count === 0 && !this.heard) {
      return false;
    }
    this.loaded.set(true);
    return true;
  }

  /** The listener ended with an error. */
  fail(): void {
    this.waiting.set(null);
    this.retrying.set(false);
    this.failed.set(true);
  }

  /** No listener any more (sign-out, no page watching). */
  stop(): void {
    this.heard = false;
    this.waiting.set(null);
    this.loaded.set(false);
    this.answered.set(false);
    this.failed.set(false);
    this.retrying.set(false);
  }
}
