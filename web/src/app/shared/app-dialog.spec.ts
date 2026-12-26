import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog, MatDialogClose, MatDialogTitle } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDialog, DIALOG_SHEET_PANEL, TALL_SHEET_PANEL } from './app-dialog';
import { CARD_DIALOG_PANEL, PHONE } from './card-sheet/card-sheet';
import { resetDialogHistory } from './dialog-history';
import { ImportDialog } from './import/import-dialog';
import { armSecondPress } from './second-press';

/**
 * RJ 2026-12-01: every dialog closes on Back (and Escape), on every screen size; on phones a plain dialog is the card
 * dialog's bottom sheet (handle, slide, swipe down). `AppDialog` stands in for MatDialog app-wide (app.config.ts).
 */
@Component({ template: '' })
class Blank {}

@Component({
  imports: [MatDialogTitle, MatDialogClose],
  template: `<h2 mat-dialog-title>Plain</h2>
    <button type="button" [mat-dialog-close]="'done'">Close</button>`,
})
class Plain {}

const MARKER = 'riftDialog';
const marker = () => (history.state as Record<string, unknown> | null)?.[MARKER];
const marked = () => marker() !== undefined;
const popped = () =>
  new Promise<void>((r) => addEventListener('popstate', () => setTimeout(r, 0), { once: true }));
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** Resolves once no popstate has arrived for `quietMs` (as dialog-history.spec.ts): earlier tests' entries are gone. */
function historyQuiet(quietMs = 100, maxMs = 3000): Promise<void> {
  return new Promise((resolve) => {
    const start = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          removeEventListener('popstate', arm);
          resolve();
        },
        Date.now() - start >= maxMs ? 0 : quietMs,
      );
    };
    addEventListener('popstate', arm);
    arm();
  });
}
const pane = () => document.querySelector<HTMLElement>('.cdk-overlay-pane:last-of-type');

function useWidth(phone: boolean): void {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q === PHONE ? phone : false,
    media: q,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
}

describe('AppDialog (RJ 2026-12-01)', () => {
  let dialog: MatDialog;
  beforeEach(async () => {
    await historyQuiet();
    resetDialogHistory();
    // Start every test on an entry without a dialog marker.
    history.replaceState({}, '', location.href);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Blank }]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MatDialog, useClass: AppDialog },
      ],
    });
    dialog = TestBed.inject(MatDialog);
  });
  afterEach(async () => {
    // A close remembers the last press: leave one that no press of another spec file can be near.
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: -1e6, clientY: -1e6 }));
    armSecondPress();
    dialog.closeAll();
    await historyQuiet();
    resetDialogHistory();
    vi.unstubAllGlobals();
  });

  for (const phone of [false, true]) {
    const size = phone ? 'phone' : 'desktop';

    it(`Back closes a plain dialog and stays on the page (${size})`, async () => {
      useWidth(phone);
      const url = location.href;
      const ref = dialog.open(Plain);
      TestBed.tick();
      expect(marked()).toBe(true);
      const closed = vi.fn();
      ref.afterClosed().subscribe(closed);
      const back = popped();
      history.back();
      await back;
      await tick(20);
      expect(closed).toHaveBeenCalledTimes(1);
      expect(location.href).toBe(url);
      expect(marked()).toBe(false);
    });

    it(`a close of any other kind takes the history entry off again (${size})`, async () => {
      useWidth(phone);
      const ref = dialog.open(Plain);
      TestBed.tick();
      expect(marked()).toBe(true);
      const result = new Promise((r) => ref.afterClosed().subscribe(r));
      const cleaned = popped();
      document.querySelector<HTMLButtonElement>('mat-dialog-container button')!.click();
      expect(await result).toBe('done'); // the dialog's own result is kept
      await cleaned;
      expect(marked()).toBe(false);
    });
  }

  for (const phone of [false, true]) {
    const size = phone ? 'phone' : 'desktop';
    it(`H-1315 / SYNC-185: Back does not close a required (disableClose) dialog; its history entry comes back (${size})`, async () => {
      useWidth(phone);
      const url = location.href;
      const ref = dialog.open(Plain, { disableClose: true });
      TestBed.tick();
      const closed = vi.fn();
      ref.afterClosed().subscribe(closed);
      const back = popped();
      history.back();
      await back;
      await tick(20);
      expect(closed).not.toHaveBeenCalled();
      expect(location.href).toBe(url);
      expect(marked()).toBe(true);
      // Its own buttons still close it, and the entry goes again.
      const cleaned = popped();
      document.querySelector<HTMLButtonElement>('mat-dialog-container button')!.click();
      await cleaned;
      await tick(20);
      expect(closed).toHaveBeenCalledTimes(1);
      expect(marked()).toBe(false);
    });
  }

  for (const required of [true, false]) {
  it(`H-1315 / SYNC-185: phones: a drag down of the title ${required ? 'does not close a required (disableClose) dialog, which has no handle' : 'closes a plain dialog (control)'}`, async () => {
    useWidth(true);
    const ref = dialog.open(Plain, { disableClose: required });
    TestBed.tick();
    const p = pane()!;
    expect(p.classList).toContain(DIALOG_SHEET_PANEL);
    expect(p.querySelector('.dialog-sheet-handle') === null).toBe(required);
    const closed = vi.fn();
    ref.afterClosed().subscribe(closed);
    const title = p.querySelector<HTMLElement>('.mat-mdc-dialog-title')!;
    const ev = (type: string, y: number, t: number) =>
      Object.defineProperties(new MouseEvent(type, { bubbles: true, clientY: y, button: 0 }), {
        pointerId: { value: 1 },
        isPrimary: { value: true },
        timeStamp: { value: t },
      });
    title.dispatchEvent(ev('pointerdown', 10, 0));
    for (let i = 1; i <= 10; i++) dispatchEvent(ev('pointermove', 10 + i * 60, i * 10));
    dispatchEvent(ev('pointerup', 610, 120));
    await tick(400);
    expect(closed).toHaveBeenCalledTimes(required ? 0 : 1);
    if (required) expect(p.style.transform).toBe('');
  });
  }

  /** A press on `target` as a pointer makes it, `ms` after the first; whether it got to `target`. */
  function press(target: HTMLElement, from: number, ms: number): boolean {
    const arrived = vi.fn();
    target.addEventListener('click', arrived, { once: true });
    const e = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: 50, clientY: 50 });
    Object.defineProperty(e, 'timeStamp', { value: from + ms });
    target.dispatchEvent(e);
    target.removeEventListener('click', arrived);
    return arrived.mock.calls.length === 1;
  }

  for (const phone of [false, true]) {
    const size = phone ? 'phone' : 'desktop';
    it(`H-2126, H-2127, H-2131: the press that opens a dialog can't also press what stands in it (${size})`, () => {
      useWidth(phone);
      const opener = document.body.appendChild(document.createElement('button'));
      opener.addEventListener('click', () => dialog.open(Plain));
      const t = phone ? 3e7 : 2e7;
      expect(press(opener, t, 0)).toBe(true);
      TestBed.tick();
      const inside = document.querySelector<HTMLButtonElement>('mat-dialog-container button')!;
      expect(press(inside, t, 130)).toBe(false);
      expect(dialog.openDialogs.length).toBe(1);
      expect(press(inside, t, 500)).toBe(true);
      opener.remove();
    });

    it(`H-2128: the press that closes a dialog can't also press what lies under it, from the moment the close begins (${size})`, async () => {
      useWidth(phone);
      const under = document.body.appendChild(document.createElement('button'));
      const ref = dialog.open(Plain);
      TestBed.tick();
      const closed = new Promise((r) => ref.afterClosed().subscribe(r));
      // The sheet slides for 100 ms before Material closes it; jsdom has no styles, so no such time.
      const real = globalThis.getComputedStyle;
      const sheet = pane();
      vi.spyOn(globalThis, 'getComputedStyle').mockImplementation((el, pseudo) =>
        el === sheet ? ({ getPropertyValue: (name: string) => (name === '--dur-med' ? '100ms' : '') } as CSSStyleDeclaration) : real(el, pseudo),
      );
      const t = phone ? 5e7 : 4e7;
      expect(press(document.querySelector<HTMLButtonElement>('mat-dialog-container button')!, t, 0)).toBe(true);
      vi.restoreAllMocks();
      if (phone) expect(dialog.openDialogs.length).toBe(1); // still sliding
      expect(press(under, t, 130)).toBe(false);
      expect(press(under, t, 500)).toBe(true);
      await closed;
      under.remove();
    });
  }

  /** The page with `Plain` opened by a press on a button at `t`; the button returned stands in the same place. */
  function openedByPress(phone: boolean, t: number): HTMLButtonElement {
    useWidth(phone);
    const opener = document.createElement('button');
    opener.addEventListener('click', () => dialog.open(Plain));
    const under = document.createElement('button');
    document.body.append(opener, under);
    expect(press(opener, t, 0)).toBe(true);
    opener.remove();
    TestBed.tick();
    expect(dialog.openDialogs.length).toBe(1);
    return under;
  }

  for (const phone of [false, true]) {
    const size = phone ? 'phone' : 'desktop';
    it(`H-2128: a press opens, Escape closes: a press in the same place after 300 ms counts (${size})`, async () => {
      const t = phone ? 7e7 : 6e7;
      const under = openedByPress(phone, t);
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      Object.defineProperty(escape, 'keyCode', { value: 27 }); // what Material reads
      document.body.dispatchEvent(escape);
      await tick(20);
      expect(dialog.openDialogs.length).toBe(0);
      expect(press(under, t, 300)).toBe(true);
      under.remove();
    });

    it(`H-2128: a press opens, Back closes: a press in the same place after 300 ms counts (${size})`, async () => {
      const t = phone ? 9e7 : 8e7;
      const under = openedByPress(phone, t);
      const back = popped();
      history.back();
      await back;
      await tick(20);
      expect(dialog.openDialogs.length).toBe(0);
      expect(press(under, t, 300)).toBe(true);
      under.remove();
    });

    it(`H-2128: a press opens, a press closes and the dialog's history entry goes: a press in the same place 250 ms later still does nothing (${size})`, async () => {
      const t = phone ? 11e7 : 10e7;
      const under = openedByPress(phone, t);
      expect(marked()).toBe(true);
      const cleaned = popped();
      expect(press(document.querySelector<HTMLButtonElement>('mat-dialog-container button')!, t, 1000)).toBe(true);
      await cleaned;
      expect(marked()).toBe(false);
      expect(press(under, t, 1250)).toBe(false);
      expect(press(under, t, 1500)).toBe(true);
      under.remove();
    });
  }

  it('phones: a plain dialog opens as the bottom sheet with a handle', () => {
    useWidth(true);
    dialog.open(Plain);
    TestBed.tick();
    const p = pane()!;
    expect(p.classList).toContain(DIALOG_SHEET_PANEL);
    expect(p.querySelector('.mat-mdc-dialog-surface > .dialog-sheet-handle')).not.toBeNull();
    expect(p.style.width).toBe('100vw');
    expect(document.querySelector('.cdk-overlay-backdrop')!.classList).toContain(
      'card-sheet-backdrop',
    );
  });

  it('RJ 2026-12-10: Add to your collection at 390px is the tall phone sheet with a handle, like the other form dialogs', () => {
    useWidth(true);
    dialog.open(ImportDialog, { data: { kind: 'collection' }, width: '40rem', panelClass: TALL_SHEET_PANEL });
    TestBed.tick();
    const p = pane()!;
    expect(p.classList).not.toContain('import-deck-panel');
    expect(p.classList).toContain(DIALOG_SHEET_PANEL);
    expect(p.classList).toContain(TALL_SHEET_PANEL);
    expect(document.querySelector('.dialog-sheet-handle')).not.toBeNull();
  });

  it('Import deck at 390px keeps its import panel, with no handle and no sheet', () => {
    useWidth(true);
    dialog.open(ImportDialog, { data: { kind: 'deck' }, width: '40rem' });
    TestBed.tick();
    const p = pane()!;
    expect(p.classList).toContain('import-deck-panel');
    expect(document.querySelector('.dialog-sheet-handle')).toBeNull();
  });

  it('larger screens: the centred dialog, no sheet, no handle', () => {
    useWidth(false);
    dialog.open(Plain);
    TestBed.tick();
    expect(pane()!.classList).not.toContain(DIALOG_SHEET_PANEL);
    expect(document.querySelector('.dialog-sheet-handle')).toBeNull();
  });

  it('leaves the card dialogs alone (they handle Back and the sheet themselves)', () => {
    useWidth(true);
    dialog.open(Plain, { panelClass: CARD_DIALOG_PANEL });
    TestBed.tick();
    expect(marked()).toBe(false);
    expect(pane()!.classList).not.toContain(DIALOG_SHEET_PANEL);
  });

  it("leaves a dialog that keeps Material's close-on-navigation (the editor's leave warning)", () => {
    useWidth(true);
    dialog.open(Plain, { closeOnNavigation: true });
    expect(marked()).toBe(false);
    expect(pane()!.classList).not.toContain(DIALOG_SHEET_PANEL);
  });
});
