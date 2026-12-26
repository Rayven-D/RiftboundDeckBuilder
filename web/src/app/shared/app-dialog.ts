import { Injectable, TemplateRef, inject, type Type } from '@angular/core';
import { MatDialog, MatDialogConfig, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import {
  CARD_DIALOG_PANEL,
  PHONE,
  bodyDragMove,
  bodyDragStart,
  swipeCloses,
  type BodyDrag,
} from './card-sheet/card-sheet';
import { hasDialogBack, trackDialogBack } from './dialog-history';
import { cssMs } from './motion';
import { armSecondPress, dialogClosing, watchPresses } from './second-press';

/** The phone sheet look for a plain dialog (styles.scss); the backdrop fades like the card sheet's. */
export const DIALOG_SHEET_PANEL = 'dialog-sheet-panel';
const SHEET_BACKDROP = 'card-sheet-backdrop';
/** Phone dialogs with no handle or swipe (Back still closes them): the import dialogs hold pasted text (OWN-153 (f)). */
const NOT_A_SHEET = ['import-deck-panel'];
/**
 * A dialog that places itself (its own `position`, no sheet on phones; Back, Escape and the backdrop still close it):
 * the Collection Add menu (SPEC-007 COLL-131, H-1106).
 */
export const FLOATING_DIALOG_PANEL = 'floating-dialog-panel';
/**
 * SPEC-020 SCAN-010 (H-1229): a full-screen dialog at every width (styles.scss `.scan-screen-panel`), never a phone sheet;
 * Back, Escape and the inert page still come with it: the Scan cards view.
 */
export const FULL_SCREEN_DIALOG_PANEL = 'scan-screen-panel';
/** OWN-163 (H-1300): a plain dialog that is a tall sheet on phones (styles.scss `.tall-sheet-panel`): New folder. */
export const TALL_SHEET_PANEL = 'tall-sheet-panel';

const DRAG_SLOP_PX = 6;
const RUBBER_BAND_PX = 8;

const classes = (c: string | string[] | undefined): string[] =>
  c === undefined ? [] : Array.isArray(c) ? c : [c];
const reducedMotion = () =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const isPhone = () => globalThis.matchMedia?.(PHONE).matches ?? false;

/**
 * RJ 2026-12-01: one rule for every dialog, on every screen size.
 * - **Back closes the dialog** and stays on the page (`trackDialogBack`, the card dialogs' history entry), as do Close,
 *   Escape and the backdrop. Dialogs that already handle Back themselves (the card dialogs and sheets) are left alone,
 *   and so is a dialog opened while a navigation runs (the editor's leave warning: it belongs to that navigation).
 * - **Phones:** a plain dialog is a bottom sheet like the card dialog: it slides up, its title row (and a handle) can
 *   be dragged down to close it, and a drag down from its content at the top does the same (`DialogSheet`).
 * - **A double press is one press** (H-2126 to H-2131): its second half does nothing when the first opened or closed a dialog.
 *
 * Provided in place of `MatDialog` (app.config.ts), so every `inject(MatDialog)` gets it and no call site changes.
 */
@Injectable()
export class AppDialog extends MatDialog {
  private readonly router = inject(Router);

  constructor() {
    super();
    watchPresses();
  }

  override open<T, D = unknown, R = unknown>(
    component: Type<T> | TemplateRef<T>,
    config?: MatDialogConfig<D>,
  ): MatDialogRef<T, R> {
    const cfg: MatDialogConfig<D> = { ...config };
    const custom = classes(cfg.panelClass).includes(CARD_DIALOG_PANEL);
    // Back is ours unless a navigation is running (a route guard's dialog) or the dialog's config says otherwise.
    const back =
      !custom && this.router.currentNavigation() === null && cfg.closeOnNavigation !== true;
    const sheet = back && isPhone() && !classes(cfg.panelClass).some((c) => c === FLOATING_DIALOG_PANEL || c === FULL_SCREEN_DIALOG_PANEL);
    if (back) cfg.closeOnNavigation = false;
    if (sheet) {
      // The pane slides (styles.scss), so Material's scale / fade is off; the size comes from `.dialog-sheet-panel`.
      cfg.enterAnimationDuration = 0;
      cfg.exitAnimationDuration = 0;
      cfg.position = { bottom: '0' };
      cfg.width = '100vw';
      cfg.maxWidth = '100vw';
      cfg.backdropClass = [
        ...classes(cfg.backdropClass ?? 'cdk-overlay-dark-backdrop'),
        SHEET_BACKDROP,
      ];
    }
    void armSecondPress;
    const ref = super.open<T, D, R>(component, cfg);
    ref.beforeClosed().subscribe(dialogClosing);
    // The dialog took Back itself in its constructor (closeOnBack, CardSheet).
    if (!back || hasDialogBack(ref as MatDialogRef<unknown, unknown>)) return ref;
    const pane = paneOf(ref);
    const asSheet = sheet && pane !== null && !NOT_A_SHEET.some((c) => pane.classList.contains(c));
    // A dialog that must not close without a choice (`disableClose`, e.g. SPEC-010 SYNC-185 Set a password): no drag
    // to close on phones, and Back on the page puts its history entry back instead of closing it (H-1315).
    const required = cfg.disableClose === true;
    const motion = asSheet ? new DialogSheet(ref as MatDialogRef<unknown, unknown>, pane!, required) : null;
    const onBack = (leaving: boolean): void => {
      if (required && !leaving) {
        trackDialogBack(ref as MatDialogRef<unknown, unknown>, this.router, onBack);
        return;
      }
      // A history move to another page closes at once (the route's view transition must not meet a sliding sheet).
      if (leaving) motion?.skipAnimation();
      if (!required) ref.close();
    };
    trackDialogBack(ref as MatDialogRef<unknown, unknown>, this.router, onBack);
    return ref;
  }
}

/** The overlay pane, found from the dialog component's element (the container's id is only bound on the next render). */
function paneOf(ref: MatDialogRef<unknown, unknown>): HTMLElement | null {
  const host = ref.componentRef?.location.nativeElement as HTMLElement | undefined;
  return host?.closest<HTMLElement>('.cdk-overlay-pane') ?? null;
}

/**
 * The card sheet's motion for any dialog on a phone (Brief H-698 S6 thresholds, `swipeCloses`): every close (Close,
 * a `mat-dialog-close` button, Escape, the backdrop, Back) slides the sheet down first, then closes with the dialog's
 * own result. Drags: the head (handle and `mat-dialog-title`) by pointer; the content by touch once it is at its top.
 */
export class DialogSheet {
  private closing = false;
  private instant = false;
  private drag: {
    id: number;
    startY: number;
    dy: number;
    active: boolean;
    samples: { t: number; y: number }[];
  } | null = null;
  private body: {
    id: number;
    el: HTMLElement;
    state: BodyDrag;
    samples: { t: number; y: number }[];
  } | null = null;
  private suppressClick = false;

  constructor(
    private readonly ref: MatDialogRef<unknown, unknown>,
    private readonly pane: HTMLElement,
    /** A dialog that must not close without a choice (`disableClose`): the sheet look and slide, no handle, no drags. */
    locked = false,
  ) {
    pane.classList.add(DIALOG_SHEET_PANEL);
    const close = ref.close.bind(ref);
    ref.close = (result?: unknown) => {
      if (this.closing) return;
      this.closing = true;
      this.slideOut(() => close(result));
    };
    if (locked) return;
    // The card sheet's handle, at the top of the surface (outside the dialog's own view, so no template changes).
    const handle = pane.ownerDocument.createElement('div');
    handle.className = 'dialog-sheet-handle';
    handle.setAttribute('aria-hidden', 'true');
    pane.querySelector('.mat-mdc-dialog-surface')?.prepend(handle);
    const down = (e: PointerEvent) => this.onPointerDown(e);
    const click = (e: MouseEvent) => {
      if (!this.suppressClick) return;
      this.suppressClick = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const ts = (e: TouchEvent) => this.onTouchStart(e);
    const tm = (e: TouchEvent) => this.onTouchMove(e);
    const te = (e: TouchEvent) => this.onTouchEnd(e);
    pane.addEventListener('pointerdown', down);
    pane.addEventListener('click', click, true);
    pane.addEventListener('touchstart', ts, { passive: true });
    pane.addEventListener('touchmove', tm, { passive: false });
    pane.addEventListener('touchend', te);
    pane.addEventListener('touchcancel', te);
    ref.afterClosed().subscribe(() => {
      pane.removeEventListener('pointerdown', down);
      pane.removeEventListener('click', click, true);
      pane.removeEventListener('touchstart', ts);
      pane.removeEventListener('touchmove', tm);
      pane.removeEventListener('touchend', te);
      pane.removeEventListener('touchcancel', te);
    });
  }

  /** The next close happens at once (a Back that leaves the page). */
  skipAnimation(): void {
    this.instant = true;
  }

  private backdrop(): HTMLElement | null {
    const all = this.pane.ownerDocument.querySelectorAll<HTMLElement>(`.${SHEET_BACKDROP}`);
    return all.item(all.length - 1);
  }

  private slideOut(done: () => void, fast = false): void {
    dialogClosing();
    const style = getComputedStyle(this.pane);
    const dur = style.getPropertyValue(fast ? '--dur-fast' : '--dur-med').trim();
    const time = cssMs(dur);
    if (this.instant || reducedMotion() || time <= 0) return done();
    const ease = style.getPropertyValue('--ease-out').trim();
    const transition = `transform ${dur} ${ease}, opacity ${dur} ${ease}`;
    this.pane.style.animation = 'none';
    this.pane.style.transition = transition;
    this.pane.style.transform = 'translateY(100%)';
    const backdrop = this.backdrop();
    if (backdrop) {
      backdrop.style.animation = 'none';
      backdrop.style.transition = transition;
      backdrop.style.opacity = '0';
    }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      done();
    };
    this.pane.addEventListener(
      'transitionend',
      (e) => e.target === this.pane && e.propertyName === 'transform' && finish(),
    );
    setTimeout(finish, time + 60);
  }

  /** The sheet follows the finger 1:1; the backdrop fades in proportion. */
  private follow(dy: number): void {
    this.pane.style.animation = 'none';
    this.pane.style.transition = 'none';
    this.pane.style.transform = dy ? `translateY(${dy}px)` : '';
    const backdrop = this.backdrop();
    if (backdrop) {
      backdrop.style.animation = 'none';
      backdrop.style.transition = 'none';
      backdrop.style.opacity = String(
        Math.max(0, 1 - Math.max(0, dy) / (this.pane.offsetHeight || 1)),
      );
    }
  }

  private release(dy: number, samples: { t: number; y: number }[], cancelled: boolean): void {
    const first = samples[0];
    const last = samples[samples.length - 1];
    const velocity =
      first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
    if (!cancelled && swipeCloses(dy, velocity, this.pane.offsetHeight)) {
      // Swiped away: it is already partly off screen, so the rest of the slide is the fast one.
      this.closing = true;
      const close = () => MatDialogRef.prototype.close.call(this.ref, undefined);
      this.slideOut(close, true);
      return;
    }
    const style = getComputedStyle(this.pane);
    const t = `${style.getPropertyValue('--dur-med').trim() || '0ms'} ${style.getPropertyValue('--ease-out').trim()}`;
    this.pane.style.transition = `transform ${t}`;
    this.pane.style.transform = '';
    const backdrop = this.backdrop();
    if (backdrop) {
      backdrop.style.transition = `opacity ${t}`;
      backdrop.style.opacity = '';
    }
  }

  /** The drag zone: the handle strip and the dialog title. */
  private inHead(target: EventTarget | null): boolean {
    return !!(target as Element | null)?.closest?.('.dialog-sheet-handle, .mat-mdc-dialog-title');
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.closing || this.drag || !e.isPrimary || e.button !== 0 || !this.inHead(e.target))
      return;
    const win = this.pane.ownerDocument.defaultView;
    if (!win) return;
    const move = (ev: PointerEvent) => this.onPointerMove(ev);
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      win.removeEventListener('pointermove', move);
      win.removeEventListener('pointerup', up);
      win.removeEventListener('pointercancel', up);
      const d = this.drag;
      this.drag = null;
      if (!d?.active) return;
      this.suppressClick = true;
      setTimeout(() => (this.suppressClick = false), 0);
      this.release(d.dy, d.samples, ev.type === 'pointercancel');
    };
    win.addEventListener('pointermove', move);
    win.addEventListener('pointerup', up);
    win.addEventListener('pointercancel', up);
    this.drag = {
      id: e.pointerId,
      startY: e.clientY,
      dy: 0,
      active: false,
      samples: [{ t: e.timeStamp, y: e.clientY }],
    };
  }

  private onPointerMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const raw = e.clientY - d.startY;
    if (!d.active) {
      if (Math.abs(raw) < DRAG_SLOP_PX) return;
      d.active = true;
    }
    d.dy = raw >= 0 ? raw : -Math.min(RUBBER_BAND_PX, -raw / 4);
    d.samples.push({ t: e.timeStamp, y: e.clientY });
    if (d.samples.length > 5) d.samples.shift();
    this.follow(d.dy);
  }

  // A drag down from the content once it is scrolled to its top (the card sheet's body drag, RJ 2026-11-28).
  private onTouchStart(e: TouchEvent): void {
    this.body = null;
    if (e.touches.length !== 1 || this.closing || this.drag) return;
    const el = (e.target as Element | null)?.closest?.<HTMLElement>('.mat-mdc-dialog-content');
    if (!el || !this.pane.contains(el)) return;
    // RJ 2026-12-10 (Add to your collection as a sheet): a text box scrolls on its own; a drag in it never closes the
    // sheet, so pasted text can't be swiped away.
    if ((e.target as Element | null)?.closest?.('textarea')) return;
    const t = e.touches[0];
    this.body = { id: t.identifier, el, state: bodyDragStart(t.clientX, t.clientY), samples: [] };
  }

  private onTouchMove(e: TouchEvent): void {
    const b = this.body;
    if (!b) return;
    if (e.touches.length !== 1) return this.endTouch(true);
    const t = Array.from(e.changedTouches).find((c) => c.identifier === b.id);
    if (!t) return;
    const was = b.state.anchorY !== null;
    const offset = bodyDragMove(b.state, t.clientX, t.clientY, b.el.scrollTop);
    if (offset === null) {
      const s = b.state;
      if (s.axis === null && b.el.scrollTop <= 0 && t.clientY > s.startY && e.cancelable)
        e.preventDefault();
      return;
    }
    if (e.cancelable) e.preventDefault();
    if (!was || offset === 0) b.samples = [];
    b.samples.push({ t: e.timeStamp, y: t.clientY });
    if (b.samples.length > 5) b.samples.shift();
    this.follow(offset);
  }

  private onTouchEnd(e: TouchEvent): void {
    const b = this.body;
    if (!b || !Array.from(e.changedTouches).some((c) => c.identifier === b.id)) return;
    this.endTouch(e.type === 'touchcancel');
  }

  private endTouch(cancelled: boolean): void {
    const b = this.body;
    this.body = null;
    if (!b || b.state.anchorY === null) return;
    this.release(b.state.lastY - b.state.anchorY, b.samples, cancelled);
  }
}
