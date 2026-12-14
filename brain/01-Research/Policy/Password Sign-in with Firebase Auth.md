---
tags: [research, accounts, auth]
area: accounts
status: verified
as_of: 2026-12-13
sources:
  - url: https://firebase.google.com/docs/auth/web/password-auth
    tier: official
  - url: https://firebase.google.com/docs/auth/web/email-link-auth
    tier: official
  - url: https://firebase.google.com/docs/auth/web/account-linking
    tier: official
  - url: https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection
    tier: official
  - url: https://docs.cloud.google.com/identity-platform/docs/password-policy
    tier: official
  - url: https://firebase.google.com/docs/auth/limits
    tier: official
  - url: https://firebase.google.com/docs/app-check/enable-enforcement?platform=web
    tier: official
  - url: https://firebase.google.com/docs/reference/rest/auth
    tier: official
  - url: https://groups.google.com/g/firebase-talk/c/zoWk_MlfK_Q
    tier: forum
  - url: https://firebase.google.com/docs/auth/admin/create-custom-tokens
    tier: official
  - url: https://firebase.google.com/docs/auth/web/manage-users
    tier: official
  - url: https://firebase.google.com/docs/auth/admin/import-users
    tier: official
  - url: https://firebase.google.com/docs/hosting
    tier: official
  - url: https://firebase.google.com/docs/auth/admin/manage-users
    tier: official
---
# Password Sign-in with Firebase Auth

## Summary
Firebase Auth's **Email/Password** provider signs in with an email address and a password; it has **no username
login**. Email link sign-in is a mode *of that same provider*, so an existing email-link account and a password
for the same address are one Firebase user. A username login needs either a server step that turns a username into
a sign-in (a callable that checks the password and returns a custom token) or a made-up email per username (no
inbox, so no password reset by email). For [[Accounts and Sync]]: usernames are already unique and indexed
server-side (`usernames/{key}` → uid, clients can't read it), which makes the server-side lookup possible without
showing anyone's email. Options and the recommendation: [[ADR-0015 Password Sign-in]].

## Facts
| # | Fact | Source | As of |
|---|---|---|---|
| 1 | The web SDK offers `createUserWithEmailAndPassword`, `signInWithEmailAndPassword`, `sendPasswordResetEmail`, `updatePassword`. The provider is turned on in the console under Authentication → Sign-in method → Email/Password. | Firebase docs, password-auth (web) | 2026-12-13 |
| 2 | Email link sign-in needs the Email/Password provider on; it is a second toggle inside that provider ("Email link (passwordless sign-in)"). So the provider is already on for Rift Builder; what production needs is the first toggle, password sign-in. | Firebase docs, email-link-auth | 2026-12-13 |
| 3 | One Firebase user can hold several sign-in methods; a signed-in user links another with `linkWithCredential` (for a password: `EmailAuthProvider.credential(email, password)`). Same email, same user. For an email-link-only user, `updatePassword` alone is enough: on the Auth emulator the H-1311 e2e (AC 125, 2026-12-13) set a password with `updatePassword` right after an email-link sign-in, then signed in with that password to the same uid. Production behaviour `unverified` (the emulator is the evidence). | Firebase docs, account-linking (web); H-1311 emulator e2e | 2026-12-13 |
| 4 | **Email enumeration protection** is on by default for projects created on or after 2023-09-15. With it on, a failed password sign-in returns one error (`INVALID_LOGIN_CREDENTIALS`, `auth/invalid-credential` in the JS SDK) whether the email exists or not; sign-up still returns `EMAIL_EXISTS`. Google recommends leaving it on. The Auth **emulator does not apply** this setting. | Identity Platform docs, email enumeration protection | 2026-12-13 |
| 5 | **Password policy**: the project can require lower case, upper case, numbers, symbols, a minimum length of 6 to 30 (default 6) and a maximum up to 4,096, in Require or Notify mode. It is set in the console or Admin SDK; the client checks a password with `validatePassword(auth, password)`. | Identity Platform docs, password policy; Firebase web password-auth | 2026-12-13 |
| 6 | **Limits**: new account creation is capped at **100 accounts per hour per IP address**; Firebase may add abuse protections without warning; heavy failed sign-ins surface as `auth/too-many-requests`. | Firebase docs, Auth limits | 2026-12-13 |
| 7 | **App Check** can be enforced for Firebase Authentication (listed as *Preview* in one docs version); once enforced, unverified requests are rejected, and it can take 15 minutes to apply. Rift Builder has no App Check today. | Firebase docs, App Check enforcement | 2026-12-13 |
| 8 | **Username login is not native.** The common patterns: (a) a made-up email per username (`<name>@<app domain>`) signed in with email/password; (b) a server function that checks the username and password and returns a **custom token** for `signInWithCustomToken`. The REST API `accounts:signInWithPassword` checks a password server-side; the Admin SDK's `createCustomToken(uid)` mints the token. | firebase-talk thread (2016, forum); Firebase Auth REST reference; Admin SDK reference | 2026-12-13 |
| 9 | `sendPasswordResetEmail` sends to the account's email. A made-up email has no inbox, so reset by email is impossible; only an admin (`updateUser` with a new password) can reset it. | Firebase docs, password-auth; Firebase Admin SDK, manage users (`updateUser`) | 2026-12-13 |
| 10 | A Cloud Function minting custom tokens on production needs the runtime service account to sign blobs (IAM "Service Account Token Creator" on itself, `iam.serviceAccounts.signBlob`); on the emulator tokens are unsigned and work without it. | Firebase docs, create custom tokens | 2026-12-13 |
| 11 | The Identity Toolkit `accounts:lookup` call (with the user's ID token) returns `passwordUpdatedAt` only for an account that has a password: on the Auth emulator a password account had it, an email-link-only account did not, and the same account had it after a password was set (probe run by this session, firebase-tools emulator, 2026-12-13). Production behaviour `unverified`; the field is in the REST reference's user info. | Firebase Auth REST reference; emulator probe | 2026-12-13 |
| 12 | `updatePassword` is a security-sensitive action: it fails with `auth/requires-recent-login` unless the user signed in recently, and the fix is to sign in again (re-authenticate). | Firebase docs, manage users (web) | 2026-12-13 |
| 13 | Firebase Auth stores passwords as salted hashes (a modified scrypt); the SDK talks to Google's APIs over HTTPS; Firebase Hosting serves sites only over HTTPS. | Firebase docs, password hashing / import users (scrypt); Firebase Hosting docs | 2026-12-13 |

## App facts (from the code and specs, 2026-12-13)
- Sign-in today: email link only (`authProviders: ['email-link']`, [[Accounts and Sync]] SYNC-006); providers already sit behind an `AuthService` interface (`web/src/app/core/sync/adapters/firebase-adapters.ts`).
- Usernames: 1–20 characters, no emoji (SYNC-153), unique by key (SYNC-167), index `usernames/{key}` = `{ uid, name, claimedAt }` written only by `claimUsername` and the migration, unreadable by clients (SYNC-171). A user may have **no username** until they pick one (SYNC-154), and usernames can **change** (SYNC-155).
- The privacy notice already lists email + user ID ([[Privacy Notice Draft]]). Firebase stores passwords hashed; the app never sees or stores them.

## Conflicts / uncertainties
- Fact 3: `updatePassword` for an email-link-only user worked on the Auth emulator (H-1311 e2e, 2026-12-13); production is `unverified` until the first real account sets one.
- Fact 7: whether App Check enforcement covers `signInWithPassword` is not stated explicitly.
- Fact 6: per-IP limits for calls a Cloud Function makes on users' behalf all come from Google's IPs; any username-login function needs its own attempt limit.

## Impacts
[[Accounts and Sync]] (SYNC-006 providers, dialog, deletion re-auth SYNC-096), [[Privacy Notice Draft]], `firestore.rules` (only if a new collection is added), `functions/` (only for a username callable), [[ADR-0015 Password Sign-in]].
