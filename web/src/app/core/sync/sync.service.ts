import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { PriceNotice } from '../prices/price-notice';
import { DestroyRef, Injectable, InjectionToken, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { toObservable } from '@angular/core/rxjs-interop';
import { environment } from '../../../environments/environment';
import { NoticeKind, noticeOptions } from '../../shared/sync/notice';
import { returnTarget, safeReturnPath } from '../../shared/sync/return-path';
import { DeleteAccountResult, SyncEngine } from '../../shared/sync/sync-engine';
import { statusParts, statusText, withConnection } from '../../shared/sync/status-text';

/** H-1420 Shell finding 4: the notice after a manual Sync now that completed. */
export const SYNCED_NOTICE = 'Synced.';
import { enabledProviders } from '../../shared/sync/sync-types';
import type { AuthService, RemoteStore, SyncStatus } from '../../shared/sync/sync-types';
import type { FriendsRemote } from '../../shared/friends/friends';
import type { ProfileCardsRemote } from '../../shared/friends/profile-cards';
import type { TradesRemote } from '../../shared/trades/trades';
import { AppStores } from '../storage/app-stores';
import { repairAfterPull } from '../copies/copies.service';
import { SignInGate } from './sign-in-gate';
import { AUTH_PROVIDERS } from './auth-providers';
import {
  ConfirmEmailDialog,
  SET_PASSWORD_TEXT,
  SetPasswordDialog,
  SignInDialog,
  SignInDialogData,
  signInDialogConfig,
  type SetPasswordDialogData,
  type SetPasswordResult,
} from './sync-dialogs';
import { PASSWORD_ROW_TEXT, UsernameDialog, UsernameDialogData, UsernameSaveResult } from './account-dialogs';
import { USERNAME_TEXT } from '../../shared/account/username';
import { NoticeLayer } from '../notice-layer';
import { routeSettled } from '../../shared/route-transition';
import { dialogConfig } from '../../shared/dialog/dialog-sizes';
import { CHANGELOG_DATA } from '../changelog/changelog-data';
import { newestDatedRelease, whatsNewFor, type WhatsNew } from '../../shared/changelog/whats-new';
import { openWhatsNewDialog } from '../changelog/whats-new-dialog';

/** H-832: `friends` is the SPEC-018 port (absent in tests that need no friends); H-880: `trades` is the SPEC-019 port. */
export type AdapterLoader = () => Promise<{
  auth: AuthService;
  remote: RemoteStore;
  friends?: FriendsRemote;
  /** SPEC-010 SYNC-192 (H-1892): the user's own displayed cards. */
  profileCards?: ProfileCardsRemote;
  trades?: TradesRemote;
  /** SPEC-021 PRICE-112 (H-1513): the public price document's reader. */
  prices?: { read(): Promise<unknown> };
  /** SPEC-021 PRICE-145 (H-1765): the stand-in list's reader. */
  standIns?: { read(): Promise<unknown> };
}>;

/**
 * Lazy loader of the Firebase adapters (SYNC-002): a dynamic `import()`, so `firebase` lands in a
 * lazy chunk and is fetched only on Sign in or when a session is expected at start-up.
 */
export const SYNC_ADAPTERS = new InjectionToken<AdapterLoader>('SYNC_ADAPTERS', {
  providedIn: 'root',
  factory: () => () =>
    import('./adapters/firebase-adapters').then((m) => m.createFirebaseAdapters(environment.firebase, environment.authProviders)),
});

/** Where the Firebase adapter keeps the address between Send link and opening the link (SYNC-006). */
const EMAIL_FOR_SIGN_IN = 'rift.emailForSignIn';

/**
 * H-125 fallback after the Sign in dialog closed: Material restores focus to the trigger it was given, but if
 * focus still ended on <body> (or nowhere), put it on the trigger, or on #main when the trigger is gone (a
 * panel that re-rendered). Focus already on a real element is never moved.
 */
export function refocusAfterDialog(trigger: HTMLElement | undefined, doc: Document = document): void {
  const active = doc.activeElement;
  if (active && active !== doc.body) return;
  if (trigger?.isConnected) trigger.focus();
  else doc.getElementById('main')?.focus();
}

/**
 * H-108 fallback after the start-up confirm dialog: a mouse Cancel leaves focus on <body> with the browser's Tab
 * starting point after the removed overlay, so the first Tab would leave the page. Focusing <body> (with a
 * tabindex removed again on blur) moves the starting point to the top, so one Tab reaches Skip to content.
 * Focus already on a real element is never moved.
 */
export function focusDocumentStart(doc: Document = document): void {
  const body = doc.body;
  if (doc.activeElement && doc.activeElement !== body) return;
  if (body.hasAttribute('tabindex')) return body.focus();
  body.setAttribute('tabindex', '-1');
  body.addEventListener('blur', () => body.removeAttribute('tabindex'), { once: true });
  body.focus();
}

/** Email link return: Firebase appends `mode=signIn` and `oobCode` to the continue URL. */
export function isEmailLinkUrl(href: string): boolean {
  const q = new URL(href).searchParams;
  return q.get('mode') === 'signIn' && q.has('oobCode');
}

/** Wires the pure `SyncEngine` to the browser: stores, dialogs, notices, and the SYNC-040 triggers. */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = injectNotices();
  private readonly app = inject(AppStores);
  private readonly loadAdapters = inject(SYNC_ADAPTERS);
  private readonly gate = inject(SignInGate);
  private readonly providers = inject(AUTH_PROVIDERS);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  /** SPEC-012 LOG-081: the bundled release entries (the What's new dialog's content and its release version). */
  private readonly changelog = inject(CHANGELOG_DATA);

  readonly status = signal<SyncStatus>({ kind: 'signed-out' });
  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  /**
   * SYNC-150 (a), (e): the header shows the account control when this device has a session (the sync log expects
   * one and it is not lost), decided from the log at the first frame like the gate (SYNC-009), so a signed-in
   * reload shows it at once, also offline and before the session restore finishes.
   */
  private readonly hasSession = computed(() => {
    const g = this.gate.state();
    return g === 'open' || g === 'first-sync' || g === 'first-sync-failed';
  });
  readonly signedIn = computed(() => this.status().kind !== 'signed-out' || this.hasSession());
  /** SYNC-084; while the session restore at start-up runs, the menu reads "Syncing…". */
  readonly statusLine = computed(() => statusText(this.shownStatus()));
  /** SYNC-084 v0.36 (H-1212): the same status as parts, for the menu (first line, muted second line, pending chip). */
  readonly statusParts = computed(() => statusParts(this.shownStatus()));
  /** H-1420 Shell finding 1: offline, the status never reads "Synced" or "Syncing…" (SYNC-084, SYNC-151 (3)). */
  private readonly shownStatus = computed<SyncStatus>(() => {
    const s = this.status();
    const restoring = s.kind === 'signed-out' && this.hasSession();
    return withConnection(restoring ? { kind: 'syncing', pendingCount: 0 } : s, this.online());
  });
  /** SYNC-150 / SYNC-156: the username from the sync log (`null` = none). Read synchronously at the first frame. */
  readonly username = signal<string | null>(this.app.account.log.peek()?.username ?? null);
  /** SPEC-010 SYNC-187 (c) (H-1513): the cached "Show TCGplayer prices" switch, read at the first frame (absent = on). */
  readonly showPrices = inject(PriceNotice).switchOn;
  /** SYNC-154: the first sync of this device completed, so a username can be saved. */
  readonly accountReady = computed(() => this.gate.state() === 'open');
  /** SYNC-096: this device's own unfinished deletion of the signed-in account (Try again, Cancel deletion). */
  readonly deletion = signal<{ canCancel: boolean } | null>(null);
  /** H-832: the signed-in uid once the session is restored (`null` signed out or still restoring). */
  readonly uid = signal<string | null>(null);
  /** The adapters are loaded once and shared by the engine and the friends side (one Firebase app). */
  private adaptersOnce: ReturnType<AdapterLoader> | null = null;

  private readonly engine: SyncEngine;
  /** SYNC-184 (e): settles when the password check (and its dialog, if any) is done. */
  private passwordStep: Promise<void> = Promise.resolve();
  /**
   * SPEC-012 LOG-084 (d) (H-1507): the dialogs the app opens on its own that are still due or open (Set a password,
   * Choose a username, the released-name prompt). What's new opens only once none is left.
   */
  private readonly ownDialogs = new Set<Promise<unknown>>();
  /** LOG-084 (d): the open What's new dialog; an own dialog that becomes due meanwhile waits for it to close. */
  private whatsNewRef: MatDialogRef<unknown, unknown> | null = null;
  /** A What's new check is waiting or its dialog is open (one at a time). */
  private whatsNewBusy = false;
  /** LOG-084 (f): `uid|release` pairs shown in this page load; never shown twice, even if the write failed. */
  private readonly whatsNewShown = new Set<string>();
  private started = false;
  private hiddenAt: number | null = null;
  /** The app is being torn down (MatDialog closes its dialogs then): no focus is moved. */
  private destroyed = false;

  constructor() {
    // H-189 finding 9: notices show above a dialog opened after them. Started here (the deferred account control
    // loads this service on every page) rather than at bootstrap, so MatDialog stays out of the initial bundle.
    inject(NoticeLayer);
    // The account cache only: guest test data (H-679) is in other, memory-only stores the engine never sees.
    const stores = this.app.account;
    this.engine = new SyncEngine({
      local: stores.raw,
      log: stores.log,
      queue: stores.queue,
      adapters: () => this.adapters(),
      now: () => Date.now(),
      appVersion: environment.appVersion,
      newestRelease: newestDatedRelease(this.changelog)?.version ?? null, // SYNC-188 (c), LOG-085
      onSessionSynced: () => void this.maybeWhatsNew(), // SPEC-012 LOG-084 (a), (b)
      isOnline: () => navigator.onLine,
      notify: (m, kind) => this.notify(m, kind),
      leaveSignInLink: () => this.leaveSignInLink(),
      // SYNC-184 (e) (v0.38): the username prompts wait for the required Set a password dialog.
      // H-1328: a Sign out from Set a password ends the session: then no username prompt follows.
      // LOG-084 (d): each is one of the app's own dialogs, which What's new waits for.
      onAccountCreated: () => void this.own(this.passwordStep.then(() => (this.stillSignedIn() ? this.promptUsername() : undefined))),
      onUsernameReleased: (old) => void this.own(this.passwordStep.then(() => (this.stillSignedIn() ? this.promptUsername(old) : undefined))), // SYNC-170 (g)
      onSessionOpened: (how) => {
        if (how === 'password' || how === 'google') return; // SYNC-184 (b): it has a password (Google: not asked)
        this.passwordStep = this.own(this.ensurePassword());
      },
      onStatus: (s) => {
        // H-679 / TEST-064 (c): a session for a uid becomes expected (the gate leaves signed-out) or a sign-in
        // reports a status: guest test data is discarded first; it is never uploaded or merged.
        if (s.kind !== 'signed-out' || this.engine.gate() !== 'signed-out') this.app.leaveGuest();
        this.status.set(s);
        this.username.set(this.engine.username());
        this.showPrices.set(this.engine.showPrices());
        this.deletion.set(this.engine.unfinishedDeletion());
        this.uid.set(this.engine.signedInUid);
        this.gate.set(this.engine.gate()); // SYNC-009
        this.app.externalWrite(); // H-679: a pull, first sync or sign-out may have changed the test marker (CardData)
      },
      withTabLock: tabLock,
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      repairAfterPull: (input) => repairAfterPull(input), // COPY-065 after a pull (H-721)
    });
    this.app.connect(
      () => this.engine.scheduleChange(),
      (area) => this.engine.isReadOnly(area),
      () => this.engine.majorAction(), // SYNC-126
    );
    this.gate.connect({ signIn: (trigger) => void this.openSignIn(trigger), retry: () => void this.syncNow() });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.removeListeners();
    });
  }

  /**
   * App start-up. Loads `firebase` only on a SYNC-002 trigger (an expected session or an email sign-in link);
   * there is no flag that turns sync off (SYNC-007).
   */
  start(): void {
    if (this.started) return;
    this.started = true;
    addEventListener('online', this.onOnline);
    addEventListener('offline', this.onOffline);
    document.addEventListener('visibilitychange', this.onVisibility);
    void this.engine
      .start()
      .then(() => {
        if (isEmailLinkUrl(location.href)) return this.completeEmailLink();
        return undefined;
      })
      // H-084: a failed start shows the sync error status and notice, never an unhandled rejection.
      .catch(() => {
        this.engine.startFailed();
        // SPEC-012 LOG-084 (b): the restore could not run (offline, the chunk did not load): the cached value counts.
        void this.maybeWhatsNew();
      });
  }

  pendingCount(): number {
    return this.engine.pendingCount();
  }

  /** The adapters, loaded on first use; a failed load (a lost chunk) is retried by the next caller. */
  private adapters(): ReturnType<AdapterLoader> {
    this.adaptersOnce ??= this.loadAdapters().catch((e: unknown) => {
      this.adaptersOnce = null;
      throw e;
    });
    return this.adaptersOnce;
  }

  /**
   * H-832 (SPEC-018): the friends port of the loaded adapters. Call only with a session (`uid()` set): the engine has
   * loaded the adapters by then, so this loads nothing new. `null` when the adapters have no friends side.
   */
  async friendsRemote(): Promise<FriendsRemote | null> {
    return (await this.adapters()).friends ?? null;
  }

  /** SPEC-010 SYNC-192 (H-1892): the user's own displayed cards (as `friendsRemote`); `null` when the adapters lack it. */
  async profileCardsRemote(): Promise<ProfileCardsRemote | null> {
    return (await this.adapters()).profileCards ?? null;
  }

  /**
   * SPEC-021 PRICE-111, PRICE-112 (H-1513): one read of `prices/tcgplayer`, signed in or not (SYNC-125's one exception).
   * Loads the adapters if no session did; throws when the read fails.
   */
  async readPriceDoc(): Promise<unknown> {
    const reader = (await this.adapters()).prices;
    return reader ? reader.read() : null;
  }

  /** SPEC-021 PRICE-145 (H-1765): one read of `prices/standins`, for a signed-in user only; throws when it fails. */
  async readStandInDoc(): Promise<unknown> {
    const reader = (await this.adapters()).standIns;
    return reader ? reader.read() : null;
  }

  /** SYNC-187 (d), (e) (H-1513): the switch changes at once here and is written now or at the next sync. */
  setShowPrices(on: boolean): void {
    this.showPrices.set(on);
    void this.engine.setShowPrices(on).then(() => this.showPrices.set(this.engine.showPrices()));
  }

  // ---- H-880 trades (SPEC-019 TRADE-101, TRADE-102) ----
  /** The trades port of the loaded adapters (as `friendsRemote`); `null` when the adapters have no trades side. */
  async tradesRemote(): Promise<TradesRemote | null> {
    return (await this.adapters()).trades ?? null;
  }

  /**
   * TRADE-101: push every local change now (pulling first when the last pull is over 60 s old) and report whether it
   * all reached the cloud: `'offline'`, or `'not-synced'` when the gate is closed or anything is still pending after
   * the flush (a failed write, or a deck deletion still inside its 10 s Undo window, SYNC-035). The trade call is sent
   * only on `'ok'`.
   */
  async flushForTrade(): Promise<'ok' | 'offline' | 'not-synced'> {
    if (!this.online()) return 'offline';
    if (!this.accountReady()) return 'not-synced';
    try {
      await this.engine.flush();
    } catch {
      return 'not-synced';
    }
    if (!this.online()) return 'offline';
    return this.engine.pendingCount() === 0 && this.status().kind !== 'error' ? 'ok' : 'not-synced';
  }
  // ---- end H-880 ----

  /**
   * SYNC-003 / SYNC-100 (H-141): the signed-in address for the account menu's identity line, read from Auth on
   * every call (the menu template calls it as it renders). Not a signal and never stored.
   */
  currentEmail(): string | null {
    return this.engine.currentEmail();
  }

  /**
   * SYNC-095 (H-143): read once when the delete dialog opens. Both are false while the adapters aren't loaded
   * (then there is no session, and the engine's SYNC-096 step 1 check on confirm still applies).
   */
  needsRecentSignIn(): boolean {
    return this.engine.needsRecentSignIn();
  }

  canReauthenticate(): boolean {
    return this.engine.canReauthenticate();
  }

  signInWithGoogle(): Promise<unknown> {
    return this.engine.signIn('google');
  }

  /**
   * SYNC-006 / H-145 (Brief decision 1): the link returns to the page under the (modal) Sign in dialog, read from
   * the Router when Send link or Send again is pressed: path and query, no fragment, Firebase parameters removed.
   */
  sendEmailLink(email: string): Promise<void> {
    return this.engine.sendEmailLink(email, safeReturnPath(this.router.url, location.origin));
  }

  syncNow(): Promise<void> {
    return this.engine.syncNow();
  }

  /** SYNC-118 (H-1554): the user pressed Sync now (account menu, Sign out dialog): changes the cloud refused are tried again. */
  syncNowPressed(): Promise<void> {
    return this.engine.syncNow({ retryRejected: true });
  }

  /** Each session's check gets its own number: a check still waiting when a newer session opens stops (no second dialog). */
  private passwordCheck = 0;

  /**
   * SYNC-184 / SYNC-185 (v0.38): after an email-link sign-in or a restored session, an account without a password gets
   * the required Set a password dialog. Unknown (offline, a failed call) opens nothing; it is asked again next time.
   */

  private async ensurePassword(): Promise<void> {
    const check = ++this.passwordCheck;
    if (!this.providers.includes('password')) return;
    const has = await this.engine.hasPassword().catch(() => null);
    if (has !== false || this.destroyed) return;
    // After the session's first sync has opened the gate: opening a password form while the first sign-in sync runs
    // crashed Chromium's page (H-1311 e2e, 2026-12-13). Signed out meanwhile: nothing to ask. A fresh sign-in calls
    // this while the gate still reads 'signed-out' (the log is updated just after), so 'signed-out' ends the wait
    // only once the gate has left it (H-1311 retry 3: a fast lookup saw the old state and the dialog never opened).
    let left = this.gate.state() !== 'signed-out';
    const gate = await firstValueFrom(
      toObservable(this.gate.state, { injector: this.injector }).pipe(
        filter((s) => {
          if (s !== 'signed-out') left = true;
          if (check !== this.passwordCheck) return true; // a newer session's check took over
          return s === 'open' || s === 'session-lost' || (s === 'signed-out' && left);
        }),
      ),
    );
    if (gate !== 'open' || this.destroyed || check !== this.passwordCheck) return;
    await this.whatsNewClosed(); // LOG-084 (d): never stacked on What's new
    // H-1322: not inside a route view transition (the email link's URL clean-up): that crashed Chromium's renderer.
    await routeSettled(this.router);
    if (this.destroyed || check !== this.passwordCheck || !this.stillSignedIn()) return;
    const email = this.engine.currentEmail();
    if (!email) return;
    const data: SetPasswordDialogData = {
      email,
      online: this.online,
      save: (password) => this.engine.setPassword(password),
      sendReset: () => this.engine.sendPasswordReset(email),
    };
    const ref = this.dialog.open<SetPasswordDialog, SetPasswordDialogData, SetPasswordResult>(
      SetPasswordDialog,
      dialogConfig('small', { data, disableClose: true, autoFocus: false, restoreFocus: false }),
    );
    const result = await firstValueFrom(ref.afterClosed());
    if (this.destroyed) return;
    if (result === 'saved') this.notify(SET_PASSWORD_TEXT.saved, 'success');
    else if (result === 'sign-out') await this.signOut();
    focusDocumentStart();
  }

  /**
   * SYNC-181 (v0.37): Account Information's Set a new password: Firebase's reset email to the signed-in address, then
   * the success or error notice. Resolves when the notice shows.
   */
  async sendPasswordResetToMe(): Promise<void> {
    const email = this.engine.currentEmail();
    try {
      if (!email) throw new Error('No email address for this account');
      await this.engine.sendPasswordReset(email);
      if (this.destroyed) return;
      this.notify(PASSWORD_ROW_TEXT.sent(email), 'success');
    } catch {
      if (this.destroyed) return;
      this.notify(PASSWORD_ROW_TEXT.failed, 'error');
    }
  }

  /**
   * H-1420 Shell finding 4: the account menu's Sync now. When the sync ends with everything synced, a short success
   * notice "Synced." confirms it; a failure keeps the engine's own error notice (no second notice).
   */
  async syncNowFromMenu(): Promise<void> {
    await this.syncNowPressed();
    const s = this.status();
    if (s.kind === 'synced' && s.pendingCount === 0 && this.online()) this.notify(SYNCED_NOTICE, 'success');
  }

  /** SYNC-090 / SYNC-091: signs out and clears this device; refused offline (SYNC-081). */
  signOut(): Promise<'ok' | 'offline'> {
    return this.engine.signOut();
  }

  /**
   * SYNC-003 Sign in dialog (header and the SYNC-009 panels). Opening it loads nothing (SYNC-002); Send link
   * or Continue with Google does. `trigger` is the Sign in button that opened it (H-125): focus returns to it
   * on close, also when the browser didn't focus it on click (Safari) or focus was lost inside the dialog.
   */
  async openSignIn(trigger?: HTMLElement): Promise<void> {
    // SYNC-177 / SYNC-178 (v0.37): the dialog runs the Firebase step; the uid waits here until it has closed.
    let passwordUid: string | null = null;
    const data: SignInDialogData = {
      online: this.online,
      providers: enabledProviders(this.providers),
      sendEmailLink: (e) => this.sendEmailLink(e),
    };
    if (this.providers.includes('password')) {
      data.passwordSignIn = async (email, password, create) => {
        passwordUid = await this.engine.passwordAuth(email, password, create);
      };
      data.sendPasswordReset = (email) => this.engine.sendPasswordReset(email);
    }
    const ref = this.dialog.open(SignInDialog, signInDialogConfig(data, trigger));
    const choice = await firstValueFrom(ref.afterClosed());
    if (!this.destroyed) refocusAfterDialog(trigger);
    const google = choice === 'google' && this.providers.includes('google');
    const password = choice === 'password' && passwordUid !== null;
    if (google || password) {
      if (google) await this.signInWithGoogle();
      else await this.engine.finishSignIn(passwordUid!);
      if (this.destroyed) return;
      // Brief H-145 decision 14: a panel's Sign in is replaced by the first-sync line, so its focus falls to
      // <body>; the H-125 fallback then puts it on #main (now, and after the render that removes the panel).
      refocusAfterDialog(trigger);
      afterNextRender(() => refocusAfterDialog(trigger), { injector: this.injector });
    }
  }

  /**
   * SYNC-155 / SYNC-168: saves a normalized, valid username (one `claimUsername` call); on success the header and
   * menu update through `username` and the success notice "Username saved." shows (SYNC-087, 6 s, polite).
   * 'name-taken' keeps the dialog open with its inline error.
   */
  async saveUsername(value: string): Promise<UsernameSaveResult> {
    const r = await this.engine.setUsername(value);
    if (r === 'ok') this.notify(USERNAME_TEXT.saved, 'success');
    return r;
  }

  /** LOG-084 (d): tracks one of the app's own dialogs (due or open) until it has settled. */
  private own<T>(step: Promise<T>): Promise<T> {
    this.ownDialogs.add(step);
    const done = () => void this.ownDialogs.delete(step);
    step.then(done, done);
    return step;
  }

  /** Resolves once no What's new dialog is open. */
  private async whatsNewClosed(): Promise<void> {
    while (this.whatsNewRef) await firstValueFrom(this.whatsNewRef.afterClosed());
  }

  /** SPEC-012 LOG-082, LOG-084 (c), (f): what the dialog would list now, or null when none is due. */
  private whatsNewDue(): (WhatsNew & { key: string }) | null {
    const uid = this.engine.accountUid();
    if (!uid) return null;
    const due = whatsNewFor(this.changelog, this.engine.lastSeenRelease());
    if (!due) return null;
    const key = `${uid}|${due.version}`;
    return this.whatsNewShown.has(key) ? null : { ...due, key };
  }

  /**
   * SPEC-012 section H (H-1507): after a sync pass of a signed-in session (or a start-up that could only use the cache),
   * opens the What's new dialog when the account's last seen release is older than the newest dated one. It waits
   * for the app's own dialogs and any open dialog or sheet to close (LOG-084 (d)) and for the route to settle
   * (H-1322, LOG-084 (e)), checks again, and opens at most once per release per page load (LOG-084 (f)). Any way of
   * closing records the release as seen at once; the write never delays the close (LOG-089).
   */
  private async maybeWhatsNew(): Promise<void> {
    if (this.whatsNewBusy || this.destroyed || !this.whatsNewDue()) return;
    this.whatsNewBusy = true;
    try {
      for (;;) {
        while (this.ownDialogs.size) await Promise.allSettled([...this.ownDialogs]);
        while (this.dialog.openDialogs.length) await firstValueFrom(this.dialog.afterAllClosed);
        await routeSettled(this.router);
        if (this.destroyed) return;
        if (!this.ownDialogs.size && !this.dialog.openDialogs.length) break;
      }
      const due = this.whatsNewDue();
      if (!due) return;
      this.whatsNewShown.add(due.key);
      const ref = openWhatsNewDialog(this.dialog, { entries: due.entries });
      this.whatsNewRef = ref;
      ref.beforeClosed().subscribe(() => {
        // The app's teardown closes dialogs too: that is not a dismissal.
        if (!this.destroyed) void this.engine.markReleaseSeen(due.version);
      });
      await firstValueFrom(ref.afterClosed());
      this.whatsNewRef = null;
      // LOG-092 (c): Material puts focus back where it was; when that was nowhere, the main content.
      if (!this.destroyed) refocusAfterDialog(undefined);
    } finally {
      this.whatsNewBusy = false;
    }
  }

  /** H-1328: false once the user signed out (e.g. from the required Set a password dialog). */
  private stillSignedIn(): boolean {
    return this.gate.state() !== 'signed-out';
  }

  /**
   * SYNC-154: the one-time "Choose a username" prompt after a sign-in that created the account, over the page the
   * sign-in returned to, also while the first sync runs (Save waits for it). Not now or Escape: no name. Focus
   * then goes to the header account control. With `released` (SYNC-170 (g)): the "Choose a new username" prompt
   * for a name the migration released; Not now closes it for this session.
   */
  async promptUsername(released?: string): Promise<void> {
    if (this.destroyed) return;
    await this.whatsNewClosed(); // LOG-084 (d): never stacked on What's new
    await routeSettled(this.router); // H-1322: never opened inside a route view transition
    if (this.destroyed) return;
    const data: UsernameDialogData = {
      mode: released === undefined ? 'choose' : 'released',
      current: null,
      released,
      online: this.online,
      ready: this.accountReady,
      save: (v) => this.saveUsername(v),
    };
    const ref = this.dialog.open<UsernameDialog, UsernameDialogData, string>(UsernameDialog, dialogConfig('small', { data, autoFocus: false, restoreFocus: false }));
    await firstValueFrom(ref.afterClosed());
    if (this.destroyed) return;
    // SYNC-150 (g): the header control at 40rem and wider, the phone tab below; only one of them is displayed.
    const controls = Array.from(document.querySelectorAll<HTMLElement>('.account-trigger, .account-tab'));
    const control = controls.find((el) => el.getClientRects().length > 0) ?? controls[0];
    if (control) control.focus();
    else refocusAfterDialog(undefined);
  }

  /**
   * H-832 (SPEC-018 FRND-004): the SYNC-155 Add username dialog, opened from the Friends page's no-username panel.
   * Focus returns to `opener`; the page shows its content as soon as the name is saved (no reload).
   */
  async openAddUsername(opener?: HTMLElement): Promise<void> {
    const data: UsernameDialogData = {
      mode: 'add',
      current: null,
      online: this.online,
      ready: this.accountReady,
      save: (v) => this.saveUsername(v),
    };
    const ref = this.dialog.open<UsernameDialog, UsernameDialogData, string>(
      UsernameDialog,
      dialogConfig('small', { data, autoFocus: false, restoreFocus: opener ?? true }),
    );
    await firstValueFrom(ref.afterClosed());
    if (!this.destroyed) refocusAfterDialog(opener);
  }

  deleteAccount(): Promise<DeleteAccountResult> {
    return this.engine.deleteAccount();
  }

  /** SYNC-096 Cancel deletion: only while nothing was removed; resumes normal syncing. */
  cancelDeletion(): Promise<boolean> {
    return this.engine.cancelDeletion();
  }

  /**
   * SYNC-006 email link return. On the device that sent it the stored address completes the sign-in with no
   * question; elsewhere the H-108 dialog asks for it. No address (Cancel, Escape, backdrop) is a cancelled
   * sign-in: nothing happens and no message shows (SYNC-005). A failed link shows the engine's SYNC-005 text.
   */
  private async completeEmailLink(): Promise<void> {
    const email = localStorage.getItem(EMAIL_FOR_SIGN_IN) ?? (await this.confirmEmail());
    if (!email) return;
    await this.engine.signIn('email-link', email);
  }

  /**
   * SYNC-006 / H-145 (Brief decisions 4, 6): the link's code is spent, so show this page's own path and query
   * without the Firebase parameters (never the `continueUrl` parameter; outside the app gives `/`). Through the
   * Router, replacing the history entry, so `router.url` and the query inputs stay current and Back doesn't
   * return to the link. Focus is not moved (decision 12).
   */
  private async leaveSignInLink(): Promise<void> {
    if (this.destroyed) return;
    const target = returnTarget(location.href);
    const moved = await this.router.navigateByUrl(target, { replaceUrl: true }).catch(() => false);
    // A refused navigation still must not leave the one-time code in the address bar (AC 39).
    if (!moved && isEmailLinkUrl(location.href)) history.replaceState(history.state, '', target);
  }

  /**
   * H-108: no trigger at start-up, so focus goes back to the start of the document and the next Tab reaches
   * Skip to content. Width: 28rem fits a long address; on phones Material's panel max-width
   * (100vw - 32px under 600px) keeps it the Sign in dialog's width.
   */
  private async confirmEmail(): Promise<string | undefined> {
    // H-1505: not inside a route view transition (`/decks?import=1` drops its parameter while the session restores).
    await routeSettled(this.router);
    // The user went to another page meanwhile: the link is gone from the address, so there is nothing to finish.
    if (this.destroyed || !isEmailLinkUrl(location.href)) return undefined;
    const ref = this.dialog.open<ConfirmEmailDialog, unknown, string>(ConfirmEmailDialog, dialogConfig('small', { restoreFocus: false }));
    const email = await firstValueFrom(ref.afterClosed());
    if (!this.destroyed) focusDocumentStart();
    return email;
  }

  /**
   * H-116 (WCAG 2.2.1): success closes after 6 s; instructions, events and errors stay until OK; only errors are
   * assertive. A missing kind stays open. Focus is never moved into the notice; OK is reachable with Tab.
   */
  notify(message: string, kind?: NoticeKind): void {
    this.snackBar.open(message, 'OK', noticeOptions(kind));
  }

  private readonly onOnline = () => {
    this.online.set(true);
    void this.engine.syncNow(); // SYNC-040: back online
  };

  private readonly onOffline = () => this.online.set(false);

  private readonly onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      this.hiddenAt = Date.now();
      void this.engine.flush(); // SYNC-043: push when the tab is hidden
    } else if (this.hiddenAt !== null && Date.now() - this.hiddenAt >= 5 * 60_000) {
      this.hiddenAt = null;
      void this.engine.syncNow(); // SYNC-040: visible again after 5 minutes or more
    }
  };

  private removeListeners(): void {
    removeEventListener('online', this.onOnline);
    removeEventListener('offline', this.onOffline);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }
}

/** SYNC-051: one syncing tab per browser (Web Locks); without Web Locks, every tab may sync. */
function tabLock<T>(job: () => Promise<T>): Promise<T> {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks;
  if (!locks) return job();
  return locks.request('rift-builder-sync', job) as Promise<T>;
}
