import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DEFAULT_MCP_URL = 'http://127.0.0.1:3002/mcp';

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
]);

function getUpstreamMcpUrl(): string {
  const configured = process.env.MOMKEN_MCP_URL?.trim();
  if (configured && configured.length > 0) {
    return configured.endsWith('/mcp')
      ? configured
      : `${configured.replace(/\/$/, '')}/mcp`;
  }
  const port = process.env.MOMKEN_MCP_PORT?.trim();
  if (port && port.length > 0) {
    return `http://127.0.0.1:${port}/mcp`;
  }
  return DEFAULT_MCP_URL;
}

function isConnectionRefusedError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const cause = (error as Error & { cause?: { code?: string } }).cause;
  return cause?.code === 'ECONNREFUSED' || error.message.includes('ECONNREFUSED');
}

async function fetchWithStartupRetry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const maxAttempts = 8;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fetch(url, init);
    } catch (error) {
      if (attempt < maxAttempts && isConnectionRefusedError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }
      throw error;
    }
  }
  throw new Error('Upstream MCP runtime unavailable');
}

async function proxyMcp(request: NextRequest): Promise<NextResponse> {
  const upstreamUrl = new URL(getUpstreamMcpUrl());
  upstreamUrl.search = request.nextUrl.search;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  const incomingHost =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const firstHost = incomingHost?.split(',')[0]?.trim();
  if (firstHost) {
    headers.set('x-forwarded-host', firstHost);
  }

  const incomingProto =
    request.headers.get('x-forwarded-proto') ??
    request.nextUrl.protocol.replace(/:$/, '');
  const firstProto = incomingProto?.split(',')[0]?.trim();
  if (firstProto) {
    headers.set('x-forwarded-proto', firstProto);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'DELETE' && method !== 'OPTIONS';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetchWithStartupRetry(upstreamUrl.toString(), {
      method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: 'manual',
    });
  } catch {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32000,
          message: 'Momken Auth MCP server is starting or unreachable',
        },
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  upstreamResponse.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });

  if (
    upstreamResponse.status === 202 ||
    upstreamResponse.status === 204 ||
    upstreamResponse.status === 304
  ) {
    return new NextResponse(null, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  }

  const contentType = upstreamResponse.headers.get('content-type') ?? '';
  if (contentType.includes('text/event-stream') && upstreamResponse.body) {
    return new NextResponse(upstreamResponse.body, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  }

  const responseBody = await upstreamResponse.arrayBuffer();
  return new NextResponse(responseBody, {
    status: upstreamResponse.status,
    headers: responseHeaders,
  });
}

export const GET = proxyMcp;
export const POST = proxyMcp;
export const DELETE = proxyMcp;
export const OPTIONS = proxyMcp;
