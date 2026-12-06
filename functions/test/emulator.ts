// Helpers for tests that run against the emulators (`npm run test:functions`). H-831.
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore';

export const PROJECT = 'demo-rift-builder';
export const AUTH = process.env['FIREBASE_AUTH_EMULATOR_HOST'] ?? '127.0.0.1:9099';
export const FUNCTIONS = process.env['FUNCTIONS_EMULATOR_HOST'] ?? '127.0.0.1:5001';
export const FIRESTORE = process.env['FIRESTORE_EMULATOR_HOST'] ?? '127.0.0.1:8080';

/** The Admin SDK on the emulators (env set by `emulators:exec`). */
export function adminDb(): Firestore {
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  return getFirestore();
}

/** Clears every Firestore document and every Auth user of the demo project. */
export async function clearEmulators(): Promise<void> {
  await fetch(`http://${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
}

let seq = 0;

/** A new Auth user through the emulator's REST sign-up. */
export async function signUp(): Promise<{ uid: string; idToken: string }> {
  const res = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `u${Date.now()}-${++seq}@example.com`, password: 'password123' }),
  });
  const body = (await res.json()) as { localId: string; idToken: string };
  return { uid: body.localId, idToken: body.idToken };
}

/** The account document as the client creates it (SYNC-012), plus optional fields. */
export async function seedAccount(uid: string, extra: Record<string, unknown> = {}, createdAt = new Date('2026-11-23T12:00:00Z')): Promise<void> {
  const t = Timestamp.fromDate(createdAt);
  await adminDb()
    .collection('users')
    .doc(uid)
    .set({ schemaVersion: 1, createdAt: t, updatedAt: t, syncedAt: t, lastClientVersion: 'web-dev', ...extra });
}

export interface CallResult<T> {
  status: number;
  body: { result?: T; error?: { status: string; message: string; details?: unknown } };
}

/** POST a callable over HTTP with an optional Bearer token. */
export async function call<T>(name: string, data: unknown, idToken?: string): Promise<CallResult<T>> {
  const res = await fetch(`http://${FUNCTIONS}/${PROJECT}/us-south1/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(idToken ? { authorization: `Bearer ${idToken}` } : {}) },
    body: JSON.stringify({ data }),
  });
  return { status: res.status, body: (await res.json()) as CallResult<T>['body'] };
}
