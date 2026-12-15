import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_PROVIDERS } from './auth-providers';
import { SYNC_ADAPTERS, SyncService } from './sync.service';
import { FakeAuth, FakeFirestore, FakeRemote } from '../../shared/sync/testing/fakes';
import type { SyncEngine } from '../../shared/sync/sync-engine';
import { CHANGELOG_DATA } from '../changelog/changelog-data';
import { SPEC_WHATS_NEW_DATA } from '../../shared/changelog/testing/whats-new-data';
import { trackRouteTransition } from '../../shared/route-transition';

/**
 * SPEC-012 v0.3.0 section H (H-1507): when the What's new dialog opens, what it shows and what closing it records,
 * through the real `SyncService` over the fake Firebase adapters, with the spec's test data (`0.0.8` undated on top of
 * `0.0.7` Price lists, 2026-12-20). ACs 14 to 19, 22, 23; the layouts (ACs 20, 21) are in the e2e test
 * `e2e/whats-new-h1507.e2e.ts`.
 */
const overlay = () => document.querySelector('.cdk-overlay-container');
const dialogs = () => Array.from(document.querySelectorAll<HTMLElement>('.cdk-overlay-container mat-dialog-container'));
const headings = () => dialogs().map((d) => d.querySelector('h2')?.textContent?.trim());
const whatsNew = () => dialogs().find((d) => d.querySelector('h2')?.textContent?.trim() === "What's new") ?? null;
const okButton = () => whatsNew()?.querySelector<HTMLButtonElement>('button.whats-new-ok') ?? null;
const pause = (ms = 60) => new Promise((r) => setTimeout(r, ms));

@Component({ selector: 'app-other-dialog', template: '<h2 mat-dialog-title>Add to your collection</h2>' })
class OtherDialog {}

const account = (extra: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  createdAt: 1,
  updatedAt: 1,
  syncedAt: 1,
  lastClientVersion: 'x',
  ...extra,
});

async function setUp(opts: { doc?: Record<string, unknown> | null; auth?: FakeAuth } = {}) {
  localStorage.clear();
  const db = new FakeFirestore();
  if (opts.doc !== null) db.docs.set('users/uA', account(opts.doc ?? {}));
  const auth = opts.auth ?? new FakeAuth();
  const remote = new FakeRemote(db);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AUTH_PROVIDERS, useValue: ['password', 'email-link'] },
      { provide: SYNC_ADAPTERS, useValue: async () => ({ auth, remote }) },
      { provide: CHANGELOG_DATA, useValue: SPEC_WHATS_NEW_DATA },
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      {
        provide: MatSnackBar,
        useValue: { open: () => ({ onAction: () => ({ subscribe: () => undefined }) }), dismiss: () => undefined },
      },
    ],
  });
  const sync = TestBed.inject(SyncService);
  sync.start();
  await vi.waitFor(() => expect(sync.status().kind).toBe('signed-out'));
  const engine = (sync as unknown as { engine: SyncEngine }).engine;
  return { sync, engine, db, auth, remote };
}

/** An existing account signs in with its password (no Set a password, no username prompt). */
async function passwordSignIn(engine: SyncEngine): Promise<void> {
  const uid = await engine.passwordAuth('rj@example.com', ['secret', 'pw'].join('-'), false);
  await engine.finishSignIn(uid, 'password');
}

describe("What's new dialog (SPEC-012 LOG-080 to LOG-094, H-1507)", () => {
  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    if (overlay()) overlay()!.innerHTML = '';
    localStorage.clear();
  });

  it("AC 14 existing user on 0.0.6: after the account check one role=dialog named What's new opens with exactly Price lists, its date and bullets, no Coming next, no version, one button Oh, cool! with focus", async () => {
    const { engine } = await setUp({ doc: { lastSeenRelease: '0.0.6' } });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(whatsNew()).not.toBeNull());
    expect(dialogs()).toHaveLength(1);
    const d = whatsNew()!;
    expect(d.getAttribute('role')).toBe('dialog');
    expect(d.getAttribute('aria-modal')).toBe('true');
    const labelledBy = d.getAttribute('aria-labelledby')!;
    expect(document.getElementById(labelledBy)?.textContent?.trim()).toBe("What's new");
    const titles = Array.from(d.querySelectorAll('h3')).map((h) => h.textContent?.trim());
    expect(titles).toEqual(['Price lists']);
    const time = d.querySelector('time')!;
    expect(time.getAttribute('datetime')).toBe('2026-12-20');
    expect(time.textContent?.trim()).toBe('December 20, 2026');
    expect(Array.from(d.querySelectorAll('ul li')).map((li) => li.textContent?.trim())).toEqual([
      'See what your missing cards cost.',
      'Prices update once a week.',
    ]);
    expect(d.textContent).not.toContain('Coming next');
    expect(d.textContent).not.toMatch(/0\.0\.\d/);
    expect(d.querySelector('a')).toBeNull(); // LOG-086 (d): no link to /changelog
    const buttons = Array.from(d.querySelectorAll('button'));
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Oh, cool!']); // LOG-087: no ✕, no Cancel
    expect(buttons[0].classList.contains('mat-mdc-unelevated-button')).toBe(true); // filled
    await vi.waitFor(() => expect(document.activeElement).toBe(okButton()));
  });

  it('AC 15 last seen 0.0.7: no dialog and no account write for it', async () => {
    const { engine, db, sync } = await setUp({ doc: { lastSeenRelease: '0.0.7', lastClientVersion: 'web-dev' } });
    db.resetCounts();
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await pause();
    expect(whatsNew()).toBeNull();
    expect(db.pushLog.some((p) => p.account?.lastSeenRelease !== undefined)).toBe(false);
  });

  it('AC 15 last seen 0.0.9 (a newer build on another device): no dialog and the value stays 0.0.9', async () => {
    const { engine, db, sync } = await setUp({ doc: { lastSeenRelease: '0.0.9' } });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await pause();
    expect(whatsNew()).toBeNull();
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.9');
  });

  it('AC 16 a new account: the create holds 0.0.7 and no What\'s new opens after Choose a username closes', async () => {
    const { engine, db } = await setUp({ doc: null });
    await engine.signIn('google');
    await vi.waitFor(() => expect(headings()).toContain('Choose a username'));
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.7');
    expect(db.writeLog.filter(([p]) => p === 'users/uA')).toEqual([['users/uA', 'set']]);
    TestBed.inject(MatDialog).closeAll();
    await vi.waitFor(() => expect(dialogs()).toHaveLength(0));
    await pause(100);
    expect(whatsNew()).toBeNull();
  });

  it('AC 17 signed out: no What\'s new and no Firebase load', async () => {
    let loads = 0;
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SYNC_ADAPTERS, useValue: async () => (loads++, { auth: new FakeAuth(), remote: new FakeRemote(new FakeFirestore()) }) },
        { provide: CHANGELOG_DATA, useValue: SPEC_WHATS_NEW_DATA },
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    TestBed.inject(SyncService).start();
    await pause(100);
    expect(whatsNew()).toBeNull();
    expect(loads).toBe(0);
  });

  for (const [way, close] of [
    ['(i) Oh, cool!', () => okButton()!.click()],
    [
      '(ii) Escape',
      () => whatsNew()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true } as KeyboardEventInit)),
    ],
    ['(iii) a backdrop click', () => document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click()],
  ] as const) {
    it(`AC 18 ${way} closes it and makes exactly one update() setting lastSeenRelease 0.0.7, touching no other user field`, async () => {
      const { engine, db } = await setUp({ doc: { lastSeenRelease: '0.0.6', username: 'RJ' } });
      await passwordSignIn(engine);
      await vi.waitFor(() => expect(okButton()).not.toBeNull());
      await engine.idle();
      db.resetCounts();
      close();
      await vi.waitFor(() => expect(whatsNew()).toBeNull());
      await vi.waitFor(() => expect(db.get('users/uA').lastSeenRelease).toBe('0.0.7'));
      await engine.idle();
      expect(db.writeLog).toEqual([['users/uA', 'update']]);
      expect(db.pushLog[0].account).not.toHaveProperty('lastClientVersion');
      expect(db.get('users/uA').username).toBe('RJ');
    });
  }

  it('AC 18 offline: Oh, cool! closes it at once, the sync log holds 0.0.7 (pending), and back online the next push writes it', async () => {
    const { engine, db, remote, sync } = await setUp({ doc: { lastSeenRelease: '0.0.6' } });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(okButton()).not.toBeNull());
    await engine.idle();
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    remote.offline = true;
    db.resetCounts();
    okButton()!.click();
    await vi.waitFor(() => expect(whatsNew()).toBeNull());
    await vi.waitFor(() => expect(engine.lastSeenRelease()).toBe('0.0.7'));
    expect(db.writes).toBe(0);
    online.mockReturnValue(true);
    remote.offline = false;
    await sync.syncNow();
    await engine.idle();
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.7');
    online.mockRestore();
  });

  it('AC 19 last seen 0.0.4: Price lists, Sign in with a password, Scan your cards in that order, nothing older', async () => {
    const { engine } = await setUp({ doc: { lastSeenRelease: '0.0.4' } });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(whatsNew()).not.toBeNull());
    expect(Array.from(whatsNew()!.querySelectorAll('h3')).map((h) => h.textContent?.trim())).toEqual([
      'Price lists',
      'Sign in with a password',
      'Scan your cards',
    ]);
  });

  it('AC 19 an account from before v0.3.0 (no lastSeenRelease): Price lists only', async () => {
    const { engine } = await setUp({ doc: {} });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(whatsNew()).not.toBeNull());
    expect(Array.from(whatsNew()!.querySelectorAll('h3')).map((h) => h.textContent?.trim())).toEqual(['Price lists']);
  });

  it('AC 22 / LOG-084 (d) an email-link account with no password: Set a password opens first, What\'s new only after it closes; never two at once', async () => {
    const auth = new FakeAuth();
    auth.email = 'rj@example.com';
    auth.passwordSet = false;
    const { engine } = await setUp({ doc: { lastSeenRelease: '0.0.6' }, auth });
    let most = 0;
    const watch = setInterval(() => (most = Math.max(most, dialogs().length)), 5);
    await engine.signIn('email-link', 'rj@example.com');
    await vi.waitFor(() => expect(headings()).toContain('Set a password'));
    await pause(100);
    expect(whatsNew()).toBeNull();
    TestBed.inject(MatDialog).openDialogs.find((r) => r.componentInstance?.constructor.name.includes('SetPassword'))!.close('saved');
    await vi.waitFor(() => expect(whatsNew()).not.toBeNull());
    clearInterval(watch);
    expect(most).toBe(1);
  });

  it("AC 22 / LOG-084 (d) the released-name prompt, Choose a new username, opens before What's new", async () => {
    const { engine } = await setUp({ doc: { lastSeenRelease: '0.0.6', usernameReleased: 'rj' } });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(headings().some((h) => /username/i.test(h ?? ''))).toBe(true));
    await pause(100);
    expect(whatsNew()).toBeNull();
    TestBed.inject(MatDialog).closeAll();
    await vi.waitFor(() => expect(whatsNew()).not.toBeNull());
    expect(dialogs()).toHaveLength(1);
  });

  it("AC 22 / LOG-084 (d) a dialog the user opened before the account check finished: What's new waits until it is closed", async () => {
    const { engine } = await setUp({ doc: { lastSeenRelease: '0.0.6' } });
    const ref = TestBed.inject(MatDialog).open(OtherDialog);
    await passwordSignIn(engine);
    await engine.idle();
    await pause(100);
    expect(whatsNew()).toBeNull();
    ref.close();
    await vi.waitFor(() => expect(whatsNew()).not.toBeNull());
    expect(dialogs()).toHaveLength(1);
  });

  it("AC 22 / LOG-084 (e) What's new waits for a running route view transition (routeSettled), then opens", async () => {
    const { engine } = await setUp({ doc: { lastSeenRelease: '0.0.6' } });
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    await passwordSignIn(engine);
    await engine.idle();
    await pause(100);
    expect(whatsNew()).toBeNull();
    finish();
    await vi.waitFor(() => expect(whatsNew()).not.toBeNull());
  });

  it("AC 23 / LOG-084 (f) the account write failed and the session goes on: later sync passes don't open it again", async () => {
    const { engine, remote, sync } = await setUp({ doc: { lastSeenRelease: '0.0.6' } });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(okButton()).not.toBeNull());
    await engine.idle();
    remote.failRules = [{ ref: 'account', code: 'unknown' }];
    okButton()!.click();
    await vi.waitFor(() => expect(whatsNew()).toBeNull());
    await engine.idle();
    await sync.syncNow();
    await sync.syncNow();
    await pause(100);
    expect(whatsNew()).toBeNull();
  });

  it('AC 23 / LOG-084 (f) shown once per release per page load even when the cache is set back (the write never landed)', async () => {
    const { engine, sync } = await setUp({ doc: { lastSeenRelease: '0.0.6' } });
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(okButton()).not.toBeNull());
    TestBed.inject(MatDialog).closeAll();
    await vi.waitFor(() => expect(whatsNew()).toBeNull());
    // Even if the device's value were still older (e.g. the cache was cleared by another tab's write), not again.
    vi.spyOn(engine, 'lastSeenRelease').mockReturnValue('0.0.6');
    await sync.syncNow();
    await pause(100);
    expect(whatsNew()).toBeNull();
  });

  it('LOG-092 (c) focus returns to the element that had it before it opened', async () => {
    const { engine } = await setUp({ doc: { lastSeenRelease: '0.0.6' } });
    const before = document.createElement('button');
    before.textContent = 'Before';
    document.body.appendChild(before);
    before.focus();
    await passwordSignIn(engine);
    await vi.waitFor(() => expect(document.activeElement).toBe(okButton()));
    okButton()!.click();
    await vi.waitFor(() => expect(whatsNew()).toBeNull());
    await vi.waitFor(() => expect(document.activeElement).toBe(before));
    before.remove();
  });
});
