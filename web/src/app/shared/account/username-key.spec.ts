/**
 * SPEC-010 v0.27 SYNC-167 / AC 103 (H-831): the username key on the client build. The same case list
 * (`shared/username-key-cases.ts`) runs on the functions build in `functions/test/username-key.test.ts`.
 */
import { USERNAME_KEY_DIFFERENT, USERNAME_KEY_EXPECTED, USERNAME_KEY_SAME } from '@shared/username-key-cases';
import { checkUsername, usernameKey } from './username';

describe('SYNC-167 username key (client build, AC 103)', () => {
  for (const c of USERNAME_KEY_EXPECTED) {
    it(`SYNC-167 (b) usernameKey(${JSON.stringify(c.input)}) is ${JSON.stringify(c.key)}`, () => {
      expect(usernameKey(c.input)).toBe(c.key);
    });
  }

  for (const [a, b] of USERNAME_KEY_SAME) {
    it(`SYNC-167 (c) ${JSON.stringify(a)} and ${JSON.stringify(b)} are one name`, () => {
      expect(usernameKey(a)).toBe(usernameKey(b));
    });
  }

  for (const [a, b] of USERNAME_KEY_DIFFERENT) {
    it(`SYNC-167 (e) ${JSON.stringify(a)} and ${JSON.stringify(b)} are different names`, () => {
      expect(usernameKey(a)).not.toBe(usernameKey(b));
    });
  }

  it('SYNC-167 / AC 103 RJ Smith, rj smith, RJ SMITH and "RJ  Smith" (collapsed) share one key; R.J. Smith does not', () => {
    const key = (raw: string) => {
      const c = checkUsername(raw);
      if (!c.ok) throw new Error(raw);
      return usernameKey(c.value);
    };
    expect(new Set(['RJ Smith', 'rj smith', 'RJ SMITH', 'RJ  Smith'].map(key))).toEqual(new Set(['rj smith']));
    expect(key('R.J. Smith')).not.toBe('rj smith');
  });

  it('SYNC-167 (f) a key of a valid name is a valid Firestore document id (no "/", never "." or "..", not __x__)', () => {
    for (const raw of ['RJ Smith', "O'Neil", 'Zoë', '7 Up', 'a.b', 'x__y__']) {
      const c = checkUsername(raw);
      expect(c.ok).toBe(true);
      if (!c.ok) continue;
      const k = usernameKey(c.value);
      expect(k).not.toContain('/');
      expect(k === '.' || k === '..' || /^__.*__$/.test(k)).toBe(false);
    }
  });
});
