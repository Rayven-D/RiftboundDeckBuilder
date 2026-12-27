import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDialog } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import { chooseDialog, confirmDialog, openConfirmDialog, type ChoiceDialogData, type ConfirmDialogData } from './confirm-dialog';

/** RJ 2026-12-01: the app's one yes / no question (shared/dialog/confirm-dialog.ts). */
@Component({ template: '' })
class Blank {}

const container = () => document.querySelector<HTMLElement>('mat-dialog-container')!;
const pane = () => document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
const button = (cls: string) => container().querySelector<HTMLButtonElement>(`button.${cls}`)!;

describe('ConfirmDialog (RJ 2026-12-01)', () => {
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
  afterEach(() => {
    dialog.closeAll();
    TestBed.tick();
    resetDialogHistory();
  });

  const DELETE: ConfirmDialogData = {
    title: "Delete 'Kennen Tempo'?",
    body: 'Its 2 copies go back to Card Inbox.',
    confirm: 'Delete',
    danger: true,
  };

  it('an alertdialog named by its title, the body under it, Cancel then the action', async () => {
    openConfirmDialog(dialog, DELETE);
    TestBed.tick();
    const c = container();
    expect(c.getAttribute('role')).toBe('alertdialog');
    const title = c.querySelector('.mat-mdc-dialog-title')!;
    expect(title.textContent?.trim()).toBe("Delete 'Kennen Tempo'?");
    await vi.waitFor(() => expect(c.getAttribute('aria-labelledby')).toBe(title.id));
    expect(c.querySelector('.mat-mdc-dialog-content')?.textContent).toContain('Its 2 copies go back to Card Inbox.');
    const actions = [...c.querySelectorAll<HTMLButtonElement>('.mat-mdc-dialog-actions button')];
    expect(actions.map((b) => b.textContent?.trim())).toEqual(['Cancel', 'Delete']);
    // The way out is a text button; the action is filled, in the danger style when asked.
    expect(actions[0].getAttribute('matbutton')).toBe('');
    expect(actions[1].getAttribute('matbutton')).toBe('filled');
    expect(actions[1].classList).toContain('danger');
  });

  it('the small size', () => {
    openConfirmDialog(dialog, DELETE);
    TestBed.tick();
    expect(pane().style.width).toBe('28rem');
  });

  it('not danger unless asked; labels and the muted note', () => {
    openConfirmDialog(dialog, { title: 'Lock in?', body: 'Body', note: 'Other decks', cancel: 'Keep', confirm: 'Lock in' });
    TestBed.tick();
    expect(button('confirm').classList).not.toContain('danger');
    expect(button('cancel').textContent?.trim()).toBe('Keep');
    expect(container().querySelector('.confirm-note')?.textContent).toBe('Other decks');
  });

  it('focus starts on the way out by default, on the action when asked', async () => {
    openConfirmDialog(dialog, DELETE);
    TestBed.tick();
    await vi.waitFor(() => expect(document.activeElement).toBe(button('cancel')), { timeout: 2000 });
    dialog.closeAll();
    TestBed.tick();
    openConfirmDialog(dialog, { ...DELETE, focus: 'confirm' });
    TestBed.tick();
    await vi.waitFor(() => expect(document.activeElement).toBe(button('confirm')), { timeout: 2000 });
  });

  it('without a title it is named by its body', () => {
    openConfirmDialog(dialog, { body: 'Replace the test data with the Large set?', confirm: 'Replace' });
    TestBed.tick();
    expect(container().querySelector('.mat-mdc-dialog-title')).toBeNull();
    expect(container().getAttribute('aria-label')).toBe('Replace the test data with the Large set?');
  });

  it('results: true for the action, false for the way out, nothing when dismissed', async () => {
    const r1 = openConfirmDialog(dialog, DELETE);
    TestBed.tick();
    const a = new Promise((r) => r1.afterClosed().subscribe(r));
    button('confirm').click();
    expect(await a).toBe(true);

    const r2 = openConfirmDialog(dialog, DELETE);
    TestBed.tick();
    const b = new Promise((r) => r2.afterClosed().subscribe(r));
    button('cancel').click();
    expect(await b).toBe(false);

    const r3 = openConfirmDialog(dialog, DELETE);
    TestBed.tick();
    const c = new Promise((r) => r3.afterClosed().subscribe(r));
    r3.close();
    expect(await c).toBeUndefined();
  });

  it('confirmDialog resolves true only for the action', async () => {
    const yes = confirmDialog(dialog, DELETE);
    TestBed.tick();
    button('confirm').click();
    expect(await yes).toBe(true);
    const no = confirmDialog(dialog, DELETE);
    TestBed.tick();
    button('cancel').click();
    expect(await no).toBe(false);
  });

  describe('a second action (COLL-118 (h), H-2196)', () => {
    const MOVE: ChoiceDialogData = { title: 'Move them?', other: 'Skip cards in decks', confirm: 'Move all' };
    const actions = () => [...container().querySelectorAll<HTMLButtonElement>('.mat-mdc-dialog-actions button')];
    const ask = (data: ChoiceDialogData) => {
      const answer = chooseDialog(dialog, data);
      TestBed.tick();
      return answer;
    };

    it('stands between the way out and the action, outlined; the three stack on phones, are 44px high, and focus starts on the way out', async () => {
      void ask(MOVE);
      expect(actions().map((b) => [b.textContent?.trim(), b.getAttribute('matbutton')])).toEqual([['Cancel', ''], ['Skip cards in decks', 'outlined'], ['Move all', 'filled']]);
      expect(actions().map((b) => getComputedStyle(b).minHeight)).toEqual(['44px', '44px', '44px']);
      expect(container().querySelector('.app-dialog-actions--stack')).not.toBeNull();
      await vi.waitFor(() => expect(document.activeElement).toBe(button('cancel')), { timeout: 2000 });
    });

    it("resolves 'other' for it, true for the action, false for the way out and when dismissed", async () => {
      for (const [press, result] of [['other', 'other'], ['confirm', true], ['cancel', false]] as const) {
        const answer = ask(MOVE);
        button(press).click();
        expect(await answer).toBe(result);
      }
      const dismissed = ask(MOVE);
      dialog.closeAll();
      expect(await dismissed).toBe(false);
    });

    it('without one a question is as it was: two buttons in a row, no class or height of its own', () => {
      void ask({ ...MOVE, other: undefined });
      const chosen = actions().map((b) => b.className);
      const check = () => {
        expect(actions()).toHaveLength(2);
        expect(container().querySelector('.other, .of-three, .app-dialog-actions--stack')).toBeNull();
        expect(actions().map((b) => getComputedStyle(b).minHeight)).not.toContain('44px');
      };
      check();
      dialog.closeAll();
      TestBed.tick();
      openConfirmDialog(dialog, { title: 'Move them?', confirm: 'Move all' });
      TestBed.tick();
      check();
      expect(actions().map((b) => b.className)).toEqual(chosen);
    });

    it('COLL-118 (h) (7): a double press on it answers once, and its second half reaches nothing under the closed dialog', async () => {
      const under = vi.fn();
      document.body.addEventListener('click', under);
      document.body.addEventListener('mousedown', under);
      const press = (target: Element, type: string) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 700, clientY: 500, detail: 1 }));
      const answer = ask(MOVE);
      press(button('other'), 'click');
      expect(await answer).toBe('other');
      expect(document.querySelector('mat-dialog-container')).toBeNull();
      under.mockClear();
      press(document.body, 'mousedown');
      press(document.body, 'click');
      expect(under).not.toHaveBeenCalled();
      document.body.removeEventListener('click', under);
      document.body.removeEventListener('mousedown', under);
    });
  });
});
