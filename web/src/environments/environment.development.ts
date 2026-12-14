// Local development config (used by `ng serve`). Never put secrets or API keys here.
// Cards come from the bundled snapshot data/cards.json (ADR-0013), not from the services server.
export const environment = {
  production: false,
  appVersion: 'web-dev',
  /** SYNC-006: as environment.ts (v0.37, SYNC-176: email + password and the email link). */
  authProviders: ['password', 'email-link'] as ('password' | 'email-link' | 'google')[],
  /** SPEC-013 TEST-001: as environment.ts. */
  testDataEnabled: true,
  firebase: {
    apiKey: 'demo-api-key', // the Auth emulator accepts any key
    authDomain: 'localhost',
    projectId: 'riftbound-deckbuilder',
    appId: 'demo-app',
    useEmulators: true,
  },
};
