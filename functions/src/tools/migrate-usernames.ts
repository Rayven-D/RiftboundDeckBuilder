// SPEC-010 v0.27 SYNC-170 (H-831): CLI for the one-time username migration. Not a deployed function.
//
//   cd functions
//   npm run migrate:usernames -- --project <projectId>            dry run: reads only, prints what would change
//   npm run migrate:usernames -- --project <projectId> --write    applies it
//
// Credentials: Application Default Credentials (`gcloud auth application-default login`, or
// GOOGLE_APPLICATION_CREDENTIALS=<service account key>). With FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST
// set, it talks to the emulators instead. Prints counts and released uids only, never a username (SYNC-170 (h)).
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { migrateUsernames, parseArgs } from './username-migration';

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (typeof args === 'string') {
    console.error(args);
    process.exitCode = 2;
    return;
  }
  const emulator = !!process.env['FIRESTORE_EMULATOR_HOST'];
  if (emulator !== !!process.env['FIREBASE_AUTH_EMULATOR_HOST']) {
    console.error('Set both FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST, or neither.');
    process.exitCode = 2;
    return;
  }
  console.log(
    `Username migration (SYNC-170): project ${args.project}, ${emulator ? 'EMULATORS' : 'LIVE PROJECT'}, ${
      args.write ? 'WRITE' : 'dry run (add --write to apply)'
    }`,
  );
  initializeApp({ projectId: args.project });
  const report = await migrateUsernames(getFirestore(), getAuth(), { write: args.write });
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e: unknown) => {
  console.error('Migration failed:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
