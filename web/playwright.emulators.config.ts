import { defineConfig, devices } from '@playwright/test';

/**
 * H-834 (SPEC-019 TRADE-163 (d), AC 23): real-browser checks against the Firebase emulators (Auth 9099, Firestore 8080,
 * Functions 5001), for flows that need real accounts, such as two friends trading. Run with `npm run e2e:emulators`,
 * which builds the functions, starts the emulators for the `demo-rift-builder` project and runs `**\/*.emu.ts`; the plain
 * `npm run e2e` (which blocks Firebase) never picks these up. How and why: brain/05-Services/Browser Tests.md.
 *
 * - Chromium's full browser (`channel: 'chromium'`): the default headless shell crashed the page on this PC right after
 *   the first sign-in sync (seen 2026-12-06, 5 of 6 runs); the full browser never did.
 * - `ng serve --configuration emulators` on 4320 (E2E_PORT to change it): the dev build with the `demo-rift-builder`
 *   project id (environment.emulators.ts, H-865). Set E2E_BASE_URL to use a server that is already running instead.
 */
const PORT = Number(process.env['E2E_PORT'] ?? 4320);
const BASE = process.env['E2E_BASE_URL'];

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.emu.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  use: {
    baseURL: BASE ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium' } }],
  webServer: BASE
    ? undefined
    : {
        command: `npx ng serve --configuration emulators --port ${PORT}`,
        url: `http://localhost:${PORT}/favicon.svg`,
        reuseExistingServer: false,
        timeout: 180_000,
        stdout: 'ignore',
        stderr: 'pipe',
      },
});
