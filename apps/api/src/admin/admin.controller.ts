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
  UseGuards,
} from '@nestjs/common';
import { AdminGuard, type AuthenticatedRequest } from '../auth/admin.guard.js';
import {
  CreateClientDto,
  CreatePrincipalDto,
  UpdateClientDto,
  UpdatePrincipalRoleDto,
  UpdatePrincipalStatusDto,
} from './admin.dto.js';
import { AdminService } from './admin.service.js';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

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
