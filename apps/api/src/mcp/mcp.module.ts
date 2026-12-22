import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { OidcModule } from '../oidc/oidc.module.js';
import { AdminMcpController, McpGatewayController } from './mcp.controller.js';
import { McpService } from './mcp.service.js';

@Module({
  imports: [DatabaseModule, AuthModule, AdminModule, OidcModule],
  controllers: [AdminMcpController, McpGatewayController],
  providers: [McpService],
  exports: [McpService],
})
export class McpModule {}
