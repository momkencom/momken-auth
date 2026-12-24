import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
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
} from './admin.guard.js';
import { AuthService } from './auth.service.js';
import { PasskeyService } from '../passkeys/passkey.service.js';
import {
  PasskeyAuthenticationFinishDto,
  PasskeyRegistrationFinishDto,
  PasskeyRegistrationOptionsDto,
  PasskeyRenameDto,
  PasskeyRevokeDto,
} from '../passkeys/passkey.dto.js';
import {
  AdminBootstrapDto,
  ChangePasswordDto,
  LoginDto,
  MfaChallengeDto,
  PasswordResetDto,
  PasswordResetRequestDto,
  QrLoginCodeDto,
  QrLoginPollDto,
  RecoveryCodesRegenerateDto,
  RegisterDto,
  ResendVerificationDto,
  TotpCodeDto,
  TotpDisableDto,
  TotpEnrollDto,
  UpdateProfileDto,
  VerifyEmailDto,
} from './auth.dto.js';

const COOKIE_PATH = '/v1';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passkeys: PasskeyService,
  ) {}

  @Get('admin/bootstrap')
  getAdminBootstrapStatus() {
    return this.auth.getAdminBootstrapStatus();
  }

  @Get('password-policy')
  getPasswordPolicy() {
    return this.auth.getPasswordPolicy();
  }

  @Get('step-up/status')
  async getStepUpStatus(@Req() request: Request) {
    const { principalId, sessionId } = await this.requireSession(request);
    return this.auth.getStepUpStatus(principalId, sessionId);
  }

  @Post('step-up/passkey/options')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async beginPasskeyStepUp(@Req() request: Request) {
    const { principalId } = await this.requireSession(request);
    return this.passkeys.beginStepUpAuthentication(principalId);
  }

  @Post('step-up/passkey/verify')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async finishPasskeyStepUp(
    @Req() request: Request,
    @Body() body: PasskeyAuthenticationFinishDto,
  ) {
    const { principalId, sessionId } = await this.requireSession(request);
    return this.passkeys.finishStepUpAuthentication(
      principalId,
      sessionId,
      body.challengeId,
      body.response,
    );
  }

  @Post('admin/bootstrap')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  bootstrapAdmin(@Body() body: AdminBootstrapDto) {
    return this.auth.bootstrapAdmin(body.password, body.displayName);
  }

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

  @Post('verify-email/resend')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  resendVerificationEmail(@Body() body: ResendVerificationDto) {
    return this.auth.resendVerificationEmail(body.email);
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async login(
    @Req() request: Request,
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
    this.setSessionCookie(request, response, result.token, result.expiresAt);
    return { authenticated: true, expiresAt: result.expiresAt };
  }

  @Post('qr/create')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  createQrLogin(@Req() request: Request) {
    const userAgent =
      typeof request.headers['user-agent'] === 'string'
        ? request.headers['user-agent']
        : undefined;
    return this.auth.createQrLoginSession(userAgent);
  }

  @Post('qr/poll')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async pollQrLogin(
    @Req() request: Request,
    @Body() body: QrLoginPollDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.pollQrLogin(
      body.qrSessionId,
      body.pollSecret,
    );
    if (result.status === 'authenticated') {
      this.setSessionCookie(request, response, result.token, result.expiresAt);
      return { status: 'authenticated' as const, expiresAt: result.expiresAt };
    }
    return result;
  }

  @Get('qr/inspect')
  async inspectQrLogin(@Req() request: Request, @Query('code') code?: string) {
    await this.requireSession(request);
    if (!code || code.length < 32 || code.length > 128) {
      throw new BadRequestException('Valid QR sign-in code is required');
    }
    return this.auth.inspectQrLoginCode(code);
  }

  @Post('qr/approve')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async approveQrLogin(@Req() request: Request, @Body() body: QrLoginCodeDto) {
    const { principalId } = await this.requireSession(request);
    return this.auth.approveQrLogin(principalId, body.code);
  }

  @Post('qr/deny')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async denyQrLogin(@Req() request: Request, @Body() body: QrLoginCodeDto) {
    const { principalId } = await this.requireSession(request);
    return this.auth.denyQrLogin(principalId, body.code);
  }

  @Post('passkeys/registration/options')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async beginPasskeyRegistration(
    @Req() request: Request,
    @Body() body: PasskeyRegistrationOptionsDto,
  ) {
    const { principalId, sessionId } = await this.requireSession(request);
    return this.passkeys.beginRegistration(
      principalId,
      { currentPassword: body.currentPassword, sessionId },
      body.authenticatorAttachment,
    );
  }

  @Post('passkeys/registration/verify')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  async finishPasskeyRegistration(
    @Req() request: Request,
    @Body() body: PasskeyRegistrationFinishDto,
  ) {
    const { principalId } = await this.requireSession(request);
    return this.passkeys.finishRegistration(
      principalId,
      body.challengeId,
      body.response,
      body.name,
    );
  }

  @Post('passkeys/authentication/options')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  beginPasskeyAuthentication() {
    return this.passkeys.beginAuthentication();
  }

  @Post('passkeys/authentication/verify')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async finishPasskeyAuthentication(
    @Req() request: Request,
    @Body() body: PasskeyAuthenticationFinishDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.passkeys.finishAuthentication(
      body.challengeId,
      body.response,
    );
    this.setSessionCookie(request, response, session.token, session.expiresAt);
    return { authenticated: true, expiresAt: session.expiresAt };
  }

  @Get('passkeys')
  async listPasskeys(@Req() request: Request) {
    const { principalId } = await this.requireSession(request);
    return this.passkeys.listCredentials(principalId);
  }

  @Patch('passkeys/:credentialId')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async renamePasskey(
    @Req() request: Request,
    @Param('credentialId') credentialId: string,
    @Body() body: PasskeyRenameDto,
  ) {
    const { principalId } = await this.requireSession(request);
    return this.passkeys.renameCredential(principalId, credentialId, body.name);
  }

  @Post('passkeys/:credentialId/revoke')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async revokePasskey(
    @Req() request: Request,
    @Param('credentialId') credentialId: string,
    @Body() body: PasskeyRevokeDto,
  ) {
    const { principalId, sessionId } = await this.requireSession(request);
    return this.passkeys.removeCredential(principalId, credentialId, {
      currentPassword: body.currentPassword,
      sessionId,
    });
  }

  @Get('mfa/totp/status')
  async getTotpStatus(@Req() request: Request) {
    const { principalId } = await this.requireSession(request);
    return this.auth.getTotpStatus(principalId);
  }

  @Post('mfa/totp/enroll')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async beginTotpEnrollment(
    @Req() request: Request,
    @Body() body: TotpEnrollDto,
  ) {
    const { principalId } = await this.requireSession(request);
    return this.auth.beginTotpEnrollment(principalId, body.currentPassword);
  }

  @Post('mfa/totp/confirm')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async confirmTotpEnrollment(
    @Req() request: Request,
    @Body() body: TotpCodeDto,
  ) {
    const { principalId, token } = await this.requireSession(request);
    return this.auth.confirmTotpEnrollment(principalId, body.code, token);
  }

  @Post('mfa/totp/disable')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async disableTotp(@Req() request: Request, @Body() body: TotpDisableDto) {
    const { principalId } = await this.requireSession(request);
    return this.auth.disableTotp(principalId, {
      currentPassword: body.currentPassword,
      code: body.code,
      recoveryCode: body.recoveryCode,
    });
  }

  @Post('mfa/totp/recovery-codes/regenerate')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async regenerateRecoveryCodes(
    @Req() request: Request,
    @Body() body: RecoveryCodesRegenerateDto,
  ) {
    const { principalId } = await this.requireSession(request);
    return this.auth.regenerateRecoveryCodes(principalId, body.currentPassword);
  }

  @Post('mfa/totp/challenge')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async completeMfaChallenge(
    @Req() request: Request,
    @Body() body: MfaChallengeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.auth.completeMfaChallenge(body.challengeToken, {
      code: body.code,
      recoveryCode: body.recoveryCode,
    });
    this.setSessionCookie(request, response, session.token, session.expiresAt);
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

  @Post('change-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Req() request: Request,
    @Body() body: ChangePasswordDto,
  ) {
    const { principalId, token } = await this.requireSession(request);
    return this.auth.changePassword(
      principalId,
      body.currentPassword,
      body.newPassword,
      token,
    );
  }

  @Get('sessions')
  async listSessions(@Req() request: Request) {
    const { principalId, token } = await this.requireSession(request);
    return this.auth.listSessions(principalId, token);
  }

  @Post('sessions/revoke-all')
  @HttpCode(HttpStatus.OK)
  async revokeAllSessions(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { principalId } = await this.requireSession(request);
    const result = await this.auth.revokeAllSessions(principalId);
    response.clearCookie(SESSION_COOKIE, this.buildCookieOptions(request));
    return result;
  }

  @Post('sessions/:sessionId/revoke')
  @HttpCode(HttpStatus.OK)
  async revokeSession(
    @Req() request: Request,
    @Param('sessionId') sessionId: string,
  ) {
    const { principalId } = await this.requireSession(request);
    return this.auth.revokeSession(principalId, sessionId);
  }

  @Get('grants')
  async listGrants(@Req() request: Request) {
    const { principalId } = await this.requireSession(request);
    return this.auth.listPrincipalGrants(principalId);
  }

  @Post('grants/:familyId/revoke')
  @HttpCode(HttpStatus.OK)
  async revokeGrant(
    @Req() request: Request,
    @Param('familyId') familyId: string,
  ) {
    const { principalId } = await this.requireSession(request);
    return this.auth.revokePrincipalGrant(principalId, familyId);
  }

  @Get('me')
  async me(@Req() request: Request) {
    const { principalId, sessionId } = await this.requireSession(request);
    return this.auth.getPrincipalProfile(principalId, sessionId);
  }

  @Patch('me')
  async updateMe(@Req() request: Request, @Body() body: UpdateProfileDto) {
    const { principalId } = await this.requireSession(request);
    return this.auth.updateProfile(principalId, body.displayName);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const { token, viaCookie } = extractSessionToken(request);
    if (viaCookie) {
      assertSameOriginForCookieMutation(request);
    }
    if (token) await this.auth.logout(token);
    response.clearCookie(SESSION_COOKIE, this.buildCookieOptions(request));
  }

  private async requireSession(request: Request): Promise<{
    principalId: string;
    role: string;
    sessionId: string;
    stepUpVerifiedAt: number | null;
    token: string;
  }> {
    const { token, viaCookie } = extractSessionToken(request);
    if (!token) throw new UnauthorizedException('Authentication required');
    if (viaCookie) {
      assertSameOriginForCookieMutation(request);
    }
    const session = await this.auth.authenticateSession(token);
    return { ...session, token };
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

  private setSessionCookie(
    request: Request,
    response: Response,
    token: string,
    expiresAt: Date,
  ): void {
    response.cookie(SESSION_COOKIE, token, {
      ...this.buildCookieOptions(request),
      expires: expiresAt,
    });
  }
}
