---
tags: [adr, accounts, auth]
status: accepted
date: 2026-12-13
---
# ADR-0015: Password Sign-in

## Summary
**Accepted (RJ, 2026-12-13, answering "Password sign-in (ADR-0015): Firebase has no native username login. Which approach should Rift Builder use?": "A: email + password").** Option A: sign in with email and password, next to the email link; usernames stay display names. The recommendation below (B) was not chosen. The orchestrator's brief asked for username + password sign-in; Firebase has no username login ([[Password Sign-in with Firebase Auth]] fact 8), so he chose between three ways (below).

## Context
- The orchestrator session's brief (2026-12-13) asked for username + password sign-in with Firebase Auth, next to the existing sign-in (not RJ's words).
- Today: email link only ([[Accounts and Sync]] SYNC-006). Usernames are unique, server-indexed, optional until chosen, and changeable (SYNC-153…SYNC-171).
- Email link is part of Firebase's Email/Password provider, so a password on the same email is the same account (fact 2, 3).
- Enumeration protection hides whether an email exists on sign-in, not on sign-up (fact 4).

## Options
- **A. Email + password.** Sign in with email and password; usernames stay display names. Reset by email. Existing users add a password in Account Information (same account). No server code. Does not give "sign in with a username".
- **B. Username or email + password (recommended).** As A, plus: when the field holds no "@", a callable `signInWithUsername` looks up `usernames/{key}`, checks the password on the server (Auth REST `signInWithPassword`) and returns a custom token. Same error for unknown name and wrong password; an attempt limit per username and per caller. Reset by email ("Forgot password?" takes the username or email). Cost: one callable, and in production the functions service account needs the Token Creator role (fact 10). A player with no username yet signs in by email.
- **C. Username only, no email (made-up email per username).** Account = `<key>@users.riftbuilder.invalid` + password. Collects no email. **No self-service reset**: a forgotten password loses the account unless RJ resets it by hand. A name change must also change the Auth email (server). Existing email-link users can't move to it without a new account. Two kinds of account to support.

## Common to A and B (*default, proposed*)
- New accounts can be made with email + password ("Create account"), or by email link as today.
- Existing email-link users get a password through a reset email: "Forgot password?" in the dialog or "Set a new password" in Account Information (no recent sign-in needed).
- Password rules: 8 to 128 characters, nothing else forced (set the same policy in the console; checked in the app too).
- Errors never say whether an email or username exists on sign-in ("That email and password don't match. ...", SYNC-179).
- No App Check now (none in the app); revisit if abuse shows (fact 7).
- Account deletion re-auth (SYNC-096) is unchanged: past 5 minutes a password user signs out and in again (SYNC-182).

## Decision (accepted)
Option **A**. RJ decided (his words only): "A: email + password".

*Default, proposed* (not RJ's): every item under "Common to A and B" above, as specified in [[Accounts and Sync]] section Q (SYNC-176…SYNC-183, Open question 33). No Cloud Function, no rules change.

## Amendment 2026-12-13 (H-1314)
RJ decided (his words only, chat, 2026-12-13): "Also sign in will default to user/pass, but have an option to send an email sign in link"; "Can people who have already signed into the app create a password on first sign on with this now to bring them to the new auth. We'll still support email sign on too, but require a password"; "Let's also be secure on sending the password as well right".
*Default, proposed*: how it is built, in [[Accounts and Sync]] SYNC-184 to SYNC-186 (an `accounts:lookup` check after email-link sign-ins and restored sessions, a required Set a password dialog before the username prompt, Sign out as the only other way out, a reset-email fallback for older sessions, the password sent only to Firebase Auth over HTTPS).

## Consequences
- B adds a Cloud Function and one production console/IAM step; A adds none; C changes the privacy notice (no email) and drops reset.
- The privacy notice gains a line on passwords (stored hashed by Google Firebase; we never see them) for A and B.
