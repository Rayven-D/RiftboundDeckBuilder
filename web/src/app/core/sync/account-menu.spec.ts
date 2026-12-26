import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { AccountMenu } from './account-menu';
import * as dialogs from './sync-dialogs';
import { DeleteAccountDialog, SignInDialog, SignOutDialog } from './sync-dialogs';
import { SYNC_ADAPTERS, SYNCED_NOTICE, SyncService, isEmailLinkUrl } from './sync.service';
import { noticeOptions } from '../../shared/sync/notice';
import { environment } from '../../../environments/environment';
import { enabledProviders, type SyncStatus } from '../../shared/sync/sync-types';
import { statusParts } from '../../shared/sync/status-text';
import { spokenText } from '../../shared/spoken-text';
import type { StoredSyncLog } from '../../shared/sync/sync-types';
import { emptySyncLog } from '../../shared/sync/sync-log';
import { FakeAuth, FakeFirestore, FakeRemote } from '../../shared/sync/testing/fakes';
import { AppStores } from '../storage/app-stores';
import { STORAGE_KEYS } from '../storage/local-stores';
import { CHANGELOG_DATA } from '../changelog/changelog-data';

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
const buttons = (root: HTMLElement) => Array.from(root.querySelectorAll('button')).map(text);
/** Disabled natively or through Material's disabledInteractive (Sync now, H-122). */
const isDisabled = (b: HTMLButtonElement) => b.disabled || b.getAttribute('aria-disabled') === 'true';

describe('Sign-in UI (SPEC-010)', () => {
  let adapterLoads: number;
  const setup = () => {
    adapterLoads = 0;
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        {
          provide: SYNC_ADAPTERS,
          useValue: async () => {
            adapterLoads++;
            throw new Error('not in unit tests');
          },
        },
      ],
    });
  };

  it('SYNC-007 / SYNC-002 / AC 35 the Sign in action is shown to a signed-out visitor (no sign-in flag), still without loading Firebase', async () => {
    setup();
    const fixture = TestBed.createComponent(AccountMenu);
    TestBed.inject(SyncService).start();
    await fixture.whenStable();
    expect(buttons(fixture.nativeElement)).toEqual(['Sign in']);
    expect(adapterLoads).toBe(0);
  });

  it('SYNC-081 / H-2147 offline, a page whose code can\'t be loaded says "You\'re offline.", once per press; online, or for another error, nothing is said', async () => {
    setup();
    let error = new TypeError('Failed to fetch dynamically imported module: http://localhost/page.js');
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'late', loadComponent: () => Promise.reject(error) }]);
    const fixture = TestBed.createComponent(AccountMenu);
    await fixture.whenStable();
    const open = vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockReturnValue({} as never);
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const press = () => router.navigateByUrl('/late').catch(() => undefined);
    try {
      await press();
      expect(open.mock.calls).toEqual([["You're offline.", 'OK', noticeOptions('error')]]);
      expect(router.url).toBe('/');
      await press();
      expect(open).toHaveBeenCalledTimes(2);
      online.mockReturnValue(true);
      await press();
      online.mockReturnValue(false);
      error = new TypeError('x is not a function');
      await press();
      expect(open).toHaveBeenCalledTimes(2);
    } finally {
      open.mockRestore();
      online.mockRestore();
      fixture.destroy();
    }
  });

  it('SYNC-002 a stored linked uid with sessionExpected false loads no Firebase at start-up', async () => {
    setup();
    const seeded: StoredSyncLog = { ...emptySyncLog(), uid: 'uA', sessionExpected: false, lastFullSyncAt: 1, cursors: { state: 1, decks: 1 } };
    localStorage.setItem(STORAGE_KEYS.syncLog, JSON.stringify(seeded));
    const fixture = TestBed.createComponent(AccountMenu);
    TestBed.inject(SyncService).start();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    expect(adapterLoads).toBe(0);
    expect(buttons(fixture.nativeElement)).toEqual(['Sign in']);
    localStorage.clear();
  });

  const openSignInDialog = async (providers: readonly ('password' | 'email-link' | 'google')[]) => {
    TestBed.configureTestingModule({
      imports: [SignInDialog],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: { online: signal(true), providers: enabledProviders(providers), sendEmailLink: async () => undefined },
        },
        { provide: MatDialogRef, useValue: { close: () => undefined } },
      ],
    });
    const fixture = TestBed.createComponent(SignInDialog);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('SYNC-176 (a) (v0.37) the default config enables email + password and the email link, in that order', () => {
    expect(environment.authProviders).toEqual(['password', 'email-link']);
  });

  it("SYNC-003 / SYNC-006 (a) with authProviders ['email-link'] the sign-in dialog offers only the email form, with no provider button", async () => {
    const el = await openSignInDialog(['email-link']);
    expect(text(el)).toContain("We'll email you a sign-in link. New here? That creates your account."); // H-1420 S6
    // SYNC-003 v0.8 / AC 3 / AC 48: no warning about legacy local data
    expect(text(el)).not.toMatch(/this device|cleared|removed|legacy|don't need an account/i);
    // SYNC-006 v0.10 (a), H-104: email link is the only provider, so the form shows at once.
    expect(buttons(el).filter((b) => b !== 'Close')).toEqual(['Send link']);
    expect(el.querySelector('input[type="email"]')).not.toBeNull();
    expect(text(el)).not.toContain('Google');
  });

  it("SYNC-006 (b) with authProviders ['email-link', 'google'] the dialog shows both, in configured order, and no field", async () => {
    const el = await openSignInDialog(['email-link', 'google']);
    expect(buttons(el).filter((b) => b !== 'Close')).toEqual(['Sign in with an email link', 'Continue with Google']);
    expect(el.querySelector('input')).toBeNull();
  });

  it('SYNC-006 enabledProviders keeps known ids only, once each, in order', () => {
    expect(enabledProviders(['google', 'email-link', 'google', 'apple']).map((p) => p.id)).toEqual(['google', 'email-link']);
    expect(enabledProviders([])).toEqual([]);
  });

  it('SYNC-049 / AC 5 there is no Combine dialog any more', () => {
    expect(Object.keys(dialogs).some((k) => /combine/i.test(k))).toBe(false);
  });

  describe('SYNC-090 / SYNC-081 the sign-out dialog (AC 20)', () => {
    async function openSignOut(pending: number, onSync: () => number = () => pending) {
      let closed: unknown = 'not closed';
      let count = pending;
      const online = signal(true);
      TestBed.configureTestingModule({
        imports: [SignOutDialog],
        providers: [
          {
            provide: MAT_DIALOG_DATA,
            useValue: {
              pending: () => count,
              online,
              syncNow: async () => {
                count = onSync();
              },
            },
          },
          { provide: MatDialogRef, useValue: { close: (v: unknown) => (closed = v) } },
        ],
      });
      const fixture = TestBed.createComponent(SignOutDialog);
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      const button = (label: string) => Array.from(el.querySelectorAll('button')).find((b) => text(b) === label)!;
      const settle = async () => {
        fixture.detectChanges();
        await fixture.whenStable();
      };
      return { el, button, online, settle, closed: () => closed };
    }

    it('SYNC-090 AC 20 with nothing pending: the plain question with Sign out (primary) and Cancel; no Keep a copy', async () => {
      const { el, button, settle, closed } = await openSignOut(0);
      expect(text(el.querySelector('h2')!)).toBe('Sign out?');
      expect(text(el)).toContain(
        'Your data stays in your account. Sign in to get it back.', // H-1420 S10
      );
      expect(buttons(el)).toEqual(['Cancel', 'Sign out']);
      expect(button('Sign out').getAttribute('matButton')).toBe('filled');
      button('Sign out').click();
      await settle();
      expect(closed()).toBe(true);
    });

    it('SYNC-090 AC 20 with 1 pending change: the warning with Sync now (primary), Sign out anyway and Cancel', async () => {
      const { el, button, settle, closed } = await openSignOut(1);
      expect(text(el)).toContain("1 change hasn't synced yet. It'll be lost if you sign out now.");
      expect(buttons(el)).toEqual(['Cancel', 'Sign out anyway', 'Sync now']);
      expect(text(el)).not.toMatch(/Keep a copy|Remove/);
      expect(button('Sync now').getAttribute('matButton')).toBe('filled');
      button('Sign out anyway').click();
      await settle();
      expect(closed()).toBe(true);
    });

    it('SYNC-090 AC 20 Sync now keeps the dialog open and switches to the plain question once nothing is pending', async () => {
      const { el, button, settle, closed } = await openSignOut(1, () => 0);
      button('Sync now').click();
      await vi.waitFor(async () => {
        await settle();
        expect(buttons(el)).toEqual(['Cancel', 'Sign out']);
      });
      expect(closed()).toBe('not closed');
      expect(text(el)).toContain('Your data stays in your account. Sign in to get it back.');
    });

    it('SYNC-090 a Sync now that rejects is caught: the dialog stays open and re-reads the count', async () => {
      // Vitest fails the run on an unhandled rejection, so an uncaught syncNow() error would show up there.
      const syncNowCalls = vi.fn(() => Promise.reject(new Error('push failed')));
      let closed: unknown = 'not closed';
      TestBed.configureTestingModule({
        imports: [SignOutDialog],
        providers: [
          {
            provide: MAT_DIALOG_DATA,
            useValue: { pending: () => 2, online: signal(true), syncNow: syncNowCalls },
          },
          { provide: MatDialogRef, useValue: { close: (v: unknown) => (closed = v) } },
        ],
      });
      const fixture = TestBed.createComponent(SignOutDialog);
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      const syncNow = Array.from(el.querySelectorAll('button')).find((b) => text(b) === 'Sync now')!;
      syncNow.click();
      await vi.waitFor(async () => {
        fixture.detectChanges();
        await fixture.whenStable();
        expect(text(syncNow)).toBe('Sync now');
        expect(isDisabled(syncNow)).toBe(false);
      });
      await new Promise((r) => setTimeout(r));
      expect(syncNowCalls).toHaveBeenCalledTimes(1);
      expect(closed).toBe('not closed');
      expect(text(el)).toContain("2 changes haven't synced yet. They'll be lost if you sign out now.");
    });

    it('SYNC-090 AC 20 a rejected push leaves the warning with the new count', async () => {
      const { el, button, settle } = await openSignOut(1, () => 1);
      button('Sync now').click();
      await vi.waitFor(async () => {
        await settle();
        expect(isDisabled(button('Sync now'))).toBe(false); // the sync finished (label back to Sync now)
      });
      expect(text(el)).toContain("1 change hasn't synced yet. It'll be lost if you sign out now.");
      expect(buttons(el)).toEqual(['Cancel', 'Sign out anyway', 'Sync now']);
    });

    it("SYNC-081 AC 20 the connection drops while open: You're offline, only Cancel works; buttons return online", async () => {
      const { el, button, online, settle } = await openSignOut(1);
      online.set(false);
      await settle();
      expect(text(el)).toContain("You're offline.");
      expect(text(el)).toContain("1 change hasn't synced yet.");
      expect(isDisabled(button('Sync now'))).toBe(true);
      expect(button('Sign out anyway').disabled).toBe(true);
      expect(button('Cancel').disabled).toBe(false);
      online.set(true);
      await settle();
      expect(isDisabled(button('Sync now'))).toBe(false);
      expect(button('Sign out anyway').disabled).toBe(false);
      expect(text(el)).not.toContain("You're offline.");
    });

    it('SYNC-081 offline with nothing pending, Sign out is disabled', async () => {
      const { button, online, settle } = await openSignOut(0);
      online.set(false);
      await settle();
      expect(button('Sign out').disabled).toBe(true);
    });
  });

  it('SYNC-095 Delete account stays disabled until the user types delete, with no keep-a-copy option (AC 38)', async () => {
    let closed: unknown = undefined;
    TestBed.configureTestingModule({
      imports: [DeleteAccountDialog],
      providers: [{ provide: MatDialogRef, useValue: { close: (v: unknown) => (closed = v) } }],
    });
    const fixture = TestBed.createComponent(DeleteAccountDialog);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(buttons(el)).toEqual(['Cancel', 'Delete account']);
    const del = Array.from(el.querySelectorAll('button')).find((b) => text(b) === 'Delete account')!;
    expect(del.disabled).toBe(true);
    const input = el.querySelector('input')!;
    input.value = 'delet';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(del.disabled).toBe(true);
    input.value = 'delete';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(del.disabled).toBe(false);
    del.click();
    expect(closed).toBe(true);
  });

  it('H-102: the Delete account dialog button is a filled danger button; Cancel is not', async () => {
    TestBed.configureTestingModule({
      imports: [DeleteAccountDialog],
      providers: [{ provide: MatDialogRef, useValue: { close: () => undefined } }],
    });
    const fixture = TestBed.createComponent(DeleteAccountDialog);
    await fixture.whenStable();
    const all = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
    const del = all.find((b) => text(b) === 'Delete account')!;
    expect(del.classList).toContain('danger');
    expect(del.classList).toContain('mat-mdc-unelevated-button');
    expect(all.find((b) => text(b) === 'Cancel')!.classList).not.toContain('danger');
  });

  it('SYNC-006 an email sign-in link is recognised from the URL without loading Firebase', () => {
    expect(isEmailLinkUrl('https://x.web.app/?apiKey=k&oobCode=abc&mode=signIn&lang=en')).toBe(true);
    expect(isEmailLinkUrl('https://x.web.app/decks')).toBe(false);
  });
});

describe('AccountMenu delete outcomes (SPEC-010 SYNC-096)', () => {
  it('SYNC-096 a deletion that stopped part-way offers Try again, which retries', async () => {
    const { MatSnackBar } = await import('@angular/material/snack-bar');
    const { Subject } = await import('rxjs');
    const action = new Subject<void>();
    const opened: [string, string | undefined][] = [];
    const results: string[] = ['failed', 'ok'];
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        {
          provide: SyncService,
          useValue: {
            enabled: true,
            start: () => undefined,
            signedIn: () => true,
            online: () => true,
            statusLine: () => '',
            statusParts: () => ({ line: '', sub: null, chip: null }),
            status: () => ({ kind: 'synced', at: 0, pendingCount: 0 }),
            currentEmail: () => null,
            username: signal<string | null>(null),
            accountReady: signal(true),
            deletion: () => null,
            deleteAccount: async () => {
              calls++;
              return results.shift();
            },
          },
        },
        {
          provide: MatSnackBar,
          useValue: { open: (m: string, a?: string) => (opened.push([m, a]), { onAction: () => action }) },
        },
      ],
    });
    const fixture = TestBed.createComponent(AccountMenu);
    await (fixture.componentInstance as unknown as { runDelete(): Promise<void> }).runDelete();
    expect(opened).toEqual([["Some data couldn't be deleted. Try again.", 'Try again']]);
    action.next();
    await fixture.whenStable();
    expect(calls).toBe(2);
  });

  /** A menu whose deletion results come from `results`; the snack bar and the Sign out dialog are stubbed. */
  async function deleteOutcomes(results: string[]) {
    const { MatSnackBar } = await import('@angular/material/snack-bar');
    const { MatDialog } = await import('@angular/material/dialog');
    const { Subject, of } = await import('rxjs');
    const action = new Subject<void>();
    const opened: [string, string | undefined][] = [];
    const dismissed: string[] = [];
    const calls: string[] = [];
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        {
          provide: SyncService,
          useValue: {
            enabled: true,
            start: () => undefined,
            signedIn: () => true,
            online: () => true,
            statusLine: () => '',
            statusParts: () => ({ line: '', sub: null, chip: null }),
            status: () => ({ kind: 'synced', at: 0, pendingCount: 0 }),
            currentEmail: () => null,
            username: signal<string | null>(null),
            accountReady: signal(true),
            deletion: () => null,
            pendingCount: () => 0,
            syncNow: async () => undefined,
            deleteAccount: async () => (calls.push('deleteAccount'), results.shift()),
            signOut: async () => (calls.push('signOut'), 'ok'),
          },
        },
        {
          provide: MatSnackBar,
          useValue: {
            open: (m: string, a?: string) => (
              opened.push([m, a]), { onAction: () => action, dismiss: () => dismissed.push(m) }
            ),
            dismiss: () => dismissed.push('*'),
          },
        },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(true) }) } },
      ],
    });
    const fixture = TestBed.createComponent(AccountMenu);
    const menu = fixture.componentInstance as unknown as {
      runDelete(): Promise<string>;
      openSignOut(): Promise<void>;
    };
    return { fixture, menu, action, opened, dismissed, calls };
  }

  it("H-133 / SYNC-096: signed out mid-deletion ('signed-out'): no failure notice and no Try again", async () => {
    const { menu, opened } = await deleteOutcomes(['signed-out']);
    expect(await menu.runDelete()).toBe('signed-out');
    expect(opened).toEqual([]);
  });

  it('H-133 / SYNC-096: signing out after a failed deletion dismisses its Try again notice', async () => {
    const { fixture, menu, opened, dismissed, calls } = await deleteOutcomes(['failed']);
    await menu.runDelete();
    expect(opened).toEqual([["Some data couldn't be deleted. Try again.", 'Try again']]);
    await menu.openSignOut();
    await fixture.whenStable();
    expect(dismissed).toEqual(["Some data couldn't be deleted. Try again."]);
    expect(calls).toEqual(['deleteAccount', 'signOut']);
  });
});

describe('AccountMenu during an unfinished deletion (SPEC-010 SYNC-096, AC 43)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => (el.innerHTML = '')));

  const overlayText = () => text(document.querySelector('.cdk-overlay-container')!);
  const menuButtons = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.cdk-overlay-container button'));
  const menuButton = (label: string) => menuButtons().find((b) => text(b) === label);

  async function openMenu(fixture: ComponentFixture<AccountMenu>): Promise<void> {
    const el = fixture.nativeElement as HTMLElement;
    const trigger = Array.from(el.querySelectorAll('button')).find((b) => text(b) === 'Account')!;
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function stubbed(deletion: { canCancel: boolean } | null, online = true, email: string | null = null): string[] {
    const calls: string[] = [];
    // A deletion is the Error status online or offline: the engine ranks it above Offline and Paused
    // (sync-engine-cancel-deletion.spec.ts, SYNC-084 / SYNC-096 / AC 54).
    const status = deletion
      ? { kind: 'error', message: "Some data couldn't be deleted. Try again.", pendingCount: 0 }
      : { kind: online ? 'synced' : 'offline', at: 0, pendingCount: 0 };
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        {
          provide: SyncService,
          useValue: {
            enabled: true,
            start: () => undefined,
            signedIn: () => true,
            online: () => online,
            statusLine: () => (deletion ? "Some data couldn't be deleted. Try again." : 'Synced at 9:41 AM'),
            statusParts: () => statusParts(status as SyncStatus, () => '9:41 AM'),
            status: () => status,
            currentEmail: () => email,
            username: signal<string | null>(null),
            accountReady: signal(true),
            deletion: signal(deletion),
            pendingCount: () => 0,
            deleteAccount: async () => (calls.push('deleteAccount'), 'ok'),
            cancelDeletion: async () => (calls.push('cancelDeletion'), true),
          },
        },
      ],
    });
    return calls;
  }

  async function menuFor(deletion: { canCancel: boolean } | null, online = true, email: string | null = null) {
    const calls = stubbed(deletion, online, email);
    const fixture = TestBed.createComponent(AccountMenu);
    await fixture.whenStable();
    await openMenu(fixture);
    return { fixture, calls };
  }

  it('AC 43 with nothing removed the menu shows the Error status, Try deleting again and Cancel deletion', async () => {
    await menuFor({ canCancel: true });
    expect(overlayText()).toContain("Some data couldn't be deleted. Try again.");
    // SYNC-151 / AC 54 (v0.14): Delete account and data lives in Account Information.
    expect(menuButtons().map(text)).toEqual(['Try deleting again', 'Cancel deletion', 'Account Information', 'Sign out']);
  });

  it('AC 43 once something was removed only Try deleting again is offered, and Sign out stays available', async () => {
    await menuFor({ canCancel: false });
    expect(menuButtons().map(text)).toEqual(['Try deleting again', 'Account Information', 'Sign out']);
    expect(menuButton('Sign out')!.disabled).toBe(false);
  });

  it('SYNC-096 without an unfinished deletion the menu offers neither Try deleting again nor Cancel deletion', async () => {
    await menuFor(null);
    expect(menuButtons().map(text)).toEqual(['Sync now', 'Account Information', 'Sign out']);
  });

  it('SYNC-151 / AC 72: no Delete account and data item, no Settings item and no /account link in the menu', async () => {
    await menuFor({ canCancel: true });
    expect(menuButton('Delete account and data')).toBeUndefined();
    expect(overlayText()).not.toMatch(/Settings/);
    expect(document.querySelector('.cdk-overlay-container a[href*="account"]')).toBeNull();
    expect(menuButtons().filter((b) => b.classList.contains('danger'))).toEqual([]);
  });

  it('SYNC-096 AC 43 the menu Try deleting again reruns the deletion without the confirmation dialog', async () => {
    const { fixture, calls } = await menuFor({ canCancel: true });
    menuButton('Try deleting again')!.click();
    await fixture.whenStable();
    expect(calls).toEqual(['deleteAccount']);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
  });

  it('SYNC-096 the menu Cancel deletion calls Cancel deletion and dismisses the failure notice', async () => {
    const { fixture, calls } = await menuFor({ canCancel: true });
    // a still-visible "Try again" notice must not restart the cancelled deletion
    const dismiss = vi.spyOn(TestBed.inject(MatSnackBar), 'dismiss');
    menuButton('Cancel deletion')!.click();
    await fixture.whenStable();
    expect(calls).toEqual(['cancelDeletion']);
    expect(dismiss).toHaveBeenCalled();
  });

  it('SYNC-081 offline the menu Try deleting again is disabled (a deletion needs a connection)', async () => {
    await menuFor({ canCancel: true }, false);
    expect(menuButton('Try deleting again')!.disabled).toBe(true);
    // H-1420 S15: no separate "You're offline." line in the menu; the deletion's Error status stays (SYNC-096).
    expect(overlayText()).not.toContain("You're offline.");
    expect(overlayText()).toContain("Some data couldn't be deleted. Try again.");
  });

  it('SYNC-081 / AC 20 / H-1420 S15 offline the menu Sign out is disabled and the one offline status line shows', async () => {
    await menuFor(null, false);
    expect(menuButton('Sign out')!.disabled).toBe(true);
    expect(menuButton('Sync now')!.disabled).toBe(true);
    // SYNC-151 / AC 72: Account Information needs no network (v0.17.0: no Theme item in the menu).
    expect(menuButton('Account Information')!.disabled).toBe(false);
    expect(menuButton('Dark')).toBeUndefined();
    expect(overlayText()).toContain('Offline. Changes are saved on this device.');
    expect(overlayText()).not.toContain("You're offline.");
  });

  it('AC 43 after a reload the real SyncService restores the unfinished deletion; Cancel deletion resumes syncing', async () => {
    localStorage.clear();
    const db = new FakeFirestore();
    db.docs.set('users/uA', { schemaVersion: 1, createdAt: 1, updatedAt: 1, syncedAt: 1, lastClientVersion: 'x' });
    const auth = new FakeAuth();
    auth.uid = 'uA';
    const remote = new FakeRemote(db);
    const log: StoredSyncLog = {
      ...emptySyncLog(),
      uid: 'uA',
      sessionExpected: true,
      lastFullSyncAt: Date.now(),
      lastSyncAt: Date.now(),
      cursors: { state: 1, decks: 1 },
      deletingUid: 'uA',
      deletingRemovedAny: false,
    };
    localStorage.setItem(STORAGE_KEYS.syncLog, JSON.stringify(log));
    const notices: string[] = [];
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        { provide: SYNC_ADAPTERS, useValue: async () => ({ auth, remote }) },
        { provide: CHANGELOG_DATA, useValue: [] }, // H-1507: no What's new dialog in these tests
        {
          provide: MatSnackBar,
          useValue: {
            open: (m: string) => (notices.push(m), { onAction: () => ({ subscribe: () => undefined }) }),
            dismiss: () => undefined,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AccountMenu);
    const sync = TestBed.inject(SyncService);
    await vi.waitFor(() => expect(sync.deletion()).toEqual({ canCancel: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(db.reads).toBe(0); // no pull while the deletion is unfinished
    await openMenu(fixture);
    expect(menuButtons().map(text).slice(0, 2)).toEqual(['Try deleting again', 'Cancel deletion']);
    expect(overlayText()).toContain("Some data couldn't be deleted. Try again.");

    menuButton('Cancel deletion')!.click();
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    expect(sync.deletion()).toBeNull();
    expect(notices).toContain("Your account wasn't deleted.");
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.syncLog)!) as StoredSyncLog;
    expect(saved.deletingUid).toBeNull();
    expect(saved.deletingRemovedAny).toBeUndefined();
    expect(db.reads).toBeGreaterThan(0); // the account check and pull ran again
    localStorage.clear();
  });
});

describe('AccountMenu identity line, deletion state and groups (SPEC-010 SYNC-003, SYNC-084, SYNC-096, SYNC-100)', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((el) => (el.innerHTML = ''));
    localStorage.clear();
    vi.restoreAllMocks();
  });

  const panel = () => document.querySelector<HTMLElement>('.mat-mdc-menu-content')!;
  const menuButtons = () => Array.from(panel().querySelectorAll<HTMLButtonElement>('button'));
  const menuButton = (label: string) => menuButtons().find((b) => text(b) === label);
  /** The panel's element children, as 'divider', 'item:<label>' or 'text:<words>'. */
  const layout = () =>
    Array.from(panel().children).map((el) => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'mat-divider') return 'divider';
      return tag === 'button' || tag === 'a' ? `item:${text(el)}` : `text:${spokenText(el)}`;
    });

  const trigger = (fixture: ComponentFixture<AccountMenu>) =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) => text(b) === 'Account')!;

  /** Opens the menu (or leaves it open), then renders. */
  async function openMenu(fixture: ComponentFixture<AccountMenu>): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    if (trigger(fixture).getAttribute('aria-expanded') !== 'true') trigger(fixture).click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** The real SyncService and engine over the fakes, with captured notices and console output. */
  function realService(auth: FakeAuth, db: FakeFirestore, opts: { newAccount?: boolean } = {}) {
    // A returning account by default, so the SYNC-154 username prompt of a new account stays out of these tests.
    if (!opts.newAccount && !db.docs.has('users/uA')) db.docs.set('users/uA', { ...accountDoc });
    const notices: [string, string | undefined][] = [];
    const consoleOut: string[] = [];
    for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, m).mockImplementation((...args: unknown[]) => {
        consoleOut.push(args.map((a) => (typeof a === 'string' ? a : String(JSON.stringify(a)))).join(' '));
      });
    }
    const remote = new FakeRemote(db);
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        { provide: SYNC_ADAPTERS, useValue: async () => ({ auth, remote }) },
        { provide: CHANGELOG_DATA, useValue: [] }, // H-1507: no What's new dialog in these tests
        {
          provide: MatSnackBar,
          useValue: {
            open: (m: string, a?: string) => (notices.push([m, a]), { onAction: () => ({ subscribe: () => undefined }) }),
            dismiss: () => undefined,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AccountMenu);
    return { fixture, sync: TestBed.inject(SyncService), notices, consoleOut, remote };
  }

  it('H-1420 Shell finding 4: Sync now that completes shows the success notice "Synced." (closes on its own); a failed one shows only the error notice', async () => {
    localStorage.clear();
    const auth = new FakeAuth();
    auth.nextSignIn = 'uA';
    const { fixture, sync, notices, remote } = realService(auth, new FakeFirestore());
    await fixture.whenStable();
    await sync.signInWithGoogle();
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    const notify = vi.spyOn(sync, 'notify');
    await openMenu(fixture);
    menuButton('Sync now')!.click();
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('Synced.', 'success'));
    expect(SYNCED_NOTICE).toBe('Synced.');
    expect(noticeOptions('success').duration).toBeGreaterThan(0);
    // Offline right after a sync: the status never says "Synced" (H-1420 Shell finding 1).
    expect(sync.status().kind).toBe('synced');
    sync.online.set(false);
    expect(sync.statusParts().line).toBe('Offline. Changes are saved on this device.');
    expect(sync.statusLine()).not.toMatch(/Synced/);
    sync.online.set(true);
    // A failed sync: the engine's error notice, no "Synced.".
    notify.mockClear();
    notices.length = 0;
    remote.pullError = 'unknown';
    await sync.syncNowFromMenu();
    await fixture.whenStable();
    expect(notify).not.toHaveBeenCalledWith('Synced.', 'success');
    expect(notices.map(([m]) => m)).not.toContain('Synced.');
    expect(sync.status().kind).not.toBe('synced');
    localStorage.clear();
  });

  it('AC 135 / SYNC-118 (H-1559): a change the rules refuse keeps "Some data couldn\'t be synced" with 1 change waiting; a pressed Sync now and the Sign out dialog\'s Sync now try it again, with "Synced." only when it went through', async () => {
    localStorage.clear();
    const auth = new FakeAuth();
    auth.nextSignIn = 'uA';
    const db = new FakeFirestore();
    const { fixture, sync, remote } = realService(auth, db);
    await fixture.whenStable();
    await sync.signInWithGoogle();
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    remote.failRules = [{ ref: 'tags', code: 'permission-denied' }];
    const stores = TestBed.inject(AppStores).stores;
    const iso = new Date().toISOString();
    await stores.tags.save({ schemaVersion: 3, updatedAt: iso, tags: [{ id: 't_aaaaaa', label: 'Trade', key: 'trade', colour: null, excludeFromDecks: false, createdAt: iso }], assignments: {} });
    const tries = () => db.pushLog.filter((c) => c.tags).length;
    await sync.syncNow();
    expect(tries()).toBe(1);
    expect(sync.statusParts()).toEqual({ line: "Some data couldn't be synced: tags.", sub: null, chip: '1 change not synced yet' });
    sync.online.set(false);
    expect(sync.statusParts().line).toBe('Offline. Changes are saved on this device.'); // Offline comes first
    sync.online.set(true);
    await sync.syncNow(); // the app's own sync: not tried again
    expect(tries()).toBe(1);
    const notify = vi.spyOn(sync, 'notify');
    await openMenu(fixture);
    menuButton('Sync now')!.click();
    await vi.waitFor(() => expect(tries()).toBe(2));
    await vi.waitFor(() => expect(sync.status().kind).toBe('error'));
    expect(notify).not.toHaveBeenCalledWith('Synced.', 'success');
    // The Sign out dialog's Sync now, once the rules allow it.
    remote.failRules = [];
    await openMenu(fixture);
    menuButton('Sign out')!.click();
    const dialogButton = (label: string) =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')).find((b) => text(b) === label);
    await vi.waitFor(() => expect(dialogButton('Sync now')).toBeDefined());
    dialogButton('Sync now')!.click();
    await vi.waitFor(() => expect(tries()).toBe(3));
    await vi.waitFor(() => expect(sync.status()).toMatchObject({ kind: 'synced', pendingCount: 0 }));
    dialogButton('Cancel')?.click();
    await sync.signOut(); // ends this service's timers: the next tests share this browser storage
    localStorage.clear();
  });

  const allLocalStorage = () =>
    Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
      .map((k) => `${k}=${localStorage.getItem(k)}`)
      .join('\n');

  const accountDoc = { schemaVersion: 1, createdAt: 1, updatedAt: 1, syncedAt: 1, lastClientVersion: 'x' };

  it('AC 53 SYNC-003 / H-1420 SHELL-C2 the first line is the email address alone (no "Signed in as") above the status, as text; SYNC-100 the address is written nowhere', async () => {
    localStorage.clear();
    const db = new FakeFirestore();
    const auth = new FakeAuth();
    auth.email = 'rj@example.com';
    auth.nextSignIn = 'uA';
    const { fixture, sync, consoleOut } = realService(auth, db);
    await fixture.whenStable();
    await sync.signInWithGoogle(); // the fake ignores the provider: a sign-in, then the first sync
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await sync.syncNow();
    await openMenu(fixture);

    const first = panel().firstElementChild as HTMLElement;
    expect(first.tagName.toLowerCase()).toBe('p');
    expect(text(first)).toBe('rj@example.com');
    expect(first.hasAttribute('tabindex')).toBe(false);
    expect(first.hasAttribute('role')).toBe(false);
    expect(first.classList.contains('mat-mdc-menu-item')).toBe(false);
    const status = first.nextElementSibling as HTMLElement;
    expect(status.getAttribute('role')).toBe('status');
    // SYNC-084 v0.36 (H-1212): "Synced" with the time on a muted second line (read "Synced, <time>"), no "·".
    expect(text(status)).toMatch(/^Synced, \d/);
    expect(status.textContent).not.toContain('·');
    // Brief H-141 decision 3: opening the menu reads who is signed in, then the status.
    expect(document.querySelector('.mat-mdc-menu-panel')!.getAttribute('aria-describedby')).toBe(`${first.id} ${status.id}`);

    // SYNC-100: not in any local store (the sync log included), the cloud documents, the pushes or the console.
    const address = 'rj@example.com';
    expect(db.docs.size).toBeGreaterThan(0);
    expect(localStorage.getItem(STORAGE_KEYS.syncLog)).not.toBeNull();
    expect(allLocalStorage()).not.toContain(address);
    expect(JSON.stringify(Array.from(db.docs.entries()))).not.toContain(address);
    expect(JSON.stringify(db.pushLog)).not.toContain(address);
    expect(JSON.stringify(db.writeLog)).not.toContain(address);
    expect(consoleOut.join('\n')).not.toContain(address);
  });

  it('AC 53 SYNC-003 the menu shows the address Auth reports when it is opened: a changed or removed address shows on reopening', async () => {
    const auth = new FakeAuth();
    auth.email = 'rj@example.com';
    const { fixture, sync } = realService(auth, new FakeFirestore());
    await fixture.whenStable();
    await sync.signInWithGoogle();
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await openMenu(fixture);
    expect(text(panel().firstElementChild!)).toBe('rj@example.com');

    const close = async () => {
      document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
      fixture.detectChanges();
      await fixture.whenStable();
      await vi.waitFor(() => expect(trigger(fixture).getAttribute('aria-expanded')).not.toBe('true'));
    };
    await close();
    auth.email = 'other@example.com'; // Auth now reports another address; nothing in the app was told
    await openMenu(fixture);
    expect(text(panel().firstElementChild!)).toBe('other@example.com');

    await close();
    auth.email = null;
    await openMenu(fixture);
    expect(text(panel())).not.toContain('@example.com');
    expect(panel().firstElementChild!.getAttribute('role')).toBe('status');
  });

  it('AC 53 when Auth reports no address there is no address line and the menu starts with the status', async () => {
    const auth = new FakeAuth();
    auth.email = null;
    const { fixture, sync } = realService(auth, new FakeFirestore());
    await fixture.whenStable();
    await sync.signInWithGoogle();
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await openMenu(fixture);
    expect(panel().querySelector('.identity')).toBeNull();
    const first = panel().firstElementChild as HTMLElement;
    expect(first.getAttribute('role')).toBe('status');
    expect(document.querySelector('.mat-mdc-menu-panel')!.getAttribute('aria-describedby')).toBe(first.id);
  });

  it('AC 54 3 pending and an unfinished deletion: exact status, no Sync now, notice action Try again; Cancel deletion brings Sync now back and pushes the 3', async () => {
    const db = new FakeFirestore();
    db.docs.set('users/uA', { ...accountDoc });
    const auth = new FakeAuth();
    auth.uid = 'uA';
    const now = Date.now();
    const log: StoredSyncLog = {
      ...emptySyncLog(),
      uid: 'uA',
      sessionExpected: true,
      lastFullSyncAt: now,
      lastSyncAt: now,
      cursors: { state: 1, decks: 1 },
      deletingUid: 'uA',
      deletingRemovedAny: false,
    };
    localStorage.setItem(STORAGE_KEYS.syncLog, JSON.stringify(log));
    const { fixture, sync, notices } = realService(auth, db);
    await vi.waitFor(() => expect(sync.deletion()).toEqual({ canCancel: true }));
    // 3 card edits, kept pending while the deletion is unfinished
    await TestBed.inject(AppStores).stores.collection.save({
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      catalogVersion: '0.2+2026-11-20T18:04:00Z',
      cards: {
        'hextech ray': { quantity: 3, byPrinting: {} },
        'lightning rush': { quantity: 1, byPrinting: {} },
        'mystic shot': { quantity: 2, byPrinting: {} },
      },
    });
    await vi.waitFor(() => expect(sync.pendingCount()).toBe(3));
    await new Promise((r) => setTimeout(r, 2100)); // past the push debounce: still nothing pushed
    expect(db.pushLog).toHaveLength(0);
    await openMenu(fixture);

    const status = panel().querySelector('[role="status"]')!;
    expect(text(status)).toBe("Some data couldn't be deleted. Try again.");
    expect(text(panel())).not.toContain('not synced yet');
    expect(status.classList.contains('error')).toBe(true);
    expect(status.querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(menuButtons().map(text)).toEqual(['Try deleting again', 'Cancel deletion', 'Account Information', 'Sign out']);
    expect(menuButton('Sync now')).toBeUndefined();

    // Try deleting again fails again (nothing removed): the failure notice's action still reads "Try again".
    const deleteAll = vi.spyOn(FakeRemote.prototype, 'deleteAll').mockResolvedValue({ remaining: 4, removedAny: false });
    menuButton('Try deleting again')!.click();
    await vi.waitFor(() => expect(notices.some(([, a]) => a === 'Try again')).toBe(true));
    expect(notices.find(([, a]) => a === 'Try again')![0]).toBe("Some data couldn't be deleted. Try again.");
    deleteAll.mockRestore();
    await vi.waitFor(() => expect(sync.deletion()).toEqual({ canCancel: true }));

    await openMenu(fixture);
    expect(menuButton('Sync now')).toBeUndefined();
    menuButton('Cancel deletion')!.click();
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    expect(sync.deletion()).toBeNull();
    expect(notices.map(([m]) => m)).toContain("Your account wasn't deleted.");
    await vi.waitFor(() => expect(sync.pendingCount()).toBe(0));
    expect(Object.keys(db.get('users/uA/state/collection').cards).sort()).toEqual(['hextech ray', 'lightning rush', 'mystic shot']);
    await openMenu(fixture);
    expect(menuButtons().map(text)).toEqual(['Sync now', 'Account Information', 'Sign out']);
  });

  /** H-110: exactly 3 dividers, none first, last or next to another. */
  const expectCleanDividers = (l: string[]) => {
    expect(l.filter((x) => x === 'divider')).toHaveLength(3);
    expect(l[0]).not.toBe('divider');
    expect(l[l.length - 1]).not.toBe('divider');
    l.forEach((x, i) => {
      if (x === 'divider') expect(l[i + 1]).not.toBe('divider');
    });
  };

  async function stubMenu(opts: { deletion: { canCancel: boolean } | null; online: boolean; email: string | null }) {
    // A deletion is the Error status even offline, as the engine reports it (sync-engine-cancel-deletion.spec.ts).
    const status = opts.deletion
      ? { kind: 'error', message: "Some data couldn't be deleted. Try again.", pendingCount: 3 }
      : opts.online
        ? { kind: 'synced', at: 0, pendingCount: 0 }
        : { kind: 'offline', pendingCount: 0 };
    const line = opts.deletion
      ? "Some data couldn't be deleted. Try again."
      : opts.online
        ? 'Synced at 9:41 AM'
        : 'Offline. Changes are saved on this device.';
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([
          { path: 'changelog', children: [] },
          { path: 'privacy', children: [] },
        ]),
        {
          provide: SyncService,
          useValue: {
            enabled: true,
            start: () => undefined,
            signedIn: () => true,
            online: () => opts.online,
            status: () => status,
            statusLine: () => line,
            statusParts: () => statusParts(status as SyncStatus, () => '9:41 AM'),
            currentEmail: () => opts.email,
            username: signal<string | null>(null),
            accountReady: signal(true),
            deletion: () => opts.deletion,
            pendingCount: () => 0,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AccountMenu);
    await fixture.whenStable();
    await openMenu(fixture);
    return layout();
  }

  it("H-110 / SYNC-151 / AC 72 normal: [identity, status] / [Sync now] / [Account Information, Privacy notice, What's new] / [Sign out], no Theme (v0.17.0), 3 dividers, none leading, trailing or doubled", async () => {
    const l = await stubMenu({ deletion: null, online: true, email: 'rj@example.com' });
    expect(l).toEqual([
      'text:rj@example.com',
      'text:Synced, 9:41 AM',
      'divider',
      'item:Sync now',
      'divider',
      'item:Account Information',
      'item:Privacy notice',
      "item:What's new",
      'divider',
      'item:Sign out',
    ]);
    expectCleanDividers(l);
  });

  it("H-110 / AC 54 deletion: [status] / [Try deleting again, Cancel deletion] / [Account Information, Privacy notice, What's new] / [Sign out], no Theme, no empty group", async () => {
    const l = await stubMenu({ deletion: { canCancel: true }, online: true, email: null });
    expect(l).toEqual([
      "text:Some data couldn't be deleted. Try again.",
      'divider',
      'item:Try deleting again',
      'item:Cancel deletion',
      'divider',
      'item:Account Information',
      'item:Privacy notice',
      "item:What's new",
      'divider',
      'item:Sign out',
    ]);
    expectCleanDividers(l);
  });

  it('H-110 deletion with nothing to cancel keeps one divider each side of Try deleting again', async () => {
    const l = await stubMenu({ deletion: { canCancel: false }, online: true, email: 'rj@example.com' });
    expect(l.slice(2, 5)).toEqual(['divider', 'item:Try deleting again', 'divider']);
    expectCleanDividers(l);
  });

  it("H-110 / SYNC-081 / H-1420 S15 offline: the one status line \"Offline. Changes are saved on this device.\" sits above the first divider, with no \"You're offline.\"; Sign out is last", async () => {
    const l = await stubMenu({ deletion: null, online: false, email: 'rj@example.com' });
    expect(l).toEqual([
      'text:rj@example.com',
      'text:Offline. Changes are saved on this device.',
      'divider',
      'item:Sync now',
      'divider',
      'item:Account Information',
      'item:Privacy notice',
      "item:What's new",
      'divider',
      'item:Sign out',
    ]);
    expectCleanDividers(l);
  });

  it('H-110 offline during a deletion keeps the same clean grouping', async () => {
    const l = await stubMenu({ deletion: { canCancel: true }, online: false, email: null });
    expect(l[1]).toBe('divider'); // H-1420 S15: no "You're offline." line
    expect(l).not.toContain("text:You're offline.");
    expectCleanDividers(l);
  });

  it.each([
    ['online', { deletion: null, online: true }],
    ['offline', { deletion: null, online: false }],
    ['during an unfinished deletion', { deletion: { canCancel: true }, online: true }],
  ] as const)("SPEC-012 LOG-011 / LOG-012 / AC 3 %s: What's new is an enabled same-tab link to /changelog, right before the last divider", async (_l, opts) => {
    const l = await stubMenu({ ...opts, email: 'rj@example.com' });
    expect(l.slice(-3)).toEqual(["item:What's new", 'divider', 'item:Sign out']);
    expectCleanDividers(l);
    const link = Array.from(panel().querySelectorAll<HTMLAnchorElement>('a[mat-menu-item]')).find((a) => text(a) === "What's new")!;
    expect(link.getAttribute('href')).toBe('/changelog');
    expect(link.getAttribute('target')).toBeNull();
    expect(link.getAttribute('aria-disabled')).not.toBe('true');
    expect(link.classList.contains('mat-mdc-menu-item-disabled')).toBe(false);
  });

  it.each([
    ['online', { deletion: null, online: true }],
    ['offline', { deletion: null, online: false }],
    ['during an unfinished deletion', { deletion: { canCancel: true }, online: true }],
  ] as const)('SYNC-104 (d) / SYNC-151 (7) / AC 68 %s: Privacy notice is an enabled same-tab link to /privacy, right after Account Information (v0.17.0: no Theme) and before Sign out', async (_l, opts) => {
    const l = await stubMenu({ ...opts, email: 'rj@example.com' });
    expect(l[l.indexOf('item:Account Information') + 1]).toBe('item:Privacy notice');
    expect(l.some((x) => /Theme|System|Light|Dark/.test(x))).toBe(false);
    expect(l.slice(-4)).toEqual(['item:Privacy notice', "item:What's new", 'divider', 'item:Sign out']);
    expectCleanDividers(l);
    const link = Array.from(panel().querySelectorAll<HTMLAnchorElement>('a[mat-menu-item]')).find((a) => text(a) === 'Privacy notice')!;
    expect(link.getAttribute('href')).toBe('/privacy');
    expect(link.getAttribute('target')).toBeNull();
    expect(link.getAttribute('aria-disabled')).not.toBe('true');
    expect(link.classList.contains('mat-mdc-menu-item-disabled')).toBe(false);
  });

  it('SYNC-104 (d) / AC 68 choosing Privacy notice opens /privacy in the same tab and closes the menu', async () => {
    await stubMenu({ deletion: null, online: true, email: 'rj@example.com' });
    const router = TestBed.inject(Router);
    const link = Array.from(panel().querySelectorAll<HTMLAnchorElement>('a[mat-menu-item]')).find((a) => text(a) === 'Privacy notice')!;
    link.click();
    await vi.waitFor(() => expect(router.url).toBe('/privacy'));
    await vi.waitFor(() => expect(document.querySelector('.mat-mdc-menu-content')).toBeNull());
  });

  it('SYNC-150 / H-2159 the menu closes when another page opens, with the focus on the account button; a new address of the same page leaves it open', async () => {
    await stubMenu({ deletion: null, online: true, email: 'rj@example.com' });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/?sort=name');
    await new Promise((r) => setTimeout(r, 50));
    expect(router.url).toBe('/?sort=name');
    expect(panel()).not.toBeNull();
    await router.navigateByUrl('/privacy');
    await vi.waitFor(() => expect(panel()).toBeNull());
    expect(document.activeElement).toBe(document.querySelector('.account-trigger'));
  });

  it("SPEC-012 LOG-011 / AC 3 choosing What's new opens /changelog and closes the menu", async () => {
    await stubMenu({ deletion: null, online: true, email: 'rj@example.com' });
    const router = TestBed.inject(Router);
    const link = Array.from(panel().querySelectorAll<HTMLAnchorElement>('a[mat-menu-item]')).find((a) => text(a) === "What's new")!;
    link.click();
    await vi.waitFor(() => expect(router.url).toBe('/changelog'));
    await vi.waitFor(() => expect(document.querySelector('.mat-mdc-menu-content')).toBeNull());
  });
});

describe('AccountMenu header trigger (H-123)', () => {
  it('H-123 Sign in carries the header-only 44px class with the strong control edge; signed in it is the SYNC-150 account control', async () => {
    const signedIn = signal(false);
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        {
          provide: SyncService,
          useValue: {
            enabled: true,
            start: () => undefined,
            signedIn,
            online: () => true,
            statusLine: () => '',
            statusParts: () => ({ line: '', sub: null, chip: null }),
            status: () => ({ kind: 'synced', at: 0, pendingCount: 0 }),
            currentEmail: () => null,
            username: signal<string | null>(null),
            accountReady: signal(true),
            deletion: () => null,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AccountMenu);
    await fixture.whenStable();
    const trigger = () => (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(text(trigger())).toBe('Sign in');
    expect(trigger().classList).toContain('header-account');
    signedIn.set(true);
    await fixture.whenStable();
    // SYNC-150 (b), (c): signed in, the ghost account control (no outlined class); "Account" with no username.
    expect(text(trigger())).toBe('Account');
    expect(trigger().classList).toContain('account-trigger');
    expect(trigger().classList).not.toContain('header-account');
    const styles = Array.from(document.querySelectorAll('style'))
      .map((s) => s.textContent ?? '')
      .find((css) => css.includes('.header-account'));
    expect(styles).toMatch(/--mat-button-outlined-container-height:\s*44px/);
    expect(styles).toMatch(/--mat-button-outlined-outline-color:\s*var\(--color-border-strong\)/);
  });
});

describe('AccountMenu status text (SPEC-010 SYNC-084, H-1219: exact names)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => (el.innerHTML = '')));

  async function statusFor(status: SyncStatus): Promise<string> {
    TestBed.configureTestingModule({
      imports: [AccountMenu],
      providers: [
        provideRouter([]),
        {
          provide: SyncService,
          useValue: {
            enabled: true,
            start: () => undefined,
            signedIn: () => true,
            online: () => true,
            statusLine: () => '',
            statusParts: () => statusParts(status, () => '9:41 AM'),
            status: () => status,
            currentEmail: () => null,
            username: signal<string | null>(null),
            accountReady: signal(true),
            deletion: signal(null),
            pendingCount: () => 0,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AccountMenu);
    await fixture.whenStable();
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) => text(b) === 'Account')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    return spokenText(document.querySelector('.cdk-overlay-container [role="status"]'));
  }

  it('SYNC-084: a status that ends in a full stop gets no comma before the chip ("...Try again. 43 changes not synced yet")', async () => {
    const msg = "Couldn't sync. Try again.";
    expect(await statusFor({ kind: 'error', message: msg, pendingCount: 43 })).toBe(`${msg}43 changes not synced yet`) // the visible gap is CSS (.gap), added to Chrome's name by the e2e check;
  });

  it('SYNC-084 / H-1420 S15: the offline status is one sentence line, so the chip follows with no comma ("Offline. Changes are saved on this device.2 changes not synced yet")', async () => {
    expect(await statusFor({ kind: 'offline', pendingCount: 2 } as SyncStatus)).toBe('Offline. Changes are saved on this device.2 changes not synced yet');
  });
});
