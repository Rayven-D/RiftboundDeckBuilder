import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDialog, FLOATING_DIALOG_PANEL } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import {
  ADD_MENU_ITEMS,
  ADD_MENU_PANEL,
  AddMenu,
  type AddAction,
  type AddMenuData,
  addMenuConfig,
  addMenuItems,
  anchorOffsets,
  menuKeyTarget,
} from './add-menu';

@Component({ template: '' })
class Blank {}

const rect = (r: Partial<DOMRect>) => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, ...r }) as DOMRect;

describe('H-1106 Add menu rules (SPEC-007 COLL-131, COLL-133)', () => {
  it('COLL-131 (a) / AC 74 / SCAN-001: top to bottom Paste, Import, Search for a card (RJ\'s labels) and Scan cards nearest the button, each with a decorative icon (a camera for Scan cards)', () => {
    expect(ADD_MENU_ITEMS.map((i) => i.label)).toEqual(['Paste', 'Import', 'Search for a card', 'Scan cards']);
    expect(ADD_MENU_ITEMS.map((i) => i.action)).toEqual(['paste', 'import', 'search', 'scan']);
    expect(ADD_MENU_ITEMS.map((i) => i.icon)).toEqual(['content_paste', 'upload', 'search', 'photo_camera']);
  });

  it('COLL-131 (a) / AC 74 / SCAN-002 / SPEC-020 AC 1: without the camera API Scan cards is absent (not disabled): the three-pill menu', () => {
    expect(addMenuItems(false).map((i) => i.action)).toEqual(['paste', 'import', 'search']);
    expect(addMenuItems(true).map((i) => i.action)).toEqual(['paste', 'import', 'search', 'scan']);
  });

  it('COLL-133 (b) / AC 76 (v0.41): with four pills Arrow Down three times reaches Scan cards, a fourth the x; End goes to Scan cards', () => {
    expect(menuKeyTarget(0, 'ArrowDown', false, 4)).toBe(1);
    expect(menuKeyTarget(2, 'ArrowDown', false, 4)).toBe(3);
    expect(menuKeyTarget(3, 'ArrowDown', false, 4)).toBe(4);
    expect(menuKeyTarget(4, 'ArrowDown', false, 4)).toBe(0);
    expect(menuKeyTarget(0, 'End', false, 4)).toBe(3);
    expect(menuKeyTarget(0, 'Tab', true, 4)).toBe(4);
  });

  it('COLL-133 (b) / AC 76: Arrow Down / Up and Tab / Shift+Tab wrap through Paste, Import, Search for a card and the x; Home and End go to the first and last pill', () => {
    // Paste (0) → Arrow Down twice → Search (2) → once more → the x (3) → once more → Paste (0).
    // The three-pill menu (no camera API).
    expect(menuKeyTarget(0, 'ArrowDown', false, 3)).toBe(1);
    expect(menuKeyTarget(1, 'ArrowDown', false, 3)).toBe(2);
    expect(menuKeyTarget(2, 'ArrowDown', false, 3)).toBe(3);
    expect(menuKeyTarget(3, 'ArrowDown', false, 3)).toBe(0);
    expect(menuKeyTarget(0, 'ArrowUp', false, 3)).toBe(3);
    expect(menuKeyTarget(0, 'Tab', true, 3)).toBe(3); // Shift+Tab from Paste goes to the x
    expect(menuKeyTarget(3, 'Tab', false, 3)).toBe(0);
    expect(menuKeyTarget(1, 'Tab', false, 3)).toBe(2);
    expect(menuKeyTarget(3, 'End', false, 3)).toBe(2);
    expect(menuKeyTarget(2, 'Home', false, 3)).toBe(0);
    expect(menuKeyTarget(0, 'a', false, 3)).toBeNull();
    expect(menuKeyTarget(0, 'Enter', false, 3)).toBeNull(); // Enter activates (a native button press)
  });

  it('COLL-131 (b), (d): the menu\'s bottom right is the button\'s bottom right, wherever it rests or docks', () => {
    const box = rect({ right: 1440, bottom: 900 });
    expect(anchorOffsets(rect({ right: 1398, bottom: 876 }), box)).toEqual({ right: '42px', bottom: '24px' });
    // docked 120 px higher above the footer
    expect(anchorOffsets(rect({ right: 1398, bottom: 756 }), box)).toEqual({ right: '42px', bottom: '144px' });
  });

  it('COLL-133 (b): opened by keyboard focus goes to Paste, by a pointer to the x; focus is returned by the page; a floating panel, no phone sheet', () => {
    const anchor = document.createElement('button');
    const data: AddMenuData = { variant: 'fab', anchor, pickFile: () => undefined };
    const box = rect({ right: 1440, bottom: 900 });
    expect(addMenuConfig(data, true, box).autoFocus).toBe('.pill');
    expect(addMenuConfig(data, false, box).autoFocus).toBe('.twin');
    const cfg = addMenuConfig(data, false, box);
    expect(cfg.restoreFocus).toBe(false);
    expect(cfg.panelClass).toEqual([ADD_MENU_PANEL, FLOATING_DIALOG_PANEL]);
    expect(cfg.ariaLabel).toBe('Add to your collection');
  });
});

describe('H-1106 Add menu (SPEC-007 COLL-131 to COLL-134)', () => {
  let dialog: MatDialog;
  beforeEach(() => {
    resetDialogHistory();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Blank }]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MatDialog, useClass: AppDialog },
      ],
    });
    dialog = TestBed.inject(MatDialog);
  });
  // AC 74 (v0.41): the three-pill tests run without the camera API (jsdom has none; removed explicitly anyway).
  const nav = navigator as Navigator & { mediaDevices?: unknown };
  const withCamera = () => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(nav, 'mediaDevices', { value: { getUserMedia: vi.fn() }, configurable: true });
  };
  beforeEach(() => {
    Object.defineProperty(nav, 'mediaDevices', { value: undefined, configurable: true });
  });
  afterEach(() => {
    Object.defineProperty(nav, 'mediaDevices', { value: undefined, configurable: true });
    dialog.closeAll();
    TestBed.tick();
    resetDialogHistory();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  async function open(variant: AddMenuData['variant'], keyboard = false, pickFile = vi.fn()) {
    const anchor = document.createElement('button');
    anchor.textContent = 'Add to your collection';
    document.body.append(anchor);
    const data: AddMenuData = { variant, anchor, pickFile };
    const ref = dialog.open<AddMenu, AddMenuData, AddAction>(AddMenu, addMenuConfig(data, keyboard, rect({ right: 1440, bottom: 900 })));
    const closed = vi.fn();
    ref.afterClosed().subscribe(closed);
    TestBed.tick();
    await firstValueFrom(ref.afterOpened());
    TestBed.tick();
    return { ref, closed, pickFile, anchor };
  }
  const menu = () => document.querySelector<HTMLElement>('app-add-menu [role="menu"]')!;
  const items = () => Array.from(document.querySelectorAll<HTMLButtonElement>('app-add-menu [role="menuitem"]'));
  const twin = () => document.querySelector<HTMLButtonElement>('app-add-menu .twin')!;

  it('COLL-133 (c) / AC 76: role="menu" named by the button; three role="menuitem" pills named by their labels, icons aria-hidden; the button keeps its name, has aria-haspopup="menu" and aria-expanded="true"', async () => {
    await open('fab');
    expect(menu().getAttribute('aria-labelledby')).toBe(twin().id);
    expect(items().map((b) => b.textContent?.trim())).toEqual(['Paste', 'Import', 'Search for a card']);
    for (const b of items()) expect(b.querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(document.querySelectorAll('app-add-menu [role="none"]')).toHaveLength(3);
    expect(twin().getAttribute('aria-label')).toBe('Add to your collection');
    expect(twin().getAttribute('aria-haspopup')).toBe('menu');
    expect(twin().getAttribute('aria-expanded')).toBe('true');
    expect(twin().textContent?.trim()).toBe(''); // COLL-131 (b): the x, no label
  });

  it('COLL-132 (b) / AC 77: on the empty state the button is drawn as itself (its label, not an x), the same size as the page\'s button', async () => {
    await open('inline');
    expect(twin().textContent?.trim()).toBe('Add to your collection');
    expect(twin().getAttribute('aria-label')).toBeNull();
    expect(twin().classList).toContain('button');
  });

  it('COLL-133 (b) / AC 76: keys move focus among the pills and the x and wrap; Escape closes with no action', async () => {
    const { closed } = await open('fab', true);
    items()[0].focus();
    items()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(items()[1]);
    items()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(items()[2]);
    items()[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(twin());
    twin().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(items()[0]);
    items()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));
    expect(document.activeElement).toBe(twin());
    twin().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    TestBed.tick();
    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith(undefined));
  });

  it('COLL-133 (a) / AC 75: the x closes the menu with no action (nothing runs, nothing is written)', async () => {
    const { closed, pickFile } = await open('fab');
    twin().click();
    TestBed.tick();
    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith(undefined));
    expect(pickFile).not.toHaveBeenCalled();
  });

  it('COLL-134 (a), (c) / AC 78, AC 80: Paste and Search for a card close the menu with their action', async () => {
    let o = await open('fab');
    items()[0].click();
    TestBed.tick();
    await vi.waitFor(() => expect(o.closed).toHaveBeenCalledWith('paste'));
    o = await open('fab');
    items()[2].click();
    TestBed.tick();
    await vi.waitFor(() => expect(o.closed).toHaveBeenCalledWith('search'));
    expect(o.pickFile).not.toHaveBeenCalled();
  });

  it('COLL-134 (b) / AC 79: Import opens the file picker inside the press itself (before the menu closes), then closes with "import"', async () => {
    const order: string[] = [];
    const { ref, closed } = await open('fab', false, vi.fn(() => order.push('picker')));
    const close = ref.close.bind(ref);
    ref.close = (r?: AddAction) => {
      order.push(`close:${r}`);
      close(r);
    };
    items()[1].click();
    expect(order).toEqual(['picker', 'close:import']);
    TestBed.tick();
    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith('import'));
  });

  it('COLL-131 (c), (d): the menu has a scrim (the dialog backdrop, dark like every dialog\'s) and is not a phone sheet, even on a phone', async () => {
    const real = globalThis.matchMedia;
    globalThis.matchMedia = ((q: string) => ({
      matches: q.includes('max-width'),
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof matchMedia;
    try {
      await open('fab');
    } finally {
      globalThis.matchMedia = real;
    }
    const pane = document.querySelector('app-add-menu')!.closest('.cdk-overlay-pane')!;
    expect(pane.classList).toContain(ADD_MENU_PANEL);
    expect(pane.classList).not.toContain('dialog-sheet-panel');
    expect(document.querySelector('.cdk-overlay-backdrop.cdk-overlay-dark-backdrop')).not.toBeNull();
  });

  it('COLL-131 (a) / AC 74, AC 76 / SCAN-001 / SPEC-020 AC 1: with the camera API four pills, Scan cards last with an aria-hidden icon; Arrow Down three times reaches it, End goes to it; choosing it closes with "scan"', async () => {
    withCamera();
    const o = await open('fab', true);
    expect(items().map((b) => b.textContent?.trim())).toEqual(['Paste', 'Import', 'Search for a card', 'Scan cards']);
    expect(items()[3].querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');
    items()[0].focus();
    for (let i = 0; i < 3; i++) (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(items()[3]);
    items()[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(twin());
    items()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(items()[3]);
    items()[3].click();
    TestBed.tick();
    await vi.waitFor(() => expect(o.closed).toHaveBeenCalledWith('scan'));
    expect(o.pickFile).not.toHaveBeenCalled();
  });

  it('SCAN-002 / SCAN-005: the availability is checked each time the menu opens; opening it never touches the camera', async () => {
    withCamera();
    const o = await open('fab');
    expect(items()).toHaveLength(4);
    expect((nav.mediaDevices as unknown as { getUserMedia: ReturnType<typeof vi.fn> }).getUserMedia).not.toHaveBeenCalled();
    o.ref.close();
    TestBed.tick();
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    await open('fab');
    expect(items()).toHaveLength(3);
  });
});
