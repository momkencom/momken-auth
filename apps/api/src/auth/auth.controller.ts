import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import {
  LoginDto,
  MfaChallengeDto,
  PasswordResetDto,
  PasswordResetRequestDto,
  RegisterDto,
  VerifyEmailDto,
  TotpCodeDto,
  TotpEnrollDto,
} from './auth.dto.js';

const SESSION_COOKIE = 'momken_auth_session';
const COOKIE_PATH = '/v1/auth';

function getCookie(request: Request, name: string): string | undefined {
  return (request as Request & { cookies?: Record<string, string> }).cookies?.[
    name
  ];
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @Post('verify-email')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  verifyEmail(@Body() body: VerifyEmailDto) {
    return this.auth.verifyEmail(body.token);
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(body);
    if (result.kind === 'mfa_challenge') {
      return {
        mfaRequired: true,
        challengeToken: result.challengeToken,
        expiresAt: result.expiresAt,
      };
    }
    this.setSessionCookie(response, result.token, result.expiresAt);
    return { authenticated: true, expiresAt: result.expiresAt };
  }

  @Get('mfa/totp/status')
  async getTotpStatus(@Req() request: Request) {
    const principalId = await this.requirePrincipal(request);
    return this.auth.getTotpStatus(principalId);
  }

  @Post('mfa/totp/enroll')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async beginTotpEnrollment(
    @Req() request: Request,
    @Body() body: TotpEnrollDto,
  ) {
    const principalId = await this.requirePrincipal(request);
    return this.auth.beginTotpEnrollment(principalId, body.currentPassword);
  }

  @Post('mfa/totp/confirm')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async confirmTotpEnrollment(
    @Req() request: Request,
    @Body() body: TotpCodeDto,
  ) {
    const sessionToken = getCookie(request, SESSION_COOKIE);
    if (!sessionToken)
      throw new UnauthorizedException('Authentication required');
    const session = await this.auth.authenticateSession(sessionToken);
    return this.auth.confirmTotpEnrollment(
      session.principalId,
      body.code,
      sessionToken,
    );
  }

  @Post('mfa/totp/challenge')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async completeMfaChallenge(
    @Body() body: MfaChallengeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.auth.completeMfaChallenge(body.challengeToken, {
      code: body.code,
      recoveryCode: body.recoveryCode,
    });
    this.setSessionCookie(response, session.token, session.expiresAt);
    return { authenticated: true, expiresAt: session.expiresAt };
  }

  @Post('password-reset/request')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  requestPasswordReset(@Body() body: PasswordResetRequestDto) {
    return this.auth.requestPasswordReset(body.email);
  }

  @Post('password-reset/confirm')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() body: PasswordResetDto) {
    return this.auth.resetPassword(body.token, body.newPassword);
  }

  @Get('me')
  async me(@Req() request: Request) {
    const token = getCookie(request, SESSION_COOKIE);
    if (!token) throw new UnauthorizedException('Authentication required');
    return this.auth.authenticateSession(token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = getCookie(request, SESSION_COOKIE);
    if (token) await this.auth.logout(token);
    response.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: COOKIE_PATH,
    });
  }

  private async requirePrincipal(request: Request): Promise<string> {
    const token = getCookie(request, SESSION_COOKIE);
    if (!token) throw new UnauthorizedException('Authentication required');
    const session = await this.auth.authenticateSession(token);
    return session.principalId;
  }

  private setSessionCookie(
    response: Response,
    token: string,
    expiresAt: Date,
  ): void {
    response.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: COOKIE_PATH,
      expires: expiresAt,
    });
  }
}
