import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DatabaseService } from './database/database.service.js';
import { DatabaseThrottlerStorage } from './throttling/database-throttler.storage.js';
import { AdminModule } from './admin/admin.module.js';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './database/database.module.js';
import { FederationModule } from './federation/federation.module.js';
import { McpModule } from './mcp/mcp.module.js';
import { AppController } from './app.controller.js';
import { OidcModule } from './oidc/oidc.module.js';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    FederationModule,
    OidcModule,
    AdminModule,
    McpModule,
    ThrottlerModule.forRootAsync({
      imports: [DatabaseModule],
      inject: [DatabaseService],
      useFactory: (database: DatabaseService) => ({
        throttlers: [{ ttl: 60_000, limit: 60 }],
        storage: new DatabaseThrottlerStorage(database),
      }),
    }),
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
