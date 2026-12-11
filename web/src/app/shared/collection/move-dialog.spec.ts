import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppDialog } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import { dialogConfig } from '../dialog/dialog-sizes';
import { MoveDialog, type MoveDialogData } from './move-dialog';

@Component({ template: '' })
class Blank {}

const container = () => document.querySelector<HTMLElement>('mat-dialog-container')!;
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Ion Arc: one copy in Card Inbox, two in the folder "Binder" (two From places, so From is a select). */
const DATA: MoveDialogData = {
  cardName: 'Ion Arc',
  cardKey: 'ion arc',
  sources: [
    { place: { kind: 'none' }, name: 'Card Inbox', byKey: new Map([['p-ion', 1]]) },
    { place: { kind: 'folder', folderId: 'f1' }, name: 'Binder', byKey: new Map([['p-ion', 2]]) },
  ],
  from: null,
  copyKey: 'p-ion',
  printingLabel: () => 'Ion Arc (OGN-012)',
  destinations: () => [
    { key: 'none', place: { kind: 'none' }, icon: 'inbox', name: 'Card Inbox', note: null, disabled: null, cap: null },
  ],
};

describe('Move dialog (SPEC-005 OWN-159, H-788, Dialog Conventions 8)', () => {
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
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('OWN-159 / SPEC-005 AC 83: "From" is a Material select (no native select), labelled From, options "<place>" with "n copies" on the right', async () => {
    dialog.open(MoveDialog, dialogConfig('medium', { data: DATA }));
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 0));
    TestBed.tick();
    const c = container();
    expect(c.querySelector('select')).toBeNull();
    const from = c.querySelector<HTMLElement>('mat-select[aria-labelledby~="move-from-label"]')!;
    expect(from).not.toBeNull();
    expect(text(c.querySelector('#move-from-label'))).toBe('From');
    expect(text(from)).toBe('Card Inbox, 1 copy');
    from.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 0));
    TestBed.tick();
    const options = Array.from(document.querySelectorAll('mat-option')).map(text);
    expect(options).toEqual(['Card Inbox, 1 copy', 'Binder, 2 copies']);
    (document.querySelectorAll<HTMLElement>('mat-option')[1]).click();
    TestBed.tick();
    expect(text(from)).toBe('Binder, 2 copies');
    // The stepper's maximum follows the new From count.
    expect(text(c.querySelector('.of'))).toBe('of 2');
  });

  it('OWN-159: the title is the dialog shell\'s mat-dialog-title (styled once in styles.scss: Archivo 800, 20 px)', () => {
    dialog.open(MoveDialog, dialogConfig('medium', { data: DATA }));
    TestBed.tick();
    const title = container().querySelector('h2.mat-mdc-dialog-title')!;
    expect(text(title)).toBe('Move Ion Arc');
  });
});
