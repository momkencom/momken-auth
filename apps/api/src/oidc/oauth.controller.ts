import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import {
  assertSameOriginForCookieMutation,
  extractSessionToken,
  SESSION_COOKIE,
} from '../auth/admin.guard.js';
import { AuthService } from '../auth/auth.service.js';
import {
  AuthorizeContextQueryDto,
  AuthorizeDto,
  IntrospectTokenDto,
  LogoutRequestDto,
  RevokeTokenDto,
  TokenExchangeDto,
} from './oauth.dto.js';
import { OAuthService } from './oauth.service.js';

const COOKIE_PATH = '/v1';

function parseBasicCredentials(request: Request): {
  clientId?: string;
  clientSecret?: string;
} {
  const header = request.headers.authorization;
  if (!header?.startsWith('Basic ')) return {};
  const decoded = Buffer.from(header.slice(6).trim(), 'base64').toString(
    'utf8',
  );
  const separator = decoded.indexOf(':');
  if (separator < 1) return {};
  return {
    clientId: decodeURIComponent(decoded.slice(0, separator)),
    clientSecret: decodeURIComponent(decoded.slice(separator + 1)),
  };
}

@Controller('oauth')
export class OAuthController {
  constructor(
    private readonly oauth: OAuthService,
    private readonly auth: AuthService,
  ) {}

  @Get('authorize/context')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async getAuthorizeContext(
    @Req() request: Request,
    @Query() query: AuthorizeContextQueryDto,
  ) {
    let principalId: string | undefined;
    const { token } = extractSessionToken(request);
    if (token) {
      try {
        const session = await this.auth.authenticateSession(token);
        principalId = session.principalId;
      } catch {
        principalId = undefined;
      }
    }
    return this.oauth.getAuthorizeContext({
      clientId: query.clientId,
      redirectUri: query.redirectUri,
      scope: query.scope,
      codeChallenge: query.codeChallenge,
      codeChallengeMethod: query.codeChallengeMethod,
      prompt: query.prompt,
      principalId,
    });
  }

  @Post('authorize')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async authorize(@Req() request: Request, @Body() body: AuthorizeDto) {
    const { token, viaCookie } = extractSessionToken(request);
    if (!token) throw new UnauthorizedException('Authentication required');
    if (viaCookie) {
      assertSameOriginForCookieMutation(request);
    }
    const session = await this.auth.authenticateSession(token);
    return this.oauth.authorize(session.principalId, body);
  }

  @Post('token')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  exchangeToken(@Req() request: Request, @Body() body: TokenExchangeDto) {
    const basic = parseBasicCredentials(request);
    const grantType = body.grantType ?? body.grant_type;
    if (!grantType) {
      throw new BadRequestException('grantType is required');
    }
    return this.oauth.exchangeToken({
      grantType,
      clientId: basic.clientId ?? body.clientId ?? body.client_id,
      clientSecret:
        basic.clientSecret ?? body.clientSecret ?? body.client_secret,
      code: body.code,
      redirectUri: body.redirectUri ?? body.redirect_uri,
      codeVerifier: body.codeVerifier ?? body.code_verifier,
      refreshToken: body.refreshToken ?? body.refresh_token,
      scope: body.scope,
    });
  }

  @Get('userinfo')
  userinfo(@Req() request: Request) {
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Bearer access token required');
    }
    const token = authorization.slice(7).trim();
    if (!token) throw new UnauthorizedException('Bearer access token required');
    return this.oauth.getUserInfo(token);
  }

  @Post('revoke')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async revoke(@Req() request: Request, @Body() body: RevokeTokenDto) {
    const basic = parseBasicCredentials(request);
    let isAdminSession = false;
    const { token, viaCookie } = extractSessionToken(request);
    if (token && !basic.clientId && !body.clientId && !body.client_id) {
      if (viaCookie) {
        assertSameOriginForCookieMutation(request);
      }
      const session = await this.auth.authenticateSession(token);
      isAdminSession = session.role === 'admin';
    }
    return this.oauth.revokeToken({
      token: body.token,
      clientId: basic.clientId ?? body.clientId ?? body.client_id,
      clientSecret:
        basic.clientSecret ?? body.clientSecret ?? body.client_secret,
      isAdminSession,
    });
  }

  @Post('introspect')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async introspect(@Req() request: Request, @Body() body: IntrospectTokenDto) {
    const basic = parseBasicCredentials(request);
    let isAdminSession = false;
    const { token, viaCookie } = extractSessionToken(request);
    if (token && !basic.clientId && !body.clientId && !body.client_id) {
      if (viaCookie) {
        assertSameOriginForCookieMutation(request);
      }
      const session = await this.auth.authenticateSession(token);
      isAdminSession = session.role === 'admin';
    }
    return this.oauth.introspectToken({
      token: body.token,
      clientId: basic.clientId ?? body.clientId ?? body.client_id,
      clientSecret:
        basic.clientSecret ?? body.clientSecret ?? body.client_secret,
      isAdminSession,
    });
  }

  @Get('logout/context')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async getLogoutContext(
    @Req() request: Request,
    @Query() query: LogoutRequestDto,
  ) {
    const resolved = await this.oauth.resolveLogoutRequest({
      idTokenHint: query.id_token_hint ?? query.idTokenHint,
      clientId: query.client_id ?? query.clientId,
      postLogoutRedirectUri:
        query.post_logout_redirect_uri ?? query.postLogoutRedirectUri,
      state: query.state,
    });
    const sessionProfile = await this.resolveActiveProfile(request);
    return {
      clientId: resolved.clientId,
      clientName: resolved.clientName,
      hasVerifiedHint: resolved.hasVerifiedHint,
      postLogoutRedirectUri: resolved.postLogoutRedirectUri,
      redirectUrl: resolved.redirectUrl,
      signedIn: sessionProfile !== null,
      signedInEmail: sessionProfile?.email ?? null,
    };
  }

  @Get('logout')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async getLogout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Query() query: LogoutRequestDto,
  ) {
    const resolved = await this.oauth.resolveLogoutRequest({
      idTokenHint: query.id_token_hint ?? query.idTokenHint,
      clientId: query.client_id ?? query.clientId,
      postLogoutRedirectUri:
        query.post_logout_redirect_uri ?? query.postLogoutRedirectUri,
      state: query.state,
    });
    const sessionInfo = await this.resolveActiveSessionInfo(request);
    const canExecuteWithoutPrompt =
      sessionInfo === null ||
      (resolved.hasVerifiedHint &&
        resolved.hintSubject === sessionInfo.subject);

    if (!canExecuteWithoutPrompt) {
      const uiTarget = new URLSearchParams();
      if (resolved.clientId) uiTarget.set('client_id', resolved.clientId);
      if (resolved.postLogoutRedirectUri) {
        uiTarget.set('post_logout_redirect_uri', resolved.postLogoutRedirectUri);
      }
      if (query.state) uiTarget.set('state', query.state);
      const queryString = uiTarget.toString();
      response.redirect(
        302,
        queryString ? `/oauth/logout?${queryString}` : '/oauth/logout',
      );
      return;
    }

    if (sessionInfo) {
      await this.auth.logout(sessionInfo.token);
    }
    response.clearCookie(SESSION_COOKIE, this.buildCookieOptions(request));
    await this.oauth.recordRpLogout({
      principalId: sessionInfo?.principalId ?? null,
      clientId: resolved.clientId,
      postLogoutRedirectUri: resolved.postLogoutRedirectUri,
      hasVerifiedHint: resolved.hasVerifiedHint,
    });

    const acceptsHtml =
      typeof request.headers.accept === 'string' &&
      request.headers.accept.includes('text/html');
    if (resolved.redirectUrl) {
      response.redirect(302, resolved.redirectUrl);
      return;
    }
    if (acceptsHtml) {
      response.redirect(302, '/oauth/logout?logged_out=1');
      return;
    }
    return {
      loggedOut: true,
      redirectUrl: resolved.redirectUrl,
    };
  }

  @Post('logout')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async postLogout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: LogoutRequestDto,
  ) {
    const { token, viaCookie } = extractSessionToken(request);
    if (viaCookie) {
      assertSameOriginForCookieMutation(request);
    }
    const resolved = await this.oauth.resolveLogoutRequest({
      idTokenHint: body.id_token_hint ?? body.idTokenHint,
      clientId: body.client_id ?? body.clientId,
      postLogoutRedirectUri:
        body.post_logout_redirect_uri ?? body.postLogoutRedirectUri,
      state: body.state,
    });

    let principalId: string | null = null;
    if (token) {
      try {
        const session = await this.auth.authenticateSession(token);
        principalId = session.principalId;
      } catch {
        principalId = null;
      }
      await this.auth.logout(token);
    }
    response.clearCookie(SESSION_COOKIE, this.buildCookieOptions(request));
    await this.oauth.recordRpLogout({
      principalId,
      clientId: resolved.clientId,
      postLogoutRedirectUri: resolved.postLogoutRedirectUri,
      hasVerifiedHint: resolved.hasVerifiedHint,
    });

    return {
      loggedOut: true,
      redirectUrl: resolved.redirectUrl,
    };
  }

  private async resolveActiveSessionInfo(request: Request): Promise<{
    token: string;
    principalId: string;
    subject: string;
    email: string | null;
  } | null> {
    const { token } = extractSessionToken(request);
    if (!token) return null;
    try {
      const session = await this.auth.authenticateSession(token);
      const [profile, subject] = await Promise.all([
        this.auth.getPrincipalProfile(session.principalId),
        this.oauth.getPrincipalSubject(session.principalId),
      ]);
      if (!subject) return null;
      return {
        token,
        principalId: session.principalId,
        subject,
        email: profile.email,
      };
    } catch {
      return null;
    }
  }

  private async resolveActiveProfile(request: Request): Promise<{
    principalId: string;
    email: string | null;
  } | null> {
    const info = await this.resolveActiveSessionInfo(request);
    if (!info) return null;
    return { principalId: info.principalId, email: info.email };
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

  private buildCookieOptions(request: Request): CookieOptions {
    const isHttps = this.isHttpsRequest(request);
    if (isHttps) {
      return {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        partitioned: true,
        path: COOKIE_PATH,
      };
    }
    return {
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: COOKIE_PATH,
    };
  }
}
