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
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  assertSameOriginForCookieMutation,
  extractSessionToken,
} from '../auth/admin.guard.js';
import { AuthService } from '../auth/auth.service.js';
import {
  AuthorizeContextQueryDto,
  AuthorizeDto,
  IntrospectTokenDto,
  RevokeTokenDto,
  TokenExchangeDto,
} from './oauth.dto.js';
import { OAuthService } from './oauth.service.js';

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
  getAuthorizeContext(@Query() query: AuthorizeContextQueryDto) {
    return this.oauth.getAuthorizeContext({
      clientId: query.clientId,
      redirectUri: query.redirectUri,
      scope: query.scope,
      codeChallenge: query.codeChallenge,
      codeChallengeMethod: query.codeChallengeMethod,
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
}
