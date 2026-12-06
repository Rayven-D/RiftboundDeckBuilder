import { describe, expect, it } from 'vitest';
import { pingReply } from '../../shared/ping';

const PROJECT = 'demo-rift-builder';
const AUTH = process.env['FIREBASE_AUTH_EMULATOR_HOST'] ?? '127.0.0.1:9099';
const FUNCTIONS = process.env['FUNCTIONS_EMULATOR_HOST'] ?? '127.0.0.1:5001';

async function signUp(): Promise<{ uid: string; idToken: string }> {
  const res = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `u${Date.now()}@example.com`, password: 'password123' }),
  });
  const body = (await res.json()) as { localId: string; idToken: string };
  return { uid: body.localId, idToken: body.idToken };
}

async function callPing(idToken?: string) {
  const res = await fetch(`http://${FUNCTIONS}/${PROJECT}/us-south1/ping`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(idToken ? { authorization: `Bearer ${idToken}` } : {}) },
    body: JSON.stringify({ data: {} }),
  });
  return { status: res.status, body: (await res.json()) as { result?: { uid: string }; error?: { status: string } } };
}

describe('H-836 ping callable', () => {
  it('signed in: returns the caller uid', async () => {
    const { uid, idToken } = await signUp();
    const r = await callPing(idToken);
    expect(r.status).toBe(200);
    expect(r.body.result).toEqual(pingReply(uid));
  });

  it('signed out: rejected as UNAUTHENTICATED', async () => {
    const r = await callPing();
    expect(r.status).toBe(401);
    expect(r.body.error?.status).toBe('UNAUTHENTICATED');
  });
});
