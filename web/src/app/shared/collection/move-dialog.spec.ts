import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('SPEC-005 OWN-170 (c) (H-1942, H-1221): what is read aloud: the list "From", its options "<place>, n copies" and the To radios "<place>, <second line>"', async () => {
    dialog.open(
      MoveDialog,
      dialogConfig('medium', {
        data: {
          ...DATA,
          sources: [DATA.sources[0], { ...DATA.sources[1], name: 'Generated Binder' }],
          destinations: (from) => [
            { ...DATA.destinations(null, [])[0], disabled: from?.kind === 'none' ? 'Here now' : null },
            { key: 'f:f1', place: { kind: 'folder', folderId: 'f1' }, icon: 'menu_book', name: 'Generated Binder', note: null, disabled: from?.kind === 'folder' ? 'Here now' : null, cap: null },
          ],
        } satisfies MoveDialogData,
      }),
    );
    const settle = async () => {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 0));
      TestBed.tick();
    };
    /** The words of an element a screen reader gets: without what is hidden from it. */
    const spoken = (e: Element) => {
      const copy = e.cloneNode(true) as Element;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      return text(copy);
    };
    await settle();
    const c = container();
    const from = c.querySelector<HTMLElement>('mat-select[aria-labelledby~="move-from-label"]')!;
    expect(from.getAttribute('role')).toBe('combobox');
    expect(from.hasAttribute('aria-label')).toBe(false);
    const labels = from.getAttribute('aria-labelledby')!.trim().split(/\s+/);
    expect(labels.map((id) => spoken(document.getElementById(id)!))).toEqual(['From']);
    from.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    await settle();
    const options = Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
    expect(options.map((o) => o.getAttribute('role'))).toEqual(['option', 'option']);
    expect(options.map(spoken)).toEqual(['Card Inbox, 1 copy', 'Generated Binder, 2 copies']);
    options[1].click();
    await settle();
    const radios = Array.from(c.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios.some((r) => r.hasAttribute('aria-label') || r.hasAttribute('aria-labelledby'))).toBe(false);
    expect(radios.map((r) => Array.from(r.labels!).map(spoken).join())).toEqual(['Card Inbox', 'Generated Binder, Here now']);
  });

  it('OWN-159: the title is the dialog shell\'s mat-dialog-title (styled once in styles.scss: Archivo 800, 20 px)', () => {
    dialog.open(MoveDialog, dialogConfig('medium', { data: DATA }));
    TestBed.tick();
    const title = container().querySelector('h2.mat-mdc-dialog-title')!;
    expect(text(title)).toBe('Move Ion Arc');
  });

  // SPEC-015 0.10 AC 34's data: Fury Rune OGN-007a ×3 in Card Inbox, 1 foil; Main binder is empty.
  const AC34: MoveDialogData = {
    cardName: 'Fury Rune',
    cardKey: 'fury rune',
    sources: [{ place: { kind: 'none' }, name: 'Card Inbox', byKey: new Map([['OGN-007a/298', 3]]), marks: new Map([['OGN-007a/298', { f: 1 }]]) }],
    from: { kind: 'none' },
    copyKey: 'OGN-007a/298',
    printingLabel: () => 'OGN-007a Alt art',
    destinations: () => [
      { key: 'none', place: { kind: 'none' }, icon: 'inbox', name: 'Card Inbox', note: null, disabled: 'Here now', cap: null },
      { key: 'f:f_main01', place: { kind: 'folder', folderId: 'f_main01' }, icon: 'menu_book', name: 'Main binder', note: null, disabled: null, cap: null },
    ],
  };
  const settle = async () => {
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 0));
    TestBed.tick();
  };
  const printingSelect = () => container().querySelector<HTMLElement>('mat-select[aria-labelledby~="move-printing-label"]');
  const more = () => Array.from(container().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.getAttribute('aria-label') === 'More copies')!;

  it('SPEC-015 COPY-108 (c) / AC 34 (H-1536): the Printing select lists each (printing, mark kind) of From; picking "OGN-007a Alt art Foil" caps the stepper at 1 and the move carries mark f', async () => {
    const ref = dialog.open(MoveDialog, dialogConfig('medium', { data: AC34 }));
    let closed: unknown;
    ref.afterClosed().subscribe((v) => (closed = v));
    await settle();
    const sel = printingSelect()!;
    expect(sel).not.toBeNull();
    // Opened from the unmarked tile: it starts on the unmarked copies.
    expect(text(sel)).toBe('OGN-007a Alt art, 2 copies');
    expect(text(container().querySelector('.of'))).toBe('of 2');
    sel.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    await settle();
    expect(Array.from(document.querySelectorAll('mat-option')).map(text)).toEqual(['OGN-007a Alt art, 2 copies', 'OGN-007a Alt art Foil, 1 copy']);
    document.querySelectorAll<HTMLElement>('mat-option')[1].click();
    await settle();
    expect(text(sel)).toBe('OGN-007a Alt art Foil, 1 copy');
    // The stepper's maximum is that kind's copies in From.
    expect(text(container().querySelector('.of'))).toBe('of 1');
    expect(more().disabled).toBe(true);
    container().querySelector<HTMLInputElement>('input[type="radio"][value="f:f_main01"]')!.click();
    await settle();
    Array.from(container().querySelectorAll<HTMLButtonElement>('button')).find((b) => text(b) === 'Move 1 copy')!.click();
    await settle();
    expect(closed).toEqual([{ cardKey: 'fury rune', copyKey: 'OGN-007a/298', mark: 'f', count: 1, from: { kind: 'none' }, to: { kind: 'folder', folderId: 'f_main01' } }]);
  });

  it('SPEC-015 COPY-108 (c) (H-1536): opened from a FOIL tile the dialog starts on the foil copies; from the unmarked tile a move carries mark n', async () => {
    dialog.open(MoveDialog, dialogConfig('medium', { data: { ...AC34, mark: 'f' } }));
    await settle();
    expect(text(printingSelect())).toBe('OGN-007a Alt art Foil, 1 copy');
    expect(text(container().querySelector('.of'))).toBe('of 1');
    dialog.closeAll();
    await settle();

    const ref = dialog.open(MoveDialog, dialogConfig('medium', { data: { ...AC34, mark: 'n' } }));
    let closed: unknown;
    ref.afterClosed().subscribe((v) => (closed = v));
    await settle();
    container().querySelector<HTMLInputElement>('input[type="radio"][value="f:f_main01"]')!.click();
    await settle();
    more().click();
    await settle();
    expect(text(container().querySelector('.num'))).toBe('2');
    expect(more().disabled).toBe(true); // the unmarked kind's 2 copies
    Array.from(container().querySelectorAll<HTMLButtonElement>('button')).find((b) => text(b) === 'Move 2 copies')!.click();
    await settle();
    expect(closed).toEqual([{ cardKey: 'fury rune', copyKey: 'OGN-007a/298', mark: 'n', count: 2, from: { kind: 'none' }, to: { kind: 'folder', folderId: 'f_main01' } }]);
  });

  it('SPEC-015 COPY-108 (c) (H-1536): the Printing select shows only when From holds more than one (printing, kind) pair; with no marks the move carries no kind', async () => {
    const plain: MoveDialogData = { ...AC34, sources: [{ place: { kind: 'none' }, name: 'Card Inbox', byKey: new Map([['OGN-007a/298', 3]]) }] };
    const ref = dialog.open(MoveDialog, dialogConfig('medium', { data: plain }));
    let closed: unknown;
    ref.afterClosed().subscribe((v) => (closed = v));
    await settle();
    expect(printingSelect()).toBeNull();
    expect(text(container().querySelector('.of'))).toBe('of 3');
    container().querySelector<HTMLInputElement>('input[type="radio"][value="f:f_main01"]')!.click();
    await settle();
    Array.from(container().querySelectorAll<HTMLButtonElement>('button')).find((b) => text(b) === 'Move 1 copy')!.click();
    await settle();
    expect(closed).toEqual([{ cardKey: 'fury rune', copyKey: 'OGN-007a/298', count: 1, from: { kind: 'none' }, to: { kind: 'folder', folderId: 'f_main01' } }]);
  });

  it('SPEC-015 COPY-108 (c) / COPY-024 (a) (H-1514): Select mode\'s Move to… moves each selected tile\'s kind, and a plain and a foil tile of one printing are two rows (H-1846)', async () => {
    const warn = vi.spyOn(console, 'warn');
    const ref = dialog.open(MoveDialog, dialogConfig('medium', {
      data: { ...AC34, sources: [], copyKey: null, items: [
        { cardKey: 'fury rune', copyKey: 'OGN-007a/298', label: 'Fury Rune (OGN-007a Alt art Foil)', max: 1, mark: 'f' },
        { cardKey: 'fury rune', copyKey: 'OGN-007a/298', label: 'Fury Rune (OGN-007a Alt art)', max: 2 },
      ] },
    }));
    let closed: unknown;
    ref.afterClosed().subscribe((v) => (closed = v));
    await settle();
    container().querySelector<HTMLInputElement>('input[type="radio"][value="f:f_main01"]')!.click();
    await settle();
    Array.from(container().querySelectorAll<HTMLButtonElement>('button')).find((b) => text(b) === 'Move 3 copies')!.click();
    await settle();
    expect(closed).toEqual([
      { cardKey: 'fury rune', copyKey: 'OGN-007a/298', mark: 'f', count: 1, from: { kind: 'none' }, to: { kind: 'folder', folderId: 'f_main01' } },
      { cardKey: 'fury rune', copyKey: 'OGN-007a/298', count: 2, from: { kind: 'none' }, to: { kind: 'folder', folderId: 'f_main01' } },
    ]);
    // No track key twice. Angular looks for it only when it draws the list again, so after the presses.
    expect(warn.mock.calls.flat().filter((m) => String(m).includes('NG0955'))).toEqual([]);
    warn.mockRestore();
  });
});
