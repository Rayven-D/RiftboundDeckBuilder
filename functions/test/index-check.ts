// H-1230: every Firestore query in the code needs a usable index in firestore.indexes.json. The emulators don't
// enforce indexes, so a missing one only shows in production (2026-12-11: getFriendView's decks.deletedAt query).
// This finds the queries with the TypeScript parser (already a dev dependency) and checks each one against the file.
// Deliberately conservative: equality on several fields, or array-contains plus equality, must have a composite index
// whose fields match the query exactly, even where Firestore could sometimes merge single-field indexes.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

export type FilterKind = 'equality' | 'array' | 'range';
export interface QueryFilter { field: string; kind: FilterKind }
export interface QueryOrder { field: string; dir: 'asc' | 'desc' }
export interface FoundQuery {
  /** `path:line` of the query, path relative to the repo root. */
  where: string;
  collection: string;
  group: boolean;
  filters: QueryFilter[];
  orders: QueryOrder[];
}
/** A query the checker could not read; reported as a failure so nothing slips past unchecked. */
export interface Unreadable { where: string; reason: string }

export interface IndexField { fieldPath: string; order?: string; arrayConfig?: string }
export interface IndexesFile {
  indexes?: { collectionGroup: string; queryScope?: string; fields: IndexField[] }[];
  fieldOverrides?: { collectionGroup: string; fieldPath: string; indexes?: { order?: string; arrayConfig?: string; queryScope?: string }[] }[];
}

const OPS: Record<string, FilterKind> = {
  '==': 'equality',
  in: 'equality',
  'array-contains': 'array',
  'array-contains-any': 'array',
  '<': 'range',
  '<=': 'range',
  '>': 'range',
  '>=': 'range',
  '!=': 'range',
  'not-in': 'range',
};

// ---------------------------------------------------------------- finding the queries

/** Every `.ts` file under `dir`, skipping tests, specs and test fakes. */
export function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'node_modules' && name !== 'testing') out.push(...sourceFiles(p));
    } else if (name.endsWith('.ts') && !/\.(spec|test|d)\.ts$/.test(name)) out.push(p);
  }
  return out;
}

/** The queries in one source text. `label` is the path used in messages. */
export function findQueries(label: string, text: string): { queries: FoundQuery[]; unreadable: Unreadable[] } {
  const sf = ts.createSourceFile(label, text, ts.ScriptTarget.Latest, true);
  const queries: FoundQuery[] = [];
  const unreadable: Unreadable[] = [];
  // Client (modular SDK) `where(...)` / `orderBy(...)` only count when imported from a Firestore module, so a local
  // helper called `where` is left alone.
  const modular = new Set<string>();
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && /firestore/.test((st.moduleSpecifier as ts.StringLiteral).text)) {
      const named = st.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) {
        for (const el of named.elements) {
          const orig = (el.propertyName ?? el.name).text;
          if (orig === 'where' || orig === 'orderBy' || orig === 'query') modular.add(el.name.text);
        }
      }
    }
  }
  const at = (n: ts.Node) => `${label}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`;
  const fail = (n: ts.Node, reason: string) => unreadable.push({ where: at(n), reason });

  const isChainCall = (n: ts.Node): n is ts.CallExpression =>
    ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ['where', 'orderBy'].includes(n.expression.name.text);
  const isModularCall = (n: ts.Node, name: 'where' | 'orderBy' | 'query'): n is ts.CallExpression =>
    ts.isCallExpression(n) && ts.isIdentifier(n.expression) && modular.has(n.expression.text) && originalName(n.expression.text) === name;
  const originalName = (local: string) => {
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st)) continue;
      const named = st.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) for (const el of named.elements) if (el.name.text === local) return (el.propertyName ?? el.name).text;
    }
    return local;
  };

  /** One clause, as the list of variants its field may take (a `'from' | 'to'` parameter gives two). */
  const clause = (call: ts.CallExpression, kind: 'where' | 'orderBy'): (QueryFilter | QueryOrder)[] | null => {
    const fields = strings(call.arguments[0]);
    if (!fields) return fail(call, `can't read the field name of ${kind}(); use a string literal or a string-literal type`), null;
    if (kind === 'orderBy') {
      const d = call.arguments[1] ? strings(call.arguments[1]) : ['asc'];
      if (!d || d.length !== 1) return fail(call, "can't read the orderBy() direction"), null;
      return fields.map((field) => ({ field, dir: d[0] === 'desc' ? 'desc' : 'asc' }));
    }
    const op = strings(call.arguments[1]);
    if (!op || op.length !== 1 || !OPS[op[0]]) return fail(call, "can't read the where() operator"), null;
    return fields.map((field) => ({ field, kind: OPS[op[0]] }));
  };

  /** The string values an expression can have: a literal, a const, or a parameter typed as a union of literals. */
  const strings = (e: ts.Expression | undefined): string[] | null => {
    if (!e) return null;
    if (ts.isStringLiteralLike(e)) return [e.text];
    if (ts.isIdentifier(e)) {
      const d = declarationOf(e.text, e);
      if (d && ts.isVariableDeclaration(d) && d.initializer) return strings(d.initializer);
      if (d && ts.isParameter(d) && d.type) return literalTypes(d.type);
    }
    return null;
  };
  const literalTypes = (t: ts.TypeNode): string[] | null => {
    if (ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal)) return [t.literal.text];
    if (ts.isUnionTypeNode(t)) {
      const all = t.types.map(literalTypes);
      return all.every((x) => x) ? all.flatMap((x) => x!) : null;
    }
    return null;
  };
  /** The nearest declaration of `name` in scope at `from` (parameters, then local and file-level consts/functions). */
  const declarationOf = (name: string, from: ts.Node): ts.Node | undefined => {
    for (let n: ts.Node | undefined = from; n; n = n.parent) {
      if (ts.isFunctionLike(n)) for (const p of n.parameters) if (ts.isIdentifier(p.name) && p.name.text === name) return p;
      if (ts.isBlock(n) || ts.isSourceFile(n)) {
        for (const st of n.statements) {
          if (ts.isVariableStatement(st)) {
            for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === name) return d;
          } else if (ts.isFunctionDeclaration(st) && st.name?.text === name) return st;
        }
      }
    }
    return undefined;
  };

  /** The collection id a query starts from: `x.collection('c')`, `collection(db, ..., 'c')`, or a const/helper that is one. */
  const collectionOf = (e: ts.Expression, depth = 0): { id: string; group: boolean } | null => {
    if (depth > 5) return null;
    if (ts.isParenthesizedExpression(e)) return collectionOf(e.expression, depth + 1);
    if (ts.isCallExpression(e)) {
      const callee = e.expression;
      const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : '';
      if (name === 'collection' || name === 'collectionGroup') {
        const last = e.arguments[e.arguments.length - 1];
        const id = last && ts.isStringLiteralLike(last) ? last.text : null;
        return id ? { id, group: name === 'collectionGroup' } : null;
      }
      if (ts.isIdentifier(callee)) {
        // A helper such as `const trades = (db) => db.collection('trades')`.
        const d = declarationOf(callee.text, e);
        const body = d && ts.isVariableDeclaration(d) && d.initializer && ts.isArrowFunction(d.initializer) ? d.initializer.body : undefined;
        if (body && ts.isExpression(body)) return collectionOf(body, depth + 1);
      }
      return null;
    }
    if (ts.isIdentifier(e)) {
      const d = declarationOf(e.text, e);
      if (d && ts.isVariableDeclaration(d) && d.initializer) return collectionOf(d.initializer, depth + 1);
    }
    return null;
  };

  /** All variants of a query: one per combination of clause variants. */
  const record = (node: ts.Node, base: ts.Expression, clauses: { call: ts.CallExpression; kind: 'where' | 'orderBy' }[]) => {
    const col = collectionOf(base);
    if (!col) return fail(node, "can't tell which collection the query reads; start it from collection('name') or a const that is one");
    let variants: { filters: QueryFilter[]; orders: QueryOrder[] }[] = [{ filters: [], orders: [] }];
    for (const c of clauses) {
      const options = clause(c.call, c.kind);
      if (!options) return;
      variants = variants.flatMap((v) =>
        options.map((o) => ('kind' in o ? { filters: [...v.filters, o], orders: v.orders } : { filters: v.filters, orders: [...v.orders, o] })),
      );
    }
    for (const v of variants) queries.push({ where: at(node), collection: col.id, group: col.group, ...v });
  };

  const visit = (n: ts.Node): void => {
    // Admin SDK chain: x.collection('c').where(...).orderBy(...). Handle it once, from its outermost clause.
    if (isChainCall(n) && !(ts.isPropertyAccessExpression(n.parent) && isChainCall(n.parent.parent))) {
      const clauses: { call: ts.CallExpression; kind: 'where' | 'orderBy' }[] = [];
      let cur: ts.Expression = n;
      while (isChainCall(cur)) {
        const access = cur.expression as ts.PropertyAccessExpression;
        clauses.unshift({ call: cur, kind: access.name.text as 'where' | 'orderBy' });
        cur = access.expression;
      }
      record(n, cur, clauses);
    }
    // Client chain: query(collection(db, 'c'), where(...), orderBy(...), ...).
    if (isModularCall(n, 'query')) {
      const clauses = n.arguments
        .filter((a): a is ts.CallExpression => isModularCall(a, 'where') || isModularCall(a, 'orderBy'))
        .map((call) => ({ call, kind: originalName((call.expression as ts.Identifier).text) as 'where' | 'orderBy' }));
      if (clauses.length) record(n, n.arguments[0], clauses);
    }
    // A where()/orderBy() outside query() (spread, variable) can't be tied to its query.
    if ((isModularCall(n, 'where') || isModularCall(n, 'orderBy')) && !(ts.isCallExpression(n.parent) && isModularCall(n.parent, 'query'))) {
      fail(n, 'where()/orderBy() outside a query(...) call; pass it to query() directly');
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return { queries, unreadable };
}

// ---------------------------------------------------------------- checking a query against the indexes

const DEFAULT_SINGLE = [{ order: 'ASCENDING' }, { order: 'DESCENDING' }, { arrayConfig: 'CONTAINS' }];

/** Why `q` has no usable index in `file`, or null when it has one. */
export function missingIndex(q: FoundQuery, file: IndexesFile): string | null {
  const scope = q.group ? 'COLLECTION_GROUP' : 'COLLECTION';
  const orders = q.orders.filter((o) => !q.filters.some((f) => f.field === o.field && f.kind === 'equality'));
  const fields = new Set([...q.filters.map((f) => f.field), ...orders.map((o) => o.field)]);
  const shape = describe(q);

  if (fields.size === 1) {
    const [field] = fields;
    const override = (file.fieldOverrides ?? []).find((o) => o.collectionGroup === q.collection && o.fieldPath === field);
    // Without an override, Firestore keeps its automatic single-field indexes (collection scope only).
    const have = override
      ? (override.indexes ?? []).filter((i) => (i.queryScope ?? 'COLLECTION') === scope)
      : scope === 'COLLECTION' ? DEFAULT_SINGLE : [];
    const need = q.filters.some((f) => f.kind === 'array')
      ? ['CONTAINS']
      : orders.length ? [orders[0].dir === 'desc' ? 'DESCENDING' : 'ASCENDING'] : ['ASCENDING', 'DESCENDING'];
    const ok = have.some((i) => need.includes(i.arrayConfig ?? i.order ?? ''));
    if (ok) return null;
    return override
      ? `${shape} needs a ${need.join(' or ')} index on ${q.collection}.${field} (${scope}), but its field override in firestore.indexes.json turns it off`
      : `${shape} needs a ${need.join(' or ')} index on ${q.collection}.${field} (${scope}); collection-group queries need a field override`;
  }

  // Several fields: a composite index, equality/array fields first (any order), then range and order fields in order.
  const head = q.filters.filter((f) => f.kind !== 'range');
  const tail: { field: string; dir: 'asc' | 'desc' | 'any' }[] = [...orders];
  for (const f of q.filters) if (f.kind === 'range' && !tail.some((t) => t.field === f.field)) tail.unshift({ field: f.field, dir: 'any' });
  const serves = (ix: { collectionGroup: string; queryScope?: string; fields: IndexField[] }) => {
    if (ix.collectionGroup !== q.collection || (ix.queryScope ?? 'COLLECTION') !== scope) return false;
    const fs = ix.fields.filter((f) => f.fieldPath !== '__name__');
    if (fs.length !== head.length + tail.length) return false;
    const lead = fs.slice(0, head.length);
    const headOk = head.every((h) =>
      lead.some((f) => f.fieldPath === h.field && (h.kind === 'array' ? f.arrayConfig === 'CONTAINS' : !!f.order)),
    );
    const tailOk = tail.every((t, i) => {
      const f = fs[head.length + i];
      return f.fieldPath === t.field && !!f.order && (t.dir === 'any' || f.order === (t.dir === 'desc' ? 'DESCENDING' : 'ASCENDING'));
    });
    return headOk && tailOk;
  };
  if ((file.indexes ?? []).some(serves)) return null;
  const want = [
    ...head.map((h) => `${h.field} ${h.kind === 'array' ? 'CONTAINS' : 'ASCENDING'}`),
    ...tail.map((t) => `${t.field} ${t.dir === 'desc' ? 'DESCENDING' : 'ASCENDING'}`),
  ].join(', ');
  return `${shape} needs a composite index on ${q.collection} (${scope}): ${want}`;
}

function describe(q: FoundQuery): string {
  const parts = [
    ...q.filters.map((f) => `${f.field} ${f.kind}`),
    ...q.orders.map((o) => `orderBy ${o.field} ${o.dir}`),
  ];
  return `query on ${q.collection} [${parts.join(', ')}]`;
}

// ---------------------------------------------------------------- the whole check

/** Problems for the repo at `root` against `indexes` (default: the repo's firestore.indexes.json), one line each. */
export function checkIndexes(root: string, indexes?: IndexesFile): { queries: FoundQuery[]; problems: string[] } {
  const file = indexes ?? (JSON.parse(readFileSync(join(root, 'firestore.indexes.json'), 'utf8')) as IndexesFile);
  const queries: FoundQuery[] = [];
  const problems: string[] = [];
  for (const dir of ['functions/src', 'web/src']) {
    for (const path of sourceFiles(join(root, dir))) {
      const label = relative(root, path).replace(/\\/g, '/');
      const found = findQueries(label, readFileSync(path, 'utf8'));
      queries.push(...found.queries);
      problems.push(...found.unreadable.map((u) => `${u.where}: ${u.reason}`));
    }
  }
  for (const q of queries) {
    const why = missingIndex(q, file);
    if (why) problems.push(`${q.where}: ${why}`);
  }
  return { queries, problems };
}
