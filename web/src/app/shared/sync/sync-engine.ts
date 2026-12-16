import type {
  FolderStore,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredTags,
  StoredWishlist,
  StoredSharing,
  SharingStore,
  TagStore,
  UserDeck,
  WishlistStore,
} from '../storage/records';
import { GateState, gateState } from './gate';
import { LocalSnapshot, MergeResult, mergePulled } from './merge';
import { rebaseUnlockedLine } from './rebase';
import type { NoticeKind } from './notice';
import { COLLECTION_WARN_BYTES, PushPlan, applyPushSuccess, planAccountPush, planPush } from './push-plan';
import {
  reconcileDecks,
  reconcileLocks,
  reconcileTags,
  reconcileWishlist,
  reconcileSharing,
  stampDeckSave,
  stampFolders,
  stampLocks,
} from './stamp';
import { type MarkRelabels, relabelRecords, settleCollection, settleDecks, settleFolders } from './relabel';
import { DAY_MS, type PendingList, cloneLog, emptySyncLog, hasRelabels, itemRef, itemTime, pendingCount, waitingRejected } from './sync-log';
import { isNewerRelease, mergeSeenRelease, seenRelease } from '../changelog/whats-new';
import {
  AccountDoc,
  AnyStoredLocks,
  AuthService,
  Ms,
  PullResult,
  PushChanges,
  PushOutcome,
  RemoteError,
  RemoteErrorCode,
  RemoteStore,
  StoredSyncLog,
  SyncLogStore,
  SyncStatus,
} from './sync-types';
import { RawCollectionStore, RawDeckLockStore, RawDeckStore, SerialQueue } from './tracked-stores';

/**
 * SPEC-010 sync engine: pull / merge / push, first sign-in, sign-out, account deletion and the
 * account checks. No Angular and no Firebase here: it talks to `AuthService` and `RemoteStore`
 * (SYNC-130) and to the raw local stores; the merge and push planning are pure (SYNC-131).
 */

/**
 * SYNC-096 outcome of `deleteAccount()`. `'signed-out'` (H-133): the device signed out before or while the deletion
 * ran, so there is nothing to retry here and no failure notice is shown.
 */
export type DeleteAccountResult = 'ok' | 'cancelled' | 'needs-sign-in' | 'failed' | 'offline' | 'signed-out';

export const MESSAGES = {
  // H-1420 S16a / S16b (RJ 2026-12-13 "all copy as proposed"): short notices.
  signInFailed: "Sign-in didn't finish.",
  offline: "You're offline.",
  sessionLost: 'Signed out. Sign in to sync.',
  accountDeleted: 'Account deleted.',
  /** H-1420 S16b: the same one string as `accountDeleted` (the two were merged). */
  halfDeleted: 'Account deleted.',
  deletedOwn: 'Your account and its data were deleted.',
  deleteIncomplete: "Some data couldn't be deleted. Try again.",
  deleteNotDone: "Your account wasn't deleted.",
  reauthNeeded: 'To finish, sign out, sign in again, then Delete account within 5 minutes.',
  /** SYNC-096 step 3 (b), H-682 / H-684: every document is gone, the email-link Auth delete needs a fresh sign-in. */
  reauthNeededAfterData:
    'Your data was deleted. To finish deleting your account, sign out, sign in again, then choose Delete account and data within 5 minutes.',
  unreadable: "Some data couldn't be read.",
  invalid: "Some account data couldn't be read.",
  writeFailed: "Couldn't sync. Try again.",
  tooLarge: 'This data is too large to sync.',
  paused: 'Sync paused. Your changes are saved on this device.',
  /** SYNC-006 (H-145): once, when a sign-in the user started completes; never on a restore. */
  signedIn: "You're signed in.",
} as const;

/**
 * SYNC-006 / H-145: Firebase Auth codes meaning the link's one-time code itself is dead (expired, already used or
 * malformed). Read duck-typed (every Firebase error has a string `code`), so the engine stays Firebase-free.
 */
export const SPENT_LINK_CODES: readonly string[] = ['auth/invalid-action-code', 'auth/expired-action-code'];

export function isSpentLinkError(e: unknown): boolean {
  const code = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined;
  return typeof code === 'string' && SPENT_LINK_CODES.includes(code);
}

/** SYNC-063 / H-1420 S16c: the clock warning notice. */
export const clockWarning = (minutes: number): string =>
  `Your clock is ${minutes} minutes off, which can cause sync conflicts.`;

/** SYNC-123: the developer warning (sizes only, nothing about the account). */
export const collectionSizeWarning = (bytes: number): string =>
  `Rift Builder sync: the collection document is about ${Math.round(bytes / 1024)} KB, over the 700 KB budget (SYNC-123). Plan the bucket split (schemaVersion 2).`;

/** SYNC-121 */
export const PUSH_DEBOUNCE_MS = 2000;
/** SYNC-043 */
export const PULL_BEFORE_PUSH_MS = 60_000;
/** SYNC-045 */
export const FULL_READ_AFTER_MS = 30 * DAY_MS;
/** SYNC-063 */
export const CLOCK_WARN_MS = 5 * 60_000;

export interface LocalAdapters {
  collection: RawCollectionStore;
  tags: TagStore;
  /** v0.22: the engine reads and writes the record as stored (`loadRaw` / `putRaw`): v3, or v1 / v2 before COPY-090. */
  locks: RawDeckLockStore;
  /** SYNC-020 (v0.22): the folders record (`state/folders`). */
  folders: FolderStore;
  /** SYNC-021 (v0.23): the wishlist record (`state/wishlist`). */
  wishlist: WishlistStore;
  /** SYNC-172 (H-833): the hide settings (`state/sharing`). */
  sharing: SharingStore;
  decks: RawDeckStore;
  /**
   * Clears this device (SYNC-048 step 1, SYNC-091, SYNC-096 step 4, SYNC-097): every local store, including
   * printing codes, view state, the import Undo snapshot and the sync log.
   */
  clearAll(): Promise<void>;
}

/**
 * SYNC-068 / SYNC-074 / SPEC-015 COPY-065 (v0.22): the merged local state after a pull, handed to the repair. Only
 * called when every area is readable and the lock record is v3 (or absent), i.e. after the copies migration.
 */
export interface RepairInput {
  collection: StoredCollection | null;
  folders: StoredFolders | null;
  decks: readonly UserDeck[];
  locks: StoredDeckLocks | null;
}

/**
 * What the repair changed: each record given is saved and stamped as a user change (SYNC-041 exceptions), so the same
 * pass pushes it; a deck whose only change is `copies` is stamped with `copiesUpdatedAt` (SYNC-018 (d)). `notice`
 * is shown once as an info notice (COPY-065 text, built by the repair).
 */
export interface RepairOutput {
  folders?: StoredFolders | null;
  decks?: readonly UserDeck[];
  locks?: StoredDeckLocks | null;
  /**
   * SPEC-015 COPY-109 / SYNC-189 (H-1559): marks the repair placed, on top of the records above. Only marks are taken from
   * them; they are saved without a new change time and wait as relabels.
   */
  relabels?: MarkRelabels | null;
  notice?: string | null;
}

export interface EngineDeps {
  local: LocalAdapters;
  log: SyncLogStore;
  queue: SerialQueue;
  /** Lazy-loads the Firebase adapters (SYNC-002). Called only on sign-in or an expected session. */
  adapters: () => Promise<{ auth: AuthService; remote: RemoteStore }>;
  now: () => Ms;
  appVersion: string;
  isOnline: () => boolean;
  /** H-116: the kind decides how long the notice stays and how it is announced (see `noticeOptions`). */
  notify: (message: string, kind: NoticeKind) => void;
  onStatus?: (s: SyncStatus) => void;
  /**
   * SYNC-006 (H-145, Brief decision 7): an email sign-in link was used up (Firebase accepted its code, or the link
   * failed), so the page should show its start path without the Firebase parameters. Awaited after an accepted code,
   * before the first-sign-in flow starts. Not called on a cancel (no address), so a reload can offer the link again.
   */
  leaveSignInLink?: () => Promise<void>;
  /**
   * SYNC-154 (v0.14): the first sign-in found no account document and no cloud data (SYNC-048 case (a)), so this
   * flow creates the account. Called once per uid per page load, before the account write, so the username prompt
   * can open while the first sync is still running.
   */
  onAccountCreated?: () => void;
  /**
   * SYNC-184 (v0.38): a session opened, by a sign-in (`how` the provider) or a restore at start-up ('restored'). Called
   * before the session's first sync; the service checks for a password then.
   */
  onSessionOpened?: (how: string) => void;
  /**
   * SYNC-170 (g) (v0.27): the account check read `usernameReleased` and no `username`: the migration released this
   * account's name, so the "Choose a new username" prompt opens with the old name. At most once per uid per page load
   * (Not now closes it for this session; the next start-up or sign-in asks again).
   */
  onUsernameReleased?: (old: string) => void;
  /**
   * SPEC-012 LOG-085 / SPEC-010 SYNC-188 (c) (v0.39): the newest dated release of the bundled `changelog.json`; the
   * first-sign-in create writes it as `lastSeenRelease`. Null (or absent) = no dated release: the field is left out.
   */
  newestRelease?: string | null;
  /**
   * SPEC-012 LOG-084 (a), (b) (v0.39): a sync pass started by `syncNow` (the session's first, after a sign-in or a
   * restore, and any later one) has ended, so the account check has read `users/{uid}` or failed (then the cached
   * value counts). The service decides from `lastSeenRelease()` whether the What's new dialog is due.
   */
  onSessionSynced?: () => void;
  /** SYNC-051: run the job while holding the one-syncing-tab lock (default: run it). */
  withTabLock?: <T>(job: () => Promise<T>) => Promise<T>;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
  /** SYNC-123: a developer warning for RJ (default `console.warn`); never shown to the user, no account data. */
  warn?: (message: string) => void;
  /**
   * SYNC-068 / SYNC-074 / COPY-065 (v0.22): runs after every merge of a pull (first sign-in included), inside the same
   * pass and the stores' queue, on the merged records. Must be pure over its input (it must not call the tracked
   * stores: they wait for the same queue). Return null when nothing was over-counted (no write, no notice).
   */
  repairAfterPull?: (input: RepairInput) => RepairOutput | null | Promise<RepairOutput | null>;
}

/** Rejected items are no `Problem`: their status comes from the stored log (SYNC-118). `too-large`: over a SYNC-119 cap. */
type Problem = 'start' | 'unreadable' | 'invalid' | 'write' | 'too-large' | 'read-denied';

/** The status name of a list's document (SYNC-118). */
const LIST_LABEL: Record<Exclude<PendingList, 'decks'>, string> = {
  cards: 'collection',
  tags: 'tags',
  assignments: 'tags',
  locks: 'locked decks',
  folders: 'folders',
  placements: 'folders',
  wishlist: 'wishlist',
  sharing: 'sharing',
};

export class SyncEngine {
  private auth: AuthService | null = null;
  private remote: RemoteStore | null = null;
  private uid: string | null = null;
  private accountChecked = false;
  /** SYNC-086: the session was lost; nothing syncs until the user signs in again. */
  private stopped = false;
  /** SYNC-048 / SYNC-009: the first-sign-in flow failed; the gated pages offer Try again. */
  private firstSyncFailed = false;
  private deleting = false;
  /** Mirrors `StoredSyncLog.deletingUid` for this session (SYNC-096). */
  private deletionPending = false;
  private offline = false;
  private paused = false;
  private syncing = false;
  private problem: { kind: Problem; message: string } | null = null;
  /** SYNC-118 (H-1554): this page load still owes the rejected items one try, with the first push that gets through. */
  private loadRetryOwed = true;
  /** SYNC-118: the last account document write was refused (it is no item of `rejected`; every push sends it again). */
  private accountDenied = false;
  /** Deck names for the SYNC-118 status text, as of the last snapshot. */
  private deckNames = new Map<string, string>();
  private lastPullAt: Ms | null = null;
  /** SYNC-123: the size warning is logged once per page load. */
  private warnedCollectionSize = false;
  private pushTimer: unknown = null;
  /** SYNC-035 / SYNC-126 (a) 4: fires when the earliest deck deletion's Undo window ends. */
  private undoTimer: unknown = null;
  /** Sync passes (`guard` jobs) running now (SYNC-126 (e): no second, parallel pass for a major action). */
  private busy = 0;
  /** SYNC-126 (e): a major action came in while a pass ran; exactly one more full pass runs when it ends. */
  private followUp = false;
  private lastLog: StoredSyncLog = emptySyncLog();
  private readonly readOnlyAreas = new Set<string>();
  /** SYNC-063: client time of this session's writes, by document ref. */
  private readonly writeTimes = new Map<string, Ms>();
  /**
   * Session generation: bumped when a session starts or ends (sign-out, deletion, SYNC-097, a lost session) and
   * whenever the device is cleared. Work started under an older generation never writes to the local stores or
   * the sync log afterwards (SYNC-091: a sign-out during a running sync leaves the device cleared).
   */
  private generation = 0;
  /** SYNC-154: uids the username prompt was already asked for in this page load (a retried flow asks no more). */
  private readonly prompted = new Set<string>();
  /** SYNC-170 (g): uids the "Choose a new username" prompt was already asked for in this page load. */
  private readonly releasePrompted = new Set<string>();

  constructor(private readonly deps: EngineDeps) {}

  // ---------- public API ----------

  get signedInUid(): string | null {
    return this.uid;
  }

  /**
   * SYNC-003 / SYNC-100 (H-141): the signed-in user's address, read from Auth on every call for the account
   * menu's identity line. Never kept here, in a store, the sync log, the cloud or a log.
   */
  currentEmail(): string | null {
    if (!this.uid || this.stopped) return null;
    return this.auth?.currentEmail() ?? null;
  }

  /** SYNC-096 step 1, for the delete dialog's state at open (SYNC-095, H-143). False while no session is loaded. */
  needsRecentSignIn(): boolean {
    if (!this.uid || this.stopped) return false;
    return this.auth?.needsRecentSignIn() ?? false;
  }

  /** SYNC-095 (H-143): a Google popup re-authentication is possible. False while no session is loaded. */
  canReauthenticate(): boolean {
    if (!this.uid || this.stopped) return false;
    return this.auth?.canReauthenticate() ?? false;
  }

  /**
   * SYNC-150 / SYNC-156: the username cached in the sync log (`null` = none). Read from the log, so a reload shows
   * it at once and offline; the log is cleared by every SYNC-142 event, so a signed-out device shows no name.
   */
  username(): string | null {
    return this.lastLog.username ?? null;
  }

  /** SYNC-187 (c) (H-1513): the cached "Show TCGplayer prices" switch (absent = on). */
  showPrices(): boolean {
    return this.lastLog.showPrices !== false;
  }

  /**
   * SYNC-187 (b), (d), (e) (H-1513): the switch applies at once on this device (the log) and is written to
   * `users/{uid}.showPrices`; offline or before the first sync it stays pending and is written at the next sync.
   */
  async setShowPrices(on: boolean): Promise<void> {
    if (!this.uid || this.stopped) return;
    const gen = this.generation;
    await this.updateLog((l) => {
      l.showPrices = on;
      l.showPricesPending = true;
    }, gen);
    this.emit();
    await this.flushShowPrices(gen);
  }

  /** Writes a pending switch change (SYNC-187 (e)); keeps it pending when the write fails. */
  private async flushShowPrices(gen = this.generation): Promise<void> {
    if (!this.lastLog.showPricesPending || !this.uid || this.stopped || !this.remote?.setShowPrices) return;
    if (!this.deps.isOnline() || this.gate() !== 'open') return;
    const on = this.lastLog.showPrices !== false;
    const r = await this.remote.setShowPrices(this.uid, on);
    if (this.stale(gen) || r !== 'ok') return;
    await this.updateLog((l) => {
      // A newer change made while this write ran stays pending.
      if ((l.showPrices !== false) === on) delete l.showPricesPending;
    }, gen);
  }

  /** SYNC-187 (c): the account document's switch into the log, unless this device has a change not written yet. */
  private static readShowPrices(l: StoredSyncLog, account: AccountDoc | null): void {
    if (l.showPricesPending) return;
    if (account?.showPrices === false) l.showPrices = false;
    else delete l.showPrices;
  }

  /**
   * SYNC-155 / SYNC-168: one `claimUsername` call (v0.27; it writes username, updatedAt, syncedAt); not debounced,
   * not pending, needs the network. `value` must already be normalized and valid (SYNC-153). 'not-ready' while the
   * first sync of this device has not completed (the account document may not exist yet, SYNC-053 / SYNC-154).
   * 'name-taken': another account holds the name's key (SYNC-167).
   */
  async setUsername(value: string): Promise<'ok' | 'offline' | 'not-ready' | 'name-taken' | 'failed'> {
    if (!this.uid || this.stopped || !this.remote) return 'failed';
    if (!this.deps.isOnline()) return 'offline';
    if (this.gate() !== 'open') return 'not-ready';
    const uid = this.uid;
    const gen = this.generation;
    const r = await this.remote.setUsername(uid, value);
    if (this.stale(gen)) return 'failed';
    if (r === 'name-taken') return 'name-taken';
    if (r !== 'ok') return r === 'offline' ? 'offline' : 'failed';
    await this.updateLog((l) => {
      l.username = value;
    }, gen);
    this.emit();
    return 'ok';
  }

  /**
   * SYNC-188 (b): the account's last seen release as this device knows it (the sync log's cache), `null` = none or not
   * in the LOG-031 form.
   */
  lastSeenRelease(): string | null {
    return seenRelease(this.lastLog.lastSeenRelease);
  }

  /**
   * SPEC-012 LOG-082: the account the What's new dialog is for: the signed-in uid, or (a start-up whose restore could
   * not run, offline) the uid this device is linked to while the gate is open. Null otherwise.
   */
  accountUid(): string | null {
    if (this.stopped) return null;
    if (this.gate() !== 'open') return null;
    return this.uid ?? this.lastLog.uid;
  }

  /**
   * SPEC-012 LOG-089 / SYNC-188 (d): a What's new dismissal. Raises the cache at once and marks it pending, then pushes
   * one `update()` of `users/{uid}` (with any other pending change). Never lowers the value: when the device already
   * knows this release or a newer one, nothing is written. Offline, with no session loaded yet, or when the write
   * fails, it stays pending and goes with the next push.
   */
  async markReleaseSeen(version: string): Promise<void> {
    const uid = this.accountUid();
    if (seenRelease(version) === null || uid === null) return;
    const gen = this.generation;
    let raised = false;
    await this.deps.queue.run(async () => {
      if (this.stale(gen)) return;
      const l = cloneLog(await this.loadLog());
      // The stored log decides: another tab may have signed out (or changed account) since this one last read it.
      if (l.uid !== uid || !isNewerRelease(version, l.lastSeenRelease)) return;
      l.lastSeenRelease = version;
      l.lastSeenReleasePending = true;
      await this.saveLog(l);
      raised = true;
    });
    if (!raised || this.stale(gen)) return;
    this.emit();
    if (!this.uid || this.deleting || this.deletionPending || !this.deps.isOnline()) return;
    void this.flush();
  }

  isReadOnly(area: string): boolean {
    return this.readOnlyAreas.has(area);
  }

  pendingCount(): number {
    return pendingCount(this.lastLog);
  }

  status(): SyncStatus {
    const pending = pendingCount(this.lastLog);
    if (!this.uid && this.problem?.kind === 'start' && !this.stopped) {
      return { kind: 'error', message: this.problem.message, pendingCount: pending };
    }
    if (!this.uid || this.stopped) return { kind: 'signed-out' };
    // SYNC-096 / SYNC-084: this device's unfinished deletion outranks Offline and Paused (no carve-out); the
    // status text drops the pending count for it (statusText).
    if (this.deletionPending && this.problem?.message === MESSAGES.deleteIncomplete) {
      return { kind: 'error', message: MESSAGES.deleteIncomplete, pendingCount: pending };
    }
    if (this.offline) return { kind: 'offline', pendingCount: pending };
    if (this.paused) return { kind: 'paused', pendingCount: pending };
    if (this.problem) return { kind: 'error', message: this.problem.message, pendingCount: pending };
    if (this.syncing) return { kind: 'syncing', pendingCount: pending };
    const rejected = this.rejectedMessage();
    if (rejected) return { kind: 'error', message: rejected, pendingCount: pending, refused: true };
    return { kind: 'synced', at: this.lastLog.lastSyncAt ?? this.deps.now(), pendingCount: pending };
  }

  /**
   * SYNC-118 / SYNC-124 (H-1554): what the status says while a refused change waits; worked out from the stored log, so it
   * stays after a reload and after other documents sync. Null when nothing waits.
   */
  private rejectedMessage(): string | null {
    const waiting = waitingRejected(this.lastLog);
    if (waiting.some((r) => r.tooLarge)) return MESSAGES.tooLarge;
    const labels = [
      ...waiting.flatMap((r) => (r.list === 'decks' ? [`decks (${this.deckNames.get(r.key) ?? 'a deck'})`] : [])),
      ...waiting.flatMap((r) => (r.list === 'decks' ? [] : [LIST_LABEL[r.list]])),
      ...(this.accountDenied ? ['account'] : []),
    ];
    return labels.length ? `Some data couldn't be synced: ${[...new Set(labels)].join(', ')}.` : null;
  }

  /**
   * SYNC-009: the sign-in gate.
   * Decided from the sync log plus what only this session knows (a failed first sync, a lost session).
   */
  gate(): GateState {
    return gateState(this.lastLog, { firstSyncFailed: this.firstSyncFailed, sessionLost: this.stopped });
  }

  /** Start-up (SYNC-002, SYNC-004): loads Firebase only when a session is expected. */
  async start(): Promise<void> {
    const log = await this.loadLog();
    this.lastLog = log;
    if (!log.sessionExpected) return this.emit();
    await this.ensureAdapters();
    const uid = await this.auth!.restore();
    if (!uid) return this.sessionProblem();
    this.deps.onSessionOpened?.('restored'); // SYNC-184 (a)
    await this.openSession(uid);
  }

  /**
   * H-084: start-up failed before the session was known (offline, the `firebase` chunk did not load, restore or the
   * email-link sign-in threw). Shows the SYNC-084 Error status text and the same text as an error notice, so it does
   * not look like a silent sign-out. The status shows it only while this device expects a session.
   */
  startFailed(): void {
    if (this.lastLog.sessionExpected) this.setProblem('start', MESSAGES.writeFailed);
    this.deps.notify(MESSAGES.writeFailed, 'error');
    this.emit();
  }

  /** SYNC-003 / SYNC-005 / SYNC-006. `email-link` completes a link the user opened. */
  async signIn(providerId: string, email?: string): Promise<'ok' | 'cancelled' | 'failed' | 'offline'> {
    if (!this.deps.isOnline()) {
      this.deps.notify(MESSAGES.offline, 'error');
      return 'offline';
    }
    let uid: string;
    try {
      await this.ensureAdapters();
      const r = await this.auth!.signIn(providerId, email);
      if (r === 'cancelled') return 'cancelled';
      uid = r.uid;
      this.releasePrompted.delete(uid); // SYNC-170 (g): every sign-in asks again
    } catch (e) {
      this.deps.notify(MESSAGES.signInFailed, 'error');
      // Only a code Firebase rejected is dead; a chunk-load, network or address failure keeps the link for a reload.
      if (providerId === 'email-link' && isSpentLinkError(e)) await this.leaveSignInLink();
      return 'failed';
    }
    if (providerId === 'email-link') await this.leaveSignInLink();
    await this.finishSignIn(uid, providerId);
    return 'ok';
  }

  /**
   * SYNC-177 / SYNC-178 (v0.37): the Firebase step of an email + password sign-in (or account creation). Rejects with
   * the Firebase error, which the dialog shows (SYNC-179), so no notice is shown here. The caller then runs
   * `finishSignIn` with the uid once the dialog has closed.
   */
  async passwordAuth(email: string, password: string, create: boolean): Promise<string> {
    await this.ensureAdapters();
    const r = await this.auth!.signInWithPassword(email, password, create);
    this.releasePrompted.delete(r.uid); // SYNC-170 (g): every sign-in asks again
    return r.uid;
  }

  /** SYNC-184 (v0.38): null while there is no session or the answer is unknown. */
  async hasPassword(): Promise<boolean | null> {
    // Called from onSessionOpened, before openSession sets `uid`: Auth's own current user decides.
    if (!this.auth) return null;
    return this.auth.hasPassword();
  }

  /** SYNC-185 (v0.38). */
  async setPassword(password: string): Promise<'ok' | 'needs-recent-sign-in'> {
    await this.ensureAdapters();
    return this.auth!.setPassword(password);
  }

  /** SYNC-180 / SYNC-181 (v0.37): Firebase's password reset email. Rejects with the Firebase error. */
  async sendPasswordReset(email: string): Promise<void> {
    await this.ensureAdapters();
    await this.auth!.sendPasswordReset(email);
  }

  /** SYNC-005 / SYNC-048: what every successful sign-in does next, whatever the provider. */
  async finishSignIn(uid: string, how = 'password'): Promise<void> {
    this.deps.onSessionOpened?.(how); // SYNC-184 (a), (b): before the first-sign-in flow and its username prompt
    // SYNC-006: before the first-sign-in flow, so a message from it (SYNC-048, SYNC-097) replaces this one.
    this.deps.notify(MESSAGES.signedIn, 'success');
    await this.updateLog((log) => {
      // SYNC-004 / SYNC-048 (v0.21.0, H-130): read before it is set. A sign-in that finds `sessionExpected` false
      // always runs the first-sign-in flow, whatever uid the log holds (an old v0.7 "Keep a copy" log keeps its
      // linked uid and lastFullSyncAt). Unsetting lastFullSyncAt makes the first sync incomplete, so the flow clears
      // this device first and pushes nothing, also after a reload before it completes.
      if (!log.sessionExpected) log.lastFullSyncAt = null;
      log.sessionExpected = true;
      // SYNC-086: signing in again as the lost session's uid resumes it. Another uid keeps the gate closed
      // until its first sign-in clears this device (SYNC-048).
      if (log.uid === uid) log.sessionLostUid = null;
    });
    this.stopped = false;
    await this.openSession(uid);
  }

  /** SYNC-006: sends the email sign-in link; `returnTo` is the page to come back to (H-145). */
  async sendEmailLink(email: string, returnTo?: string): Promise<void> {
    await this.ensureAdapters();
    await this.auth!.sendEmailLink(email, returnTo);
  }

  /** Brief H-145 decision 7: a navigation that fails must not turn a completed sign-in into a failed one. */
  private async leaveSignInLink(): Promise<void> {
    try {
      await this.deps.leaveSignInLink?.();
    } catch {
      // The URL keeps the spent code; a reload then shows the SYNC-005 failure, which changes nothing.
    }
  }

  /**
   * Sync now (SYNC-040, SYNC-043): pull, merge, push. `retryRejected` only when the user pressed Sync now (account menu or
   * Sign out dialog): rejected items are sent again (SYNC-118). Every other caller leaves them waiting.
   */
  async syncNow(opts: { retryRejected?: boolean } = {}): Promise<void> {
    if (!this.uid || this.stopped || this.deleting || this.deletionPending) return;
    await this.guard(async () => {
      if (await this.firstSyncIncomplete()) return this.firstSignIn(this.uid!);
      const ok = await this.pullAndMerge();
      if (ok) await this.pushPending({ pulled: true, retryRejected: opts.retryRejected });
    });
    // SPEC-012 LOG-084 (b): the account check is done (or failed: the cached value counts).
    if (this.uid && !this.stopped) this.deps.onSessionSynced?.();
  }

  /**
   * After a user save (SYNC-121): one push about 2 s after the last change. A save that leaves nothing to push now
   * (only deck deletions inside their 10 s Undo window, or an Undo that cancelled one, SYNC-035) arms no debounce: the
   * deletion goes out when its window ends (SYNC-126 (a) 4), and an Undo inside the window syncs nothing.
   */
  scheduleChange(): void {
    void this.deps.log.load().then((l) => {
      if (l) this.lastLog = l;
      this.emit();
      if (!this.uid || this.stopped || this.deleting || this.deletionPending) return;
      if (l && !pushableNow(l, this.deps.now())) {
        this.scheduleUndoWindow();
        return;
      }
      this.schedulePush(PUSH_DEBOUNCE_MS);
    }).catch(() => {
      // H-084: the save is already on this device; an unreadable sync log only means no push is armed now. The next
      // save, focus or sync trigger tries again.
    });
  }

  /**
   * SYNC-126 (v0.18, H-667): a **major action** was saved locally (a deck import saved, a collection import committed
   * or undone, a deck added or duplicated, a deck deletion whose Undo window ended, any lock or unlock). Signed in,
   * online and with the gate open, one immediate full sync runs: pull, then push, with no debounce (SYNC-121) and no
   * 60 s pull skip (SYNC-043). It never blocks the action (the caller does not await it, SYNC-085). While a sync runs,
   * one follow-up is queued instead (SYNC-126 (e)); offline, signed out or with the gate closed nothing is attempted
   * and the change stays pending (SYNC-126 (d)). Status and notices are the existing ones (SYNC-084).
   */
  majorAction(): void {
    if (!this.uid || this.stopped || this.deleting || this.deletionPending) return;
    if (!this.deps.isOnline() || this.gate() !== 'open') return;
    this.cancelPushTimer(); // the debounced push is carried by this pass
    if (this.busy > 0) {
      this.followUp = true;
      return;
    }
    void this.majorSync();
  }

  private majorSync(): Promise<void> {
    return this.guard(async () => {
      if (await this.firstSyncIncomplete()) return;
      if (await this.pullAndMerge()) await this.pushPending({ pulled: true });
    });
  }

  /**
   * Push now (tab hidden, SYNC-043), preceded by a pull when the last one is older than 60 s, and always when the push
   * would carry a mark relabel (SYNC-189 (b)): a relabel has no new change time, so it must never go out blind.
   */
  async flush(): Promise<void> {
    if (!this.uid || this.stopped || this.deleting || this.deletionPending) return;
    this.cancelPushTimer();
    await this.guard(async () => {
      if (await this.firstSyncIncomplete()) return this.firstSignIn(this.uid!);
      const due = this.lastPullAt === null || this.deps.now() - this.lastPullAt > PULL_BEFORE_PUSH_MS;
      const pulled = due || hasRelabels((await this.deps.queue.run(() => this.snapshot())).log, this.loadRetryOwed);
      if (pulled && !(await this.pullAndMerge())) return;
      await this.pushPending({ pulled });
    });
  }

  /**
   * SYNC-090 / SYNC-091 / SYNC-092: sign-out ends the session and clears this device (every local store and
   * the sync log); the cloud is never touched. Needs a connection (SYNC-081): offline nothing is cleared.
   */
  async signOut(): Promise<'ok' | 'offline'> {
    if (!this.deps.isOnline()) {
      this.deps.notify(MESSAGES.offline, 'error');
      return 'offline';
    }
    this.cancelTimer();
    this.endSession();
    if (this.auth) await this.auth.signOut().catch(() => undefined);
    await this.clearDevice();
    this.emit();
    return 'ok';
  }

  /**
   * SYNC-095 / SYNC-096. Retry continues from where it stopped (deleting is idempotent). Once the cloud
   * deletion has started, `deletingUid` in the sync log stops every pull and push on this device (so it
   * never mistakes its own unfinished deletion for SYNC-097's half-deleted account) until a retry completes.
   */
  async deleteAccount(): Promise<DeleteAccountResult> {
    // H-133: signed out before or during the deletion (sign-out stays allowed, SYNC-096): this device is already
    // cleared and `deletingUid` with it, so it is not a failure; the caller shows no notice and no Try again.
    if (!this.uid) return 'signed-out';
    const gen = this.generation;
    const r = await this.runDeletion();
    return r === 'failed' && this.stale(gen) ? 'signed-out' : r;
  }

  private async runDeletion(): Promise<Exclude<DeleteAccountResult, 'signed-out'>> {
    if (!this.uid || !this.auth || !this.remote) return 'failed';
    if (!this.deps.isOnline()) {
      this.deps.notify(MESSAGES.offline, 'error');
      return 'offline';
    }
    const uid = this.uid;
    const gen = this.generation;
    this.deleting = true;
    this.cancelTimer();
    // `dataGone`: step 3, every document is already deleted (SYNC-096 step 3 (b)); step 1 keeps its own text.
    // The cancelled-Google text of step 3 (a) is shelved with Google sign-in (RJ 2026-11-27, H-684).
    const reauth = async (dataGone = false): Promise<'ok' | 'cancelled' | 'needs-sign-in'> => {
      const r = await this.auth!.reauthenticate();
      if (r === 'needs-sign-in') {
        this.deps.notify(dataGone ? MESSAGES.reauthNeededAfterData : MESSAGES.reauthNeeded, 'info');
      }
      else if (r === 'cancelled') this.deps.notify(MESSAGES.deleteNotDone, 'success');
      return r;
    };
    try {
      // (1) a recent sign-in first, before anything is deleted
      if (this.auth.needsRecentSignIn()) {
        const r = await reauth();
        if (r !== 'ok') return r;
      }
      if (this.stale(gen)) return 'failed'; // signed out meanwhile: the device is already cleared
      await this.updateLog((l) => {
        if (l.deletingUid === uid) return; // a retry keeps deletingRemovedAny
        l.deletingUid = uid;
        l.deletingRemovedAny = false;
      }, gen);
      this.deletionPending = true;
      // (2) account document first, then every deck and the three state documents
      const r = await this.remote.deleteAll(uid);
      if (this.stale(gen)) return 'failed';
      if (r === 'ok' || r.removedAny) {
        // Something is (or may be) gone, so Cancel deletion is no longer offered; never back to false.
        await this.updateLog((l) => {
          l.deletingRemovedAny = true;
        }, gen);
      }
      if (r !== 'ok') {
        // H-084: no notice here; the account menu shows the one, with Try again.
        return 'failed';
      }
      // (3) the Auth user, only after every document is gone
      let d = await this.auth.deleteUser();
      if (d === 'needs-recent-sign-in') {
        const again = await reauth(true);
        if (again !== 'ok') return again;
        d = await this.auth.deleteUser();
        if (d !== 'ok') {
          // H-084: no notice here; the account menu shows the one, with Try again.
          return 'failed';
        }
      }
      if (this.stale(gen)) return 'failed';
      // (4) clear this device (the sync log too, so nothing stays pending), (5) tell the user
      await this.clearDevice();
      this.deletionPending = false;
      this.endSession();
      this.deps.notify(MESSAGES.deletedOwn, 'success');
      return 'ok';
    } catch {
      // H-084: no notice here; the account menu shows the one, with Try again.
      return 'failed';
    } finally {
      this.deleting = false;
      if (this.deletionPending && !this.stale(gen)) this.setProblem('write', MESSAGES.deleteIncomplete);
      this.emit();
    }
  }

  /**
   * SYNC-096: this device's own deletion of the signed-in account is unfinished. The account menu offers
   * Try again, and Cancel deletion while `canCancel` (nothing was removed: `deletingRemovedAny` is false).
   */
  unfinishedDeletion(): { canCancel: boolean } | null {
    if (!this.uid || this.stopped || !this.deletionPending) return null;
    return { canCancel: !this.deleting && this.lastLog.deletingRemovedAny === false };
  }

  /**
   * SYNC-096 Cancel deletion: allowed only while nothing was removed. Clears `deletingUid` and
   * `deletingRemovedAny`, says so, and resumes normal syncing (account check, pull, push of pending items).
   */
  async cancelDeletion(): Promise<boolean> {
    if (!this.unfinishedDeletion()?.canCancel) return false;
    const uid = this.uid;
    let cancelled = false;
    await this.updateLog((l) => {
      if (l.deletingUid !== uid || l.deletingRemovedAny !== false) return;
      l.deletingUid = null;
      delete l.deletingRemovedAny;
      cancelled = true;
    });
    if (!cancelled) return false;
    this.deletionPending = false;
    this.accountChecked = false;
    if (this.problem?.message === MESSAGES.deleteIncomplete) this.problem = null;
    this.deps.notify(MESSAGES.deleteNotDone, 'success');
    this.emit();
    await this.syncNow();
    return true;
  }

  // ---------- session ----------

  private async openSession(uid: string): Promise<void> {
    this.generation++;
    this.uid = uid;
    this.accountChecked = false;
    this.stopped = false;
    this.problem = null;
    const log = await this.loadLog();
    this.deletionPending = log.deletingUid === uid;
    if (this.deletionPending) {
      // SYNC-096: this device's own deletion is unfinished: no sync until Delete is retried.
      this.setProblem('write', MESSAGES.deleteIncomplete);
      return this.emit();
    }
    await this.syncNow(); // runs the first-sign-in flow while the first sync is incomplete
  }

  /** The first sync with this uid has not completed (SYNC-048): a retry runs the first-sign-in flow again. */
  private async firstSyncIncomplete(): Promise<boolean> {
    const log = await this.loadLog();
    return log.uid !== this.uid || log.lastFullSyncAt === null;
  }

  /**
   * SYNC-048 first sign-in on this device (v0.8): (1) clear the device, (2) full read with the account check,
   * (3) download, or create the account, or (f) the half-deleted branch, (4) link the uid. Never uploads device
   * data and shows no Combine dialog (SYNC-049). A failed or interrupted run starts again at step 1.
   */
  private async firstSignIn(uid: string): Promise<void> {
    this.firstSyncFailed = false;
    // (1) Clear: legacy local data is never imported, uploaded or merged; nothing is written to the cloud.
    await this.clearDevice(true);
    const gen = this.generation;
    this.readOnlyAreas.clear();
    this.emit();
    // (2) Full read with the account check (SYNC-045, SYNC-053).
    const pulled = await this.pull(uid, null, true);
    if (this.stale(gen)) return; // signed out (or cleared) meanwhile: write nothing
    if (!pulled) return this.failFirstSync();
    const account = pulled.account ?? null;
    const hasCloudDocs = !!(
      pulled.collection ||
      pulled.tags ||
      pulled.locks ||
      pulled.folders ||
      pulled.wishlist ||
      pulled.sharing ||
      Object.keys(pulled.decks).length
    );
    if (!account && hasCloudDocs) return this.halfDeleted(); // (f)
    // SYNC-156: the header shows the name as soon as the account document has been read (SYNC-150 e).
    await this.updateLog((l) => {
      l.username = account?.username ?? null;
      SyncEngine.readShowPrices(l, account);
    }, gen);
    if (this.stale(gen)) return;
    this.emit();
    if (!account && !this.prompted.has(uid)) {
      // (a) a new account: SYNC-154 asks for a username once, while this flow goes on.
      this.prompted.add(uid);
      this.deps.onAccountCreated?.();
    }
    if (account) this.checkReleased(uid, account);

    // (3) (c) / (e): download into the empty stores; merge writes keep the pulled times (SYNC-041).
    const now = this.deps.now();
    const merged = await this.deps.queue.run(async () => {
      if (this.stale(gen)) return null;
      const snap = await this.snapshot();
      const result = mergePulled({
        local: snap.local,
        log: snap.log,
        pulled: { ...pulled, fullRead: true },
        absentMeansDeleted: false,
        now,
      });
      await this.applyMerge(result);
      await this.repairMerged(result, now);
      return { result, snap };
    });
    if (!merged) return;
    this.afterMerge(merged.result);

    const newest = seenRelease(this.deps.newestRelease);
    // (a) creates the account; (c) / (e) update it only when this build differs (SYNC-012).
    // SYNC-050: this is the flow's only write; nothing else is pushed (planAccountPush).
    const accountChange: NonNullable<PushChanges['account']> | undefined = account
      ? account.lastClientVersion !== this.deps.appVersion
        ? { create: false, createdAt: account.createdAt, updatedAt: now, lastClientVersion: this.deps.appVersion }
        : undefined
      : {
          create: true,
          createdAt: now,
          updatedAt: now,
          lastClientVersion: this.deps.appVersion,
          // SYNC-188 (c) / LOG-085: a new account starts at the current release (no extra write).
          ...(newest ? { lastSeenRelease: newest } : {}),
        };
    if (accountChange) {
      const pushed = await this.pushPending({ accountOnly: accountChange });
      if (this.stale(gen)) return;
      if (!pushed) return this.failFirstSync();
    }

    // (4) Complete: link the uid; the gate opens (SYNC-009).
    let linked = false;
    await this.updateLog((log) => {
      linked = true;
      log.uid = uid;
      log.lastFullSyncAt = now;
      log.lastSyncAt = now;
      log.cursors = pulled.cursors;
      log.lastBuild = this.deps.appVersion;
      log.sessionLostUid = null;
      // SYNC-188 (b), (c): the cache of the account's value (the created one, or what the read found).
      log.lastSeenRelease = account ? seenRelease(account.lastSeenRelease) : newest;
      delete log.lastSeenReleasePending;
    }, gen);
    if (!linked) return;
    this.accountChecked = true;
    this.lastPullAt = now;
  }

  /** SYNC-170 (g): a released name and no username → the "Choose a new username" prompt, once per uid per page load. */
  private checkReleased(uid: string, account: AccountDoc): void {
    const old = account.usernameReleased;
    if (typeof old !== 'string' || typeof account.username === 'string' || this.releasePrompted.has(uid)) return;
    this.releasePrompted.add(uid);
    this.deps.onUsernameReleased?.(old);
  }

  /** SYNC-188 (b): every read of the account document refreshes the cached last seen release (never below a pending one). */
  private async refreshSeenRelease(acct: AccountDoc, gen?: number): Promise<void> {
    await this.updateLog((l) => {
      const next = mergeSeenRelease(l.lastSeenRelease, l.lastSeenReleasePending, acct.lastSeenRelease);
      l.lastSeenRelease = next.value;
      if (next.pending) l.lastSeenReleasePending = true;
      else delete l.lastSeenReleasePending;
    }, gen);
  }

  /** SYNC-048 / SYNC-009: the flow failed; it starts again at step 1 on Try again, Sync now or reopen. */
  private failFirstSync(): void {
    if (this.uid) this.firstSyncFailed = true;
    this.emit();
  }

  /** Pull (SYNC-040): account check on the first pull of a session (SYNC-053), full read when due (SYNC-045). */
  private async pullAndMerge(): Promise<boolean> {
    const uid = this.uid!;
    const gen = this.generation;
    const log = await this.loadLog();
    const now = this.deps.now();
    const full =
      log.cursors.state === null ||
      log.cursors.decks === null ||
      log.lastSyncAt === null ||
      now - log.lastSyncAt > FULL_READ_AFTER_MS;
    const pulled = await this.pull(uid, full ? null : log.cursors, !this.accountChecked);
    if (this.stale(gen) || !pulled) return false;
    if (!this.accountChecked) {
      if (pulled.account === null) {
        await this.accountGone();
        return false;
      }
      this.accountChecked = true;
      const acct = pulled.account as AccountDoc;
      // SYNC-156: the account check refreshes the cached username (another device may have changed it).
      if ((log.username ?? null) !== (acct.username ?? null) || (!log.showPricesPending && (log.showPrices !== false) !== (acct.showPrices !== false))) {
        await this.updateLog((l) => {
          l.username = acct.username ?? null;
          SyncEngine.readShowPrices(l, acct); // SYNC-187 (c)
        }, gen);
      }
      this.checkReleased(uid, acct);
      await this.refreshSeenRelease(acct, gen);
      if (log.sessionLostUid) {
        // SYNC-086: the restore returned the linked uid and the account check passed: the loss was temporary.
        await this.updateLog((l) => {
          l.sessionLostUid = null;
        }, gen);
      }
      if ((log.lastBuild ?? null) !== this.deps.appVersion) {
        // This device's build changed: retry rejected items (SYNC-118) and record the build in the
        // account once (SYNC-012), unless another device already wrote this same build.
        await this.updateLog((l) => {
          l.rejected = [];
          delete l.rejectedTooLarge;
          l.pending.account = acct.lastClientVersion !== this.deps.appVersion;
          l.lastBuild = this.deps.appVersion;
        }, gen);
      }
    }
    // SYNC-187 (e) (H-1513): a switch change made offline (or before the account check) is written at the next sync.
    if (this.accountChecked) await this.flushShowPrices(gen);
    if (this.stale(gen)) return false;
    this.clockCheck(pulled);
    const merged = await this.deps.queue.run(async () => {
      if (this.stale(gen)) return null;
      const snap = await this.snapshot();
      const result = mergePulled({
        local: snap.local,
        log: snap.log,
        pulled: { ...pulled, fullRead: full },
        absentMeansDeleted: snap.log.uid === uid && snap.log.lastFullSyncAt !== null,
        now,
      });
      result.log.cursors = {
        state: maxCursor(snap.log.cursors.state, pulled.cursors.state),
        decks: maxCursor(snap.log.cursors.decks, pulled.cursors.decks),
        // SPEC-019 TRADE-105 (H-881): the receipts cursor moves only when the receipts query ran.
        receipts: maxCursor(snap.log.cursors.receipts ?? null, pulled.cursors.receipts ?? null),
      };
      result.log.lastSyncAt = now;
      if (full) result.log.lastFullSyncAt = now;
      await this.applyMerge(result);
      await this.repairMerged(result, now);
      return { result, snap };
    });
    if (!merged) return false;
    this.lastPullAt = now;
    this.afterMerge(merged.result);
    return true;
  }

  /** SYNC-123 (SHOULD): a collection document above 700 KB logs one warning (the bucket split is the way out). */
  private warnCollectionSize(plan: PushPlan): void {
    const bytes = plan.collectionBytes;
    if (this.warnedCollectionSize || bytes === undefined || bytes <= COLLECTION_WARN_BYTES) return;
    this.warnedCollectionSize = true;
    const warn = this.deps.warn ?? ((m: string) => console.warn(m));
    warn(collectionSizeWarning(bytes));
  }

  /** Push (SYNC-043). Returns true when every planned document was written. */
  private async pushPending(
    extra: { accountOnly?: NonNullable<PushChanges['account']>; pulled?: boolean; retryRejected?: boolean } = {},
  ): Promise<boolean> {
    if (this.deletionPending) return false;
    const uid = this.uid!;
    const gen = this.generation;
    const now = this.deps.now();
    const plan = extra.accountOnly
      ? planAccountPush(extra.accountOnly)
      : await this.deps.queue.run(async () => {
          const snap = await this.snapshot();
          const log = snap.log;
          // SYNC-012 / SYNC-188 (d): one update() for a changed build and / or a What's new dismissal.
          const seen = log.lastSeenReleasePending ? seenRelease(log.lastSeenRelease) : null;
          const account =
            log.pending.account || seen
              ? {
                  create: false,
                  createdAt: 0,
                  updatedAt: now,
                  ...(log.pending.account ? { lastClientVersion: this.deps.appVersion } : {}),
                  ...(seen ? { lastSeenRelease: seen } : {}),
                }
              : undefined;
          return planPush(snap.local, log, {
            now,
            readOnly: [...this.readOnlyAreas],
            account,
            retryRejected: extra.retryRejected || this.loadRetryOwed,
            skipRelabels: !extra.pulled,
          });
        });
    this.scheduleUndoWindow();
    this.warnCollectionSize(plan);
    if (plan.tooLarge.length) this.setProblem('too-large', MESSAGES.tooLarge);
    else if (this.problem?.kind === 'too-large' && !extra.accountOnly) this.problem = null;
    if (plan.empty) {
      if (!extra.accountOnly) this.loadRetryOwed = false; // nothing was waiting
      this.emit();
      return plan.tooLarge.length === 0;
    }
    if (this.stale(gen)) return false;
    let outcome: PushOutcome;
    try {
      outcome = await this.remote!.push(uid, plan.changes);
    } catch (e) {
      if (!this.stale(gen)) await this.handleRemoteError(e);
      return false;
    }
    if (this.stale(gen)) return false;
    for (const [ref, r] of Object.entries(outcome)) if (r === 'ok') this.writeTimes.set(ref, now);
    await this.deps.queue.run(async () => {
      if (this.stale(gen)) return;
      const { local, log } = await this.snapshot();
      await this.saveLog(applyPushSuccess(log, plan, outcome, local));
    });
    if (this.stale(gen)) return false;
    const notReached: RemoteErrorCode[] = ['offline', 'quota', 'unconfirmed', 'unauthenticated'];
    if (!extra.accountOnly && !Object.values(outcome).some((r) => r !== 'ok' && notReached.includes(r))) this.loadRetryOwed = false;
    if (outcome['account'] !== undefined) this.accountDenied = outcome['account'] === 'permission-denied';
    return this.handleFailures(plan, outcome);
  }

  private async handleFailures(plan: PushPlan, outcome: PushOutcome): Promise<boolean> {
    const failed = Object.entries(outcome).filter(([, r]) => r !== 'ok') as [string, RemoteErrorCode][];
    if (!failed.length) {
      if (this.problem?.kind === 'write') this.problem = null;
      this.emit();
      return true;
    }
    const codes = new Set(failed.map(([, c]) => c));
    if (codes.has('unconfirmed')) {
      // The write may still land: keep it pending and let the next pull confirm it (SYNC-042).
      this.lastPullAt = null;
      this.schedulePush(PULL_BEFORE_PUSH_MS);
    }
    if (codes.has('offline')) this.offline = true;
    if (codes.has('quota')) this.paused = true;
    if (codes.has('unauthenticated')) {
      await this.sessionProblem();
      return false;
    }
    const log = await this.loadLog();
    const toReject: string[] = [];
    let recheck = codes.has('not-found');
    for (const [ref, code] of failed) {
      if (code === 'permission-denied' && isCreate(log, ref, plan)) recheck = true;
    }
    if (recheck) {
      // SYNC-053: an update that found no document, or a create the rules denied → account check again.
      let account: AccountDoc | null;
      try {
        account = await this.remote!.getAccount(this.uid!);
      } catch (e) {
        await this.handleRemoteError(e);
        return false;
      }
      if (account === null) {
        await this.accountGone();
        return false;
      }
      await this.updateLog((l) => {
        l.username = account.username ?? null; // SYNC-156: every read of the account document refreshes it
        SyncEngine.readShowPrices(l, account); // SYNC-187 (c)
      });
      await this.refreshSeenRelease(account);
      // The account is there: a not-found document is simply gone, so the next write creates it.
      const gone = failed.filter(([, c]) => c === 'not-found').map(([ref]) => ref);
      if (gone.length) {
        await this.updateLog((l) => {
          l.cloudDocs = l.cloudDocs.filter((r) => !gone.includes(r));
        });
      }
    }
    for (const [ref, code] of failed) {
      if (code === 'permission-denied' || code === 'too-large') toReject.push(ref);
    }
    if (toReject.length) {
      await this.updateLog((l) => {
        for (const ref of toReject) {
          for (const item of plan.items[ref] ?? []) {
            if (itemTime(l, item.list, item.key) !== item.t) continue; // changed during the push: a new try (SYNC-118)
            const r = itemRef(item.list, item.key);
            if (!l.rejected.includes(r)) l.rejected.push(r);
            const large = (l.rejectedTooLarge ?? []).filter((x) => x !== r);
            l.rejectedTooLarge = outcome[ref] === 'too-large' ? [...large, r] : large;
          }
        }
      });
    } else if (codes.has('unknown')) {
      this.setProblem('write', MESSAGES.writeFailed);
    }
    this.emit();
    return false;
  }

  // ---------- account checks and lost sessions ----------

  /** SYNC-097: the account document is missing on a linked device (or a write said so). */
  private async accountGone(): Promise<void> {
    this.cancelTimer();
    const gen = this.generation;
    const check = await this.auth!.checkAccount();
    if (this.stale(gen)) return; // the session already ended (e.g. signed out) while checking
    if (check === 'deleted') {
      await this.clearDevice();
      await this.auth!.signOut().catch(() => undefined);
      this.endSession();
      this.deps.notify(MESSAGES.accountDeleted, 'info');
    } else if (check === 'ok') {
      await this.halfDeleted();
    } else if (check === 'signed-out') {
      await this.sessionLost();
    } else {
      this.offline = true;
    }
    this.emit();
  }

  /**
   * SYNC-097 `ok` with the account document missing, and SYNC-048 (f): write nothing, sign out and clear this
   * device (v0.8: there is no signed-out data). Leftover cloud documents are never imported or changed.
   */
  private async halfDeleted(): Promise<void> {
    await this.auth?.signOut().catch(() => undefined);
    this.endSession();
    await this.clearDevice();
    this.deps.notify(MESSAGES.halfDeleted, 'info');
    this.emit();
  }

  /**
   * Session could not be restored or ended (SYNC-086 via SYNC-097). For a denied read, `ok` means the
   * session is fine and the rules refused the request: an Error status, not "signed out" (SYNC-118).
   */
  private async sessionProblem(okMeans: 'signed-out' | 'rejected' = 'signed-out'): Promise<void> {
    const gen = this.generation;
    const check = this.auth ? await this.auth.checkAccount() : 'signed-out';
    if (this.stale(gen)) return; // the session already ended while checking
    if (check === 'deleted') {
      await this.clearDevice();
      this.endSession();
      this.deps.notify(MESSAGES.accountDeleted, 'info');
      return this.emit();
    }
    if (check === 'offline') {
      this.offline = true;
      return this.emit();
    }
    if (check === 'ok' && okMeans === 'rejected') {
      this.setProblem('read-denied', MESSAGES.writeFailed);
      return this.emit();
    }
    await this.sessionLost();
  }

  /**
   * SYNC-086: stop syncing, keep local data, pending items and `sessionExpected`, and record the loss
   * (`sessionLostUid` = the linked uid) so the gate stays closed, also after a reload (SYNC-009).
   */
  private async sessionLost(): Promise<void> {
    this.cancelTimer();
    this.generation++;
    this.uid = null;
    this.stopped = true;
    await this.updateLog((l) => {
      if (l.sessionExpected) l.sessionLostUid = l.uid;
    }, this.generation);
    this.deps.notify(MESSAGES.sessionLost, 'info');
    this.emit();
  }

  /**
   * Clears this device: every local store and the sync log (SYNC-091). The first-sign-in clear keeps only
   * `sessionExpected: true` (SYNC-048). Writes nothing to the cloud and creates no tombstones (SYNC-033).
   */
  private async clearDevice(sessionExpected = false): Promise<void> {
    this.cancelTimer();
    this.generation++;
    await this.deps.queue.run(async () => {
      await this.deps.local.clearAll();
      const fresh = emptySyncLog();
      if (sessionExpected) {
        fresh.sessionExpected = true;
        await this.deps.log.save(fresh);
      }
      this.lastLog = fresh;
    });
  }

  private endSession(): void {
    this.generation++;
    this.uid = null;
    this.accountChecked = false;
    this.offline = false;
    this.paused = false;
    this.problem = null;
    this.accountDenied = false;
    this.lastPullAt = null;
    this.deletionPending = false;
    this.firstSyncFailed = false;
    this.readOnlyAreas.clear();
  }

  // ---------- helpers ----------

  private async pull(
    uid: string,
    cursors: StoredSyncLog['cursors'] | null,
    withAccount: boolean,
  ): Promise<PullResult | null> {
    const gen = this.generation;
    try {
      this.syncing = true;
      this.emit();
      const r = await this.remote!.pull(uid, cursors, { withAccount });
      if (this.stale(gen)) return null;
      this.offline = false;
      this.paused = false;
      if (this.problem?.kind === 'read-denied') this.problem = null;
      return r;
    } catch (e) {
      if (!this.stale(gen)) await this.handleRemoteError(e);
      return null;
    } finally {
      this.syncing = false;
    }
  }

  private async handleRemoteError(e: unknown): Promise<void> {
    const code: RemoteErrorCode = e instanceof RemoteError ? e.code : 'unknown';
    if (code === 'offline') this.offline = true;
    else if (code === 'quota') this.paused = true;
    else if (code === 'unauthenticated') await this.sessionProblem();
    else if (code === 'permission-denied') await this.sessionProblem('rejected');
    else if (code === 'unconfirmed') this.schedulePush(PULL_BEFORE_PUSH_MS);
    else this.setProblem('write', MESSAGES.writeFailed);
    this.emit();
  }

  /**
   * Reads every local area and reconciles the log (SYNC-032, SYNC-033). Marks that can't be true are left out of the stored
   * records too, the log first (SYNC-189 (a), SYNC-190). Call inside the queue.
   */
  private async snapshot(): Promise<{ local: LocalSnapshot; log: StoredSyncLog }> {
    const read = async <T>(load: () => Promise<T | null>): Promise<T | null | 'unreadable'> => {
      try {
        return await load();
      } catch {
        return 'unreadable';
      }
    };
    const rawCollection = await read<StoredCollection>(() => this.deps.local.collection.load());
    const tags = await read<StoredTags>(() => this.deps.local.tags.load());
    const locks = await read<AnyStoredLocks>(() => this.deps.local.locks.loadRaw());
    const rawFolders = await read<StoredFolders>(() => this.deps.local.folders.load());
    const wishlist = await read<StoredWishlist>(() => this.deps.local.wishlist.load());
    const sharing = await read<StoredSharing>(() => this.deps.local.sharing.load());
    const rawDecks: UserDeck[] = await this.deps.local.decks.list();
    const unreadableDecks = await this.deps.local.decks.unreadableIds();
    let log = await this.loadLog();
    const before = log;
    let collection = rawCollection;
    if (rawCollection && rawCollection !== 'unreadable') ({ log, record: collection } = settleCollection(log, rawCollection));
    if (tags !== 'unreadable') log = reconcileTags(log, tags);
    if (locks !== 'unreadable') log = reconcileLocks(log, locks);
    let folders = rawFolders;
    if (rawFolders && rawFolders !== 'unreadable') ({ log, record: folders } = settleFolders(log, rawFolders));
    if (wishlist !== 'unreadable') log = reconcileWishlist(log, wishlist);
    if (sharing !== 'unreadable') log = reconcileSharing(log, sharing);
    const settled = settleDecks(reconcileDecks(log, rawDecks, unreadableDecks, this.deps.now()), rawDecks);
    const decks = settled.decks;
    log = settled.log;
    this.deckNames = new Map(decks.map((d) => [d.id, d.name]));
    if (log !== before) await this.saveLog(log);
    const write = (area: string) => !this.readOnlyAreas.has(area);
    if (collection && collection !== 'unreadable' && collection !== rawCollection && write('collection')) {
      await this.deps.local.collection.save(collection);
    }
    if (folders && folders !== 'unreadable' && folders !== rawFolders && write('folders')) await this.deps.local.folders.save(folders);
    for (const d of settled.cleaned) if (write(`deck:${d.id}`)) await this.deps.local.decks.put(d);
    const anyUnreadable =
      collection === 'unreadable' ||
      tags === 'unreadable' ||
      locks === 'unreadable' ||
      folders === 'unreadable' ||
      wishlist === 'unreadable' ||
      sharing === 'unreadable' ||
      unreadableDecks.length > 0;
    if (anyUnreadable) this.setProblem('unreadable', MESSAGES.unreadable);
    else if (this.problem?.kind === 'unreadable') this.problem = null;
    return { local: { collection, tags, locks, folders, wishlist, sharing, decks, unreadableDecks }, log };
  }

  /** Writes the merge result locally (exempt from stamping, SYNC-041) and its log. Call inside the queue. */
  private async applyMerge(r: MergeResult): Promise<void> {
    for (const d of r.decksPut) await this.deps.local.decks.put(d);
    for (const id of r.decksDelete) await this.deps.local.decks.delete(id);
    if (r.collection) await this.deps.local.collection.save(r.collection);
    if (r.tags) await this.deps.local.tags.save(r.tags);
    if (r.folders) await this.deps.local.folders.save(r.folders);
    if (r.wishlist) await this.deps.local.wishlist.save(r.wishlist);
    if (r.sharing) await this.deps.local.sharing.save(r.sharing);
    // v0.22: the merged record as it is (v3, or the v1 / v2 migration input), without the user-save orphan filter.
    if (r.locks) await this.deps.local.locks.putRaw(r.locks);
    await this.saveLog(r.log);
  }

  /**
   * SYNC-068 / SYNC-074 / COPY-065 (v0.22): after the merge, in the same queue job and pass, the repair runs on the
   * merged records; what it changed is saved and stamped as a user change (pending), so this pass's push carries it
   * (no extra pull, SYNC-127), and its notice joins the merge notices. Skipped before the copies migration (a v1 / v2
   * lock record), when an area is unreadable (SYNC-033, COPY-104) or shown read-only (SYNC-046).
   */
  private async repairMerged(r: MergeResult, now: Ms): Promise<void> {
    const notice = await this.runRepair(r, now);
    // SPEC-019 TRADE-107 (H-881): the locked decks a trade left short, unlocked by the merge, are named in the COPY-065
    // notice (or in a notice of their own when the repair had nothing to say).
    const lines = (r.rebaseUnlocked ?? []).map(rebaseUnlockedLine).filter((l) => !notice?.includes(l));
    const text = [notice, ...lines].filter((x): x is string => !!x).join(' ');
    if (text) r.notices.push(text);
  }

  /** The COPY-065 repair itself; returns its notice. */
  private async runRepair(r: MergeResult, now: Ms): Promise<string | null> {
    const hook = this.deps.repairAfterPull;
    if (!hook) return null;
    const readOnly = new Set([...this.readOnlyAreas, ...r.newerSchema]);
    if (['collection', 'tags', 'locks', 'folders'].some((a) => readOnly.has(a))) return null;
    let input: RepairInput;
    try {
      const locks = await this.deps.local.locks.loadRaw();
      if (locks && locks.schemaVersion !== 3) return null;
      if ((await this.deps.local.decks.unreadableIds()).length) return null;
      input = {
        collection: await this.deps.local.collection.load(),
        folders: await this.deps.local.folders.load(),
        decks: await this.deps.local.decks.list(),
        locks: (locks as StoredDeckLocks | null) ?? null,
      };
    } catch {
      return null;
    }
    const out = await hook(input);
    if (!out) return null;
    if ([...(out.decks ?? []), ...(out.relabels?.decks ?? [])].some((d) => readOnly.has(`deck:${d.id}`))) return null;
    let log = await this.loadLog();
    if (out.folders) {
      log = stampFolders(log, out.folders, now);
      await this.deps.local.folders.save(out.folders);
    }
    for (const d of out.decks ?? []) {
      const s = stampDeckSave(log, d, input.decks.find((x) => x.id === d.id) ?? null, now);
      log = s.log;
      await this.deps.local.decks.put(s.deck);
    }
    if (out.locks) {
      log = stampLocks(log, out.locks, now);
      await this.deps.local.locks.putRaw(out.locks);
    }
    await this.saveLog(log);
    if (out.relabels) {
      const stored = { folders: await this.deps.local.folders.load(), decks: await this.deps.local.decks.list() };
      const r = relabelRecords(log, stored, out.relabels);
      if (r) {
        await this.saveLog(r.log); // SYNC-189 (a): the log first
        if (r.folders) await this.deps.local.folders.save(r.folders);
        for (const d of r.decks) await this.deps.local.decks.put(d);
      }
    }
    return out.notice ?? null;
  }

  private afterMerge(r: MergeResult): void {
    for (const area of r.newerSchema) this.readOnlyAreas.add(area);
    if (r.invalid) this.setProblem('invalid', MESSAGES.invalid);
    // SYNC-072 notices and the one SHARE-091 / SYNC-074 lock-drop notice (H-665: built by the merge, H-148's single
    // notice for every unlocked deck).
    for (const n of r.notices) this.deps.notify(n, 'info');
    this.emit();
  }

  /** SYNC-063: compare the server time of this device's own writes with their client time. */
  private clockCheck(p: PullResult): void {
    const docs: [string, { syncedAt: Ms } | undefined][] = [
      ['collection', p.collection],
      ['tags', p.tags],
      ['locks', p.locks],
      ['folders', p.folders],
      ['wishlist', p.wishlist],
      ['sharing', p.sharing],
      ...Object.entries(p.decks).map(([id, d]) => [`deck:${id}`, d] as [string, { syncedAt: Ms }]),
    ];
    // H-084: every document this device wrote is checked and forgotten; one warning at most per pull.
    let warned = false;
    for (const [ref, doc] of docs) {
      const t = this.writeTimes.get(ref);
      if (!doc || t === undefined) continue;
      this.writeTimes.delete(ref);
      const offset = doc.syncedAt - t;
      if (!warned && Math.abs(offset) > CLOCK_WARN_MS) {
        warned = true;
        void this.updateLog((l) => {
          l.clockOffsetMs = offset;
        });
        this.deps.notify(
          clockWarning(Math.round(Math.abs(offset) / 60_000)),
          'info',
        );
      }
    }
  }

  private schedulePush(ms: number): void {
    if (!this.deps.setTimer) return;
    this.cancelPushTimer();
    this.pushTimer = this.deps.setTimer(() => {
      this.pushTimer = null;
      void this.flush();
    }, ms);
  }

  /** A deck deletion is pushed when its Undo window ends (SYNC-035), as a major action (SYNC-126 (a) 4). */
  private scheduleUndoWindow(): void {
    if (!this.deps.setTimer) return;
    const now = this.deps.now();
    const waits = Object.values(this.lastLog.deckTombstones)
      .filter((t) => t.pushAfter > now)
      .map((t) => t.pushAfter - now);
    if (this.undoTimer !== null) this.deps.clearTimer?.(this.undoTimer);
    this.undoTimer = null;
    if (!waits.length) return;
    this.undoTimer = this.deps.setTimer(() => {
      this.undoTimer = null;
      void this.undoWindowEnded();
    }, Math.min(...waits) + 50);
  }

  /** SYNC-126 (a) 4: an immediate sync only when a deletion whose window ended is still pending (an Undo cancelled it). */
  private async undoWindowEnded(): Promise<void> {
    const log = await this.loadLog();
    const now = this.deps.now();
    const due = Object.entries(log.deckTombstones).some(
      ([id, t]) => t.pushAfter > 0 && t.pushAfter <= now && log.pending.decks.includes(id),
    );
    if (due) this.majorAction();
    this.scheduleUndoWindow();
  }

  private cancelPushTimer(): void {
    if (this.pushTimer !== null) this.deps.clearTimer?.(this.pushTimer);
    this.pushTimer = null;
  }

  private cancelTimer(): void {
    this.cancelPushTimer();
    if (this.undoTimer !== null) this.deps.clearTimer?.(this.undoTimer);
    this.undoTimer = null;
  }

  private setProblem(kind: Problem, message: string): void {
    this.problem = { kind, message };
  }

  private running: Promise<void> = Promise.resolve();

  /** Resolves when the sync work started so far has finished (tests, sign-out dialog). */
  idle(): Promise<void> {
    return this.running;
  }

  private async guard(job: () => Promise<void>): Promise<void> {
    const run = this.deps.withTabLock ?? ((j) => j());
    this.busy++;
    const p = run(job).finally(() => {
      this.busy--;
      this.emit();
      // SYNC-126 (e): however many major actions came in meanwhile, exactly one more full pass.
      if (this.busy === 0 && this.followUp) {
        this.followUp = false;
        if (this.uid && !this.stopped) void this.majorSync();
      }
    });
    this.running = this.running.then(() => p).catch(() => undefined);
    await p;
  }

  private async ensureAdapters(): Promise<void> {
    if (this.auth && this.remote) return;
    const a = await this.deps.adapters();
    this.auth = a.auth;
    this.remote = a.remote;
  }

  private async loadLog(): Promise<StoredSyncLog> {
    const l = (await this.deps.log.load()) ?? emptySyncLog();
    this.lastLog = l;
    return l;
  }

  private async saveLog(l: StoredSyncLog): Promise<void> {
    await this.deps.log.save(l);
    this.lastLog = l;
  }

  /** `gen`: skip the write when that session generation has ended (checked inside the queue, after any clear). */
  private updateLog(fn: (l: StoredSyncLog) => void, gen?: number): Promise<void> {
    return this.deps.queue.run(async () => {
      if (gen !== undefined && this.stale(gen)) return;
      const l = cloneLog(await this.loadLog());
      fn(l);
      await this.saveLog(l);
    });
  }

  private stale(gen: number): boolean {
    return gen !== this.generation;
  }

  private emit(): void {
    this.deps.onStatus?.(this.status());
  }
}

/**
 * Whether a push now would carry anything: some pending item other than a deck deletion still inside its Undo window
 * (SYNC-035).
 */
function pushableNow(log: StoredSyncLog, now: Ms): boolean {
  const p = log.pending;
  const waiting = (id: string) => (log.deckTombstones[id]?.pushAfter ?? 0) > now;
  return (
    p.account ||
    !!log.lastSeenReleasePending ||
    !!p.collectionReplace ||
    p.cards.length > 0 ||
    p.tags.length > 0 ||
    p.assignments.length > 0 ||
    p.locks.length > 0 ||
    (p.folders?.length ?? 0) > 0 ||
    (p.placements?.length ?? 0) > 0 ||
    (p.wishlist?.length ?? 0) > 0 ||
    (p.sharing?.length ?? 0) > 0 ||
    !!p.copiesMigrated ||
    p.decks.some((id) => !waiting(id))
  );
}

const maxCursor = (a: Ms | null, b: Ms | null): Ms | null => (a === null ? b : b === null ? a : Math.max(a, b));

/** SYNC-053: a write is a create when this device has no record of the document existing in the cloud. */
function isCreate(log: StoredSyncLog, ref: string, plan: PushPlan): boolean {
  if (ref === 'account') return !!plan.changes.account?.create;
  return !log.cloudDocs.includes(ref);
}
