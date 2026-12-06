import { pingReply } from '@shared/ping';

describe('H-836 repo-root shared/ folder', () => {
  it('is importable from web/ through the @shared alias', () => {
    expect(pingReply('abc')).toEqual({ uid: 'abc' });
  });
});
