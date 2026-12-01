import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDialog } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import { confirmDialog, openConfirmDialog, type ConfirmDialogData } from './confirm-dialog';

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
});
