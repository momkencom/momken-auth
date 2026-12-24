import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import {
  assertSameOriginForCookieMutation,
  extractSessionToken,
} from '../auth/admin.guard.js';
import { AuthService } from '../auth/auth.service.js';
import { FederationCallbackDto } from './federation.dto.js';
import { FederationService } from './federation.service.js';

export const OAUTH_STATE_COOKIE = 'oauth_state_nonce';
const OAUTH_STATE_COOKIE_PATH = '/auth/callback';

@Controller('auth')
export class FederationController {
  constructor(
    private readonly federation: FederationService,
    private readonly auth: AuthService,
  ) {}

  @Get('sso/providers')
  listPublicProviders() {
    return this.federation.listPublicProviders();
  }

  @Get('sso/:provider/url')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async beginLoginAuthorization(
    @Req() request: Request,
    @Param('provider') provider: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.federation.beginAuthorization(provider, 'login');
    response.cookie(
      OAUTH_STATE_COOKIE,
      result.nonce,
      this.buildStateCookieOptions(request, result.expiresAt),
    );
    return { url: result.url, expiresAt: result.expiresAt.toISOString() };
  }

  @Post('sso/:provider/step-up/url')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async beginStepUpAuthorization(
    @Req() request: Request,
    @Param('provider') provider: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { principalId, sessionId } = await this.requireSession(request);
    const result = await this.federation.beginAuthorization(
      provider,
      'step_up',
      principalId,
      sessionId,
    );
    response.cookie(
      OAUTH_STATE_COOKIE,
      result.nonce,
      this.buildStateCookieOptions(request, result.expiresAt),
    );
    return { url: result.url, expiresAt: result.expiresAt.toISOString() };
  }

  @Post('sso/:provider/link/url')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async beginLinkAuthorization(
    @Req() request: Request,
    @Param('provider') provider: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { principalId } = await this.requireSession(request);
    const result = await this.federation.beginAuthorization(
      provider,
      'link',
      principalId,
    );
    response.cookie(
      OAUTH_STATE_COOKIE,
      result.nonce,
      this.buildStateCookieOptions(request, result.expiresAt),
    );
    return { url: result.url, expiresAt: result.expiresAt.toISOString() };
  }

  @Post('sso/callback')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  exchangeCallback(@Body() body: FederationCallbackDto) {
    return this.federation.handleCallback({
      code: body.code,
      state: body.state,
      error: body.error,
      cookieNonce: body.cookieNonce,
    });
  }

  @Get('identities')
  async listIdentities(@Req() request: Request) {
    const { principalId } = await this.requireSession(request);
    return this.federation.listLinkedIdentities(principalId);
  }

  @Delete('identities/:provider')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async unlinkIdentity(
    @Req() request: Request,
    @Param('provider') provider: string,
  ) {
    const { principalId } = await this.requireSession(request);
    return this.federation.unlinkIdentity(principalId, provider);
  }

  private async requireSession(request: Request): Promise<{
    principalId: string;
    role: string;
    sessionId: string;
  }> {
    const { token, viaCookie } = extractSessionToken(request);
    if (!token) throw new UnauthorizedException('Authentication required');
    if (viaCookie) {
      assertSameOriginForCookieMutation(request);
    }
    return this.auth.authenticateSession(token);
  }

  private isHttpsRequest(request: Request): boolean {
    if (request.secure) return true;
    const forwardedProto = request.headers['x-forwarded-proto'];
    const proto = Array.isArray(forwardedProto)
      ? forwardedProto[0]
      : forwardedProto;
    if (proto?.split(',')[0]?.trim().toLowerCase() === 'https') {
      return true;
    }
    const origin = request.headers.origin;
    if (typeof origin === 'string' && origin.startsWith('https://')) {
      return true;
    }
    return process.env.NODE_ENV === 'production';
  }

  private buildStateCookieOptions(
    request: Request,
    expiresAt: Date,
  ): CookieOptions {
    const isHttps = this.isHttpsRequest(request);
    // Unpartitioned SameSite=None; Secure so the top-level OAuth popup sends oauth_state_nonce
    return {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      path: OAUTH_STATE_COOKIE_PATH,
      expires: expiresAt,
    };
  }
}
