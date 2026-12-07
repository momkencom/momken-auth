import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { OAuthController } from './oauth.controller.js';
import { OAuthService } from './oauth.service.js';
import { OidcController } from './oidc.controller.js';
import { SigningKeyService } from './signing-key.service.js';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [OidcController, OAuthController],
  providers: [SigningKeyService, OAuthService],
  exports: [SigningKeyService, OAuthService],
})
export class OidcModule {}
