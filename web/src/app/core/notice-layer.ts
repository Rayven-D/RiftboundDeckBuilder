import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MatDialog } from '@angular/material/dialog';

/**
 * H-189 finding 9 (RJ, 2026-11-25): notices (MatSnackBar) show above an open dialog. Every CDK overlay is a manual
 * popover in the browser's top layer, stacked in the order it was shown, so a dialog opened after a notice (e.g. the
 * `?add=1` dialog right after "You're signed in.") covers it; z-index can't change top-layer order. When a dialog
 * opens, each open notice is shown again, which moves it to the top. Without popover support (older browsers,
 * jsdom) overlays stack in DOM order, so the notice's host is moved to the end of the overlay container instead.
 *
 * Notices stay non-modal: the dialog keeps focus and its focus trap (a notice is never focused by this), a notice
 * with focus inside is left where it is (re-showing or moving it would drop that focus), and the notice was already
 * announced when it opened (MatSnackBar uses the live announcer).
 * @returns how many notices were raised
 */
export function raiseNotices(doc: Document): number {
  let raised = 0;
  for (const container of Array.from(doc.querySelectorAll('mat-snack-bar-container'))) {
    const host = overlayHost(container);
    if (!host || host.contains(doc.activeElement)) continue;
    if (host.hasAttribute('popover') && typeof host.showPopover === 'function') {
      try {
        host.hidePopover();
        host.showPopover();
      } catch {
        continue;
      }
    } else if (host.parentElement && host.nextElementSibling) {
      host.parentElement.appendChild(host);
    } else {
      continue;
    }
    raised++;
  }
  return raised;
}

/** The overlay's host: the ancestor that sits directly in the CDK overlay container. */
function overlayHost(el: Element): HTMLElement | null {
  let node: HTMLElement | null = el.parentElement;
  while (node && !node.parentElement?.classList.contains('cdk-overlay-container')) node = node.parentElement;
  return node;
}

/** The parts of a dialog's header a notice must leave clear: the card dialogs' head, a dialog title, the shell's ✕. */
const DIALOG_HEAD = ['.head', '.mat-mdc-dialog-title', '.app-dialog-close'];
/** The gap kept between a notice and a dialog moved below it (--space-2). */
const NOTICE_GAP = 8;

/** Phones (40rem and below, SYNC-150; the shared `PHONE` query of `shared/card-sheet`). */
const PHONE_QUERY = '(max-width: 40rem)';

/** The class and custom property styles.scss reads on the dialog's overlay wrapper (H-933, H-936, SYNC-161 (c)). */
export const NOTICE_CLEAR_CLASS = 'notice-clear';
export const NOTICE_CLEAR_VAR = '--notice-clear';

function topDialog(doc: Document): HTMLElement | undefined {
  return Array.from(doc.querySelectorAll<HTMLElement>('mat-dialog-container')).pop();
}

/**
 * SYNC-161 (c), H-901 / H-933 / H-936: notices stay above an open dialog (H-189, RJ) and never cover any of its
 * controls, its header (Previous card / Next card / Close, the title) and its body alike, even when the body scrolls
 * or a control takes keyboard focus. Given the dialog surface's box and the notices' boxes at their usual place (just
 * under the page header), returns null when no notice overlaps the dialog (a centred confirm well below the top:
 * nothing moves), else the y (px from the viewport top) the dialog must start at: just below the lowest notice.
 * *Default, proposed* (H-936): the notice keeps its usual place and the dialog makes room (it starts below the notice
 * and is that much shorter; its body scrolls inside the smaller box), so no part of the dialog is ever under a notice.
 */
export function noticeClearance(surface: DOMRect, notices: DOMRect[]): number | null {
  const over = notices.filter((n) => n.top < surface.bottom && n.bottom > surface.top && n.left < surface.right && n.right > surface.left);
  if (!over.length) return null;
  return Math.max(...over.map((n) => n.bottom)) + NOTICE_GAP;
}

/**
 * H-933 / H-936: measures the open notices and the topmost dialog in their usual places and, when a notice overlaps
 * the dialog, moves the dialog's overlay wrapper below it (styles.scss: the class and the custom property on the
 * wrapper give it a top padding and cap the dialog's height to what is left). No dialog or no notice: nothing changes.
 * A dialog still running Material's open animation (scaled) isn't measured; the NoticeLayer measures it once open.
 *
 * SYNC-161 (h) (v0.29, H-971; RJ 2026-12-09: "the notice should not affect the layout of the mobile dialog view"): on
 * phones the notice overlays and the dialog gets no room (`--notice-clear` 0, Brief H-972 section 4), so a dialog or
 * sheet keeps the same box with or without a notice. The room-making above stays desktop only.
 */
export function placeNotices(doc: Document): void {
  const dialog = topDialog(doc);
  if (dialog?.classList.contains('mdc-dialog--opening')) return;
  doc.querySelectorAll<HTMLElement>(`.${NOTICE_CLEAR_CLASS}`).forEach((w) => {
    w.classList.remove(NOTICE_CLEAR_CLASS);
    w.style.removeProperty(NOTICE_CLEAR_VAR);
  });
  const wrapper = dialog?.closest<HTMLElement>('.cdk-global-overlay-wrapper');
  if (!dialog || !wrapper || isPhone(doc)) return;
  const notices = Array.from(doc.querySelectorAll('mat-snack-bar-container'))
    .map((n) => n.getBoundingClientRect())
    .filter((r) => r.height > 0);
  const surface = (dialog.querySelector('.mat-mdc-dialog-surface') ?? dialog).getBoundingClientRect();
  const y = noticeClearance(surface, notices);
  if (y === null) return;
  wrapper.style.setProperty(NOTICE_CLEAR_VAR, `${Math.ceil(y)}px`);
  wrapper.classList.add(NOTICE_CLEAR_CLASS);
}

function isPhone(doc: Document): boolean {
  return doc.defaultView?.matchMedia?.(PHONE_QUERY).matches ?? false;
}

/**
 * Raises open notices above each dialog as it opens (started once by SyncService), and keeps every dialog clear of
 * them (SYNC-161 (c), H-901, H-933, H-936): placed again after each dialog's open animation and close, when a notice
 * opens or closes (the overlay container's children change) or ends its enter animation, on resize, and when the
 * dialog's header changes size.
 */
@Injectable({ providedIn: 'root' })
export class NoticeLayer {
  constructor() {
    const doc = inject(DOCUMENT);
    const view = doc.defaultView;
    const place = () => placeNotices(doc);
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    const watch = () => {
      place();
      if (!resize) return;
      resize.disconnect();
      const top = topDialog(doc);
      for (const sel of DIALOG_HEAD) top?.querySelectorAll(sel).forEach((el) => resize.observe(el));
    };
    inject(MatDialog)
      .afterOpened.pipe(takeUntilDestroyed())
      .subscribe((ref) => {
        raiseNotices(doc);
        ref.afterOpened().subscribe(watch);
        ref.afterClosed().subscribe(watch);
      });
    const overlays = typeof MutationObserver === 'undefined' ? null : new MutationObserver(place);
    overlays?.observe(inject(OverlayContainer).getContainerElement(), { childList: true });
    // A dialog that moves on its own after Material's open (the phone card sheet slides up) is measured again when
    // that motion ends: a transition or animation on the dialog's box or one that holds its header.
    const settled = (e: Event) => {
      const t = e.target;
      const top = topDialog(doc);
      if (!(t instanceof Element) || !top) return;
      if (t.closest('mat-snack-bar-container') || t.contains(top) || (top.contains(t) && DIALOG_HEAD.some((sel) => t.matches(sel) || t.querySelector(sel)))) place();
    };
    view?.addEventListener('resize', place);
    doc.addEventListener('transitionend', settled, true);
    doc.addEventListener('animationend', settled, true);
    inject(DestroyRef).onDestroy(() => {
      resize?.disconnect();
      overlays?.disconnect();
      view?.removeEventListener('resize', place);
      doc.removeEventListener('transitionend', settled, true);
      doc.removeEventListener('animationend', settled, true);
    });
    keepDialogFocus(doc);
  }
}

/**
 * H-198: pressing OK on a notice while a dialog is open removes the focused button, which drops focus to the page
 * (the next Tab then re-enters the dialog). Remember the last element focused inside a dialog; when a notice button
 * is pressed and focus has fallen out of the dialog afterwards, put it back there.
 */
export function keepDialogFocus(doc: Document): void {
  let last: HTMLElement | null = null;
  doc.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement | null;
    if (t?.closest?.('mat-dialog-container')) last = t;
  });
  doc.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement | null)?.closest?.('mat-snack-bar-container')) return;
    const dialog = doc.querySelector<HTMLElement>('mat-dialog-container');
    if (!dialog) return;
    setTimeout(() => {
      if (dialog.isConnected && !dialog.contains(doc.activeElement)) (last?.isConnected ? last : dialog).focus();
    });
  });
}
