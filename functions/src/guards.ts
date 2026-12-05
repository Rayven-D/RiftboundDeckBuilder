import { HttpsError, type CallableRequest, type FunctionsErrorCode } from 'firebase-functions/v2/https';

export type ErrorCode = FunctionsErrorCode;

/** Throw a typed HttpsError. Use the codes: invalid-argument, unauthenticated, permission-denied, not-found,
 *  already-exists, failed-precondition, aborted, internal. `details` reaches the client as the error's `details`
 *  (for example `{ reason: 'name-taken' }`, SPEC-010 SYNC-168). */
export function fail(code: ErrorCode, message: string, details?: unknown): never {
  throw new HttpsError(code, message, details);
}

/** Auth guard: returns the caller's uid or throws `unauthenticated`. */
export function requireAuth(request: Pick<CallableRequest, 'auth'>): string {
  const uid = request.auth?.uid;
  if (!uid) return fail('unauthenticated', 'Sign in to use this.');
  return uid;
}
