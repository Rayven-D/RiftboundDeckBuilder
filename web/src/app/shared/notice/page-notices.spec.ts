/**
 * SYNC-087 / AC 114 / H-1081 (RJ 2026-12-09): page-bound info notices close when the router path changes, and only those.
 */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { noticeOptions } from '../sync/notice';
import { injectNotices } from './notice-snack-bar';
import { PageNotices, pathOf } from './page-notices';

@Component({ template: '' })
class Blank {}

const text = () => Array.from(document.querySelectorAll('app-notice')).map((n) => n.textContent ?? '');
const shown = (s: string) => text().some((t) => t.includes(s));

let snackBar: MatSnackBar;
let router: Router;
let page: PageNotices;

beforeEach(async () => {
  TestBed.configureTestingModule({
    providers: [
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideRouter([
        { path: 'decks/:id', component: Blank },
        { path: 'wishlist', component: Blank },
      ]),
    ],
  });
  snackBar = TestBed.runInInjectionContext(() => injectNotices());
  router = TestBed.inject(Router);
  page = TestBed.inject(PageNotices);
  await router.navigateByUrl('/decks/a');
});

afterEach(() => {
  snackBar.dismiss();
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
});

describe('SYNC-087 / AC 114 / H-1081 page-bound info notices', () => {
  it('SYNC-087 / AC 114 / H-1081: pathOf drops the query and the fragment', () => {
    expect(pathOf('/decks/a?x=1#top')).toBe('/decks/a');
    expect(pathOf('/wishlist')).toBe('/wishlist');
  });

  it('SYNC-087 / AC 114 / H-1081: a page-bound notice closes when the path changes', async () => {
    page.info(snackBar, 'Nothing to add');
    await vi.waitFor(() => expect(shown('Nothing to add')).toBe(true));
    await router.navigateByUrl('/wishlist');
    await vi.waitFor(() => expect(shown('Nothing to add')).toBe(false));
  });

  it('SYNC-087 / AC 114 / H-1081: a query or fragment change leaves it open', async () => {
    page.info(snackBar, 'Blocked');
    await vi.waitFor(() => expect(shown('Blocked')).toBe(true));
    await router.navigateByUrl('/decks/a?dialog=1');
    await router.navigateByUrl('/decks/a?dialog=1#x');
    await new Promise((r) => setTimeout(r, 20));
    expect(shown('Blocked')).toBe(true);
  });

  it('SYNC-087 / AC 114 / H-1081: a different deck id is a different path and closes it', async () => {
    page.info(snackBar, 'Locked');
    await vi.waitFor(() => expect(shown('Locked')).toBe(true));
    await router.navigateByUrl('/decks/b');
    await vi.waitFor(() => expect(shown('Locked')).toBe(false));
  });

  it('SYNC-087 / AC 114 / H-1081: a notice that is not page-bound stays after a path change', async () => {
    snackBar.open('Account notice', undefined, noticeOptions('info'));
    snackBar.open('Undo me', 'Undo', noticeOptions('info'));
    await vi.waitFor(() => expect(shown('Undo me')).toBe(true));
    await router.navigateByUrl('/wishlist');
    await new Promise((r) => setTimeout(r, 20));
    expect(shown('Undo me')).toBe(true);
  });

  it('SYNC-087 / AC 114 / H-1081: a later notice that replaced it is not closed by the old one', async () => {
    page.info(snackBar, 'Old bound');
    await vi.waitFor(() => expect(shown('Old bound')).toBe(true));
    snackBar.open('Newer plain', undefined, noticeOptions('info'));
    await vi.waitFor(() => expect(shown('Newer plain')).toBe(true));
    await router.navigateByUrl('/wishlist');
    await new Promise((r) => setTimeout(r, 20));
    expect(shown('Newer plain')).toBe(true);
  });

  it('SYNC-087 / AC 114 / H-1081: a late result for a page the user left is never shown', async () => {
    const from = page.current();
    await router.navigateByUrl('/wishlist');
    expect(page.info(snackBar, 'Too late', from)).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(shown('Too late')).toBe(false);
  });

  it('SYNC-087 / AC 114 / H-1081: closing on navigation moves no focus', async () => {
    const button = document.createElement('button');
    document.body.appendChild(button);
    button.focus();
    page.info(snackBar, 'Focus kept');
    await vi.waitFor(() => expect(shown('Focus kept')).toBe(true));
    await router.navigateByUrl('/wishlist');
    await vi.waitFor(() => expect(shown('Focus kept')).toBe(false));
    expect(document.activeElement).toBe(button);
    button.remove();
  });
});
