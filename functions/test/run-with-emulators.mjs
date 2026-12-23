// `npm run test:functions`: the Vitest run inside the Auth, Firestore and Functions emulators. The Functions emulator
// gives up on loading the code after 10 s by default, serves no function and lets every callable test fail (80 of 147 on
// a busy PC, 2026-12-14, H-1513). 60 s unless FUNCTIONS_DISCOVERY_TIMEOUT is already set; no test timeout changes.
import { spawnSync } from 'node:child_process';

const run = spawnSync(
  'firebase --config ../firebase.json emulators:exec --only functions,firestore,auth --project demo-rift-builder "npx vitest run"',
  { shell: true, stdio: 'inherit', env: { ...process.env, FUNCTIONS_DISCOVERY_TIMEOUT: process.env.FUNCTIONS_DISCOVERY_TIMEOUT ?? '60' } },
);
process.exit(run.status ?? 1);
