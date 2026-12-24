import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DEFAULT_API_URL = 'http://127.0.0.1:3001';
const OAUTH_STATE_COOKIE = 'oauth_state_nonce';
const OAUTH_STATE_COOKIE_PATH = '/auth/callback';
const SESSION_COOKIE = 'momken_auth_session';
const SESSION_COOKIE_PATH = '/v1';

interface ApiCallbackSuccess {
  ok: true;
  intent: 'login' | 'link' | 'step_up';
  provider: string;
  sessionToken?: string;
  expiresAt?: string;
  autoLinked?: boolean;
  stepUpValidUntil?: string;
}

interface ApiCallbackError {
  message?: string | string[];
  error?: string;
}

function getUpstreamBaseUrl(): string {
  const configured = process.env.MOMKEN_API_URL?.trim();
  const base =
    configured && configured.length > 0 ? configured : DEFAULT_API_URL;
  return base.replace(/\/+$/, '');
}

function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const firstProto = forwardedProto?.split(',')[0]?.trim().toLowerCase();
  if (firstProto === 'https') return true;
  if (request.nextUrl.protocol === 'https:') return true;
  const appUrl =
    process.env.APP_URL?.trim() || process.env.APP_PUBLIC_URL?.trim() || '';
  return appUrl.startsWith('https://') || process.env.NODE_ENV === 'production';
}

function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
  meta?: {
    intent?: 'login' | 'link' | 'step_up';
    provider?: string;
    autoLinked?: boolean;
    stepUpValidUntil?: string;
  },
): string {
  const payload = success
    ? {
        type: 'OAUTH_AUTH_SUCCESS',
        ...(meta?.intent ? { intent: meta.intent } : {}),
        ...(meta?.provider ? { provider: meta.provider } : {}),
        ...(meta?.autoLinked ? { autoLinked: true } : {}),
        ...(meta?.stepUpValidUntil
          ? { stepUpValidUntil: meta.stepUpValidUntil }
          : {}),
      }
    : {
        type: 'OAUTH_AUTH_ERROR',
        error: errorMessage || 'Authentication failed',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Authentication complete. This window will close automatically.'
    : 'Authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="referrer" content="no-referrer" />
    <title>Authentication</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; color: #0d0d0d; background: #ffffff;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p style="font-size: 14px; text-align: center; padding: 24px;">${statusText}</p>
  </body>
</html>`;
}

function extractMessage(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    return 'Authentication failed';
  }
  const record = payload as ApiCallbackError;
  if (Array.isArray(record.message) && record.message.length > 0) {
    return String(record.message[0]);
  }
  if (typeof record.message === 'string' && record.message.trim().length > 0) {
    return record.message;
  }
  if (typeof record.error === 'string' && record.error.trim().length > 0) {
    return record.error;
  }
  return 'Authentication failed';
}

function clearStateCookie(response: NextResponse, isHttps: boolean): NextResponse {
  response.cookies.set(OAUTH_STATE_COOKIE, '', {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: OAUTH_STATE_COOKIE_PATH,
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const isHttps = isHttpsRequest(request);
  const code = request.nextUrl.searchParams.get('code') ?? undefined;
  const state = request.nextUrl.searchParams.get('state') ?? undefined;
  const error = request.nextUrl.searchParams.get('error') ?? undefined;
  const cookieNonce = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  const htmlHeaders = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  };

  if (error || !code || !state || !cookieNonce) {
    const message =
      error === 'access_denied'
        ? 'Sign-in was cancelled'
        : error || 'Invalid OAuth state';
    return clearStateCookie(
      new NextResponse(renderOAuthCallbackHtml(false, message), {
        status: 400,
        headers: htmlHeaders,
      }),
      isHttps,
    );
  }

  try {
    const apiResponse = await fetch(
      `${getUpstreamBaseUrl()}/v1/auth/sso/callback`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ code, state, cookieNonce }),
        cache: 'no-store',
      },
    );

    const payload = (await apiResponse.json().catch(() => null)) as
      | ApiCallbackSuccess
      | ApiCallbackError
      | null;

    if (!apiResponse.ok || !payload || !('ok' in payload) || !payload.ok) {
      const status = apiResponse.status >= 400 && apiResponse.status < 500 ? 400 : 500;
      return clearStateCookie(
        new NextResponse(
          renderOAuthCallbackHtml(false, extractMessage(payload)),
          { status, headers: htmlHeaders },
        ),
        isHttps,
      );
    }

    const response = new NextResponse(
      renderOAuthCallbackHtml(true, undefined, {
        intent: payload.intent,
        provider: payload.provider,
        autoLinked: payload.autoLinked,
        stepUpValidUntil: payload.stepUpValidUntil,
      }),
      {
        status: 200,
        headers: htmlHeaders,
      },
    );

    if (
      payload.intent === 'login' &&
      payload.sessionToken &&
      payload.expiresAt
    ) {
      // Unpartitioned SameSite=None; Secure so top-level popup cookies remain readable inside the iframe
      response.cookies.set(SESSION_COOKIE, payload.sessionToken, {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? 'none' : 'strict',
        path: SESSION_COOKIE_PATH,
        expires: new Date(payload.expiresAt),
      });
    }

    return clearStateCookie(response, isHttps);
  } catch {
    // Avoid 502/503/504 (intercepted by AI Studio Nginx warmup page)
    return clearStateCookie(
      new NextResponse(
        renderOAuthCallbackHtml(false, 'Unable to complete sign-in'),
        { status: 500, headers: htmlHeaders },
      ),
      isHttps,
    );
  }
}
