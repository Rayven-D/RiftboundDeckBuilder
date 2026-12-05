// SPEC-010 v0.27 SYNC-170 (H-831): the one-time migration of existing usernames to unique names.
// Not a deployed function: run by the CLI in ./migrate-usernames.ts (RJ, with admin credentials) and by the functions
// emulator tests. Idempotent: a second run changes nothing. Reports counts and released uids only, never a name.
import type { Auth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { checkUsername, usernameKey } from '../../../shared/username';

/** One account that holds a username. Times are ms since epoch, or null when missing. */
export interface HolderRow {
  uid: string;
  /** The stored name, exactly as stored. */
  username: string;
  /** Firebase Auth `metadata.creationTime` (SYNC-170 (c)). */
  authCreated: number | null;
  /** `users/{uid}.createdAt`, the tie-break. */
  createdAt: number | null;
}

export interface MigrationPlan {
  /** The earliest holder of each key keeps it; `create` = the index document must be written. */
  keep: { uid: string; key: string; name: string; create: boolean }[];
  /** Every other holder, and every name that fails today's SYNC-153 check (SYNC-170 (e), (f)). */
  release: { uid: string; old: string }[];
}

export interface MigrationReport {
  /** Names kept (the account keeps its username and holds the index document). */
  kept: number;
  /** Of those, index documents this run created (0 on a re-run). */
  indexCreated: number;
  released: number;
  /** `users` documents with no username. */
  skipped: number;
  /** The uids whose name was released (SYNC-170 (h)); never their names. */
  releasedUids: string[];
  write: boolean;
}

/**
 * SYNC-170 (c): earliest first. The smaller Auth creation time; if either is missing or they are equal, the earlier
 * `createdAt`; then the smaller uid.
 */
export function earlier(a: HolderRow, b: HolderRow): number {
  if (a.authCreated !== null && b.authCreated !== null && a.authCreated !== b.authCreated) return a.authCreated - b.authCreated;
  if (a.createdAt !== null && b.createdAt !== null && a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0;
}

/**
 * SYNC-170 (b) to (f), pure. `index` maps each existing `usernames/{key}` to its uid: an existing claim wins (d), and
 * then every holder that is not that uid loses the name.
 */
export function planUsernameMigration(holders: readonly HolderRow[], index: ReadonlyMap<string, string>): MigrationPlan {
  const plan: MigrationPlan = { keep: [], release: [] };
  const byKey = new Map<string, HolderRow[]>();
  for (const h of holders) {
    const check = checkUsername(h.username);
    // (f) a legacy name that fails today's check is released. The key comes from the normalized form (SYNC-167).
    if (!check.ok) {
      plan.release.push({ uid: h.uid, old: h.username });
      continue;
    }
    const key = usernameKey(check.value);
    byKey.set(key, [...(byKey.get(key) ?? []), h]);
  }
  for (const [key, group] of [...byKey.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const claimed = index.get(key);
    const sorted = [...group].sort(earlier);
    const winner = claimed !== undefined ? sorted.find((h) => h.uid === claimed) : sorted[0];
    if (winner) plan.keep.push({ uid: winner.uid, key, name: winner.username, create: claimed === undefined });
    for (const h of sorted) if (h !== winner) plan.release.push({ uid: h.uid, old: h.username });
  }
  return plan;
}

function ms(v: unknown): number | null {
  return v instanceof Timestamp ? v.toMillis() : null;
}

/** Firebase Auth creation times by uid (`listUsers`, 1,000 per page). */
async function authCreationTimes(auth: Auth): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  let pageToken: string | undefined;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const u of page.users) {
      const t = Date.parse(u.metadata.creationTime);
      if (!Number.isNaN(t)) out.set(u.uid, t);
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return out;
}

/** Reads every `users/{uid}` and the index. Returns the holders, the skipped count and the index. */
async function scan(db: Firestore, auth: Auth): Promise<{ holders: HolderRow[]; skipped: number; index: Map<string, string> }> {
  const created = await authCreationTimes(auth);
  const users = await db.collection('users').get();
  const holders: HolderRow[] = [];
  let skipped = 0;
  for (const d of users.docs) {
    const username: unknown = d.get('username');
    if (typeof username !== 'string') {
      skipped++;
      continue;
    }
    holders.push({ uid: d.id, username, authCreated: created.get(d.id) ?? null, createdAt: ms(d.get('createdAt')) });
  }
  const index = new Map<string, string>();
  for (const d of (await db.collection('usernames').get()).docs) {
    const uid: unknown = d.get('uid');
    if (typeof uid === 'string') index.set(d.id, uid);
  }
  return { holders, skipped, index };
}

function releaseUpdate(old: string) {
  return {
    username: FieldValue.delete(),
    usernameReleased: old,
    updatedAt: FieldValue.serverTimestamp(),
    syncedAt: FieldValue.serverTimestamp(),
  };
}

/**
 * Applies one key's part of the plan in a transaction that re-reads the index document and every holder, so a claim
 * or rename made since the scan is respected (a holder whose name changed is left alone).
 */
async function applyKey(db: Firestore, key: string, holders: HolderRow[]): Promise<MigrationPlan> {
  return db.runTransaction(async (tx) => {
    const keyRef = db.collection('usernames').doc(key);
    const refs = holders.map((h) => db.collection('users').doc(h.uid));
    const [keySnap, ...snaps] = await tx.getAll(keyRef, ...refs);
    const fresh = holders.filter((h, i) => snaps[i]!.exists && snaps[i]!.get('username') === h.username);
    const index = new Map<string, string>();
    if (keySnap!.exists && typeof keySnap!.get('uid') === 'string') index.set(key, keySnap!.get('uid') as string);
    const plan = planUsernameMigration(fresh, index);
    for (const k of plan.keep) {
      if (k.create) tx.set(keyRef, { uid: k.uid, name: k.name, claimedAt: FieldValue.serverTimestamp() });
    }
    for (const r of plan.release) tx.update(db.collection('users').doc(r.uid), releaseUpdate(r.old));
    return plan;
  });
}

/** A name that fails the check: released in its own transaction if it is still stored unchanged. */
async function applyInvalid(db: Firestore, h: HolderRow): Promise<boolean> {
  return db.runTransaction(async (tx) => {
    const ref = db.collection('users').doc(h.uid);
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get('username') !== h.username) return false;
    tx.update(ref, releaseUpdate(h.username));
    return true;
  });
}

/** SYNC-170: scan, plan, and (only with `write`) apply. Without `write` nothing is written: a dry run. */
export async function migrateUsernames(db: Firestore, auth: Auth, opts: { write: boolean }): Promise<MigrationReport> {
  const { holders, skipped, index } = await scan(db, auth);
  const plan = planUsernameMigration(holders, index);
  if (!opts.write) {
    return {
      kept: plan.keep.length,
      indexCreated: plan.keep.filter((k) => k.create).length,
      released: plan.release.length,
      skipped,
      releasedUids: plan.release.map((r) => r.uid).sort(),
      write: false,
    };
  }
  const report: MigrationReport = { kept: 0, indexCreated: 0, released: 0, skipped, releasedUids: [], write: true };
  const groups = new Map<string, HolderRow[]>();
  for (const h of holders) {
    const check = checkUsername(h.username);
    if (!check.ok) {
      if (await applyInvalid(db, h)) {
        report.released++;
        report.releasedUids.push(h.uid);
      }
      continue;
    }
    const key = usernameKey(check.value);
    groups.set(key, [...(groups.get(key) ?? []), h]);
  }
  for (const [key, group] of groups) {
    const done = await applyKey(db, key, group);
    report.kept += done.keep.length;
    report.indexCreated += done.keep.filter((k) => k.create).length;
    report.released += done.release.length;
    report.releasedUids.push(...done.release.map((r) => r.uid));
  }
  report.releasedUids.sort();
  return report;
}

/** The CLI arguments: `--project <id>` (required, no default) and `--write` (without it: a dry run). */
export function parseArgs(argv: readonly string[]): { project: string; write: boolean } | string {
  let project: string | null = null;
  let write = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--write') write = true;
    else if (a === '--project') project = argv[++i] ?? null;
    else if (a?.startsWith('--project=')) project = a.slice('--project='.length);
    else return `Unknown argument: ${a}`;
  }
  if (!project) return 'Missing --project <projectId> (there is no default, so it never runs against the wrong project).';
  return { project, write };
}
