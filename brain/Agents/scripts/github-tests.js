// The github-tester's tool (.claude/agents/github-tester.md). Run it inside the repo, with `gh` signed in.
//   node github-tests.js scan <commit> [file...]              leak check: every line added since origin/dev, merges included
//   node github-tests.js push <commit> <name> --workflow <yml> [--add <file>]... [--trailer <line>] [--replace]
//                                                             the workflow: a filled-in copy of ci-template.yml
//                                                             scan, then push the commit plus these files as ci/<name>
//   node github-tests.js report <run>                         jobs, counts and failures of a round
//   node github-tests.js save <run> <folder>                  wait for the round, then keep report, logs and JSON results
//   node github-tests.js log <run> "<job name>"               one job's log as plain text
// It pushes only to ci/*, and nothing when the scan has a hit. A hit is named by place and kind, never by its value.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, execFile } = require('child_process');

const BASE = 'origin/dev';
const big = { encoding: 'utf8', maxBuffer: 1 << 30 };
const git = (args, opts = {}) => execFileSync('git', args, { ...big, ...opts }).trimEnd();
const gh = (args) => new Promise((ok, no) => execFile('gh', args, big, (e, out) => (e ? no(e) : ok(out))));
const fail = (text) => { console.error(text); process.exit(1); };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const setting = (key) => { try { return git(['config', key]); } catch { return ''; } };

// ---- leak check

/** What must not be public. Names and the address of whoever runs this come from the computer, so none is written here. */
function kinds() {
  const email = setting('user.email');
  const own = [email, email.split('@')[0], os.userInfo().username, setting('user.name').split(' ').slice(1).pop()].filter((s) => s && s.length >= 4);
  return [
    ['own name or address', new RegExp(own.map(esc).join('|') || '(?!)', 'i')],
    ['private email address', /@(gmail|outlook|hotmail|yahoo|icloud)\./i],
    ['path with a user name', /[A-Z]:[\\/]+Users[\\/]|\/c\/Users\//i],
    ['Google key', /AIza[\w-]{20}/],
    ['private key', /BEGIN [A-Z ]*PRIVATE/],
    ['GitHub token', /gh[pousr]_[A-Za-z0-9]{20}|github_pat_\w{20}/],
    ['secret key', /sk-[a-z0-9]{8}/i],
    ['signed token', /eyJ[\w-]{20}/],
    ['picture in the text', /data:imag[e]/i],
    ['link to a private page', /claude\.ai\/(artifact|code|chat|share)/i],
  ];
}

/** Two things are fine: the public support address in the privacy notice, and code that builds a picture's address. */
function allowed() {
  const notice = git(['show', `${BASE}:web/src/app/core/privacy/privacy-notice.md`]);
  const support = [...new Set([...notice.matchAll(/mailto:([\w.+-]+@[\w.-]+\w)/g)].map((m) => m[1]))];
  if (support.length !== 1) fail(`Expected one support address in the privacy notice, found ${support.length}: nothing checked`);
  return [new RegExp(`(?<![\\w.+-])${esc(support[0])}(?![\\w-])`, 'g'), /data:imag[e]\/\w+;base64,\$\{\w+\}/g];
}

function scan(tip, extra = []) {
  const ks = kinds();
  const ok = allowed();
  const hits = new Set();
  const check = (line, where) => {
    const text = ok.reduce((t, r) => t.replace(r, ''), line);
    for (const [name, re] of ks) if (re.test(text)) hits.add(`${where}: ${name}`);
  };
  const diff = (text, label) => {
    let file = '';
    let columns = 1;
    let inHunk = false;
    for (const l of text.split('\n')) {
      if (l.startsWith('diff --')) { inHunk = false; continue; }
      if (!inHunk && l.startsWith('+++ ')) { file = l.slice(4).replace(/^b\//, ''); check(file, `${label} file name`); continue; }
      const at = /^(@@+) /.exec(l);
      if (at) { inHunk = true; columns = at[1].length - 1; continue; }
      if (inHunk && l.slice(0, columns).includes('+')) check(l.slice(columns), `${label} ${file}`);
      if (/^Binary files|^GIT binary patch/.test(l)) hits.add(`${label} ${file || l}: binary file`);
    }
  };
  // Commit by commit: a line that a later commit took out again would still be public. `-m` also shows what a merge itself
  // wrote, but a merge of dev then repeats dev's lines, so merges are read with `--cc` instead.
  for (const c of git(['rev-list', `${BASE}..${tip}`]).split('\n').filter(Boolean)) {
    const label = c.slice(0, 8);
    check(git(['show', '-s', '--format=%B', c]), `${label} commit message`);
    diff(git(['show', '--format=', '--cc', c]), label);
  }
  diff(git(['diff', `${BASE}...${tip}`]), 'whole diff');
  for (const f of extra) fs.readFileSync(f, 'utf8').split('\n').forEach((l) => check(l, path.basename(f)));
  if (hits.size) fail(`SCAN HIT, nothing pushed:\n  ${[...hits].join('\n  ')}`);
  console.log(`Leak check: ${tip.slice(0, 8)} is clean`);
}

// ---- push

async function push(commit, name, opts) {
  if (!/^[\w-]+$/.test(name ?? '')) fail('The name of the copy may have only letters, digits, - and _');
  if (!opts.workflow) fail('--workflow <yml> is missing');
  const tip = git(['rev-parse', '--verify', `${commit}^{commit}`]);
  git(['fetch', '-q', 'origin', 'dev']);
  const files = [opts.workflow, ...opts.add];
  const yml = fs.readFileSync(opts.workflow, 'utf8');
  if (!yml.includes(`ci/${name}'`)) fail(`The workflow doesn't start on ci/${name}`);
  if (/FILL-IN/.test(yml.replace(/^\s*#.*$/gm, ''))) fail('The workflow still has a FILL-IN: name the test files, or delete that job');
  if (/\bsecrets\b|:\s*write\b|write-all|\bdeploy\b/.test(yml) || !/^permissions:\s*\n\s+contents: read\s*$/m.test(yml)) fail('The workflow must only read, with no secrets and no deploy');
  scan(tip, files);

  const runs = JSON.parse(await gh(['run', 'list', '--branch', `ci/${name}`, '--limit', '5', '--json', 'databaseId,status']));
  const busy = runs.filter((r) => r.status !== 'completed').map((r) => r.databaseId);
  if (busy.length && !opts.replace) fail(`ci/${name} has a round going (${busy.join(', ')}); a push cancels it. Use another name, or --replace`);

  // A commit made in an index of its own: the worktree and its branch stay as they are.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'github-tests-'));
  const env = { ...process.env, GIT_INDEX_FILE: path.join(dir, 'index') };
  git(['read-tree', tip], { env });
  files.forEach((f, i) => {
    // Without CR: a Windows checkout has CRLF, which breaks a shell script on GitHub's machines.
    const blob = git(['hash-object', '-w', '--stdin'], { input: fs.readFileSync(f, 'utf8').replace(/\r/g, '') });
    const as = i === 0 ? '.github/workflows/web-tests.yml' : `.github/${/\.sh$|test-times/.test(f) ? 'scripts' : 'workflows'}/${path.basename(f)}`;
    git(['update-index', '--add', '--cacheinfo', `100644,${blob},${as}`], { env });
  });
  const there = new Set(git(['ls-files', '.github'], { env }).split('\n'));
  const missing = [...new Set(yml.match(/\.github\/[\w./-]+\.(?:sh|m?js)\b/g) ?? [])].filter((f) => !there.has(f));
  if (missing.length) fail(`The workflow uses ${missing.join(', ')}, which the copy doesn't have: name it with --add`);
  const message = ['The web tests workflow, for a test run only', opts.trailer].filter(Boolean).join('\n\n');
  const copy = git(['commit-tree', git(['write-tree'], { env }), '-p', tip, '-m', message]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(git(['diff', '--stat', tip, copy]));
  git(['push', '--force', 'origin', `${copy}:refs/heads/ci/${name}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  console.log(`Pushed ${tip.slice(0, 8)} as ci/${name} (${copy.slice(0, 8)})`);
}

// ---- read a round

const plain = (log) => log.replace(/\r/g, '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/^\uFEFF?[0-9TZ:.-]+Z /gm, '');
const jobLog = async (id) => plain(await gh(['api', '--allow-escape-sequences', `repos/{owner}/{repo}/actions/jobs/${id}/logs`]));
const round = async (run) => JSON.parse(await gh(['run', 'view', run, '--json', 'jobs,headSha,status,conclusion,createdAt,updatedAt,url']));

async function logs(jobs) {
  const todo = jobs.filter((j) => j.status === 'completed' && j.conclusion !== 'skipped');
  const out = new Map();
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let j = todo.shift(); j; j = todo.shift()) out.set(j, await jobLog(j.databaseId).catch(() => 'NO LOG'));
  }));
  return out;
}

function summary(r, got) {
  const min = (a, b) => ((new Date(b) - new Date(a)) / 60000).toFixed(1);
  const lines = [r.url, `${r.headSha.slice(0, 8)} ${r.status} ${r.conclusion || ''}, ${min(r.createdAt, r.updatedAt)} min with the queue`, ''];
  for (const j of r.jobs) {
    const log = got.get(j) ?? '';
    const counts = log.match(/^ +\d+ (failed|passed|skipped|flaky|did not run)\b|^ +(Test Files|Tests) .*$/gm) ?? [];
    lines.push(`${j.name} | ${j.status === 'completed' ? `${j.conclusion}, ${min(j.startedAt, j.completedAt)} min` : j.status} | ${counts.map((c) => c.trim().replace(/ +/g, ' ')).join(', ')}`);
    // A `test.fail` also shows the cross, though it counts as passed: read it against the counts above.
    for (const m of log.match(/^ +✘.*$|^ ?FAIL .*$/gm) ?? []) lines.push(`    ${m.trim().slice(0, 260)}`);
  }
  return lines.join('\n');
}

async function report(run) {
  const r = await round(run);
  console.log(summary(r, await logs(r.jobs)));
}

async function save(run, folder) {
  if (!folder) fail('The folder is missing');
  await gh(['run', 'watch', run, '--interval', '30']).catch(() => undefined);
  const r = await round(run);
  if (r.status !== 'completed') fail(`Round ${run} is ${r.status}: nothing saved`);
  const got = await logs(r.jobs);
  fs.mkdirSync(path.join(folder, 'logs'), { recursive: true });
  for (const [j, log] of got) fs.writeFileSync(path.join(folder, 'logs', `${j.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/-$/, '')}.log`), log);
  const text = summary(r, got);
  fs.writeFileSync(path.join(folder, `summary-${run}.txt`), text + '\n');
  const names = (await gh(['api', `repos/{owner}/{repo}/actions/runs/${run}/artifacts`, '--paginate', '--jq', '.artifacts[].name'])).split(/\r?\n/).filter((n) => n.startsWith('results-'));
  for (const n of names) await gh(['run', 'download', run, '-n', n, '-D', path.join(folder, 'json', n)]).catch((e) => console.log(`${n}: ${e.message.split('\n')[0]}`));
  console.log(`${text}\n\nSaved in ${folder}: ${got.size} logs, ${names.length} JSON results`);
}

// ---- start

const [what, ...rest] = process.argv.slice(2);
const opts = { add: [] };
const args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === '--replace') opts.replace = true;
  else if (rest[i] === '--add') opts.add.push(rest[++i]);
  else if (rest[i] === '--workflow' || rest[i] === '--trailer') opts[rest[i].slice(2)] = rest[++i];
  else args.push(rest[i]);
}
const commands = {
  scan: () => scan(git(['rev-parse', '--verify', `${args[0]}^{commit}`]), args.slice(1)),
  push: () => push(args[0], args[1], opts),
  report: () => report(args[0]),
  save: () => save(args[0], args[1]),
  log: async () => {
    const job = (await round(args[0])).jobs.find((j) => j.name === args[1]);
    if (!job) fail(`No job "${args[1]}" in round ${args[0]}`);
    process.stdout.write(await jobLog(job.databaseId));
  },
};
if (!commands[what] || !args.length) fail(fs.readFileSync(__filename, 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
Promise.resolve().then(commands[what]).catch((e) => fail(e.stderr || e.message));
