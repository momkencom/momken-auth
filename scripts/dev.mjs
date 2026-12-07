import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const apiDir = resolve(rootDir, 'apps/api');
const adminDir = resolve(rootDir, 'apps/admin');
const nextBin = resolve(adminDir, 'node_modules/.bin/next');
const fallbackNextBin = resolve(rootDir, 'node_modules/.bin/next');

const apiPort = process.env.MOMKEN_API_PORT || '3001';
const adminPort = process.env.PORT || '3000';
const apiUrl = process.env.MOMKEN_API_URL || `http://127.0.0.1:${apiPort}`;

const buildResult = spawnSync('npm', ['run', 'build', '--workspace=apps/api'], {
  cwd: rootDir,
  stdio: 'inherit',
  env: process.env,
});

if (buildResult.status !== 0) {
  process.exit(buildResult.status ?? 1);
}

const resolvedNextBin = existsSync(nextBin) ? nextBin : fallbackNextBin;

const apiProcess = spawn('node', ['--no-warnings', 'dist/main'], {
  cwd: apiDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: apiPort,
  },
});

const adminProcess = spawn(
  resolvedNextBin,
  ['dev', '-p', adminPort, '-H', '0.0.0.0'],
  {
    cwd: adminDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: adminPort,
      MOMKEN_API_URL: apiUrl,
    },
  },
);

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!apiProcess.killed) apiProcess.kill('SIGTERM');
  if (!adminProcess.killed) adminProcess.kill('SIGTERM');
  setTimeout(() => process.exit(exitCode), 150).unref();
}

apiProcess.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 1);
  }
});

adminProcess.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 1);
  }
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
