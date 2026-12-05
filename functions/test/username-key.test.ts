// SPEC-010 v0.27 SYNC-167 / AC 103 (H-831): the username key on the functions build. The same case list
// (shared/username-key-cases.ts) runs on the client build in web/src/app/shared/account/username-key.spec.ts.
import { describe, expect, it } from 'vitest';
import { USERNAME_KEY_DIFFERENT, USERNAME_KEY_EXPECTED, USERNAME_KEY_SAME } from '../../shared/username-key-cases';
import { usernameKey } from '../../shared/username';

describe('SYNC-167 username key (functions build, AC 103)', () => {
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
});
