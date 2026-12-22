import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';

export const SESSION_COOKIE = 'momken_auth_session';

export type AuthenticatedRequest = Request & {
  cookies?: Record<string, string>;
  principal?: { principalId: string; role: string };
};

export function extractSessionToken(request: Request): {
  token: string | undefined;
  viaCookie: boolean;
} {
  const authorization = request.headers.authorization;
  if (authorization?.startsWith('Bearer ')) {
    const bearer = authorization.slice(7).trim();
    if (bearer.length > 0) return { token: bearer, viaCookie: false };
  }
  const cookieToken = (
    request as Request & { cookies?: Record<string, string> }
  ).cookies?.[SESSION_COOKIE];
  return { token: cookieToken, viaCookie: Boolean(cookieToken) };
}

export function assertSameOriginForCookieMutation(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  const origin = request.headers.origin;
  if (!origin) {
    throw new ForbiddenException(
      'Origin header required for cookie-authenticated mutations',
    );
  }
  const forwardedHost = request.headers['x-forwarded-host'];
  const rawHost =
    (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) ??
    request.headers.host;
  const hostHeader = rawHost?.split(',')[0]?.trim();
  if (!hostHeader) {
    throw new ForbiddenException('Unable to verify request origin');
  }
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.host !== hostHeader) {
      throw new ForbiddenException('Cross-origin request rejected');
    }
  } catch (error) {
    if (error instanceof ForbiddenException) throw error;
    throw new ForbiddenException('Invalid Origin header');
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { token, viaCookie } = extractSessionToken(request);
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }
    if (viaCookie) {
      assertSameOriginForCookieMutation(request);
    }
    const session = await this.auth.authenticateSession(token);
    if (session.role !== 'admin') {
      throw new ForbiddenException('Administrator privileges required');
    }
    if (await this.auth.isAdminStrongAuthRequired()) {
      const hasStrongAuth = await this.auth.hasStrongAuthFactor(
        session.principalId,
      );
      if (!hasStrongAuth) {
        throw new ForbiddenException(
          'Administrator strong authentication (TOTP or passkey) is required by security policy',
        );
      }
    }
    request.principal = session;
    return true;
  }
}
