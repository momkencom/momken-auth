import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard, type AuthenticatedRequest } from '../auth/admin.guard.js';
import {
  CreateMcpTokenDto,
  ExecuteMcpToolDto,
  TestMcpToolAdminDto,
  UpdateMcpSettingsDto,
  UpdateMcpToolDto,
} from './mcp.dto.js';
import { McpService } from './mcp.service.js';

@Controller('admin/mcp')
@UseGuards(AdminGuard)
export class AdminMcpController {
  constructor(private readonly mcp: McpService) {}

  @Get('overview')
  getOverview() {
    return this.mcp.getAdminOverview();
  }

  @Patch('settings')
  updateSettings(
    @Req() request: AuthenticatedRequest,
    @Body() body: UpdateMcpSettingsDto,
  ) {
    return this.mcp.updateSettings(request.principal!.principalId, body);
  }

  @Patch('tools/:toolName')
  updateToolPolicy(
    @Req() request: AuthenticatedRequest,
    @Param('toolName') toolName: string,
    @Body() body: UpdateMcpToolDto,
  ) {
    return this.mcp.updateToolPolicy(
      request.principal!.principalId,
      toolName,
      body,
    );
  }

  @Post('tokens')
  @HttpCode(HttpStatus.CREATED)
  createToken(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateMcpTokenDto,
  ) {
    return this.mcp.createToken(request.principal!.principalId, body);
  }

  @Post('tokens/:tokenId/revoke')
  @HttpCode(HttpStatus.OK)
  revokeToken(
    @Req() request: AuthenticatedRequest,
    @Param('tokenId') tokenId: string,
  ) {
    return this.mcp.revokeToken(request.principal!.principalId, tokenId);
  }

  @Get('invocations')
  listInvocations(@Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 50;
    return this.mcp
      .listInvocations(Number.isFinite(parsed) ? parsed : 50)
      .then((invocations) => ({ invocations }));
  }

  @Post('test-tool')
  @HttpCode(HttpStatus.OK)
  testTool(
    @Req() request: AuthenticatedRequest,
    @Body() body: TestMcpToolAdminDto,
  ) {
    return this.mcp.executeToolAsAdmin(
      request.principal!.principalId,
      body.toolName,
      body.arguments,
    );
  }
}

@Controller('mcp/gateway')
export class McpGatewayController {
  constructor(private readonly mcp: McpService) {}

  @Get('introspect')
  async introspect(@Headers('authorization') authorization?: string) {
    const identity = await this.mcp.authenticateGatewayBearer(authorization, {
      allowAnonymousDiscovery: true,
    });
    const manifest = await this.mcp.getGatewayManifest(identity);
    return {
      authenticated: Boolean(identity),
      principalId: identity?.principalId ?? null,
      principalEmail: identity?.principalEmail ?? null,
      principalRole: identity?.principalRole ?? null,
      scopes: identity?.scopes ?? [],
      allowedOrigins: manifest.settings.allowedOrigins,
      allowAnonymousDiscovery: manifest.settings.allowAnonymousDiscovery,
      toolsCount: manifest.tools.length,
    };
  }

  @Get('manifest')
  async getManifest(@Headers('authorization') authorization?: string) {
    const identity = await this.mcp.authenticateGatewayBearer(authorization, {
      allowAnonymousDiscovery: true,
    });
    return this.mcp.getGatewayManifest(identity);
  }

  @Post('tools/:toolName')
  @HttpCode(HttpStatus.OK)
  async executeTool(
    @Headers('authorization') authorization: string | undefined,
    @Param('toolName') toolName: string,
    @Body() body: ExecuteMcpToolDto,
  ) {
    const identity = await this.mcp.authenticateGatewayBearer(authorization, {
      allowAnonymousDiscovery: false,
    });
    if (!identity) {
      throw new UnauthorizedException('Bearer MCP access token is required');
    }
    const result = await this.mcp.executeGatewayTool(
      identity,
      toolName,
      body.arguments,
    );
    return { toolName, result };
  }

  @Get('resources')
  async readResource(
    @Headers('authorization') authorization: string | undefined,
    @Query('uri') uri?: string,
  ) {
    const identity = await this.mcp.authenticateGatewayBearer(authorization, {
      allowAnonymousDiscovery: false,
    });
    if (!identity) {
      throw new UnauthorizedException('Bearer MCP access token is required');
    }
    return this.mcp.readGatewayResource(identity, uri ?? '');
  }
}
