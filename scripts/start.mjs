import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const apiDir = resolve(rootDir, 'apps/api');
const mcpDir = resolve(rootDir, 'apps/mcp');
const adminDir = resolve(rootDir, 'apps/admin');
const nextBin = resolve(adminDir, 'node_modules/.bin/next');
const fallbackNextBin = resolve(rootDir, 'node_modules/.bin/next');

const apiPort = process.env.MOMKEN_API_PORT || '3001';
const mcpPort = process.env.MOMKEN_MCP_PORT || '3002';
const mcpHost = process.env.MOMKEN_MCP_HOST || '127.0.0.1';
const adminPort = process.env.PORT || '3000';
const apiUrl = process.env.MOMKEN_API_URL || `http://127.0.0.1:${apiPort}`;
const mcpUrl = process.env.MOMKEN_MCP_URL || `http://${mcpHost}:${mcpPort}/mcp`;
const resolvedNextBin = existsSync(nextBin) ? nextBin : fallbackNextBin;

const isProduction = process.env.NODE_ENV === 'production';
const authEncryptionKey =
  process.env.AUTH_ENCRYPTION_KEY ||
  (isProduction ? undefined : 'BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=');

if (isProduction && !authEncryptionKey) {
  process.stderr.write(
    'AUTH_ENCRYPTION_KEY must be set when NODE_ENV=production.\n',
  );
  process.exit(1);
}

const apiProcess = spawn('node', ['--no-warnings', 'dist/main'], {
  cwd: apiDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    ...(authEncryptionKey ? { AUTH_ENCRYPTION_KEY: authEncryptionKey } : {}),
    PORT: apiPort,
    MOMKEN_MCP_PORT: mcpPort,
    MOMKEN_MCP_URL: mcpUrl,
  },
});

const mcpProcess = spawn('node', ['--no-warnings', 'dist/http-server.js'], {
  cwd: mcpDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    MOMKEN_MCP_HOST: mcpHost,
    MOMKEN_MCP_PORT: mcpPort,
    MOMKEN_API_URL: apiUrl,
  },
});

const adminProcess = spawn(
  resolvedNextBin,
  ['start', '-p', adminPort, '-H', '0.0.0.0'],
  {
    cwd: adminDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: adminPort,
      MOMKEN_API_URL: apiUrl,
      MOMKEN_MCP_URL: mcpUrl,
    },
  },
);

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!apiProcess.killed) apiProcess.kill('SIGTERM');
  if (!mcpProcess.killed) mcpProcess.kill('SIGTERM');
  if (!adminProcess.killed) adminProcess.kill('SIGTERM');
  setTimeout(() => process.exit(exitCode), 150).unref();
}

apiProcess.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 1);
  }
});

mcpProcess.on('exit', (code) => {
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
