// H-1230: every Firestore query in functions/src and web/src has a usable index in firestore.indexes.json.
// Pure file checks, no emulator needed: `npm run test:indexes` runs this file alone, and it also runs in test:functions.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkIndexes, findQueries, missingIndex, type FoundQuery, type IndexesFile } from './index-check';

const ROOT = resolve(__dirname, '..', '..');
const current = (): IndexesFile => JSON.parse(readFileSync(join(ROOT, 'firestore.indexes.json'), 'utf8'));

describe('H-1230 Firestore index check on the repo', () => {
  it('H-1230 every current server and client query has a usable index', () => {
    const { queries, problems } = checkIndexes(ROOT);
    expect(problems).toEqual([]);
    // Guard against a parser that silently finds nothing: the audited queries are all seen.
    const seen = queries.map((q) => `${q.where.replace(/:\d+$/, '')} ${q.collection} ${q.filters.map((f) => f.field).join('+')}`);
    for (const want of [
      'functions/src/friend-view.ts decks deletedAt',
      'functions/src/friends.ts friendRequests from',
      'functions/src/friends.ts friendRequests to',
      'functions/src/friends.ts usernames uid',
      'functions/src/trades.ts trades parties+status',
      'functions/src/trade-hooks.ts trades parties+status',
      'functions/src/trade-hooks.ts trades parties',
      'web/src/app/core/sync/adapters/friends-adapter.ts friendRequests from',
      'web/src/app/core/sync/adapters/friends-adapter.ts friendRequests to',
      'web/src/app/core/sync/adapters/trades-adapter.ts trades parties+status',
      'web/src/app/core/sync/adapters/firebase-adapters.ts state syncedAt',
      'web/src/app/core/sync/adapters/firebase-adapters.ts decks syncedAt',
      'web/src/app/core/sync/adapters/firebase-adapters.ts tradeReceipts syncedAt',
    ]) {
      expect(seen).toContain(want);
    }
  });

  it('H-1230 Accept: fails with file and line when the decks.deletedAt override is back to indexes: []', () => {
    const copy = current();
    const override = copy.fieldOverrides!.find((o) => o.collectionGroup === 'decks' && o.fieldPath === 'deletedAt')!;
    override.indexes = [];
    const { problems } = checkIndexes(ROOT, copy);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^functions\/src\/friend-view\.ts:\d+: query on decks \[deletedAt equality\]/);
    expect(problems[0]).toContain('turns it off');
  });

  it('H-1230 fails when the trades composite index for the open-trade limit is missing', () => {
    const copy = current();
    copy.indexes = copy.indexes!.filter((i) => i.fields.length !== 2);
    const { problems } = checkIndexes(ROOT, copy);
    expect(problems.some((p) => /^functions\/src\/trades\.ts:\d+: .*composite index on trades/.test(p))).toBe(true);
    expect(problems.some((p) => /^functions\/src\/trade-hooks\.ts:\d+: .*composite index on trades/.test(p))).toBe(true);
  });
});

const q = (over: Partial<FoundQuery>): FoundQuery => ({ where: 'x.ts:1', collection: 'c', group: false, filters: [], orders: [], ...over });

describe('H-1230 index rules', () => {
  it('H-1230 one equality field uses the automatic single-field index', () => {
    expect(missingIndex(q({ filters: [{ field: 'a', kind: 'equality' }] }), {})).toBeNull();
  });

  it('H-1230 a field override with indexes: [] counts as no index', () => {
    const file: IndexesFile = { fieldOverrides: [{ collectionGroup: 'c', fieldPath: 'a', indexes: [] }] };
    expect(missingIndex(q({ filters: [{ field: 'a', kind: 'equality' }] }), file)).toMatch(/turns it off/);
  });

  it('H-1230 an override on another collection leaves the default index alone', () => {
    const file: IndexesFile = { fieldOverrides: [{ collectionGroup: 'other', fieldPath: 'a', indexes: [] }] };
    expect(missingIndex(q({ filters: [{ field: 'a', kind: 'equality' }] }), file)).toBeNull();
  });

  it('H-1230 array-contains needs a CONTAINS index; an ascending-only override is not enough', () => {
    const file: IndexesFile = { fieldOverrides: [{ collectionGroup: 'c', fieldPath: 'a', indexes: [{ order: 'ASCENDING' }] }] };
    expect(missingIndex(q({ filters: [{ field: 'a', kind: 'array' }] }), file)).toMatch(/CONTAINS/);
  });

  it('H-1230 orderBy desc on one field needs a descending index', () => {
    const file: IndexesFile = { fieldOverrides: [{ collectionGroup: 'c', fieldPath: 'a', indexes: [{ order: 'ASCENDING' }] }] };
    expect(missingIndex(q({ orders: [{ field: 'a', dir: 'desc' }] }), file)).toMatch(/DESCENDING/);
    expect(missingIndex(q({ orders: [{ field: 'a', dir: 'asc' }] }), file)).toBeNull();
  });

  it('H-1230 equality on several fields needs a composite index', () => {
    const query = q({ filters: [{ field: 'a', kind: 'equality' }, { field: 'b', kind: 'equality' }] });
    expect(missingIndex(query, {})).toMatch(/composite index on c \(COLLECTION\): a ASCENDING, b ASCENDING/);
    const file: IndexesFile = { indexes: [{ collectionGroup: 'c', fields: [{ fieldPath: 'b', order: 'ASCENDING' }, { fieldPath: 'a', order: 'ASCENDING' }] }] };
    expect(missingIndex(query, file)).toBeNull();
  });

  it('H-1230 array-contains plus equality needs a composite with CONTAINS; a longer index does not count', () => {
    const query = q({ filters: [{ field: 'p', kind: 'array' }, { field: 's', kind: 'equality' }] });
    const longer: IndexesFile = {
      indexes: [{ collectionGroup: 'c', fields: [{ fieldPath: 'p', arrayConfig: 'CONTAINS' }, { fieldPath: 's', order: 'ASCENDING' }, { fieldPath: 'u', order: 'DESCENDING' }] }],
    };
    expect(missingIndex(query, longer)).toMatch(/p CONTAINS, s ASCENDING/);
    const exact: IndexesFile = { indexes: [{ collectionGroup: 'c', fields: [{ fieldPath: 'p', arrayConfig: 'CONTAINS' }, { fieldPath: 's', order: 'ASCENDING' }] }] };
    expect(missingIndex(query, exact)).toBeNull();
  });

  it('H-1230 order fields must follow the equality fields in the index, with the same direction', () => {
    const query = q({ filters: [{ field: 'p', kind: 'array' }, { field: 's', kind: 'equality' }], orders: [{ field: 'u', dir: 'desc' }] });
    const ix = (order: string): IndexesFile => ({
      indexes: [{ collectionGroup: 'c', fields: [{ fieldPath: 'p', arrayConfig: 'CONTAINS' }, { fieldPath: 's', order: 'ASCENDING' }, { fieldPath: 'u', order }] }],
    });
    expect(missingIndex(query, ix('DESCENDING'))).toBeNull();
    expect(missingIndex(query, ix('ASCENDING'))).toMatch(/u DESCENDING/);
  });

  it('H-1230 a collection-group query needs a COLLECTION_GROUP index', () => {
    expect(missingIndex(q({ group: true, filters: [{ field: 'a', kind: 'equality' }] }), {})).toMatch(/COLLECTION_GROUP/);
  });
});

describe('H-1230 finding queries in source', () => {
  it('H-1230 reads an admin chain, a helper collection and a count()', () => {
    const src = [
      "const trades = (db) => db.collection('trades');",
      'async function f(db, uid) {',
      "  await tx.get(trades(db).where('parties', 'array-contains', uid).where('status', '==', 'pending').count());",
      "  await db.collection('users').doc(uid).collection('decks').where('deletedAt', '==', null).get();",
      '}',
    ].join('\n');
    const { queries, unreadable } = findQueries('a.ts', src);
    expect(unreadable).toEqual([]);
    expect(queries.map((x) => `${x.where} ${x.collection} ${x.filters.map((f) => f.field + ' ' + f.kind).join(', ')}`)).toEqual([
      'a.ts:3 trades parties array, status equality',
      'a.ts:4 decks deletedAt equality',
    ]);
  });

  it('H-1230 reads a client query() with a const collection and a string-literal-typed field', () => {
    const src = [
      "import { collection, query, where, orderBy } from 'firebase/firestore';",
      "function w(field: 'from' | 'to', db, uid) {",
      "  const col = collection(db, 'users', uid, 'friendRequests');",
      "  return query(col, where(field, '==', uid), orderBy('at', 'desc'));",
      '}',
    ].join('\n');
    const { queries } = findQueries('b.ts', src);
    expect(queries.map((x) => `${x.where} ${x.collection} ${x.filters[0].field} ${x.orders[0].dir}`)).toEqual([
      'b.ts:4 friendRequests from desc',
      'b.ts:4 friendRequests to desc',
    ]);
  });

  it('H-1230 a query it cannot read is a failure with file and line, not a pass', () => {
    const src = ['function f(db, name: string) {', "  return db.collection('c').where(name, '==', 1);", '}'].join('\n');
    const { unreadable } = findQueries('c.ts', src);
    expect(unreadable).toHaveLength(1);
    expect(unreadable[0].where).toBe('c.ts:2');
  });

  it('H-1230 a local helper called where() is not a Firestore query', () => {
    const src = ['const where = (e) => ({ line: e.line });', 'notes.push({ ...where(e), message });'].join('\n');
    expect(findQueries('d.ts', src)).toEqual({ queries: [], unreadable: [] });
  });
});
