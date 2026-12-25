/**
 * The Firebase adapters of SPEC-010 (SYNC-130): `AuthService` over Firebase Auth (Google and email
 * link, SYNC-006) and `RemoteStore` over Cloud Firestore. This folder is the only place in `web/`
 * that imports `firebase` (V-011, H-072), and it is reached only through a dynamic `import()` from
 * `SyncService`, so the package is never in the initial bundle (SYNC-002).
 *
 * Inside the engine every timestamp is milliseconds; this file converts to and from `Timestamp` and
 * writes `syncedAt` as the server timestamp (SYNC-011).
 */
import { initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  deleteUser,
  updatePassword,
  indexedDBLocalPersistence,
  initializeAuth,
  isSignInWithEmailLink,
  reauthenticateWithPopup,
  reload,
  sendSignInLinkToEmail,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  DocumentData,
  FieldPath,
  Firestore,
  Timestamp,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  initializeFirestore,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import {
  CLAIM_USERNAME,
  FUNCTIONS_REGION,
  type ClaimUsernameReply,
  type ClaimUsernameRequest,
} from '@shared/username';
import { DELETE_SOCIAL_DATA } from '@shared/friends';
import { STAND_IN_DOC_PATH } from '@shared/stand-ins';
import { TCG_PRICE_DOC_PATH } from '@shared/tcg-prices';
import type { FriendsRemote } from '../../../shared/friends/friends';
import type { ProfileCard, ProfileCardsRemote } from '../../../shared/friends/profile-cards';
import { FirestoreFriendsRemote } from './friends-adapter';
// H-880 (SPEC-019): the trades port.
import type { TradesRemote } from '../../../shared/trades/trades';
import { FirestoreTradesRemote } from './trades-adapter';
import type {
  AccountCheck,
  AuthProviderId,
  AccountDoc,
  AuthProviderInfo,
  AuthService,
  CloudFolder,
  CloudLock,
  CloudTag,
  CloudWishlistEntry,
  CollectionDoc,
  DeckDoc,
  DeckDocLive,
  DeleteAllResult,
  FoldersDoc,
  LocksDoc,
  Ms,
  PullResult,
  PulledReceipt,
  PushChanges,
  PushOutcome,
  RemoteErrorCode,
  RemoteStore,
  SharingDoc,
  StoredSyncLog,
  TagsDoc,
  WishlistDoc,
} from '../../../shared/sync/sync-types';
import {
  PROVIDER_LABELS,
  RemoteError,
  enabledProviders,
  isFolderTombstone,
  isTagTombstone,
  isWishlistTombstone,
} from '../../../shared/sync/sync-types';
import { safeReturnPath } from '../../../shared/sync/return-path';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  /** Local development: talk to the Auth (9099), Firestore (8080) and Functions (5001) emulators. */
  useEmulators: boolean;
}

/** Email kept on this device between "send link" and opening it (Firebase's recommended flow). */
const EMAIL_KEY = 'rift.emailForSignIn';
/** A write not acknowledged within this time is reported as `'unconfirmed'` (it may still land; items stay pending until a pull confirms them, SYNC-080). */
const WRITE_TIMEOUT_MS = 20_000;
/** FRND-082 (b) (H-1892): the picker says "Couldn't load your cards." after this. */
const PROFILE_READ_TIMEOUT_MS = 10_000;
/** Firebase asks for a recent sign-in before deleting a user (SYNC-096 step 1). */
const RECENT_SIGN_IN_MS = 5 * 60_000;

export function createFirebaseAdapters(
  config: FirebaseWebConfig,
  providers: readonly AuthProviderId[],
): {
  auth: AuthService;
  remote: RemoteStore;
  friends: FriendsRemote;
  profileCards: ProfileCardsRemote;
  trades: TradesRemote;
  prices: PriceReader;
  standIns: PriceReader;
} {
  const app = initializeApp({
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    appId: config.appId,
  });
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  // No offline cache: correctness never depends on Firestore's own cache (SYNC-080).
  const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  // SYNC-168: the callables run in us-south1 (functions/src/config.ts REGION).
  const functions = getFunctions(app, FUNCTIONS_REGION);
  if (config.useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  }
  const callClaim = httpsCallable<ClaimUsernameRequest, ClaimUsernameReply>(functions, CLAIM_USERNAME, {
    timeout: WRITE_TIMEOUT_MS,
  });
  const claim: ClaimUsername = async (username) => {
    try {
      await callClaim({ username });
      return 'ok';
    } catch (e) {
      const err = e as { code?: unknown; details?: unknown };
      return claimErrorCode(typeof err.code === 'string' ? err.code : undefined, err.details);
    }
  };
  // SPEC-010 SYNC-173 step 2b (H-832): `deleteSocialData` after the documents and before the Auth user.
  const callDeleteSocial = httpsCallable<Record<string, never>, unknown>(functions, DELETE_SOCIAL_DATA, {
    timeout: WRITE_TIMEOUT_MS,
  });
  const deleteSocial: DeleteSocial = async () => {
    await callDeleteSocial({});
  };
  return {
    auth: new FirebaseAuthService(auth, providers),
    remote: new FirestoreRemoteStore(db, claim, deleteSocial),
    friends: new FirestoreFriendsRemote(db, functions),
    profileCards: new FirestoreProfileCardsRemote(db), // H-1892
    trades: new FirestoreTradesRemote(db, functions), // H-880
    // SPEC-021 PRICE-111, PRICE-112 (H-1513): one `get` of the public price document; null when it does not exist.
    prices: { read: async () => {
      const snap = await getDoc(doc(db, TCG_PRICE_DOC_PATH));
      return snap.exists() ? snap.data() : null;
    } },
    // SPEC-021 PRICE-143, PRICE-145 (H-1765): one `get` of the stand-in list (the rules want a signed-in user).
    standIns: { read: async () => {
      const snap = await getDoc(doc(db, STAND_IN_DOC_PATH));
      return snap.exists() ? snap.data() : null;
    } },
  };
}

/** SPEC-021 PRICE-112, PRICE-145: reads one document under `prices/`; null when there is none. Throws when the read fails. */
export interface PriceReader {
  read(): Promise<unknown>;
}

/**
 * SPEC-010 SYNC-192 (H-1892): the user's own `users/{uid}/profile/cards`, read and written directly (not a sync
 * document). Both throw a `RemoteError`; its code is `permission-denied` only when the rules refuse.
 */
export class FirestoreProfileCardsRemote implements ProfileCardsRemote {
  constructor(private readonly db: Firestore) {}

  async read(uid: string): Promise<unknown> {
    try {
      const snap = await withTimeout(getDocFromServer(this.ref(uid)), PROFILE_READ_TIMEOUT_MS);
      return snap.exists() ? snap.data() : null;
    } catch (e) {
      throw new RemoteError(remoteCode(e));
    }
  }

  /**
   * A transaction with one attempt, not `setDoc`: `setDoc` queues the write while the network is down and sends it later,
   * after the picker has already said that saving failed.
   */
  async write(uid: string, cards: readonly ProfileCard[]): Promise<void> {
    const data = { schemaVersion: 1, updatedAt: Timestamp.now(), syncedAt: serverTimestamp(), cards: [...cards] };
    try {
      await withTimeout(
        runTransaction(this.db, async (tx) => void tx.set(this.ref(uid), data), { maxAttempts: 1 }),
      );
    } catch (e) {
      throw new RemoteError(remoteCode(e));
    }
  }

  private ref(uid: string) {
    return doc(this.db, 'users', uid, 'profile', 'cards');
  }
}

/** SYNC-173 step 2b: one `deleteSocialData` call; throws on failure. */
export type DeleteSocial = () => Promise<void>;

/** SYNC-168: one `claimUsername` call; never throws. */
export type ClaimUsername = (username: string) => Promise<'ok' | 'name-taken' | RemoteErrorCode>;

/**
 * SYNC-168: a `claimUsername` failure as the engine's codes. `already-exists` (reason `name-taken`) is the one the
 * dialog shows inline; everything else is the SYNC-155 save failure (or offline). `code` is the Firebase
 * `FunctionsError.code` (`functions/<status>`).
 */
export function claimErrorCode(code: string | undefined, details: unknown): 'name-taken' | RemoteErrorCode {
  const reason = (details as { reason?: unknown } | null | undefined)?.reason;
  const status = (code ?? '').replace(/^functions\//, '');
  if (status === 'already-exists' || reason === 'name-taken') return 'name-taken';
  switch (status) {
    case 'unauthenticated':
      return 'unauthenticated';
    case 'permission-denied':
      return 'permission-denied';
    case 'failed-precondition':
      return 'not-found'; // no-account: the account document does not exist (SYNC-168 (b))
    case 'unavailable':
      return 'offline';
    case 'deadline-exceeded':
      return 'unconfirmed';
    case 'resource-exhausted':
      return 'quota';
    default:
      return 'unknown';
  }
}

/** Without the Functions SDK (rules tests): every claim fails as unknown. */
const noClaim: ClaimUsername = async () => 'unknown';

// ---------------- Auth ----------------

/** Firebase error code (duck-typed: every Firebase error has a string `code`). */
const code = (e: unknown): string =>
  typeof e === 'object' && e !== null && typeof (e as { code?: unknown }).code === 'string' ? (e as { code: string }).code : '';

/** SYNC-097 mapping of a Firebase Auth error code from `checkAccount()` (see the verified codes there). */
export function mapAccountError(c: string): AccountCheck {
  if (c === 'auth/invalid-refresh-token' || c === 'auth/user-not-found') return 'deleted';
  if (c === 'auth/network-request-failed') return 'offline';
  return 'signed-out';
}

export class FirebaseAuthService implements AuthService {
  /** `enabled`: the configured providers (SYNC-006); a provider not listed is never offered or used. */
  constructor(
    private readonly auth: Auth,
    private readonly enabled: readonly AuthProviderId[] = ['email-link'],
  ) {}

  private isEnabled(id: AuthProviderId): boolean {
    return this.enabled.includes(id);
  }

  currentUid(): string | null {
    return this.auth.currentUser?.uid ?? null;
  }

  /** SYNC-003 (H-141): read from Auth each time; never copied anywhere (SYNC-100). */
  currentEmail(): string | null {
    return this.auth.currentUser?.email ?? null;
  }

  async restore(): Promise<string | null> {
    await this.auth.authStateReady();
    return this.currentUid();
  }

  providers(): AuthProviderInfo[] {
    return enabledProviders(this.enabled);
  }

  async signIn(providerId: string, email?: string): Promise<{ uid: string } | 'cancelled'> {
    if (!(providerId in PROVIDER_LABELS) || !this.isEnabled(providerId as AuthProviderId)) {
      // SYNC-006: a provider that is not enabled never opens a popup or calls Firebase.
      throw new Error(`Sign-in provider ${providerId} is not enabled`);
    }
    if (providerId === 'google') {
      try {
        const r = await signInWithPopup(this.auth, new GoogleAuthProvider());
        return { uid: r.user.uid };
      } catch (e) {
        if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(code(e))) {
          return 'cancelled';
        }
        throw e;
      }
    }
    if (providerId === 'email-link') {
      const link = location.href;
      if (!isSignInWithEmailLink(this.auth, link)) return 'cancelled';
      const address = email ?? localStorage.getItem(EMAIL_KEY);
      if (!address) return 'cancelled';
      const r = await signInWithEmailLink(this.auth, address, link);
      localStorage.removeItem(EMAIL_KEY);
      // H-145: the URL is cleaned by `SyncService` through the Router (Brief decision 6), not here.
      return { uid: r.user.uid };
    }
    throw new Error(`Unknown sign-in provider ${providerId}`);
  }

  /**
   * SYNC-006 / H-145: the continue URL is this origin plus the start page's app path and query, checked again
   * here (`safeReturnPath`), so it can only point into this app. Firebase appends its own parameters to that
   * query (verified on the Auth emulator, see API Contracts).
   */
  async sendEmailLink(email: string, returnTo = '/'): Promise<void> {
    const url = `${location.origin}${safeReturnPath(returnTo, location.origin)}`;
    await sendSignInLinkToEmail(this.auth, email, { url, handleCodeInApp: true });
    localStorage.setItem(EMAIL_KEY, email);
  }

  /**
   * SYNC-177 / SYNC-178 (v0.37): email + password. A provider that is not enabled never calls Firebase (SYNC-006).
   * Errors are rethrown as they are; the dialog maps their codes (SYNC-179).
   */
  async signInWithPassword(email: string, password: string, create: boolean): Promise<{ uid: string }> {
    if (!this.isEnabled('password')) throw new Error('Sign-in provider password is not enabled');
    const r = create
      ? await createUserWithEmailAndPassword(this.auth, email, password)
      : await signInWithEmailAndPassword(this.auth, email, password);
    return { uid: r.user.uid };
  }

  /** SYNC-180 / SYNC-181 (v0.37): Firebase sends its reset email; its link opens Firebase's own password page. */
  async sendPasswordReset(email: string): Promise<void> {
    if (!this.isEnabled('password')) throw new Error('Sign-in provider password is not enabled');
    await sendPasswordResetEmail(this.auth, email);
  }

  /**
   * SYNC-184 (v0.38): one Identity Toolkit `accounts:lookup` with the user's ID token, the call the SDK itself makes on
   * `reload()`, read here because the SDK does not expose `passwordUpdatedAt`. Over HTTPS to Google in production; on
   * the Auth emulator when it is connected. The reply is read and dropped, never stored (SYNC-184 (f)).
   */
  async hasPassword(): Promise<boolean | null> {
    const user = this.auth.currentUser;
    if (!user) return null;
    try {
      const idToken = await user.getIdToken();
      const emu = this.auth.emulatorConfig;
      const base = emu ? `${emu.protocol}://${emu.host}${emu.port ? `:${emu.port}` : ''}/identitytoolkit.googleapis.com` : 'https://identitytoolkit.googleapis.com';
      const res = await fetch(`${base}/v1/accounts:lookup?key=${encodeURIComponent(this.auth.app.options.apiKey ?? '')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { users?: { passwordUpdatedAt?: unknown }[] };
      const info = body.users?.[0];
      return info ? info.passwordUpdatedAt !== undefined : null;
    } catch {
      return null;
    }
  }

  /** SYNC-185 (v0.38): `updatePassword` sends the password to Firebase Auth only (SYNC-186). */
  async setPassword(password: string): Promise<'ok' | 'needs-recent-sign-in'> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Not signed in');
    try {
      await updatePassword(user, password);
      return 'ok';
    } catch (e) {
      if (code(e) === 'auth/requires-recent-login') return 'needs-recent-sign-in';
      throw e;
    }
  }

  isEmailLinkReturn(): boolean {
    return isSignInWithEmailLink(this.auth, location.href);
  }

  /** True when the email for a returning link is not stored on this device (opened elsewhere). */
  emailLinkNeedsAddress(): boolean {
    return localStorage.getItem(EMAIL_KEY) === null;
  }

  async signOut(): Promise<void> {
    await signOut(this.auth);
  }

  needsRecentSignIn(): boolean {
    const last = this.auth.currentUser?.metadata.lastSignInTime;
    return !last || Date.now() - Date.parse(last) > RECENT_SIGN_IN_MS;
  }

  /**
   * SYNC-095 / SYNC-096 step 1 (H-143): a Google popup re-authentication is possible only while Google is an
   * enabled provider (SYNC-006) and the signed-in user has a Google identity. False = a fresh sign-in is needed.
   */
  canReauthenticate(): boolean {
    const user = this.auth.currentUser;
    return !!user && this.isEnabled('google') && user.providerData.some((p) => p.providerId === 'google.com');
  }

  /**
   * SYNC-096 step 1. Google re-authenticates in a popup, only when `canReauthenticate()`. Otherwise (email
   * link) the user cannot re-authenticate inside this dialog (it needs a new link): 'needs-sign-in', and the
   * UI asks them to sign in again first.
   */
  async reauthenticate(): Promise<'ok' | 'cancelled' | 'needs-sign-in'> {
    const user = this.auth.currentUser;
    if (!user || !this.canReauthenticate()) return 'needs-sign-in';
    try {
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
      return 'ok';
    } catch {
      return 'cancelled';
    }
  }

  /**
   * SYNC-097. Verified against the Auth emulator (firebase-tools 15.37.0, emulator auth, firebase JS
   * 13.4.0; test `web/rules-tests/auth.test.ts`, 2026-11-23):
   * - deleted user: `reload()` fails with `auth/user-token-expired` (NOT `auth/user-not-found`), and a
   *   forced token refresh `getIdToken(true)` fails with `auth/invalid-refresh-token`;
   * - revoked tokens (validSince moved): `reload()` fails with `auth/user-token-expired`, the forced
   *   refresh still succeeds in the emulator;
   * - disabled user: both fail with `auth/user-disabled`.
   * So `reload()` alone cannot tell deleted from revoked. The forced refresh runs first: a refresh token
   * the server rejects as invalid or whose user is not found means `deleted`. Production uses
   * `USER_NOT_FOUND` for a deleted user on the token endpoint (mapped by the SDK to `auth/user-not-found`):
   * both codes map to `deleted`; production behaviour itself stays `unverified`. Everything unclear is
   * `signed-out` (data kept). Note: the SDK signs the user out on these errors.
   */
  async checkAccount(): Promise<AccountCheck> {
    const user = this.auth.currentUser;
    if (!user) return 'signed-out';
    try {
      await user.getIdToken(true);
      await reload(user);
      return 'ok';
    } catch (e) {
      return mapAccountError(code(e));
    }
  }

  async deleteUser(): Promise<'ok' | 'needs-recent-sign-in'> {
    const user = this.auth.currentUser;
    if (!user) return 'ok';
    try {
      await deleteUser(user);
      return 'ok';
    } catch (e) {
      if (code(e) === 'auth/requires-recent-login') return 'needs-recent-sign-in';
      throw e;
    }
  }
}

// ---------------- Firestore ----------------

/** ms (with sub-ms fraction kept for cursors) ↔ Timestamp. */
export const toTs = (ms: Ms): Timestamp => {
  const seconds = Math.floor(ms / 1000);
  const nanos = Math.round((ms - seconds * 1000) * 1e3) * 1e3; // microsecond precision, like Firestore
  return new Timestamp(seconds, Math.min(nanos, 999_999_000));
};
export const fromTs = (t: unknown): Ms => (t instanceof Timestamp ? t.seconds * 1000 + t.nanoseconds / 1e6 : (t as Ms));

export function remoteCode(e: unknown): RemoteErrorCode {
  if (e instanceof RemoteError) return e.code;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  const c = code(e);
  if (c === 'unavailable' || c === 'deadline-exceeded') return 'offline';
  if (c === 'resource-exhausted') return 'quota';
  if (c === 'permission-denied') return 'permission-denied';
  if (c === 'not-found') return 'not-found';
  if (c === 'unauthenticated') return 'unauthenticated';
  if (c === 'invalid-argument' && /size|too large|exceeds/i.test((e as Error).message)) return 'too-large';
  return 'unknown';
}

/**
 * SYNC-096 step 2: runs `count` deletes in order and stops at the first failure. `removedAny` is true
 * when an earlier delete of this attempt succeeded, or when the failing one timed out (`'unconfirmed'`)
 * and so may still land.
 */
export async function deleteInOrder(count: number, del: (i: number) => Promise<void>): Promise<DeleteAllResult> {
  for (let i = 0; i < count; i++) {
    try {
      await del(i);
    } catch (e) {
      const mayHaveLanded = e instanceof RemoteError && e.code === 'unconfirmed';
      return { remaining: count - i, removedAny: i > 0 || mayHaveLanded };
    }
  }
  return 'ok';
}

/**
 * A write not acknowledged in time is `unconfirmed`, not failed: the SDK keeps it queued and may still
 * commit it, so the engine keeps its items pending and lets the next pull confirm them (SYNC-080).
 * The timer is cleared when the write settles.
 */
export function withTimeout<T>(p: Promise<T>, ms = WRITE_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RemoteError('unconfirmed')), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

function readMeta(d: DocumentData) {
  return { schemaVersion: d['schemaVersion'] as number, updatedAt: fromTs(d['updatedAt']), syncedAt: fromTs(d['syncedAt']) };
}

function readTag(v: DocumentData): CloudTag {
  if (v['deleted'] === true) return { deleted: true, updatedAt: fromTs(v['updatedAt']) };
  return {
    label: v['label'],
    key: v['key'],
    colour: v['colour'],
    excludeFromDecks: v['excludeFromDecks'],
    createdAt: fromTs(v['createdAt']),
    updatedAt: fromTs(v['updatedAt']),
  };
}

function writeTag(t: CloudTag): DocumentData {
  if (isTagTombstone(t)) return { deleted: true, updatedAt: toTs(t.updatedAt) };
  return { ...t, createdAt: toTs(t.createdAt), updatedAt: toTs(t.updatedAt) };
}

const readLock = (v: DocumentData): CloudLock => ({
  lockedAt: v['lockedAt'] === null ? null : fromTs(v['lockedAt']),
  updatedAt: fromTs(v['updatedAt']),
});
const writeLock = (l: CloudLock): DocumentData => ({
  lockedAt: l.lockedAt === null ? null : toTs(l.lockedAt),
  updatedAt: toTs(l.updatedAt),
});

/** SYNC-020: a folder of `state/folders` (`createdAt` / `updatedAt` are timestamps; a tombstone is `{ deleted, updatedAt }`). */
function readFolder(v: DocumentData): CloudFolder {
  if (v['deleted'] === true) return { deleted: true, updatedAt: fromTs(v['updatedAt']) };
  return {
    name: v['name'],
    icon: v['icon'],
    useForDecks: v['useForDecks'],
    createdAt: fromTs(v['createdAt']),
    updatedAt: fromTs(v['updatedAt']),
  };
}

function writeFolder(f: CloudFolder): DocumentData {
  if (isFolderTombstone(f)) return { deleted: true, updatedAt: toTs(f.updatedAt) };
  return { ...f, createdAt: toTs(f.createdAt), updatedAt: toTs(f.updatedAt) };
}

/** SYNC-021 (v0.23): an entry of `state/wishlist` (`createdAt` / `updatedAt` are timestamps; tombstone `{ deleted, updatedAt }`). */
function readWishlistEntry(v: DocumentData): CloudWishlistEntry {
  if (v['deleted'] === true) return { deleted: true, updatedAt: fromTs(v['updatedAt']) };
  return {
    cardKey: v['cardKey'],
    printingId: v['printingId'],
    anyPrinting: v['anyPrinting'],
    want: v['want'],
    fromDecks: v['fromDecks'] ?? {},
    createdAt: fromTs(v['createdAt']),
    updatedAt: fromTs(v['updatedAt']),
  };
}

function writeWishlistEntry(e: CloudWishlistEntry): DocumentData {
  if (isWishlistTombstone(e)) return { deleted: true, updatedAt: toTs(e.updatedAt) };
  return { ...e, createdAt: toTs(e.createdAt), updatedAt: toTs(e.updatedAt) };
}

function readDeck(d: DocumentData): DeckDoc {
  const meta = readMeta(d);
  const createdAt = fromTs(d['createdAt']);
  if (d['deletedAt'] !== null && d['deletedAt'] !== undefined) {
    return { ...meta, createdAt, deletedAt: fromTs(d['deletedAt']) };
  }
  const live = { ...(d as DeckDoc), ...meta, createdAt, deletedAt: null } as DeckDocLive;
  if (d['cardsEditedAt'] !== undefined && d['cardsEditedAt'] !== null) live.cardsEditedAt = fromTs(d['cardsEditedAt']);
  // SYNC-018 (a) v0.22: `copies` is a plain map; its change time is a timestamp.
  if (d['copiesUpdatedAt'] !== undefined && d['copiesUpdatedAt'] !== null) live.copiesUpdatedAt = fromTs(d['copiesUpdatedAt']);
  return live;
}

function writeDeck(d: DeckDoc): DocumentData {
  const out: DocumentData = { ...d, createdAt: toTs(d.createdAt), updatedAt: toTs(d.updatedAt), syncedAt: serverTimestamp() };
  out['deletedAt'] = d.deletedAt === null ? null : toTs(d.deletedAt);
  if (d.deletedAt === null && d.cardsEditedAt !== undefined) out['cardsEditedAt'] = toTs(d.cardsEditedAt); // SYNC-018 (a)
  if (d.deletedAt === null && d.copiesUpdatedAt !== undefined) out['copiesUpdatedAt'] = toTs(d.copiesUpdatedAt); // SYNC-018 (a) v0.22
  return out;
}

/**
 * H-881 (SPEC-019 TRADE-104 / TRADE-105): a trade receipt as the merge needs it (times in ms). The display fields stay
 * in Firestore; the merge checks the shape (`validReceipt`).
 */
export function readReceipt(id: string, d: DocumentData): PulledReceipt {
  return {
    tradeId: typeof d['tradeId'] === 'string' ? d['tradeId'] : id,
    stamp: d['stamp'],
    syncedAt: fromTs(d['syncedAt']),
    docs: Array.isArray(d['docs']) ? d['docs'] : [],
    deltas: d['deltas'],
  };
}

/**
 * SYNC-010: the state documents (v0.22: `folders`; v0.23: `wishlist`; H-833: `sharing`, SYNC-172), in SYNC-096 deletion
 * order after the account and the decks.
 */
export const STATE_DOCS = ['collection', 'tags', 'locks', 'folders', 'wishlist', 'sharing'] as const;

export class FirestoreRemoteStore implements RemoteStore {
  constructor(
    private readonly db: Firestore,
    private readonly claim: ClaimUsername = noClaim,
    /** SYNC-173 step 2b (H-832). Without the Functions SDK (rules tests) there is nothing to call. */
    private readonly deleteSocial: DeleteSocial = async () => undefined,
  ) {}

  async getAccount(uid: string): Promise<AccountDoc | null> {
    try {
      const snap = await getDoc(doc(this.db, 'users', uid));
      if (!snap.exists()) return null;
      const d = snap.data();
      const account: AccountDoc = { ...readMeta(d), createdAt: fromTs(d['createdAt']), lastClientVersion: d['lastClientVersion'] };
      // SYNC-156: the optional username; anything that isn't a string is treated as no name.
      if (typeof d['username'] === 'string') account.username = d['username'];
      // SYNC-170 (g): the name the migration released (opens "Choose a new username" while there is no username).
      if (typeof d['usernameReleased'] === 'string') account.usernameReleased = d['usernameReleased'];
      // SYNC-187 (b) (H-1513): only `false` turns prices off; anything else is on.
      if (d['showPrices'] === false) account.showPrices = false;
      // SYNC-188 (v0.39): the What's new release; anything that isn't a string is treated as missing.
      if (typeof d['lastSeenRelease'] === 'string') account.lastSeenRelease = d['lastSeenRelease'];
      return account;
    } catch (e) {
      throw new RemoteError(remoteCode(e));
    }
  }

  /** SYNC-187 (b) (H-1513): `users/{uid}.showPrices` with an `update()` (never `set()`, SYNC-012). Never throws. */
  async setShowPrices(uid: string, on: boolean): Promise<'ok' | RemoteErrorCode> {
    try {
      await updateDoc(doc(this.db, 'users', uid), { showPrices: on, updatedAt: Timestamp.now(), syncedAt: serverTimestamp() });
      return 'ok';
    } catch (e) {
      return remoteCode(e);
    }
  }

  /**
   * SYNC-155 / SYNC-168 (v0.27): one call of the `claimUsername` callable, which writes `username` on users/{uid} in a
   * transaction with its `usernames/{key}` claim (clients can no longer write the field, SYNC-171). `uid` is the
   * caller's, checked by the function from the token. Never throws.
   */
  async setUsername(_uid: string, username: string): Promise<'ok' | 'name-taken' | RemoteErrorCode> {
    return this.claim(username);
  }

  /** SYNC-040 / SYNC-116: the two cursor queries (no cursor = full read), plus the account get. */
  async pull(uid: string, cursors: StoredSyncLog['cursors'] | null, opts: { withAccount?: boolean } = {}): Promise<PullResult> {
    try {
      const result: PullResult = { decks: {}, cursors: { state: cursors?.state ?? 0, decks: cursors?.decks ?? 0 } };
      if (opts.withAccount || cursors === null) result.account = await this.getAccount(uid);
      const stateCol = collection(this.db, 'users', uid, 'state');
      const deckCol = collection(this.db, 'users', uid, 'decks');
      const [state, decks] = await Promise.all([
        getDocs(cursors?.state != null ? query(stateCol, where('syncedAt', '>', toTs(cursors.state))) : stateCol),
        getDocs(cursors?.decks != null ? query(deckCol, where('syncedAt', '>', toTs(cursors.decks))) : deckCol),
      ]);
      for (const s of state.docs) {
        const d = s.data();
        const meta = readMeta(d);
        result.cursors.state = Math.max(result.cursors.state ?? 0, meta.syncedAt);
        if (s.id === 'collection') {
          result.collection = { ...meta, catalogVersion: d['catalogVersion'], cards: d['cards'] ?? {} } as CollectionDoc;
        } else if (s.id === 'tags') {
          const tags: TagsDoc['tags'] = {};
          for (const [k, v] of Object.entries((d['tags'] ?? {}) as Record<string, DocumentData>)) tags[k] = readTag(v);
          result.tags = { ...meta, tags, assignments: d['assignments'] ?? {} };
        } else if (s.id === 'locks') {
          const locks: LocksDoc['locks'] = {};
          for (const [k, v] of Object.entries((d['locks'] ?? {}) as Record<string, DocumentData>)) locks[k] = readLock(v);
          result.locks = { ...meta, locks };
        } else if (s.id === 'folders') {
          // SYNC-020 (v0.22): placements `{ c, t }` are plain values (t in ms); folders carry timestamps.
          const folders: FoldersDoc['folders'] = {};
          for (const [k, v] of Object.entries((d['folders'] ?? {}) as Record<string, DocumentData>)) folders[k] = readFolder(v);
          const migrated = d['copiesMigratedAt'];
          result.folders = {
            ...meta,
            folders,
            placements: d['placements'] ?? {},
            copiesMigratedAt: migrated === null || migrated === undefined ? null : fromTs(migrated),
          };
        } else if (s.id === 'wishlist') {
          // SYNC-021 (v0.23): entries carry timestamps; `fromDecks` is a plain map.
          const entries: WishlistDoc['entries'] = {};
          for (const [k, v] of Object.entries((d['entries'] ?? {}) as Record<string, DocumentData>)) entries[k] = readWishlistEntry(v);
          result.wishlist = { ...meta, entries };
        } else if (s.id === 'sharing') {
          // SYNC-172 (H-833): the three maps hold plain `{ h, t }` values (t in ms).
          const map = (v: unknown) => (v && typeof v === 'object' ? (v as SharingDoc['hiddenDecks']) : {});
          result.sharing = {
            ...meta,
            hiddenDecks: map(d['hiddenDecks']),
            hiddenFolders: map(d['hiddenFolders']),
            hiddenCards: map(d['hiddenCards']),
          };
        }
      }
      for (const s of decks.docs) {
        const deck = readDeck(s.data());
        result.decks[s.id] = deck;
        result.cursors.decks = Math.max(result.cursors.decks ?? 0, deck.syncedAt);
      }
      // ---- H-881 (SPEC-019 TRADE-105): the receipts query, only after the state and deck queries returned, and only
      // when they returned a document (no trade wrote since the cursors otherwise). A full read reads every receipt.
      if (cursors === null || state.docs.length || decks.docs.length) {
        const since = cursors === null ? null : (cursors.receipts ?? null);
        const receiptCol = collection(this.db, 'users', uid, 'tradeReceipts');
        const receipts = await getDocs(since !== null ? query(receiptCol, where('syncedAt', '>', toTs(since))) : receiptCol);
        result.receipts = [];
        result.cursors.receipts = since ?? 0;
        for (const s of receipts.docs) {
          const r = readReceipt(s.id, s.data());
          result.receipts.push(r);
          result.cursors.receipts = Math.max(result.cursors.receipts ?? 0, r.syncedAt);
        }
      }
      // ---- end H-881 ----
      return result;
    } catch (e) {
      throw new RemoteError(remoteCode(e));
    }
  }

  async push(uid: string, ch: PushChanges): Promise<PushOutcome> {
    const ops = this.ops(uid, ch);
    const outcome: PushOutcome = {};
    // One write per document, in order (no batches since H-077, SYNC-050): an account creation goes
    // first, so a later create in the same push already sees it through existsAfter() (SYNC-113).
    for (const op of ops) {
      try {
        await withTimeout(op.run());
        outcome[op.ref] = 'ok';
      } catch (e) {
        outcome[op.ref] = remoteCode(e);
      }
    }
    return outcome;
  }

  /**
   * SYNC-096 step 2: the account document first, then every deck (tombstones included), then the state documents.
   * Never `profile/cards`: `deleteSocialData` removes it, and the rules refuse a delete from here (SYNC-192 (e)).
   */
  async deleteAll(uid: string): Promise<DeleteAllResult> {
    const paths: string[][] = [['users', uid]];
    try {
      const decks = await getDocs(collection(this.db, 'users', uid, 'decks'));
      for (const d of decks.docs) paths.push(['users', uid, 'decks', d.id]);
    } catch {
      return { remaining: STATE_DOCS.length + 1, removedAny: false }; // the list is read before the first delete: nothing removed
    }
    for (const s of STATE_DOCS) paths.push(['users', uid, 'state', s]);
    const docs = await deleteInOrder(paths.length, (i) => {
      const [first, ...rest] = paths[i];
      return withTimeout(deleteDoc(doc(this.db, first, ...rest)));
    });
    if (docs !== 'ok') return docs;
    // SYNC-173 step 2b (H-832): friend edges on both sides, requests, the username claim. A failure leaves the
    // deletion unfinished (the documents are gone, so removedAny); Try deleting again reruns step 2 (nothing left,
    // no error) and then this call, which is idempotent.
    try {
      await withTimeout(this.deleteSocial());
    } catch {
      return { remaining: 1, removedAny: true };
    }
    return 'ok';
  }

  /** One operation per document, in push order: decks before locks (SYNC-076). */
  private ops(uid: string, ch: PushChanges): { ref: string; run: () => Promise<void> }[] {
    const ops: { ref: string; run: () => Promise<void> }[] = [];
    const meta = (updatedAt: Ms) => ({ schemaVersion: 1, updatedAt: toTs(updatedAt), syncedAt: serverTimestamp() });
    const set = (ref: string, path: string[], data: DocumentData) => {
      const r = doc(this.db, path[0], ...path.slice(1));
      ops.push({ ref, run: () => setDoc(r, data) });
    };
    const update = (ref: string, path: string[], pairs: unknown[]) => {
      const r = doc(this.db, path[0], ...path.slice(1));
      const [field, value, ...more] = pairs as [FieldPath, unknown, ...unknown[]];
      ops.push({ ref, run: () => updateDoc(r, field, value, ...more) });
    };
    const mapWrite = (
      ref: string,
      name: string,
      replace: boolean,
      top: DocumentData,
      maps: [string, Record<string, DocumentData>, string[]][],
    ) => {
      const path = ['users', uid, 'state', name];
      if (replace) {
        const data: DocumentData = { ...top };
        for (const [field, values] of maps) data[field] = values;
        set(ref, path, data);
        return;
      }
      // SYNC-014: one FieldPath per item (never a dotted string: keys contain spaces and commas).
      const pairs: unknown[] = [];
      for (const [k, v] of Object.entries(top)) pairs.push(new FieldPath(k), v);
      for (const [field, values, purge] of maps) {
        for (const [k, v] of Object.entries(values)) pairs.push(new FieldPath(field, k), v);
        for (const k of purge) pairs.push(new FieldPath(field, k), deleteField());
      }
      update(ref, path, pairs);
    };

    if (ch.account?.create) {
      set('account', ['users', uid], {
        ...meta(ch.account.updatedAt),
        createdAt: toTs(ch.account.createdAt),
        lastClientVersion: ch.account.lastClientVersion ?? '',
        // SYNC-188 (c): in the create, so a new account sees no What's new for the release it joined in.
        ...(ch.account.lastSeenRelease !== undefined ? { lastSeenRelease: ch.account.lastSeenRelease } : {}),
      });
    }
    for (const [id, d] of Object.entries(ch.decks ?? {})) set(`deck:${id}`, ['users', uid, 'decks', id], writeDeck(d));
    for (const id of ch.hardDelete ?? []) {
      const r = doc(this.db, 'users', uid, 'decks', id);
      ops.push({ ref: `delete:${id}`, run: () => deleteDoc(r) });
    }
    if (ch.collection) {
      const c = ch.collection;
      mapWrite('collection', 'collection', c.replace, { ...meta(c.updatedAt), catalogVersion: c.catalogVersion }, [
        ['cards', c.cards, c.purge],
      ]);
    }
    if (ch.tags) {
      const t = ch.tags;
      const tags = Object.fromEntries(Object.entries(t.tags).map(([k, v]) => [k, writeTag(v)]));
      mapWrite('tags', 'tags', t.replace, meta(t.updatedAt), [
        ['tags', tags, t.purgeTags],
        ['assignments', t.assignments as Record<string, DocumentData>, t.purgeAssignments],
      ]);
    }
    if (ch.locks) {
      const l = ch.locks;
      const locks = Object.fromEntries(Object.entries(l.locks).map(([k, v]) => [k, writeLock(v)]));
      mapWrite('locks', 'locks', l.replace, meta(l.updatedAt), [['locks', locks, l.purge]]);
    }
    if (ch.folders) {
      // SYNC-020: one FieldPath per changed folder or placement; a folder delete is one update() with its placements.
      const f = ch.folders;
      const folders = Object.fromEntries(Object.entries(f.folders).map(([k, v]) => [k, writeFolder(v)]));
      const top: DocumentData = meta(f.updatedAt);
      // copiesMigratedAt is never unset (COPY-090): an update() leaves it alone unless set here; a set() writes null.
      if (f.copiesMigratedAt !== undefined) top['copiesMigratedAt'] = toTs(f.copiesMigratedAt);
      else if (f.replace) top['copiesMigratedAt'] = null;
      mapWrite('folders', 'folders', f.replace, top, [
        ['folders', folders, f.purgeFolders],
        ['placements', f.placements as Record<string, DocumentData>, f.purgePlacements],
      ]);
    }
    if (ch.wishlist) {
      // SYNC-021: one FieldPath per changed entry; each entry value is replaced whole (never a deep merge).
      const w = ch.wishlist;
      const entries = Object.fromEntries(Object.entries(w.entries).map(([k, v]) => [k, writeWishlistEntry(v)]));
      mapWrite('wishlist', 'wishlist', w.replace, meta(w.updatedAt), [['entries', entries, w.purge]]);
    }
    if (ch.sharing) {
      // SYNC-172 (H-833): one FieldPath per changed hide setting (card names hold spaces and apostrophes, SYNC-014).
      const s = ch.sharing;
      mapWrite('sharing', 'sharing', s.replace, meta(s.updatedAt), [
        ['hiddenDecks', s.hiddenDecks as Record<string, DocumentData>, s.purgeDecks],
        ['hiddenFolders', s.hiddenFolders as Record<string, DocumentData>, s.purgeFolders],
        ['hiddenCards', s.hiddenCards as Record<string, DocumentData>, s.purgeCards],
      ]);
    }
    if (ch.account && !ch.account.create) {
      // SYNC-012: updated with update(), never set(). SYNC-188 (d): only the fields this update carries.
      const pairs: unknown[] = [new FieldPath('updatedAt'), toTs(ch.account.updatedAt), new FieldPath('syncedAt'), serverTimestamp()];
      if (ch.account.lastClientVersion !== undefined) pairs.push(new FieldPath('lastClientVersion'), ch.account.lastClientVersion);
      if (ch.account.lastSeenRelease !== undefined) pairs.push(new FieldPath('lastSeenRelease'), ch.account.lastSeenRelease);
      update('account', ['users', uid], pairs);
    }
    return ops;
  }
}
