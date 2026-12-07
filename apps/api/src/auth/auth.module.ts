import { Module } from '@nestjs/common';
import { AdminBootstrapService } from './admin-bootstrap.service.js';
import { AdminGuard } from './admin.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AUTH_MAILER } from './auth.tokens.js';
import { SmtpEmailService } from './email.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AdminBootstrapService,
    AdminGuard,
    SmtpEmailService,
    { provide: AUTH_MAILER, useExisting: SmtpEmailService },
  ],
  exports: [AuthService, AdminBootstrapService, AdminGuard],
})
export class AuthModule {}
