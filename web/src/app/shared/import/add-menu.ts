import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MAT_DIALOG_DATA, MatDialogConfig, MatDialogRef } from '@angular/material/dialog';
import { FLOATING_DIALOG_PANEL } from '../app-dialog';
import { Icon, IconName } from '../icon';
import { DIALOG_MOTION } from '../motion';
import { cameraAvailable } from '../scan/scan-camera';

/**
 * SPEC-007 COLL-131 to COLL-134 (H-1106; RJ 2026-12-09: "Let's allow something like this instead of immediately opening
 * a dialog. Each "option" will be Paste, Import (csv or txt file, or Search for a card ..."): the Collection Add menu.
 * RJ's recording (Google Drive's Android FAB menu, as the orchestrator described it): the + turns into an x, the page
 * dims, labelled pills stack above the button. Everything beyond the three labels is *default, proposed* (Open
 * question 20): order, icons, sizes, scrim over the whole viewport, keyboard, motion.
 *
 * Built as a dialog that places itself over its opener (`FLOATING_DIALOG_PANEL`): the dialog backdrop is the scrim
 * (same colour and fade as every dialog's, COLL-131 (c)) over the header, sidebar and tab bar; the page behind is
 * hidden from assistive technology and Tab stays in the menu; the page cannot scroll; Back (phones), Escape and a
 * press on the scrim close it and the press goes no further; later dialogs and notices stack above it. The opener is
 * drawn again inside the menu, in its own place above the scrim: the floating button as the 56 x 56 x, the empty
 * state's button as itself (COLL-132 (b)); the page's own button steps out of sight while the menu is open.
 */

export type AddAction = 'paste' | 'import' | 'search' | 'checklist' | 'scan';

export interface AddMenuItem {
  readonly action: AddAction;
  /** RJ's labels. */
  readonly label: string;
  /** Decorative (*default, proposed*): clipboard, upload, magnifier. */
  readonly icon: IconName;
}

/**
 * COLL-131 (a) (My Collection 0.41): top to bottom; Set checklist (SPEC-014 SEARCH-082, H-1101) is fourth; Scan cards
 * (SPEC-020 SCAN-001, H-1229) is last, nearest the button, and present only where the browser can open a camera (SCAN-002, `addMenuItems`).
 */
export const ADD_MENU_ITEMS: readonly AddMenuItem[] = [
  { action: 'paste', label: 'Paste', icon: 'content_paste' },
  { action: 'import', label: 'Import', icon: 'upload' },
  { action: 'search', label: 'Search for a card', icon: 'search' },
  { action: 'checklist', label: 'Set checklist', icon: 'checklist' },
  { action: 'scan', label: 'Scan cards', icon: 'photo_camera' },
];

/**
 * SPEC-020 SCAN-002: the menu's actions for this browser, checked each time the menu opens. Without a secure context
 * and `navigator.mediaDevices.getUserMedia` Scan cards is absent (not disabled): the four other actions.
 * Nothing here touches the camera (SCAN-005).
 */
export function addMenuItems(camera: boolean = cameraAvailable()): readonly AddMenuItem[] {
  return camera ? ADD_MENU_ITEMS : ADD_MENU_ITEMS.filter((i) => i.action !== 'scan');
}

export const ADD_MENU_LABEL = 'Add to your collection';
export const ADD_MENU_PANEL = 'add-menu-panel';

export interface AddMenuData {
  /** `fab`: the floating button (drawn as the x); `inline`: the empty state's button (drawn as itself). */
  readonly variant: 'fab' | 'inline';
  /** The page's button the menu stands on; measured to place the menu, and on resize. */
  readonly anchor: HTMLElement;
  /**
   * COLL-134 (b): opens the page's file picker. Called inside the Import press itself, because a browser opens a file
   * picker only from a user's press.
   */
  readonly pickFile: () => void;
}

/**
 * COLL-133 (b): where a key moves focus among the stops (the `pills` pills, then the button), wrapping at the ends;
 * Home and End go to the first and the last pill. Null for any other key. `pills` is 5 with Scan cards, else 4.
 */
export function menuKeyTarget(index: number, key: string, shift = false, pills: number = ADD_MENU_ITEMS.length): number | null {
  const stops = pills + 1;
  switch (key) {
    case 'ArrowDown':
      return (index + 1) % stops;
    case 'ArrowUp':
      return (index - 1 + stops) % stops;
    case 'Tab':
      return shift ? (index - 1 + stops) % stops : (index + 1) % stops;
    case 'Home':
      return 0;
    case 'End':
      return pills - 1;
    default:
      return null;
  }
}

/**
 * The overlay's box: the overlay container (fixed, the whole viewport). While no overlay is open the container is
 * hidden and measures 0 x 0, so the viewport stands in for it; the menu measures again once it is shown.
 */
export function overlayBox(container: HTMLElement): DOMRect {
  const box = container.getBoundingClientRect();
  if (box.width > 0 && box.height > 0) return box;
  const doc = container.ownerDocument;
  return new DOMRect(0, 0, doc.documentElement.clientWidth, doc.defaultView?.innerHeight ?? doc.documentElement.clientHeight);
}

/** The gap between the pills and the button (`--space-3`), and the least room above the pills. */
const PILLS_GAP = 12;
const PILLS_TOP = 8;

/**
 * COLL-131: on a short screen the pills scroll, so none is off screen. The most height the pills may take between the
 * top of the overlay and the button (`bottom` px up, `button` px tall), or null when they fit.
 */
export function pillsMaxHeight(natural: number, overlay: number, bottom: number, button: number): number | null {
  const room = Math.max(0, Math.floor(overlay - bottom - button - PILLS_GAP - PILLS_TOP));
  return natural > room ? room : null;
}

/** The pane's offsets from the overlay's right and bottom edges, so the menu's bottom right is the anchor's. */
export function anchorOffsets(anchor: DOMRect, container: DOMRect): { right: string; bottom: string } {
  return {
    right: `${Math.max(0, Math.round(container.right - anchor.right))}px`,
    bottom: `${Math.max(0, Math.round(container.bottom - anchor.bottom))}px`,
  };
}

/**
 * The menu's dialog config. Opened by keyboard focus goes to Paste; by a pointer it stays on the x (COLL-133 (b)).
 * Focus is returned by the page (to the button that opened it), so `restoreFocus` is off.
 */
export function addMenuConfig(data: AddMenuData, keyboard: boolean, container: DOMRect): MatDialogConfig<AddMenuData> {
  return {
    ...DIALOG_MOTION,
    data,
    panelClass: [ADD_MENU_PANEL, FLOATING_DIALOG_PANEL],
    ariaLabel: ADD_MENU_LABEL,
    autoFocus: keyboard ? '.pill' : '.twin',
    restoreFocus: false,
    width: 'auto',
    maxWidth: '100vw',
    position: anchorOffsets(data.anchor.getBoundingClientRect(), container),
  };
}

@Component({
  selector: 'app-add-menu',
  imports: [Icon],
  host: { '(window:resize)': 'place()' },
  template: `
    <div class="stack" [class.stack--inline]="data.variant === 'inline'">
      <ul class="pills" [class.pills--scroll]="pillsMax() !== null" [style.max-height.px]="pillsMax()" role="menu" id="add-menu" aria-labelledby="add-menu-button">
        @for (item of items; track item.action; let i = $index) {
          <li role="none" [style.--i]="items.length - 1 - i">
            <button
              type="button"
              role="menuitem"
              class="pill"
              [attr.data-action]="item.action"
              (click)="choose(item.action)"
              (keydown)="onKey($event, i)"
            >
              <app-icon [name]="item.icon" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </button>
          </li>
        }
      </ul>
      <button
        type="button"
        class="twin"
        [class.twin--fab]="data.variant === 'fab'"
        [class.button]="data.variant === 'inline'"
        id="add-menu-button"
        aria-haspopup="menu"
        aria-expanded="true"
        aria-controls="add-menu"
        [attr.aria-label]="data.variant === 'fab' ? label : null"
        [style.width.px]="data.variant === 'inline' ? size.width : null"
        [style.height.px]="data.variant === 'inline' ? size.height : null"
        (click)="ref.close()"
        (keydown)="onKey($event, items.length)"
      >
        @if (data.variant === 'fab') {
          <app-icon name="close" class="twin-icon" />
        } @else {
          {{ label }}
        }
      </button>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .stack {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: var(--space-3);
    }
    .pills {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    /* A short screen (COLL-131). The padding keeps a focused pill's outline inside; the margin takes it back. */
    .pills--scroll {
      box-sizing: content-box;
      margin: -6px;
      padding: 6px;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .pills--scroll li {
      flex: none;
    }
    .pills li {
      animation: pill-in var(--dur-fast) var(--ease-out) backwards;
      animation-delay: calc(var(--i, 0) * 40ms);
    }
    /* COLL-131 (b), COLL-133 (d): at least 48 px high, content width plus --space-4 each side; text 4.5:1, icon 3:1. */
    .pill {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 48px;
      padding: 0 var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: 999px;
      background: var(--color-surface-dialog, var(--color-surface));
      color: var(--color-text);
      font: inherit;
      font-size: var(--font-size-md);
      font-weight: 600;
      white-space: nowrap;
      box-shadow: var(--shadow-lift);
      cursor: pointer;
      transition: background-color var(--dur-fast) var(--ease-out);
    }
    .pill app-icon {
      flex: none;
      font-size: 22px;
      color: var(--color-accent-text, var(--color-accent));
    }
    .pill:hover {
      background: var(--color-surface-raised);
    }
    .pill:focus-visible,
    .twin:focus-visible {
      outline: 3px solid var(--color-focus, var(--color-accent));
      outline-offset: 2px;
    }
    /* The floating button as the x: 56 x 56, the accent fill, in the button's own place (the pane's bottom right). */
    .twin--fab {
      display: inline-grid;
      place-items: center;
      width: var(--fab-size);
      height: var(--fab-size);
      padding: 0;
      border: 0;
      border-radius: var(--radius-control);
      background: var(--color-accent);
      color: var(--color-accent-contrast);
      box-shadow: var(--shadow-lift);
      cursor: pointer;
    }
    .twin--fab:hover {
      background: var(--color-accent-hover);
    }
    .twin-icon {
      font-size: 24px;
      animation: twin-turn var(--dur-fast) var(--ease-out);
    }
    .twin.button {
      justify-content: center;
      white-space: nowrap;
    }
    @keyframes pill-in {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
    }
    @keyframes twin-turn {
      from {
        transform: rotate(-90deg);
        opacity: 0.4;
      }
    }
    @media (forced-colors: active) {
      .pill {
        border: 1px solid ButtonText;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .pills li,
      .twin-icon {
        animation: none;
      }
    }
  `,
})
export class AddMenu {
  protected readonly data = inject<AddMenuData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<AddMenu, AddAction>>(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly container = inject(OverlayContainer);
  private readonly injector = inject(Injector);
  /** COLL-131: the pills' height on a screen too short for them; null when they fit. */
  protected readonly pillsMax = signal<number | null>(null);
  /** SCAN-002: checked as the menu opens. */
  protected readonly items = addMenuItems();
  protected readonly label = ADD_MENU_LABEL;
  /** The empty state's button is drawn at its own size (COLL-132 (b)). */
  protected readonly size = this.data.anchor.getBoundingClientRect();

  constructor() {
    // The overlay container is shown now: place the menu on its button by the container's own box (COLL-131 (b)).
    afterNextRender(() => this.place());
  }

  /** COLL-134: the menu closes and the action runs. Import opens the picker inside this press (a browser rule). */
  protected choose(action: AddAction): void {
    if (action === 'import') this.data.pickFile();
    this.ref.close(action);
  }

  protected onKey(e: KeyboardEvent, index: number): void {
    const to = menuKeyTarget(index, e.key, e.shiftKey, this.items.length);
    if (to === null) return;
    e.preventDefault();
    this.stops()[to]?.focus();
  }

  private stops(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>('.pill'), ...this.host.querySelectorAll<HTMLElement>('.twin')];
  }

  /** Keeps the menu on its button when the window changes size (COLL-131 (d)). */
  protected place(): void {
    if (!this.data.anchor.isConnected) return;
    const box = overlayBox(this.container.getContainerElement());
    const at = anchorOffsets(this.data.anchor.getBoundingClientRect(), box);
    this.ref.updatePosition(at);
    this.fitPills(box.height, parseFloat(at.bottom));
  }

  /** The pills' own height comes from the first and last of them (the same while they scroll). */
  private fitPills(overlay: number, bottom: number): void {
    const list = this.host.querySelector<HTMLElement>('.pills');
    const first = list?.firstElementChild as HTMLElement | null | undefined;
    const last = list?.lastElementChild as HTMLElement | null | undefined;
    if (!list || !first || !last) return;
    const twin = this.host.querySelector<HTMLElement>('.twin')?.offsetHeight ?? 0;
    const max = pillsMaxHeight(last.offsetTop + last.offsetHeight - first.offsetTop, overlay, bottom, twin);
    const starts = max !== null && this.pillsMax() === null;
    this.pillsMax.set(max);
    // The pills nearest the button show first; with focus on a pill (opened by keyboard) that one stays in view.
    if (starts)
      afterNextRender(
        () => {
          if (list.contains(document.activeElement)) document.activeElement?.scrollIntoView?.({ block: 'nearest' });
          else list.scrollTop = list.scrollHeight;
        },
        { injector: this.injector },
      );
  }
}
