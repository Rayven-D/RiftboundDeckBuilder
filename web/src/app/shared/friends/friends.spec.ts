import { friendRequestId } from '@shared/friends';
import { badgeText, sendErrorText, sortFriends, sortRequests, waitingName } from './friends';

describe('SPEC-018 friends helpers (H-832)', () => {
  it('FRND-003 (a) badge text: nothing at 0, 1 to 9, then 9+', () => {
    expect(badgeText(0)).toBe('');
    expect(badgeText(-1)).toBe('');
    expect(badgeText(1)).toBe('1');
    expect(badgeText(9)).toBe('9');
    expect(badgeText(10)).toBe('9+');
    expect(badgeText(12)).toBe('9+');
  });

  it('FRND-003 (c) accessible names carry the count only while something waits', () => {
    expect(waitingName('Friends', 3)).toBe('Friends, 3 waiting for you');
    expect(waitingName('Friends', 0)).toBe('Friends');
  });

  it('FRND-010 one request id per direction', () => {
    expect(friendRequestId('uA', 'uB')).toBe('uA_uB');
    expect(friendRequestId('uB', 'uA')).not.toBe(friendRequestId('uA', 'uB'));
  });

  it('FRND-015 requests newest first by createdAt', () => {
    const rows = sortRequests([
      { uid: 'a', name: 'Ana', createdAt: 1 },
      { uid: 'b', name: 'Bo', createdAt: 3 },
      { uid: 'c', name: 'Kai', createdAt: 2 },
    ]);
    expect(rows.map((r) => r.uid)).toEqual(['b', 'c', 'a']);
  });

  it('FRND-005 (d) friends sorted by display name, case-insensitive, then key, then uid', () => {
    const rows = sortFriends([
      { uid: '3', username: 'zoë' },
      { uid: '1', username: 'Bo' },
      { uid: '2', username: 'ana' },
      { uid: '5', username: 'Kai' },
      { uid: '4', username: 'kai' },
    ]);
    expect(rows.map((r) => r.username)).toEqual(['ana', 'Bo', 'kai', 'Kai', 'zoë']);
    expect(rows.map((r) => r.uid).slice(2, 4)).toEqual(['4', '5']);
  });

  it('FRND-011 refusal texts under the Add friend field', () => {
    const t = (reason: Parameters<typeof sendErrorText>[0]['reason'], name?: string) =>
      sendErrorText({ ok: false, code: 'x', reason, name }, 'zoë');
    expect(t('empty')).toBe('Enter a username.');
    expect(t('too-long')).toBe('Use 20 characters or fewer.');
    expect(t('no-such-user')).toBe('No one has that username. Check the spelling.');
    expect(t('self')).toBe("That's your username.");
    expect(t('already-friends', 'Zoë')).toBe("You're already friends with Zoë.");
    expect(t('already-sent', 'Kai')).toBe('You already sent Kai a request.');
    expect(t('friend-limit')).toBe('You can have up to 200 friends.');
    expect(t('their-friend-limit', 'Zoë')).toBe("Zoë can't add more friends.");
    expect(t('request-limit')).toBe('You have 50 requests waiting. Cancel one to send another.');
    expect(t('rate-limited')).toBe('Too many requests. Try again later.');
    expect(t(undefined)).toBe("Couldn't send the request. Check your connection and try again.");
    // Without a name from the server, the typed text is used.
    expect(t('already-sent')).toBe('You already sent zoë a request.');
  });
});
