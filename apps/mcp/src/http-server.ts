import { randomUUID } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { createHttpGatewayClient, type McpGatewayClient } from './client.js';
import {
  DEFAULT_PROTOCOL_VERSION,
  handleJsonRpcMessage,
} from './protocol.js';

const PORT = Number(process.env.MOMKEN_MCP_PORT || process.env.PORT || '3002');
const HOST = process.env.MOMKEN_MCP_HOST || '127.0.0.1';
const API_URL = process.env.MOMKEN_API_URL || 'http://127.0.0.1:3001';
const MAX_BODY_BYTES = 1024 * 1024;
const SESSION_TTL_MS = 30 * 60 * 1000;

interface McpSessionRecord {
  id: string;
  createdAt: number;
  lastSeenAt: number;
  sseStreams: Set<ServerResponse>;
}

const sessions = new Map<string, McpSessionRecord>();

function extractBearerToken(request: IncomingMessage): string | undefined {
  const auth = request.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    return token.length > 0 ? token : undefined;
  }
  return undefined;
}

function getRequestHost(request: IncomingMessage): string | undefined {
  const forwarded = request.headers['x-forwarded-host'];
  const raw =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded) ??
    request.headers.host;
  return raw?.split(',')[0]?.trim().toLowerCase();
}

function isLocalhostHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '::1'
  );
}

async function isOriginAllowed(
  originHeader: string | undefined,
  request: IncomingMessage,
  gateway: McpGatewayClient,
  token: string | undefined,
): Promise<boolean> {
  if (!originHeader) return true;
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return false;
  }

  const requestHost = getRequestHost(request);
  if (requestHost && parsedOrigin.host.toLowerCase() === requestHost) {
    return true;
  }
  if (isLocalhostHost(parsedOrigin.hostname.toLowerCase())) {
    return true;
  }

  try {
    const manifest = await gateway.getManifest(token);
    return manifest.settings.allowedOrigins.some(
      (allowed) => allowed.toLowerCase() === parsedOrigin.origin.toLowerCase(),
    );
  } catch {
    return false;
  }
}

function setCorsHeaders(
  response: ServerResponse,
  originHeader: string | undefined,
): void {
  if (originHeader) {
    response.setHeader('access-control-allow-origin', originHeader);
    response.setHeader('vary', 'Origin');
  }
  response.setHeader('access-control-allow-methods', 'GET, POST, DELETE, OPTIONS');
  response.setHeader(
    'access-control-allow-headers',
    'authorization, content-type, accept, mcp-session-id, mcp-protocol-version',
  );
  response.setHeader(
    'access-control-expose-headers',
    'mcp-session-id, mcp-protocol-version',
  );
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string>,
): void {
  const serialized = JSON.stringify(body);
  response.statusCode = status;
  response.setHeader('content-type', 'application/json; charset=utf-8');
  response.setHeader('cache-control', 'no-store');
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      response.setHeader(key, value);
    }
  }
  response.end(serialized);
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error('Request payload exceeds 1 MiB limit');
    }
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw new Error('Empty request body');
  }
  return JSON.parse(raw) as unknown;
}

function pruneExpiredSessions(): void {
  const cutoff = Date.now() - SESSION_TTL_MS;
  for (const [id, session] of sessions.entries()) {
    if (session.lastSeenAt < cutoff && session.sseStreams.size === 0) {
      sessions.delete(id);
    }
  }
}

function getOrValidateSession(
  request: IncomingMessage,
  isInitialize: boolean,
): McpSessionRecord {
  pruneExpiredSessions();
  const headerId = request.headers['mcp-session-id'];
  const requestedId = Array.isArray(headerId) ? headerId[0] : headerId;

  if (requestedId) {
    const existing = sessions.get(requestedId);
    if (existing) {
      existing.lastSeenAt = Date.now();
      return existing;
    }
    if (!isInitialize) {
      const recreated: McpSessionRecord = {
        id: requestedId,
        createdAt: Date.now(),
        lastSeenAt: Date.now(),
        sseStreams: new Set(),
      };
      sessions.set(requestedId, recreated);
      return recreated;
    }
  }

  const created: McpSessionRecord = {
    id: randomUUID(),
    createdAt: Date.now(),
    lastSeenAt: Date.now(),
    sseStreams: new Set(),
  };
  sessions.set(created.id, created);
  return created;
}

const gateway = createHttpGatewayClient(API_URL);

const server = createServer((request, response) => {
  void handleHttpRequest(request, response).catch((error: unknown) => {
    process.stderr.write(
      `[momken-mcp] Unhandled request error: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    if (!response.headersSent) {
      sendJson(response, 500, {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32603, message: 'Internal server error' },
      });
    }
  });
});

async function handleHttpRequest(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const url = new URL(request.url ?? '/', `http://${HOST}:${PORT}`);
  const originHeader = request.headers.origin;
  const token = extractBearerToken(request);

  if (url.pathname === '/health' && request.method === 'GET') {
    sendJson(response, 200, {
      status: 'ok',
      service: 'momken-auth-mcp',
      transport: 'streamable-http',
      protocolVersion: DEFAULT_PROTOCOL_VERSION,
      apiUrl: API_URL,
      activeSessions: sessions.size,
    });
    return;
  }

  if (url.pathname !== '/mcp') {
    sendJson(response, 404, { error: 'Not Found' });
    return;
  }

  if (originHeader) {
    const allowed = await isOriginAllowed(originHeader, request, gateway, token);
    if (!allowed) {
      sendJson(response, 403, {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32003,
          message: `Origin ${originHeader} is not allowlisted for Momken Auth MCP`,
        },
      });
      return;
    }
    setCorsHeaders(response, originHeader);
  }

  if (request.method === 'OPTIONS') {
    response.statusCode = 204;
    response.end();
    return;
  }

  if (request.method === 'DELETE') {
    const headerId = request.headers['mcp-session-id'];
    const sessionId = Array.isArray(headerId) ? headerId[0] : headerId;
    if (sessionId) {
      const existing = sessions.get(sessionId);
      if (existing) {
        for (const stream of existing.sseStreams) {
          stream.end();
        }
        sessions.delete(sessionId);
      }
    }
    response.statusCode = 204;
    response.end();
    return;
  }

  if (request.method === 'GET') {
    const session = getOrValidateSession(request, false);
    response.statusCode = 200;
    response.setHeader('content-type', 'text/event-stream; charset=utf-8');
    response.setHeader('cache-control', 'no-cache, no-transform');
    response.setHeader('connection', 'keep-alive');
    response.setHeader('mcp-session-id', session.id);
    response.setHeader('mcp-protocol-version', DEFAULT_PROTOCOL_VERSION);

    session.sseStreams.add(response);
    response.write(': momken-auth-mcp stream connected\n\n');

    const heartbeat = setInterval(() => {
      if (!response.writableEnded) {
        response.write(': ping\n\n');
      }
    }, 25_000);
    heartbeat.unref();

    request.on('close', () => {
      clearInterval(heartbeat);
      session.sseStreams.delete(response);
    });
    return;
  }

  if (request.method !== 'POST') {
    sendJson(response, 405, { error: 'Method Not Allowed' });
    return;
  }

  let parsedBody: unknown;
  try {
    parsedBody = await readJsonBody(request);
  } catch (error) {
    sendJson(response, 400, {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32700,
        message:
          error instanceof Error ? error.message : 'Invalid JSON payload',
      },
    });
    return;
  }

  const messages = Array.isArray(parsedBody) ? parsedBody : [parsedBody];
  const isInitializeBatch = messages.some(
    (item) =>
      item &&
      typeof item === 'object' &&
      (item as Record<string, unknown>).method === 'initialize',
  );
  const session = getOrValidateSession(request, isInitializeBatch);

  const results = await Promise.all(
    messages.map((msg) => handleJsonRpcMessage(msg, gateway, token)),
  );
  const responses = results
    .map((item) => item.response)
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (responses.length === 0) {
    response.statusCode = 202;
    response.setHeader('mcp-session-id', session.id);
    response.setHeader('mcp-protocol-version', DEFAULT_PROTOCOL_VERSION);
    response.end();
    return;
  }

  const highestErrorStatus = results.reduce(
    (acc, item) => (item.httpStatus >= 400 ? item.httpStatus : acc),
    200,
  );
  const body = Array.isArray(parsedBody) ? responses : responses[0];
  sendJson(response, highestErrorStatus, body, {
    'mcp-session-id': session.id,
    'mcp-protocol-version': DEFAULT_PROTOCOL_VERSION,
  });
}

server.listen(PORT, HOST, () => {
  process.stdout.write(
    `[momken-mcp] Streamable HTTP MCP server listening on http://${HOST}:${PORT}/mcp -> API ${API_URL}\n`,
  );
});
