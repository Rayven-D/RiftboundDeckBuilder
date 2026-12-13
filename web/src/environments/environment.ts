// Production and preview build config (SPEC-010 SYNC-007: the two differ only in `appVersion`; there is no
// sign-in flag, every build is account-only). Front-end config is public: never put secrets or API keys here.
// (A Firebase web `apiKey` is a public project identifier, not a secret; access is enforced by firestore.rules.)
/**
 * SPEC-010 SYNC-012: the per-build `appVersion`, `web-<prod|preview>-<7 hex of the commit>` (or the UTC build
 * time). Set by `scripts/build.mjs` (`npm run build`, `npm run build:preview`) as an `ng build` define, never by hand.
 * A bare `ng build` without the define falls back to `web-dev` like a local build.
 */
declare const APP_VERSION: string;

export const environment = {
  production: true,
  /** Written to `users/{uid}.lastClientVersion` (SYNC-012, ≤ 40 characters); see APP_VERSION above. */
  appVersion: typeof APP_VERSION === 'string' ? APP_VERSION : 'web-dev',
  /**
   * SPEC-010 SYNC-006: sign-in providers shown and allowed, in button order. v0.37 (SYNC-176, RJ 2026-12-13: "A: email +
   * password"): email + password and the email link, both Firebase's Email/Password provider (password sign-in must be
   * on in the console before this ships, H-1312); add 'google' here once it is enabled in the console.
   */
  authProviders: ['password', 'email-link'] as ('password' | 'email-link' | 'google')[],
  /**
   * SPEC-013 TEST-001 / TEST-080 (H-1183): "Load test data" is off for every user in production and preview. Public config,
   * not a secret. Remove, the banner and the generated catalog stay for anyone who still holds test data (TEST-041, TEST-081);
   * the dev config keeps it true for developers and e2e (TEST-082).
   */
  testDataEnabled: false,
  firebase: {
    // H-063: RJ fills in the web app config from the Firebase console (Project settings → Your apps).
    apiKey: 'AIzaSyDR1geWEP0jhSLW4pmbBcWDQsLjj-Vtnw8',
    authDomain: 'riftbound-deckbuilder.firebaseapp.com',
    projectId: 'riftbound-deckbuilder',
    appId: '1:252141620918:web:12d5bbb924a37d354ee017',
    useEmulators: false,
  },
};
