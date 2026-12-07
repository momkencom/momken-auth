import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DEFAULT_API_URL = 'http://127.0.0.1:3001';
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

function getUpstreamBaseUrl(): string {
  const configured = process.env.MOMKEN_API_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_URL;
  return base.replace(/\/$/, '');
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
  const maxAttempts = 12;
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
  throw new Error('Upstream API unavailable');
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  const upstreamUrl = new URL(
    `${getUpstreamBaseUrl()}/v1/${path.map((segment) => encodeURIComponent(segment)).join('/')}`,
  );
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
  const hasBody = method !== 'GET' && method !== 'HEAD';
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
        statusCode: 502,
        message: 'Momken Auth API service is starting or unreachable',
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  upstreamResponse.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP_RESPONSE_HEADERS.has(lower) && lower !== 'set-cookie') {
      responseHeaders.set(key, value);
    }
  });

  const getSetCookie = (
    upstreamResponse.headers as Headers & { getSetCookie?: () => string[] }
  ).getSetCookie;
  if (typeof getSetCookie === 'function') {
    for (const cookie of getSetCookie.call(upstreamResponse.headers)) {
      responseHeaders.append('set-cookie', cookie);
    }
  } else {
    const singleCookie = upstreamResponse.headers.get('set-cookie');
    if (singleCookie) {
      responseHeaders.append('set-cookie', singleCookie);
    }
  }

  if (upstreamResponse.status === 204 || upstreamResponse.status === 304) {
    return new NextResponse(null, {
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

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
