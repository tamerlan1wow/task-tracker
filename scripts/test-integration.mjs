import 'dotenv/config';
import { spawn } from 'node:child_process';
import { access, readdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';

// Only this dedicated local database may receive integration fixtures/migrations.
const target = process.env.TEST_DATABASE_URL;
if (!target) throw new Error('Set TEST_DATABASE_URL explicitly to a local task_tracker_test database.');
let url;
try { url = new URL(target); } catch { throw new Error('Invalid TEST_DATABASE_URL.'); }
const identity = value => {
  try { const u = new URL(value); const host = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) ? 'loopback' : u.hostname; return `${host}:${u.port || '5432'}${decodeURIComponent(u.pathname)}`; }
  catch { return ''; }
};
if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    decodeURIComponent(url.pathname) !== '/task_tracker_test' ||
    identity(target) === identity(process.env.DATABASE_URL)) {
  throw new Error('Tests require local task_tracker_test, distinct from DATABASE_URL. No commands were run.');
}
const base = 'http://localhost:3100';
const env = {
  ...process.env, DATABASE_URL: target, TEST_DATABASE_URL: target,
  TEST_BUILD_DIR: '.next-test', TEST_BASE_URL: base,
  AUTH_URL: base, NEXTAUTH_URL: base, AUTH_TRUST_HOST: 'true',
  AUTH_SECRET: process.env.TEST_AUTH_SECRET || 'local-test-only-never-use-in-production-0123456789',
  NEXT_TELEMETRY_DISABLED: '1',
};
const children = new Set();
function start(args) {
  const child = spawn(process.execPath, args, {
    cwd: process.cwd(), env, stdio: 'inherit', detached: process.platform !== 'win32',
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}
function run(args) {
  return new Promise((accept, reject) => {
    const child = start(args);
    child.once('error', reject);
    child.once('exit', (code, signal) => code === 0 ? accept() :
      reject(new Error(`Command failed (${signal || code}): ${args[0]}`)));
  });
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') {
    await new Promise(resolveStop => {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
      killer.once('error', resolveStop); killer.once('exit', resolveStop);
    });
  } else {
    try { process.kill(-child.pid, 'SIGTERM'); } catch {}
    await Promise.race([new Promise(done => child.once('exit', done)), delay(3000)]);
    if (child.exitCode === null && child.signalCode === null) {
      try { process.kill(-child.pid, 'SIGKILL'); } catch {}
    }
  }
}
// Next writes next-env.d.ts even with a custom tsconfigPath. Restore exact prior bytes.
let declarationSnapshot;
async function snapshotDeclarations() {
  try { declarationSnapshot = { content: await readFile('next-env.d.ts') }; }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    declarationSnapshot = { content: null };
  }
}
async function restoreDeclarations() {
  if (!declarationSnapshot) return;
  if (declarationSnapshot.content === null) {
    try { await unlink('next-env.d.ts'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  } else {
    await writeFile('next-env.d.ts', declarationSnapshot.content);
  }
  declarationSnapshot = undefined;
}
async function cleanup() {
  await Promise.all([...children].map(stop));
  await restoreDeclarations();
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => { cleanup().finally(() => process.exit(1)); });
}
async function ensureFreePort() {
  await new Promise((accept, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(new Error('Port 3100 is occupied. Existing processes will not be stopped.')));
    probe.listen(3100, () => probe.close(accept));
  });
}
async function waitReady(child) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error('Test server exited before readiness.');
    try {
      const response = await fetch(base + '/login', { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch {}
    await delay(500);
  }
  throw new Error('Test server readiness timed out.');
}
try {
  await ensureFreePort();
  // Client generation belongs to installation; never replace a DLL used by the running app.
  await run([resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy']);
  if (process.argv.includes('--reuse-build')) {
    if (process.env.CI) throw new Error('--reuse-build is for local debugging only. CI must build current source.');
    await access(resolve('.next-test/BUILD_ID'));
    console.log('Reusing existing .next-test build; source changes are not rebuilt.');
  } else {
    await snapshotDeclarations();
    try {
      await run([resolve('node_modules/next/dist/bin/next'), 'build']);
    } finally {
      await restoreDeclarations();
    }
  }
  const server = start([resolve('node_modules/next/dist/bin/next'), 'start', '--hostname', 'localhost', '--port', '3100']);
  await waitReady(server);
  if (!process.argv.includes('--browser') || process.argv.includes('--all')) {
    const unit = new Set(['estimate-formula.mjs', 'start-date-calculation.mjs', 'remaining-time.mjs', 'work-forecast.mjs', 'deadline-label.mjs']);
    const tests = (await readdir('tests')).filter(name => name.endsWith('.mjs') && !unit.has(name)).sort();
    if (!tests.length) throw new Error('No integration tests found.');
    await run(['--import', 'tsx', '--test', '--test-concurrency=1', ...tests.map(name => 'tests/' + name)]);
  }
  if (process.argv.includes('--browser') || process.argv.includes('--all')) {
    await run(['tests/ux-browser.cjs']);
    await run(['tests/notes-notifications-ui.cjs']);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await cleanup();
}
