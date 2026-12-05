import { HttpsError, type CallableRequest, type FunctionsErrorCode } from 'firebase-functions/v2/https';

export type ErrorCode = FunctionsErrorCode;

/** Throw a typed HttpsError. Use the codes: invalid-argument, unauthenticated, permission-denied, not-found,
 *  already-exists, failed-precondition, aborted, internal. */
export function fail(code: ErrorCode, message: string): never {
  throw new HttpsError(code, message);
}

/** Auth guard: returns the caller's uid or throws `unauthenticated`. */
export function requireAuth(request: Pick<CallableRequest, 'auth'>): string {
  const uid = request.auth?.uid;
  if (!uid) return fail('unauthenticated', 'Sign in to use this.');
  return uid;
}
