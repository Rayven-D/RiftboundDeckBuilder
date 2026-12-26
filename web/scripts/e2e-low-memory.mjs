#!/usr/bin/env node
// `npm run e2e:emulators:low-memory -- <file name ...>` (H-1845): the named e2e/*.emu.ts files against a finished build
// instead of `ng serve`, for a PC with little memory. Why, and what it needs: brain/05-Services/Browser Tests.md.
// Exit code: the test's; 1 = not started or a step failed; 2 = too little free memory; 130 = Ctrl+C.
// Limits: E2E_START_GB (4.5), E2E_STOP_GB (1), E2E_STOP_SECONDS (20). Port of the app: E2E_PORT (4320).
import { execFile, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { freemem, tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const GB = 2 ** 30;
const gb = (bytes) => (bytes / GB).toFixed(2);
const say = (text) => console.log(`low-memory: ${text}`);

/** A reason to stop, with the exit code. */
class Stop extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

// ---- Pure parts (tested in src/tooling/e2e-low-memory.spec.ts)

/** The given names as file names from `available`; the names that match none in `unknown`. */
export function pickFiles(names, available) {
  const full = names.map((name) => (name.endsWith('.emu.ts') ? name : `${name}.emu.ts`));
  return { files: available.filter((file) => full.includes(file)), unknown: names.filter((_, i) => !available.includes(full[i])) };
}

/** The major version in the output of `java -version` ("21.0.1" -> 21, "1.8.0" -> 8), or 0. */
export function javaMajor(text) {
  const [, first, second] = /version "(\d+)(?:\.(\d+))?/.exec(text) ?? [];
  return Number((first === '1' ? second : first) ?? 0);
}

/** Tells whether free memory has been under `limit` for `ms` in a row. */
export function memoryWatch(limit, ms) {
  let since = null;
  return (free, now) => {
    if (free >= limit) since = null;
    else since ??= now;
    return since !== null && now - since >= ms;
  };
}

/**
 * The processes in `list` ({ pid, ppid, start }) that are in `known` (pid -> start) or descend from one that is, also when
 * the parent has ended. The start time tells a reused pid from the process that had it before.
 */
export function ownProcesses(list, known) {
  const running = new Map(list.map((p) => [p.pid, p.start]));
  const own = new Map(known);
  for (let found = true; found; ) {
    found = false;
    for (const p of list) {
      const parentStart = own.get(p.ppid);
      if (own.get(p.pid) === p.start || parentStart === undefined || p.start < parentStart) continue;
      if ((running.get(p.ppid) ?? parentStart) !== parentStart) continue;
      own.set(p.pid, p.start);
      found = true;
    }
  }
  return list.filter((p) => own.get(p.pid) === p.start);
}

// ---- What was started, and stopping it

const children = new Set(); // still running, started here
const known = new Map(); // pid -> start time of everything seen in their process trees
let tempDir = null;
let timer = null;
let snapshot = null;
let stopped = null;
let lowest = Infinity;
let stopNow;
const stopSignal = new Promise((_, reject) => (stopNow = reject));
stopSignal.catch(() => {});

function stop(reason) {
  stopped ??= reason;
  stopNow(stopped);
}

/** All processes on this PC, or [] if they can't be read. */
function processes() {
  const [command, args] = isWindows
    ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate | Where-Object CreationDate | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId) $(([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds())" }']]
    : ['ps', ['-A', '-o', 'pid=,ppid=,lstart=']];
  return new Promise((done) => {
    execFile(command, args, { timeout: 30_000, windowsHide: true, maxBuffer: 2 ** 24, env: { ...process.env, LC_ALL: 'C' } }, (error, out) => {
      const rows = error ? [] : out.trim().split(/\r?\n/);
      done(
        rows.map((row) => {
          const [, pid, ppid, start] = /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(row) ?? [];
          return { pid: Number(pid), ppid: Number(ppid), start: isWindows ? Number(start) : Date.parse(start) };
        }),
      );
    });
  });
}

/** Remembers the process trees, so that a process that outlives its parent (the emulator's java) is still known as ours. */
async function remember() {
  const list = await processes();
  // A child that has not ended still owns its pid.
  for (const p of list) if ([...children].some((child) => child.pid === p.pid)) known.set(p.pid, p.start);
  for (const p of ownProcesses(list, known)) known.set(p.pid, p.start);
}

/** Checks the memory every second and remembers the process trees after 3 s and then every 30 s. */
function startWatch(limits) {
  const tooLow = memoryWatch(limits.stop, limits.seconds * 1000);
  let ticks = 0;
  timer = setInterval(() => {
    const free = freemem();
    lowest = Math.min(lowest, free);
    if (tooLow(free, Date.now())) stop(new Stop(`stopped: free memory was under ${gb(limits.stop)} GB for ${limits.seconds} s (now ${gb(free)} GB)`, 2));
    if (ticks++ % 30 === 2) snapshot = remember();
  }, 1000);
}

/** Starts a program from web/. With `shell`, `command` is the whole line: fixed text and checked file names only. */
export function start(command, args = [], shell = false) {
  if (stopped) throw stopped;
  // Its own process group outside Windows, so the group can be ended. No stdin, so cmd never asks "Terminate batch job?".
  const child = spawn(command, args, { cwd: webDir, shell, stdio: ['ignore', 'inherit', 'inherit'], detached: !isWindows });
  children.add(child);
  const ended = new Promise((done) => {
    child.once('error', (error) => {
      children.delete(child);
      say(`${command}: ${error.message}`);
      done(1);
    });
    child.once('exit', (code) => {
      children.delete(child);
      done(code ?? 1);
    });
  });
  return { child, ended };
}

/** Runs `work` and prints one line with its time and the free memory. */
export async function step(name, work) {
  const before = freemem();
  const began = Date.now();
  lowest = before;
  try {
    return await Promise.race([stopSignal, work()]);
  } finally {
    say(`${name}: ${Math.round((Date.now() - began) / 1000)} s, free ${gb(before)} -> ${gb(freemem())} GB, lowest ${gb(lowest)} GB`);
  }
}

async function mustPass(name, ...command) {
  const code = await step(name, () => start(...command).ended);
  if (code !== 0) throw new Stop(`${name} failed (exit code ${code})`, 1);
}

function needMemory(bytes, what) {
  const free = freemem();
  if (free < bytes) throw new Stop(`${what} not started: ${gb(free)} GB memory free, ${gb(bytes)} GB needed`, 2);
}

/** The one folder the clean-up deletes. */
export const makeTempDir = () => (tempDir = mkdtempSync(join(tmpdir(), 'rift-e2e-')));

/** Whether something listens on this port of this PC. */
async function inUse(port) {
  const answers = ['127.0.0.1', '::1'].map(
    (host) =>
      new Promise((done) => {
        const socket = connect({ port, host, timeout: 1000 });
        const end = (answer) => {
          socket.destroy();
          done(answer);
        };
        socket.once('connect', () => end(true)).once('error', () => end(false)).once('timeout', () => end(false));
      }),
  );
  return (await Promise.all(answers)).includes(true);
}

async function busyPorts(ports) {
  const busy = await Promise.all(ports.map(inUse));
  return ports.filter((_, i) => busy[i]);
}

/** Ends only what was started here, deletes the build, and says which ports are not free. */
async function cleanUp(ports) {
  clearInterval(timer);
  for (const { pid } of children) {
    if (isWindows) spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else kill(-pid);
  }
  await snapshot;
  const left = ownProcesses(await processes(), known);
  for (const { pid } of left) kill(pid);
  if (left.length) say(`ended ${left.length} process(es) that outlived their parent`);
  if (tempDir) {
    try {
      rmSync(tempDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch (error) {
      say(`could not delete ${tempDir}: ${error.message}`);
    }
  }
  let busy = await busyPorts(ports);
  for (let i = 0; busy.length && i < 5; i++) {
    await sleep(1000);
    busy = await busyPorts(ports);
  }
  say(busy.length ? `NOT free: port ${busy.join(', ')}` : `ports ${ports.join(', ')} are free`);
}

function kill(pid) {
  try {
    process.kill(pid, 'SIGKILL');
  } catch {
    // already ended
  }
}

/** Runs `work`; afterwards, however it ends, stops everything it started. Returns the exit code. */
export async function guarded(limits, ports, work) {
  // From another program Windows sends no SIGTERM: it ends this process at once, without the clean-up.
  for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129], ['SIGBREAK', 130]]) {
    if (signal !== 'SIGBREAK' || isWindows) process.on(signal, () => stop(new Stop(`stopped by ${signal}`, code)));
  }
  startWatch(limits);
  try {
    return await Promise.race([stopSignal, work()]);
  } catch (error) {
    say(error instanceof Stop ? error.message : error.stack);
    return error.code > 0 ? error.code : 1;
  } finally {
    stopped ??= new Stop('ended');
    await cleanUp(ports);
  }
}

// ---- The run

function setting(name, fallback) {
  const value = Number(process.env[name] || fallback);
  if (!(value >= 0)) throw new Stop(`${name} is not a number: ${process.env[name]}`);
  return value;
}

export const readLimits = () => ({
  start: setting('E2E_START_GB', 4.5) * GB,
  stop: setting('E2E_STOP_GB', 1) * GB,
  seconds: setting('E2E_STOP_SECONDS', 20),
});

async function main(names) {
  const available = readdirSync(join(webDir, 'e2e')).filter((file) => /^[\w.-]+\.emu\.ts$/.test(file));
  const { files, unknown } = pickFiles(names, available);
  if (!names.length || unknown.length) {
    const problem = names.length ? `no such test: ${unknown.join(', ')}` : 'give the name of one or more tests';
    throw new Stop(`${problem}. There are:\n  ${available.join('\n  ')}`);
  }

  const limits = readLimits();
  const port = setting('E2E_PORT', 4320);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Stop(`E2E_PORT is not a port: ${port}`);
  const ports = [port, 9099, 8080, 5001]; // the app, and Auth, Firestore and Functions as in firebase.json

  if (process.env.JAVA_HOME) process.env.PATH = join(process.env.JAVA_HOME, 'bin') + delimiter + process.env.PATH;
  const java = javaMajor(spawnSync('java', ['-version'], { encoding: 'utf8' }).stderr ?? '');
  if (java < 21) throw new Stop(`the Firestore emulator needs Java 21 or newer, found ${java || 'none'}: set JAVA_HOME or PATH`);

  const busy = await busyPorts(ports);
  if (busy.length) throw new Stop(`port ${busy.join(', ')} is already in use, maybe by another session: nothing started`);
  needMemory(limits.start, 'build');

  process.env.FUNCTIONS_DISCOVERY_TIMEOUT ??= '60'; // as e2e-emulators.mjs
  process.env.CI = '1';
  process.env.E2E_BASE_URL = `http://localhost:${port}`; // the Playwright config then starts no `ng serve`

  return guarded(limits, ports, async () => {
    await mustPass('functions build', 'npm --prefix ../functions run build', [], true);
    const out = join(makeTempDir(), 'dist');
    const ng = createRequire(import.meta.url).resolve('@angular/cli/bin/ng.js');
    await mustPass('app build', process.execPath, [ng, 'build', '--configuration', 'emulators', '--source-map=false', '--output-path', out]);
    needMemory(limits.start, 'test');
    await step('server', async () => {
      const server = start(process.execPath, ['../brain/Agents/scripts/static-server.mjs', join(out, 'browser'), String(port)]);
      for (let i = 0; i < 60 && children.has(server.child); i++) {
        if (await fetch(process.env.E2E_BASE_URL).then((r) => r.ok, () => false)) return;
        await sleep(500);
      }
      throw new Stop('the server for the build did not answer');
    });
    const test = `npx playwright test --config playwright.emulators.config.ts --trace off ${files.join(' ')}`;
    return step('test', () => start(`firebase --config ../firebase.json emulators:exec --only auth,firestore,functions --project demo-rift-builder "${test}"`, [], true).ended);
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = await main(process.argv.slice(2)).catch((error) => {
    say(error instanceof Stop ? error.message : error.stack);
    return error instanceof Stop ? error.code : 1;
  });
}
