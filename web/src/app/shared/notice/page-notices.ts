import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { MatSnackBar, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';
import { noticeOptions } from '../sync/notice';

/** The router path of a url: no query, no fragment. */
export function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}

/**
 * SYNC-087 / AC 114 / H-1081 (RJ 2026-12-09, default approved): a **page-bound** info notice only answers a press on the page
 * it was raised on (nothing to add, a blocked reason, a locked-deck refusal, "Can't lock. ..."). It closes when the
 * router **path** changes (a query or fragment change does not), performs no action and moves no focus. Every other
 * notice (account, sync, copies, friends, anything with an action, success, error) uses the plain snack bar and is
 * untouched. A caller that awaits something takes `path()` first and passes it as `from`: if the user has left that
 * page by the time the result arrives, the notice is not shown at all.
 */
@Injectable({ providedIn: 'root' })
export class PageNotices {
  private readonly router = inject(Router);
  private path = pathOf(this.router.url);
  private readonly open_ = new Set<MatSnackBarRef<TextOnlySnackBar>>();

  constructor() {
    this.router.events.subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      const next = pathOf(e.urlAfterRedirects);
      if (next === this.path) return;
      this.path = next;
      for (const ref of Array.from(this.open_)) ref.dismiss();
      this.open_.clear();
    });
  }

  /** The current router path; take it before an `await` and pass it back to `info` as `from`. */
  current(): string {
    return this.path;
  }

  /** Opens a page-bound info notice (no action, stays until OK or until the path changes). Null when `from` is no longer the page. */
  info(snackBar: MatSnackBar, message: string, from: string = this.path): MatSnackBarRef<TextOnlySnackBar> | null {
    if (from !== this.path) return null;
    const ref = snackBar.open(message, undefined, noticeOptions('info'));
    this.open_.add(ref);
    ref.afterDismissed().subscribe(() => this.open_.delete(ref));
    return ref;
  }
}
