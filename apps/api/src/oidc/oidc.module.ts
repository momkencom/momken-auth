import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { OidcController } from './oidc.controller.js';
import { SigningKeyService } from './signing-key.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [OidcController],
  providers: [SigningKeyService],
  exports: [SigningKeyService],
})
export class OidcModule {}
