import { TestBed } from '@angular/core/testing';
import {
  SHARING_CAPS,
  bulkHideAction,
  bulkHideNotice,
  distinctCardKeys,
  emptySharingMaps,
  hiddenSets,
  isCardHidden,
  isDeckHidden,
  isFolderHidden,
  setHidden,
} from '@shared/sharing';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { removeManyText, COLLECTION_SELECT_TEXT } from '../../pages/collection/collection-select';
import { SHARING_TEXT, Sharing } from './sharing.service';

const DECK = '0b7c0000-0000-4000-8000-00000000000a';
const T = Date.UTC(2026, 11, 5, 10);

describe('H-833 shared/sharing helpers (SPEC-018 FRND-040…047)', () => {
  it('FRND-041 / FRND-042 / FRND-043: nothing is hidden by default; only h: true hides; a tombstone shows', () => {
    expect([isDeckHidden(null, DECK), isFolderHidden(undefined, 'f_a'), isCardHidden(emptySharingMaps(), 'ion arc')]).toEqual([false, false, false]);
    const s = { hiddenDecks: { [DECK]: { h: true, t: T } }, hiddenFolders: { f_a: { h: false, t: T } }, hiddenCards: { 'ion arc': { h: true, t: T } } };
    expect([isDeckHidden(s, DECK), isFolderHidden(s, 'f_a'), isCardHidden(s, 'ion arc'), isCardHidden(s, 'toString')]).toEqual([true, false, true, false]);
    expect(hiddenSets(s)).toEqual({ decks: new Set([DECK]), folders: new Set(), cards: new Set(['ion arc']) });
  });

  it('FRND-043: hiding is card-level: two printings of one card are one cardKey', () => {
    expect(distinctCardKeys([{ cardKey: 'ion arc' }, { cardKey: 'ion arc' }, { cardKey: 'gust' }])).toEqual(['ion arc', 'gust']);
  });

  it('FRND-047 (b): the bulk action is Show only when every key is hidden; a mix is Hide', () => {
    const s = { ...emptySharingMaps(), hiddenCards: { a: { h: true, t: T }, b: { h: false, t: T } } };
    expect(bulkHideAction(s, ['a'])).toBe('show');
    expect(bulkHideAction(s, ['a', 'b'])).toBe('hide');
    expect(bulkHideAction(s, ['c'])).toBe('hide');
    expect(bulkHideAction(s, [])).toBe('hide');
  });

  it('FRND-047 (c): a hide skips keys already hidden; a show writes the tombstone only for hidden keys; the input is unchanged', () => {
    const s = { ...emptySharingMaps(), hiddenCards: { a: { h: true, t: 1 } } };
    const hide = setHidden(s, 'hiddenCards', ['a', 'b', 'b'], true, T);
    expect(hide.changed).toEqual(['b']);
    expect(hide.maps.hiddenCards).toEqual({ a: { h: true, t: 1 }, b: { h: true, t: T } });
    expect(s.hiddenCards).toEqual({ a: { h: true, t: 1 } });
    const show = setHidden(hide.maps, 'hiddenCards', ['a', 'c'], false, T + 1);
    expect(show.changed).toEqual(['a']);
    expect(show.maps.hiddenCards['a']).toEqual({ h: false, t: T + 1 });
  });

  it('FRND-047 (f): the bulk notice counts the distinct cards', () => {
    expect(bulkHideNotice('hide', 2)).toBe('2 cards hidden from friends.');
    expect(bulkHideNotice('hide', 1)).toBe('1 card hidden from friends.');
    expect(bulkHideNotice('show', 3)).toBe('3 cards shown to friends.');
  });

  it('RJ 2026-12-10: the Remove confirmation asks RJ\'s question and adds the deck sentence only when some copies are in decks', () => {
    const t = removeManyText(5, false);
    expect([t.title, t.body, t.note, t.confirm, t.done(5)]).toEqual([
      'Are you sure you want to delete these cards?',
      "5 copies will be deleted from your collection. This can't be undone.",
      undefined,
      'Delete 5 copies',
      '5 copies removed.',
    ]);
    expect(removeManyText(1, true).note).toBe('Some decks contain some cards you are about to delete.');
    expect(removeManyText(1, true).confirm).toBe('Delete 1 copy');
    expect(removeManyText(2, true, true).note).toBe('Some decks contain some cards you are about to delete. Some cards are in locked decks and will be ignored.');
    expect(removeManyText(2, false, true).note).toBe('Some cards are in locked decks and will be ignored.');
    expect(COLLECTION_SELECT_TEXT.none).toBe('Select at least one card.');
  });
});

describe('H-833 Sharing service (SPEC-018 FRND-041…047)', () => {
  let stores: BrowserStores;
  let sharing: Sharing;
  let now = T;

  beforeEach(() => {
    stores = createBrowserStores(new MemoryBackend(), { now: () => now, changed: () => undefined, readOnly: () => false });
    TestBed.configureTestingModule({ providers: [provideTestStores(stores)] });
    sharing = TestBed.inject(Sharing);
    sharing.now = () => now;
    now = T;
  });

  it('FRND-041 / FRND-046: hiding a deck saves h: true; Undo shows it again; only hidden entries are kept locally (FRND-040)', async () => {
    const r = await sharing.set('deck', [DECK], true);
    expect(r).toMatchObject({ status: 'done', changed: [DECK], action: 'hide' });
    expect((await stores.sharing.load())!.hiddenDecks).toEqual({ [DECK]: { h: true, t: T } });
    if (r.status !== 'done') throw new Error();
    expect(sharing.notice(r, false)).toBe(SHARING_TEXT.hidden);
    now = T + 1000;
    expect(await sharing.undo(r.undo)).toBe(true);
    expect((await stores.sharing.load())!.hiddenDecks).toEqual({});
    expect((await stores.log.load())!.sharing![`d:${DECK}`]).toMatchObject({ deleted: true });
  });

  it('FRND-047 (c) / (f): a bulk card hide changes only the keys not yet hidden, and its Undo leaves the others hidden', async () => {
    await sharing.set('card', ['a'], true);
    const r = await sharing.set('card', ['a', 'b'], true);
    if (r.status !== 'done') throw new Error();
    expect(r.changed).toEqual(['b']);
    expect(sharing.notice(r, true, 2)).toBe('2 cards hidden from friends.');
    await sharing.undo(r.undo);
    expect(Object.keys((await stores.sharing.load())!.hiddenCards)).toEqual(['a']);
  });

  it('FRND-047 (e): a hide that would pass the cap is refused and nothing is written', async () => {
    const full = Array.from({ length: SHARING_CAPS.hiddenFolders }, (_, i) => `f_${i}`);
    expect((await sharing.set('folder', full, true)).status).toBe('done');
    expect(await sharing.set('folder', ['f_extra'], true)).toEqual({ status: 'too-many' });
    expect(Object.keys((await stores.sharing.load())!.hiddenFolders)).toHaveLength(SHARING_CAPS.hiddenFolders);
  });

  it('FRND-045 (a) / (b): forget() tombstones a hidden deck or folder and says whether it was hidden', async () => {
    await sharing.set('folder', ['f_a'], true);
    expect(await sharing.forget('folder', 'f_a')).toBe(true);
    expect(await sharing.forget('folder', 'f_b')).toBe(false);
    expect((await stores.sharing.load())!.hiddenFolders).toEqual({});
  });

  it('FRND-044: hiding writes only the sharing record (no copy, lock or deck change)', async () => {
    const saves = [vi.spyOn(stores.collection, 'save'), vi.spyOn(stores.folders, 'save'), vi.spyOn(stores.locks, 'save')];
    await sharing.set('card', ['a'], true);
    expect(saves.map((s) => s.mock.calls.length)).toEqual([0, 0, 0]);
  });

  it('FRND-046: an unreadable record makes hide unavailable instead of overwriting it', async () => {
    vi.spyOn(stores.sharing, 'load').mockRejectedValue(new Error('newer'));
    expect(await sharing.set('deck', [DECK], true)).toEqual({ status: 'unavailable', reason: SHARING_TEXT.unavailable });
  });
});
