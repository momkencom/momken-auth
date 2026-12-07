import { Module } from '@nestjs/common';
import { AdminBootstrapService } from './admin-bootstrap.service.js';
import { AdminGuard } from './admin.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AUTH_MAILER } from './auth.tokens.js';
import { SmtpEmailService } from './email.service.js';
import { PasskeyService } from '../passkeys/passkey.service.js';
import {
  WEBAUTHN_ADAPTER,
  WebAuthnServerAdapter,
} from '../passkeys/webauthn.adapter.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    PasskeyService,
    { provide: WEBAUTHN_ADAPTER, useClass: WebAuthnServerAdapter },
    AdminBootstrapService,
    AdminGuard,
    SmtpEmailService,
    { provide: AUTH_MAILER, useExisting: SmtpEmailService },
  ],
  exports: [AuthService, AdminBootstrapService, AdminGuard, PasskeyService],
})
export class AuthModule {}
