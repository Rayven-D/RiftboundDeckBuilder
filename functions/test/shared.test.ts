import { expect, it } from 'vitest';
import { pingReply } from '../../shared/ping';

it('H-836 shared/ is importable from functions/', () => {
  expect(pingReply('abc')).toEqual({ uid: 'abc' });
});
