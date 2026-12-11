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

  it('SPEC-005 OWN-170 (c) / COPY-021 (H-1219): every To row variant reads "<place>, <second line>" (needs, Here now, Locked, complete, Read-only, Tagged, not used for decks)', () => {
    const row = (name: string, note: string | null, disabled: string | null) => ({
      key: name,
      place: { kind: 'none' as const },
      icon: 'inbox' as const,
      name,
      note,
      disabled,
      cap: null,
    });
    dialog.open(
      MoveDialog,
      dialogConfig('medium', {
        data: {
          ...DATA,
          destinations: () => [
            row('Card Inbox', null, null),
            row('Generated Binder', null, 'Here now'),
            row('Tempest', null, 'Locked, complete'),
            row('Old deck', null, 'Read-only'),
            row('Open deck', 'needs 2 more', 'Tagged Exclude from decks'),
            row('Spare', 'not used for decks', null),
            row('Needy', 'needs 1 more', null),
          ],
        },
      }),
    );
    TestBed.tick();
    const names = Array.from(container().querySelectorAll('label.dest .dest-text')).map((t) => text(t).replace(/ ,/g, ','));
    expect(names).toEqual([
      'Card Inbox',
      'Generated Binder, Here now',
      'Tempest, Locked, complete',
      'Old deck, Read-only',
      'Open deck, Tagged Exclude from decks',
      'Spare, not used for decks',
      'Needy, needs 1 more',
    ]);
    // Each second line follows a hidden in-flow ", " inside the name span (no space before the comma).
    const withSep = Array.from(container().querySelectorAll('label.dest')).filter((l) => l.querySelector('.dest-name .sr-zero'));
    expect(withSep.length).toBe(6);
  });

  it('OWN-159: the title is the dialog shell\'s mat-dialog-title (styled once in styles.scss: Archivo 800, 20 px)', () => {
    dialog.open(MoveDialog, dialogConfig('medium', { data: DATA }));
    TestBed.tick();
    const title = container().querySelector('h2.mat-mdc-dialog-title')!;
    expect(text(title)).toBe('Move Ion Arc');
  });
});
