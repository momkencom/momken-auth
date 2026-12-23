import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import { AdminGuard, type AuthenticatedRequest } from '../auth/admin.guard.js';
import {
  CreateClientDto,
  CreatePrincipalDto,
  UpdateClientDto,
  UpdatePrincipalRoleDto,
  UpdatePrincipalStatusDto,
  UpdateSecurityPolicyDto,
} from './admin.dto.js';
import { AdminService } from './admin.service.js';
import { OAUTH_STATE_COOKIE } from '../federation/federation.controller.js';
import { UpdateFederationProviderDto } from '../federation/federation.dto.js';
import { FederationService } from '../federation/federation.service.js';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly federation: FederationService,
  ) {}

  @Get('principals')
  listPrincipals(@Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 50;
    return this.admin.listPrincipals(Number.isFinite(parsed) ? parsed : 50);
  }

  @Get('principals/:principalId')
  getPrincipalDetail(@Param('principalId') principalId: string) {
    return this.admin.getPrincipalDetail(principalId);
  }

  @Post('principals')
  @HttpCode(HttpStatus.CREATED)
  createPrincipal(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreatePrincipalDto,
  ) {
    return this.admin.createPrincipal(request.principal!.principalId, body);
  }

  @Patch('principals/:principalId/status')
  updatePrincipalStatus(
    @Req() request: AuthenticatedRequest,
    @Param('principalId') principalId: string,
    @Body() body: UpdatePrincipalStatusDto,
  ) {
    return this.admin.updatePrincipalStatus(
      request.principal!.principalId,
      principalId,
      body.status,
    );
  }

  @Patch('principals/:principalId/role')
  updatePrincipalRole(
    @Req() request: AuthenticatedRequest,
    @Param('principalId') principalId: string,
    @Body() body: UpdatePrincipalRoleDto,
  ) {
    return this.admin.updatePrincipalRole(
      request.principal!.principalId,
      principalId,
      body.role,
    );
  }

  @Post('principals/:principalId/verify-email')
  @HttpCode(HttpStatus.OK)
  verifyPrincipalEmail(
    @Req() request: AuthenticatedRequest,
    @Param('principalId') principalId: string,
  ) {
    return this.admin.verifyPrincipalEmail(
      request.principal!.principalId,
      principalId,
    );
  }

  @Post('principals/:principalId/revoke-sessions')
  @HttpCode(HttpStatus.OK)
  revokePrincipalSessions(
    @Req() request: AuthenticatedRequest,
    @Param('principalId') principalId: string,
  ) {
    return this.admin.revokePrincipalSessions(
      request.principal!.principalId,
      principalId,
    );
  }

  @Delete('principals/:principalId/mfa')
  resetPrincipalMfa(
    @Req() request: AuthenticatedRequest,
    @Param('principalId') principalId: string,
  ) {
    return this.admin.resetPrincipalMfa(
      request.principal!.principalId,
      principalId,
    );
  }

  @Delete('principals/:principalId/passkeys/:credentialId')
  revokePrincipalPasskey(
    @Req() request: AuthenticatedRequest,
    @Param('principalId') principalId: string,
    @Param('credentialId') credentialId: string,
  ) {
    return this.admin.revokePrincipalPasskey(
      request.principal!.principalId,
      principalId,
      credentialId,
    );
  }

  @Delete('principals/:principalId/identities/:provider')
  unlinkPrincipalIdentity(
    @Req() request: AuthenticatedRequest,
    @Param('principalId') principalId: string,
    @Param('provider') provider: string,
  ) {
    return this.federation.adminUnlinkIdentity(
      request.principal!.principalId,
      principalId,
      provider,
    );
  }

  @Get('security-policy')
  getSecurityPolicy() {
    return this.admin.getSecurityPolicy();
  }

  @Patch('security-policy')
  updateSecurityPolicy(
    @Req() request: AuthenticatedRequest,
    @Body() body: UpdateSecurityPolicyDto,
  ) {
    return this.admin.updateSecurityPolicy(
      request.principal!.principalId,
      body,
    );
  }

  @Get('federation/providers')
  listFederationProviders() {
    return this.federation.listAdminProviders();
  }

  @Get('federation/providers/:provider/diagnostics')
  getFederationProviderDiagnostics(@Param('provider') provider: string) {
    return this.federation.getProviderDiagnostics(provider);
  }

  @Post('federation/providers/:provider/test-url')
  @HttpCode(HttpStatus.OK)
  async beginFederationTestLink(
    @Req() request: AuthenticatedRequest,
    @Param('provider') provider: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.federation.beginAdminTestLink(
      request.principal!.principalId,
      provider,
    );
    const forwardedProto = request.headers['x-forwarded-proto'];
    const proto = Array.isArray(forwardedProto)
      ? forwardedProto[0]
      : forwardedProto;
    const isHttps =
      request.secure ||
      proto?.split(',')[0]?.trim().toLowerCase() === 'https' ||
      (typeof request.headers.origin === 'string' &&
        request.headers.origin.startsWith('https://')) ||
      process.env.NODE_ENV === 'production';

    const cookieOptions: CookieOptions = {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      path: '/auth/callback',
      expires: result.expiresAt,
    };
    response.cookie(OAUTH_STATE_COOKIE, result.nonce, cookieOptions);
    return { url: result.url, expiresAt: result.expiresAt.toISOString() };
  }

  @Patch('federation/providers/:provider')
  updateFederationProvider(
    @Req() request: AuthenticatedRequest,
    @Param('provider') provider: string,
    @Body() body: UpdateFederationProviderDto,
  ) {
    return this.federation.updateAdminProvider(
      request.principal!.principalId,
      provider,
      body,
    );
  }

  @Get('audit-events')
  listAuditEvents(@Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 50;
    return this.admin.listAuditEvents(Number.isFinite(parsed) ? parsed : 50);
  }

  @Get('signing-keys')
  listSigningKeys() {
    return this.admin.listSigningKeys();
  }

  @Post('signing-keys/rotate')
  @HttpCode(HttpStatus.OK)
  rotateSigningKey(@Req() request: AuthenticatedRequest) {
    return this.admin.rotateSigningKey(request.principal!.principalId);
  }

  @Post('signing-keys/:kid/revoke')
  @HttpCode(HttpStatus.OK)
  revokeSigningKey(
    @Req() request: AuthenticatedRequest,
    @Param('kid') kid: string,
  ) {
    return this.admin.revokeSigningKey(request.principal!.principalId, kid);
  }

  @Get('clients')
  listClients() {
    return this.admin.listClients();
  }

  @Post('clients')
  @HttpCode(HttpStatus.CREATED)
  createClient(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateClientDto,
  ) {
    return this.admin.createClient(request.principal!.principalId, body);
  }

  @Patch('clients/:clientId')
  updateClient(
    @Req() request: AuthenticatedRequest,
    @Param('clientId') clientId: string,
    @Body() body: UpdateClientDto,
  ) {
    return this.admin.updateClient(
      request.principal!.principalId,
      clientId,
      body,
    );
  }

  @Post('clients/:clientId/rotate-secret')
  @HttpCode(HttpStatus.OK)
  rotateClientSecret(
    @Req() request: AuthenticatedRequest,
    @Param('clientId') clientId: string,
  ) {
    return this.admin.rotateClientSecret(
      request.principal!.principalId,
      clientId,
    );
  }

  @Get('grants')
  listOAuthGrants(@Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 50;
    return this.admin.listOAuthGrants(Number.isFinite(parsed) ? parsed : 50);
  }

  @Post('grants/:familyId/revoke')
  @HttpCode(HttpStatus.OK)
  revokeOAuthGrant(
    @Req() request: AuthenticatedRequest,
    @Param('familyId') familyId: string,
  ) {
    return this.admin.revokeOAuthGrant(
      request.principal!.principalId,
      familyId,
    );
  }
}
