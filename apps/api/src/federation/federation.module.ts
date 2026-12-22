import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { FederationController } from './federation.controller.js';
import { FederationService } from './federation.service.js';
import {
  FEDERATION_OAUTH_CLIENT,
  FetchFederationOAuthClient,
} from './federation.tokens.js';

@Module({
  imports: [AuthModule],
  controllers: [FederationController],
  providers: [
    FederationService,
    { provide: FEDERATION_OAUTH_CLIENT, useClass: FetchFederationOAuthClient },
  ],
  exports: [FederationService],
})
export class FederationModule {}
