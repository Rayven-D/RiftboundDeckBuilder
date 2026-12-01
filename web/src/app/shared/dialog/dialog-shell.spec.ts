import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButton } from '@angular/material/button';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDialog, DIALOG_SHEET_PANEL } from '../app-dialog';
import { PHONE } from '../card-sheet/card-sheet';
import { resetDialogHistory } from '../dialog-history';
import { DialogShell } from './dialog-shell';
import { DIALOG_MAX_WIDTH, DIALOG_WIDTH, dialogConfig } from './dialog-sizes';

/** RJ 2026-12-01: the shared dialog frame (shared/dialog/dialog-shell.ts) and the size presets. */
@Component({ template: '' })
class Blank {}

@Component({
  imports: [DialogShell, MatButton, MatDialogClose],
  template: `
    <app-dialog-shell [title]="title()" [closeButton]="close()" [form]="form()" (submitted)="submits.update((n) => n + 1)">
      <p class="body">Body text</p>
      <input class="field" type="text" />
      <ng-container dialogActions>
        <button matButton type="button" class="cancel" [mat-dialog-close]="'cancel'">Cancel</button>
        <button matButton="filled" [attr.type]="form() ? 'submit' : 'button'" class="primary">Save</button>
      </ng-container>
    </app-dialog-shell>
  `,
})
class Sample {
  readonly title = signal<string | null>('Rename deck');
  readonly close = signal(false);
  readonly form = signal(false);
  readonly submits = signal(0);
}

const surface = () => document.querySelector<HTMLElement>('.mat-mdc-dialog-surface')!;
const container = () => document.querySelector<HTMLElement>('mat-dialog-container')!;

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

describe('DialogShell (RJ 2026-12-01)', () => {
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
    vi.unstubAllGlobals();
  });

  function open(set: (s: Sample) => void = () => undefined): MatDialogRef<Sample> {
    const ref = dialog.open(Sample, dialogConfig('medium'));
    set(ref.componentInstance);
    TestBed.tick();
    return ref;
  }

  it("renders Material's title, content and actions, and the title names the dialog", async () => {
    open();
    const title = surface().querySelector('h2.mat-mdc-dialog-title')!;
    expect(title.textContent?.trim()).toBe('Rename deck');
    expect(surface().querySelector('.mat-mdc-dialog-content .body')?.textContent).toBe('Body text');
    const actions = surface().querySelector('.mat-mdc-dialog-actions')!;
    expect(actions.classList).toContain('mat-mdc-dialog-actions-align-end');
    // The projected buttons are the actions' own children (no wrapper), in source order.
    expect([...actions.children].map((b) => b.className.includes('cancel') ? 'cancel' : 'primary')).toEqual(['cancel', 'primary']);
    await vi.waitFor(() => expect(container().getAttribute('aria-labelledby')).toBe(title.id));
  });

  it('the shell takes no box: its parts sit in the surface layout', () => {
    open();
    expect(getComputedStyle(surface().querySelector('app-dialog-shell')!).display).toBe('contents');
  });

  it('no ✕ unless asked; the ✕ closes with no result and has an accessible name', async () => {
    const plain = open();
    expect(surface().querySelector('.app-dialog-close')).toBeNull();
    plain.close();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
    const ref = open((s) => s.close.set(true));
    const result = new Promise((r) => ref.afterClosed().subscribe(r));
    const x = surface().querySelector<HTMLButtonElement>('button.app-dialog-close')!;
    expect(x.getAttribute('aria-label')).toBe('Close');
    expect(surface().querySelector('.mat-mdc-dialog-title')!.classList).toContain('app-dialog-title--close');
    x.click();
    expect(await result).toBeUndefined();
  });

  it('an action with mat-dialog-close closes with its result', async () => {
    const ref = open();
    const result = new Promise((r) => ref.afterClosed().subscribe(r));
    surface().querySelector<HTMLButtonElement>('button.cancel')!.click();
    expect(await result).toBe('cancel');
  });

  it('form: content and actions share one novalidate form; submit emits once and never reloads', () => {
    const ref = open((s) => s.form.set(true));
    const form = surface().querySelector('form.app-dialog-form')!;
    expect(form.hasAttribute('novalidate')).toBe(true);
    expect(form.querySelector('.mat-mdc-dialog-content .field')).not.toBeNull();
    expect(form.querySelector('.mat-mdc-dialog-actions .primary')).not.toBeNull();
    const event = new Event('submit', { cancelable: true });
    form.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(ref.componentInstance.submits()).toBe(1);
  });

  it('without form there is no form element', () => {
    open();
    expect(surface().querySelector('form')).toBeNull();
  });

  it('without a title there is no heading (the open site names the dialog)', () => {
    open((s) => s.title.set(null));
    expect(surface().querySelector('.mat-mdc-dialog-title')).toBeNull();
  });

  it("phones: AppDialog's bottom sheet finds the shell's title and content (its drag zones)", () => {
    useWidth(true);
    open();
    const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
    expect(pane.classList).toContain(DIALOG_SHEET_PANEL);
    expect(pane.querySelector('.dialog-sheet-handle')).not.toBeNull();
    expect(pane.querySelector('.mat-mdc-dialog-title')).not.toBeNull();
    expect(pane.querySelector('.mat-mdc-dialog-content')).not.toBeNull();
  });
});

describe('dialog sizes (RJ 2026-12-01)', () => {
  it('named widths, one max width, the dialog motion and first-control focus', () => {
    expect(DIALOG_WIDTH).toEqual({ small: '28rem', medium: '32rem', large: '40rem', wide: '52rem' });
    const c = dialogConfig('small', { data: 1, restoreFocus: false });
    expect(c).toMatchObject({
      width: '28rem',
      maxWidth: DIALOG_MAX_WIDTH,
      autoFocus: 'first-tabbable',
      data: 1,
      restoreFocus: false,
      enterAnimationDuration: '220ms',
      exitAnimationDuration: '120ms',
    });
  });

  it('the open site can change focus, never the width', () => {
    const c = dialogConfig('wide', { autoFocus: 'dialog', width: '10rem' });
    expect(c.autoFocus).toBe('dialog');
    expect(c.width).toBe('52rem');
  });
});
