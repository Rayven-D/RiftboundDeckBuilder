// H-1504: `npm run e2e:emulators`. A script rather than an inline `VAR=value` so it works in cmd and sh alike.
import { spawnSync } from 'node:child_process';

// Seconds. firebase-tools' default is too short to load the functions on a busy machine (`claimUsername` unavailable).
process.env.FUNCTIONS_DISCOVERY_TIMEOUT ??= '60';

const run = (command) => {
  const { status } = spawnSync(command, { shell: true, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};

run('npm --prefix ../functions run build');
run(
  'firebase --config ../firebase.json emulators:exec --only auth,firestore,functions --project demo-rift-builder "npx playwright test --config playwright.emulators.config.ts"',
);
